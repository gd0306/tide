package cn.gd306.tideenglish.core

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.floor
import kotlin.math.roundToLong

/** A local-calendar projection of connected calls, shared across learning languages. */
class DailyCheckIn(
    records: List<SessionRecord>,
    activeCall: SessionRecord? = null,
    now: Double,
    private val zone: ZoneId,
) {
    companion object { const val GOAL = 300 }
    private data class Interval(val start: Double, val end: Double)
    val today: LocalDate = localDay(now)
    private val milliseconds: Map<LocalDate, Long>

    init {
        val intervals = records.mapNotNull { record ->
            if (record.id == activeCall?.id) null else interval(record, now, active = false)
        }.toMutableList()
        activeCall?.let { interval(it, now, active = true) }?.let(intervals::add)
        intervals.sortBy { it.start }
        val merged = mutableListOf<Interval>()
        for (item in intervals) {
            val previous = merged.lastOrNull()
            if (previous != null && item.start <= previous.end) {
                merged[merged.lastIndex] = Interval(previous.start, maxOf(previous.end, item.end))
            } else {
                merged.add(item)
            }
        }
        val totals = mutableMapOf<LocalDate, Long>()
        for (item in merged) {
            var cursor = item.start
            while (cursor < item.end) {
                val day = localDay(cursor)
                val midnight = day.plusDays(1).atStartOfDay(zone).toEpochSecond() - APPLE_EPOCH_UNIX_SECONDS
                val next = minOf(midnight, item.end)
                if (next <= cursor) break
                totals[day] = totals.getOrDefault(day, 0L) + epochMilliseconds(next) - epochMilliseconds(cursor)
                cursor = next
            }
        }
        milliseconds = totals
    }

    private fun localDay(seconds: Double): LocalDate =
        Instant.ofEpochSecond(floor(seconds + APPLE_EPOCH_UNIX_SECONDS).toLong()).atZone(zone).toLocalDate()

    private fun interval(record: SessionRecord, now: Double, active: Boolean): Interval? {
        val end: Double
        val start: Double
        val connected = record.voiceConnectedAt
        if (connected != null) {
            start = connected
            end = minOf(if (active) now else record.voiceCountedThrough ?: return null, now)
        } else {
            end = record.endedAt ?: return null
            if (end > now || record.endReason == "Imported unfinished conversation" || record.providerID?.startsWith("local-") == true) return null
            start = when {
                record.usageFinal && record.voiceSeconds.isFinite() && record.voiceSeconds > 0 ->
                    maxOf(record.startedAt, end - record.voiceSeconds)
                else -> return null
            }
        }
        val elapsed = end - start
        return if (elapsed.isFinite() && elapsed > 0 && elapsed <= 86_400) Interval(start, end) else null
    }

    private fun epochMilliseconds(seconds: Double): Long = (seconds * 1_000).roundToLong()
    internal fun exactSeconds(day: LocalDate): Double = milliseconds.getOrDefault(day, 0L) / 1_000.0
    fun seconds(day: LocalDate): Int = (milliseconds.getOrDefault(day, 0L) / 1_000).toInt()
    fun completed(day: LocalDate): Boolean = seconds(day) >= GOAL

    val currentStreak: Int get() {
        var day = if (completed(today)) today else today.minusDays(1)
        var count = 0
        while (completed(day)) {
            count++
            day = day.minusDays(1)
        }
        return count
    }
}

/** Batches normal persistence while saving as soon as the daily goal is reached. */
class DailyCheckInCheckpoint {
    private var day: LocalDate? = null
    private var goalAt: Double? = null

    fun needsSave(call: SessionRecord, records: List<SessionRecord>, now: Double, zone: ZoneId): Boolean {
        val connected = call.voiceConnectedAt ?: return false
        val today = Instant.ofEpochSecond(floor(now + APPLE_EPOCH_UNIX_SECONDS).toLong()).atZone(zone).toLocalDate()
        val midnight = today.atStartOfDay(zone).toEpochSecond() - APPLE_EPOCH_UNIX_SECONDS
        if (day != today) {
            day = today
            val anchor = maxOf(midnight, connected)
            val history = DailyCheckIn(records, now = anchor, zone = zone)
            val remaining = DailyCheckIn.GOAL - history.exactSeconds(today)
            goalAt = if (remaining > 0) anchor + remaining else null
        }
        val savedThrough = call.voiceCountedThrough ?: connected
        return savedThrough < midnight || now - savedThrough >= 15 ||
            goalAt?.let { savedThrough < it && now >= it } == true
    }
}
