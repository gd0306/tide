import XCTest
@testable import TideEnglishCore

final class ConversationRepairTests: XCTestCase {
    func testUnresolvedRephrasingIsDeferredUntilItsJudgmentWithoutPenalizingTopicChanges() throws {
        var session = conversation()
        var repair = ConversationRepairSession()
        _ = try ready(&repair, session)
        XCTAssertNil(repair.unresolvedReply(session: session, modelIdentity: model))
        session.append(turn("reply", .user, "Me gusta el café.", 20_000))
        let reply = try XCTUnwrap(repair.unresolvedReply(session: session, modelIdentity: model))
        XCTAssertEqual(reply.revisionKey, "reply:0")
        let request = try XCTUnwrap(repair.beginAttempt(session: session, passageID: "reply", modelIdentity: model))
        XCTAssertEqual(repair.unresolvedReply(session: session, modelIdentity: model)?.revisionKey, reply.revisionKey)
        XCTAssertNil(repair.unresolvedReply(session: session, modelIdentity: "different-recipient"))
        _ = repair.resolveAttempt(request, result: .init(outcome: .newTopic, feedback: ""), session: session, modelIdentity: model)
        XCTAssertNil(repair.unresolvedReply(session: session, modelIdentity: model))
        XCTAssertNil(session.fragments.last?.repairAssisted, "A topic change is not failed or assisted repair evidence")
    }

    func testOversizedFirstRepairFinishesInsteadOfBlockingLaterConversation() throws {
        var session = conversation()
        var repair = ConversationRepairSession()
        _ = try ready(&repair, session)
        session.append(turn("long-reply", .user, String(repeating: "a", count: 2_001), 20_000))
        XCTAssertNil(repair.beginAttempt(session: session, passageID: "long-reply", modelIdentity: model))
        XCTAssertEqual(repair.phase, .finished)
        XCTAssertNil(repair.replyGuidance)
        XCTAssertEqual(repair.completedCorrection?.status, .uncertain)
        XCTAssertNil(repair.completedCorrection?.attempts)
        repair.reset()
        XCTAssertNil(repair.completedCorrection)
    }

    func testImportedAttemptBeforeDemonstrationCannotMarkIndependentSpeechAssisted() throws {
        var session = conversation()
        var repair = ConversationRepairSession()
        var saved = try ready(&repair, session)
        let earlier = try XCTUnwrap(session.passages.first { $0.id == "context-user" })
        saved.attempts = [RepairAttempt(text: earlier.text, feedback: "Bien.", result: .accepted,
            createdAt: .now, passageID: earlier.id, revisionKey: earlier.revisionKey)]
        saved.status = .practiced
        var library = PracticeLibrary()
        XCTAssertFalse(try library.saveCorrection(saved, sessions: [session]))
        saved.markAssistedAttempts(in: &session)
        XCTAssertNil(session.fragments.first { $0.id == "context-user" }?.repairAssisted)
        var imported = PracticeLibrary(corrections: [saved])
        imported.invalidateCorrections(sessions: [session])
        XCTAssertTrue(try XCTUnwrap(imported.corrections.first?.attempts).isEmpty)
        XCTAssertEqual(imported.corrections.first?.status, .uncertain)
    }

    func testWhitespaceOnlyRewritingIsNotAnActualCorrection() {
        let result = RepairCorrectionResult(kind: .correction, originalQuote: "Me  gusta el café.",
            correctedQuote: "Me gusta el café.", corrected: "Me gusta el café.", explanation: "Spacing.")
        XCTAssertFalse(result.isGrounded(original: "Me  gusta el café.", assistant: "Me gusta el café."))
    }

    func testAssistedRepairDoesNotPromoteChallengeOrIndependentCapabilities() {
        var sessions: [SessionRecord] = []
        for day in 0..<3 {
            var session = SessionRecord(languageID: "es", title: "Practice")
            session.startedAt = Date(timeIntervalSinceReferenceDate: 800_000_000 + Double(day) * 86_400)
            var fragment = turn("reply", .user, "Me gusta el café.", 0)
            fragment.repairAssisted = true
            session.append(fragment)
            session.assessments = [Assessment(passageID: "reply", revisionKey: "reply:0", outcome: .success,
                suggestedLevel: 3, nextGoal: "Keep practicing.", capability: "Order coffee independently", words: [],
                createdAt: session.startedAt, context: "scene-\(day)")]
            sessions.append(session)
        }
        let learner = LearningEngine.project(sessions, languageID: "es")
        XCTAssertEqual(learner.observationCount, 3)
        XCTAssertEqual(learner.challenge, 0)
        XCTAssertTrue(learner.capabilities.isEmpty)
    }

