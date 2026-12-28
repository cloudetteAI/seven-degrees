import SwiftUI
import AIStudyHubCore

struct AdminGroupsView: View {
    @EnvironmentObject private var model: AppModel

    var body: some View {
        List(model.adminGroups) { group in
            NavigationLink(value: group.id) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(group.name).font(.headline)
                    Text("\(group.visibility.rawValue) · \(group.status.rawValue) · \(group.occupancyLabel)")
                        .font(.caption)
                        .foregroundStyle(HubTheme.slate)
                }
            }
            .swipeActions {
                if group.status != .archived {
                    Button("Archive", role: .destructive) {
                        Task {
                            try? await model.repository.archiveGroup(groupId: group.id)
                            await model.reload()
                        }
                    }
                }
            }
        }
        .navigationTitle("All Groups")
        .navigationDestination(for: String.self) { id in
            GroupDetailView(groupId: id)
        }
        .task { await model.reload() }
    }
}
