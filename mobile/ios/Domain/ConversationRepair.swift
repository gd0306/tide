import Foundation

public enum RepairCorrectionKind: String, Codable, Sendable { case correction, none, uncertain }

public struct RepairCorrectionResult: Codable, Sendable {
    public let kind: RepairCorrectionKind
    public let originalQuote: String
    public let correctedQuote: String
    public let corrected: String
    public let explanation: String

    public init(kind: RepairCorrectionKind, originalQuote: String = "", correctedQuote: String = "", corrected: String = "", explanation: String = "") {
        self.kind = kind
        self.originalQuote = originalQuote
        self.correctedQuote = correctedQuote
        self.corrected = corrected
        self.explanation = explanation
    }

    func isGrounded(original: String, assistant: String) -> Bool {
        let valid = PracticeLibrary.validText
        guard kind == .correction, valid(originalQuote, 2_000), valid(correctedQuote, 2_000),
              valid(corrected, 2_000), valid(explanation, 4_000) else { return false }
        let original = original.precomposedStringWithCanonicalMapping
        let assistant = assistant.precomposedStringWithCanonicalMapping
        let before = originalQuote.precomposedStringWithCanonicalMapping
        let after = correctedQuote.precomposedStringWithCanonicalMapping
        guard let range = original.range(of: before, options: .literal),
              assistant.range(of: after, options: .literal) != nil else { return false }
        func normalized(_ text: String) -> String {
            text.trimmingCharacters(in: PracticeLibrary.whitespace.union(CharacterSet(charactersIn: ".!?…。！？"))).components(separatedBy: PracticeLibrary.whitespace).filter { !$0.isEmpty }.joined(separator: " ").lowercased()
        }
        let result = normalized(corrected)
        return normalized(before) != normalized(after) && normalized(original) != result &&
            (result == normalized(after) || result == normalized(original.replacingCharacters(in: range, with: after)))
    }
}

public enum RepairJudgmentOutcome: String, Codable, Sendable { case accepted, needsRetry, skip, newTopic, uncertain }

public struct RepairJudgmentResult: Codable, Sendable {
    public let outcome: RepairJudgmentOutcome
    public let feedback: String

    public init(outcome: RepairJudgmentOutcome, feedback: String) {
        self.outcome = outcome
        self.feedback = feedback
    }
}

public struct RepairBinding: Equatable, Sendable {
    public let sessionID: UUID
    public let languageID: String
    public let sourcePassageID: String
    public let revisionKey: String
    public let modelIdentity: String
    public let generation: UUID
}

struct CorrectionContext {
    let context: String?
    let topic: String?

    init(session: SessionRecord, preceding: ArraySlice<Passage>, topic: String?) {
        let label = String((topic ?? session.title).unicodeScalars.prefix(4_000))
        self.topic = PracticeLibrary.validText(label, limit: 4_000) ? label : nil
        let budget = 4_000 - (self.topic?.unicodeScalars.count ?? 0)
        let rows = preceding.suffix(2).map { "\($0.speaker.rawValue.uppercased()): \($0.text)" }
        let snapshot = String(rows.joined(separator: "\n").unicodeScalars.suffix(budget))
        context = PracticeLibrary.validText(snapshot, limit: budget) ? snapshot : nil
    }
}

public struct RepairExtractionRequest: Sendable {
    public let binding: RepairBinding
    public let assistantPassageID: String
    public let assistantRevisionKey: String
    public let original: String
    public let assistant: String
    public let context: String?
    public let topic: String?

    public var modelInput: String {
        repairJSON(["user": original, "assistant": assistant, "context": context ?? "", "topic": topic ?? ""])
    }
}

public struct RepairJudgmentRequest: Sendable {
    public let binding: RepairBinding
    public let generation: UUID
    public let passageID: String
    public let revisionKey: String
    public let text: String
    public let attemptNumber: Int
    public let original: String
    public let corrected: String
    public let explanation: String

    public var modelInput: String {
        repairJSON(["original": original, "corrected": corrected, "explanation": explanation, "attempt": text, "attemptNumber": attemptNumber])
    }
}

private func repairJSON(_ values: [String: Any]) -> String {
    guard let data = try? JSONSerialization.data(withJSONObject: values, options: [.sortedKeys, .withoutEscapingSlashes]) else { return "" }
    return String(decoding: data, as: UTF8.self)
}

public enum ConversationRepairPhase: Sendable { case normal, preparing, awaitingRepair, judging, finished }

/// Applies only finalized turns supplied by the conversation owner. Model calls and persistence stay outside the state machine.
public struct ConversationRepairSession: Sendable {
    private struct Source: Hashable, Sendable {
        let passageID: String
        let revisionKey: String
    }

    private struct Active: Sendable {
        let extraction: RepairExtractionRequest
        var correction: SavedCorrection
    }

