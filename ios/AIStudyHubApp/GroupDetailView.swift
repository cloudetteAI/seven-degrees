import SwiftUI
import UIKit
import AIStudyHubCore

struct GroupDetailView: View {
    @EnvironmentObject private var model: AppModel
    let groupId: String

    @State private var group: StudyGroup?
    @State private var membership: GroupMember?
    @State private var members: [GroupMember] = []
    @State private var privateConfig: GroupPrivateConfig?
    @State private var selectedPace: Pace = .twoWeek
    @State private var plan: StudyPlan?
    @State private var tab: DetailTab = .plan
    @State private var showHostControls = false
    @State private var shareURL: URL?
    @State private var feedback: String?

    var body: some View {
        Group {
            if let group {
                content(group)
            } else {
                ProgressView("Loading group…")
            }
        }
        .navigationTitle(group?.name ?? "Study Group")
        .navigationBarTitleDisplayMode(.inline)
        .task { await load() }
        .sheet(isPresented: $showHostControls) {
            if let group {
                HostControlsSheet(group: group) {
                    Task { await load() }
                }
            }
        }
        .sheet(item: Binding(
            get: { shareURL.map(IdentifiableURL.init) },
            set: { shareURL = $0?.url }
        )) { item in
            ShareSheet(items: [item.url])
        }
    }

