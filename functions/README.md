# Membership Cloud Functions

These functions verify Apple signed transactions and write `users/{uid}/private/membership`. Clients cannot write that document.

Do not deploy from this PR unless Cloudette asks. No secrets belong in the repo.

## Required environment / secret names

- `APPLE_BUNDLE_ID` — iOS bundle id, default target `com.aistudyhub.app`
- `APPLE_ISSUER_ID` — App Store Connect issuer id
- `APPLE_KEY_ID` — App Store Connect API key id
- `APPLE_PRIVATE_KEY` — App Store Connect API private key
- `APPLE_APP_APPLE_ID` — numeric Apple ID for the app, used by Server API lookups

## Endpoints

- `syncMembership` callable: the iOS app sends `signedTransaction` after purchase or restore.
- `appStoreNotifications` HTTPS: App Store Server Notifications v2 URL.

The iOS purchase flow should set `appAccountToken` to the Firebase uid so notifications can find the user.