    func testPracticedStatusRequiresAnActualRepairAttempt() throws {
        var repair = ConversationRepairSession()
        var saved = try ready(&repair, conversation())
        saved.status = .practiced
        XCTAssertThrowsError(try PracticeLibrary(corrections: [saved]).validate())
    }

    private let model = "voice-recipient-revision"
    private let correction = RepairCorrectionResult(kind: .correction, originalQuote: "gusto café", correctedQuote: "Me gusta el café",
        corrected: "Me gusta el café.", explanation: "Use indirect-object agreement.")

    private func turn(_ id: String, _ speaker: Speaker, _ text: String, _ start: Int) -> Fragment {
        Fragment(id: id, speaker: speaker, text: text, startMS: start, endMS: start + 300)
    }

    private func conversation() -> SessionRecord {
        var session = SessionRecord(languageID: "es", title: "Coffee order")
        session.append(turn("old", .assistant, "Un saludo.", 0))
        session.append(turn("context-user", .user, "Hola.", 4_000))
        session.append(turn("context-assistant", .assistant, "¿Qué prefieres?", 8_000))
        session.append(turn("source", .user, "Yo gusto café.", 12_000))
        session.append(turn("model", .assistant, "Di «Me gusta el café». ¿Quieres decirlo tú?", 16_000))
        return session
    }

    private func begin(_ repair: inout ConversationRepairSession, _ session: SessionRecord) throws -> RepairExtractionRequest {
        try XCTUnwrap(repair.beginCorrection(session: session, sourcePassageID: "source", assistantPassageID: "model", modelIdentity: model))
    }

    private func ready(_ repair: inout ConversationRepairSession, _ session: SessionRecord) throws -> SavedCorrection {
        let request = try begin(&repair, session)
        return try XCTUnwrap(repair.resolveCorrection(request, result: correction, session: session, modelIdentity: model))
    }

    func testExplicitTurnIDsKeepQuickRepliesSeparateAndLegacyNilKeepsGrouping() {
        var source = turn("first", .user, "Yo gusto.", 0)
        var response = turn("model", .assistant, "Me gusta.", 450)
        var reply = turn("reply", .user, "Me gusta.", 1_000)
        var continuation = turn("continuation", .user, " Un café.", 4_000)
        XCTAssertEqual(Transcript.passages([source, response, reply]).map(\.id), ["first", "model"])
        source.conversationTurnID = "user-1"
        response.conversationTurnID = "assistant-1"
        reply.conversationTurnID = "user-2"
        continuation.conversationTurnID = "user-2"
        let distinct = Transcript.passages([source, response, reply, continuation])
        XCTAssertEqual(distinct.map(\.id), ["first", "model", "reply"])
        XCTAssertEqual(distinct.last?.text, "Me gusta. Un café.")
    }

    func testEvidenceMustQuoteActualAdjacentUserAndAssistantTurns() throws {
        let session = conversation()
        var repair = ConversationRepairSession()
        XCTAssertNil(repair.beginCorrection(session: session, sourcePassageID: "source", assistantPassageID: "context-assistant", modelIdentity: model))
        for result in [
            RepairCorrectionResult(kind: .none),
            RepairCorrectionResult(kind: .uncertain),
            .init(kind: .correction, originalQuote: "Mistranscribed", correctedQuote: "Me gusta el café", corrected: "Me gusta el café.", explanation: "x"),
            .init(kind: .correction, originalQuote: "gusto café", correctedQuote: "Me encanta el café", corrected: "Me encanta el café.", explanation: "x"),
            .init(kind: .correction, originalQuote: "gusto café", correctedQuote: "café", corrected: "  Yo gusto café. ", explanation: "x"),
            .init(kind: .correction, originalQuote: "gusto café", correctedQuote: "Me gusta el café", corrected: "Prefiero el té.", explanation: "x"),
        ] {
            var candidate = ConversationRepairSession()
            let request = try begin(&candidate, session)
            XCTAssertNil(candidate.resolveCorrection(request, result: result, session: session, modelIdentity: model))
            XCTAssertEqual(candidate.phase, .normal)
        }
    }

