package cn.gd306.tideenglish.core

import kotlinx.serialization.json.Json
import org.junit.Assert.*
import org.junit.Test

class ConversationRepairTest {
    @Test fun oversizedFirstRepairFinishesInsteadOfBlockingLaterConversation() {
        val session = conversation()
        val repair = ConversationRepairSession()
        ready(repair, session)
        session.append(turn("long-reply", Speaker.user, "a".repeat(2_001), 20_000))
        assertNull(repair.beginAttempt(session, "long-reply", model))
        assertEquals(ConversationRepairPhase.finished, repair.phase)
        assertNull(repair.replyGuidance)
        assertEquals(CorrectionRepairStatus.uncertain, repair.completedCorrection?.status)
        assertNull(repair.completedCorrection?.attempts)
        repair.reset()
        assertNull(repair.completedCorrection)
    }

    @Test fun importedAttemptBeforeDemonstrationCannotMarkIndependentSpeechAssisted() {
        val session = conversation()
        val repair = ConversationRepairSession()
        val saved = ready(repair, session)
        val earlier = session.passages.first { it.id == "context-user" }
        val invalid = saved.copy(status = CorrectionRepairStatus.practiced, attempts = listOf(
            RepairAttempt(earlier.text, "Bien.", RepairAttemptResult.accepted, nowSeconds(), earlier.id, earlier.revisionKey)))
        assertFalse(PracticeLibrary().saveCorrection(invalid, listOf(session)))
        invalid.markAssistedAttempts(session)
        assertNull(session.fragments.first { it.id == "context-user" }.repairAssisted)
        val library = PracticeLibrary(corrections = mutableListOf(invalid))
        library.invalidateCorrections(listOf(session))
        assertTrue(library.corrections.single().attempts!!.isEmpty())
        assertEquals(CorrectionRepairStatus.uncertain, library.corrections.single().status)
    }

    @Test fun whitespaceOnlyRewritingIsNotAnActualCorrection() {
        val result = RepairCorrectionResult(RepairCorrectionKind.correction, "Me  gusta el café.",
            "Me gusta el café.", "Me gusta el café.", "Spacing.")
        assertFalse(result.isGrounded("Me  gusta el café.", "Me gusta el café."))
    }

    @Test fun assistedRepairDoesNotPromoteChallengeOrIndependentCapabilities() {
        val sessions = (0..2).map { day ->
            val session = SessionRecord(languageID = "es", title = "Practice", startedAt = 800_000_000.0 + day * 86_400)
            session.append(turn("reply", Speaker.user, "Me gusta el café.", 0).copy(repairAssisted = true))
            session.assessments.add(Assessment("reply", "reply:0", Outcome.success, 3, "Keep practicing.",
                "Order coffee independently", emptyList(), session.startedAt, "scene-$day"))
            session
        }
        val learner = LearningEngine.project(sessions, "es")
        assertEquals(3, learner.observationCount)
        assertEquals(0, learner.challenge)
        assertTrue(learner.capabilities.isEmpty())
    }

    @Test fun practicedStatusRequiresAnActualRepairAttempt() {
        val saved = ready(ConversationRepairSession(), conversation()).copy(status = CorrectionRepairStatus.practiced)
        assertThrows(ArchiveError::class.java) { PracticeLibrary(corrections = mutableListOf(saved)).validate() }
    }

    private val model = "voice-recipient-revision"
    private val correction = RepairCorrectionResult(RepairCorrectionKind.correction, "gusto café", "Me gusta el café",
        "Me gusta el café.", "Use indirect-object agreement.")

    private fun turn(id: String, speaker: Speaker, text: String, start: Int) =
        Fragment(id = id, speaker = speaker, text = text, startMS = start, endMS = start + 300)

    private fun conversation() = SessionRecord(languageID = "es", title = "Coffee order").apply {
        append(turn("old", Speaker.assistant, "Un saludo.", 0))
        append(turn("context-user", Speaker.user, "Hola.", 4_000))
        append(turn("context-assistant", Speaker.assistant, "¿Qué prefieres?", 8_000))
        append(turn("source", Speaker.user, "Yo gusto café.", 12_000))
        append(turn("model", Speaker.assistant, "Di «Me gusta el café». ¿Quieres decirlo tú?", 16_000))
    }

