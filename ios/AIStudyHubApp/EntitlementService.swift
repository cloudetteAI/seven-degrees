import Foundation
import StoreKit
import UIKit
import AIStudyHubCore

@MainActor
final class EntitlementService: ObservableObject {
    @Published private(set) var products: [Product] = []
    @Published private(set) var isPaidMember = false
    @Published private(set) var statusText = "Free"
    @Published var lastError: String?

    private var updatesTask: Task<Void, Never>?
    var previewOverride: Bool?

    init() {
        updatesTask = Task { [weak self] in
            for await update in Transaction.updates {
                await self?.handle(update)
            }
        }
    }

    deinit {
        updatesTask?.cancel()
    }

    func start() async {
        await refresh()
        await loadProducts()
    }

    func loadProducts() async {
        do {
            products = try await Product.products(for: MembershipProducts.all)
                .sorted { $0.price < $1.price }
        } catch {
            lastError = error.localizedDescription
        }
    }

    func refresh() async {
        if let previewOverride {
            isPaidMember = previewOverride
            statusText = previewOverride ? "Membership (preview)" : "Free (preview)"
            return
        }
        var entitled = false
        for await entitlement in Transaction.currentEntitlements {
            if case .verified(let transaction) = entitlement,
               MembershipProducts.all.contains(transaction.productID),
               transaction.revocationDate == nil {
                entitled = true
            }
        }
        isPaidMember = entitled
        statusText = entitled ? "Membership active" : "Free"
    }

    func purchase(_ product: Product) async -> Bool {
        do {
            let result = try await product.purchase()
            switch result {
            case .success(let verification):
                await handle(verification)
                return isPaidMember
            case .userCancelled, .pending:
                return false
            @unknown default:
                return false
            }
        } catch {
            lastError = error.localizedDescription
            return false
        }
    }

    func restore() async {
        do {
            try await AppStore.sync()
            await refresh()
        } catch {
            lastError = error.localizedDescription
        }
    }

    func manageSubscriptions() async {
        #if canImport(UIKit)
        if let scene = UIApplication.shared.connectedScenes.first as? UIWindowScene {
            try? await AppStore.showManageSubscriptions(in: scene)
        }
        #endif
        await refresh()
    }

    private func handle(_ verification: VerificationResult<Transaction>) async {
        guard case .verified(let transaction) = verification else { return }
        await transaction.finish()
        await refresh()
    }
}
