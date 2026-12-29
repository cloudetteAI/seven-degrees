import SwiftUI
import AIStudyHubCore

struct SettingsView: View {
    @EnvironmentObject private var model: AppModel
    @State private var confirmDelete = false

    var body: some View {
        Form {
            Section("Account") {
                LabeledContent("Signed in as", value: model.user?.displayName ?? "—")
                if model.user?.isDemo == true {
                    Text("Preview mode uses fictional sample data.")
                        .font(.footnote)
                        .foregroundStyle(HubTheme.slate)
                }
                Link("Privacy Policy", destination: HubBrand.privacyPolicyURL)
            }

            Section("Membership") {
                LabeledContent("Status", value: model.entitlements.statusText)
                LabeledContent("Active groups", value: "\(model.activeGroupCount)")
                if model.usesPreviewMode {
                    Toggle("Preview as member", isOn: $model.previewPaidMembership)
                        .onChange(of: model.previewPaidMembership) { _, value in
                            Task { await model.setPreviewMembership(value) }
                        }
                }
                Button("View membership options") {
                    model.showPaywall = true
                }
                Button("Manage Subscription") {
                    Task { await model.entitlements.manageSubscriptions() }
                }
                Button("Restore Purchases") {
                    Task {
                        await model.entitlements.restore()
                        await model.refreshMembership()
                    }
                }
            }

            Section {
                Button("Sign Out") {
                    Task { await model.signOut() }
                }
                Button("Delete Account", role: .destructive) {
                    confirmDelete = true
                }
            } footer: {
                Text("Delete Account removes this sign-in and group memberships. App Store review requires an in-app deletion flow.")
            }
        }
        .navigationTitle("Settings")
        .confirmationDialog(
            "Delete your 7 Degrees account?",
            isPresented: $confirmDelete,
            titleVisibility: .visible
        ) {
            Button("Delete Account", role: .destructive) {
                Task { await model.deleteAccount() }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("This cannot be undone.")
        }
    }
}
