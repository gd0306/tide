import Foundation

/// A local-calendar projection of connected calls, shared across learning languages.
public struct DailyCheckIn {
    public static let goal = 300
    private let calendar: Calendar
    private let milliseconds: [Date: Int64]
    public let today: Date
    public static var localCalendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .autoupdatingCurrent
        return calendar
    }

    public init(records: [SessionRecord], activeCall: SessionRecord? = nil, now: Date, calendar: Calendar) {
        self.calendar = calendar
        today = calendar.startOfDay(for: now)
        var intervals = records.compactMap { record in
            record.id == activeCall?.id ? nil : Self.interval(for: record, until: now, active: false)
        }
        if let activeCall, let interval = Self.interval(for: activeCall, until: now, active: true) {
            intervals.append(interval)
        }
        var merged: [DateInterval] = []
        for interval in intervals.sorted(by: { $0.start < $1.start }) {
            if let previous = merged.last, interval.start <= previous.end {
                merged[merged.count - 1] = DateInterval(start: previous.start, end: max(previous.end, interval.end))
            } else {
                merged.append(interval)
            }
        }
        var milliseconds: [Date: Int64] = [:]
        for interval in merged {
            var cursor = interval.start
            while cursor < interval.end, let day = calendar.dateInterval(of: .day, for: cursor), day.end > cursor {
                let next = min(interval.end, day.end)
                milliseconds[day.start, default: 0] += Self.epochMilliseconds(next) - Self.epochMilliseconds(cursor)
                cursor = next
            }
        }
        self.milliseconds = milliseconds
    }

    private static func interval(for record: SessionRecord, until now: Date, active: Bool) -> DateInterval? {
        let start: Date
        let end: Date
        if let connected = record.voiceConnectedAt {
            guard let disconnected = active ? now : record.voiceCountedThrough else { return nil }
            start = connected
            end = min(disconnected, now)
        } else {
            guard let ended = record.endedAt, ended <= now,
                  record.endReason != "Imported unfinished conversation",
                  record.providerID?.hasPrefix("local-") != true else { return nil }
            end = ended
            if record.usageFinal, record.voiceSeconds.isFinite, record.voiceSeconds > 0 {
                start = max(record.startedAt, end.addingTimeInterval(-record.voiceSeconds))
            } else {
                return nil
            }
        }
        // A call is limited to one hour in the app. Reject implausible imported intervals.
        guard end > start, end.timeIntervalSince(start) <= 86_400 else { return nil }
        return DateInterval(start: start, end: end)
    }

    private static func epochMilliseconds(_ date: Date) -> Int64 {
        Int64((date.timeIntervalSinceReferenceDate * 1_000).rounded())
    }

    func exactSeconds(on date: Date) -> Double { Double(milliseconds[calendar.startOfDay(for: date), default: 0]) / 1_000 }
    public func seconds(on date: Date) -> Int { Int(milliseconds[calendar.startOfDay(for: date), default: 0] / 1_000) }
    public func completed(on date: Date) -> Bool { seconds(on: date) >= Self.goal }

    public var currentStreak: Int {
        guard var day = completed(on: today) ? today : calendar.date(byAdding: .day, value: -1, to: today) else { return 0 }
        var count = 0
        while completed(on: day), let previous = calendar.date(byAdding: .day, value: -1, to: day) {
            count += 1
            day = previous
        }
        return count
    }
}

/// Batches normal persistence while saving as soon as the daily goal is reached.
public struct DailyCheckInCheckpoint {
    private var day: Date?
    private var goalAt: Date?

    public init() {}

    public mutating func needsSave(_ call: SessionRecord, records: [SessionRecord], now: Date, calendar: Calendar) -> Bool {
        guard let connected = call.voiceConnectedAt else { return false }
        let today = calendar.startOfDay(for: now)
        if day != today {
            day = today
            let anchor = max(today, connected)
            let history = DailyCheckIn(records: records, now: anchor, calendar: calendar)
            let remaining = Double(DailyCheckIn.goal) - history.exactSeconds(on: today)
            goalAt = remaining > 0 ? anchor.addingTimeInterval(remaining) : nil
        }
        let savedThrough = call.voiceCountedThrough ?? connected
        return savedThrough < today || now.timeIntervalSince(savedThrough) >= 15 ||
            (goalAt.map { savedThrough < $0 && now >= $0 } ?? false)
    }
}