    private fun begin(repair: ConversationRepairSession, session: SessionRecord) =
        requireNotNull(repair.beginCorrection(session, "source", "model", model))

    private fun ready(repair: ConversationRepairSession, session: SessionRecord) =
        requireNotNull(repair.resolveCorrection(begin(repair, session), correction, session, model))

    @Test fun explicitTurnsSeparateFastRepliesAndLegacyGroupingIsCompatible() {
        val source = turn("first", Speaker.user, "Yo gusto.", 0)
        val model = turn("model", Speaker.assistant, "Me gusta.", 450)
        val reply = turn("reply", Speaker.user, "Me gusta.", 1_000)
        val continuation = turn("continuation", Speaker.user, " Un café.", 4_000)
        assertEquals(listOf("first", "model"), Transcript.passages(listOf(source, model, reply)).map { it.id })
        val distinct = Transcript.passages(listOf(source.copy(conversationTurnID = "user-1"),
            model.copy(conversationTurnID = "assistant-1"), reply.copy(conversationTurnID = "user-2"),
            continuation.copy(conversationTurnID = "user-2")))
        assertEquals(listOf("first", "model", "reply"), distinct.map { it.id })
        assertEquals("Me gusta. Un café.", distinct.last().text)
    }

    @Test fun rejectsAbsentUncertainOrInventedCorrectionEvidence() {
        val session = conversation()
        val repair = ConversationRepairSession()
        assertNull(repair.beginCorrection(session, "source", "context-assistant", model))
        for (result in listOf(
            RepairCorrectionResult(RepairCorrectionKind.none),
            RepairCorrectionResult(RepairCorrectionKind.uncertain),
            correction.copy(originalQuote = "Mistranscribed"),
            correction.copy(correctedQuote = "Me encanta el café", corrected = "Me encanta el café."),
            correction.copy(corrected = "  Yo gusto café. "),
            correction.copy(corrected = "Prefiero el té.")
        )) {
            val candidate = ConversationRepairSession()
            assertNull(candidate.resolveCorrection(begin(candidate, session), result, session, model))
            assertEquals(ConversationRepairPhase.normal, candidate.phase)
        }
    }

    @Test fun acceptsSemanticAlternativesAndAnAttemptThatArrivedDuringExtraction() {
        val session = conversation()
        session.append(turn("reply", Speaker.user, "A mí me gusta el café.", 20_000))
        val repair = ConversationRepairSession()
        val saved = ready(repair, session)
        assertEquals("USER: Hola.\nASSISTANT: ¿Qué prefieres?", saved.context)
        assertEquals("Coffee order", saved.topic)
        assertEquals(CorrectionOrigin.conversation, saved.origin)
        assertEquals(CorrectionRepairStatus.pending, saved.status)
        val request = requireNotNull(repair.beginAttempt(session, "reply", model))
        val result = RepairJudgmentResult(RepairJudgmentOutcome.accepted, "Correcto.")
        val updated = requireNotNull(repair.resolveAttempt(request, result, session, model))
        assertEquals(saved.id, updated.id)
        assertEquals(CorrectionRepairStatus.practiced, updated.status)
        assertEquals(listOf(RepairAttemptResult.accepted), updated.attempts?.map { it.result })
        assertEquals(ConversationRepairPhase.finished, repair.phase)
        assertNull(repair.pendingCorrection)
        assertNull(repair.resolveAttempt(request, result, session, model))
    }

    @Test fun theFirstRetryPermitsOnlyOneMoreAttempt() {
        val session = conversation()
        val repair = ConversationRepairSession()
        ready(repair, session)
        for (index in 1..2) {
            val id = "attempt-$index"
            session.append(turn(id, Speaker.user, "Yo gusto.", 20_000 + index * 4_000))
            val request = requireNotNull(repair.beginAttempt(session, id, model))
            val saved = requireNotNull(repair.resolveAttempt(request, RepairJudgmentResult(RepairJudgmentOutcome.needsRetry, "Try me gusta."), session, model))
            assertEquals(index, saved.attempts?.size)
            assertEquals(if (index == 1) CorrectionRepairStatus.pending else CorrectionRepairStatus.practiced, saved.status)
            assertNull(repair.beginAttempt(session, id, model))
        }
        session.append(turn("third", Speaker.user, "Yo gusto.", 40_000))
        assertNull(repair.beginAttempt(session, "third", model))
        assertEquals(ConversationRepairPhase.finished, repair.phase)
    }

