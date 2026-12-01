package cn.gd306.tideenglish.core

import java.util.UUID
import kotlinx.serialization.json.*

/** Normalizes explicit WebRTC utterances without guessing boundaries for legacy captions. */
class OpenAITranscriptTurns(private val clock: () -> Long = { System.nanoTime() / 1_000_000 }) {
    class LimitException : Exception("Voice transcript limit reached")
    private data class Turn(var text: String = "", val start: Int, var finished: Boolean = false)
    private val started = clock()
    private val starts = mutableMapOf<String, Int>()
    private val turns = mutableMapOf<String, Turn>()
    private val events = LinkedHashSet<String>()
    private val elapsed get() = (clock() - started).coerceIn(0, (Int.MAX_VALUE - 1).toLong()).toInt()

    fun normalize(event: JsonObject): List<JsonObject> {
        val type = event.string("type") ?: return listOf(event)
        if (type == "input_audio_buffer.speech_started") event.string("item_id")?.let {
            rememberStart(it, event.number("audio_start_ms") ?: elapsed)
        }
        if (type == "response.created") (event["response"] as? JsonObject)?.string("id")?.let { rememberStart(it, elapsed) }
        val speaker = when (type) {
            "session.input_transcript.delta", "session.input_transcript.completed", "session.input_transcript.done",
            "conversation.item.input_audio_transcription.delta", "conversation.item.input_audio_transcription.completed" -> Speaker.user
            "session.output_transcript.delta", "session.output_transcript.completed", "session.output_transcript.done",
            "response.output_audio_transcript.delta", "response.output_audio_transcript.done",
            "response.audio_transcript.delta", "response.audio_transcript.done" -> Speaker.assistant
            else -> return listOf(event)
        }
        val nativeID = event.string("turn_id") ?: event.string("item_id") ?: event.string("response_id")
        if (nativeID.isNullOrEmpty() || nativeID.codePointCount(0, nativeID.length) > 3_900) return listOf(event)
        event.string("event_id")?.let {
            if (it.toByteArray().size > 16_384) throw LimitException()
            if (!events.add(it)) return emptyList()
            if (events.size > 2_048) events.remove(events.first())
        }
        val turnID = event.string("turn_id") ?: "openai:${speaker.name}:$nativeID"
        if (turnID !in turns && turns.size >= 4_096) throw LimitException()
        val turn = turns[turnID] ?: Turn(start = event.number("start_ms") ?: starts[nativeID]
            ?: event.string("response_id")?.let(starts::get) ?: elapsed)
        if (turn.finished || turn.start < 0 || turn.start == Int.MAX_VALUE) return emptyList()
        val final = !type.endsWith(".delta")
        var delta = event.string("delta").orEmpty()
        if (final) {
            turn.finished = true
            event.string("transcript")?.takeIf(String::isNotEmpty)?.let { full ->
                if (full.toByteArray().size > 32_768) throw LimitException()
                if (!full.startsWith(turn.text)) {
                    turns[turnID] = turn
                    return listOf(buildJsonObject { put("type", "session.transcript.invalidated"); put("turn_id", turnID) })
                }
                delta = full.substring(turn.text.length)
            }
        }
        if (turn.text.toByteArray().size + delta.toByteArray().size > 32_768) throw LimitException()
        turn.text += delta
        turns[turnID] = turn
        return buildList {
            if (delta.isNotEmpty()) add(buildJsonObject {
                put("type", if (speaker == Speaker.user) "session.input_transcript.delta" else "session.output_transcript.delta")
                put("delta", delta); put("turn_id", turnID); put("event_id", event.string("event_id") ?: UUID.randomUUID().toString())
                put("start_ms", turn.start); put("end_ms", maxOf(turn.start + 1, event.number("end_ms") ?: elapsed))
            })
            if (final) add(buildJsonObject { put("type", "session.transcript.completed"); put("turn_id", turnID) })
        }
    }
    private fun rememberStart(id: String, value: Int) {
        if (id.toByteArray().size > 16_384 || (id !in starts && starts.size >= 8_192)) throw LimitException()
        starts[id] = value
    }
    private fun JsonObject.string(key: String) = (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.contentOrNull
    private fun JsonObject.number(key: String) = (this[key] as? JsonPrimitive)?.intOrNull
}
