import XCTest
@testable import AIStudyHubCore

final class CatalogAndPlanTests: XCTestCase {
    func testPresetCatalogContainsRequiredProvidersAndCerts() {
        XCTAssertEqual(CertificationCatalog.providers.map(\.id), [
            "google-cloud", "aws", "azure", "anthropic", "openai", "xai", "hugging-face"
        ])
        XCTAssertEqual(
            CertificationCatalog.provider(id: "google-cloud")?.learningPlatformURL.absoluteString,
            "https://www.cloudskillsboost.google/"
        )
        XCTAssertEqual(
            CertificationCatalog.provider(id: "aws")?.learningPlatformURL.absoluteString,
            "https://skillbuilder.aws/"
        )
        XCTAssertEqual(
            CertificationCatalog.provider(id: "azure")?.learningPlatformURL.absoluteString,
            "https://learn.microsoft.com/en-us/training/"
        )
        XCTAssertEqual(
            CertificationCatalog.provider(id: "anthropic")?.learningPlatformURL.absoluteString,
            "https://academy.claude.com/"
        )
        XCTAssertEqual(
            CertificationCatalog.provider(id: "openai")?.learningPlatformURL.absoluteString,
            "https://academy.openai.com/"
        )
        XCTAssertEqual(
            CertificationCatalog.provider(id: "xai")?.learningPlatformURL.absoluteString,
            "https://learn.grok.com/catalog"
        )
        XCTAssertEqual(
            CertificationCatalog.provider(id: "hugging-face")?.learningPlatformURL.absoluteString,
            "https://huggingface.co/learn"
        )

        let expected: [(String, [Pace])] = [
            ("genai-leader", [.twoWeek, .fourWeek]),
            ("associate-cloud-engineer", [.fourWeek, .sixWeek]),
            ("professional-cloud-security-engineer", [.sixWeek, .eightWeek, .ninetyDay]),
            ("aws-ai-practitioner", [.twoWeek, .fourWeek]),
            ("aws-saa", [.fourWeek, .sixWeek]),
            ("aws-security-specialty", [.sixWeek, .eightWeek, .ninetyDay]),
            ("ai-900", [.twoWeek, .fourWeek]),
            ("ai-102", [.fourWeek, .sixWeek]),
            ("az-500", [.sixWeek, .eightWeek, .ninetyDay]),
            ("claude-101", [.twoWeek, .fourWeek]),
            ("claude-api-mcp", [.fourWeek, .sixWeek]),
            ("openai-ai-foundations", [.twoWeek, .fourWeek]),
            ("openai-agents-api-codex", [.fourWeek, .sixWeek]),
            ("grok-agents-foundations", [.twoWeek, .fourWeek]),
            ("hf-ai-agents", [.fourWeek, .sixWeek]),
            ("hf-mcp", [.twoWeek, .fourWeek])
        ]
        XCTAssertEqual(CertificationCatalog.certifications.count, expected.count)
        for (id, paces) in expected {
            XCTAssertEqual(CertificationCatalog.certification(id: id)?.paces, paces, id)
        }
        XCTAssertFalse(CertificationCatalog.isPresetCertId("custom-cert"))
        XCTAssertFalse(CertificationCatalog.isPresetCertId(""))
    }

    func testStudyPlanWeekCountsFromTwoWeeksThroughNinetyDays() throws {
        let start = SampleData.date(2026, 12, 24)
        let two = try StudyPlanGenerator.generate(certId: "genai-leader", pace: .twoWeek, startDate: start)
        XCTAssertEqual(two.weeks.count, 2)
        XCTAssertTrue(two.includesPracticePreTest)
        XCTAssertEqual(two.weeks[0].title, "Foundations & Landscape")
        XCTAssertTrue(two.weeks[0].items.contains(StudyPlanGenerator.practicePreTestTitle))

        let four = try StudyPlanGenerator.generate(certId: "genai-leader", pace: .fourWeek, startDate: start)
        XCTAssertEqual(four.weeks.count, 4)
        XCTAssertEqual(four.weeks[0].title, "Pre-Test & First Two Courses")

        let six = try StudyPlanGenerator.generate(certId: "associate-cloud-engineer", pace: .sixWeek, startDate: start)
        XCTAssertEqual(six.weeks.count, 6)

        let eight = try StudyPlanGenerator.generate(certId: "az-500", pace: .eightWeek, startDate: start)
        XCTAssertEqual(eight.weeks.count, 8)

        let ninety = try StudyPlanGenerator.generate(
            certId: "professional-cloud-security-engineer",
            pace: .ninetyDay,
            startDate: start
        )
        XCTAssertEqual(ninety.weeks.count, 12)
        XCTAssertEqual(Pace.ninetyDay.dayCount, 90)
        XCTAssertTrue(ninety.weeks[0].items.contains(StudyPlanGenerator.practicePreTestTitle))
        XCTAssertEqual(ninety.weeks.last?.title, "Review, Weak Areas & Exam Readiness")
    }

    func testUnsupportedPaceAndUnknownCertAreRejected() {
        XCTAssertThrowsError(
            try StudyPlanGenerator.generate(certId: "genai-leader", pace: .ninetyDay, startDate: Date())
        ) { error in
            XCTAssertEqual(error as? StudyHubError, .unsupportedPace)
        }
        XCTAssertThrowsError(
            try StudyPlanGenerator.generate(certId: "made-up", pace: .twoWeek, startDate: Date())
        ) { error in
            XCTAssertEqual(error as? StudyHubError, .unknownCertification)
        }
    }

    func testPlanTextUsesGenderNeutralBranding() throws {
        let plan = try StudyPlanGenerator.generate(
            certId: "genai-leader",
            pace: .twoWeek,
            startDate: SampleData.date(2026, 12, 24)
        )
        let text = StudyPlanGenerator.planText(plan, groupName: SampleData.groupOne.name)
        XCTAssertTrue(text.contains("7 Degrees: AI Study Groups"))
        XCTAssertTrue(text.contains("Study Group Practice Pre-Test"))
        XCTAssertTrue(text.contains("Google Cloud Generative AI Leader"))
    }
}