    @Test fun skipAndNewTopicNeverBecomeAttempts() {
        val session = conversation()
        session.append(turn("reply", Speaker.user, "Hablemos de otra cosa.", 20_000))
        for (outcome in listOf(RepairJudgmentOutcome.skip, RepairJudgmentOutcome.newTopic)) {
            val repair = ConversationRepairSession()
            ready(repair, session)
            val request = requireNotNull(repair.beginAttempt(session, "reply", model))
            val saved = requireNotNull(repair.resolveAttempt(request, RepairJudgmentResult(outcome, ""), session, model))
            assertEquals(CorrectionRepairStatus.skipped, saved.status)
            assertTrue(saved.attempts.orEmpty().isEmpty())
        }
        val repair = ConversationRepairSession()
        ready(repair, session)
        val request = requireNotNull(repair.beginAttempt(session, "reply", model))
        assertEquals(CorrectionRepairStatus.skipped, repair.skip(session, model)?.status)
        assertNull(repair.resolveAttempt(request, RepairJudgmentResult(RepairJudgmentOutcome.accepted, "Fine."), session, model))
    }

    @Test fun uncertainAndMalformedJudgmentDoNotClaimPractice() {
        val session = conversation()
        session.append(turn("reply", Speaker.user, "… café …", 20_000))
        for (result in listOf(null, RepairJudgmentResult(RepairJudgmentOutcome.uncertain, "No se oye bien."),
            RepairJudgmentResult(RepairJudgmentOutcome.accepted, "a".repeat(4001)))) {
            val repair = ConversationRepairSession()
            ready(repair, session)
            val request = requireNotNull(repair.beginAttempt(session, "reply", model))
            val saved = requireNotNull(repair.resolveAttempt(request, result, session, model))
            assertEquals(CorrectionRepairStatus.uncertain, saved.status)
            assertEquals(if (result?.outcome == RepairJudgmentOutcome.uncertain) RepairAttemptResult.uncertain else null, saved.attempts?.firstOrNull()?.result)
            assertEquals(ConversationRepairPhase.finished, repair.phase)
        }
    }

    @Test fun rejectsLateResultsFromDifferentRecipientSourceSessionOrGeneration() {
        val session = conversation()
        val revised = listOf("source", "model").map { id ->
            session.copy(fragments = session.fragments.toMutableList()).apply { correctFragment(id, "Edited") }
        }
        for ((current, identity) in listOf(conversation() to model, session to "another-recipient",
            revised[0] to model, revised[1] to model, session.copy(endedAt = nowSeconds()) to model)) {
            val repair = ConversationRepairSession()
            val request = begin(repair, session)
            assertNull(repair.resolveCorrection(request, correction, current, identity))
            assertEquals(ConversationRepairPhase.normal, repair.phase)
        }
        val repair = ConversationRepairSession()
        val request = begin(repair, session)
        assertNull(repair.beginCorrection(session, "source", "model", model))
        repair.reset()
        assertNull(repair.resolveCorrection(request, correction, session, model))
        assertNull(repair.beginCorrection(session, "source", "model", model))
        val newRepair = ConversationRepairSession()
        begin(newRepair, session)
        assertNull(newRepair.resolveCorrection(request, correction, session, model))
    }

    @Test fun revisedAttemptDiscardsOnlyTheStaleJudgment() {
        val session = conversation()
        session.append(turn("reply", Speaker.user, "Me gusta el café.", 20_000))
        val repair = ConversationRepairSession()
        ready(repair, session)
        val attempt = requireNotNull(repair.beginAttempt(session, "reply", model))
        session.correctFragment("reply", "Me gusta el té.")
        repair.reconcile(session, model)
        assertEquals(ConversationRepairPhase.awaitingRepair, repair.phase)
        assertNull(repair.resolveAttempt(attempt, RepairJudgmentResult(RepairJudgmentOutcome.accepted, "Bien."), session, model))
        assertNotNull(repair.beginAttempt(session, "reply", model))
        repair.reconcile(null, null)
        assertEquals(ConversationRepairPhase.normal, repair.phase)
    }

