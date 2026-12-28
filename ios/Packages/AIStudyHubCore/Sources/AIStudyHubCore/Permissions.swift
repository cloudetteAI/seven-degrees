import Foundation

public enum RolePermissions {
    public static func role(
        user: HubUser?,
        group: StudyGroup,
        membership: GroupMember?
    ) -> HubRole? {
        guard let user else { return nil }
        if user.isSuperAdmin { return .superAdmin }
        if group.hostUid == user.id { return .groupHost }
        if membership?.id == user.id { return .groupMember }
        return nil
    }

    public static func canBrowsePublicDirectory(user: HubUser?) -> Bool {
        user != nil
    }

    public static func canViewPrivateConfig(role: HubRole?) -> Bool {
        role == .superAdmin || role == .groupHost || role == .groupMember
    }

    public static func canViewMemberRoster(role: HubRole?) -> Bool {
        canViewPrivateConfig(role: role)
    }

    public static func canEditGroup(role: HubRole?) -> Bool {
        role == .superAdmin || role == .groupHost
    }

    public static func canRotateInviteCode(role: HubRole?) -> Bool {
        canEditGroup(role: role)
    }

    public static func canRemoveMember(role: HubRole?, targetUid: String, hostUid: String) -> Bool {
        guard canEditGroup(role: role) else { return false }
        return targetUid != hostUid
    }

    public static func canArchiveGroup(role: HubRole?) -> Bool {
        role == .superAdmin || role == .groupHost
    }

    public static func canViewAllGroups(user: HubUser?) -> Bool {
        user?.isSuperAdmin == true
    }

    public static func canModerateChat(role: HubRole?) -> Bool {
        role == .superAdmin || role == .groupHost
    }

    public static func canJoin(_ group: StudyGroup) -> Bool {
        (try? GroupValidator.canJoin(group)) != nil
    }
}
