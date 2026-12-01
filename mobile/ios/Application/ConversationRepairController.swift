import Foundation
import Observation
import TideEnglishCore

/// Coordinates finalized turns and silent structured requests. The conversation transport owns every spoken reply.
@MainActor @Observable final class ConversationRepairController {
    struct Context {
        let session: SessionRecord
        let modelIdentity: String
        let client: APIClient
        let languageName: String
        let meaningLanguage: String
        let topic: String?
    }

    enum Query {
        case correction(RepairExtractionRequest), attempt(RepairJudgmentRequest)

        var input: String {
            switch self {
            case .correction(let request): request.modelInput
            case .attempt(let request): request.modelInput
            }
        }
        func instructions(_ context: Context) -> String {
            switch self {
            case .correction:
                PracticePrompts.repairExtraction(languageName: context.languageName, meaningLanguage: context.meaningLanguage)
            case .attempt:
                PracticePrompts.repairJudgment(languageName: context.languageName, meaningLanguage: context.meaningLanguage)
            }
        }
        @MainActor var schema: [String: Any] {
            switch self {
            case .correction:
                APIClient.object(["kind": ["type": "string", "enum": ["correction", "none", "uncertain"]],
                                  "originalQuote": APIClient.string, "correctedQuote": APIClient.string,
                                  "corrected": APIClient.string, "explanation": APIClient.string])
            case .attempt:
                APIClient.object(["outcome": ["type": "string", "enum": ["accepted", "needsRetry", "skip", "newTopic", "uncertain"]],
                                  "feedback": APIClient.string])
            }
        }
    }

    private var repair = ConversationRepairSession()
    private(set) var recordedStatus: CorrectionRepairStatus?
    var pending: SavedCorrection? { repair.pendingCorrection }
    var replyGuidance: String? { repair.replyGuidance }
    var suppressCheckIn: Bool { repair.phase == .preparing || repair.phase == .awaitingRepair || repair.phase == .judging }

    @ObservationIgnored private let context: () -> Context?
    @ObservationIgnored private let save: (SavedCorrection) -> Bool
    @ObservationIgnored private let deferAssessment: (UUID, String, String) -> Void
    @ObservationIgnored private let use: (APIUsage) -> Void
    @ObservationIgnored private let respond: (Query, Context) async throws -> APIResult
    @ObservationIgnored private var completedVersions: [String: String] = [:]
    @ObservationIgnored private var consumedVersions = Set<String>()
    @ObservationIgnored private var replyInstructions: [String: String] = [:]
    @ObservationIgnored private var source: RepairExtractionRequest?
    @ObservationIgnored private var job: (id: UUID, query: Query, task: Task<Void, Never>, timeout: Task<Void, Never>)?

    init(context: @escaping () -> Context?, save: @escaping (SavedCorrection) -> Bool, use: @escaping (APIUsage) -> Void,
         deferAssessment: @escaping (UUID, String, String) -> Void = { _, _, _ in },
         respond: @escaping (Query, Context) async throws -> APIResult) {
        self.context = context
        self.save = save
        self.use = use
        self.deferAssessment = deferAssessment
        self.respond = respond
    }

    var unresolvedReply: Passage? {
        guard let current = context() else { return nil }
        return repair.unresolvedReply(session: current.session, modelIdentity: current.modelIdentity)
    }

    func reset() {
        cancelJob()
        repair = ConversationRepairSession()
        recordedStatus = nil
        completedVersions.removeAll()
        consumedVersions.removeAll()
        replyInstructions.removeAll()
        source = nil
    }

    func reconcile() {
        guard let current = context() else { reset(); return }
        let phase = repair.phase
        repair.reconcile(session: current.session, modelIdentity: current.modelIdentity)
        if repair.phase != phase { cancelJob() }
    }

    func complete(turnID: String) {
        guard let current = context(),
              let passage = current.session.passages.first(where: { $0.fragments.first?.conversationTurnID == turnID }),
              completedVersions[turnID] != passage.revisionKey else { return }
        completedVersions[turnID] = passage.revisionKey
        advance()
    }

    func invalidate(turnID: String) {
        guard let revision = completedVersions.removeValue(forKey: turnID) else { return }
        if let source, source.binding.revisionKey == revision || source.assistantRevisionKey == revision {
            cancelJob()
            repair.reset()
            self.source = nil
        } else if let job, case .attempt(let attempt) = job.query, attempt.revisionKey == revision {
            completeJob(id: job.id, result: nil, cancelRequest: true)
        }
    }

    @discardableResult func skip() -> Bool {
        guard let current = context(),
              let saved = repair.skip(session: current.session, modelIdentity: current.modelIdentity) else { return false }
        if let job, case .attempt(let attempt) = job.query {
            replyInstructions[attempt.passageID] = Self.continueWithoutRepair
        }
        cancelJob()
        record(saved)
        advance()
        return true
    }

