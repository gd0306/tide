package cn.gd306.tideenglish

import cn.gd306.tideenglish.core.*
import cn.gd306.tideenglish.network.APIResult
import cn.gd306.tideenglish.network.APIUsage
import kotlinx.coroutines.async
import kotlinx.coroutines.delay
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.*
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class ConversationRepairControllerTest {
    @Test fun lateExtractionChecksTheAlreadyFinalizedNextUtteranceOnce() = runTest {
        val fixture = Fixture(this)
        val user = fixture.append("Yo gusto café.", Speaker.user, 0)
        val reply = fixture.append("Di «Me gusta el café». ¿Puedes repetir?", Speaker.assistant, 100)
        fixture.finalize(reply); fixture.finalize(user); fixture.finalize(reply)
        runCurrent()
        val extraction = fixture.requests.single()
        assertEquals("Yo gusto café.", field(extraction.request.input, "user"))
        assertEquals("Di «Me gusta el café». ¿Puedes repetir?", field(extraction.request.input, "assistant"))

        val repair = fixture.append("A mí me gusta el café.", Speaker.user, 200)
        fixture.finalize(repair)
        extraction.respond(correction)
        runCurrent()
        val judgment = fixture.requests.last()
        assertEquals("A mí me gusta el café.", field(judgment.request.input, "attempt"))
        assertEquals("1", field(judgment.request.input, "attemptNumber"))
        judgment.respond("""{"outcome":"accepted","feedback":"Correcto."}""")
        runCurrent()

        assertEquals(2, fixture.requests.size)
        assertEquals(listOf(CorrectionRepairStatus.pending, CorrectionRepairStatus.practiced), fixture.saved.map { it.status })
        assertEquals(RepairAttemptResult.accepted, fixture.saved.last().attempts?.single()?.result)
    }

    @Test fun aSecondRetryNeverInvitesAThirdAttempt() = runTest {
        val fixture = Fixture(this)
        fixture.correction()
        fixture.finalize(fixture.append("Yo gusto el café.", Speaker.user, 200))
        runCurrent()
        fixture.requests.last().respond("""{"outcome":"needsRetry","feedback":"Empieza con «me»."}""")
        runCurrent()
        assertNotNull(fixture.controller.presentation.guidance)

        fixture.finalize(fixture.append("Yo gusto café.", Speaker.user, 300))
        runCurrent()
        assertEquals("2", field(fixture.requests.last().request.input, "attemptNumber"))
        fixture.requests.last().respond("""{"outcome":"needsRetry","feedback":"Seguimos conversando."}""")
        runCurrent()
        fixture.finalize(fixture.append("Ahora quiero hablar de viajes.", Speaker.user, 400))
        runCurrent()

        assertEquals(3, fixture.requests.size)
        assertNull(fixture.controller.presentation.correction)
        assertEquals(listOf(RepairAttemptResult.needsRetry, RepairAttemptResult.needsRetry),
            fixture.saved.last().attempts?.map { it.result })
    }

    @Test fun anOversizedReplyClosesTheExerciseWithoutSendingOrScoringIt() = runTest {
        val fixture = Fixture(this)
        fixture.correction()
        fixture.finalize(fixture.append("x".repeat(2_001), Speaker.user, 200))
        runCurrent()
        assertEquals(1, fixture.requests.size)
        assertEquals(CorrectionRepairStatus.uncertain, fixture.saved.last().status)
        assertNull(fixture.controller.presentation.correction)
    }

    @Test fun skipDiscardsAnInFlightJudgeAndDoesNotSaveAnIncorrectAttempt() = runTest {
        val fixture = Fixture(this)
        fixture.correction()
        fixture.finalize(fixture.append("Yo gusto café.", Speaker.user, 200))
        runCurrent()
        val judge = fixture.requests.last()
        assertTrue(fixture.controller.skip())
        judge.respond("""{"outcome":"needsRetry","feedback":"Synthetic stale answer."}""")
        runCurrent()
        assertEquals(listOf(CorrectionRepairStatus.pending, CorrectionRepairStatus.skipped), fixture.saved.map { it.status })
        assertTrue(fixture.saved.last().attempts.isNullOrEmpty())
    }

    @Test fun aNewTopicEndsRepairWithoutIncorrectEvidence() = runTest {
        val fixture = Fixture(this)
        fixture.correction()
        fixture.finalize(fixture.append("Hablemos del clima.", Speaker.user, 200))
        runCurrent()
        fixture.requests.last().respond("""{"outcome":"newTopic","feedback":""}""")
        runCurrent()
        assertEquals(CorrectionRepairStatus.skipped, fixture.saved.last().status)
        assertTrue(fixture.saved.last().attempts.isNullOrEmpty())
    }

    @Test fun changedRecipientOrEndedSessionCannotSavePendingExtraction() = runTest {
        val fixture = Fixture(this)
        fixture.finalize(fixture.append("Yo gusto café.", Speaker.user, 0))
        fixture.finalize(fixture.append("Di «Me gusta el café».", Speaker.assistant, 100))
        runCurrent()
        val extraction = fixture.requests.single()
        fixture.context = null
        fixture.controller.reset()
        extraction.respond(correction)
        runCurrent()
        assertTrue(fixture.saved.isEmpty())
        assertEquals(ConversationRepairPhase.normal, fixture.controller.presentation.phase)
    }

    @Test fun deviceReplyWaitsForTheJudgmentAndNeverAsksForAThirdRephrasing() = runTest {
        val fixture = Fixture(this)
        fixture.correction()
        val first = fixture.append("Yo gusto café.", Speaker.user, 200)
        fixture.finalize(first); runCurrent()
        val waiting = backgroundScope.async { fixture.controller.guidanceForReply("turn-200") }
        runCurrent()
        assertFalse(waiting.isCompleted)
        fixture.requests.last().respond("""{"outcome":"needsRetry","feedback":"One hint."}""")
        runCurrent()
        assertTrue(waiting.await().orEmpty().contains("one final rephrasing"))
        fixture.finalize(fixture.append("Yo gusto café.", Speaker.user, 300)); runCurrent()
        val last = backgroundScope.async { fixture.controller.guidanceForReply("turn-300") }
        fixture.requests.last().respond("""{"outcome":"needsRetry","feedback":"Continue."}""")
        runCurrent()
        assertTrue(last.await().orEmpty().contains("Do not invite another rephrasing"))
    }

    @Test fun uncertainRepairDefersIndependentAssessmentWithoutRecordingFailure() = runTest {
        val fixture = Fixture(this)
        fixture.correction()
        fixture.finalize(fixture.append("Me gusta el café.", Speaker.user, 200)); runCurrent()
        fixture.requests.last().respond("""{"outcome":"uncertain","feedback":"Unable to verify."}""")
        runCurrent()
        assertEquals(listOf("turn-200:0"), fixture.deferred)
        assertEquals(CorrectionRepairStatus.uncertain, fixture.saved.last().status)
        assertEquals(RepairAttemptResult.uncertain, fixture.saved.last().attempts!!.single().result)
    }

    @Test fun stalledExtractionReturnsToConversationWithinEightSeconds() = runTest {
        val record = SessionRecord(languageID = "es")
        record.append(Fragment(speaker = Speaker.user, text = "Yo gusto café.", startMS = 0, endMS = 1, conversationTurnID = "u"))
        record.append(Fragment(speaker = Speaker.assistant, text = "Di «Me gusta el café».", startMS = 2, endMS = 3, conversationTurnID = "a"))
        val context = RepairConversationContext(record, "voice", "Spanish", "English", null)
        val controller = ConversationRepairController(backgroundScope, { context }, {
            delay(60_000); APIResult(correction, emptyList(), APIUsage(0, 0))
        }, { _, _ -> fail("Timed out extraction must not save"); false })
        controller.finishTurn("u"); controller.finishTurn("a"); runCurrent()
        assertTrue(controller.presentation.pausesCheckIn)
        advanceTimeBy(8_001); runCurrent()
        assertFalse(controller.presentation.pausesCheckIn)
    }

    private class Fixture(private val scope: TestScope) {
        private val record = SessionRecord(languageID = "es")
        var context: RepairConversationContext? = RepairConversationContext(record, "voice-model-capture", "Spanish", "English", "Coffee")
        val requests = mutableListOf<Pending>()
        val saved = mutableListOf<SavedCorrection>()
        val deferred = mutableListOf<String>()
        val controller = ConversationRepairController(scope.backgroundScope, { context }, { request ->
            val reply = CompletableDeferred<APIResult>()
            requests += Pending(request, reply)
            withContext(NonCancellable) { reply.await() }
        }, { _, result -> saved += result; true }, deferAssessment = { _, _, key -> deferred += key })

        fun append(text: String, speaker: Speaker, offset: Int): String {
            val turn = "turn-$offset"
            record.append(Fragment(id = turn, speaker = speaker, text = text, startMS = offset, endMS = offset + 1, conversationTurnID = turn))
            return turn
        }

        fun finalize(turn: String) = controller.finishTurn(turn)

        fun correction() {
            finalize(append("Yo gusto café.", Speaker.user, 0))
            finalize(append("Di «Me gusta el café».", Speaker.assistant, 100))
            scope.runCurrent()
            requests.single().respond(ConversationRepairControllerTest.correction)
            scope.runCurrent()
        }
    }

    private data class Pending(val request: RepairModelRequest, val reply: CompletableDeferred<APIResult>) {
        fun respond(body: String) = reply.complete(APIResult(body, emptyList(), APIUsage(2, 3)))
    }

    companion object {
        private const val correction = """{"kind":"correction","originalQuote":"gusto café","correctedQuote":"Me gusta el café","corrected":"Me gusta el café.","explanation":"Use «me gusta»."}"""
        private fun field(input: String, key: String) = Json.parseToJsonElement(input).jsonObject.getValue(key).jsonPrimitive.content
    }
}
