import XCTest
@testable import AIStudyHubCore

final class CalendarInviteAndPermissionTests: XCTestCase {
    func testICSIncludesBiweeklySundayCallsOnlyWhenHostOptedIn() throws {
        let start = SampleData.date(2026, 12, 24)
        let plan = try StudyPlanGenerator.generate(certId: "genai-leader", pace: .fourWeek, startDate: start)

        var optedIn = SampleData.groupOne
        optedIn.hostVideoCall = true
        optedIn.callSchedule = CallSchedule(time: "18:00", timezone: "America/New_York")
        let withCalls = ICSCalendarGenerator.generate(
            plan: plan,
            group: optedIn,
            videoCallUrl: "https://meet.google.com/demo-study-hub"
        )
        XCTAssertTrue(withCalls.contains("BEGIN:VCALENDAR"))
        XCTAssertTrue(withCalls.contains("Sunday video call"))
        XCTAssertTrue(withCalls.contains("https://meet.google.com/demo-study-hub"))
        let optedInDates = ICSCalendarGenerator.sundayCallDates(plan: plan, schedule: optedIn.callSchedule!)
        XCTAssertGreaterThanOrEqual(optedInDates.count, 2)
        if optedInDates.count >= 2 {
            let gap = optedInDates[1].timeIntervalSince(optedInDates[0])
            XCTAssertEqual(gap, 14 * 24 * 60 * 60, accuracy: 60 * 60)
        }

        var optedOut = optedIn
        optedOut.hostVideoCall = false
        optedOut.callSchedule = nil
        let withoutCalls = ICSCalendarGenerator.generate(plan: plan, group: optedOut)
        XCTAssertFalse(withoutCalls.contains("Sunday video call"))
        XCTAssertTrue(withoutCalls.contains("Week 1"))
        XCTAssertEqual(withoutCalls.components(separatedBy: "BEGIN:VEVENT").count - 1, plan.weeks.count)
    }

    func testMeetingURLValidatorAcceptsOnlyHTTPSZoomMeetTeams() {
        XCTAssertTrue(MeetingURLValidator.isValid("https://zoom.us/j/123456789"))
        XCTAssertTrue(MeetingURLValidator.isValid("https://company.zoom.us/j/123"))
        XCTAssertTrue(MeetingURLValidator.isValid("https://meet.google.com/abc-defg-hij"))
        XCTAssertTrue(MeetingURLValidator.isValid("https://teams.microsoft.com/l/meetup-join/xyz"))
        XCTAssertTrue(MeetingURLValidator.isValid("https://teams.live.com/meet/123"))

        XCTAssertFalse(MeetingURLValidator.isValid("http://zoom.us/j/123"))
        XCTAssertFalse(MeetingURLValidator.isValid("https://example.com/meet"))
        XCTAssertFalse(MeetingURLValidator.isValid("https://zoom.us.evil.example/j/1"))
        XCTAssertFalse(MeetingURLValidator.isValid("javascript:alert(1)"))
        XCTAssertFalse(MeetingURLValidator.isValid(""))
    }

    func testInviteCodeGenerationAndValidation() {
        var generator = SeededGenerator(seed: 42)
        let code = InviteCode.generate(using: &generator)
        XCTAssertEqual(code.count, 10)
        XCTAssertTrue(InviteCode.isValid(code))
        XCTAssertTrue(InviteCode.isValid("genaled222"))
        XCTAssertTrue(InviteCode.isValid("GENA-LED222"))
        XCTAssertFalse(InviteCode.isValid("SHORT"))
        XCTAssertFalse(InviteCode.isValid("GENAI001"))
        XCTAssertFalse(InviteCode.isValid("GENALED2"))
        XCTAssertFalse(InviteCode.isValid("!!!!!!!!"))
        XCTAssertTrue(InviteCode.isValid(SampleData.groupOne.inviteCode))
    }

    func testGroupNameAndCertValidation() throws {
        XCTAssertEqual(try GroupValidator.validateName("  Hub  "), "Hub")
        XCTAssertThrowsError(try GroupValidator.validateName("ab"))
        XCTAssertThrowsError(try GroupValidator.validateName(String(repeating: "a", count: 81)))
        XCTAssertNoThrow(try GroupValidator.validateCertId("hf-mcp"))
        XCTAssertThrowsError(try GroupValidator.validateCertId("custom"))

        var draft = CreateGroupDraft(
            name: "Valid Group",
            certId: "genai-leader",
            startDate: Date(),
            hostVideoCall: true,
            videoCallUrl: "https://example.com/not-allowed"
        )
        XCTAssertThrowsError(try GroupValidator.validateDraft(draft))
        draft.videoCallUrl = "https://zoom.us/j/999"
        XCTAssertNoThrow(try GroupValidator.validateDraft(draft))
    }

