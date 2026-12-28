# Deploy 7 Degrees: AI Study Groups

Target: Firebase Hosting for project `ai-study-group-hub-17fe5` at `https://ai-study-group-hub-17fe5.web.app`.

This site uses Firebase Hosting, Firebase Authentication (Google Sign-In), and Cloud Firestore on the Spark free tier. Visits to the old GitHub Pages URLs (`https://cloudetteai.github.io/ai-study-queens/` and `/privacy.html`) redirect to Firebase Hosting.

## Prerequisites

- Firebase CLI, authenticated to the project that owns `ai-study-group-hub-17fe5`
- Google Sign-In enabled in Firebase Authentication
- Authorized domains including:
  - `localhost`
  - `127.0.0.1` if you preview with that host
  - `ai-study-group-hub-17fe5.web.app`
  - `ai-study-group-hub-17fe5.firebaseapp.com`
  - the GitHub Pages hostname if that preview is still used

Do **not** commit service-account keys or other private credentials. The Firebase Web SDK config in `public/config.json` is the public client config.

## Deploy

Pushes to `main` can auto-deploy **Firebase Hosting only** through [`.github/workflows/firebase-hosting-deploy.yml`](.github/workflows/firebase-hosting-deploy.yml). That workflow never deploys Firestore rules. Add the repository secret `FIREBASE_SERVICE_ACCOUNT_AI_STUDY_GROUP_HUB_17FE5` (the Firebase service-account JSON) before the first live deploy. If the secret is missing, the workflow skips the deploy step instead of failing.

Firestore rules stay a manual step so security rules never change silently:

```bash
npx -y firebase-tools@15.40.0 deploy --only firestore --project ai-study-group-hub-17fe5
```

Manual Hosting deploy:

```bash
npx -y firebase-tools@latest deploy --only hosting --project ai-study-group-hub-17fe5
```

Full Hosting + Firestore deploy:

```bash
npx -y firebase-tools@latest deploy --only hosting,firestore --project ai-study-group-hub-17fe5
```

`firebase.json` serves only the `public/` folder. Repository internals such as `.git/`, `.github/`, `ios/`, `infra/`, `docs/`, `scripts/`, `tests/`, rules, and package files stay unpublished. Hosting also sends `X-Frame-Options: DENY` and a CSP `frame-ancestors 'none'` rule. After a live Hosting deploy, GitHub Actions checks that `/.git/HEAD` and `/.git/config` return 404 on both `web.app` and `firebaseapp.com`.

## Moderator access

Moderator tools no longer depend on a hard-coded email. Grant access with either of these one-time steps, then have that account sign out and sign in again:

1. **Firestore document (Console):** create `moderators/{uid}` for the moderator's Firebase Auth uid. The document can be empty or `{ "moderator": true }`. Clients cannot list or write this collection. Each signed-in user may read only their own grant document.
2. **Custom claim (Admin SDK):** set `moderator: true` on that user, for example:

```bash
# Requires a local Admin SDK credential. Do not commit service-account keys.
node -e "const admin=require('firebase-admin'); admin.initializeApp(); admin.auth().setCustomUserClaims(process.argv[1], { moderator: true }).then(()=>console.log('moderator claim set'));" MODERATOR_UID
```

Firestore rules treat a verified signed-in user as a moderator when `request.auth.token.moderator == true` **or** `moderators/{uid}` exists.

## Local preview

```bash
npm run serve
```

The UI keeps Course 1 browsable without an account. Sign in with Google uses the Firebase Web SDK (`signInWithPopup`, with `signInWithRedirect` if the popup is blocked).

## Privacy

Firebase Authentication stores the Google account email used for sign-in. Cloud Firestore stores the Firebase `uid`, a 1–7 character display name, study avatar, accent color, selected pace, course progress, weekly check-ins, comments with optional course tags, comment likes and replies, help-board posts, and a group progress summary. Study groups live under `groups/{groupId}`, with member-only meeting links in `groups/{groupId}/private/config`. Legal name, phone, and Google profile photos are not written to the study database. If a signed-in member saves a study plan, their verified email and pace are stored privately in `commitments` and are readable only by the moderator. Members may upload a photo that is transformed in the browser into a compact Cyborg Avatar; only that compact image is stored. Photo uploads are limited to 5 MB in the browser.

After this multi-group release, deploy Hosting and Firestore together:

```bash
npx -y firebase-tools@latest deploy --only hosting,firestore --project ai-study-group-hub-17fe5
```

A Super Admin should sign in once after deploy so Group #1 can be created if it is missing. Existing Generative AI Leader hub pages stay available as Group #1.
