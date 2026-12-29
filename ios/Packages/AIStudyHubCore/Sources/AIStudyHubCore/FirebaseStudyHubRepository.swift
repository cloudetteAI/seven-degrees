import Foundation

#if canImport(FirebaseAuth) && canImport(FirebaseFirestore)
import FirebaseAuth
import FirebaseFirestore

public actor FirebaseStudyHubRepository: StudyHubRepository {
    private let db: Firestore
    private let auth: Auth

    public init(db: Firestore = Firestore.firestore(), auth: Auth = Auth.auth()) {
        self.db = db
        self.auth = auth
    }

    public func currentUser() async -> HubUser? {
        guard let user = auth.currentUser else { return nil }
        let admin = await detectSuperAdmin(uid: user.uid)
        let name = user.displayName?.trimmingCharacters(in: .whitespacesAndNewlines)
        return HubUser(
            id: user.uid,
            displayName: (name?.isEmpty == false ? name! : "Member"),
            isSuperAdmin: admin,
            isDemo: false
        )
    }

    public func signInDemo(asSuperAdmin: Bool) async throws -> HubUser {
        throw StudyHubError.firebaseUnavailable
    }

    public func signOut() async throws {
        try auth.signOut()
    }

    public func deleteAccount() async throws {
        guard let user = auth.currentUser else { throw StudyHubError.notSignedIn }
        let uid = user.uid
        let memberships = try await db.collectionGroup("members")
            .whereField("uid", isEqualTo: uid)
            .getDocuments()
        for doc in memberships.documents {
            let groupId = doc.reference.parent.parent?.documentID
            if let groupId {
                try? await leaveOrRemoveSelf(groupId: groupId, uid: uid)
            }
        }
        try await user.delete()
    }

    public func myGroups() async throws -> [StudyGroup] {
        let user = try requireAuthUser()
        let memberships = try await db.collectionGroup("members")
            .whereField("uid", isEqualTo: user.uid)
            .getDocuments()
        var groups: [StudyGroup] = []
        for doc in memberships.documents {
            if let groupId = doc.reference.parent.parent?.documentID,
               let group = try await fetchGroup(id: groupId) {
                groups.append(group)
            }
        }
        return groups.sorted { $0.createdAt > $1.createdAt }
    }

    public func browsePublicGroups(filter: GroupBrowseFilter) async throws -> [StudyGroup] {
        _ = try requireAuthUser()
        let snapshot = try await db.collection("groups")
            .whereField("visibility", isEqualTo: GroupVisibility.public.rawValue)
            .getDocuments()
        return snapshot.documents.compactMap { Self.decodeGroup(id: $0.documentID, data: $0.data()) }
            .filter { $0.status != .archived }
            .filter { group in
                if let provider = filter.provider, !provider.isEmpty, group.provider != provider { return false }
                if let certId = filter.certId, !certId.isEmpty, group.certId != certId { return false }
                if filter.openSpotsOnly && group.openSpots == 0 { return false }
                let query = filter.query.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
                if query.isEmpty { return true }
                return group.name.lowercased().contains(query)
                    || group.provider.lowercased().contains(query)
                    || (CertificationCatalog.certification(id: group.certId)?.name.lowercased().contains(query) ?? false)
            }
            .sorted { $0.name < $1.name }
    }

    public func allGroupsForAdmin() async throws -> [StudyGroup] {
        let user = try await requireHubUser()
        guard user.isSuperAdmin else { throw StudyHubError.permissionDenied }
        let snapshot = try await db.collection("groups").getDocuments()
        return snapshot.documents.compactMap { Self.decodeGroup(id: $0.documentID, data: $0.data()) }
            .sorted { $0.name < $1.name }
    }

    public func group(id: String) async throws -> StudyGroup {
        _ = try requireAuthUser()
        guard let group = try await fetchGroup(id: id) else { throw StudyHubError.groupNotFound }
        return group
    }

    public func privateConfig(groupId: String) async throws -> GroupPrivateConfig {
        let user = try await requireHubUser()
        let group = try await group(id: groupId)
        let membership = try await membership(groupId: groupId)
        let role = RolePermissions.role(user: user, group: group, membership: membership)
        guard RolePermissions.canViewPrivateConfig(role: role) else { throw StudyHubError.notAMember }
        let snap = try await db.collection("groups").document(groupId)
            .collection("private").document("config").getDocument()
        let url = snap.data()?["videoCallUrl"] as? String
        return GroupPrivateConfig(videoCallUrl: url)
    }

    public func members(groupId: String) async throws -> [GroupMember] {
        let user = try await requireHubUser()
        let group = try await group(id: groupId)
        let membership = try await membership(groupId: groupId)
        let role = RolePermissions.role(user: user, group: group, membership: membership)
        guard RolePermissions.canViewMemberRoster(role: role) else { throw StudyHubError.notAMember }
        let snapshot = try await db.collection("groups").document(groupId).collection("members").getDocuments()
        return snapshot.documents.compactMap { Self.decodeMember(id: $0.documentID, data: $0.data()) }
            .sorted { $0.displayName < $1.displayName }
    }

    public func membership(groupId: String) async throws -> GroupMember? {
        let user = try requireAuthUser()
        let snap = try await db.collection("groups").document(groupId)
            .collection("members").document(user.uid).getDocument()
        guard snap.exists, let data = snap.data() else { return nil }
        return Self.decodeMember(id: user.uid, data: data)
    }

    public func createGroup(_ draft: CreateGroupDraft) async throws -> StudyGroup {
        let user = try await requireHubUser()
        try await assertCanJoinOrCreate(user)
        let hosted = try await activeHostedCount(uid: user.id)
        guard MembershipPolicy.canHostAnotherGroup(activeHostedCount: hosted, isSuperAdmin: user.isSuperAdmin) else {
            throw StudyHubError.hostingLimitReached
        }
        let validated = try GroupValidator.validateDraft(draft)
        let groupRef = db.collection("groups").document()
        var code = InviteCode.generate()
        let now = Date()
        let group = StudyGroup(
            id: groupRef.documentID,
            name: validated.name,
            certId: validated.cert.id,
            provider: validated.cert.providerName,
            hostUid: user.id,
            hostDisplayName: String(user.displayName.prefix(7)),
            visibility: draft.visibility,
            inviteCode: code,
            memberCount: 1,
            startDate: draft.startDate,
            status: .open,
            hostVideoCall: draft.hostVideoCall,
            callSchedule: draft.hostVideoCall ? CallSchedule(time: draft.sundayTime, timezone: draft.timezone) : nil,
            createdAt: now
        )

        let activity = try await activityState(uid: user.id)
        let nextActivityIds = activity.groupIds + [group.id]
        let hostedIds = try await hostingIds(uid: user.id)
        let batch = db.batch()
        batch.setData(Self.encodeGroup(group), forDocument: groupRef)
        batch.setData(
            [
                "uid": user.id,
                "nickname": String(user.displayName.prefix(7)),
                "avatar": "owl",
                "accentColor": "teal",
                "role": "host",
                "joinCode": code,
                "joinedAt": Timestamp(date: now)
            ],
            forDocument: groupRef.collection("members").document(user.id)
        )
        batch.setData(
            [
                "videoCallUrl": validated.videoCallUrl ?? "",
                "inviteCode": code
            ],
            forDocument: groupRef.collection("private").document("config")
        )
        batch.setData(
            ["groupId": group.id, "createdAt": Timestamp(date: now)],
            forDocument: db.collection("inviteCodes").document(code)
        )
        batch.setData(
            ["groupId": group.id, "role": "host", "joinedAt": Timestamp(date: now)],
            forDocument: db.collection("users").document(user.id).collection("memberships").document(group.id)
        )
        batch.setData(
            ["activeCount": hosted + 1, "groupIds": hostedIds + [group.id]],
            forDocument: db.collection("users").document(user.id).collection("private").document("hosting")
        )
        batch.setData(
            ["activeCount": nextActivityIds.count, "groupIds": nextActivityIds],
            forDocument: db.collection("users").document(user.id).collection("private").document("activity")
        )
        try await batch.commit()
        _ = code
        return group
    }

    public func joinGroup(inviteCode: String) async throws -> StudyGroup {
        let code = InviteCode.normalize(inviteCode)
        guard InviteCode.isValid(code) else { throw StudyHubError.invalidInviteCode }
        let snapshot = try await db.collection("groups")
            .whereField("inviteCode", isEqualTo: code)
            .limit(to: 1)
            .getDocuments()
        guard let doc = snapshot.documents.first else { throw StudyHubError.invalidInviteCode }
        return try await join(groupId: doc.documentID)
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
        let user = try await requireHubUser()
        var group = try await group(id: id)
        let membership = try await membership(groupId: id)
        let role = RolePermissions.role(user: user, group: group, membership: membership)
        guard RolePermissions.canEditGroup(role: role) else { throw StudyHubError.permissionDenied }
        if let name { group.name = try GroupValidator.validateName(name) }
        if let startDate { group.startDate = startDate }
        if let visibility { group.visibility = visibility }
        if let hostVideoCall { group.hostVideoCall = hostVideoCall }
        if let callSchedule { group.callSchedule = callSchedule }
        if group.hostVideoCall, let videoCallUrl {
            guard let normalized = MeetingURLValidator.normalized(videoCallUrl) else {
                throw StudyHubError.invalidVideoCallURL
            }
            try await db.collection("groups").document(id)
                .collection("private").document("config")
                .setData(["videoCallUrl": normalized], merge: true)
        }
        if group.hostVideoCall == false {
            group.callSchedule = nil
        }
        try await db.collection("groups").document(id).setData(Self.encodeGroup(group), merge: true)
        return group
    }

    public func rotateInviteCode(groupId: String) async throws -> String {
        let user = try await requireHubUser()
        var group = try await group(id: groupId)
        let membership = try await membership(groupId: groupId)
        let role = RolePermissions.role(user: user, group: group, membership: membership)
        guard RolePermissions.canRotateInviteCode(role: role) else { throw StudyHubError.permissionDenied }
        let code = InviteCode.generate()
        group.inviteCode = code
        try await db.collection("groups").document(groupId).updateData(["inviteCode": code])
        return code
    }

    public func removeMember(groupId: String, uid: String) async throws {
        let user = try await requireHubUser()
        let group = try await group(id: groupId)
        let membership = try await membership(groupId: groupId)
        let role = RolePermissions.role(user: user, group: group, membership: membership)
        guard RolePermissions.canRemoveMember(role: role, targetUid: uid, hostUid: group.hostUid) else {
            if uid == group.hostUid { throw StudyHubError.cannotRemoveHost }
            throw StudyHubError.permissionDenied
        }
        try await leaveOrRemoveSelf(groupId: groupId, uid: uid)
    }

    public func archiveGroup(groupId: String) async throws {
        let user = try await requireHubUser()
        let group = try await group(id: groupId)
        let membership = try await membership(groupId: groupId)
        let role = RolePermissions.role(user: user, group: group, membership: membership)
        guard RolePermissions.canArchiveGroup(role: role) else { throw StudyHubError.permissionDenied }
        try await db.collection("groups").document(groupId).updateData(["status": GroupStatus.archived.rawValue])
    }

    public func saveCommitment(groupId: String, pace: Pace) async throws {
        let user = try requireAuthUser()
        let group = try await group(id: groupId)
        guard CertificationCatalog.supports(pace: pace, certId: group.certId) else {
            throw StudyHubError.unsupportedPace
        }
        try await db.collection("groups").document(groupId)
            .collection("commitments").document(user.uid)
            .setData([
                "uid": user.uid,
                "pace": pace.rawValue,
                "updatedAt": Timestamp(date: Date())
            ])
    }

    public func commitment(groupId: String) async throws -> StudyCommitment? {
        let user = try requireAuthUser()
        let snap = try await db.collection("groups").document(groupId)
            .collection("commitments").document(user.uid).getDocument()
        guard let data = snap.data(),
              let paceRaw = data["pace"] as? String,
              let pace = Pace(rawValue: paceRaw)
        else { return nil }
        let updated = (data["updatedAt"] as? Timestamp)?.dateValue() ?? Date()
        return StudyCommitment(uid: user.uid, pace: pace, updatedAt: updated)
    }

    private func join(groupId: String) async throws -> StudyGroup {
        let user = try await requireHubUser()
        try await assertCanJoinOrCreate(user)
        let groupRef = db.collection("groups").document(groupId)
        let memberRef = groupRef.collection("members").document(user.id)
        let activity = try await activityState(uid: user.id)

        _ = try await db.runTransaction { transaction, errorPointer -> Any? in
            let groupSnap: DocumentSnapshot
            do {
                groupSnap = try transaction.getDocument(groupRef)
            } catch let error as NSError {
                errorPointer?.pointee = error
                return nil
            }
            guard var group = FirebaseStudyHubRepository.decodeGroup(id: groupId, data: groupSnap.data() ?? [:]) else {
                errorPointer?.pointee = NSError(domain: "AIStudyHub", code: 404, userInfo: [
                    NSLocalizedDescriptionKey: StudyHubError.groupNotFound.localizedDescription
                ])
                return nil
            }
            do {
                try GroupValidator.canJoin(group)
            } catch {
                errorPointer?.pointee = error as NSError
                return nil
            }
            let memberSnap: DocumentSnapshot
            do {
                memberSnap = try transaction.getDocument(memberRef)
            } catch let error as NSError {
                errorPointer?.pointee = error
                return nil
            }
            if memberSnap.exists {
                errorPointer?.pointee = NSError(domain: "AIStudyHub", code: 409, userInfo: [
                    NSLocalizedDescriptionKey: StudyHubError.alreadyMember.localizedDescription
                ])
                return nil
            }
            group.memberCount += 1
            if group.memberCount >= HubBrand.maxMembers {
                group.status = .full
            }
            transaction.setData(
                [
                    "uid": user.id,
                    "nickname": String(user.displayName.prefix(7)),
                    "avatar": "owl",
                    "accentColor": "teal",
                    "role": "member",
                    "joinCode": group.inviteCode,
                    "joinedAt": Timestamp(date: Date())
                ],
                forDocument: memberRef
            )
            transaction.setData(
                ["groupId": groupId, "role": "member", "joinedAt": Timestamp(date: Date())],
                forDocument: self.db.collection("users").document(user.id).collection("memberships").document(groupId)
            )
            let nextIds = activity.groupIds.contains(groupId) ? activity.groupIds : activity.groupIds + [groupId]
            transaction.setData(
                ["activeCount": nextIds.count, "groupIds": nextIds],
                forDocument: self.db.collection("users").document(user.id).collection("private").document("activity")
            )
            transaction.updateData(
                [
                    "memberCount": group.memberCount,
                    "status": group.status.rawValue
                ],
                forDocument: groupRef
            )
            return nil
        }

        return try await group(id: groupId)
    }

    private func leaveOrRemoveSelf(groupId: String, uid: String) async throws {
        let groupRef = db.collection("groups").document(groupId)
        let memberRef = groupRef.collection("members").document(uid)
        _ = try await db.runTransaction { transaction, errorPointer -> Any? in
            let groupSnap: DocumentSnapshot
            do {
                groupSnap = try transaction.getDocument(groupRef)
            } catch let error as NSError {
                errorPointer?.pointee = error
                return nil
            }
            guard var group = FirebaseStudyHubRepository.decodeGroup(id: groupId, data: groupSnap.data() ?? [:]) else { return nil }
            if group.hostUid == uid { return nil }
            transaction.deleteDocument(memberRef)
            group.memberCount = max(0, group.memberCount - 1)
            if group.status == .full && group.memberCount < HubBrand.maxMembers {
                group.status = .open
            }
            transaction.updateData(
                ["memberCount": group.memberCount, "status": group.status.rawValue],
                forDocument: groupRef
            )
            return nil
        }
    }

    private func detectSuperAdmin(uid: String) async -> Bool {
        if let token = try? await auth.currentUser?.getIDTokenResult(),
           token.claims["moderator"] as? Bool == true {
            return true
        }
        let snap = try? await db.collection("moderators").document(uid).getDocument()
        return snap?.exists == true
    }

    private func fetchGroup(id: String) async throws -> StudyGroup? {
        let snap = try await db.collection("groups").document(id).getDocument()
        guard snap.exists, let data = snap.data() else { return nil }
        return Self.decodeGroup(id: id, data: data)
    }

    private func requireAuthUser() throws -> User {
        guard let user = auth.currentUser else { throw StudyHubError.notSignedIn }
        return user
    }

    private func requireHubUser() async throws -> HubUser {
        guard let user = await currentUser() else { throw StudyHubError.notSignedIn }
        return user
    }

    private func assertCanJoinOrCreate(_ user: HubUser) async throws {
        let activity = try await activityState(uid: user.id)
        let paid = try await paidMembershipActive(uid: user.id)
        let allowed = MembershipPolicy.canJoinOrCreate(
            activeGroupCount: activity.activeCount,
            isMember: paid,
            isSuperAdmin: user.isSuperAdmin
        )
        if !allowed {
            throw StudyHubError.membershipRequired
        }
    }

    private func paidMembershipActive(uid: String) async throws -> Bool {
        let snap = try await db.collection("users").document(uid)
            .collection("private").document("membership").getDocument()
        return snap.data()?["active"] as? Bool == true
    }

    private func activityState(uid: String) async throws -> (activeCount: Int, groupIds: [String]) {
        let snap = try await db.collection("users").document(uid)
            .collection("private").document("activity").getDocument()
        let ids = snap.data()?["groupIds"] as? [String] ?? []
        let count = snap.data()?["activeCount"] as? Int ?? ids.count
        return (count, ids)
    }

    private func hostingIds(uid: String) async throws -> [String] {
        let snap = try await db.collection("users").document(uid)
            .collection("private").document("hosting").getDocument()
        return snap.data()?["groupIds"] as? [String] ?? []
    }

    private func activeHostedCount(uid: String) async throws -> Int {
        let snap = try await db.collection("users").document(uid)
            .collection("private").document("hosting").getDocument()
        return snap.data()?["activeCount"] as? Int ?? 0
    }

    nonisolated private static func dayString(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(secondsFromGMT: 0)
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.string(from: date)
    }

    nonisolated private static func decodeStartDate(_ value: Any?) -> Date {
        if let timestamp = value as? Timestamp {
            return timestamp.dateValue()
        }
        if let raw = value as? String {
            let formatter = DateFormatter()
            formatter.calendar = Calendar(identifier: .gregorian)
            formatter.locale = Locale(identifier: "en_US_POSIX")
            formatter.timeZone = TimeZone(secondsFromGMT: 0)
            formatter.dateFormat = "yyyy-MM-dd"
            return formatter.date(from: raw) ?? Date()
        }
        return Date()
    }

    nonisolated private static func encodeGroup(_ group: StudyGroup) -> [String: Any] {
        var data: [String: Any] = [
            "name": group.name,
            "certId": group.certId,
            "provider": group.provider,
            "hostUid": group.hostUid,
            "hostDisplayName": String(group.hostDisplayName.prefix(7)),
            "visibility": group.visibility.rawValue,
            "inviteCode": group.inviteCode,
            "maxMembers": HubBrand.maxMembers,
            "memberCount": group.memberCount,
            "startDate": Self.dayString(group.startDate),
            "status": group.status.rawValue,
            "hostVideoCall": group.hostVideoCall,
            "createdAt": Timestamp(date: group.createdAt)
        ]
        if group.hostVideoCall, let schedule = group.callSchedule {
            data["callSchedule"] = [
                "weekday": schedule.weekday,
                "intervalWeeks": schedule.intervalWeeks,
                "time": schedule.time,
                "timezone": schedule.timezone
            ]
        } else {
            data["callSchedule"] = NSNull()
        }
        return data
    }

    nonisolated private static func decodeGroup(id: String, data: [String: Any]) -> StudyGroup? {
        guard let name = data["name"] as? String,
              let certId = data["certId"] as? String,
              let provider = data["provider"] as? String,
              let hostUid = data["hostUid"] as? String,
              let hostDisplayName = data["hostDisplayName"] as? String,
              let visibilityRaw = data["visibility"] as? String,
              let visibility = GroupVisibility(rawValue: visibilityRaw),
              let inviteCode = data["inviteCode"] as? String,
              let statusRaw = data["status"] as? String,
              let status = GroupStatus(rawValue: statusRaw)
        else { return nil }

        let startDate = Self.decodeStartDate(data["startDate"])
        let createdAt = (data["createdAt"] as? Timestamp)?.dateValue() ?? Date()
        var schedule: CallSchedule?
        if let raw = data["callSchedule"] as? [String: Any] {
            schedule = CallSchedule(
                weekday: raw["weekday"] as? String ?? "sunday",
                time: raw["time"] as? String ?? "18:00",
                timezone: raw["timezone"] as? String ?? "America/New_York",
                durationMinutes: raw["durationMinutes"] as? Int ?? 60,
                intervalWeeks: raw["intervalWeeks"] as? Int ?? 2
            )
        }
        return StudyGroup(
            id: id,
            name: name,
            certId: certId,
            provider: provider,
            hostUid: hostUid,
            hostDisplayName: hostDisplayName,
            visibility: visibility,
            inviteCode: inviteCode,
            maxMembers: data["maxMembers"] as? Int ?? HubBrand.maxMembers,
            memberCount: data["memberCount"] as? Int ?? 0,
            startDate: startDate,
            status: status,
            hostVideoCall: data["hostVideoCall"] as? Bool ?? false,
            callSchedule: schedule,
            createdAt: createdAt
        )
    }

    nonisolated private static func decodeMember(id: String, data: [String: Any]) -> GroupMember? {
        let uid = data["uid"] as? String ?? id
        let displayName = (data["nickname"] as? String) ?? (data["displayName"] as? String) ?? "Member"
        let roleRaw = data["role"] as? String ?? ""
        let role: HubRole = roleRaw == "host" || roleRaw == HubRole.groupHost.rawValue ? .groupHost : .groupMember
        let joinedAt = (data["joinedAt"] as? Timestamp)?.dateValue() ?? Date()
        return GroupMember(id: uid, displayName: displayName, role: role, joinedAt: joinedAt)
    }
}

