import Foundation

public struct SavedExpression: Codable, Identifiable, Sendable {
    public var id: UUID; public var languageID: String; public var text: String; public var meaning: String; public var context: String
    public var createdAt: Date; public var sourceSessionID: UUID?; public var sourcePassageID: String?; public var revisionKey: String?
    public init(id: UUID = UUID(), languageID: String, text: String, meaning: String, context: String, createdAt: Date = .now, sourceSessionID: UUID? = nil, sourcePassageID: String? = nil, revisionKey: String? = nil) {
        self.id = id; self.languageID = languageID; self.text = text; self.meaning = meaning; self.context = context; self.createdAt = createdAt; self.sourceSessionID = sourceSessionID; self.sourcePassageID = sourcePassageID; self.revisionKey = revisionKey
    }
}
public enum CorrectionOrigin: String, Codable, Sendable { case conversation, manual }
public enum RepairAttemptResult: String, Codable, Sendable { case accepted, needsRetry, uncertain }

public enum CorrectionRepairStatus: String, Codable, Sendable {
    case pending, practiced, skipped, uncertain

    fileprivate var progress: Int {
        switch self {
        case .pending: 0
        case .uncertain: 1
        case .skipped: 2
        case .practiced: 3
        }
    }
}

public struct RepairAttempt: Codable, Equatable, Sendable {
    public var text: String
    public var feedback: String
    public var result: RepairAttemptResult
    public var createdAt: Date
    public var passageID: String
    public var revisionKey: String

    public init(text: String, feedback: String, result: RepairAttemptResult, createdAt: Date, passageID: String, revisionKey: String) {
        self.text = text; self.feedback = feedback; self.result = result; self.createdAt = createdAt
        self.passageID = passageID; self.revisionKey = revisionKey
    }

    var isValid: Bool {
        PracticeLibrary.validCorrectionSource(original: text, passageID: passageID, revision: revisionKey) &&
            PracticeLibrary.validText(feedback, limit: 4_000) && createdAt >= .distantPast && createdAt <= .distantFuture
    }

    func matches(passages: [Passage]) -> Bool {
        passages.contains { $0.speaker == .user && $0.id == passageID && $0.revisionKey == revisionKey && $0.text == text }
    }
}

public struct SavedCorrection: Codable, Equatable, Identifiable, Sendable {
    public var id: UUID; public var languageID: String; public var original: String; public var corrected: String; public var explanation: String
    public var createdAt: Date; public var sourceSessionID: UUID; public var sourcePassageID: String; public var revisionKey: String; public var rehearsedAt: Date?
    public var context: String?
    public var topic: String?
    public var origin: CorrectionOrigin?
    public var attempts: [RepairAttempt]?
    public var status: CorrectionRepairStatus?

    public init(id: UUID = UUID(), languageID: String, original: String, corrected: String, explanation: String, createdAt: Date = .now, sourceSessionID: UUID, sourcePassageID: String, revisionKey: String, rehearsedAt: Date? = nil, context: String? = nil, topic: String? = nil, origin: CorrectionOrigin? = nil, attempts: [RepairAttempt]? = nil, status: CorrectionRepairStatus? = nil) {
        self.id = id; self.languageID = languageID; self.original = original; self.corrected = corrected; self.explanation = explanation; self.createdAt = createdAt; self.sourceSessionID = sourceSessionID; self.sourcePassageID = sourcePassageID; self.revisionKey = revisionKey; self.rehearsedAt = rehearsedAt
        self.context = context; self.topic = topic; self.origin = origin; self.attempts = attempts; self.status = status
    }

    public func matches(sessions: [SessionRecord]) -> Bool {
        guard let s = sessions.first(where: { $0.id == sourceSessionID && $0.languageID == languageID }), let p = s.passages.first(where: { $0.id == sourcePassageID && $0.speaker == .user }) else { return false }
        return p.revisionKey == revisionKey && p.text == original
    }

    /// Imported attempts must follow this source's adjacent demonstration, in transcript order.
    func orderedAttempts(in session: SessionRecord) -> [RepairAttempt] {
        let passages = session.passages
        guard matches(sessions: [session]), let source = passages.firstIndex(where: { $0.id == sourcePassageID }),
              source + 1 < passages.count, passages[source + 1].speaker == .assistant else { return [] }
        var previous = source + 1
        var valid: [RepairAttempt] = []
        for attempt in attempts ?? [] {
            guard let index = passages.firstIndex(where: { $0.id == attempt.passageID }), index > previous,
                  attempt.matches(passages: [passages[index]]) else { continue }
            valid.append(attempt)
            previous = index
        }
        return valid
    }

