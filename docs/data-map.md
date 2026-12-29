# 7 Degrees: AI Study Groups data map

This map lists stored fields from the current web client, iOS client, and `firestore.rules`. Classification stays Low unless a field is contact data.

Firebase Authentication stores the Google sign-in email. That email is **not** copied onto `users/{uid}`.

Account deletion is not implemented on the web app yet. The iOS client can delete the Auth user, but it does not currently wipe every Firestore document. Phase 2 plans a full delete-account path.

## Firebase Authentication

| path | field | personal data | classification | who can read | who can write | purpose | retention | removed on account deletion |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Firebase Auth user | uid | yes | Low | the signed-in user; Firebase Auth | Firebase Auth on Google sign-in | stable account id | until the Auth user is deleted | yes, when the Auth user is deleted |
| Firebase Auth user | email | yes | Moderate | the signed-in user; Firebase Auth; Super Admin via Auth, not via `users/{uid}` | Firebase Auth on Google sign-in | sign-in and verified-email checks | until the Auth user is deleted | yes, when the Auth user is deleted |
| Firebase Auth user | emailVerified | no | Low | the signed-in user; rules via `request.auth.token` | Firebase Auth | gate group and commitment writes | until the Auth user is deleted | yes, when the Auth user is deleted |
| Firebase Auth custom claims | moderator | no | Low | the signed-in user token; rules | Admin SDK only | optional Super Admin grant | until the claim is cleared | yes, when the Auth user is deleted |

## Cloud Firestore

