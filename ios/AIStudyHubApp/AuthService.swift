import AuthenticationServices
import CryptoKit
import Foundation
import UIKit

#if canImport(FirebaseAuth)
import FirebaseAuth
#endif
#if canImport(GoogleSignIn)
import GoogleSignIn
#endif

enum AuthService {
    static func signInWithApple(credential: ASAuthorizationAppleIDCredential, nonce: String) async throws {
        #if canImport(FirebaseAuth)
        guard let tokenData = credential.identityToken,
              let idToken = String(data: tokenData, encoding: .utf8)
        else {
            throw StudyHubAuthError.missingToken
        }
        let oauth = OAuthProvider.appleCredential(
            withIDToken: idToken,
            rawNonce: nonce,
            fullName: credential.fullName
        )
        _ = try await Auth.auth().signIn(with: oauth)
        #else
        throw StudyHubAuthError.firebaseUnavailable
        #endif
    }

    @MainActor
    static func signInWithGoogle() async throws {
        #if canImport(GoogleSignIn) && canImport(FirebaseAuth)
        guard let presenter = rootViewController() else {
            throw StudyHubAuthError.missingPresenter
        }
        let result = try await GIDSignIn.sharedInstance.signIn(withPresenting: presenter)
        guard let idToken = result.user.idToken?.tokenString else {
            throw StudyHubAuthError.missingToken
        }
        let credential = GoogleAuthProvider.credential(
            withIDToken: idToken,
            accessToken: result.user.accessToken.tokenString
        )
        _ = try await Auth.auth().signIn(with: credential)
        #else
        throw StudyHubAuthError.firebaseUnavailable
        #endif
    }

    static func randomNonce(length: Int = 32) -> String {
        let charset = Array("0123456789ABCDEFGHIJKLMNOPQRSTUVXYZabcdefghijklmnopqrstuvwxyz-._")
        var result = ""
        var remaining = length
        while remaining > 0 {
            var random: UInt8 = 0
            _ = SecRandomCopyBytes(kSecRandomDefault, 1, &random)
            if random < charset.count {
                result.append(charset[Int(random)])
                remaining -= 1
            }
        }
        return result
    }

    static func sha256(_ input: String) -> String {
        let hashed = SHA256.hash(data: Data(input.utf8))
        return hashed.map { String(format: "%02x", $0) }.joined()
    }

    @MainActor
    private static func rootViewController() -> UIViewController? {
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap(\.windows)
            .first { $0.isKeyWindow }?
            .rootViewController
    }
}

enum StudyHubAuthError: LocalizedError {
    case missingToken
    case missingPresenter
    case firebaseUnavailable

    var errorDescription: String? {
        switch self {
        case .missingToken: return "Sign-in did not return a token."
        case .missingPresenter: return "Could not present the Google sign-in screen."
        case .firebaseUnavailable: return "Add GoogleService-Info.plist to enable live sign-in."
        }
    }
}