    func testRecordsOnlyTheTwoPriorPassagesAndKeepsLateStableAttemptEligible() throws {
        var session = conversation()
        session.append(turn("attempt-one", .user, "A mí me gusta el café.", 20_000))
        var repair = ConversationRepairSession()
        let saved = try ready(&repair, session)
        XCTAssertEqual(saved.context, "USER: Hola.\nASSISTANT: ¿Qué prefieres?")
        XCTAssertEqual(saved.topic, "Coffee order")
        XCTAssertEqual(saved.origin, .conversation)
        XCTAssertEqual(saved.status, .pending)
        XCTAssertEqual(repair.phase, .awaitingRepair)
        let request = try XCTUnwrap(repair.beginAttempt(session: session, passageID: "attempt-one", modelIdentity: model))
        XCTAssertEqual(request.text, "A mí me gusta el café.")
        XCTAssertEqual(repair.phase, .judging)
        let updated = try XCTUnwrap(repair.resolveAttempt(request, result: .init(outcome: .accepted, feedback: "Correcto."), session: session, modelIdentity: model))
        XCTAssertEqual(updated.id, saved.id)
        XCTAssertEqual(updated.status, .practiced)
        XCTAssertEqual(updated.attempts?.map(\.result), [.accepted])
        XCTAssertEqual(repair.phase, .finished)
        XCTAssertNil(repair.pendingCorrection)
        XCTAssertNil(repair.resolveAttempt(request, result: .init(outcome: .accepted, feedback: "Correcto."), session: session, modelIdentity: model))
    }

    func testOnlyTwoActualAttemptsAndOneRetryAreAllowed() throws {
        var session = conversation()
        var repair = ConversationRepairSession()
        _ = try ready(&repair, session)
        let retry = RepairJudgmentResult(outcome: .needsRetry, feedback: "Try me gusta.")
        for index in 1...2 {
            session.append(turn("attempt-\(index)", .user, "Yo gusto.", 20_000 + index * 4_000))
            let request = try XCTUnwrap(repair.beginAttempt(session: session, passageID: "attempt-\(index)", modelIdentity: model))
            let saved = try XCTUnwrap(repair.resolveAttempt(request, result: retry, session: session, modelIdentity: model))
            XCTAssertEqual(saved.attempts?.count, index)
            XCTAssertEqual(saved.status, index == 1 ? .pending : .practiced)
            XCTAssertNil(repair.beginAttempt(session: session, passageID: "attempt-\(index)", modelIdentity: model))
        }
        session.append(turn("third", .user, "Yo gusto.", 40_000))
        XCTAssertNil(repair.beginAttempt(session: session, passageID: "third", modelIdentity: model))
        XCTAssertEqual(repair.phase, .finished)
    }

    func testSkipsAndTopicChangesDoNotCountAsAttempts() throws {
        var session = conversation()
        session.append(turn("reply", .user, "Hablemos de otra cosa.", 20_000))
        for outcome in [RepairJudgmentOutcome.skip, .newTopic] {
            var repair = ConversationRepairSession()
            _ = try ready(&repair, session)
            let request = try XCTUnwrap(repair.beginAttempt(session: session, passageID: "reply", modelIdentity: model))
            let saved = try XCTUnwrap(repair.resolveAttempt(request, result: .init(outcome: outcome, feedback: ""), session: session, modelIdentity: model))
            XCTAssertEqual(saved.status, .skipped)
            XCTAssertTrue((saved.attempts ?? []).isEmpty)
        }
        var repair = ConversationRepairSession()
        _ = try ready(&repair, session)
        let request = try XCTUnwrap(repair.beginAttempt(session: session, passageID: "reply", modelIdentity: model))
        XCTAssertEqual(repair.skip(session: session, modelIdentity: model)?.status, .skipped)
        XCTAssertNil(repair.resolveAttempt(request, result: .init(outcome: .accepted, feedback: "Fine."), session: session, modelIdentity: model))
    }

