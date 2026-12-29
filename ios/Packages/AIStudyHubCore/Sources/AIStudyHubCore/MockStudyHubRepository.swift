import Foundation

public actor MockStudyHubRepository: StudyHubRepository {
    private var user: HubUser?
    private var groups: [String: StudyGroup]
    private var privateConfigs: [String: GroupPrivateConfig]
    private var membersByGroup: [String: [GroupMember]]
    private var commitments: [String: StudyCommitment]
    private var inviteIndex: [String: String]
    private var paidMembership = false

    public init(user: HubUser? = SampleData.demoMember, seeded: Bool = true) {
        self.user = user
        if seeded {
            let seededGroups = SampleData.seedGroups()
            self.groups = Dictionary(uniqueKeysWithValues: seededGroups.map { ($0.id, $0) })
            self.privateConfigs = SampleData.seedPrivateConfigs()
            self.membersByGroup = Self.seedMembers(groups: seededGroups)
            self.commitments = [
                "group-1:\(SampleData.demoMember.id)": StudyCommitment(
                    uid: SampleData.demoMember.id,
                    pace: .twoWeek,
                    updatedAt: SampleData.date(2026, 12, 24)
                )
            ]
            self.inviteIndex = Dictionary(uniqueKeysWithValues: seededGroups.map { ($0.inviteCode, $0.id) })
        } else {
            self.groups = [:]
            self.privateConfigs = [:]
            self.membersByGroup = [:]
            self.commitments = [:]
            self.inviteIndex = [:]
        }
    }

    public func currentUser() async -> HubUser? { user }

    public func setPaidMembership(_ active: Bool) {
        paidMembership = active
    }

    public func isPaidMember() -> Bool {
        paidMembership
    }

    public func signInDemo(asSuperAdmin: Bool) async throws -> HubUser {
        let signedIn = asSuperAdmin ? SampleData.demoAdmin : SampleData.demoMember
        user = signedIn
        return signedIn
    }

    public func signOut() async throws {
        user = nil
    }

    public func deleteAccount() async throws {
        guard let user else { throw StudyHubError.notSignedIn }
        for (groupId, members) in membersByGroup {
            membersByGroup[groupId] = members.filter { $0.id != user.id }
            if var group = groups[groupId], group.hostUid != user.id {
                group.memberCount = membersByGroup[groupId]?.count ?? 0
                if group.status == .full && group.memberCount < group.maxMembers {
                    group.status = .open
                }
                groups[groupId] = group
            }
        }
        self.user = nil
    }

    public func myGroups() async throws -> [StudyGroup] {
        let user = try requireUser()
        return groups.values
            .filter { group in
                group.hostUid == user.id || (membersByGroup[group.id] ?? []).contains { $0.id == user.id }
            }
            .sorted { $0.createdAt > $1.createdAt }
    }

    public func browsePublicGroups(filter: GroupBrowseFilter) async throws -> [StudyGroup] {
        _ = try requireUser()
        return groups.values
            .filter { $0.visibility == .public && $0.status != .archived }
            .filter { group in
                if let provider = filter.provider, !provider.isEmpty, group.provider != provider { return false }
                if let certId = filter.certId, !certId.isEmpty, group.certId != certId { return false }
                if filter.openSpotsOnly && group.openSpots == 0 { return false }
                let query = filter.query.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
                if query.isEmpty { return true }
                return group.name.lowercased().contains(query)
                    || group.provider.lowercased().contains(query)
                    || group.certId.lowercased().contains(query)
                    || (CertificationCatalog.certification(id: group.certId)?.name.lowercased().contains(query) ?? false)
            }
            .sorted { $0.name < $1.name }
    }

    public func allGroupsForAdmin() async throws -> [StudyGroup] {
        let user = try requireUser()
        guard user.isSuperAdmin else { throw StudyHubError.permissionDenied }
        return groups.values.sorted { $0.name < $1.name }
    }

    public func group(id: String) async throws -> StudyGroup {
        _ = try requireUser()
        guard let group = groups[id] else { throw StudyHubError.groupNotFound }
        return group
    }

    public func privateConfig(groupId: String) async throws -> GroupPrivateConfig {
        let user = try requireUser()
        let group = try await group(id: groupId)
        let membership = membersByGroup[groupId]?.first { $0.id == user.id }
        let role = RolePermissions.role(user: user, group: group, membership: membership)
        guard RolePermissions.canViewPrivateConfig(role: role) else { throw StudyHubError.notAMember }
        return privateConfigs[groupId] ?? GroupPrivateConfig()
    }

    public func members(groupId: String) async throws -> [GroupMember] {
        let user = try requireUser()
        let group = try await group(id: groupId)
        let membership = membersByGroup[groupId]?.first { $0.id == user.id }
        let role = RolePermissions.role(user: user, group: group, membership: membership)
        guard RolePermissions.canViewMemberRoster(role: role) else { throw StudyHubError.notAMember }
        return (membersByGroup[groupId] ?? []).sorted { $0.displayName < $1.displayName }
    }

    public func membership(groupId: String) async throws -> GroupMember? {
        let user = try requireUser()
        return membersByGroup[groupId]?.first { $0.id == user.id }
    }

    public func createGroup(_ draft: CreateGroupDraft) async throws -> StudyGroup {
        let user = try requireUser()
        try assertCanJoinOrCreate(user)
        let hosted = groups.values.filter { $0.hostUid == user.id && $0.status != .archived }.count
        guard MembershipPolicy.canHostAnotherGroup(activeHostedCount: hosted, isSuperAdmin: user.isSuperAdmin) else {
            throw StudyHubError.hostingLimitReached
        }
        let validated = try GroupValidator.validateDraft(draft)
        var code = InviteCode.generate()
        while inviteIndex[code] != nil {
            code = InviteCode.generate()
        }
        let id = "group-\(UUID().uuidString.lowercased())"
        let group = StudyGroup(
            id: id,
            name: validated.name,
            certId: validated.cert.id,
            provider: validated.cert.providerName,
            hostUid: user.id,
            hostDisplayName: user.displayName,
            visibility: draft.visibility,
            inviteCode: code,
            memberCount: 1,
            startDate: draft.startDate,
            status: .open,
            hostVideoCall: draft.hostVideoCall,
            callSchedule: draft.hostVideoCall
                ? CallSchedule(time: draft.sundayTime, timezone: draft.timezone)
                : nil,
            createdAt: Date()
        )
        groups[id] = group
        inviteIndex[code] = id
        membersByGroup[id] = [
            GroupMember(id: user.id, displayName: user.displayName, role: .groupHost, joinedAt: Date())
        ]
        if let url = validated.videoCallUrl {
            privateConfigs[id] = GroupPrivateConfig(videoCallUrl: url)
        }
        return group
    }

    public func joinGroup(inviteCode: String) async throws -> StudyGroup {
        let code = InviteCode.normalize(inviteCode)
        guard InviteCode.isValid(code), let groupId = inviteIndex[code] else {
            throw StudyHubError.invalidInviteCode
        }
        return try await join(groupId: groupId)
    }

    public func joinPublicGroup(id: String) async throws -> StudyGroup {
        let group = try await group(id: id)
        guard group.visibility == .public else { throw StudyHubError.permissionDenied }
        return try await join(groupId: id)
    }

    public func updateGroup(
        id: String,
        name: String?,
        startDate: Date?,
        visibility: GroupVisibility?,
        hostVideoCall: Bool?,
        callSchedule: CallSchedule?,
        videoCallUrl: String?
    ) async throws -> StudyGroup {
        let user = try requireUser()
        var group = try await group(id: id)
        let membership = membersByGroup[id]?.first { $0.id == user.id }
        let role = RolePermissions.role(user: user, group: group, membership: membership)
        guard RolePermissions.canEditGroup(role: role) else { throw StudyHubError.permissionDenied }
        if group.status == .archived { throw StudyHubError.groupArchived }

        if let name {
            group.name = try GroupValidator.validateName(name)
        }
        if let startDate { group.startDate = startDate }
        if let visibility { group.visibility = visibility }
        if let hostVideoCall { group.hostVideoCall = hostVideoCall }
        if let callSchedule { group.callSchedule = callSchedule }
        if group.hostVideoCall {
            if let videoCallUrl {
                guard let normalized = MeetingURLValidator.normalized(videoCallUrl) else {
                    throw StudyHubError.invalidVideoCallURL
                }
                privateConfigs[id] = GroupPrivateConfig(videoCallUrl: normalized)
            } else if privateConfigs[id]?.videoCallUrl == nil {
                throw StudyHubError.invalidVideoCallURL
            }
        } else {
            group.callSchedule = nil
        }
        groups[id] = group
        return group
    }

    public func rotateInviteCode(groupId: String) async throws -> String {
        let user = try requireUser()
        var group = try await group(id: groupId)
        let membership = membersByGroup[groupId]?.first { $0.id == user.id }
        let role = RolePermissions.role(user: user, group: group, membership: membership)
        guard RolePermissions.canRotateInviteCode(role: role) else { throw StudyHubError.permissionDenied }
        inviteIndex[group.inviteCode] = nil
        var code = InviteCode.generate()
        while inviteIndex[code] != nil { code = InviteCode.generate() }
        group.inviteCode = code
        groups[groupId] = group
        inviteIndex[code] = groupId
        return code
    }

    public func removeMember(groupId: String, uid: String) async throws {
        let user = try requireUser()
        var group = try await group(id: groupId)
        let membership = membersByGroup[groupId]?.first { $0.id == user.id }
        let role = RolePermissions.role(user: user, group: group, membership: membership)
        guard RolePermissions.canRemoveMember(role: role, targetUid: uid, hostUid: group.hostUid) else {
            if uid == group.hostUid { throw StudyHubError.cannotRemoveHost }
            throw StudyHubError.permissionDenied
        }
        membersByGroup[groupId] = (membersByGroup[groupId] ?? []).filter { $0.id != uid }
        group.memberCount = membersByGroup[groupId]?.count ?? 0
        if group.status == .full && group.memberCount < group.maxMembers {
            group.status = .open
        }
        groups[groupId] = group
    }

    public func archiveGroup(groupId: String) async throws {
        let user = try requireUser()
        var group = try await group(id: groupId)
        let membership = membersByGroup[groupId]?.first { $0.id == user.id }
        let role = RolePermissions.role(user: user, group: group, membership: membership)
        guard RolePermissions.canArchiveGroup(role: role) else { throw StudyHubError.permissionDenied }
        group.status = .archived
        groups[groupId] = group
    }

    public func saveCommitment(groupId: String, pace: Pace) async throws {
        let user = try requireUser()
        let group = try await group(id: groupId)
        guard CertificationCatalog.supports(pace: pace, certId: group.certId) else {
            throw StudyHubError.unsupportedPace
        }
        let membership = membersByGroup[groupId]?.first { $0.id == user.id }
        guard membership != nil || user.isSuperAdmin else { throw StudyHubError.notAMember }
        commitments["\(groupId):\(user.id)"] = StudyCommitment(uid: user.id, pace: pace, updatedAt: Date())
    }

    public func commitment(groupId: String) async throws -> StudyCommitment? {
        let user = try requireUser()
        return commitments["\(groupId):\(user.id)"]
    }

    private func join(groupId: String) async throws -> StudyGroup {
        let user = try requireUser()
        var group = try await group(id: groupId)
        if (membersByGroup[groupId] ?? []).contains(where: { $0.id == user.id }) {
            throw StudyHubError.alreadyMember
        }
        try assertCanJoinOrCreate(user)
        try GroupValidator.canJoin(group)
        var members = membersByGroup[groupId] ?? []
        members.append(GroupMember(id: user.id, displayName: user.displayName, role: .groupMember, joinedAt: Date()))
        membersByGroup[groupId] = members
        group.memberCount = members.count
        if group.memberCount >= group.maxMembers {
            group.status = .full
        }
        groups[groupId] = group
        return group
    }

    private func requireUser() throws -> HubUser {
        guard let user else { throw StudyHubError.notSignedIn }
        return user
    }

    private func activeGroupCount(for user: HubUser) -> Int {
        let memberIds = Set(groups.values.compactMap { group -> String? in
            let members = membersByGroup[group.id] ?? []
            return members.contains(where: { $0.id == user.id }) || group.hostUid == user.id ? group.id : nil
        })
        return MembershipPolicy.activeGroupCount(groups: Array(groups.values), memberGroupIds: memberIds)
    }

    private func assertCanJoinOrCreate(_ user: HubUser) throws {
        let allowed = MembershipPolicy.canJoinOrCreate(
            activeGroupCount: activeGroupCount(for: user),
            isMember: paidMembership,
            isSuperAdmin: user.isSuperAdmin
        )
        if !allowed {
            throw StudyHubError.membershipRequired
        }
    }

    private static func seedMembers(groups: [StudyGroup]) -> [String: [GroupMember]] {
        var result: [String: [GroupMember]] = [:]
        for group in groups {
            var members = [
                GroupMember(
                    id: group.hostUid,
                    displayName: group.hostDisplayName,
                    role: .groupHost,
                    joinedAt: group.createdAt
                )
            ]
            if group.id == "group-1" {
                members.append(
                    GroupMember(
                        id: SampleData.demoMember.id,
                        displayName: SampleData.demoMember.displayName,
                        role: .groupMember,
                        joinedAt: SampleData.date(2026, 12, 24)
                    )
                )
            }
            let extrasNeeded = max(0, group.memberCount - members.count)
            for index in 0..<extrasNeeded {
                members.append(
                    GroupMember(
                        id: "\(group.id)-member-\(index + 1)",
                        displayName: "Member \(index + 1)",
                        role: .groupMember,
                        joinedAt: group.createdAt
                    )
                )
            }
            result[group.id] = members
        }
        return result
    }
}
