import XCTest
@testable import AIStudyHubCore

final class MembershipPolicyTests: XCTestCase {
    func testFirstGroupIsFree() {
        XCTAssertTrue(MembershipPolicy.canJoinOrCreate(activeGroupCount: 0, isMember: false, isSuperAdmin: false))
    }

    func testSecondGroupBlockedWhenNotAMember() {
        XCTAssertFalse(MembershipPolicy.canJoinOrCreate(activeGroupCount: 1, isMember: false, isSuperAdmin: false))
        XCTAssertFalse(MembershipPolicy.canJoinOrCreate(activeGroupCount: 2, isMember: false, isSuperAdmin: false))
    }

    func testSecondGroupAllowedWhenMember() {
        XCTAssertTrue(MembershipPolicy.canJoinOrCreate(activeGroupCount: 1, isMember: true, isSuperAdmin: false))
    }

    func testSuperAdminIsExempt() {
        XCTAssertTrue(MembershipPolicy.canJoinOrCreate(activeGroupCount: 4, isMember: false, isSuperAdmin: true))
        XCTAssertTrue(MembershipPolicy.canHostAnotherGroup(activeHostedCount: 5, isSuperAdmin: true))
    }

    func testLapsedMemberKeepsExistingGroupsButCannotAdd() {
        let existing = MembershipPolicy.canJoinOrCreate(activeGroupCount: 2, isMember: false, isSuperAdmin: false)
        XCTAssertFalse(existing)
        XCTAssertTrue(MembershipPolicy.canJoinOrCreate(activeGroupCount: 0, isMember: false, isSuperAdmin: false))
    }

    func testArchivedAndLeftGroupsAreNotCounted() {
        let active = SampleData.groupOne
        var archived = SampleData.groupOne
        archived.id = "archived-group"
        archived.status = .archived
        let left = SampleData.seedGroups().first { $0.id == "group-aws-ai" }!

        let count = MembershipPolicy.activeGroupCount(
            groups: [active, archived, left],
            memberGroupIds: [active.id, archived.id]
        )
        XCTAssertEqual(count, 1)
        XCTAssertTrue(MembershipPolicy.canJoinOrCreate(activeGroupCount: count, isMember: false, isSuperAdmin: false) == false)
        XCTAssertTrue(
            MembershipPolicy.canJoinOrCreate(
                activeGroupCount: MembershipPolicy.activeGroupCount(
                    groups: [archived, left],
                    memberGroupIds: [archived.id]
                ),
                isMember: false,
                isSuperAdmin: false
            )
        )
    }

    func testHostingCapStillAppliesToNonAdmins() {
        XCTAssertTrue(MembershipPolicy.canHostAnotherGroup(activeHostedCount: 1, isSuperAdmin: false))
        XCTAssertFalse(MembershipPolicy.canHostAnotherGroup(activeHostedCount: 2, isSuperAdmin: false))
    }

    func testMockRepositoryBlocksSecondGroupUntilMembershipIsOn() async throws {
        let repo = MockStudyHubRepository(user: SampleData.demoMember, seeded: true)
        await repo.setPaidMembership(false)
        do {
            _ = try await repo.joinPublicGroup(id: "group-aws-ai")
            XCTFail("Free users already in a group must hit the membership gate")
        } catch {
            XCTAssertEqual(error as? StudyHubError, .membershipRequired)
        }

        await repo.setPaidMembership(true)
        let joined = try await repo.joinPublicGroup(id: "group-hf-mcp")
        XCTAssertEqual(joined.id, "group-hf-mcp")
    }
}
