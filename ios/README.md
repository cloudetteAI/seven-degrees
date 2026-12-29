# 7 Degrees for iOS

Phase 1 native SwiftUI app for **7 Degrees: AI Study Groups**. It shares Firebase project `ai-study-group-hub-17fe5` with the web hub and talks to the multi-group Firestore schema (`groups/{groupId}`, private config, members, commitments).

This folder is self-contained. Generate the Xcode project with XcodeGen; do not commit `GoogleService-Info.plist`.

## Requirements

- macOS with Xcode 15 or later
- [XcodeGen](https://github.com/yonaskolb/XcodeGen) (`brew install xcodegen`)
- An Apple Developer team for device runs, Sign in with Apple, and TestFlight
- Optional: Swift 6.0 to run `AIStudyHubCore` tests on Linux or macOS

## 1. Generate the Xcode project

```bash
cd ios
xcodegen generate
open AIStudyHub.xcodeproj
```

The app target is iOS 17+. It depends on:

- local package `Packages/AIStudyHubCore`
- `firebase-ios-sdk` (`FirebaseAuth`, `FirebaseFirestore`, `FirebaseCore`)
- `GoogleSignIn-iOS`

## 2. Add Firebase config

1. In the [Firebase console](https://console.firebase.google.com/) open project `ai-study-group-hub-17fe5`.
2. Add an iOS app with bundle ID `com.aistudyhub.app` (or change the bundle ID in `project.yml` to match).
3. Download `GoogleService-Info.plist`.
4. Copy it to `ios/AIStudyHubApp/GoogleService-Info.plist`.
5. Copy `CLIENT_ID` and `REVERSED_CLIENT_ID` from that plist into `ios/Config/Signing.xcconfig`.
6. In Xcode, add the plist to the **AIStudyHub** target if it is not already copied.

`GoogleService-Info.plist` is gitignored. Use `GoogleService-Info.plist.example` only as a field checklist. Never commit live keys.

Until the plist is present, the app launches in **preview mode** with fictional sample groups, including Group #1 — Google Cloud Generative AI Leader.

## 3. Enable Sign in with Apple

App Store Guideline 4.8 requires Sign in with Apple when Google Sign-In is offered.

1. In Xcode, select the **AIStudyHub** target → **Signing & Capabilities**.
2. Confirm **Sign in with Apple** is present (XcodeGen writes the entitlement).
3. In the Apple Developer portal, enable Sign in with Apple for `com.aistudyhub.app`.
4. In Firebase Authentication, enable the **Apple** and **Google** providers.
5. For Google Sign-In, add the iOS URL scheme from `REVERSED_CLIENT_ID` (already wired through `Signing.xcconfig`).

## 4. Run on Simulator or device

1. Select the **AIStudyHub** scheme.
2. Choose an iPhone simulator or a signed device.
3. Run.

Preview mode: tap **Continue in preview**. Toggle **Preview as Super Admin** to open the All Groups tab.

Live mode: Sign in with Apple or Google after the plist and providers are configured.

## 5. Upload to TestFlight

1. Set your Team ID under Signing & Capabilities.
2. Archive: **Product → Archive**.
3. In Organizer, **Distribute App → App Store Connect → Upload**.
4. In App Store Connect, add the build to TestFlight, complete export compliance (the app uses only exempt encryption), and invite testers.

Before review, confirm:

- Privacy Policy link in Settings (`https://ai-study-group-hub-17fe5.web.app/privacy.html`)
- In-app **Delete Account**
- Sign in with Apple + Google
- Group Chat placeholder includes Report / Block readiness for Guideline 1.2

## Core tests

```bash
cd ios/Packages/AIStudyHubCore
swift test
```

Tests cover the preset certification catalog, 2-week through 90-day plans, `.ics` biweekly Sunday export, meeting URL validation, the 20-person cap, invite codes, and Super Admin / Host / Member permissions. Linux and CI run without Firebase or `GoogleService-Info.plist`.

GitHub Actions workflow: `.github/workflows/ios-core-tests.yml` (`swift:6.0`).

## Architecture

- `Packages/AIStudyHubCore` — domain models, catalog, study-plan and calendar generators, validators, permissions, `StudyHubRepository`, `MockStudyHubRepository`, and `FirebaseStudyHubRepository` (`#if canImport(FirebaseFirestore)`).
- `AIStudyHubApp` — SwiftUI screens: auth, my groups, browse, create, group detail, Super Admin list, settings.

Public browse uses summary fields only. Meeting URLs live in `groups/{groupId}/private/config` and are shown only to members, hosts, and Super Admins.

## Membership and In-App Purchase

The first active study group is free. Joining or creating another active group requires a **7 Degrees Membership**. Super Admin is exempt. If membership lapses, existing groups stay available; new joins and creates stay blocked.

Product IDs (config constants, not prices):

- `com.aistudyhub.membership.monthly`
- `com.aistudyhub.membership.annual`

The app reads the live price from StoreKit. `Membership.storekit` contains **placeholder** Simulator prices only.

### App Store Connect

1. Accept the Paid Apps Agreement and complete banking and tax.
2. Create a subscription group named `7 Degrees Membership`.
3. Create auto-renewable products `com.aistudyhub.membership.monthly` and `com.aistudyhub.membership.annual`. Set the real prices in App Store Connect; do not hardcode them in the app.
4. Add a subscription review screenshot of the paywall.
5. Set App Store Server Notifications v2 to the deployed `appStoreNotifications` function URL after Cloudette chooses to deploy functions.
6. Create sandbox testers for purchase, restore, and lapse testing.

### Simulator and sandbox

1. `xcodegen generate`
2. Run the **AIStudyHub** scheme. The scheme uses `Membership.storekit`.
3. Use preview mode toggles for member vs free when Firebase is not configured.
4. On a device, sign in with a sandbox tester and buy, restore, and cancel from Settings.

Server enforcement lives in `firestore.rules` and `functions/`. Clients cannot write `users/{uid}/private/membership`. Do not deploy rules or functions until Cloudette asks.