    @ViewBuilder
    private func content(_ group: StudyGroup) -> some View {
        let cert = CertificationCatalog.certification(id: group.certId)
        let role = RolePermissions.role(user: model.user, group: group, membership: membership)

        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Picker("Section", selection: $tab) {
                    ForEach(DetailTab.allCases) { item in
                        Text(item.title).tag(item)
                    }
                }
                .pickerStyle(.segmented)

                switch tab {
                case .plan:
                    planSection(group: group, cert: cert, role: role)
                case .chat:
                    ChatPlaceholderView(role: role)
                case .bingo:
                    BingoPlaceholderView()
                }
            }
            .padding()
        }
        .background(HubTheme.cream.ignoresSafeArea())
        .toolbar {
            if RolePermissions.canEditGroup(role: role) {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Host") { showHostControls = true }
                }
            }
        }
    }

    @ViewBuilder
    private func planSection(group: StudyGroup, cert: Certification?, role: HubRole?) -> some View {
        HubCard {
            VStack(alignment: .leading, spacing: 8) {
                Text(cert?.name ?? group.certId).font(.title3.bold())
                Text("\(group.provider) · \(group.occupancyLabel) · \(group.status.rawValue)")
                    .foregroundStyle(HubTheme.slate)
                Text("Starts \(group.startDate.formatted(date: .abbreviated, time: .omitted))")
                    .font(.subheadline)
                if membership == nil && group.visibility == .public && group.isJoinable {
                    Button("Join this group") {
                        Task {
                            await model.joinPublic(group)
                            await load()
                        }
                    }
                    .buttonStyle(GoldButtonStyle())
                }
            }
        }

        if let paces = cert?.paces {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack {
                    ForEach(paces) { pace in
                        Button(pace.chipLabel) {
                            selectedPace = pace
                            rebuildPlan(for: group)
                            Task { try? await model.repository.saveCommitment(groupId: group.id, pace: pace) }
                        }
                        .padding(.horizontal, 12)
                        .padding(.vertical, 8)
                        .background(selectedPace == pace ? HubTheme.gold : HubTheme.card)
                        .foregroundStyle(HubTheme.charcoal)
                        .clipShape(Capsule())
                    }
                }
            }
        }

        if let plan {
            HubCard {
                VStack(alignment: .leading, spacing: 8) {
                    Text(plan.pace.title).font(.headline)
                    Text("Includes the Study Group Practice Pre-Test in week 1.")
                        .font(.subheadline)
                        .foregroundStyle(HubTheme.slate)
                    ForEach(plan.weeks) { week in
                        VStack(alignment: .leading, spacing: 4) {
                            Text("\(week.label): \(week.title)").font(.subheadline.bold())
                            Text(week.summary).font(.footnote).foregroundStyle(HubTheme.slate)
                        }
                        .padding(.vertical, 4)
                    }
                    HStack {
                        Button("Copy Plan") {
                            UIPasteboard.general.string = StudyPlanGenerator.planText(plan, groupName: group.name)
                            feedback = "Study plan copied."
                        }
                        Button("Export .ics") { exportICS(group: group, plan: plan) }
                    }
                    Button("Add to Apple Calendar") {
                        Task { await addToCalendar(group: group, plan: plan) }
                    }
                    if let feedback {
                        Text(feedback).font(.footnote).foregroundStyle(HubTheme.goldDeep)
                    }
                }
            }
        }

        if RolePermissions.canViewPrivateConfig(role: role),
           group.hostVideoCall,
           let url = privateConfig?.videoCallUrl {
            HubCard {
                VStack(alignment: .leading, spacing: 8) {
                    Text("Member video call").font(.headline)
                    Text("Biweekly Sunday call. This link is hidden from public browse results.")
                        .font(.footnote)
                        .foregroundStyle(HubTheme.slate)
                    Link(url, destination: URL(string: url)!)
                }
            }
        }

        if RolePermissions.canViewMemberRoster(role: role) {
            HubCard {
                VStack(alignment: .leading, spacing: 8) {
                    Text("Members").font(.headline)
                    ForEach(members) { member in
                        Text("\(member.displayName) · \(member.role.rawValue)")
                    }
                }
            }
        }
    }

    private func load() async {
        do {
            let loaded = try await model.repository.group(id: groupId)
            group = loaded
            membership = try await model.repository.membership(groupId: groupId)
            if let cert = CertificationCatalog.certification(id: loaded.certId) {
                if let commitment = try await model.repository.commitment(groupId: groupId),
                   cert.paces.contains(commitment.pace) {
                    selectedPace = commitment.pace
                } else {
                    selectedPace = cert.paces.first ?? .twoWeek
                }
            }
            rebuildPlan(for: loaded)
            let role = RolePermissions.role(user: model.user, group: loaded, membership: membership)
            if RolePermissions.canViewMemberRoster(role: role) {
                members = try await model.repository.members(groupId: groupId)
                privateConfig = try await model.repository.privateConfig(groupId: groupId)
            } else {
                members = []
                privateConfig = nil
            }
        } catch {
            model.errorMessage = error.localizedDescription
        }
    }

    private func rebuildPlan(for group: StudyGroup) {
        plan = try? StudyPlanGenerator.generate(
            certId: group.certId,
            pace: selectedPace,
            startDate: group.startDate
        )
    }

    private func exportICS(group: StudyGroup, plan: StudyPlan) {
        let ics = ICSCalendarGenerator.generate(
            plan: plan,
            group: group,
            videoCallUrl: privateConfig?.videoCallUrl
        )
        do {
            shareURL = try CalendarExport.writeTemporaryICS(ics, fileName: "ai-study-hub-\(group.id).ics")
        } catch {
            model.errorMessage = error.localizedDescription
        }
    }

    private func addToCalendar(group: StudyGroup, plan: StudyPlan) async {
        do {
            try await CalendarExport.addToAppleCalendar(
                plan: plan,
                group: group,
                videoCallUrl: privateConfig?.videoCallUrl
            )
            feedback = "Plan added to Apple Calendar."
        } catch {
            model.errorMessage = error.localizedDescription
        }
    }
}

private enum DetailTab: String, CaseIterable, Identifiable {
    case plan, chat, bingo
    var id: String { rawValue }
    var title: String {
        switch self {
        case .plan: return "Plan"
        case .chat: return "Chat"
        case .bingo: return "Bingo"
        }
    }
}