| path | field | personal data | classification | who can read | who can write | purpose | retention | removed on account deletion |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| users/{uid} | nickname | yes | Low | owner; Super Admin for the beta tester list | owner | 1-7 character display name | until the user doc is deleted | no, until Phase 2 delete-account |
| users/{uid} | avatar | yes | Low | owner only | owner | preset avatar id or compact cyborg data URL | until the user doc is deleted | no, until Phase 2 delete-account |
| users/{uid} | accentColor | no | Low | owner only | owner | UI accent | until the user doc is deleted | no, until Phase 2 delete-account |
| users/{uid} | progress | yes | Low | owner only | owner | per-course study progress map | until the user doc is deleted | no, until Phase 2 delete-account |
| users/{uid} | progress.{courseId}.days | yes | Low | owner only | owner | completed study days | until the user doc is deleted | no, until Phase 2 delete-account |
| users/{uid} | progress.{courseId}.courses | yes | Low | owner only | owner | completed courses | until the user doc is deleted | no, until Phase 2 delete-account |
| users/{uid} | progress.{courseId}.parts | yes | Low | owner only | owner | completed course parts | until the user doc is deleted | no, until Phase 2 delete-account |
| users/{uid} | progress.{courseId}.tasks | yes | Low | owner only | owner | completed tasks | until the user doc is deleted | no, until Phase 2 delete-account |
| users/{uid} | progress.{courseId}.mastered | yes | Low | owner only | owner | mastered flashcards | until the user doc is deleted | no, until Phase 2 delete-account |
| users/{uid} | progress.{courseId}.quiz | yes | Low | owner only | owner | quiz answers and score | until the user doc is deleted | no, until Phase 2 delete-account |
| users/{uid} | progress.{courseId}.pretest | yes | Low | owner only | owner | pre-test answers and score | until the user doc is deleted | no, until Phase 2 delete-account |
| users/{uid} | pace | no | Low | owner only | owner | 2-week or 4-week Course 1 pace | until the user doc is deleted | no, until Phase 2 delete-account |
| users/{uid} | updatedAt | no | Low | owner only | owner | last profile write | until the user doc is deleted | no, until Phase 2 delete-account |
| users/{uid} | betaTester | yes | Low | owner; Super Admin | owner | current beta contact opt-in | until the user doc is deleted | no, until Phase 2 delete-account |
| users/{uid} | betaTesterSince | yes | Low | owner; Super Admin | owner | time the current opt-in was saved | until the user doc is deleted | no, until Phase 2 delete-account |
| users/{uid} | betaTesterOptOutAt | yes | Low | owner only | owner | time the current opt-out was saved | until the user doc is deleted | no, until Phase 2 delete-account |
| users/{uid} | weeklyPlanEmail | no | Low | owner only | owner | weekly plan email opt-in, default off; sending is not live yet | until the user doc is deleted | no, until Phase 2 delete-account |
| users/{uid} | weeklyPlanEmailUpdatedAt | no | Low | owner only | owner | time the weekly plan email choice was saved | until the user doc is deleted | no, until Phase 2 delete-account |
| users/{uid}/memberships/{groupId} | groupId | yes | Low | owner only | owner | group membership pointer | until the membership is deleted | no, until Phase 2 delete-account |
| users/{uid}/memberships/{groupId} | courseId | no | Low | owner only | owner | preset certification for the group | until the membership is deleted | no, until Phase 2 delete-account |
| users/{uid}/memberships/{groupId} | pace | no | Low | owner only | owner | one of the group's allowed paces, up to 90 days | until the membership is deleted | no, until Phase 2 delete-account |
| users/{uid}/memberships/{groupId} | role | yes | Low | owner only | owner | host or member | until the membership is deleted | no, until Phase 2 delete-account |
| users/{uid}/memberships/{groupId} | status | no | Low | owner only | owner | always `active` while enrolled | until the membership is deleted | no, until Phase 2 delete-account |
| users/{uid}/memberships/{groupId} | enrolledAt | yes | Low | owner only | owner | enrollment time | until the membership is deleted | no, until Phase 2 delete-account |
| users/{uid}/memberships/{groupId} | schemaVersion | no | Low | owner only | owner | membership document version, currently 2 | until the membership is deleted | no, until Phase 2 delete-account |
| users/{uid}/memberships/{groupId} | finishStage | no | Low | owner only | owner | finish-line step: `test`, `cert`, or `next` | until the membership is deleted | no, until Phase 2 delete-account |
| users/{uid}/memberships/{groupId} | joinedAt | yes | Low | owner only | owner | legacy join time on older memberships | until lazy migration rewrites the membership | no, until Phase 2 delete-account |
| users/{uid}/memberships/{groupId} | chatPostEmail | no | Low | owner only | host owner of that group | host chat-post email opt-in, default on when missing; sending is not live yet | until the membership is deleted | no, until Phase 2 delete-account |
| users/{uid}/certs/{certId} | certId | no | Low | any signed-in user | owner | preset certification id | until the owner deletes the badge | no, until Phase 2 delete-account |
| users/{uid}/certs/{certId} | title | no | Low | any signed-in user | owner | certificate title shown on the gold badge | until the owner deletes the badge | no, until Phase 2 delete-account |
| users/{uid}/certs/{certId} | verifyUrl | no | Low | any signed-in user | owner | public https verify link on an allowlisted badge host | until the owner deletes the badge | no, until Phase 2 delete-account |
| users/{uid}/certs/{certId} | earnedOn | no | Low | any signed-in user | owner | date the certificate was earned | until the owner deletes the badge | no, until Phase 2 delete-account |
| users/{uid}/certs/{certId} | addedAt | no | Low | any signed-in user | owner | time the badge was saved | until the owner deletes the badge | no, until Phase 2 delete-account |
| users/{uid}/certs/{certId} | schemaVersion | no | Low | any signed-in user | owner | badge document version, currently 1 | until the owner deletes the badge | no, until Phase 2 delete-account |
| users/{uid}/private/hosting | activeCount | yes | Low | owner only | owner; Super Admin may write a lower count when archiving | hosted group count | until the hosting doc is deleted | no, until Phase 2 delete-account |
| users/{uid}/private/hosting | groupIds | yes | Low | owner only | owner; Super Admin may rewrite when archiving | hosted group ids | until the hosting doc is deleted | no, until Phase 2 delete-account |
| moderators/{uid} | role | no | Low | that signed-in uid only | no client writes | Super Admin grant, value `superAdmin` | until an admin deletes the grant | no |
| moderators/{uid} | moderator | no | Low | that signed-in uid only | no client writes | legacy Super Admin grant flag | until an admin deletes the grant | no |
| groups/{groupId} | name | no | Low | public groups: anyone; private groups: members, host, Super Admin | host or Super Admin | group title | until the group is deleted | no |
| groups/{groupId} | description | no | Low | same as group read | host or Super Admin | optional short group description | until the group is deleted | no |
| groups/{groupId} | certId | no | Low | same as group read | create only | preset certification | until the group is deleted | no |
| groups/{groupId} | provider | no | Low | same as group read | create only | certification provider | until the group is deleted | no |
| groups/{groupId} | hostUid | yes | Low | same as group read | create only | host account id | until the group is deleted | no |
| groups/{groupId} | hostDisplayName | yes | Low | same as group read | host or Super Admin | short host display name | until the group is deleted | no |
| groups/{groupId} | visibility | no | Low | same as group read | host or Super Admin | public or private | until the group is deleted | no |
| groups/{groupId} | inviteCode | yes | Low | same as group read, including public group documents | host or Super Admin | join code | until rotated or the group is deleted | no |
| groups/{groupId} | maxMembers | no | Low | same as group read | host or Super Admin, never below memberCount and never above 20 | chosen group size from 2 to 20 | until the group is deleted | no |
| groups/{groupId} | memberCount | no | Low | same as group read | join, leave, host remove | current roster size | until the group is deleted | no |
| groups/{groupId} | startDate | no | Low | same as group read | host or Super Admin | plan start date | until the group is deleted | no |
| groups/{groupId} | status | no | Low | same as group read | host, Super Admin, join/leave | open, full, or archived | until the group is deleted | no |
| groups/{groupId} | hostVideoCall | no | Low | same as group read | host or Super Admin | whether a Sunday call is hosted | until the group is deleted | no |
| groups/{groupId} | callSchedule | no | Low | same as group read | host or Super Admin | Sunday call weekday, interval, time, timezone | until the group is deleted | no |
| groups/{groupId} | createdAt | no | Low | same as group read | create only | group creation time | until the group is deleted | no |
| groups/{groupId}/members/{uid} | uid | yes | Low | members, host, Super Admin | that member on join | roster account id | until the member leaves or is removed | no, until Phase 2 delete-account |
| groups/{groupId}/members/{uid} | nickname | yes | Low | members, host, Super Admin | that member on join | roster display name | until the member leaves or is removed | no, until Phase 2 delete-account |
| groups/{groupId}/members/{uid} | avatar | yes | Low | members, host, Super Admin | that member on join | roster avatar | until the member leaves or is removed | no, until Phase 2 delete-account |
| groups/{groupId}/members/{uid} | accentColor | no | Low | members, host, Super Admin | that member on join | roster accent | until the member leaves or is removed | no, until Phase 2 delete-account |
| groups/{groupId}/members/{uid} | role | yes | Low | members, host, Super Admin | that member on join | host or member | until the member leaves or is removed | no, until Phase 2 delete-account |
| groups/{groupId}/members/{uid} | joinCode | yes | Low | members, host, Super Admin | that member on join | invite code used to join | until the member leaves or is removed | no, until Phase 2 delete-account |
| groups/{groupId}/members/{uid} | joinedAt | yes | Low | members, host, Super Admin | that member on join | join time | until the member leaves or is removed | no, until Phase 2 delete-account |
| groups/{groupId}/private/config | videoCallUrl | yes | Moderate | members, host, Super Admin | host or Super Admin | private meeting link | until the group is deleted | no |
| groups/{groupId}/private/config | inviteCode | yes | Low | members, host, Super Admin | host or Super Admin | private copy of the invite code | until the group is deleted | no |
| groups/{groupId}/commitments/{uid} | uid | yes | Low | that member, host, Super Admin | that member | group pace commitment owner | until the member deletes it | no, until Phase 2 delete-account |
| groups/{groupId}/commitments/{uid} | pace | no | Low | that member, host, Super Admin | that member | group study pace | until the member deletes it | no, until Phase 2 delete-account |
| groups/{groupId}/commitments/{uid} | certId | no | Low | that member, host, Super Admin | that member | certification for the pace | until the member deletes it | no, until Phase 2 delete-account |
| groups/{groupId}/commitments/{uid} | createdAt | no | Low | that member, host, Super Admin | that member | first save time | until the member deletes it | no, until Phase 2 delete-account |
| groups/{groupId}/commitments/{uid} | updatedAt | no | Low | that member, host, Super Admin | that member | last save time | until the member deletes it | no, until Phase 2 delete-account |
| inviteCodes/{code} | groupId | no | Low | any signed-in user who knows the code | host or Super Admin | resolve an invite code to a group | until the code is rotated or deleted | no |
| inviteCodes/{code} | createdAt | no | Low | any signed-in user who knows the code | host or Super Admin | code creation time | until the code is rotated or deleted | no |
| commitments/{commitmentId} | email | yes | Moderate | owner or Super Admin | no new writes | leftover Course 1 study-plan contact | until the owner or a Super Admin deletes it | no, until Phase 2 delete-account |
| commitments/{commitmentId} | pace | no | Low | owner or Super Admin | no new writes | leftover saved Course 1 pace | until the owner or a Super Admin deletes it | no, until Phase 2 delete-account |
| commitments/{commitmentId} | courseId | no | Low | owner or Super Admin | no new writes | leftover course id | until the owner or a Super Admin deletes it | no, until Phase 2 delete-account |
| commitments/{commitmentId} | active | no | Low | owner or Super Admin | no new writes | leftover active flag | until the owner or a Super Admin deletes it | no, until Phase 2 delete-account |
| commitments/{commitmentId} | welcomeEmailSent | no | Low | owner or Super Admin | no new writes | leftover moderator mail flag | until the owner or a Super Admin deletes it | no, until Phase 2 delete-account |
| commitments/{commitmentId} | createdAt | no | Low | owner or Super Admin | no new writes | leftover create time | until the owner or a Super Admin deletes it | no, until Phase 2 delete-account |
| commitments/{commitmentId} | updatedAt | no | Low | owner or Super Admin | no new writes | leftover update time | until the owner or a Super Admin deletes it | no, until Phase 2 delete-account |
| commitments/{commitmentId} | uid | yes | Low | owner or Super Admin | no new writes | leftover owner account id | until the owner or a Super Admin deletes it | no, until Phase 2 delete-account |
| commitments/{commitmentId} | nickname | yes | Low | owner or Super Admin | no new writes | leftover short display name | until the owner or a Super Admin deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/checkins/{uid} | uid | yes | Low | any signed-in user | owner | check-in author | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/checkins/{uid} | nickname | yes | Low | any signed-in user | owner | display name on the check-in | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/checkins/{uid} | avatar | yes | Low | any signed-in user | owner | avatar on the check-in | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/checkins/{uid} | accentColor | no | Low | any signed-in user | owner | accent on the check-in | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/checkins/{uid} | note | yes | Low | any signed-in user | owner | short check-in note | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/checkins/{uid} | createdAt | no | Low | any signed-in user | owner | check-in time | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId} | uid | yes | Low | any signed-in user | owner | comment author | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId} | nickname | yes | Low | any signed-in user | owner | display name on the comment | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId} | avatar | yes | Low | any signed-in user | owner | avatar on the comment | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId} | accentColor | no | Low | any signed-in user | owner | accent on the comment | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId} | text | yes | Low | any signed-in user | owner | comment body | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId} | courseTag | no | Low | any signed-in user | owner | optional course tag | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId} | createdAt | no | Low | any signed-in user | owner | comment time | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId} | updatedAt | no | Low | any signed-in user | owner | legacy edit time | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId} | editedAt | no | Low | any signed-in user | owner | author edit time, used so moderation can rescan edited comments | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId}/likes/{uid} | uid | yes | Low | any signed-in user | that uid | like owner | until the liker or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId}/likes/{uid} | createdAt | no | Low | any signed-in user | that uid | like time | until the liker or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId}/replies/{replyId} | uid | yes | Low | any signed-in user | owner | reply author | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId}/replies/{replyId} | nickname | yes | Low | any signed-in user | owner | display name on the reply | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId}/replies/{replyId} | avatar | yes | Low | any signed-in user | owner | avatar on the reply | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId}/replies/{replyId} | accentColor | no | Low | any signed-in user | owner | accent on the reply | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId}/replies/{replyId} | text | yes | Low | any signed-in user | owner | reply body | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId}/replies/{replyId} | createdAt | no | Low | any signed-in user | owner | reply time | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId}/replies/{replyId} | updatedAt | no | Low | any signed-in user | owner | legacy edit time | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/weeks/{weekId}/comments/{commentId}/replies/{replyId} | editedAt | no | Low | any signed-in user | owner | author edit time, used so moderation can rescan edited replies | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId} | uid | yes | Low | any signed-in user | owner | question author | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId} | nickname | yes | Low | any signed-in user | owner | display name on the question | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId} | avatar | yes | Low | any signed-in user | owner | avatar on the question | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId} | accentColor | no | Low | any signed-in user | owner | accent on the question | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId} | title | yes | Low | any signed-in user | owner | optional question title | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId} | topic | no | Low | any signed-in user | owner | optional topic tag | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId} | week | no | Low | any signed-in user | owner | optional week tag | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId} | courseTag | no | Low | any signed-in user | owner | optional course tag | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId} | text | yes | Low | any signed-in user | owner | question body | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId} | groupId | yes | Low | any signed-in user | owner | study group for Chat Room queries since time T | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId} | createdAt | no | Low | any signed-in user | owner | question time, required server timestamp | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId} | updatedAt | no | Low | any signed-in user | owner | legacy edit time | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId} | editedAt | no | Low | any signed-in user | owner | author edit time, used so moderation can rescan edited posts | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId}/replies/{replyId} | uid | yes | Low | any signed-in user | owner | reply author | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId}/replies/{replyId} | nickname | yes | Low | any signed-in user | owner | display name on the reply | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId}/replies/{replyId} | avatar | yes | Low | any signed-in user | owner | avatar on the reply | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId}/replies/{replyId} | accentColor | no | Low | any signed-in user | owner | accent on the reply | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId}/replies/{replyId} | topic | no | Low | any signed-in user | owner | optional topic tag | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId}/replies/{replyId} | week | no | Low | any signed-in user | owner | optional week tag | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId}/replies/{replyId} | text | yes | Low | any signed-in user | owner | reply body | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId}/replies/{replyId} | groupId | yes | Low | any signed-in user | owner | study group for Chat Room reply queries since time T | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId}/replies/{replyId} | createdAt | no | Low | any signed-in user | owner | reply time, required server timestamp | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId}/replies/{replyId} | updatedAt | no | Low | any signed-in user | owner | legacy edit time | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/helpBoard/{questionId}/replies/{replyId} | editedAt | no | Low | any signed-in user | owner | author edit time, used so moderation can rescan edited replies | until the author or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/board/{uid} | uid | yes | Low | any signed-in user | owner | board row owner | until the owner or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/board/{uid} | nickname | yes | Low | any signed-in user | owner | board display name | until the owner or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/board/{uid} | avatar | yes | Low | any signed-in user | owner | board avatar | until the owner or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/board/{uid} | accentColor | no | Low | any signed-in user | owner | board accent | until the owner or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/board/{uid} | pace | no | Low | any signed-in user | owner | board pace | until the owner or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/board/{uid} | completedIds | yes | Low | any signed-in user | owner | completed item ids | until the owner or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/board/{uid} | completedCount | yes | Low | any signed-in user | owner | completed item count | until the owner or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/board/{uid} | totalCount | no | Low | any signed-in user | owner | total item count | until the owner or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/board/{uid} | currentStage | yes | Low | any signed-in user | owner | current study stage | until the owner or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/board/{uid} | currentCourse | no | Low | any signed-in user | owner | current course id | until the owner or a moderator deletes it | no, until Phase 2 delete-account |
| courses/{courseId}/board/{uid} | updatedAt | no | Low | any signed-in user | owner | last board write | until the owner or a moderator deletes it | no, until Phase 2 delete-account |

