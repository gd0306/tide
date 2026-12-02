package cn.gd306.tideenglish.core

import java.util.Locale
import java.util.UUID
import kotlinx.serialization.Required
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

@Serializable enum class RepairCorrectionKind { correction, none, uncertain }

@Serializable
data class RepairCorrectionResult(
    val kind: RepairCorrectionKind,
    @Required val originalQuote: String = "",
    @Required val correctedQuote: String = "",
    @Required val corrected: String = "",
    @Required val explanation: String = ""
) {
    internal fun isGrounded(original: String, assistant: String): Boolean {
        if (kind != RepairCorrectionKind.correction || !validPracticeText(originalQuote, 2_000) ||
            !validPracticeText(correctedQuote, 2_000) || !validPracticeText(corrected, 2_000) ||
            !validPracticeText(explanation, 4_000)) return false
        val source = original.canonical()
        val before = originalQuote.canonical()
        val after = correctedQuote.canonical()
        val start = source.indexOf(before)
        if (start < 0 || !assistant.canonical().contains(after)) return false
        fun normalized(text: String) = text.trim { isPracticeWhitespace(it) || it in ".!?…。！？" }.canonical().map { if (isPracticeWhitespace(it)) ' ' else it }.joinToString("").splitToSequence(' ').filter { it.isNotEmpty() }.joinToString(" ").lowercase(Locale.ROOT)
        val result = normalized(corrected)
        return normalized(before) != normalized(after) && normalized(source) != result &&
            (result == normalized(after) || result == normalized(source.replaceRange(start, start + before.length, after)))
    }
}

@Serializable enum class RepairJudgmentOutcome { accepted, needsRetry, skip, newTopic, uncertain }

@Serializable
data class RepairJudgmentResult(val outcome: RepairJudgmentOutcome, val feedback: String)

data class RepairBinding internal constructor(
    val sessionID: String,
    val languageID: String,
    val sourcePassageID: String,
    val revisionKey: String,
    val modelIdentity: String,
    val generation: String
)

internal data class CorrectionContext(val context: String?, val topic: String?) {
    companion object {
        fun capture(session: SessionRecord, preceding: List<Passage>, topic: String?): CorrectionContext {
            val title = topic ?: session.title
            val label = title.substring(0, title.offsetByCodePoints(0, minOf(4_000, title.codePointCount(0, title.length))))
                .takeIf { validPracticeText(it, 4_000) }
            val budget = 4_000 - (label?.codePointCount(0, label.length) ?: 0)
            val rows = preceding.takeLast(2).joinToString("\n") { "${it.speaker.name.uppercase(Locale.ROOT)}: ${it.text}" }
            val snapshot = rows.substring(rows.offsetByCodePoints(rows.length, -minOf(budget, rows.codePointCount(0, rows.length))))
            return CorrectionContext(snapshot.takeIf { validPracticeText(it, budget) }, label)
        }
    }
}

data class RepairExtractionRequest internal constructor(
    val binding: RepairBinding,
    val assistantPassageID: String,
    val assistantRevisionKey: String,
    val original: String,
    val assistant: String,
    val context: String?,
    val topic: String?
) {
    val modelInput get() = buildJsonObject {
        put("user", original)
        put("assistant", assistant)
        put("context", context.orEmpty())
        put("topic", topic.orEmpty())
    }.toString()
}

data class RepairJudgmentRequest internal constructor(
    val binding: RepairBinding,
    val generation: String,
    val passageID: String,
    val revisionKey: String,
    val text: String,
    val attemptNumber: Int,
    val original: String,
    val corrected: String,
    val explanation: String
) {
    val modelInput get() = buildJsonObject {
        put("original", original)
        put("corrected", corrected)
        put("explanation", explanation)
        put("attempt", text)
        put("attemptNumber", attemptNumber)
    }.toString()
}

enum class ConversationRepairPhase { normal, preparing, awaitingRepair, judging, finished }

/** Applies finalized turns supplied by the conversation owner. Model calls and persistence stay outside the state machine. */
class ConversationRepairSession {
    private data class Source(val passageID: String, val revisionKey: String)
    private data class Active(val extraction: RepairExtractionRequest, val correction: SavedCorrection)

    private sealed interface State {
        data object Normal : State
        data class Preparing(val request: RepairExtractionRequest) : State
        data class Awaiting(val active: Active) : State
        data class Judging(val active: Active, val request: RepairJudgmentRequest) : State
        data object Finished : State
    }

    var completedCorrection: SavedCorrection? = null
        private set

    private var state: State = State.Normal
    private var seenSession: String? = null
    private val seenSources = mutableSetOf<Source>()

