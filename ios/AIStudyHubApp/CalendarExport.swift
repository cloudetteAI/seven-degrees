import EventKit
import Foundation
import AIStudyHubCore

enum CalendarExport {
    static func writeTemporaryICS(_ contents: String, fileName: String) throws -> URL {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(fileName)
        try contents.data(using: .utf8)?.write(to: url)
        return url
    }

    static func addToAppleCalendar(plan: StudyPlan, group: StudyGroup, videoCallUrl: String?) async throws {
        let store = EKEventStore()
        let granted: Bool
        if #available(iOS 17.0, *) {
            granted = try await store.requestFullAccessToEvents()
        } else {
            granted = try await store.requestAccess(to: .event)
        }
        guard granted else {
            throw StudyHubError.validation("Calendar access is required to add this plan.")
        }

        for week in plan.weeks {
            let event = EKEvent(eventStore: store)
            event.calendar = store.defaultCalendarForNewEvents
            event.title = "\(week.label) · \(week.title)"
            event.notes = week.summary
            event.startDate = week.startDate
            event.endDate = week.endDate
            event.isAllDay = true
            try store.save(event, span: .thisEvent)
        }

        if group.hostVideoCall {
            let schedule = group.callSchedule ?? CallSchedule()
            for start in ICSCalendarGenerator.sundayCallDates(plan: plan, schedule: schedule) {
                let event = EKEvent(eventStore: store)
                event.calendar = store.defaultCalendarForNewEvents
                event.title = "\(group.name) · Sunday video call"
                event.startDate = start
                event.endDate = start.addingTimeInterval(TimeInterval(schedule.durationMinutes * 60))
                if let videoCallUrl {
                    event.notes = "Join: \(videoCallUrl)"
                    event.url = URL(string: videoCallUrl)
                }
                try store.save(event, span: .thisEvent)
            }
        }
    }
}
