import Foundation

public enum StudyPlanGenerator {
    public static let practicePreTestTitle = "Study Group Practice Pre-Test"
    public static let practicePreTestNote =
        "Written for our study group based on official exam domains and scored locally—not an official vendor exam. About 20 minutes."

    public static func generate(
        certId: String,
        pace: Pace,
        startDate: Date,
        calendar: Calendar = Calendar(identifier: .gregorian)
    ) throws -> StudyPlan {
        guard let cert = CertificationCatalog.certification(id: certId) else {
            throw StudyHubError.unknownCertification
        }
        guard cert.paces.contains(pace) else {
            throw StudyHubError.unsupportedPace
        }

        var calendar = calendar
        calendar.timeZone = TimeZone(secondsFromGMT: 0) ?? TimeZone.current
        let start = calendar.startOfDay(for: startDate)
        let outlines = weekOutlines(for: cert, pace: pace)
        let weeks: [StudyWeek] = outlines.enumerated().map { offset, outline in
            let weekStart = calendar.date(byAdding: .day, value: offset * 7, to: start) ?? start
            let weekEnd = calendar.date(byAdding: .day, value: 7, to: weekStart) ?? weekStart
            return StudyWeek(
                id: "week-\(offset + 1)",
                index: offset + 1,
                label: "Week \(offset + 1)",
                title: outline.title,
                summary: outline.summary,
                items: outline.items,
                startDate: weekStart,
                endDate: weekEnd
            )
        }

        return StudyPlan(
            certId: cert.id,
            certName: cert.name,
            providerName: cert.providerName,
            pace: pace,
            startDate: start,
            weeks: weeks,
            includesPracticePreTest: true
        )
    }

    public static func planText(_ plan: StudyPlan, groupName: String? = nil) -> String {
        var lines = [
            HubBrand.communityName,
            "Currently studying for: \(plan.providerName) \(plan.certName)",
            "Selected pace: \(plan.pace.title) (\(plan.pace.hoursHint))",
            "Kickoff: \(isoDate(plan.startDate))"
        ]
        if let groupName, !groupName.isEmpty {
            lines.append("Study group: \(groupName)")
        }
        lines.append("")
        lines.append(practicePreTestTitle)
        lines.append(practicePreTestNote)
        lines.append("")
        lines.append("Schedule")
        for week in plan.weeks {
            lines.append("\(week.label): \(week.title)")
            lines.append("  \(week.summary)")
            for item in week.items {
                lines.append("  - \(item)")
            }
        }
        if let cert = CertificationCatalog.certification(id: plan.certId),
           let provider = CertificationCatalog.provider(id: cert.providerId) {
            lines.append("")
            lines.append("\(provider.learningPlatformName): \(provider.learningPlatformURL.absoluteString)")
        }
        return lines.joined(separator: "\n")
    }

    private struct WeekOutline {
        var title: String
        var summary: String
        var items: [String]
    }

    private static func weekOutlines(for cert: Certification, pace: Pace) -> [WeekOutline] {
        if cert.id == "genai-leader" {
            if pace == .twoWeek {
                return [
                    WeekOutline(
                        title: "Foundations & Landscape",
                        summary: "Take the 20-minute Study Group Practice Pre-Test, complete Google Skills Courses 1–3, then review Domain 1.",
                        items: [
                            practicePreTestTitle,
                            "Google Skills Courses 1–3 · 3h 45m total",
                            "Domain review and practice"
                        ]
                    ),
                    WeekOutline(
                        title: "Offerings, Agents & Exam Prep",
                        summary: "Finish Google Skills Courses 4–5, drill weak areas with quizzes and flashcards, then review before booking or sitting the exam.",
                        items: [
                            "Google Skills Courses 4–5 · about 4h total",
                            "Practice quizzes and flashcards for weak areas",
                            "Official study guide and sample questions"
                        ]
                    )
                ]
            }
            if pace == .fourWeek {
                return [
                    WeekOutline(
                        title: "Pre-Test & First Two Courses",
                        summary: "Take the 20-minute Study Group Practice Pre-Test, then complete Google Skills Courses 1 and 2 at a gentler pace.",
                        items: [practicePreTestTitle, "Google Skills Courses 1 & 2 · about 2h 15m"]
                    ),
                    WeekOutline(
                        title: "Landscape & Domain Review",
                        summary: "Finish Google Skills Course 3 and review Domain 1 with flashcards.",
                        items: ["Google Skills Course 3", "Domain review and flashcards"]
                    ),
                    WeekOutline(
                        title: "Work Applications",
                        summary: "Complete Google Skills Course 4 and take practice quizzes.",
                        items: ["Google Skills Course 4", "Practice quizzes"]
                    ),
                    WeekOutline(
                        title: "Agents, Drills & Exam Prep",
                        summary: "Finish Google Skills Course 5, drill weak areas, and recheck the official exam guide.",
                        items: ["Google Skills Course 5", "Weak-area drills", "Exam readiness review"]
                    )
                ]
            }
        }

        let platform = CertificationCatalog.provider(id: cert.providerId)?.learningPlatformName ?? cert.providerName
        let count = pace.weekCount
        return (1...count).map { week in
            if week == 1 {
                return WeekOutline(
                    title: "Kickoff & Practice Pre-Test",
                    summary: "Take the Study Group Practice Pre-Test, open the free \(platform) path, and finish the first foundation module.",
                    items: [
                        practicePreTestTitle,
                        "Set up \(platform)",
                        "Complete the first foundation module for \(cert.name)"
                    ]
                )
            }
            if week == count {
                return WeekOutline(
                    title: "Review, Weak Areas & Exam Readiness",
                    summary: "Drill missed items, revisit official objectives, and decide whether to book or sit the assessment.",
                    items: [
                        "Weak-area drills",
                        "Official exam or course guide review",
                        "Book or sit when ready"
                    ]
                )
            }
            let phase: String
            if week <= max(2, count / 3) {
                phase = "Core concepts"
            } else if week <= max(3, (count * 2) / 3) {
                phase = "Applied practice"
            } else {
                phase = "Scenario drills"
            }
            return WeekOutline(
                title: "\(phase) · Week \(week)",
                summary: "Continue the \(platform) path for \(cert.name) and capture notes for the study group.",
                items: [
                    "\(platform) module for week \(week)",
                    "Practice questions for this week's objectives",
                    "Share one takeaway with the AI Study Group"
                ]
            )
        }
    }

    private static func isoDate(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(secondsFromGMT: 0)
        formatter.dateFormat = "MMMM d, yyyy"
        return formatter.string(from: date)
    }
}
