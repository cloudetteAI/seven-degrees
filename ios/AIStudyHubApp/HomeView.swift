import SwiftUI
import AIStudyHubCore

struct HomeView: View {
    @EnvironmentObject private var model: AppModel
    @State private var showJoin = false
    @State private var showCreate = false

    var body: some View {
        List {
            Section {
                Text("Active groups you host or joined.")
                    .foregroundStyle(HubTheme.slate)
            }
            if model.myGroups.isEmpty {
                Text("You have not joined a study group yet.")
                    .foregroundStyle(HubTheme.slate)
            }
            ForEach(model.myGroups) { group in
                NavigationLink(value: group.id) {
                    GroupRow(group: group)
                }
            }
        }
        .navigationTitle("My Study Groups")
        .navigationDestination(for: String.self) { id in
            GroupDetailView(groupId: id)
        }
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Menu {
                    Button("Join by invite code") { showJoin = true }
                    Button("Create study group") { showCreate = true }
                } label: {
                    Image(systemName: "plus")
                }
            }
        }
        .sheet(isPresented: $showJoin) { JoinInviteSheet() }
        .sheet(isPresented: $showCreate) { CreateGroupView() }
        .refreshable { await model.reload() }
        .task { await model.reload() }
    }
}

struct GroupRow: View {
    let group: StudyGroup

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(group.name).font(.headline)
            Text("\(group.provider) · \(CertificationCatalog.certification(id: group.certId)?.name ?? group.certId)")
                .font(.subheadline)
                .foregroundStyle(HubTheme.slate)
            HStack {
                Text(group.occupancyLabel)
                Text(group.visibility.rawValue.capitalized)
                Text(group.status.rawValue.capitalized)
            }
            .font(.caption)
            .foregroundStyle(HubTheme.goldDeep)
        }
        .padding(.vertical, 4)
    }
}

struct JoinInviteSheet: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.dismiss) private var dismiss
    @State private var code = ""

    var body: some View {
        NavigationStack {
            Form {
                TextField("Invite code", text: $code)
                    .textInputAutocapitalization(.characters)
                    .autocorrectionDisabled()
                Button("Join group") {
                    Task {
                        if await model.join(inviteCode: code) != nil {
                            dismiss()
                        }
                    }
                }
                .disabled(!InviteCode.isValid(code))
            }
            .navigationTitle("Join by Invite")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") { dismiss() }
                }
            }
        }
    }
}