    /// Device text replies wait for classification, then choose one response and speak it once.
    func guidanceForReply(to passageID: String) async -> String? {
        while replyInstructions[passageID] == nil, job != nil {
            do { try await Task.sleep(for: .milliseconds(40)) } catch { return nil }
        }
        return replyInstructions[passageID] ?? repair.replyGuidance
    }

    private func advance() {
        reconcile()
        guard job == nil, let current = context() else { return }
        let passages = current.session.passages
        if repair.phase == .awaitingRepair {
            for passage in passages where passage.speaker == .user && isComplete(passage) && !consumedVersions.contains(passage.revisionKey) {
                if let request = repair.beginAttempt(session: current.session, passageID: passage.id, modelIdentity: current.modelIdentity) {
                    consumedVersions.insert(passage.revisionKey)
                    start(.attempt(request), context: current)
                    return
                }
                if let finished = repair.completedCorrection {
                    consumedVersions.insert(passage.revisionKey)
                    replyInstructions[passage.id] = Self.continueWithoutRepair
                    deferAssessment(current.session.id, passage.id, passage.revisionKey)
                    record(finished)
                    return
                }
            }
        } else if repair.phase == .normal || repair.phase == .finished {
            for (user, assistant) in zip(passages, passages.dropFirst()) where user.speaker == .user && assistant.speaker == .assistant &&
                    isComplete(user) && isComplete(assistant) && !consumedVersions.contains(user.revisionKey) {
                if let request = repair.beginCorrection(session: current.session, sourcePassageID: user.id,
                    assistantPassageID: assistant.id, modelIdentity: current.modelIdentity, topic: current.topic) {
                    consumedVersions.insert(user.revisionKey)
                    recordedStatus = nil
                    source = request
                    start(.correction(request), context: current)
                    return
                }
            }
        }
    }

    private func isComplete(_ passage: Passage) -> Bool {
        guard let id = passage.fragments.first?.conversationTurnID else { return false }
        return completedVersions[id] == passage.revisionKey
    }

    private func start(_ query: Query, context: Context) {
        let id = UUID()
        let task = Task { [weak self, respond] in
            let result = try? await respond(query, context)
            guard !Task.isCancelled else { return }
            self?.completeJob(id: id, result: result)
        }
        let timeout = Task { [weak self] in
            do { try await Task.sleep(for: .seconds(8)) } catch { return }
            self?.completeJob(id: id, result: nil, cancelRequest: true)
        }
        job = (id, query, task, timeout)
    }

    private func cancelJob() {
        job?.task.cancel()
        job?.timeout.cancel()
        job = nil
    }

    private func completeJob(id: UUID, result: APIResult?, cancelRequest: Bool = false) {
        guard let job, job.id == id else { return }
        self.job = nil
        job.timeout.cancel()
        if cancelRequest { job.task.cancel() }
        guard let current = context() else { reset(); return }
        let data = result.map { Data($0.text.utf8) }
        if let result { use(result.usage) }
        switch job.query {
        case .correction(let request):
            let decoded = data.flatMap { try? JSONDecoder().decode(RepairCorrectionResult.self, from: $0) }
            if let correction = repair.resolveCorrection(request, result: decoded, session: current.session, modelIdentity: current.modelIdentity),
               !save(correction) { repair.reset() }
        case .attempt(let request):
            let decoded = data.flatMap { try? JSONDecoder().decode(RepairJudgmentResult.self, from: $0) }
            if let correction = repair.resolveAttempt(request, result: decoded, session: current.session, modelIdentity: current.modelIdentity) {
                if correction.status == .uncertain { deferAssessment(current.session.id, request.passageID, request.revisionKey) }
                replyInstructions[request.passageID] = Self.reply(decoded?.outcome, attempt: request.attemptNumber)
                record(correction)
            }
        }
        advance()
    }

    private func record(_ correction: SavedCorrection) {
        if save(correction) { recordedStatus = correction.status == .pending ? nil : correction.status }
        else { repair.reset() }
    }

    private static let continueWithoutRepair = "Continue naturally with the learner’s intent. Do not score, add a correction or invite another rephrasing in this reply."

    private static func reply(_ outcome: RepairJudgmentOutcome?, attempt: Int) -> String {
        switch outcome {
        case .accepted:
            "The learner rephrased the corrected idea successfully. Briefly acknowledge it and return to the topic. Do not add a correction or another invitation in this reply."
        case .needsRetry where attempt == 1:
            "The same key error remains. Give one short cue about the last correction and invite one final rephrasing."
        case .needsRetry:
            "Give one short, supportive reaction and continue the topic. Do not invite another rephrasing or add a correction in this reply."
        case .skip, .newTopic, .uncertain, nil:
            continueWithoutRepair
        }
    }
}
