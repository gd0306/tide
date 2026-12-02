import SwiftUI
import TideEnglishCore

struct DailyCheckInView: View {
    let records: [SessionRecord]
    let activeCall: SessionRecord?
    let openTalk: () -> Void
    @State private var selectedMonth: Date?
    @State private var selectedDay: Date?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        TimelineView(.periodic(from: .now, by: activeCall == nil ? 15 : 1)) { timeline in
            let calendar = DailyCheckIn.localCalendar
            let checkIn = DailyCheckIn(records: records, now: timeline.date, calendar: calendar)
            let liveSeconds = activeCall.map { call in
                DailyCheckIn(records: records, activeCall: call, now: timeline.date, calendar: calendar).seconds(on: checkIn.today)
            } ?? checkIn.seconds(on: checkIn.today)
            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    Text(UI("Daily check-in")).font(.system(.largeTitle, design: .serif, weight: .semibold))
                        .accessibilityAddTraits(.isHeader).accessibilityIdentifier("check-in-title")
                    progressCard(checkIn, seconds: liveSeconds)
                    monthCalendar(checkIn, calendar: calendar)
                }
                .padding(.horizontal, 22).padding(.top, 16).padding(.bottom, 24)
                .frame(maxWidth: 540)
                .frame(maxWidth: .infinity)
            }
        }
    }

    private func progressCard(_ checkIn: DailyCheckIn, seconds: Int) -> some View {
        let done = checkIn.completed(on: checkIn.today)
        let fraction = min(1, Double(seconds) / Double(DailyCheckIn.goal))
        return VStack(alignment: .leading, spacing: 16) {
            if typeSize.isAccessibilitySize {
                progressCopy(seconds, done: done)
                stamp(fraction, done: done)
            } else {
                HStack(spacing: 18) {
                    progressCopy(seconds, done: done)
                    Spacer(minLength: 4)
                    stamp(fraction, done: done)
                }
            }
            Rectangle().fill(TideEnglishColor.onAccent.opacity(0.25)).frame(height: 1)
            Label {
                Text("\(UI("Current streak")) · \(checkIn.currentStreak)")
            } icon: { Image(systemName: "flame") }
                .font(.subheadline).accessibilityIdentifier("check-in-streak")
            Button(action: openTalk) {
                Label(UI(activeCall == nil ? (done ? "Keep practicing" : "Go to Talk") : "Return to call"), systemImage: "arrow.right")
                    .font(.subheadline.weight(.semibold)).padding(.horizontal, 14).frame(minHeight: 44)
                    .background(TideEnglishColor.onAccent, in: RoundedRectangle(cornerRadius: 9))
                    .foregroundStyle(TideEnglishColor.accent)
            }
            .buttonStyle(.plain).accessibilityIdentifier("check-in-talk")
        }
        .padding(18).frame(maxWidth: .infinity, alignment: .leading)
        .foregroundStyle(TideEnglishColor.onAccent)
        .background(TideEnglishColor.accent, in: RoundedRectangle(cornerRadius: 16))
    }

    private func progressCopy(_ seconds: Int, done: Bool) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(UI(done ? "Checked in today" : "Today’s call time")).font(.subheadline.weight(.semibold))
            Text("\(clock(seconds)) / 5:00").font(.system(.title2, design: .monospaced, weight: .semibold))
                .accessibilityIdentifier("check-in-progress")
            Text(progressMessage(seconds, done: done))
                .font(.footnote).foregroundStyle(TideEnglishColor.onAccent.opacity(0.88))
        }.fixedSize(horizontal: false, vertical: true)
    }

    private func progressMessage(_ seconds: Int, done: Bool) -> String {
        if done { return UI("Daily goal reached") }
        if seconds >= DailyCheckIn.goal { return UI("Saving check-in…") }
        return "\(clock(DailyCheckIn.goal - seconds)) \(UI("left to check in"))"
    }

    private func stamp(_ fraction: Double, done: Bool) -> some View {
        ZStack {
            Circle().strokeBorder(TideEnglishColor.onAccent.opacity(0.25), style: StrokeStyle(lineWidth: 2, dash: [2, 4]))
            Circle().trim(from: 0, to: fraction).stroke(TideEnglishColor.onAccent, style: StrokeStyle(lineWidth: 3, lineCap: .round))
                .rotationEffect(.degrees(-90))
            Image(systemName: done ? "checkmark" : "waveform").font(.system(size: 25, weight: .semibold))
        }
        .frame(width: 67, height: 67).padding(3).accessibilityHidden(true)
        .animation(reduceMotion ? nil : .easeOut(duration: 0.25), value: fraction)
    }

    private func monthCalendar(_ checkIn: DailyCheckIn, calendar: Calendar) -> some View {
        let currentMonth = calendar.dateInterval(of: .month, for: checkIn.today)!.start
        let month = min(selectedMonth ?? currentMonth, currentMonth)
        let range = calendar.range(of: .day, in: .month, for: month)!
        let offset = (calendar.component(.weekday, from: month) + 5) % 7 // Monday first
        let selected = selectedDay.flatMap { day in
            let localDay = calendar.startOfDay(for: day)
            return calendar.isDate(localDay, equalTo: month, toGranularity: .month) && localDay <= checkIn.today ? localDay : nil
        } ?? (month == currentMonth ? checkIn.today : month)
        let days = range.compactMap { calendar.date(byAdding: .day, value: $0 - 1, to: month) }
        let dateLocale = InterfacePreferences.shared.locale
        return VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 2) {
                Text(month.formatted(.dateTime.year().month(.wide).locale(dateLocale)))
                    .font(.system(.title3, design: .serif, weight: .semibold))
                    .accessibilityAddTraits(.isHeader).accessibilityIdentifier("check-in-month")
                Spacer()
                monthButton("Previous month", icon: "chevron.left") {
                    selectedMonth = calendar.date(byAdding: .month, value: -1, to: month)
                    selectedDay = selectedMonth
                }
                monthButton("Next month", icon: "chevron.right") {
                    let next = calendar.date(byAdding: .month, value: 1, to: month)
                    selectedMonth = next == currentMonth ? nil : next
                    selectedDay = selectedMonth
                }.disabled(month >= currentMonth).opacity(month >= currentMonth ? 0.35 : 1)
            }
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 0), count: 7), spacing: 2) {
                ForEach(0..<7) { index in
                    let label = UI(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][index])
                    Text(label).lineLimit(1).minimumScaleFactor(0.55)
                        .font(.footnote).foregroundStyle(TideEnglishColor.secondary).accessibilityHidden(true)
                }
                ForEach(0..<offset, id: \.self) { _ in Color.clear.frame(height: 44).accessibilityHidden(true) }
                ForEach(days, id: \.self) { day in
                    calendarDay(day, checkIn: checkIn, isSelected: day == selected, calendar: calendar)
                }
            }
            Divider()
            VStack(alignment: .leading, spacing: 4) {
                Text(selected.formatted(.dateTime.month(.abbreviated).day().locale(dateLocale))).font(.subheadline.weight(.semibold))
                Text(daySummary(selected, checkIn: checkIn)).font(.footnote).foregroundStyle(TideEnglishColor.secondary)
            }.accessibilityElement(children: .combine).accessibilityIdentifier("check-in-day-detail")
        }
        .padding(14).background(TideEnglishColor.surface, in: RoundedRectangle(cornerRadius: 16))
    }

    private func monthButton(_ title: String, icon: String, action: @escaping () -> Void) -> some View {
        Button(action: action) { Image(systemName: icon).frame(width: 44, height: 44).contentShape(Rectangle()) }
            .buttonStyle(.plain).accessibilityLabel(UI(title)).accessibilityIdentifier(icon == "chevron.left" ? "check-in-previous" : "check-in-next")
    }

    private func calendarDay(_ day: Date, checkIn: DailyCheckIn, isSelected: Bool, calendar: Calendar) -> some View {
        let done = checkIn.completed(on: day)
        let seconds = checkIn.seconds(on: day)
        let future = day > checkIn.today
        return Button { selectedDay = day } label: {
            VStack(spacing: 2) {
                Text("\(calendar.component(.day, from: day))").font(.system(.caption, design: .rounded, weight: day == checkIn.today ? .bold : .medium))
                if done { Image(systemName: "checkmark").font(.system(size: 8, weight: .bold)).frame(height: 9) }
                else { Circle().fill(seconds > 0 ? TideEnglishColor.accent : .clear).frame(width: 4, height: 4).frame(height: 9) }
            }
            .frame(maxWidth: .infinity, minHeight: 44)
            .foregroundStyle(done ? TideEnglishColor.onAccent : future ? TideEnglishColor.secondary : TideEnglishColor.ink)
            .background {
                RoundedRectangle(cornerRadius: 9).fill(done ? TideEnglishColor.accent : isSelected ? TideEnglishColor.sage : .clear)
                    .padding(2)
            }
            .overlay { if isSelected { RoundedRectangle(cornerRadius: 9).strokeBorder(TideEnglishColor.accent, lineWidth: 1) } }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain).disabled(future)
        .accessibilityLabel(day.formatted(.dateTime.month().day().locale(InterfacePreferences.shared.locale)))
        .accessibilityValue(daySummary(day, checkIn: checkIn))
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }

    private func daySummary(_ day: Date, checkIn: DailyCheckIn) -> String {
        let seconds = checkIn.seconds(on: day)
        if seconds == 0 { return UI(day > checkIn.today ? "Upcoming" : "No call time recorded") }
        return "\(clock(seconds)) · \(UI(checkIn.completed(on: day) ? "Checked in" : "Goal pending"))"
    }

    private func clock(_ seconds: Int) -> String { "\(seconds / 60):\(String(format: "%02d", seconds % 60))" }
}
