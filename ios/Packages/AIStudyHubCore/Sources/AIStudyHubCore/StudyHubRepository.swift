import Foundation

public protocol StudyHubRepository: Sendable {
    func currentUser() async -> HubUser?
    func signInDemo(asSuperAdmin: Bool) async throws -> HubUser
    func signOut() async throws
    func deleteAccount() async throws

    func myGroups() async throws -> [StudyGroup]
    func browsePublicGroups(filter: GroupBrowseFilter) async throws -> [StudyGroup]
    func allGroupsForAdmin() async throws -> [StudyGroup]
    func group(id: String) async throws -> StudyGroup
    func privateConfig(groupId: String) async throws -> GroupPrivateConfig
    func members(groupId: String) async throws -> [GroupMember]
    func membership(groupId: String) async throws -> GroupMember?

    func createGroup(_ draft: CreateGroupDraft) async throws -> StudyGroup
    func joinGroup(inviteCode: String) async throws -> StudyGroup
    func joinPublicGroup(id: String) async throws -> StudyGroup
    func updateGroup(
        id: String,
        name: String?,
        startDate: Date?,
        visibility: GroupVisibility?,
        hostVideoCall: Bool?,
        callSchedule: CallSchedule?,
        videoCallUrl: String?
    ) async throws -> StudyGroup
    func rotateInviteCode(groupId: String) async throws -> String
    func removeMember(groupId: String, uid: String) async throws
    func archiveGroup(groupId: String) async throws
    func saveCommitment(groupId: String, pace: Pace) async throws
    func commitment(groupId: String) async throws -> StudyCommitment?
}

public enum SampleData {
    public static let demoMember = HubUser(
        id: "demo-member-avery",
        displayName: "Avery",
        isSuperAdmin: false,
        isDemo: true
    )

    public static let demoHost = HubUser(
        id: "demo-host-jordan",
        displayName: "Jordan",
        isSuperAdmin: false,
        isDemo: true
    )

    public static let demoAdmin = HubUser(
        id: "demo-admin-sam",
        displayName: "Sam",
        isSuperAdmin: true,
        isDemo: true
    )

    public static func date(_ year: Int, _ month: Int, _ day: Int) -> Date {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(secondsFromGMT: 0)!
        return calendar.date(from: DateComponents(year: year, month: month, day: day))!
    }

    public static let groupOne = StudyGroup(
        id: "group-1",
        name: "Group #1 — Google Cloud Generative AI Leader",
        certId: "genai-leader",
        provider: "Google Cloud",
        hostUid: demoHost.id,
        hostDisplayName: demoHost.displayName,
        visibility: .public,
        inviteCode: "GENALED222",
        memberCount: 8,
        startDate: date(2026, 12, 24),
        status: .open,
        hostVideoCall: true,
        callSchedule: CallSchedule(time: "18:00", timezone: "America/New_York"),
        createdAt: date(2026, 12, 1)
    )

    public static func seedGroups() -> [StudyGroup] {
        [
            groupOne,
            StudyGroup(
                id: "group-aws-ai",
                name: "AWS AI Practitioner Sprint",
                certId: "aws-ai-practitioner",
                provider: "AWS",
                hostUid: "demo-host-riley",
                hostDisplayName: "Riley",
                visibility: .public,
                inviteCode: "AWSAZ2W4XX",
                memberCount: 12,
                startDate: date(2027, 1, 5),
                status: .open,
                hostVideoCall: false,
                createdAt: date(2026, 12, 10)
            ),
            StudyGroup(
                id: "group-azure-900",
                name: "Azure AI-900 Evening Circle",
                certId: "ai-900",
                provider: "Microsoft Azure",
                hostUid: "demo-host-casey",
                hostDisplayName: "Casey",
                visibility: .public,
                inviteCode: "AZ9ZXPUB22",
                memberCount: 20,
                startDate: date(2027, 1, 12),
                status: .full,
                hostVideoCall: true,
                callSchedule: CallSchedule(time: "19:30", timezone: "America/Chicago"),
                createdAt: date(2026, 12, 8)
            ),
            StudyGroup(
                id: "group-claude-private",
                name: "Claude API Lab",
                certId: "claude-api-mcp",
                provider: "Anthropic",
                hostUid: demoMember.id,
                hostDisplayName: demoMember.displayName,
                visibility: .private,
                inviteCode: "CLAUDE7722",
                memberCount: 4,
                startDate: date(2027, 1, 8),
                status: .open,
                hostVideoCall: false,
                createdAt: date(2026, 12, 12)
            ),
            StudyGroup(
                id: "group-hf-mcp",
                name: "MCP Course Study Hall",
                certId: "hf-mcp",
                provider: "Hugging Face",
                hostUid: "demo-host-morgan",
                hostDisplayName: "Morgan",
                visibility: .public,
                inviteCode: "HFMCP4U2XX",
                memberCount: 6,
                startDate: date(2027, 1, 15),
                status: .open,
                hostVideoCall: true,
                callSchedule: CallSchedule(time: "17:00", timezone: "UTC"),
                createdAt: date(2026, 12, 14)
            ),
            StudyGroup(
                id: "group-archived",
                name: "Archived Security Cohort",
                certId: "aws-security-specialty",
                provider: "AWS",
                hostUid: "demo-host-quinn",
                hostDisplayName: "Quinn",
                visibility: .public,
                inviteCode: "ARCHVZED22",
                memberCount: 15,
                startDate: date(2026, 9, 1),
                status: .archived,
                hostVideoCall: false,
                createdAt: date(2026, 8, 20)
            )
        ]
    }

    public static func seedPrivateConfigs() -> [String: GroupPrivateConfig] {
        [
            "group-1": GroupPrivateConfig(videoCallUrl: "https://meet.google.com/demo-study-hub"),
            "group-azure-900": GroupPrivateConfig(videoCallUrl: "https://teams.microsoft.com/l/meetup-join/demo"),
            "group-hf-mcp": GroupPrivateConfig(videoCallUrl: "https://zoom.us/j/000000000")
        ]
    }
}
