import AuthenticationServices
import SwiftUI
import AIStudyHubCore

struct AuthView: View {
    @EnvironmentObject private var model: AppModel
    @State private var nonce = AuthService.randomNonce()
    @State private var previewAsAdmin = false
    @State private var previewAsMember = false

    var body: some View {
        ZStack {
            HubTheme.charcoal.ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    hexMark
                    Text(HubBrand.appName)
                        .font(.largeTitle.bold())
                        .foregroundStyle(.white)
                    Text(HubBrand.tagline)
                        .foregroundStyle(HubTheme.cream)

                    VStack(spacing: 12) {
                        SignInWithAppleButton(.signIn) { request in
                            nonce = AuthService.randomNonce()
                            request.requestedScopes = [.fullName, .email]
                            request.nonce = AuthService.sha256(nonce)
                        } onCompletion: { result in
                            Task { await handleApple(result) }
                        }
                        .signInWithAppleButtonStyle(.white)
                        .frame(height: 48)
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))

                        Button {
                            Task { await handleGoogle() }
                        } label: {
                            Label("Sign in with Google", systemImage: "g.circle.fill")
                                .font(.headline)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 12)
                                .background(.white)
                                .foregroundStyle(HubTheme.charcoal)
                                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                        }
                    }

                    if model.usesPreviewMode {
                        HubCard {
                            VStack(alignment: .leading, spacing: 12) {
                                Text("Preview mode")
                                    .font(.headline)
                                Text("GoogleService-Info.plist is not in the app bundle, so live Firebase sign-in is off. Use fictional sample groups, including Group #1 — Google Cloud Generative AI Leader.")
                                    .font(.subheadline)
                                    .foregroundStyle(HubTheme.slate)
                                Toggle("Preview as Super Admin", isOn: $previewAsAdmin)
                                Toggle("Preview as member", isOn: $previewAsMember)
                                Button("Continue in preview") {
                                    Task {
                                        model.previewPaidMembership = previewAsMember
                                        await model.enterPreview(asSuperAdmin: previewAsAdmin)
                                    }
                                }
                                .buttonStyle(GoldButtonStyle())
                            }
                        }
                    }

                    Text("Sign in with Apple is required alongside Google Sign-In for App Store Guideline 4.8.")
                        .font(.footnote)
                        .foregroundStyle(HubTheme.cream.opacity(0.8))
                }
                .padding(24)
            }
        }
    }

    private var hexMark: some View {
        ZStack {
            Hexagon()
                .fill(HubTheme.gold)
                .frame(width: 72, height: 72)
            Hexagon()
                .fill(HubTheme.cream)
                .frame(width: 46, height: 46)
            Circle()
                .fill(HubTheme.goldDeep)
                .frame(width: 12, height: 12)
        }
        .accessibilityHidden(true)
    }

    private func handleApple(_ result: Result<ASAuthorization, Error>) async {
        switch result {
        case .failure(let error):
            model.errorMessage = error.localizedDescription
        case .success(let authorization):
            guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential else { return }
            if model.usesPreviewMode {
                await model.enterPreview(asSuperAdmin: previewAsAdmin)
                return
            }
            do {
                try await AuthService.signInWithApple(credential: credential, nonce: nonce)
                await model.refreshSession()
            } catch {
                model.errorMessage = error.localizedDescription
            }
        }
    }

    private func handleGoogle() async {
        if model.usesPreviewMode {
            await model.enterPreview(asSuperAdmin: previewAsAdmin)
            return
        }
        do {
            try await AuthService.signInWithGoogle()
            await model.refreshSession()
        } catch {
            model.errorMessage = error.localizedDescription
        }
    }
}

struct Hexagon: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        let points = (0..<6).map { index -> CGPoint in
            let angle = Double(index) * .pi / 3 - .pi / 2
            return CGPoint(
                x: rect.midX + CGFloat(cos(angle)) * rect.width / 2,
                y: rect.midY + CGFloat(sin(angle)) * rect.height / 2
            )
        }
        path.move(to: points[0])
        points.dropFirst().forEach { path.addLine(to: $0) }
        path.closeSubpath()
        return path
    }
}
