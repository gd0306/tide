package cn.gd306.tideenglish.core

import java.util.UUID
import java.util.Locale
import kotlinx.serialization.Serializable

@Serializable
data class SavedExpression(
    val id: String = UUID.randomUUID().toString(), val languageID: String, val text: String,
    val meaning: String, val context: String, val createdAt: Double = nowSeconds(),
    val sourceSessionID: String? = null, val sourcePassageID: String? = null, val revisionKey: String? = null
)
@Serializable enum class CorrectionOrigin { conversation, manual }
@Serializable enum class RepairAttemptResult { accepted, needsRetry, uncertain }

@Serializable
enum class CorrectionRepairStatus(internal val progress: Int) {
    pending(0), practiced(3), skipped(2), uncertain(1)
}

@Serializable
data class RepairAttempt(
    val text: String,
    val feedback: String,
    val result: RepairAttemptResult,
    val createdAt: Double,
    val passageID: String,
    val revisionKey: String
) {
    internal fun isValid() = validPracticeCorrectionSource(text, passageID, revisionKey) &&
        validPracticeText(feedback, 4_000) && validPracticeDate(createdAt)

    internal fun matches(passages: List<Passage>) = passages.any {
        it.speaker == Speaker.user && it.id == passageID && it.revisionKey == revisionKey && it.text.canonical() == text.canonical()
    }
}

@Serializable
data class SavedCorrection(
    val id: String = UUID.randomUUID().toString(), val languageID: String, val original: String,
    val corrected: String, val explanation: String, val createdAt: Double = nowSeconds(),
    val sourceSessionID: String, val sourcePassageID: String, val revisionKey: String, val rehearsedAt: Double? = null,
    val context: String? = null, val topic: String? = null, val origin: CorrectionOrigin? = null,
    val attempts: List<RepairAttempt>? = null, val status: CorrectionRepairStatus? = null
) {
    fun matches(sessions: List<SessionRecord>): Boolean {
        val session = sessions.firstOrNull { it.id.equals(sourceSessionID, true) && it.languageID == languageID } ?: return false
        val passage = session.passages.firstOrNull { it.id == sourcePassageID && it.speaker == Speaker.user } ?: return false
        return passage.revisionKey == revisionKey && passage.text.canonical() == original.canonical()
    }

    /** Persist assistance only for verified attempts from this conversation. */
    internal fun orderedAttempts(session: SessionRecord): List<RepairAttempt> {
        val passages = session.passages
        val source = passages.indexOfFirst { it.id == sourcePassageID }
        if (!matches(listOf(session)) || source < 0 || passages.getOrNull(source + 1)?.speaker != Speaker.assistant) return emptyList()
        var previous = source + 1
        return attempts.orEmpty().filter { attempt ->
            val index = passages.indexOfFirst { it.id == attempt.passageID }
            if (index <= previous || !attempt.matches(listOf(passages[index]))) false
            else { previous = index; true }
        }
    }

    fun markAssistedAttempts(session: SessionRecord) {
        if (origin != CorrectionOrigin.conversation || attempts.isNullOrEmpty() || !matches(listOf(session))) return
        val confirmed = orderedAttempts(session).filter { it.result != RepairAttemptResult.uncertain }
            .distinctBy { it.passageID }.associateBy { it.passageID }
        val fragmentIDs = session.passages.filter { confirmed[it.id]?.matches(listOf(it)) == true }
            .flatMap { passage -> passage.fragments.map { it.id } }.toSet()
        for (index in session.fragments.indices) {
            val fragment = session.fragments[index]
            if (fragment.id in fragmentIDs) session.fragments[index] = fragment.copy(repairAssisted = true)
        }
    }

    internal fun updating(incoming: SavedCorrection): SavedCorrection {
        val hasSnapshot = context != null || topic != null
        return copy(
            context = if (hasSnapshot) context else incoming.context,
            topic = if (hasSnapshot) topic else incoming.topic,
            origin = if (incoming.origin == CorrectionOrigin.conversation || origin == null) incoming.origin else origin,
            rehearsedAt = listOfNotNull(rehearsedAt, incoming.rehearsedAt).maxOrNull(),
            status = listOfNotNull(status, incoming.status).maxByOrNull { it.progress },
            attempts = if (attempts == null && incoming.attempts == null) null else
                (attempts.orEmpty() + incoming.attempts.orEmpty()).distinctBy { it.passageID }.sortedBy { it.createdAt }.take(2)
        )
    }
}

