package cn.gd306.tideenglish

import cn.gd306.tideenglish.core.*
import cn.gd306.tideenglish.network.APIResult
import cn.gd306.tideenglish.network.APIUsage
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Job
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.json.*

internal data class RepairConversationContext(
    val session: SessionRecord,
    val modelIdentity: String,
    val languageName: String,
    val meaningLanguage: String,
    val topic: String?,
)

internal data class RepairModelRequest(
    val instructions: String,
    val input: String,
    val schema: JsonObject,
)

internal data class RepairPresentation(
    val phase: ConversationRepairPhase = ConversationRepairPhase.normal,
    val correction: SavedCorrection? = null,
    val guidance: String? = null,
) {
    val pausesCheckIn get() = phase == ConversationRepairPhase.preparing || correction != null
}

/** Receives finalized transcript boundaries. Each helper only reads or judges the one recorded exchange. */
internal class ConversationRepairController(
    private val scope: CoroutineScope,
    private val current: () -> RepairConversationContext?,
    private val request: suspend (RepairModelRequest) -> APIResult,
    private val save: (String, SavedCorrection) -> Boolean,
    private val onUsage: (String, APIUsage) -> Unit = { _, _ -> },
    private val deferAssessment: (String, String, String) -> Unit = { _, _, _ -> },
    private val onChange: (RepairPresentation) -> Unit = {},
) {
    private val machine = ConversationRepairSession()
    private val finalized = mutableMapOf<String, String>()
    private val attempted = mutableSetOf<Pair<String, String>>()
    private var sessionID: String? = null
    private var work: Job? = null
    private var revision = 0L
    private val replyInstructions = mutableMapOf<String, String>()
    private var judgingPassageID: String? = null

    var presentation = RepairPresentation(); private set

    fun finishTurn(turnID: String) {
        val context = context() ?: return
        val passage = context.session.passages.singleOrNull {
            it.fragments.all { fragment -> fragment.conversationTurnID == turnID }
        } ?: return
        finishPassage(passage)
    }

    fun finishPassage(passage: Passage) {
        val context = context() ?: return
        if (context.session.passages.none { it.id == passage.id && it.revisionKey == passage.revisionKey }) return
        finalized[passage.id] = passage.revisionKey
        drive(context)
    }

    fun transcriptChanged() {
        val context = context() ?: return
        val before = machine.phase
        val passages = context.session.passages.associate { it.id to it.revisionKey }
        finalized.entries.removeAll { (id, key) -> passages[id] != key }
        machine.reconcile(context.session, context.modelIdentity)
        if (machine.phase != before) {
            cancelWork()
            sync()
            drive(context)
        }
    }

    fun skip(): Boolean {
        val context = context() ?: return false
        val correction = machine.skip(context.session, context.modelIdentity) ?: return false
        judgingPassageID?.let { replyInstructions[it] = continueWithoutRepair }
        cancelWork()
        sync()
        return save(context.session.id, correction)
    }

    fun reset() {
        cancelWork()
        machine.reset()
        sessionID = null
        finalized.clear()
        replyInstructions.clear()
        judgingPassageID = null
        attempted.clear()
        sync()
    }

    suspend fun guidanceForReply(passageID: String): String? {
        val captured = context() ?: return null
        while (work != null) work?.join()
        val latest = context()?.takeIf { it.session.id == captured.session.id && it.modelIdentity == captured.modelIdentity } ?: return null
        if (latest.session.passages.none { it.id == passageID }) return null
        return replyInstructions[passageID] ?: machine.replyGuidance
    }

    private fun context(): RepairConversationContext? {
        val value = current()?.takeIf { it.session.endedAt == null }
        if (value == null || value.session.id != sessionID) {
            reset()
            sessionID = value?.session?.id
        }
        return value
    }

    private fun drive(context: RepairConversationContext) {
        val session = context.session
        val identity = context.modelIdentity
        val passages = session.passages
        when (machine.phase) {
            ConversationRepairPhase.awaitingRepair -> {
                val input = passages.asSequence().filter { it.speaker == Speaker.user && isFinal(it) }
                    .mapNotNull { machine.beginAttempt(session, it.id, identity) }.firstOrNull()
                if (input == null) {
                    machine.completedCorrection?.let { correction ->
                        session.passages.lastOrNull { it.speaker == Speaker.user }?.let {
                            replyInstructions[it.id] = continueWithoutRepair
                            deferAssessment(session.id, it.id, it.revisionKey)
                        }
                        if (!save(session.id, correction)) reset()
                        sync()
                    }
                    return
                }
                attempted += input.passageID to input.revisionKey
                judgingPassageID = input.passageID
                val prompt = PracticePrompts.repairJudgment(context.languageName, context.meaningLanguage)
                launch<RepairJudgmentResult>(context, RepairModelRequest(prompt, input.modelInput, judgmentSchema)) { latest, result ->
                    machine.resolveAttempt(input, result, latest.session, latest.modelIdentity)?.also {
                        if (it.status == CorrectionRepairStatus.uncertain) deferAssessment(latest.session.id, input.passageID, input.revisionKey)
                        replyInstructions[input.passageID] = reply(result?.outcome, input.attemptNumber)
                        judgingPassageID = null
                    }
                }
            }
            ConversationRepairPhase.normal, ConversationRepairPhase.finished -> {
                val pair = passages.zipWithNext().lastOrNull { (user, assistant) ->
                    user.speaker == Speaker.user && assistant.speaker == Speaker.assistant &&
                        isFinal(user) && isFinal(assistant)
                } ?: return
                if ((pair.first.id to pair.first.revisionKey) in attempted) return
                val input = machine.beginCorrection(session, pair.first.id, pair.second.id, identity, context.topic) ?: return
                val prompt = PracticePrompts.repairExtraction(context.languageName, context.meaningLanguage)
                launch<RepairCorrectionResult>(context, RepairModelRequest(prompt, input.modelInput, extractionSchema)) { latest, result ->
                    machine.resolveCorrection(input, result, latest.session, latest.modelIdentity)
                }
            }
            ConversationRepairPhase.preparing, ConversationRepairPhase.judging -> Unit
        }
    }

    private inline fun <reified T> launch(
        captured: RepairConversationContext,
        modelRequest: RepairModelRequest,
        crossinline resolve: (RepairConversationContext, T?) -> SavedCorrection?,
    ) {
        val token = ++revision
        val job = scope.launch(start = CoroutineStart.LAZY) {
            val answer = try { withTimeoutOrNull(8_000) { request(modelRequest) } }
            catch (cancelled: CancellationException) { throw cancelled }
            catch (_: Exception) { null }
            ensureActive()
            if (token != revision) return@launch
            work = null
            val latest = context()?.takeIf {
                it.session.id == captured.session.id && it.modelIdentity == captured.modelIdentity
            } ?: run { reset(); return@launch }
            val decoded = answer?.let { runCatching { Json.decodeFromString<T>(it.text) }.getOrNull() }
            val correction = resolve(latest, decoded)
            if (answer != null) onUsage(latest.session.id, answer.usage)
            if (correction != null && !save(latest.session.id, correction)) reset()
            sync()
            context()?.let(::drive)
        }
        work = job
        sync()
        job.start()
    }

    private fun isFinal(passage: Passage) = finalized[passage.id] == passage.revisionKey

    private fun cancelWork() {
        revision++
        work?.cancel()
        work = null
    }

    private fun sync() {
        val next = RepairPresentation(machine.phase, machine.pendingCorrection, machine.replyGuidance)
        if (next != presentation) {
            presentation = next
            onChange(next)
        }
    }

    companion object {
        private const val continueWithoutRepair = "Continue naturally with the learner’s intent. Do not score, add a correction or invite another rephrasing in this reply."
        private fun reply(outcome: RepairJudgmentOutcome?, attempt: Int): String = when {
            outcome == RepairJudgmentOutcome.accepted -> "The learner rephrased the corrected idea successfully. Briefly acknowledge it and return to the topic. Do not add a correction or another invitation in this reply."
            outcome == RepairJudgmentOutcome.needsRetry && attempt == 1 -> "The same key error remains. Give one short cue about the last correction and invite one final rephrasing."
            outcome == RepairJudgmentOutcome.needsRetry -> "Give one short, supportive reaction and continue the topic. Do not invite another rephrasing or add a correction in this reply."
            else -> continueWithoutRepair
        }

        private fun stringSchema() = buildJsonObject { put("type", "string") }
        private fun enumSchema(vararg values: String) = buildJsonObject {
            put("type", "string")
            put("enum", JsonArray(values.map(::JsonPrimitive)))
        }
        private fun objectSchema(vararg fields: Pair<String, JsonObject>) = buildJsonObject {
            put("type", "object")
            put("properties", JsonObject(fields.toMap()))
            put("required", JsonArray(fields.map { JsonPrimitive(it.first) }))
            put("additionalProperties", false)
        }
        private val extractionSchema = objectSchema(
            "kind" to enumSchema("correction", "none", "uncertain"),
            "originalQuote" to stringSchema(), "correctedQuote" to stringSchema(),
            "corrected" to stringSchema(), "explanation" to stringSchema(),
        )
        private val judgmentSchema = objectSchema(
            "outcome" to enumSchema("accepted", "needsRetry", "skip", "newTopic", "uncertain"),
            "feedback" to stringSchema(),
        )
    }
}