    func testTwentyPersonCapEnforcement() async throws {
        let repo = MockStudyHubRepository(user: SampleData.demoMember, seeded: true)
        await repo.setPaidMembership(true)
        do {
            _ = try await repo.joinPublicGroup(id: "group-azure-900")
            XCTFail("Full groups must reject joins")
        } catch {
            XCTAssertEqual(error as? StudyHubError, .groupFull)
        }

        let open = try await repo.group(id: "group-aws-ai")
        XCTAssertEqual(open.maxMembers, 20)
        XCTAssertLessThan(open.memberCount, 20)
        let joined = try await repo.joinPublicGroup(id: "group-aws-ai")
        XCTAssertEqual(joined.memberCount, open.memberCount + 1)
    }

    func testRolePermissionsForAdminHostAndMember() {
        let group = SampleData.groupOne
        let member = GroupMember(id: SampleData.demoMember.id, displayName: "Avery", role: .groupMember, joinedAt: Date())
        let hostMember = GroupMember(id: SampleData.demoHost.id, displayName: "Jordan", role: .groupHost, joinedAt: Date())

        let memberRole = RolePermissions.role(user: SampleData.demoMember, group: group, membership: member)
        let hostRole = RolePermissions.role(user: SampleData.demoHost, group: group, membership: hostMember)
        let adminRole = RolePermissions.role(user: SampleData.demoAdmin, group: group, membership: nil)
        let outsider = RolePermissions.role(
            user: HubUser(id: "outsider", displayName: "Pat"),
            group: group,
            membership: nil
        )

        XCTAssertEqual(memberRole, .groupMember)
        XCTAssertEqual(hostRole, .groupHost)
        XCTAssertEqual(adminRole, .superAdmin)
        XCTAssertNil(outsider)

        XCTAssertTrue(RolePermissions.canViewPrivateConfig(role: memberRole))
        XCTAssertFalse(RolePermissions.canEditGroup(role: memberRole))
        XCTAssertTrue(RolePermissions.canEditGroup(role: hostRole))
        XCTAssertTrue(RolePermissions.canRotateInviteCode(role: hostRole))
        XCTAssertTrue(RolePermissions.canRemoveMember(role: hostRole, targetUid: SampleData.demoMember.id, hostUid: group.hostUid))
        XCTAssertFalse(RolePermissions.canRemoveMember(role: hostRole, targetUid: group.hostUid, hostUid: group.hostUid))
        XCTAssertTrue(RolePermissions.canArchiveGroup(role: adminRole))
        XCTAssertTrue(RolePermissions.canViewAllGroups(user: SampleData.demoAdmin))
        XCTAssertFalse(RolePermissions.canViewAllGroups(user: SampleData.demoMember))
        XCTAssertTrue(RolePermissions.canModerateChat(role: hostRole))
        XCTAssertFalse(RolePermissions.canViewPrivateConfig(role: outsider))
    }

    func testMockRepositoryHidesPrivateConfigFromNonMembersAndSupportsAdminList() async throws {
        let outsiderRepo = MockStudyHubRepository(
            user: HubUser(id: "outsider", displayName: "Pat", isDemo: true),
            seeded: true
        )
        do {
            _ = try await outsiderRepo.privateConfig(groupId: "group-1")
            XCTFail("Non-members must not read meeting URLs")
        } catch {
            XCTAssertEqual(error as? StudyHubError, .notAMember)
        }

        let memberRepo = MockStudyHubRepository(user: SampleData.demoMember, seeded: true)
        let config = try await memberRepo.privateConfig(groupId: "group-1")
        XCTAssertEqual(config.videoCallUrl, "https://meet.google.com/demo-study-hub")
        let mine = try await memberRepo.myGroups()
        XCTAssertTrue(mine.contains { $0.id == "group-1" })
        XCTAssertTrue(mine.contains { $0.id == "group-claude-private" })

        let publicBrowse = try await memberRepo.browsePublicGroups(filter: GroupBrowseFilter())
        XCTAssertFalse(publicBrowse.contains { $0.visibility == .private })
        XCTAssertFalse(publicBrowse.contains { $0.status == .archived })
        XCTAssertTrue(publicBrowse.contains { $0.id == "group-1" })

        do {
            _ = try await memberRepo.allGroupsForAdmin()
            XCTFail("Members cannot list every group")
        } catch {
            XCTAssertEqual(error as? StudyHubError, .permissionDenied)
        }

        let adminRepo = MockStudyHubRepository(user: SampleData.demoAdmin, seeded: true)
        let all = try await adminRepo.allGroupsForAdmin()
        XCTAssertTrue(all.contains { $0.visibility == .private })
        XCTAssertTrue(all.contains { $0.status == .archived })
    }
}

private struct SeededGenerator: RandomNumberGenerator {
    private var state: UInt64
    init(seed: UInt64) { state = seed == 0 ? 0x1234_5678 : seed }
    mutating func next() -> UInt64 {
        state = state &* 6_364_136_223_846_793_005 &+ 1
        return state
    }
}