    func testUncertainAndInvalidJudgmentsDoNotClaimPractice() throws {
        var session = conversation()
        session.append(turn("reply", .user, "… café …", 20_000))
        for result in [nil, .init(outcome: .uncertain, feedback: "No se oye bien."), .init(outcome: .accepted, feedback: String(repeating: "a", count: 4001))] as [RepairJudgmentResult?] {
            var repair = ConversationRepairSession()
            _ = try ready(&repair, session)
            let request = try XCTUnwrap(repair.beginAttempt(session: session, passageID: "reply", modelIdentity: model))
            let saved = try XCTUnwrap(repair.resolveAttempt(request, result: result, session: session, modelIdentity: model))
            XCTAssertEqual(saved.status, .uncertain)
            XCTAssertEqual(saved.attempts?.first?.result, result?.outcome == .uncertain ? .uncertain : nil)
            XCTAssertEqual(repair.phase, .finished)
        }
    }

    func testLateBindingRejectsDifferentSessionsRecipientsAndTranscriptRevisions() throws {
        let session = conversation()
        var revisedSource = session
        revisedSource.correctFragment(id: "source", text: "Edited")
        var revisedAssistant = session
        revisedAssistant.correctFragment(id: "model", text: "Edited")
        var ended = session
        ended.endedAt = .now
        for (current, identity) in [(conversation(), model), (session, "another-recipient"),
            (revisedSource, model), (revisedAssistant, model), (ended, model)] {
            var repair = ConversationRepairSession()
            let request = try begin(&repair, session)
            XCTAssertNil(repair.resolveCorrection(request, result: correction, session: current, modelIdentity: identity))
            XCTAssertEqual(repair.phase, .normal)
        }

        var repair = ConversationRepairSession()
        let request = try begin(&repair, session)
        XCTAssertNil(repair.beginCorrection(session: session, sourcePassageID: "source", assistantPassageID: "model", modelIdentity: model))
        repair.reset()
        XCTAssertNil(repair.resolveCorrection(request, result: correction, session: session, modelIdentity: model))
        XCTAssertNil(repair.beginCorrection(session: session, sourcePassageID: "source", assistantPassageID: "model", modelIdentity: model))
        var newRepair = ConversationRepairSession()
        _ = try begin(&newRepair, session)
        XCTAssertNil(newRepair.resolveCorrection(request, result: correction, session: session, modelIdentity: model))
    }

    func testAttemptRevisionInvalidationRejectsItsLateJudgment() throws {
        var session = conversation()
        session.append(turn("reply", .user, "Me gusta el café.", 20_000))
        var repair = ConversationRepairSession()
        _ = try ready(&repair, session)
        let attempt = try XCTUnwrap(repair.beginAttempt(session: session, passageID: "reply", modelIdentity: model))
        session.correctFragment(id: "reply", text: "Me gusta el té.")
        repair.reconcile(session: session, modelIdentity: model)
        XCTAssertEqual(repair.phase, .awaitingRepair)
        XCTAssertNil(repair.resolveAttempt(attempt, result: .init(outcome: .accepted, feedback: "Bien."), session: session, modelIdentity: model))
        XCTAssertNotNil(repair.beginAttempt(session: session, passageID: "reply", modelIdentity: model))
        repair.reconcile(session: nil, modelIdentity: nil)
        XCTAssertEqual(repair.phase, .normal)
    }

