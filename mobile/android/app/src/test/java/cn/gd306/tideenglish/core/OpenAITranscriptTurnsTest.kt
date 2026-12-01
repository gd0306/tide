package cn.gd306.tideenglish.core

import kotlinx.serialization.json.*
import org.junit.Assert.*
import org.junit.Test

class OpenAITranscriptTurnsTest {
    private fun event(type: String, vararg fields: Pair<String, String>) = buildJsonObject {
        put("type", type); fields.forEach { (key, value) -> put(key, value) }
    }
    @Test fun finalWithoutNewTextCompletesOnceAndKeepsFastTurnsDistinct() {
        val state = OpenAITranscriptTurns()
        val first = state.normalize(event("response.audio_transcript.delta", "item_id" to "a1", "delta" to "Try again."))
        assertEquals("openai:assistant:a1", first.first()["turn_id"]!!.jsonPrimitive.content)
        val final = event("response.audio_transcript.done", "item_id" to "a1", "transcript" to "Try again.")
        assertEquals("session.transcript.completed", state.normalize(final).single()["type"]!!.jsonPrimitive.content)
        assertTrue(state.normalize(final).isEmpty())
        val user = state.normalize(event("conversation.item.input_audio_transcription.completed", "item_id" to "u2", "transcript" to "I went."))
        assertEquals("openai:user:u2", user.first()["turn_id"]!!.jsonPrimitive.content)
    }
    @Test fun divergentFinalInvalidatesInsteadOfAppendingAnotherUtterance() {
        val state = OpenAITranscriptTurns()
        state.normalize(event("conversation.item.input_audio_transcription.delta", "item_id" to "u", "delta" to "I go"))
        val final = state.normalize(event("conversation.item.input_audio_transcription.completed", "item_id" to "u", "transcript" to "I went"))
        assertEquals("session.transcript.invalidated", final.single()["type"]!!.jsonPrimitive.content)
    }
    @Test fun legacyCaptionsDoNotInventACompletedTurn() {
        val state = OpenAITranscriptTurns()
        val legacy = event("session.output_transcript.delta", "delta" to "Hello")
        assertEquals(listOf(legacy), state.normalize(legacy))
    }
    @Test fun normalizedProviderTurnIDsRemainCompatibleWithTheirCompletion() {
        val state = OpenAITranscriptTurns()
        val delta = state.normalize(event("session.output_transcript.delta", "turn_id" to "provider-turn", "delta" to "Hello."))
        val final = state.normalize(event("session.transcript.completed", "turn_id" to "provider-turn"))
        assertEquals(final.first()["turn_id"], delta.first()["turn_id"])
    }
    @Test fun transcriptAndTurnHistoryAreBounded() {
        assertThrows(OpenAITranscriptTurns.LimitException::class.java) {
            OpenAITranscriptTurns().normalize(event("response.audio_transcript.delta", "item_id" to "a", "delta" to "a".repeat(32_769)))
        }
        val state = OpenAITranscriptTurns()
        repeat(4_096) { state.normalize(event("response.audio_transcript.done", "item_id" to "a-$it", "transcript" to "Yes.")) }
        assertThrows(OpenAITranscriptTurns.LimitException::class.java) {
            state.normalize(event("response.audio_transcript.done", "item_id" to "overflow", "transcript" to "Yes."))
        }
    }
}