    /// Persist assistance only for verified attempts from this conversation.
    public func markAssistedAttempts(in session: inout SessionRecord) {
        guard origin == .conversation, attempts?.isEmpty == false, matches(sessions: [session]) else { return }
        let byID = Dictionary(orderedAttempts(in: session).filter { $0.result != .uncertain }.map { ($0.passageID, $0) }, uniquingKeysWith: { first, _ in first })
        let fragmentIDs = Set(session.passages.flatMap { passage -> [String] in
            guard let attempt = byID[passage.id], attempt.matches(passages: [passage]) else { return [] }
            return passage.fragments.map(\.id)
        })
        for index in session.fragments.indices where fragmentIDs.contains(session.fragments[index].id) {
            session.fragments[index].repairAssisted = true
        }
    }

    fileprivate func updating(with incoming: Self) -> Self {
        var result = self
        if context == nil && topic == nil {
            result.context = incoming.context
            result.topic = incoming.topic
        }
        if incoming.origin == .conversation || origin == nil { result.origin = incoming.origin }
        if let date = incoming.rehearsedAt, rehearsedAt.map({ $0 < date }) ?? true { result.rehearsedAt = date }
        if let status = incoming.status, self.status.map({ $0.progress < status.progress }) ?? true { result.status = status }
        if attempts != nil || incoming.attempts != nil {
            var seen = Set<String>()
            let combined = (attempts ?? []) + (incoming.attempts ?? [])
            result.attempts = Array(combined.filter { seen.insert($0.passageID).inserted }
                .sorted { $0.createdAt < $1.createdAt }.prefix(2))
        }
        return result
    }
}

