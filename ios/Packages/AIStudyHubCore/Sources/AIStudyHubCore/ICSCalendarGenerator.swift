import Foundation

public enum ICSCalendarGenerator {
    public static func generate(
        plan: StudyPlan,
        group: StudyGroup,
        videoCallUrl: String? = nil
    ) -> String {
        var events: [String] = []
        for week in plan.weeks {
            events.append(
                allDayEvent(
                    uid: "ai-study-hub-\(group.id)-\(plan.pace.rawValue)-week-\(week.index)@ai-study-group",
                    start: week.startDate,
                    end: week.endDate,
                    title: "\(week.label) · \(week.title)",
                    description: week.summary
                )
            )
        }

        if group.hostVideoCall {
            events.append(contentsOf: sundayCallEvents(plan: plan, group: group, videoCallUrl: videoCallUrl))
        }

        return (
            [
                "BEGIN:VCALENDAR",
                "VERSION:2.0",
                "PRODID:-//7 Degrees: AI Study Groups//Plan//EN",
                "CALSCALE:GREGORIAN",
                events.joined(separator: "\r\n"),
                "END:VCALENDAR",
                ""
            ] as [String]
        ).joined(separator: "\r\n")
    }

    public static func sundayCallDates(plan: StudyPlan, schedule: CallSchedule) -> [Date] {
        var calendar = Calendar(identifier: .gregorian)
        let timeZone = TimeZone(identifier: schedule.timezone) ?? TimeZone(secondsFromGMT: 0)!
        calendar.timeZone = timeZone

        let start = calendar.startOfDay(for: plan.startDate)
        let planEnd = calendar.date(byAdding: .day, value: plan.pace.dayCount, to: start) ?? start
        guard var cursor = firstSunday(onOrAfter: start, calendar: calendar) else { return [] }

        let parts = schedule.time.split(separator: ":")
        let hour = Int(parts.first ?? "18") ?? 18
        let minute = parts.count > 1 ? (Int(parts[1]) ?? 0) : 0

        var dates: [Date] = []
        while cursor < planEnd {
            var components = calendar.dateComponents([.year, .month, .day], from: cursor)
            components.hour = hour
            components.minute = minute
            components.second = 0
            if let stamped = calendar.date(from: components) {
                dates.append(stamped)
            }
            guard let next = calendar.date(byAdding: .day, value: 7 * max(schedule.intervalWeeks, 1), to: cursor) else {
                break
            }
            cursor = next
        }
        return dates
    }

    private static func sundayCallEvents(plan: StudyPlan, group: StudyGroup, videoCallUrl: String?) -> [String] {
        let schedule = group.callSchedule ?? CallSchedule()
        let dates = sundayCallDates(plan: plan, schedule: schedule)
        return dates.enumerated().map { index, start in
            let end = start.addingTimeInterval(TimeInterval(schedule.durationMinutes * 60))
            var description = "Biweekly Sunday video call for \(group.name)."
            if let videoCallUrl, !videoCallUrl.isEmpty {
                description += " Join: \(videoCallUrl)"
            }
            return timedEvent(
                uid: "ai-study-hub-\(group.id)-sunday-call-\(index + 1)@ai-study-group",
                start: start,
                end: end,
                timezone: schedule.timezone,
                title: "\(group.name) · Sunday video call",
                description: description
            )
        }
    }

    private static func firstSunday(onOrAfter date: Date, calendar: Calendar) -> Date? {
        let weekday = calendar.component(.weekday, from: date)
        // Gregorian: 1 = Sunday
        let delta = (8 - weekday) % 7
        return calendar.date(byAdding: .day, value: delta, to: calendar.startOfDay(for: date))
    }

    private static func allDayEvent(uid: String, start: Date, end: Date, title: String, description: String) -> String {
        [
            "BEGIN:VEVENT",
            "UID:\(uid)",
            "DTSTAMP:\(icsUTCStamp(Date()))",
            "DTSTART;VALUE=DATE:\(icsDay(start))",
            "DTEND;VALUE=DATE:\(icsDay(end))",
            "SUMMARY:\(escape(title))",
            "DESCRIPTION:\(escape(description))",
            "END:VEVENT"
        ].joined(separator: "\r\n")
    }

    private static func timedEvent(
        uid: String,
        start: Date,
        end: Date,
        timezone: String,
        title: String,
        description: String
    ) -> String {
        [
            "BEGIN:VEVENT",
            "UID:\(uid)",
            "DTSTAMP:\(icsUTCStamp(Date()))",
            "DTSTART;TZID=\(timezone):\(icsLocalStamp(start, timezone: timezone))",
            "DTEND;TZID=\(timezone):\(icsLocalStamp(end, timezone: timezone))",
            "SUMMARY:\(escape(title))",
            "DESCRIPTION:\(escape(description))",
            "END:VEVENT"
        ].joined(separator: "\r\n")
    }

    private static func icsDay(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(secondsFromGMT: 0)
        formatter.dateFormat = "yyyyMMdd"
        return formatter.string(from: date)
    }

    private static func icsUTCStamp(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(secondsFromGMT: 0)
        formatter.dateFormat = "yyyyMMdd'T'HHmmss'Z'"
        return formatter.string(from: date)
    }

    private static func icsLocalStamp(_ date: Date, timezone: String) -> String {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(identifier: timezone) ?? TimeZone(secondsFromGMT: 0)
        formatter.dateFormat = "yyyyMMdd'T'HHmmss"
        return formatter.string(from: date)
    }

    static func escape(_ value: String) -> String {
        value
            .replacingOccurrences(of: "\\", with: "\\\\")
            .replacingOccurrences(of: "\n", with: "\\n")
            .replacingOccurrences(of: ",", with: "\\,")
            .replacingOccurrences(of: ";", with: "\\;")
    }
}
