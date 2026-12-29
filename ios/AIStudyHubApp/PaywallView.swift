import StoreKit
import SwiftUI
import AIStudyHubCore

struct PaywallView: View {
    @EnvironmentObject private var model: AppModel
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("7 Degrees Membership")
                        .font(.largeTitle.bold())
                        .foregroundStyle(.white)
                    Text("Your first study group is free. Membership unlocks additional groups.")
                        .foregroundStyle(HubTheme.cream)

                    HubCard {
                        VStack(alignment: .leading, spacing: 8) {
                            benefit("Join or host more than one active study group")
                            benefit("Keep the 20-person group cap")
                            benefit("Host up to 2 active groups")
                            benefit("Cancel anytime in Apple ID subscriptions")
                        }
                    }

                    if model.usesPreviewMode {
                        HubCard {
                            VStack(alignment: .leading, spacing: 12) {
                                Text("Preview membership")
                                    .font(.headline)
                                Text("StoreKit products are unavailable in preview mode. Toggle membership to try the gate.")
                                    .font(.subheadline)
                                    .foregroundStyle(HubTheme.slate)
                                Toggle("Preview as member", isOn: $model.previewPaidMembership)
                                    .onChange(of: model.previewPaidMembership) { _, value in
                                        Task { await model.setPreviewMembership(value) }
                                    }
                            }
                        }
                    } else if model.entitlements.products.isEmpty {
                        Text("Prices load from the App Store. Placeholder prices in Membership.storekit are for Simulator testing only.")
                            .font(.footnote)
                            .foregroundStyle(HubTheme.cream)
                    } else {
                        ForEach(model.entitlements.products, id: \.id) { product in
                            Button {
                                Task {
                                    if await model.entitlements.purchase(product) {
                                        await model.refreshMembership()
                                        dismiss()
                                    }
                                }
                            } label: {
                                HStack {
                                    VStack(alignment: .leading) {
                                        Text(product.displayName).font(.headline)
                                        Text(product.description).font(.caption)
                                    }
                                    Spacer()
                                    Text(product.displayPrice).font(.headline)
                                }
                                .padding()
                                .background(HubTheme.gold)
                                .foregroundStyle(HubTheme.charcoal)
                                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                            }
                        }
                    }

                    Button("Restore Purchases") {
                        Task {
                            await model.entitlements.restore()
                            await model.refreshMembership()
                            if model.isPaidMember { dismiss() }
                        }
                    }
                    .foregroundStyle(HubTheme.gold)

                    HStack {
                        Link("Terms", destination: URL(string: "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/")!)
                        Link("Privacy", destination: HubBrand.privacyPolicyURL)
                    }
                    .font(.footnote)
                    .foregroundStyle(HubTheme.cream)
                }
                .padding(24)
            }
            .background(HubTheme.charcoal.ignoresSafeArea())
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") { dismiss() }
                        .foregroundStyle(HubTheme.gold)
                }
            }
        }
    }

    private func benefit(_ text: String) -> some View {
        Label(text, systemImage: "checkmark.circle.fill")
            .foregroundStyle(HubTheme.charcoal)
    }
}
