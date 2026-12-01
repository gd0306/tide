import Foundation

public struct FinalAssessmentResult: Sendable {
    public let sessionID: UUID
    public let languageID: String
    public let assessment: Assessment
    public let inputTokens: Int
    public let outputTokens: Int
    public let searchCalls: Int

    public init(sessionID: UUID, languageID: String, assessment: Assessment, inputTokens: Int = 0, outputTokens: Int = 0, searchCalls: Int = 0) {
        self.sessionID = sessionID; self.languageID = languageID; self.assessment = assessment
        self.inputTokens = inputTokens; self.outputTokens = outputTokens; self.searchCalls = searchCalls
    }

    /// Apply only to the original saved transcript, which may have changed or been deleted.
    public func applying(to current: SessionRecord?) -> SessionRecord? {
        guard var current, current.id == sessionID, current.languageID == languageID, current.endedAt != nil,
              let validated = LearningEngine.validate(assessment, session: current),
              !current.assessments.contains(where: { $0.passageID == assessment.passageID && $0.revisionKey == assessment.revisionKey }) else { return nil }
        current.assessments.removeAll { $0.passageID == validated.passageID }
        current.assessments.append(validated)
        current.inputTokens += inputTokens; current.outputTokens += outputTokens; current.searchCalls += searchCalls
        return current
    }
}

/// Finishes the latest unassessed user passage without owning the visible conversation.
@MainActor public final class FinalAssessmentQueue {
    public var onResult: ((FinalAssessmentResult) -> Void)?
    private let assess: (SessionRecord, Passage) async throws -> FinalAssessmentResult
    private let timeout: TimeInterval
    private struct Job: Sendable {
        let token: UUID
        let deadline: Date
        let request: Task<Void, Never>
        let timer: Task<Void, Never>
    }
    public var onPendingChange: ((Set<UUID>) -> Void)?
    private var jobs: [UUID: Job] = [:] {
        didSet { onPendingChange?(Set(jobs.keys)) }
    }

    public init(timeout: TimeInterval = 15, assess: @escaping (SessionRecord, Passage) async throws -> FinalAssessmentResult) {
        self.timeout = min(15, max(0.001, timeout)); self.assess = assess
    }
    deinit { for job in jobs.values { job.request.cancel(); job.timer.cancel() } }

    @discardableResult public func submit(_ session: SessionRecord, assess request: ((SessionRecord, Passage) async throws -> FinalAssessmentResult)? = nil,
                                          onResult completion: ((FinalAssessmentResult) -> Void)? = nil) -> Bool {
        guard session.endedAt != nil, jobs[session.id] == nil,
              let passage = session.passages.last(where: { $0.speaker == .user }), passage.text.count >= 3,
              !session.assessments.contains(where: { $0.passageID == passage.id && $0.revisionKey == passage.revisionKey }) else { return false }
        let token = UUID(), deadline = Date().addingTimeInterval(timeout), assess = request ?? self.assess
        let request = Task { [weak self] in
            do {
                let result = try await assess(session, passage)
                guard !Task.isCancelled, let self, let job = self.jobs[session.id], job.token == token else { return }
                self.jobs.removeValue(forKey: session.id)?.timer.cancel()
                guard Date() <= job.deadline, result.sessionID == session.id, result.languageID == session.languageID else { return }
                (completion ?? self.onResult)?(result)
            } catch {
                guard let self, self.jobs[session.id]?.token == token else { return }
                self.jobs.removeValue(forKey: session.id)?.timer.cancel()
            }
        }
        let timer = Task { [weak self, timeout] in
            do { try await Task.sleep(for: .seconds(timeout)) } catch { return }
            guard self?.jobs[session.id]?.token == token else { return }
            self?.cancel(session.id)
        }
        jobs[session.id] = Job(token: token, deadline: deadline, request: request, timer: timer)
        return true
    }
    public func isPending(_ id: UUID) -> Bool { jobs[id] != nil }
    public func cancelAll() {
        let pending = jobs.values
        jobs.removeAll()
        for job in pending { job.request.cancel(); job.timer.cancel() }
    }
    public func cancel(_ id: UUID) {
        guard let job = jobs.removeValue(forKey: id) else { return }
        job.request.cancel(); job.timer.cancel()
    }
}

/// Device-only authority to retry a particular saved revision with its original provider.
public struct FinalAssessmentTicket: Codable, Sendable {
    public let sessionID: UUID
    public let passageID: String
    public let revisionKey: String
    public let provider: String
    public let queuedAt: Date
    public var attempts: Int
    public enum TerminalReason { case expired, exhausted }
    public func terminalReason(at now: Date) -> TerminalReason? {
        if now.timeIntervalSince(queuedAt) > 7 * 86400 { return .expired }
        return attempts >= 3 ? .exhausted : nil
    }
}

public struct ForegroundAssessmentBudget {
    private var processed: Set<UUID> = []
    public init() {}
    public private(set) var remaining = 5
    public func excluding(pending: Set<UUID>, manual: Bool) -> Set<UUID> { manual ? pending : pending.union(processed) }
    public mutating func record(_ id: UUID) {
        processed.insert(id)
        remaining -= 1
    }
}

public enum FinalAssessmentRecovery {
    public static func enqueue(_ session: SessionRecord, provider: String, tickets: [FinalAssessmentTicket]) -> [FinalAssessmentTicket] {
        var remaining = tickets.filter { $0.sessionID != session.id }
        guard let ended = session.endedAt, !provider.isEmpty,
              let passage = session.passages.last(where: { $0.speaker == .user }), passage.text.count >= 3,
              !session.assessments.contains(where: { $0.passageID == passage.id && $0.revisionKey == passage.revisionKey }) else { return remaining }
        remaining.append(FinalAssessmentTicket(sessionID: session.id, passageID: passage.id,
            revisionKey: passage.revisionKey, provider: provider, queuedAt: ended, attempts: 0))
        if remaining.count > 10_000 { remaining.removeFirst(remaining.count - 10_000) }
        return remaining
    }
    public static func recover(_ sessions: [SessionRecord], tickets: [FinalAssessmentTicket], provider: String,
                               consent: Bool, now: Date = .now, excluding: Set<UUID> = [], limit: Int = 5) -> [SessionRecord] {
        guard consent else { return [] }
        return tickets.filter { !excluding.contains($0.sessionID) && $0.provider == provider && $0.attempts >= 0 &&
            $0.terminalReason(at: now) == nil && now >= $0.queuedAt }
            .compactMap { ticket in
                guard let session = sessions.first(where: { $0.id == ticket.sessionID }), session.endedAt != nil,
                      let passage = session.passages.last(where: { $0.speaker == .user }),
                      passage.id == ticket.passageID, passage.revisionKey == ticket.revisionKey, passage.text.count >= 3,
                      !session.assessments.contains(where: { $0.passageID == passage.id && $0.revisionKey == passage.revisionKey }) else { return nil }
                return session
            }.prefix(max(0, limit)).map { $0 }
    }
}