    private enum State: Sendable {
        case normal, preparing(RepairExtractionRequest), awaiting(Active), judging(Active, RepairJudgmentRequest), finished
    }

    private var state = State.normal
    private var seenSession: UUID?
    private var seenSources = Set<Source>()

    public private(set) var completedCorrection: SavedCorrection?

    public init() {}

    public var phase: ConversationRepairPhase {
        switch state {
        case .normal: .normal
        case .preparing: .preparing
        case .awaiting: .awaitingRepair
        case .judging: .judging
        case .finished: .finished
        }
    }

    public var pendingCorrection: SavedCorrection? {
        switch state {
        case .awaiting(let active), .judging(let active, _): active.correction
        default: nil
        }
    }

    /// A reply to an invitation is not independent evidence until its intent is known.
    public func unresolvedReply(session: SessionRecord, modelIdentity: String) -> Passage? {
        let active: Active
        switch state {
        case .awaiting(let value), .judging(let value, _): active = value
        default: return nil
        }
        guard isCurrent(active.extraction, session: session, passages: session.passages, modelIdentity: modelIdentity) else { return nil }
        return nextReply(after: active, passages: session.passages)
    }

    /// Guidance for the actual conversation reply, never a separate spoken response.
    public var replyGuidance: String? {
        guard let correction = pendingCorrection else { return nil }
        if correction.attempts?.isEmpty ?? true {
            return "The learner was just invited to rephrase the last correction. Accept equivalent wording with the same intent and briefly resume the conversation. If the same key error remains in a genuine attempt, provide one hint and invite one final try. Honor a skip or a topic change. If uncertain, resume the conversation. Do not add a new correction or score pronunciation."
        }
        return "This is the last invited rephrasing. Accept equivalent wording with the same intent. Give one brief, friendly reaction and resume the conversation. Honor a skip or a topic change. Do not invite another try, add a new correction, or score pronunciation."
    }

    public mutating func reset() { state = .normal; completedCorrection = nil }

    public mutating func reconcile(session: SessionRecord?, modelIdentity: String?) {
        guard let session, let modelIdentity else { reset(); return }
        let passages = session.passages
        switch state {
        case .preparing(let request):
            if !isCurrent(request, session: session, passages: passages, modelIdentity: modelIdentity) { reset() }
        case .awaiting(let active), .judging(let active, _):
            guard isCurrent(active.extraction, session: session, passages: passages, modelIdentity: modelIdentity),
                  (active.correction.attempts ?? []).allSatisfy({ $0.matches(passages: passages) }) else { reset(); return }
            if case .judging(_, let request) = state {
                let reply = nextReply(after: active, passages: passages)
                if reply?.id != request.passageID || reply?.revisionKey != request.revisionKey || reply?.text != request.text {
                    state = .awaiting(active)
                }
            }
        case .normal, .finished: break
        }
    }

    public mutating func beginCorrection(
        session: SessionRecord, sourcePassageID: String, assistantPassageID: String, modelIdentity: String, topic: String? = nil
    ) -> RepairExtractionRequest? {
        reconcile(session: session, modelIdentity: modelIdentity)
        guard phase == .normal || phase == .finished,
              session.endedAt == nil, session.practiceKind != "correction", !modelIdentity.isEmpty else { return nil }
        let passages = session.passages
        guard let index = passages.firstIndex(where: { $0.id == sourcePassageID && $0.speaker == .user }),
              index + 1 < passages.count else { return nil }
        let user = passages[index], assistant = passages[index + 1]
        guard assistant.speaker == .assistant, assistant.id == assistantPassageID,
              !SpeakingSupport.isHelpRequest(user.text),
              PracticeCorrectionResult.canCheck(user), PracticeLibrary.validText(assistant.text, limit: 4_000) else { return nil }
        if seenSession != session.id { seenSession = session.id; seenSources.removeAll() }
        guard seenSources.insert(Source(passageID: user.id, revisionKey: user.revisionKey)).inserted else { return nil }
        let snapshot = CorrectionContext(session: session, preceding: passages[..<index], topic: topic)
        let binding = RepairBinding(sessionID: session.id, languageID: session.languageID, sourcePassageID: user.id,
                                    revisionKey: user.revisionKey, modelIdentity: modelIdentity, generation: UUID())
        let request = RepairExtractionRequest(binding: binding, assistantPassageID: assistant.id, assistantRevisionKey: assistant.revisionKey,
            original: user.text, assistant: assistant.text, context: snapshot.context, topic: snapshot.topic)
        completedCorrection = nil
        state = .preparing(request)
        return request
    }

