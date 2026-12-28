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
            "Delete your AI Study Hub account?",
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
