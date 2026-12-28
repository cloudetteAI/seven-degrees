import SwiftUI
import AIStudyHubCore

struct BrowseView: View {
    @EnvironmentObject private var model: AppModel

    var body: some View {
        List {
            Section {
                TextField("Search groups", text: $model.browseFilter.query)
                    .onSubmit { Task { await model.applyBrowseFilter() } }
                Picker("Provider", selection: Binding(
                    get: { model.browseFilter.provider ?? "" },
                    set: { model.browseFilter.provider = $0.isEmpty ? nil : $0 }
                )) {
                    Text("All providers").tag("")
                    ForEach(CertificationCatalog.providers) { provider in
                        Text(provider.name).tag(provider.name)
                    }
                }
                Picker("Certification", selection: Binding(
                    get: { model.browseFilter.certId ?? "" },
                    set: { model.browseFilter.certId = $0.isEmpty ? nil : $0 }
                )) {
                    Text("All certifications").tag("")
                    ForEach(CertificationCatalog.certifications) { cert in
                        Text(cert.name).tag(cert.id)
                    }
                }
                Toggle("Open spots only", isOn: $model.browseFilter.openSpotsOnly)
                Button("Apply filters") {
                    Task { await model.applyBrowseFilter() }
                }
            }

            Section("Open public groups") {
                ForEach(model.browseGroups) { group in
                    NavigationLink(value: group.id) {
                        VStack(alignment: .leading, spacing: 6) {
                            Text(group.name).font(.headline)
                            Text("\(group.provider) · \(CertificationCatalog.certification(id: group.certId)?.name ?? group.certId)")
                                .font(.subheadline)
                                .foregroundStyle(HubTheme.slate)
                            Text("\(group.occupancyLabel) members · Host \(group.hostDisplayName)")
                                .font(.caption)
                        }
                    }
                }
            }
        }
        .navigationTitle("Browse Open Groups")
        .navigationDestination(for: String.self) { id in
            GroupDetailView(groupId: id)
        }
        .task { await model.applyBrowseFilter() }
        .onChange(of: model.browseFilter.openSpotsOnly) { _, _ in
            Task { await model.applyBrowseFilter() }
        }
    }
}
