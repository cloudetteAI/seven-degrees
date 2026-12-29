# 7 Degrees: AI Study Groups governance

Security comes first, then efficiency, then keeping stored data at a low classification.

## Weekly plan emails

The Hub stores only `weeklyPlanEmail` (bool, default off) and `weeklyPlanEmailUpdatedAt` on the owner's `users/{uid}` doc. The Google sign-in email stays in Firebase Authentication and is not copied onto the user doc. The web client does not send mail, and this Spark project has no mail backend yet. The switch helper text says emails start soon.

## Host chat post emails

Group hosts can turn on `chatPostEmail` on their own `users/{uid}/memberships/{groupId}` doc. The switch is on by default when the field is missing. Only that host can read or write the field. The web client does not send mail, and this Spark project has no Cloud Functions. An outside scheduled job may send the host a notification email with the group name, the number of new Chat Room posts, and a link back to the chat. The message text and poster names are not included. Hosts can turn the switch off. Chat Room posts and replies store a server `createdAt`, and new posts also store `groupId`, so that job can query messages since time T for one group. Rules allow that `groupId` only when the poster has a member doc at `groups/{groupId}/members/{uid}`, or the poster is that group's host. Chat Room paths are course-scoped, so there is no group id in the path to match.

## Host member removal

When a host removes a member, the client deletes `groups/{gid}/members/{uid}` and `users/{uid}/memberships/{gid}` in one batched write, and updates the group count in that same batch. Rules already let the host delete that member's membership for that group only. A host cannot use that host path to delete someone else's membership in a different group. Deleting both docs stops self-repair from putting a removed person back into the group.

## Edited messages

Authors can edit only their own Chat Room posts, Chat Room replies, week comments, and comment replies. Rules allow an update only when the author matches `request.auth.uid`, and only the `text` field plus `editedAt` equal to `request.time`. `uid`, `createdAt`, and the other fields stay locked. Super Admins do not get a silent edit path. The app keeps no edit history. `editedAt` is stored so a time-based moderation check can catch edits as well as new posts. The same length limits used on create apply to edits.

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