    func testContextBoundsCountUnicodeScalarsAndDeepInvalidFieldsAreRejected() throws {
        var session = conversation()
        var repair = ConversationRepairSession()
        let topic = String(repeating: "🪸", count: 3_999)
        let request = try XCTUnwrap(repair.beginCorrection(session: session, sourcePassageID: "source", assistantPassageID: "model", modelIdentity: model, topic: topic))
        var correction = try XCTUnwrap(repair.resolveCorrection(request, result: correction, session: session, modelIdentity: model))
        XCTAssertEqual(correction.topic?.unicodeScalars.count, 3_999)
        XCTAssertEqual(correction.context, "?")
        correction.context = "mé"
        XCTAssertThrowsError(try PracticeLibrary(corrections: [correction]).validate())
        correction.context = " "
        XCTAssertThrowsError(try PracticeLibrary(corrections: [correction]).validate())
        correction.context = nil
        session.append(turn("reply", .user, "Me gusta el café.", 20_000))
        let passage = try XCTUnwrap(session.passages.last)
        let attempt = RepairAttempt(text: passage.text, feedback: "Sí.", result: .accepted, createdAt: .now, passageID: passage.id, revisionKey: passage.revisionKey)
        correction.attempts = [attempt, attempt, attempt]
        XCTAssertThrowsError(try PracticeLibrary(corrections: [correction]).validate())
        correction.attempts = [attempt, attempt]
        XCTAssertThrowsError(try PracticeLibrary(corrections: [correction]).validate())
        correction.attempts = [attempt]
        correction.attempts?[0].feedback = String(repeating: "🪸", count: 4_001)
        XCTAssertThrowsError(try PracticeLibrary(corrections: [correction]).validate())
    }

    func testAutomaticUpsertMergesProgressAndKeepsExistingID() throws {
        var session = conversation()
        let source = try XCTUnwrap(session.passages.first { $0.id == "source" })
        let manual = SavedCorrection(languageID: "es", original: source.text, corrected: " ME GUSTA EL CAFÉ. ", explanation: "Existing.",
            sourceSessionID: session.id, sourcePassageID: source.id, revisionKey: source.revisionKey)
        var repair = ConversationRepairSession()
        let saved = try ready(&repair, session)
        session.append(turn("reply", .user, "A mí me gusta el café.", 20_000))
        let request = try XCTUnwrap(repair.beginAttempt(session: session, passageID: "reply", modelIdentity: model))
        let final = try XCTUnwrap(repair.resolveAttempt(request, result: .init(outcome: .accepted, feedback: "Bien."), session: session, modelIdentity: model))

        var library = PracticeLibrary(corrections: [manual])
        XCTAssertTrue(try library.saveCorrection(saved, sessions: [session]))
        XCTAssertTrue(try library.saveCorrection(final, sessions: [session]))
        XCTAssertFalse(try library.saveCorrection(saved, sessions: [session]))
        XCTAssertEqual(library.corrections.map(\.id), [manual.id])
        XCTAssertEqual(library.corrections[0].status, .practiced)
        XCTAssertEqual(library.corrections[0].attempts?.map(\.result), [.accepted])
        let merged = try PracticeLibrary(corrections: [manual]).merging(PracticeLibrary(corrections: [final]))
        XCTAssertEqual(merged.corrections.map(\.id), [manual.id])
        XCTAssertEqual(merged.corrections[0].attempts?.map(\.result), [.accepted])
        session.correctFragment(id: "source", text: "Me gusta el café.")
        library.invalidateCorrections(sessions: [session])
        XCTAssertTrue(library.corrections.isEmpty)
    }

    func testEditedAttemptIsPrunedButRemovingTheOriginalSessionClearsTheSnapshot() throws {
        var session = conversation()
        var repair = ConversationRepairSession()
        _ = try ready(&repair, session)
        session.append(turn("reply", .user, "Me gusta el café.", 20_000))
        let request = try XCTUnwrap(repair.beginAttempt(session: session, passageID: "reply", modelIdentity: model))
        let saved = try XCTUnwrap(repair.resolveAttempt(request, result: .init(outcome: .accepted, feedback: "Bien."), session: session, modelIdentity: model))
        var library = PracticeLibrary(corrections: [saved])
        session.correctFragment(id: "reply", text: "Me gusta el té.")
        library.invalidateCorrections(sessions: [session])
        XCTAssertEqual(library.corrections.first?.context, saved.context)
        XCTAssertEqual(library.corrections.first?.attempts?.count, 0)
        XCTAssertEqual(library.corrections.first?.status, .uncertain)
        XCTAssertFalse(try library.saveCorrection(saved, sessions: [session]))
        library.invalidateCorrections(sessions: [])
        XCTAssertTrue(library.corrections.isEmpty)
    }

