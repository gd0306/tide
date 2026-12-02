package cn.gd306.tideenglish.core

import org.junit.Assert.*
import org.junit.Test
import java.time.Instant
import java.time.ZoneOffset

class DailyCheckInTest {
    private val midnight = Instant.parse("2026-01-02T00:00:00Z").epochSecond - APPLE_EPOCH_UNIX_SECONDS
    private val day = Instant.parse("2026-01-02T00:00:00Z").atOffset(ZoneOffset.UTC).toLocalDate()
    private fun call(start: Double, end: Double) = SessionRecord(
        startedAt = midnight + start - 20, voiceConnectedAt = midnight + start,
        voiceCountedThrough = midnight + end, endedAt = midnight + end + 4,
    )

    @Test fun accumulatesConnectedTimeAcrossMidnightAndDeduplicatesOverlap() {
        val records = listOf(call(-300.0, 120.0), call(60.0, 299.0))
        val progress = DailyCheckIn(records, now = midnight + 500, zone = ZoneOffset.UTC)
        assertEquals(299, progress.seconds(day))
        assertFalse(progress.completed(day))
        assertTrue(progress.completed(day.minusDays(1)))
        assertEquals(1, progress.currentStreak)
        val complete = DailyCheckIn(records + call(350.0, 351.0), now = midnight + 500, zone = ZoneOffset.UTC)
        assertTrue(complete.completed(day))
        assertEquals(2, complete.currentStreak)
    }

    @Test fun onlyCurrentLiveCallAndSupportedHistoryCount() {
        val live = call(0.0, 400.0).copy(voiceCountedThrough = null, endedAt = null)
        val typed = SessionRecord(startedAt = midnight - 3000, endedAt = midnight - 1000)
        val legacy = typed.copy(voiceSeconds = 300.0, usageFinal = true)
        val progress = DailyCheckIn(listOf(live, typed, legacy), live, midnight + 300, ZoneOffset.UTC)
        assertEquals(300, progress.seconds(day))
        assertEquals(300, progress.seconds(day.minusDays(1)))
        assertEquals(2, progress.currentStreak)
        val inactive = DailyCheckIn(listOf(live, typed), now = midnight + 300, zone = ZoneOffset.UTC)
        assertEquals(0, inactive.seconds(day))
        assertEquals(0, inactive.currentStreak)
    }

    @Test fun checkpointPersistsTheGoalBeforeTheCallEnds() {
        val previous = call(0.0, 295.0)
        val live = call(400.0, 405.0).copy(voiceCountedThrough = null, endedAt = null)
        val checkpoint = DailyCheckInCheckpoint()
        assertFalse(checkpoint.needsSave(live, listOf(previous), midnight + 404, ZoneOffset.UTC))
        val goal = midnight + 405
        assertTrue(checkpoint.needsSave(live, listOf(previous), goal, ZoneOffset.UTC))
        val archive = Archive(sessions = mutableListOf(previous, live.copy(voiceCountedThrough = goal)))
        val restored = ArchiveCodec.decode(ArchiveCodec.encode(archive))
        val progress = DailyCheckIn(restored.sessions, now = midnight + 620, zone = ZoneOffset.UTC)
        assertEquals(300, progress.seconds(day))
        assertTrue(progress.completed(day))
    }

    @Test fun millisecondIntervalsDoNotRoundDownAnExactGoal() {
        val records = listOf(call(26_538.651, 26_737.563), call(59_257.709, 59_358.797))
        val progress = DailyCheckIn(records, now = midnight + 60_000, zone = ZoneOffset.UTC)
        assertEquals(300, progress.seconds(day))
    }

    @Test fun checkpointSavesYesterdayOnFirstTickAfterMidnight() {
        val live = call(-300.5, 0.0).copy(endedAt = null, voiceCountedThrough = midnight - 0.6)
        val checkpoint = DailyCheckInCheckpoint()
        assertFalse(checkpoint.needsSave(live, listOf(live), midnight - 0.6, ZoneOffset.UTC))
        assertTrue(checkpoint.needsSave(live, listOf(live), midnight + 0.4, ZoneOffset.UTC))
        val recorded = listOf(live.copy(voiceCountedThrough = midnight + 0.4))
        val checkIn = DailyCheckIn(recorded, now = midnight + 30, zone = ZoneOffset.UTC)
        assertTrue(checkIn.completed(day.minusDays(1)))
        assertFalse(checkIn.completed(day))
    }
}