## Browser localStorage

These keys stay on the device. Sign-out clears profile, pace, commitment, and course progress keys. `studyGroup.activeGroup.v1` is not cleared by the current sign-out helper.

| path | field | personal data | classification | who can read | who can write | purpose | retention | removed on account deletion |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| localStorage studyGroup.localProfile.v1 | nickname | yes | Low | this browser | this browser | signed-out or cached display name | until sign-out or the user clears site data | n/a, device only; cleared on sign-out |
| localStorage studyGroup.localProfile.v1 | avatarId | yes | Low | this browser | this browser | cached avatar | until sign-out or the user clears site data | n/a, device only; cleared on sign-out |
| localStorage studyGroup.localProfile.v1 | accentColor | no | Low | this browser | this browser | cached accent | until sign-out or the user clears site data | n/a, device only; cleared on sign-out |
| localStorage studyGroup.pace.v1 | pace | no | Low | this browser | this browser | selected Course 1 pace | until sign-out or the user clears site data | n/a, device only; cleared on sign-out |
| localStorage studyGroup.commit.v1 | status | no | Low | this browser | this browser | study-plan prompt state | until sign-out or the user clears site data | n/a, device only; cleared on sign-out |
| localStorage studyGroup.commit.v1 | email | yes | Moderate | this browser | this browser | leftover local email from the old commit form; new commits do not store it | until sign-out or the user clears site data | n/a, device only; cleared on sign-out |
| localStorage studyGroup.commit.v1 | pace | no | Low | this browser | this browser | pace saved with the local plan | until sign-out or the user clears site data | n/a, device only; cleared on sign-out |
| localStorage studyGroup.commit.v1 | quote | no | Low | this browser | this browser | coach quote shown after save | until sign-out or the user clears site data | n/a, device only; cleared on sign-out |
| localStorage studyGroup.genaiLeader.v1 | days, courses, parts, tasks, mastered, quiz, pretest | yes | Low | this browser | this browser | Course 1 local progress | until sign-out or the user clears site data | n/a, device only; cleared on sign-out |
| localStorage studyGroup.localProgress.{courseId} | days, courses, parts, tasks, mastered, quiz, pretest | yes | Low | this browser | this browser | per-course local progress | until sign-out or the user clears site data | n/a, device only; cleared on sign-out |
| localStorage studyGroup.activeGroup.v1 | groupId | yes | Low | this browser | this browser | last selected study group | until the user clears site data | n/a, device only |
| localStorage studyGroup.sidebarCollapse.v1 | left, right | no | Low | this browser | this browser | Hub sidebar collapsed or expanded UI preference | until the user clears site data | n/a, device only |

