import SwiftUI
import AIStudyHubCore

struct CreateGroupView: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.dismiss) private var dismiss

    @State private var name = ""
    @State private var certId = CertificationCatalog.certifications.first?.id ?? "genai-leader"
    @State private var startDate = Date()
    @State private var visibility: GroupVisibility = .public
    @State private var hostVideoCall = false
    @State private var sundayTime = Date()
    @State private var videoCallUrl = ""

    var body: some View {
        NavigationStack {
            Form {
                Section("Group") {
                    TextField("Group name (3–80 characters)", text: $name)
                    Picker("Certification", selection: $certId) {
                        ForEach(CertificationCatalog.providers) { provider in
                            Section(provider.name) {
                                ForEach(CertificationCatalog.certifications(forProviderId: provider.id)) { cert in
                                    Text(cert.name).tag(cert.id)
                                }
                            }
                        }
                    }
                    DatePicker("Start date", selection: $startDate, displayedComponents: .date)
                    Picker("Visibility", selection: $visibility) {
                        Text("Public").tag(GroupVisibility.public)
                        Text("Private").tag(GroupVisibility.private)
                    }
                    .pickerStyle(.segmented)
                }

                Section("Biweekly Sunday Video Call") {
                    Toggle("Host opt-in", isOn: $hostVideoCall)
                    if hostVideoCall {
                        DatePicker("Sunday time", selection: $sundayTime, displayedComponents: .hourAndMinute)
                        TextField("https:// Zoom, Meet, or Teams URL", text: $videoCallUrl)
                            .textInputAutocapitalization(.never)
                            .keyboardType(.URL)
                            .autocorrectionDisabled()
                        Text("Meeting links stay in private group config and never appear in public browse results.")
                            .font(.footnote)
                            .foregroundStyle(HubTheme.slate)
                    }
                }

                Section {
                    Text("Preset certifications only. Custom certifications are not available in Phase 1. Groups are capped at 20 members.")
                        .font(.footnote)
                        .foregroundStyle(HubTheme.slate)
                }
            }
            .navigationTitle("Create Study Group")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Create") { Task { await create() } }
                }
            }
        }
    }

    private func create() async {
        let formatter = DateFormatter()
        formatter.dateFormat = "HH:mm"
        let draft = CreateGroupDraft(
            name: name,
            certId: certId,
            startDate: startDate,
            visibility: visibility,
            hostVideoCall: hostVideoCall,
            sundayTime: formatter.string(from: sundayTime),
            timezone: TimeZone.current.identifier,
            videoCallUrl: videoCallUrl
        )
        if await model.createGroup(draft) != nil {
            dismiss()
        }
    }
}