    func testImitationRemainsAssistedAfterArchiveRoundTripWithoutMatchingDemonstratedWords() throws {
        var session = conversation()
        var repair = ConversationRepairSession()
        _ = try ready(&repair, session)
        session.append(turn("reply", .user, "El café me apetece.", 20_000))
        let request = try XCTUnwrap(repair.beginAttempt(session: session, passageID: "reply", modelIdentity: model))
        let saved = try XCTUnwrap(repair.resolveAttempt(request, result: .init(outcome: .accepted, feedback: "Bueno."), session: session, modelIdentity: model))
        let assessment = Assessment(passageID: "reply", revisionKey: "reply:0", outcome: .success, suggestedLevel: 2,
            nextGoal: "", capability: "", words: [.init(lemma: "apetecer", meaning: "to feel like", form: "apetece",
                kind: .independent, confidence: 0.99, sourceIDs: ["reply"], quote: "me apetece", language: "es")])
        XCTAssertEqual(LearningEngine.validate(assessment, session: session)?.words.first?.kind, .independent)
        saved.markAssistedAttempts(in: &session)
        session.assessments = [assessment]
        var archive = Archive()
        archive.sessions = [session]
        archive.practice = PracticeLibrary(corrections: [saved])
        let decoded = try Archive.decode(archive.encoded())
        let restored = try XCTUnwrap(decoded.sessions.first)
        XCTAssertEqual(decoded.practice?.corrections.first?.attempts?.first?.text, "El café me apetece.")
        XCTAssertEqual(LearningEngine.validate(assessment, session: restored)?.words.first?.kind, .assisted)
        XCTAssertEqual(LearningEngine.project([restored], languageID: "es").words.first?.independentCount, 0)
    }

    func testArchiveMergeRestoresAttemptAssistanceForExistingSession() throws {
        var session = conversation()
        var repair = ConversationRepairSession()
        _ = try ready(&repair, session)
        session.append(turn("reply", .user, "El café me apetece.", 20_000))
        let request = try XCTUnwrap(repair.beginAttempt(session: session, passageID: "reply", modelIdentity: model))
        let saved = try XCTUnwrap(repair.resolveAttempt(request, result: .init(outcome: .accepted, feedback: "Bien."), session: session, modelIdentity: model))
        var local = Archive()
        local.sessions = [session]
        var incoming = Archive()
        saved.markAssistedAttempts(in: &session)
        incoming.sessions = [session]
        incoming.practice = PracticeLibrary(corrections: [saved])
        let merged = try local.merging(incoming)
        XCTAssertEqual(merged.sessions.first?.fragments.first { $0.id == "reply" }?.repairAssisted, true)
        XCTAssertNil(merged.sessions.first?.fragments.first { $0.id == "source" }?.repairAssisted)
    }

    func testEarlierLateUserPassageInvalidatesPreviouslyCapturedAttempt() throws {
        var session = conversation()
        var repair = ConversationRepairSession()
        _ = try ready(&repair, session)
        session.append(turn("later", .user, "Me gusta el café.", 24_000))
        let request = try XCTUnwrap(repair.beginAttempt(session: session, passageID: "later", modelIdentity: model))
        session.append(turn("earlier", .user, "Hablemos del fin de semana.", 20_000))
        XCTAssertNil(repair.resolveAttempt(request, result: .init(outcome: .accepted, feedback: "Bien."), session: session, modelIdentity: model))
        XCTAssertEqual(repair.phase, .awaitingRepair)
        XCTAssertNotNil(repair.beginAttempt(session: session, passageID: "earlier", modelIdentity: model))
    }

    func testLegacyCorrectionJSONDecodesWithoutNewMetadata() throws {
        let data = Data("""
        {"id":"12345678-1234-1234-1234-123456789012","languageID":"es","original":"Yo gusto.","corrected":"Me gusta.",
         "explanation":"Agreement.","createdAt":800000004,"sourceSessionID":"12345678-1234-1234-1234-123456789013",
         "sourcePassageID":"source","revisionKey":"source:0"}
        """.utf8)
        let correction = try JSONDecoder().decode(SavedCorrection.self, from: data)
        XCTAssertNil(correction.context)
        XCTAssertNil(correction.topic)
        XCTAssertNil(correction.attempts)
        XCTAssertNil(correction.origin)
        XCTAssertNil(correction.status)
        XCTAssertNoThrow(try PracticeLibrary(corrections: [correction]).validate())
    }
}