    val phase: ConversationRepairPhase get() = when (state) {
        State.Normal -> ConversationRepairPhase.normal
        is State.Preparing -> ConversationRepairPhase.preparing
        is State.Awaiting -> ConversationRepairPhase.awaitingRepair
        is State.Judging -> ConversationRepairPhase.judging
        State.Finished -> ConversationRepairPhase.finished
    }

    val pendingCorrection: SavedCorrection? get() = when (val current = state) {
        is State.Awaiting -> current.active.correction
        is State.Judging -> current.active.correction
        else -> null
    }

    /** Guidance for the actual conversation reply, never a separate spoken response. */
    val replyGuidance: String? get() {
        val correction = pendingCorrection ?: return null
        if (correction.attempts.isNullOrEmpty()) {
            return "The learner was just invited to rephrase the last correction. Accept equivalent wording with the same intent and briefly resume the conversation. If the same key error remains in a genuine attempt, provide one hint and invite one final try. Honor a skip or a topic change. If uncertain, resume the conversation. Do not add a new correction or score pronunciation."
        }
        return "This is the last invited rephrasing. Accept equivalent wording with the same intent. Give one brief, friendly reaction and resume the conversation. Honor a skip or a topic change. Do not invite another try, add a new correction, or score pronunciation."
    }

    fun reset() { state = State.Normal; completedCorrection = null }

    fun reconcile(session: SessionRecord?, modelIdentity: String?) {
        if (session == null || modelIdentity == null) { reset(); return }
        val passages = session.passages
        when (val current = state) {
            is State.Preparing -> if (!isCurrent(current.request, session, passages, modelIdentity)) reset()
            is State.Awaiting -> if (!isCurrent(current.active, session, passages, modelIdentity)) reset()
            is State.Judging -> {
                if (!isCurrent(current.active, session, passages, modelIdentity)) reset()
                else {
                    val reply = nextReply(current.active, passages)
                    if (reply == null || reply.id != current.request.passageID || reply.revisionKey != current.request.revisionKey ||
                        reply.text.canonical() != current.request.text.canonical()) state = State.Awaiting(current.active)
                }
            }
            State.Normal, State.Finished -> Unit
        }
    }

    fun beginCorrection(
        session: SessionRecord, sourcePassageID: String, assistantPassageID: String, modelIdentity: String, topic: String? = null
    ): RepairExtractionRequest? {
        reconcile(session, modelIdentity)
        if ((state != State.Normal && state != State.Finished) || session.endedAt != null ||
            session.practiceKind == "correction" || modelIdentity.isEmpty()) return null
        val passages = session.passages
        val index = passages.indexOfFirst { it.id == sourcePassageID && it.speaker == Speaker.user }
        if (index < 0 || index + 1 >= passages.size) return null
        val user = passages[index]
        val assistant = passages[index + 1]
        if (assistant.id != assistantPassageID || assistant.speaker != Speaker.assistant || SpeakingSupport.isHelpRequest(user.text) || !canCheck(user) ||
            !validPracticeText(assistant.text, 4_000)) return null
        if (!session.id.equals(seenSession, ignoreCase = true)) {
            seenSession = session.id
            seenSources.clear()
        }
        if (!seenSources.add(Source(user.id, user.revisionKey))) return null
        val snapshot = CorrectionContext.capture(session, passages.subList(0, index), topic)
        val binding = RepairBinding(session.id, session.languageID, user.id, user.revisionKey, modelIdentity, UUID.randomUUID().toString())
        val request = RepairExtractionRequest(binding, assistant.id, assistant.revisionKey, user.text, assistant.text, snapshot.context, snapshot.topic)
        completedCorrection = null
        state = State.Preparing(request)
        return request
    }

    fun resolveCorrection(
        request: RepairExtractionRequest, result: RepairCorrectionResult?, session: SessionRecord, modelIdentity: String, now: Double = nowSeconds()
    ): SavedCorrection? {
        val pending = (state as? State.Preparing)?.request ?: return null
        if (pending.binding != request.binding) return null
        reconcile(session, modelIdentity)
        if (state !is State.Preparing) return null
        state = State.Normal
        if (result == null || !result.isGrounded(pending.original, pending.assistant)) return null
        val correction = SavedCorrection(languageID = session.languageID, original = pending.original, corrected = result.corrected,
            explanation = result.explanation, createdAt = now, sourceSessionID = session.id, sourcePassageID = pending.binding.sourcePassageID,
            revisionKey = pending.binding.revisionKey, context = pending.context, topic = pending.topic,
            origin = CorrectionOrigin.conversation, status = CorrectionRepairStatus.pending)
        try { PracticeLibrary(corrections = mutableListOf(correction)).validate() } catch (_: ArchiveError) { return null }
        state = State.Awaiting(Active(pending, correction))
        return correction
    }