    @Test fun countsUnicodeScalarsAndRejectsInvalidNestedMetadata() {
        val session = conversation()
        val repair = ConversationRepairSession()
        val topic = "🪸".repeat(3999)
        val request = requireNotNull(repair.beginCorrection(session, "source", "model", model, topic))
        val saved = requireNotNull(repair.resolveCorrection(request, correction, session, model))
        assertEquals(topic, saved.topic)
        assertEquals("?", saved.context)
        val attempt = RepairAttempt("Me gusta el café.", "Sí.", RepairAttemptResult.accepted, nowSeconds(), "reply", "reply:0")
        for (invalid in listOf(saved.copy(context = "mé"), saved.copy(context = " "), saved.copy(attempts = listOf(attempt, attempt, attempt)),
            saved.copy(attempts = listOf(attempt, attempt)), saved.copy(attempts = listOf(attempt.copy(feedback = "🪸".repeat(4001)))))) {
            assertThrows(ArchiveError::class.java) { PracticeLibrary(corrections = mutableListOf(invalid)).validate() }
        }
    }

    @Test fun upsertsAutomaticProgressBySourceAndPreservesExistingIdentity() {
        val session = conversation()
        val source = session.passages.first { it.id == "source" }
        val manual = SavedCorrection(languageID = "es", original = source.text, corrected = " ME GUSTA EL CAFÉ. ", explanation = "Existing.",
            sourceSessionID = session.id, sourcePassageID = source.id, revisionKey = source.revisionKey)
        val repair = ConversationRepairSession()
        val saved = ready(repair, session)
        session.append(turn("reply", Speaker.user, "A mí me gusta el café.", 20_000))
        val request = requireNotNull(repair.beginAttempt(session, "reply", model))
        val final = requireNotNull(repair.resolveAttempt(request, RepairJudgmentResult(RepairJudgmentOutcome.accepted, "Bien."), session, model))
        val library = PracticeLibrary(corrections = mutableListOf(manual))
        assertTrue(library.saveCorrection(saved, listOf(session)))
        assertTrue(library.saveCorrection(final, listOf(session)))
        assertFalse(library.saveCorrection(saved, listOf(session)))
        assertEquals(listOf(manual.id), library.corrections.map { it.id })
        assertEquals(CorrectionRepairStatus.practiced, library.corrections.single().status)
        assertEquals(listOf(RepairAttemptResult.accepted), library.corrections.single().attempts?.map { it.result })
        val merged = PracticeLibrary(corrections = mutableListOf(manual)).merging(PracticeLibrary(corrections = mutableListOf(final)))
        assertEquals(listOf(manual.id), merged.corrections.map { it.id })
        assertEquals(listOf(RepairAttemptResult.accepted), merged.corrections.single().attempts?.map { it.result })
        session.correctFragment("source", "Me gusta el café.")
        library.invalidateCorrections(listOf(session))
        assertTrue(library.corrections.isEmpty())
    }

    @Test fun editedAttemptIsPrunedAndRemovingTheSessionClearsTheSnapshot() {
        val session = conversation()
        val repair = ConversationRepairSession()
        ready(repair, session)
        session.append(turn("reply", Speaker.user, "Me gusta el café.", 20_000))
        val request = requireNotNull(repair.beginAttempt(session, "reply", model))
        val saved = requireNotNull(repair.resolveAttempt(request, RepairJudgmentResult(RepairJudgmentOutcome.accepted, "Bien."), session, model))
        val library = PracticeLibrary(corrections = mutableListOf(saved))
        session.correctFragment("reply", "Me gusta el té.")
        library.invalidateCorrections(listOf(session))
        assertEquals(saved.context, library.corrections.first().context)
        assertEquals(0, library.corrections.first().attempts?.size)
        assertEquals(CorrectionRepairStatus.uncertain, library.corrections.first().status)
        assertFalse(library.saveCorrection(saved, listOf(session)))
        library.invalidateCorrections(emptyList())
        assertTrue(library.corrections.isEmpty())
    }

