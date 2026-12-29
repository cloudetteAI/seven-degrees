import Combine
import Foundation
import AIStudyHubCore

@MainActor
final class AppModel: ObservableObject {
    @Published var user: HubUser?
    @Published var myGroups: [StudyGroup] = []
    @Published var browseGroups: [StudyGroup] = []
    @Published var adminGroups: [StudyGroup] = []
    @Published var errorMessage: String?
    @Published var isBusy = false
    @Published var usesPreviewMode: Bool
    @Published var browseFilter = GroupBrowseFilter()
    @Published var showPaywall = false
    @Published var previewPaidMembership = false

    let entitlements = EntitlementService()
    private(set) var repository: any StudyHubRepository

    init() {
        FirebaseBootstrap.configureIfPossible()
        if FirebaseBootstrap.isConfigured {
            usesPreviewMode = false
            repository = FirebaseStudyHubRepository()
        } else {
            usesPreviewMode = true
            repository = MockStudyHubRepository(user: nil, seeded: true)
        }
    }

    var isSignedIn: Bool { user != nil }
    var isSuperAdmin: Bool { user?.isSuperAdmin == true }
    var isPaidMember: Bool { entitlements.isPaidMember || previewPaidMembership }

    var activeGroupCount: Int {
        myGroups.filter { MembershipPolicy.countsTowardActiveLimit($0) }.count
    }

    func refreshSession() async {
        user = await repository.currentUser()
        await entitlements.start()
        if user != nil {
            await reload()
        }
    }

    func enterPreview(asSuperAdmin: Bool) async {
        usesPreviewMode = true
        repository = MockStudyHubRepository(user: nil, seeded: true)
        entitlements.previewOverride = previewPaidMembership
        await run {
            self.user = try await self.repository.signInDemo(asSuperAdmin: asSuperAdmin)
            await self.setPreviewMembership(self.previewPaidMembership)
            await self.reload()
        }
    }

    func setPreviewMembership(_ active: Bool) async {
        previewPaidMembership = active
        entitlements.previewOverride = usesPreviewMode ? active : nil
        if let mock = repository as? MockStudyHubRepository {
            await mock.setPaidMembership(active)
        }
        await entitlements.refresh()
    }

    func refreshMembership() async {
        await entitlements.refresh()
        if let mock = repository as? MockStudyHubRepository {
            await mock.setPaidMembership(isPaidMember)
        }
    }

    func signOut() async {
        await run {
            try await self.repository.signOut()
            self.user = nil
            self.myGroups = []
            self.browseGroups = []
            self.adminGroups = []
        }
    }

    func deleteAccount() async {
        await run {
            try await self.repository.deleteAccount()
            self.user = nil
            self.myGroups = []
        }
    }

    func reload() async {
        await run {
            self.myGroups = try await self.repository.myGroups()
            self.browseGroups = try await self.repository.browsePublicGroups(filter: self.browseFilter)
            if self.user?.isSuperAdmin == true {
                self.adminGroups = try await self.repository.allGroupsForAdmin()
            } else {
                self.adminGroups = []
            }
        }
    }

    func applyBrowseFilter() async {
        await run {
            self.browseGroups = try await self.repository.browsePublicGroups(filter: self.browseFilter)
        }
    }

    func canJoinOrCreateAnotherGroup() -> Bool {
        MembershipPolicy.canJoinOrCreate(
            activeGroupCount: activeGroupCount,
            isMember: isPaidMember,
            isSuperAdmin: isSuperAdmin
        )
    }

    func join(inviteCode: String) async -> StudyGroup? {
        guard canJoinOrCreateAnotherGroup() else {
            showPaywall = true
            return nil
        }
        var joined: StudyGroup?
        await run {
            joined = try await self.repository.joinGroup(inviteCode: inviteCode)
            await self.reload()
        }
        if errorMessage == StudyHubError.membershipRequired.localizedDescription {
            showPaywall = true
        }
        return joined
    }

    func joinPublic(_ group: StudyGroup) async {
        guard canJoinOrCreateAnotherGroup() else {
            showPaywall = true
            return
        }
        await run {
            _ = try await self.repository.joinPublicGroup(id: group.id)
            await self.reload()
        }
        if errorMessage == StudyHubError.membershipRequired.localizedDescription {
            showPaywall = true
        }
    }

    func createGroup(_ draft: CreateGroupDraft) async -> StudyGroup? {
        guard canJoinOrCreateAnotherGroup() else {
            showPaywall = true
            return nil
        }
        var created: StudyGroup?
        await run {
            created = try await self.repository.createGroup(draft)
            await self.reload()
        }
        if errorMessage == StudyHubError.membershipRequired.localizedDescription {
            showPaywall = true
        }
        return created
    }

    func run(_ work: @escaping () async throws -> Void) async {
        isBusy = true
        errorMessage = nil
        do {
            try await work()
        } catch {
            errorMessage = error.localizedDescription
        }
        isBusy = false
    }
}