struct ChatPlaceholderView: View {
    let role: HubRole?

    var body: some View {
        HubCard {
            VStack(alignment: .leading, spacing: 10) {
                Text("Group Chat").font(.headline)
                Text("Phase 2 will add member chat. Host and Super Admin moderation, plus Report and Block, are reserved here for App Store Guideline 1.2.")
                    .foregroundStyle(HubTheme.slate)
                if RolePermissions.canModerateChat(role: role) {
                    Text("Moderation tools will appear here for hosts and Super Admins.")
                        .font(.footnote)
                }
                HStack {
                    Button("Report") {}
                        .disabled(true)
                    Button("Block") {}
                        .disabled(true)
                }
            }
        }
    }
}

struct BingoPlaceholderView: View {
    var body: some View {
        HubCard {
            VStack(alignment: .leading, spacing: 10) {
                Text("5x5 Study Bingo Board").font(.headline)
                Text("Phase 3 will add the shared study bingo board.")
                    .foregroundStyle(HubTheme.slate)
                LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 5), spacing: 6) {
                    ForEach(0..<25, id: \.self) { index in
                        Text(index == 12 ? "Free" : " ")
                            .frame(maxWidth: .infinity, minHeight: 44)
                            .background(HubTheme.cream)
                            .overlay(RoundedRectangle(cornerRadius: 6).stroke(HubTheme.line))
                    }
                }
            }
        }
    }
}

struct HostControlsSheet: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.dismiss) private var dismiss
    @State var group: StudyGroup
    var onChange: () -> Void

    @State private var name: String = ""
    @State private var members: [GroupMember] = []
    @State private var videoCallUrl = ""

    var body: some View {
        NavigationStack {
            Form {
                Section("Edit details") {
                    TextField("Group name", text: $name)
                    Button("Save name") {
                        Task {
                            _ = try? await model.repository.updateGroup(
                                id: group.id,
                                name: name,
                                startDate: nil,
                                visibility: nil,
                                hostVideoCall: nil,
                                callSchedule: nil,
                                videoCallUrl: videoCallUrl.isEmpty ? nil : videoCallUrl
                            )
                            onChange()
                        }
                    }
                    if group.hostVideoCall {
                        TextField("Meeting URL", text: $videoCallUrl)
                    }
                }
                Section("Invite code") {
                    Text(group.inviteCode).font(.title3.monospaced())
                    Button("Rotate invite code") {
                        Task {
                            if let code = try? await model.repository.rotateInviteCode(groupId: group.id) {
                                group.inviteCode = code
                                onChange()
                            }
                        }
                    }
                }
                Section("Members") {
                    ForEach(members) { member in
                        HStack {
                            Text(member.displayName)
                            Spacer()
                            if member.id != group.hostUid {
                                Button("Remove", role: .destructive) {
                                    Task {
                                        try? await model.repository.removeMember(groupId: group.id, uid: member.id)
                                        members = (try? await model.repository.members(groupId: group.id)) ?? members
                                        onChange()
                                    }
                                }
                            }
                        }
                    }
                }
                Section {
                    Button("Archive group", role: .destructive) {
                        Task {
                            try? await model.repository.archiveGroup(groupId: group.id)
                            onChange()
                            dismiss()
                        }
                    }
                }
            }
            .navigationTitle("Host Controls")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") { dismiss() }
                }
            }
            .task {
                name = group.name
                members = (try? await model.repository.members(groupId: group.id)) ?? []
                videoCallUrl = (try? await model.repository.privateConfig(groupId: group.id))?.videoCallUrl ?? ""
            }
        }
    }
}

private struct IdentifiableURL: Identifiable {
    var url: URL
    var id: String { url.absoluteString }
}

struct ShareSheet: UIViewControllerRepresentable {
    var items: [Any]
    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: items, applicationActivities: nil)
    }
    func updateUIViewController(_ uiViewController: UIActivityViewController, context: Context) {}
}