## Cleanup notes

- New enrollments no longer write the root `commitments` collection. Leftover docs stay readable and deletable by the owner.
- Course progress and the course progress board stay course-scoped. Leaving a group does not delete those course records.
- Existing groups keep `maxMembers` 20 and continue to work. Missing `maxMembers` is treated as 20 in the client.
- Older memberships with `joinedAt` stay readable. The client rewrites them to the new membership fields the next time the owner loads My groups.
- Host chat notification emails, when sending is wired up outside the app, include only the group name, the number of new Chat Room posts, and a link back to the chat. Message text and poster names stay out of that email.
- A Chat Room `groupId` is accepted only for a group the poster belongs to or hosts.
- When a host removes a member, the host deletes that member's `groups/{gid}/members/{uid}` doc and that member's `users/{uid}/memberships/{gid}` doc in one batch. The host cannot delete memberships for a different group.

## Planned Phase 2 changes

These paths are **not** in the current rules or clients.

| path | field | personal data | classification | who can read | who can write | purpose | retention | removed on account deletion |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| users/{uid}/private/contact | email | yes | Moderate | owner and Super Admin only | owner, copied from the verified sign-in email | contact copy for beta and account mail | current value only | yes, planned |
| users/{uid}/private/consent | betaTester | yes | Low | owner | owner | current beta setting only | current value only | yes, planned |
| users/{uid}/private/consent | updatedAt | no | Low | owner | owner | time of the current beta setting | current value only | yes, planned |
| users/{uid} | schemaVersion | no | Low | owner | owner or lazy migration | document version for lazy migration | until the user doc is deleted | yes, planned |

Phase 2 constraints:

- `users/{uid}/private/contact` stores an email copy readable only by the owner and Super Admin, written by the owner from the verified sign-in email.
- `users/{uid}/private/consent` stores the **current** beta setting only. There is **no** consent history log.
- `schemaVersion` plus lazy migration updates old documents when they are next read or written.
- delete-account removes Auth, profile, memberships, private docs, posts the product can delete, and local copies.
