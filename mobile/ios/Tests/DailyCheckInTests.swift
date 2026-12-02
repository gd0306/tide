import XCTest
@testable import TideEnglishCore

final class DailyCheckInTests: XCTestCase {
    private let midnight = Date(timeIntervalSince1970: 1_767_312_000) // 2026-01-02 00:00 UTC
    private var calendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(secondsFromGMT: 0)!
        return calendar
    }

    private func call(start: Double, end: Double) -> SessionRecord {
        var record = SessionRecord()
        record.startedAt = midnight.addingTimeInterval(start - 20)
        record.voiceConnectedAt = midnight.addingTimeInterval(start)
        record.voiceCountedThrough = midnight.addingTimeInterval(end)
        record.endedAt = midnight.addingTimeInterval(end + 4)
        return record
    }

    func testAccumulatesConnectedTimeAcrossMidnightAndDeduplicatesOverlap() {
        let records = [call(start: -300, end: 120), call(start: 60, end: 299)]
        let now = midnight.addingTimeInterval(500)
        let progress = DailyCheckIn(records: records, now: now, calendar: calendar)
        XCTAssertEqual(progress.seconds(on: midnight), 299)
        XCTAssertFalse(progress.completed(on: midnight))
        XCTAssertTrue(progress.completed(on: midnight.addingTimeInterval(-1)))
        XCTAssertEqual(progress.currentStreak, 1)
        let completed = DailyCheckIn(records: records + [call(start: 350, end: 351)], now: now, calendar: calendar)
        XCTAssertTrue(completed.completed(on: midnight))
        XCTAssertEqual(completed.currentStreak, 2)
    }

    func testOnlyCurrentLiveCallAndSupportedHistoryCount() {
        var live = call(start: 0, end: 400)
        live.voiceCountedThrough = nil
        live.endedAt = nil
        var typed = SessionRecord()
        typed.startedAt = midnight.addingTimeInterval(-3_000)
        typed.endedAt = midnight.addingTimeInterval(-1_000)
        var legacy = typed
        legacy.voiceSeconds = 300
        legacy.usageFinal = true
        let now = midnight.addingTimeInterval(300)
        let progress = DailyCheckIn(records: [live, typed, legacy], activeCall: live, now: now, calendar: calendar)
        XCTAssertEqual(progress.seconds(on: midnight), 300)
        XCTAssertEqual(progress.seconds(on: legacy.startedAt), 300)
        XCTAssertEqual(progress.currentStreak, 2)
        let inactive = DailyCheckIn(records: [live, typed], now: now, calendar: calendar)
        XCTAssertEqual(inactive.seconds(on: midnight), 0)
        XCTAssertEqual(inactive.currentStreak, 0)
    }

    func testCheckpointPersistsTheGoalBeforeTheCallEnds() throws {
        let previous = call(start: 0, end: 295)
        var live = call(start: 400, end: 405)
        live.voiceCountedThrough = nil
        live.endedAt = nil
        var checkpoint = DailyCheckInCheckpoint()
        XCTAssertFalse(checkpoint.needsSave(live, records: [previous], now: midnight.addingTimeInterval(404), calendar: calendar))
        let goal = midnight.addingTimeInterval(405)
        XCTAssertTrue(checkpoint.needsSave(live, records: [previous], now: goal, calendar: calendar))
        live.voiceCountedThrough = goal
        var archive = Archive()
        archive.sessions = [previous, live]
        let restored = try Archive.decode(archive.encoded())
        let progress = DailyCheckIn(records: restored.sessions, now: midnight.addingTimeInterval(620), calendar: calendar)
        XCTAssertEqual(progress.seconds(on: midnight), 300)
        XCTAssertTrue(progress.completed(on: midnight))
    }

    func testMillisecondIntervalsDoNotRoundDownAnExactGoal() {
        let records = [call(start: 26_538.651, end: 26_737.563), call(start: 59_257.709, end: 59_358.797)]
        let progress = DailyCheckIn(records: records, now: midnight.addingTimeInterval(60_000), calendar: calendar)
        XCTAssertEqual(progress.seconds(on: midnight), 300)
    }

    func testCheckpointSavesYesterdayOnFirstTickAfterMidnight() {
        var live = call(start: -300.5, end: 0)
        live.endedAt = nil
        live.voiceCountedThrough = midnight.addingTimeInterval(-0.6)
        var checkpoint = DailyCheckInCheckpoint()
        XCTAssertFalse(checkpoint.needsSave(live, records: [live], now: midnight.addingTimeInterval(-0.6), calendar: calendar))
        XCTAssertTrue(checkpoint.needsSave(live, records: [live], now: midnight.addingTimeInterval(0.4), calendar: calendar))
        live.voiceCountedThrough = midnight.addingTimeInterval(0.4)
        let checkIn = DailyCheckIn(records: [live], now: midnight.addingTimeInterval(30), calendar: calendar)
        XCTAssertTrue(checkIn.completed(on: midnight.addingTimeInterval(-1)))
        XCTAssertFalse(checkIn.completed(on: midnight))
    }
}