    fun beginAttempt(session: SessionRecord, passageID: String, modelIdentity: String): RepairJudgmentRequest? {
        reconcile(session, modelIdentity)
        val active = (state as? State.Awaiting)?.active ?: return null
        val correction = active.correction
        val attempts = correction.attempts.orEmpty()
        val reply = nextReply(active, session.passages) ?: return null
        if (attempts.size >= 2 || reply.id != passageID) return null
        if (!canCheck(reply)) { finish(correction, CorrectionRepairStatus.uncertain); return null }
        val request = RepairJudgmentRequest(active.extraction.binding, UUID.randomUUID().toString(), reply.id, reply.revisionKey,
            reply.text, attempts.size + 1, correction.original, correction.corrected, correction.explanation)
        state = State.Judging(active, request)
        return request
    }

    fun resolveAttempt(
        request: RepairJudgmentRequest, result: RepairJudgmentResult?, session: SessionRecord, modelIdentity: String, now: Double = nowSeconds()
    ): SavedCorrection? {
        val pending = (state as? State.Judging)?.request ?: return null
        if (pending.generation != request.generation) return null
        reconcile(session, modelIdentity)
        val active = (state as? State.Judging)?.active ?: return null
        if (result == null) return finish(active.correction, CorrectionRepairStatus.uncertain)
        val outcome = when (result.outcome) {
            RepairJudgmentOutcome.skip, RepairJudgmentOutcome.newTopic -> return finish(active.correction, CorrectionRepairStatus.skipped)
            RepairJudgmentOutcome.accepted -> RepairAttemptResult.accepted
            RepairJudgmentOutcome.needsRetry -> RepairAttemptResult.needsRetry
            RepairJudgmentOutcome.uncertain -> RepairAttemptResult.uncertain
        }
        val attempt = RepairAttempt(pending.text, result.feedback, outcome, now, pending.passageID, pending.revisionKey)
        if (!attempt.isValid()) return finish(active.correction, CorrectionRepairStatus.uncertain)
        val correction = active.correction.copy(attempts = active.correction.attempts.orEmpty() + attempt)
        if (outcome == RepairAttemptResult.needsRetry && pending.attemptNumber == 1) {
            state = State.Awaiting(active.copy(correction = correction))
            return correction
        }
        return finish(correction, if (outcome == RepairAttemptResult.uncertain) CorrectionRepairStatus.uncertain else CorrectionRepairStatus.practiced)
    }

    fun skip(session: SessionRecord, modelIdentity: String): SavedCorrection? {
        reconcile(session, modelIdentity)
        return pendingCorrection?.let { finish(it, CorrectionRepairStatus.skipped) }
    }

    private fun finish(correction: SavedCorrection, status: CorrectionRepairStatus): SavedCorrection {
        val saved = correction.copy(status = status)
        completedCorrection = saved
        state = State.Finished
        return saved
    }

    private fun canCheck(passage: Passage) =
        passage.speaker == Speaker.user && validPracticeCorrectionSource(passage.text, passage.id, passage.revisionKey)

    private fun isCurrent(active: Active, session: SessionRecord, passages: List<Passage>, modelIdentity: String) =
        isCurrent(active.extraction, session, passages, modelIdentity) && active.correction.attempts.orEmpty().all { it.matches(passages) }

    private fun isCurrent(request: RepairExtractionRequest, session: SessionRecord, passages: List<Passage>, modelIdentity: String): Boolean {
        val binding = request.binding
        if (session.endedAt != null || !session.id.equals(binding.sessionID, ignoreCase = true) ||
            session.languageID != binding.languageID || modelIdentity != binding.modelIdentity) return false
        val source = passages.indexOfFirst {
            it.id == binding.sourcePassageID && it.revisionKey == binding.revisionKey && it.speaker == Speaker.user &&
                it.text.canonical() == request.original.canonical()
        }
        if (source < 0) return false
        val assistant = passages.getOrNull(source + 1) ?: return false
        return assistant.speaker == Speaker.assistant && assistant.id == request.assistantPassageID &&
            assistant.revisionKey == request.assistantRevisionKey && assistant.text.canonical() == request.assistant.canonical()
    }

    private fun nextReply(active: Active, passages: List<Passage>): Passage? {
        val previousID = active.correction.attempts?.lastOrNull()?.passageID ?: active.extraction.assistantPassageID
        val previous = passages.indexOfFirst { it.id == previousID }
        if (previous < 0) return null
        return passages.drop(previous + 1).firstOrNull { it.speaker == Speaker.user }
    }
}
