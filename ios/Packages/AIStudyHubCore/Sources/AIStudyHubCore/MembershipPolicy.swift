import Foundation

public enum MembershipProducts {
    public static let monthly = "com.aistudyhub.membership.monthly"
    public static let annual = "com.aistudyhub.membership.annual"
    public static let all = [monthly, annual]
    public static let subscriptionGroupName = "7 Degrees Membership"
}

public enum MembershipPolicy {
    public static let freeActiveGroupLimit = 1
    public static let maxHostedGroupsForNonAdmins = 2

    public static func canJoinOrCreate(
        activeGroupCount: Int,
        isMember: Bool,
        isSuperAdmin: Bool
    ) -> Bool {
        if isSuperAdmin { return true }
        if activeGroupCount < freeActiveGroupLimit { return true }
        return isMember
    }

    public static func canHostAnotherGroup(
        activeHostedCount: Int,
        isSuperAdmin: Bool
    ) -> Bool {
        if isSuperAdmin { return true }
        return activeHostedCount < maxHostedGroupsForNonAdmins
    }

    public static func countsTowardActiveLimit(_ group: StudyGroup) -> Bool {
        group.status != .archived
    }

    public static func activeGroupCount(
        groups: [StudyGroup],
        memberGroupIds: Set<String>
    ) -> Int {
        groups.filter { memberGroupIds.contains($0.id) && countsTowardActiveLimit($0) }.count
    }
}