public struct PracticeLibrary: Codable, Sendable {
    public var expressions: [SavedExpression]; public var corrections: [SavedCorrection]
    public init(expressions: [SavedExpression] = [], corrections: [SavedCorrection] = []) { self.expressions = expressions; self.corrections = corrections }
    // Unicode White_Space, explicitly shared with Android (not Foundation's broader set).
    static let whitespace = CharacterSet(charactersIn: "\u{0009}\u{000A}\u{000B}\u{000C}\u{000D}\u{0020}\u{0085}\u{00A0}\u{1680}\u{2000}\u{2001}\u{2002}\u{2003}\u{2004}\u{2005}\u{2006}\u{2007}\u{2008}\u{2009}\u{200A}\u{2028}\u{2029}\u{202F}\u{205F}\u{3000}")
    private func normalized(_ text: String) -> String { text.trimmingCharacters(in: Self.whitespace).precomposedStringWithCanonicalMapping.lowercased() }
    public mutating func saveExpression(_ value: SavedExpression) throws -> SavedExpression {
        try PracticeLibrary(expressions: [value]).validate()
        if let existing = expressions.first(where: { $0.languageID == value.languageID && normalized($0.text) == normalized(value.text) }) { return existing }
        var candidate = self; candidate.expressions.append(value); try candidate.validate(); self = candidate; return value
    }
    @discardableResult public mutating func saveCorrection(_ value: SavedCorrection, sessions: [SessionRecord]) throws -> Bool {
        guard let session = sessions.first(where: { $0.id == value.sourceSessionID }),
              value.matches(sessions: [session]),
              value.orderedAttempts(in: session).count == (value.attempts ?? []).count else { return false }
        try PracticeLibrary(corrections: [value]).validate()
        var candidate = self
        guard candidate.upsert(value) else { return false }
        try candidate.validate()
        self = candidate
        return true
    }
    public mutating func deleteExpression(id: UUID) { expressions.removeAll { $0.id == id } }
    public mutating func deleteCorrection(id: UUID) { corrections.removeAll { $0.id == id } }
    public mutating func invalidateCorrections(sessions: [SessionRecord]) {
        let byID = Dictionary(sessions.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
        var cached: [UUID: [String: Passage]] = [:]
        corrections = corrections.compactMap { correction in
            guard let session = byID[correction.sourceSessionID], session.languageID == correction.languageID else { return nil }
            if cached[session.id] == nil {
                cached[session.id] = Dictionary(session.passages.filter { $0.speaker == .user }.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
            }
            guard let passages = cached[session.id], let passage = passages[correction.sourcePassageID],
                  passage.revisionKey == correction.revisionKey, passage.text == correction.original else { return nil }
            guard let attempts = correction.attempts else { return correction }
            let valid = correction.orderedAttempts(in: session)
            guard valid.count != attempts.count else { return correction }
            var updated = correction
            updated.attempts = valid
            if correction.status == .practiced, !valid.contains(where: { $0.result == .accepted }), valid.count < 2 {
                updated.status = .uncertain
            }
            return updated
        }
    }
    func markAssistedAttempts(in sessions: inout [SessionRecord]) {
        let bySession = Dictionary(grouping: corrections.filter { $0.origin == .conversation && $0.attempts?.isEmpty == false }, by: \.sourceSessionID)
        for index in sessions.indices {
            for correction in bySession[sessions[index].id] ?? [] {
                correction.markAssistedAttempts(in: &sessions[index])
            }
        }
    }
    public func merging(_ incoming: PracticeLibrary) throws -> PracticeLibrary {
        try incoming.validate(); var out = self
        for value in incoming.expressions where !out.expressions.contains(where: { $0.id == value.id }) { _ = try out.saveExpression(value) }
        for value in incoming.corrections { _ = out.upsert(value) }
        try out.validate(); return out
    }
    private mutating func upsert(_ value: SavedCorrection) -> Bool {
        func sameSource(_ prior: SavedCorrection) -> Bool {
            prior.sourceSessionID == value.sourceSessionID && prior.languageID == value.languageID &&
                prior.sourcePassageID == value.sourcePassageID && prior.revisionKey == value.revisionKey &&
                normalized(prior.corrected) == normalized(value.corrected)
        }
        let sameID = corrections.firstIndex { $0.id == value.id }
        if let sameID, !sameSource(corrections[sameID]) { return false }
        if let index = sameID ?? corrections.firstIndex(where: sameSource) {
            let updated = corrections[index].updating(with: value)
            guard updated != corrections[index] else { return false }
            corrections[index] = updated
        } else {
            corrections.append(value)
        }
        return true
    }
    static func validText(_ value: String, limit: Int) -> Bool {
        !value.trimmingCharacters(in: whitespace).isEmpty && value.unicodeScalars.count <= limit
    }
    static func validCorrectionSource(original: String, passageID: String, revision: String) -> Bool {
        validText(original, limit: 2_000) && validText(passageID, limit: 4_000) && validText(revision, limit: 4_000)
    }
    public func validate() throws {
        let text = Self.validText
        func date(_ d: Date) -> Bool { d >= .distantPast && d <= .distantFuture }
        guard expressions.count <= 2_000, corrections.count <= 2_000, Set(expressions.map(\.id)).count == expressions.count, Set(corrections.map(\.id)).count == corrections.count else { throw ArchiveError.invalid }
        for e in expressions {
            guard LanguageRegistry.module(for: e.languageID) != nil else { throw ArchiveError.unsupportedLanguage }
            guard text(e.text, 2000), text(e.meaning, 4000), text(e.context, 4000), date(e.createdAt), e.sourcePassageID.map({ text($0, 4000) }) ?? true, e.revisionKey.map({ text($0, 4000) }) ?? true else { throw ArchiveError.invalid }
        }
        for c in corrections {
            guard LanguageRegistry.module(for: c.languageID) != nil else { throw ArchiveError.unsupportedLanguage }
            let attempts = c.attempts ?? []
            let topicSize = c.topic?.unicodeScalars.count ?? 0
            guard Self.validCorrectionSource(original: c.original, passageID: c.sourcePassageID, revision: c.revisionKey),
                  text(c.corrected, 2000), text(c.explanation, 4000), date(c.createdAt), c.rehearsedAt.map(date) ?? true,
                  c.topic.map({ text($0, 4_000) }) ?? true,
                  c.context.map({ text($0, 4_000 - topicSize) }) ?? true,
                  attempts.count <= 2, Set(attempts.map(\.passageID)).count == attempts.count,
                  c.status != .practiced || attempts.contains(where: { $0.result == .accepted }) ||
                    (attempts.count == 2 && attempts.allSatisfy({ $0.result == .needsRetry })),
                  attempts.allSatisfy({ $0.passageID != c.sourcePassageID && $0.isValid }) else { throw ArchiveError.invalid }
        }
    }
}