#else

public actor FirebaseStudyHubRepository: StudyHubRepository {
    public init() {}

    public func currentUser() async -> HubUser? { nil }
    public func signInDemo(asSuperAdmin: Bool) async throws -> HubUser { throw StudyHubError.firebaseUnavailable }
    public func signOut() async throws {}
    public func deleteAccount() async throws { throw StudyHubError.firebaseUnavailable }
    public func myGroups() async throws -> [StudyGroup] { throw StudyHubError.firebaseUnavailable }
    public func browsePublicGroups(filter: GroupBrowseFilter) async throws -> [StudyGroup] { throw StudyHubError.firebaseUnavailable }
    public func allGroupsForAdmin() async throws -> [StudyGroup] { throw StudyHubError.firebaseUnavailable }
    public func group(id: String) async throws -> StudyGroup { throw StudyHubError.firebaseUnavailable }
    public func privateConfig(groupId: String) async throws -> GroupPrivateConfig { throw StudyHubError.firebaseUnavailable }
    public func members(groupId: String) async throws -> [GroupMember] { throw StudyHubError.firebaseUnavailable }
    public func membership(groupId: String) async throws -> GroupMember? { throw StudyHubError.firebaseUnavailable }
    public func createGroup(_ draft: CreateGroupDraft) async throws -> StudyGroup { throw StudyHubError.firebaseUnavailable }
    public func joinGroup(inviteCode: String) async throws -> StudyGroup { throw StudyHubError.firebaseUnavailable }
    public func joinPublicGroup(id: String) async throws -> StudyGroup { throw StudyHubError.firebaseUnavailable }
    public func updateGroup(id: String, name: String?, startDate: Date?, visibility: GroupVisibility?, hostVideoCall: Bool?, callSchedule: CallSchedule?, videoCallUrl: String?) async throws -> StudyGroup { throw StudyHubError.firebaseUnavailable }
    public func rotateInviteCode(groupId: String) async throws -> String { throw StudyHubError.firebaseUnavailable }
    public func removeMember(groupId: String, uid: String) async throws { throw StudyHubError.firebaseUnavailable }
    public func archiveGroup(groupId: String) async throws { throw StudyHubError.firebaseUnavailable }
    public func saveCommitment(groupId: String, pace: Pace) async throws { throw StudyHubError.firebaseUnavailable }
    public func commitment(groupId: String) async throws -> StudyCommitment? { throw StudyHubError.firebaseUnavailable }
}

#endif