    @Test fun repairEvidenceRemainsAssistedAfterArchiveRoundTrip() {
        val session = conversation()
        val repair = ConversationRepairSession()
        ready(repair, session)
        session.append(turn("reply", Speaker.user, "El café me apetece.", 20_000))
        val request = requireNotNull(repair.beginAttempt(session, "reply", model))
        val saved = requireNotNull(repair.resolveAttempt(request, RepairJudgmentResult(RepairJudgmentOutcome.accepted, "Bueno."), session, model))
        val assessment = Assessment(passageID = "reply", revisionKey = "reply:0", outcome = Outcome.success, suggestedLevel = 2,
            nextGoal = "", capability = "", words = listOf(WordProposal("apetecer", "to feel like", "apetece", EvidenceKind.independent,
                .99, listOf("reply"), "me apetece", "es")))
        assertEquals(EvidenceKind.independent, LearningEngine.validate(assessment, session)?.words?.first()?.kind)
        saved.markAssistedAttempts(session)
        session.assessments.add(assessment)
        val restored = ArchiveCodec.decode(ArchiveCodec.encode(Archive(sessions = mutableListOf(session),
            practice = PracticeLibrary(corrections = mutableListOf(saved)))))
        assertEquals("El café me apetece.", restored.practice?.corrections?.first()?.attempts?.first()?.text)
        assertEquals(EvidenceKind.assisted, LearningEngine.validate(assessment, restored.sessions.single())?.words?.first()?.kind)
        assertEquals(0, LearningEngine.project(restored.sessions, "es").words.first().independentCount)
    }

    @Test fun archiveMergeRestoresAssistanceForAnExistingSession() {
        val session = conversation()
        val repair = ConversationRepairSession()
        ready(repair, session)
        session.append(turn("reply", Speaker.user, "El café me apetece.", 20_000))
        val request = requireNotNull(repair.beginAttempt(session, "reply", model))
        val saved = requireNotNull(repair.resolveAttempt(request, RepairJudgmentResult(RepairJudgmentOutcome.accepted, "Bien."), session, model))
        val local = Archive(sessions = mutableListOf(session.copy(fragments = session.fragments.toMutableList())))
        saved.markAssistedAttempts(session)
        val incoming = Archive(sessions = mutableListOf(session), practice = PracticeLibrary(corrections = mutableListOf(saved)))
        val merged = ArchiveCodec.merge(local, incoming)
        assertEquals(true, merged.sessions.single().fragments.first { it.id == "reply" }.repairAssisted)
        assertNull(merged.sessions.single().fragments.first { it.id == "source" }.repairAssisted)
    }

    @Test fun earlierLateUserPassageInvalidatesTheCapturedAttempt() {
        val session = conversation()
        val repair = ConversationRepairSession()
        ready(repair, session)
        session.append(turn("later", Speaker.user, "Me gusta el café.", 24_000))
        val request = requireNotNull(repair.beginAttempt(session, "later", model))
        session.append(turn("earlier", Speaker.user, "Hablemos del fin de semana.", 20_000))
        assertNull(repair.resolveAttempt(request, RepairJudgmentResult(RepairJudgmentOutcome.accepted, "Bien."), session, model))
        assertEquals(ConversationRepairPhase.awaitingRepair, repair.phase)
        assertNotNull(repair.beginAttempt(session, "earlier", model))
    }

    @Test fun legacyCorrectionJsonOmitsRepairMetadata() {
        val saved = Json.decodeFromString<SavedCorrection>("""
            {"id":"12345678-1234-1234-1234-123456789012","languageID":"es","original":"Yo gusto.","corrected":"Me gusta.",
             "explanation":"Agreement.","createdAt":800000004,"sourceSessionID":"12345678-1234-1234-1234-123456789013",
             "sourcePassageID":"source","revisionKey":"source:0"}
        """.trimIndent())
        assertNull(saved.context)
        assertNull(saved.topic)
        assertNull(saved.attempts)
        assertNull(saved.origin)
        assertNull(saved.status)
        PracticeLibrary(corrections = mutableListOf(saved)).validate()
    }
}
