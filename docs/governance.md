# 7 Degrees: AI Study Groups governance

Security comes first, then efficiency, then keeping stored data at a low classification.

## Super Admin grants

`isSuperAdmin()` is true only when `moderators/{uid}` exists and `role == 'superAdmin'`. A legacy grant with `moderator: true` is still accepted so the current owner keeps access. Clients can read only their own grant document and can never list or write `moderators/`.

There is one Super Admin today: the owner, already created in the Firebase console. Adding a second Super Admin is a manual console step:

1. Open Firestore in the Firebase console for `ai-study-group-hub-17fe5`.
2. Create `moderators/{uid}` for the new account.
3. Set `role` to `superAdmin`.
4. Do not put this write path in the web client.

The Admin console at `admin.html` appears in the signed-in profile menu only when the client sees that grant. Rules still deny admin reads and deletes for everyone else.

## Pull request review

Every change lands through a pull request against `main`. The owner is the sole reviewer. A PR should use the checklist in `.github/pull_request_template.md` and stay unmerged until CI is green.

Review looks at:

1. Whether Hosting still publishes only `public/`
2. Whether Firestore rules still deny email and other identity fields on study documents
3. Whether `docs/data-map.md` still matches the code and rules
4. Whether tests cover the changed allow/deny paths

## CI gates

`.github/workflows/ci.yml` runs on pull requests and pushes to `main`:

- `unit-tests`: `npm ci`, `npm test`, `npm run check`
- `rules-tests`: Firestore emulator allow/deny tests (`npm run test:rules`)
- `secret-scan`: gitleaks on the repository
- `gmail-scan`: fails if a personal Gmail address appears in tracked files
- `dependency-audit`: `npm audit --audit-level=high`
- `data-map-warning`: warns when `firestore.rules` changes without `docs/data-map.md`

PR workflows do not receive deploy secrets. Actions are pinned to commit SHAs. Workflow permissions are `contents: read`.

## Deploy: rules vs Hosting

Hosting and Firestore rules deploy separately.

- Pushes to `main` can auto-deploy **Hosting only** through `.github/workflows/firebase-hosting-deploy.yml`. That workflow never deploys rules. After a live Hosting deploy it checks that `/.git/HEAD` and `/.git/config` return 404.
- Firestore rules stay a manual step:

```bash
npx -y firebase-tools@15.40.0 deploy --only firestore --project ai-study-group-hub-17fe5
```

Do not combine a silent rules change with a Hosting deploy. Roll Hosting back from the Firebase console release history. Roll rules back by redeploying the previous `firestore.rules`.

## Daily security and privacy review

Each day, check:

- Live `/.git/HEAD` and `/.git/config` still 404 on `web.app` and `firebaseapp.com`
- No unexpected public files outside the study UI
- Rules tests still pass
- No new personal data fields landed without a data-map row
- Dependabot or audit findings at high or above

## Weekly security-first improvement loop

Once a week, pick one security or privacy improvement, keep the change small, add or extend a test, and update the data map if stored fields changed. Prefer closing a rule gap or reducing stored data over adding features.

## Monthly governance review

On the 1st of each month, review:

- Open PRs and whether CI gates still match this document
- Data classification of every stored field
- Whether Phase 2 items are still accurate: private contact copy, current beta consent only, `schemaVersion`, lazy migration, and delete-account
- Branch protection on `main`
- Whether Hosting and rules deploys are still separate