// Unicode White_Space, explicitly shared with Swift.
internal fun isPracticeWhitespace(c: Char) = c.code in 0x09..0x0d || c == '\u0020' || c == '\u0085' || c == '\u00a0' || c == '\u1680' || c.code in 0x2000..0x200a || c == '\u2028' || c == '\u2029' || c == '\u202f' || c == '\u205f' || c == '\u3000'

internal fun validPracticeText(value: String, limit: Int) =
    value.any { !isPracticeWhitespace(it) } && value.codePointCount(0, value.length) <= limit &&
        value.codePoints().noneMatch { it in 0xD800..0xDFFF }

internal fun validPracticeCorrectionSource(original: String, passageID: String, revision: String) =
    validPracticeText(original, 2_000) && validPracticeText(passageID, 4_000) && validPracticeText(revision, 4_000)

private fun validPracticeDate(date: Double) = date.isFinite() && date in -63114076800.0..63113904000.0

@Serializable
data class PracticeLibrary(
    var expressions: MutableList<SavedExpression> = mutableListOf(),
    var corrections: MutableList<SavedCorrection> = mutableListOf()
) {
    private fun normalized(text: String) = text.trim(::isPracticeWhitespace).canonical().lowercase(Locale.ROOT)
    fun saveExpression(value: SavedExpression): SavedExpression {
        PracticeLibrary(expressions = mutableListOf(value)).validate()
        expressions.firstOrNull { it.languageID == value.languageID && normalized(it.text) == normalized(value.text) }?.let { return it }
        val candidate = copy(expressions = (expressions + value).toMutableList()); candidate.validate()
        expressions.add(value); return value
    }
    fun saveCorrection(value: SavedCorrection, sessions: List<SessionRecord>): Boolean {
        val session = sessions.firstOrNull { it.id.equals(value.sourceSessionID, true) } ?: return false
        if (!value.matches(listOf(session)) || value.orderedAttempts(session).size != value.attempts.orEmpty().size) return false
        PracticeLibrary(corrections = mutableListOf(value)).validate()
        val candidate = copy(corrections = corrections.toMutableList())
        if (!candidate.upsert(value)) return false
        candidate.validate()
        corrections.clear()
        corrections.addAll(candidate.corrections)
        return true
    }
    fun deleteExpression(id: String) { expressions.removeAll { it.id.equals(id, true) } }
    fun deleteCorrection(id: String) { corrections.removeAll { it.id.equals(id, true) } }
    fun invalidateCorrections(sessions: List<SessionRecord>) {
        val byID = sessions.associateBy { it.id.lowercase(Locale.ROOT) }
        val cached = mutableMapOf<String, Map<String, Passage>>()
        val valid = corrections.mapNotNull { correction ->
            val key = correction.sourceSessionID.lowercase(Locale.ROOT)
            val session = byID[key] ?: return@mapNotNull null
            if (session.languageID != correction.languageID) return@mapNotNull null
            val passages = cached.getOrPut(key) { session.passages.filter { it.speaker == Speaker.user }.associateBy { it.id } }
            val passage = passages[correction.sourcePassageID] ?: return@mapNotNull null
            if (passage.revisionKey != correction.revisionKey || passage.text.canonical() != correction.original.canonical()) return@mapNotNull null
            val attempts = correction.attempts ?: return@mapNotNull correction
            val remaining = correction.orderedAttempts(session)
            if (remaining.size == attempts.size) return@mapNotNull correction
            val status = if (correction.status == CorrectionRepairStatus.practiced &&
                remaining.none { it.result == RepairAttemptResult.accepted } && remaining.size < 2) CorrectionRepairStatus.uncertain else correction.status
            correction.copy(attempts = remaining, status = status)
        }
        corrections.clear()
        corrections.addAll(valid)
    }
    internal fun markAssistedAttempts(sessions: List<SessionRecord>) {
        val bySession = corrections.filter { it.origin == CorrectionOrigin.conversation && !it.attempts.isNullOrEmpty() }
            .groupBy { it.sourceSessionID.lowercase(Locale.ROOT) }
        for (session in sessions) {
            bySession[session.id.lowercase(Locale.ROOT)].orEmpty().forEach { it.markAssistedAttempts(session) }
        }
    }
    fun merging(incoming: PracticeLibrary): PracticeLibrary {
        incoming.validate()
        val out = PracticeLibrary(expressions.toMutableList(), corrections.toMutableList())
        incoming.expressions.filter { item -> out.expressions.none { it.id.equals(item.id, true) } }.forEach { out.saveExpression(it) }
        incoming.corrections.forEach { out.upsert(it) }
        out.validate(); return out
    }
    private fun upsert(value: SavedCorrection): Boolean {
        fun sameSource(prior: SavedCorrection) = prior.sourceSessionID.equals(value.sourceSessionID, true) &&
            prior.languageID == value.languageID && prior.sourcePassageID == value.sourcePassageID &&
            prior.revisionKey == value.revisionKey && normalized(prior.corrected) == normalized(value.corrected)
        val sameID = corrections.indexOfFirst { it.id.equals(value.id, true) }
        if (sameID >= 0 && !sameSource(corrections[sameID])) return false
        val index = sameID.takeIf { it >= 0 } ?: corrections.indexOfFirst(::sameSource)
        if (index < 0) {
            corrections.add(value)
        } else {
            val updated = corrections[index].updating(value)
            if (updated == corrections[index]) return false
            corrections[index] = updated
        }
        return true
    }
    fun validate() {
        val validText = ::validPracticeText
        val validDate = ::validPracticeDate
        fun validUUID(s: String) = try { UUID.fromString(s).toString().equals(s, true) } catch (_: IllegalArgumentException) { false }
        if (expressions.size > 2000 || corrections.size > 2000 || expressions.map { it.id.lowercase(Locale.ROOT) }.toSet().size != expressions.size || corrections.map { it.id.lowercase(Locale.ROOT) }.toSet().size != corrections.size) throw ArchiveError.INVALID
        expressions.forEach { e ->
            if (LanguageRegistry.get(e.languageID) == null) throw ArchiveError.UNSUPPORTED_LANGUAGE
            if (!validUUID(e.id) || e.sourceSessionID?.let { !validUUID(it) } == true || !validText(e.text, 2000) || !validText(e.meaning, 4000) || !validText(e.context, 4000) || !validDate(e.createdAt) || e.sourcePassageID?.let { !validText(it, 4000) } == true || e.revisionKey?.let { !validText(it, 4000) } == true) throw ArchiveError.INVALID
        }
        corrections.forEach { c ->
            if (LanguageRegistry.get(c.languageID) == null) throw ArchiveError.UNSUPPORTED_LANGUAGE
            val attempts = c.attempts.orEmpty()
            val topicSize = c.topic?.let { it.codePointCount(0, it.length) } ?: 0
            if (!validUUID(c.id) || !validUUID(c.sourceSessionID) || !validPracticeCorrectionSource(c.original, c.sourcePassageID, c.revisionKey) ||
                !validText(c.corrected, 2_000) || !validText(c.explanation, 4_000) || !validDate(c.createdAt) ||
                c.rehearsedAt?.let { !validDate(it) } == true || c.topic?.let { !validText(it, 4_000) } == true ||
                c.context?.let { !validText(it, 4_000 - topicSize) } == true || attempts.size > 2 ||
                attempts.map { it.passageID }.toSet().size != attempts.size ||
                (c.status == CorrectionRepairStatus.practiced && attempts.none { it.result == RepairAttemptResult.accepted } &&
                    !(attempts.size == 2 && attempts.all { it.result == RepairAttemptResult.needsRetry })) ||
                attempts.any { it.passageID == c.sourcePassageID || !it.isValid() }) throw ArchiveError.INVALID
        }
    }
}