    public mutating func resolveCorrection(
        _ request: RepairExtractionRequest, result: RepairCorrectionResult?, session: SessionRecord, modelIdentity: String, now: Date = .now
    ) -> SavedCorrection? {
        guard case .preparing(let pending) = state, pending.binding == request.binding else { return nil }
        reconcile(session: session, modelIdentity: modelIdentity)
        guard case .preparing = state else { return nil }
        state = .normal
        guard let result, result.isGrounded(original: pending.original, assistant: pending.assistant) else { return nil }
        let correction = SavedCorrection(languageID: session.languageID, original: pending.original, corrected: result.corrected, explanation: result.explanation,
            createdAt: now, sourceSessionID: session.id, sourcePassageID: pending.binding.sourcePassageID, revisionKey: pending.binding.revisionKey,
            context: pending.context, topic: pending.topic, origin: .conversation, status: .pending)
        guard (try? PracticeLibrary(corrections: [correction]).validate()) != nil else { return nil }
        state = .awaiting(Active(extraction: pending, correction: correction))
        return correction
    }

    public mutating func beginAttempt(session: SessionRecord, passageID: String, modelIdentity: String) -> RepairJudgmentRequest? {
        reconcile(session: session, modelIdentity: modelIdentity)
        guard case .awaiting(let active) = state else { return nil }
        let correction = active.correction
        let attempts = correction.attempts ?? []
        guard attempts.count < 2, let reply = nextReply(after: active, passages: session.passages),
              reply.id == passageID else { return nil }
        guard PracticeCorrectionResult.canCheck(reply) else {
            _ = finish(correction, status: .uncertain)
            return nil
        }
        let request = RepairJudgmentRequest(binding: active.extraction.binding, generation: UUID(), passageID: reply.id,
            revisionKey: reply.revisionKey, text: reply.text, attemptNumber: attempts.count + 1, original: correction.original,
            corrected: correction.corrected, explanation: correction.explanation)
        state = .judging(active, request)
        return request
    }

    public mutating func resolveAttempt(
        _ request: RepairJudgmentRequest, result: RepairJudgmentResult?, session: SessionRecord, modelIdentity: String, now: Date = .now
    ) -> SavedCorrection? {
        guard case .judging(_, let pending) = state, pending.generation == request.generation else { return nil }
        reconcile(session: session, modelIdentity: modelIdentity)
        guard case .judging(var active, _) = state else { return nil }
        let attemptResult: RepairAttemptResult
        switch result?.outcome {
        case .skip, .newTopic:
            return finish(active.correction, status: .skipped)
        case .accepted: attemptResult = .accepted
        case .needsRetry: attemptResult = .needsRetry
        case .uncertain: attemptResult = .uncertain
        case nil: return finish(active.correction, status: .uncertain)
        }
        guard let result else { return finish(active.correction, status: .uncertain) }
        let attempt = RepairAttempt(text: pending.text, feedback: result.feedback, result: attemptResult, createdAt: now,
            passageID: pending.passageID, revisionKey: pending.revisionKey)
        guard attempt.isValid else { return finish(active.correction, status: .uncertain) }
        active.correction.attempts = (active.correction.attempts ?? []) + [attempt]
        if attemptResult == .needsRetry, pending.attemptNumber == 1 {
            state = .awaiting(active)
            return active.correction
        }
        return finish(active.correction, status: attemptResult == .uncertain ? .uncertain : .practiced)
    }

    public mutating func skip(session: SessionRecord, modelIdentity: String) -> SavedCorrection? {
        reconcile(session: session, modelIdentity: modelIdentity)
        guard let correction = pendingCorrection else { return nil }
        return finish(correction, status: .skipped)
    }

    private mutating func finish(_ correction: SavedCorrection, status: CorrectionRepairStatus) -> SavedCorrection {
        var saved = correction
        saved.status = status
        completedCorrection = saved
        state = .finished
        return saved
    }

    private func isCurrent(_ request: RepairExtractionRequest, session: SessionRecord, passages: [Passage], modelIdentity: String) -> Bool {
        let binding = request.binding
        guard session.endedAt == nil, session.id == binding.sessionID, session.languageID == binding.languageID,
              modelIdentity == binding.modelIdentity,
              let source = passages.firstIndex(where: {
                  $0.id == binding.sourcePassageID && $0.revisionKey == binding.revisionKey && $0.speaker == .user && $0.text == request.original
              }), source + 1 < passages.count else { return false }
        let assistant = passages[source + 1]
        return assistant.speaker == .assistant && assistant.id == request.assistantPassageID &&
            assistant.revisionKey == request.assistantRevisionKey && assistant.text == request.assistant
    }

    private func nextReply(after active: Active, passages: [Passage]) -> Passage? {
        let previousID = active.correction.attempts?.last?.passageID ?? active.extraction.assistantPassageID
        guard let previous = passages.firstIndex(where: { $0.id == previousID }) else { return nil }
        return passages.dropFirst(previous + 1).first { $0.speaker == .user }
    }
}
