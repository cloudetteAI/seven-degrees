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

    func refreshSession() async {
        user = await repository.currentUser()
        if user != nil {
            await reload()
        }
    }

    func enterPreview(asSuperAdmin: Bool) async {
        usesPreviewMode = true
        repository = MockStudyHubRepository(user: nil, seeded: true)
        await run {
            self.user = try await self.repository.signInDemo(asSuperAdmin: asSuperAdmin)
            await self.reload()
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

    func join(inviteCode: String) async -> StudyGroup? {
        var joined: StudyGroup?
        await run {
            joined = try await self.repository.joinGroup(inviteCode: inviteCode)
            await self.reload()
        }
        return joined
    }

    func joinPublic(_ group: StudyGroup) async {
        await run {
            _ = try await self.repository.joinPublicGroup(id: group.id)
            await self.reload()
        }
    }

    func createGroup(_ draft: CreateGroupDraft) async -> StudyGroup? {
        var created: StudyGroup?
        await run {
            created = try await self.repository.createGroup(draft)
            await self.reload()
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
