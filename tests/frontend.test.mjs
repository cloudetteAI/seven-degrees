import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { describe, it } from "node:test";
import { spawnSync } from "node:child_process";
import { readRepo as read, repoPath } from "./repo-path.mjs";

describe("7 Degrees Firebase frontend", () => {
  it("keeps required branding and omits private names", () => {
    const html = read("index.html") + read("privacy.html") + read("README.md");
    const index = read("index.html");
    const privacy = read("privacy.html");
    const platform = read("js/platform.js");
    assert.match(index, /<title>7 Degrees: AI Study Groups \(Beta\)<\/title>/);
    assert.match(privacy, /<title>Privacy · 7 Degrees \(Beta\)<\/title>/);
    assert.match(index, /property="og:title" content="7 Degrees: AI Study Groups \(Beta\)"/);
    assert.match(privacy, /property="og:title" content="Privacy · 7 Degrees \(Beta\)"/);
    assert.match(index, /property="og:description" content="Study AI, cloud &amp; tech certs together\."/);
    assert.match(html, /7 Degrees: AI Study Groups/);
    assert.match(html, /Study AI, cloud &amp; tech certs together\./);
    assert.match(html, /7 Degrees: AI Study Groups/);
    assert.match(platform, /"7 Degrees: AI Study Groups \(Beta\)"/);
    assert.doesNotMatch(index + privacy, /AI Study Hub|The Hive|the AI Study Group|Join me in the AI Study Group/);
    assert.match(platform, /Join me on 7 Degrees: Generative AI Leader study group/);
    assert.match(platform, /Study AI, cloud & tech certs together/);
    assert.match(platform, /Six degrees separate us\. The seventh is the one where we learn together\./);
    assert.match(html, /Currently studying for: Google Cloud Generative AI Leader/);
    assert.match(html, /id="next-milestone"/);
    assert.match(html, /id="cert-sheet"/);
    assert.match(read("js/milestone-ui.js"), /Next milestone/);
    assert.match(read("js/next-milestone.js"), /eyebrow: "Next milestone"/);
    assert.match(read("js/next-milestone.js"), /Sign in to see your next milestone/);
    assert.match(read("js/next-milestone.js"), /Your next milestone: join a group/);
    assert.match(html, /Study Group Practice Pre-Test/);
    assert.match(html, /Study Zoom/);
    assert.doesNotMatch(html + platform + read("js/pace.js") + read("js/course-genai-leader.js") + read("app.js"), /Women &amp; Wine|Women & Wine|Study Queens|AI Study Queens|Study Zoom Zoom/);
    assert.doesNotMatch(index, /AI Study Group<\/title>|<h1 id="landing-title">AI Study Group<\/h1>|<strong>AI Study Group<\/strong>/);
    const blocked = ["Alex Rivera", "moderator@example.test", "to make honey " + "from air"];
    blocked.forEach((term) => {
      assert.equal(html.toLowerCase().includes(term.toLowerCase()), false);
    });
    const publicEmails = html.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) || [];
    publicEmails.forEach((email) => {
      assert.match(email, /@(?:example\.com|example\.test)$/i, email);
    });
  });

  it("points config and hosting at the provisioned Firebase project", () => {
    const config = JSON.parse(read("config.json"));
    const firebaserc = JSON.parse(read(".firebaserc"));
    const hosting = JSON.parse(read("firebase.json"));
    assert.equal(config.projectId, "ai-study-group-hub-17fe5");
    assert.equal(config.authDomain, "ai-study-group-hub-17fe5.firebaseapp.com");
    assert.equal(firebaserc.projects.default, "ai-study-group-hub-17fe5");
    assert.equal(hosting.hosting.public, "public");
    assert.ok(hosting.hosting.ignore.includes("infra/**"));
    assert.ok(hosting.hosting.ignore.includes("scripts/**"));
    assert.ok(hosting.hosting.ignore.includes(".git/**"));
    assert.ok(hosting.hosting.ignore.includes("**/.git/**"));
  });

  it("hardens Firestore rules for profiles, weekly posts, help board, and progress board", () => {
    const rules = read("firestore.rules");
    assert.match(rules, /allow get: if \(request\.auth != null && request\.auth\.uid == userId\) \|\| isSuperAdmin\(\);/);
    assert.match(rules, /value\.size\(\) >= 1 && value\.size\(\) <= 7/);
    assert.match(rules, /validNickname\(request\.resource\.data\.nickname\)/);
    assert.match(rules, /match \/courses\/\{courseId\}\/helpBoard\/\{questionId\}/);
    assert.match(rules, /match \/replies\/\{replyId\}/);
    assert.match(rules, /match \/courses\/\{courseId\}\/board\/\{userId\}/);
    assert.match(rules, /allow read: if request\.auth != null;/);
    assert.match(rules, /request\.resource\.data\.nickname\.size\(\) <= 7/);
    assert.match(rules, /!\('email' in request\.resource\.data\)/);
    assert.match(rules, /allow read, write: if false;/);
    assert.match(rules, /function isModerator\(\)/);
    assert.match(rules, /function verifiedEmail\(\)/);
    assert.match(rules, /request\.auth\.token\.email_verified == true/);
    assert.match(rules, /get\(moderatorPath\(\)\)\.data\.role == 'superAdmin'/);
    assert.match(rules, /exists\(moderatorPath\(\)\)/);
    assert.match(rules, /match \/moderators\/\{uid\}/);
    assert.match(rules, /allow get: if signedIn\(\) && request\.auth\.uid == uid;/);
    assert.match(rules, /allow list, write: if false;/);
    assert.doesNotMatch(rules, /request\.auth\.token\.email == '/);
    assert.doesNotMatch(rules, /@[a-z0-9.-]+\.[a-z]{2,}/i);
    assert.doesNotMatch(rules, /match \/users\/\{userId\}\/\{document=\*\*\}/);
    assert.match(rules, /match \/likes\/\{likeId\}/);
    assert.match(rules, /likeId == request\.auth\.uid/);
    assert.match(rules, /validCourseTag/);
    assert.match(rules, /canDeleteOwnOrModerate\(\)/);
    assert.match(rules, /function validPhotoAvatar/);
    assert.match(rules, /value\.size\(\) <= 70000/);
    assert.match(rules, /data:image\/webp;base64/);
    assert.match(rules, /data:image\/jpeg;base64/);
    assert.match(rules, /data:image\/png;base64/);
    assert.match(rules, /validPresetAvatar\(value\) \|\| validPhotoAvatar\(value\)/);
    assert.match(rules, /function validPace\(value\)/);
    assert.match(rules, /value in \['2-week', '4-week'\]/);
    assert.match(rules, /validOptionalPace\(\)/);
    assert.match(rules, /hasOnly\(\['nickname', 'avatar', 'accentColor', 'progress', 'pace', 'updatedAt', 'betaTester', 'betaTesterSince', 'betaTesterOptOutAt', 'weeklyPlanEmail', 'weeklyPlanEmailUpdatedAt'\]\)/);
  });

  it("keeps the moderator email out of public HTML, CSS, and JS", () => {
    const publicFiles = [
      "index.html",
      "privacy.html",
      "styles.css",
      "app.js",
      "js/platform.js",
      "js/firebase-init.js",
      "js/redirect.js",
      "js/pace.js",
      "js/pretest.js",
      "js/catalog.js",
      "js/cert-catalog.js",
      "js/groups.js",
      "js/my-groups.js",
      "js/groups-ui.js",
      "js/next-milestone.js",
      "js/milestone-ui.js",
      "js/course-genai-leader.js",
      "js/cyborg-avatar.js",
      "js/drawer-swipe.js",
      "js/sidebar-collapse.js",
      "js/course-official-link.js",
      "js/hub-pages.js",
      "js/main.js",
      "README.md"
    ].map(read).join("\n");
    const blocked = [
      "moderator@example.test",
      "Alex Rivera",
      "to make honey " + "from air"
    ];
    const scanned = publicFiles.toLowerCase();
    blocked.forEach((term) => {
      assert.equal(scanned.includes(term.toLowerCase()), false, term);
    });
    const leakedEmails = publicFiles.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) || [];
    leakedEmails.forEach((email) => {
      assert.match(email, /@(?:example\.com|example\.test)$/i, email);
    });
    const platform = read("js/platform.js");
    const rules = read("firestore.rules");
    const tests = read("tests/frontend.test.mjs") + read("tests/commit.test.mjs");
    assert.doesNotMatch(platform, /MODERATOR_EMAIL_HASH/);
    assert.doesNotMatch(platform, /hashEmail/);
    assert.match(platform, /getIdTokenResult/);
    assert.match(platform, /claims\.moderator === true/);
    assert.match(platform, /"moderators"/);
    assert.match(platform, /emailVerified/);
    assert.match(rules, /role == 'superAdmin'/);
    assert.equal(tests.toLowerCase().includes("@" + "gmail.com"), false);
  });

  it("adds a courses table, tagged comments, and a personal progress sidebar", () => {
    const html = read("index.html");
    const css = read("styles.css");
    const platform = read("js/platform.js");
    const app = read("app.js");
    assert.match(html, /id="hub-courses-table"/);
    assert.match(html, /id="courses-table-body"/);
    assert.match(html, /id="progress-sidebar"/);
    assert.match(html, /id="comment-course-select"/);
    assert.match(html, /id="comment-course-filter"/);
    assert.match(html, /data-platform="toggle-progress"/);
    assert.match(css, /max-width: 759px/);
    assert.match(css, /\.progress-sidebar/);
    assert.match(css, /@media \(min-width: 760px\)/);
    assert.match(platform, /toggle-like/);
    assert.match(platform, /likes/);
    assert.match(platform, /courseTag/);
    assert.match(platform, /text: "Guest"/);
    assert.match(platform, /Progress stays on this device until you sign in/);
    assert.match(app, /renderCoursesTable/);
    assert.match(app, /jump-discuss/);
    assert.match(app, /getProgressView/);
  });

  it("keeps header Sign in with Google visible on the landing page and hub", () => {
    const html = read("index.html");
    const css = read("styles.css");
    assert.match(html, /<div class="auth-actions" id="auth-actions"><\/div>/);
    assert.doesNotMatch(html, /auth-actions hub-only" id="auth-actions"/);
    assert.match(html, /id="auth-actions-landing"/);
    assert.match(html, /id="auth-actions-toolbar"/);
    assert.match(css, /body\.is-landing \.platform-top/);
    assert.match(css, /#auth-actions/);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(ids.length, new Set(ids).size);
  });

  it("enforces 7-character display names and signed-out board prompts", () => {
    const html = read("index.html");
    const platform = read("js/platform.js");
    assert.match(html, /id="profile-nickname" maxlength="7"/);
    assert.match(html, /Sign in with Google to use the Chat Room/);
    assert.match(html, /Sign in with Google to see the group progress board/);
    assert.match(html, /id="hub-nav"/);
    assert.match(html, /Chat Room/);
    assert.doesNotMatch(html, /id="bottom-nav"/);
    assert.doesNotMatch(html, /id="desktop-nav"/);
    assert.match(read("app.js"), /label: "Chat Room"/);
    assert.doesNotMatch(read("app.js"), /label: "Help"/);
    assert.match(read("styles.css"), /position: sticky/);
    assert.match(read("styles.css"), /\.hub-nav/);
    assert.match(read("styles.css"), /scroll-margin-top: calc\(var\(--sticky-header-h\)/);
    assert.match(platform, /signInWithPopup/);
    assert.match(platform, /signInWithRedirect/);
    assert.match(platform, /helpBoard/);
    assert.match(platform, /courses", state\.courseId, "board"/);
  });

  it("updates CSP for Firebase Auth, Google Sign-In, and Firestore", () => {
    const pages = read("index.html") + read("privacy.html");
    [
      "https://www.gstatic.com",
      "https://accounts.google.com",
      "https://apis.google.com",
      "https://ai-study-group-hub-17fe5.firebaseapp.com",
      "https://firestore.googleapis.com",
      "https://identitytoolkit.googleapis.com",
      "https://securetoken.googleapis.com"
    ].forEach((origin) => {
      assert.match(pages, new RegExp(origin.replace(/\./g, "\\.")));
    });
    assert.doesNotMatch(pages, /amazoncognito|execute-api/);
    assert.match(pages, /img-src 'self' data: https:/);
    assert.match(pages, /media-src 'self'/);
    const hosting = JSON.parse(read("firebase.json"));
    const csp = hosting.hosting.headers[0].headers.find((header) => header.key === "Content-Security-Policy");
    assert.ok(csp);
    assert.match(csp.value, /img-src 'self' data: https:/);
    assert.match(csp.value, /media-src 'self'/);
    assert.match(csp.value, /frame-ancestors 'none'/);
    assert.doesNotMatch(csp.value, /unsafe-inline|unsafe-eval|\*/);
    const frame = hosting.hosting.headers[0].headers.find((header) => header.key === "X-Frame-Options");
    assert.ok(frame);
    assert.equal(frame.value, "DENY");
  });

  it("features the honey cyborg intro video and cyborg photo avatar studio", () => {
    const html = read("index.html");
    const css = read("styles.css");
    const platform = read("js/platform.js");
    const videoPath = repoPath("assets/honey-cyborg-intro.mp4");
    const posterPath = repoPath("assets/honey-cyborg-poster.jpg");
    assert.equal(existsSync(videoPath), true);
    assert.equal(existsSync(posterPath), true);
    assert.ok(statSync(videoPath).size > 3500000);
    assert.ok(statSync(posterPath).size > 10000);
    assert.match(html, /<video[\s\S]*id="honey-cyborg-intro"/);
    assert.match(html, /src="assets\/honey-cyborg-intro\.mp4"/);
    assert.match(html, /poster="assets\/honey-cyborg-poster\.jpg"/);
    assert.match(html, /<video[\s\S]*controls/);
    assert.match(html, /<video[\s\S]*playsinline/);
    assert.match(html, /preload="metadata"/);
    assert.match(html, /id="learning-hero-card"/);
    assert.match(html, /class="intro-video-card"/);
    assert.match(html, /id="intro-video-title">Welcome</);
    assert.doesNotMatch(html, /learning-hero-card intro-video-card/);
    assert.doesNotMatch(html, /21-second|15-second|21s|compact intro|welcome video card|Q&amp;A board/);
    const hubStart = html.indexOf('id="hub-shell"');
    const videoIndex = html.indexOf("<video");
    const heroIndex = html.indexOf('<header class="hero hero-compact">');
    const milestoneIndex = html.indexOf('id="next-milestone"');
    assert.ok(milestoneIndex >= 0 && heroIndex > milestoneIndex);
    assert.ok(hubStart >= 0 && heroIndex > hubStart && videoIndex > heroIndex);
    assert.doesNotMatch(html, /assets\/honey-cyborg-learning\.jpg/);
    assert.match(html, /id="cyborg-photo-input"/);
    assert.match(html, /accept="image\/\*"/);
    assert.match(html, /id="cyborg-preview-canvas"/);
    assert.match(html, /Cyborg Photo Avatar Studio/);
    assert.match(css, /object-fit: cover/);
    assert.match(css, /object-fit: contain/);
    assert.doesNotMatch(css, /\.learning-hero-card/);
    assert.match(css, /\.intro-video-card/);
    assert.match(css, /max-width: 440px/);
    assert.match(css, /#intro-video-title/);
    assert.match(css, /color: #1e2a3a/);
    assert.match(css, /aspect-ratio: 16 \/ 9/);
    assert.match(css, /\.study-avatar-photo/);
    assert.match(platform, /use-cyborg-avatar/);
    assert.match(platform, /isStoredPhotoAvatar/);
    assert.match(platform, /study-avatar-photo/);
  });

  it("keeps user-facing copy plain, brief, and consistent", () => {
    const html = read("index.html");
    const privacy = read("privacy.html");
    const platform = read("js/platform.js");
    const app = read("app.js");
    const visible = [html, privacy, platform, app, read("js/pace.js"), read("js/cyborg-avatar.js")].join("\n");
    assert.doesNotMatch(visible, /opaque account|opaque Firebase|opaque user ID|21-second|15-second study group welcome/);
    assert.doesNotMatch(html, /Help board|Need a little help|Q&amp;A board|Courses table/);
    assert.doesNotMatch(app, /Help board|Need a little help|label: "Help"|label: "Progress"/);
    assert.match(html, /Chat Room/);
    assert.match(app, /label: "Board"/);
    assert.match(html, /href="privacy.html">Privacy details/);
    assert.match(html, /id="signin-privacy-note"/);
    assert.match(html, /id="hub-privacy-note"/);
    assert.match(html, /data-privacy-copy/);
    assert.match(platform, /data-privacy-copy/);
    assert.doesNotMatch(platform, /opaque account id/);
    assert.match(privacy, /A private account ID from Google Sign-In/);
    assert.match(privacy, /Firebase Authentication stores the Google account email used to sign you in/);
    assert.match(app, /label: "Chat Room"/);
  });

  it("passes JavaScript syntax checks", () => {
    [
      "app.js",
      "js/platform.js",
      "js/firebase-init.js",
      "js/redirect.js",
      "js/pace.js",
      "js/next-milestone.js",
      "js/pretest.js",
      "js/catalog.js",
      "js/cert-catalog.js",
      "js/groups.js",
      "js/my-groups.js",
      "js/groups-ui.js",
      "js/milestone-ui.js",
      "js/admin.js",
      "js/course-genai-leader.js",
      "js/cyborg-avatar.js",
      "js/drawer-swipe.js",
      "js/sidebar-collapse.js",
      "js/course-official-link.js",
      "js/hub-pages.js",
      "js/main.js"
    ].forEach((file) => {
      const result = spawnSync(process.execPath, ["--check", repoPath(file)], { encoding: "utf8" });
      assert.equal(result.status, 0, result.stderr || file);
    });
  });

  it("busts stale mobile caches for HTML, CSS, and JS", () => {
    const html = read("index.html");
    const privacy = read("privacy.html");
    const hosting = JSON.parse(read("firebase.json"));
    [
      "styles.css?v=20261229h",
      "js/redirect.js?v=20261229h",
      "js/firebase-init.js?v=20261229h",
      "js/cyborg-avatar.js?v=20261229h",
      "js/drawer-swipe.js?v=20261229h",
      "js/sidebar-collapse.js?v=20261229h",
      "js/course-official-link.js?v=20261229h",
      "js/hub-pages.js?v=20261229h",
      "js/cert-catalog.js?v=20261229h",
      "js/groups.js?v=20261229h",
      "js/my-groups.js?v=20261229h",
      "js/groups-ui.js?v=20261229h",
      "js/next-milestone.js?v=20261229h",
      "js/milestone-ui.js?v=20261229h",
      "app.js?v=20261229h"
    ].forEach((asset) => {
      assert.match(html, new RegExp(asset.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    });
    assert.match(privacy, /styles\.css\?v=20261229h/);
    assert.match(privacy, /js\/redirect\.js\?v=20261229h/);
    const cacheHeaders = hosting.hosting.headers.filter((entry) =>
      (entry.headers || []).some((header) => header.key === "Cache-Control")
    );
    const sources = cacheHeaders.map((entry) => entry.source);
    ["/", "**/*.html", "**/*.css", "**/*.js"].forEach((source) => {
      assert.ok(sources.includes(source), source);
    });
    cacheHeaders.forEach((entry) => {
      const cache = entry.headers.find((header) => header.key === "Cache-Control");
      assert.match(cache.value, /no-cache/);
      assert.match(cache.value, /must-revalidate/);
    });
  });

  it("lets the mobile personal progress drawer swipe closed", () => {
    const html = read("index.html");
    const css = read("styles.css");
    const app = read("app.js");
    const swipe = read("js/drawer-swipe.js");
    assert.match(html, /js\/drawer-swipe\.js/);
    assert.match(html, /Swipe left to close/);
    assert.match(html, /drawer-handle-left/);
    assert.match(css, /\.drawer-handle-left/);
    assert.match(css, /touch-action: pan-y/);
    assert.match(app, /DrawerSwipe\.bindHubDrawers/);
    assert.match(swipe, /touchstart/);
    assert.match(swipe, /touchmove/);
    assert.match(swipe, /touchend/);
    assert.match(swipe, /touchcancel/);
    assert.match(swipe, /CLOSE_RATIO: CLOSE_RATIO/);
    assert.match(read("js/platform.js"), /closeProgress/);
    assert.match(read("firestore.rules"), /helpBoard/);
  });

  it("gives each hub nav option its own page and upgrades Chat Room filters", () => {
    const html = read("index.html");
    const app = read("app.js");
    const platform = read("js/platform.js");
    const pages = read("js/hub-pages.js");
    const rules = read("firestore.rules");
    assert.match(html, /data-hub-page="overview"/);
    assert.match(html, /data-hub-page="courses"/);
    assert.match(html, /data-hub-page="help"/);
    assert.match(html, /id="help-course-filter"/);
    assert.match(html, /id="help-sort"/);
    assert.match(html, /id="help-search"/);
    assert.match(html, /id="help-unanswered"/);
    assert.match(html, /id="help-course"/);
    assert.match(html, /js\/hub-pages\.js/);
    assert.match(pages, /hash: "chat-room"/);
    assert.match(pages, /hash: "study"/);
    assert.match(pages, /hash: "overview"/);
    assert.match(pages, /label: "Study"/);
    assert.match(html, /id="study-subnav"/);
    assert.match(html, /Practice Pre-Test/);
    assert.match(app, /data-study-tab/);
    assert.match(app, /aria-current/);
    assert.match(app, /data-hub-page/);
    assert.match(app, /scrollToHubViewTitle/);
    assert.match(app, /hub-view-title/);
    assert.match(platform, /courseTag: courseTag/);
    assert.match(platform, /focusCourseDiscussion/);
    assert.match(platform, /openHubView\("help"\)/);
    assert.match(rules, /'courseTag'/);
    assert.match(rules, /validOptionalCourseTag\(\)/);
    assert.match(rules, /optional title, topic, week, courseTag, groupId, updatedAt, editedAt/);
  });

  it("keeps a persistent top nav, group switcher, and Group Management tab", () => {
    const html = read("index.html");
    const css = read("styles.css");
    const platform = read("js/platform.js");
    const groupsUi = read("js/groups-ui.js");
    const groups = read("js/groups.js");
    assert.match(html, /id="group-switcher"/);
    assert.match(html, /id="group-switcher-toggle"/);
    assert.match(html, /id="group-switcher-menu"/);
    assert.match(html, /Group #1 · Generative AI Leader/);
    assert.match(html, /id="app-nav"/);
    assert.match(html, /data-app-nav="manage"[^>]*>Manage</);
    assert.match(html, /data-app-nav="manage"[^>]*aria-label="Group Management"|aria-label="Group Management"[^>]*data-app-nav="manage"/);
    assert.doesNotMatch(html, /data-app-nav="manage">Group Management</);
    assert.match(html, /id="group-manage-view"/);
    assert.doesNotMatch(html, /id="app-nav"[^>]*hub-only/);
    assert.match(css, /\.app-nav/);
    assert.match(css, /\.group-switcher-menu/);
    assert.match(css, /body\.is-manage/);
    assert.match(platform, /showGroupManagement/);
    assert.match(platform, /#manage/);
    assert.match(groupsUi, /\+ Browse or Create Group/);
    assert.match(groupsUi, /Create your own study group/);
    assert.match(groupsUi, /manage-host-form/);
    assert.match(groups, /switcherLabel/);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(ids.length, new Set(ids).size);
  });

  it("deploys Firebase Hosting only from GitHub Actions", () => {
    const workflow = read(".github/workflows/firebase-hosting-deploy.yml");
    assert.match(workflow, /branches: \[main\]/);
    assert.match(workflow, /workflow_dispatch:/);
    assert.match(workflow, /contents: read/);
    assert.match(workflow, /FirebaseExtended\/action-hosting-deploy@29553fc0f0df023a63adbadd02d89f8e4011932a/);
    assert.match(workflow, /Confirm \.git is not published/);
    assert.match(workflow, /\/\.git\/HEAD/);
    assert.match(workflow, /\/\.git\/config/);
    assert.match(workflow, /ai-study-group-hub-17fe5\.web\.app/);
    assert.match(workflow, /ai-study-group-hub-17fe5\.firebaseapp\.com/);
    assert.match(workflow, /FIREBASE_SERVICE_ACCOUNT_AI_STUDY_GROUP_HUB_17FE5/);
    assert.match(workflow, /channelId: live/);
    assert.match(workflow, /projectId: ai-study-group-hub-17fe5/);
    assert.match(workflow, /steps\.hosting-secret\.outputs\.present == 'true'/);
    assert.doesNotMatch(workflow, /firestore/i);
    assert.doesNotMatch(workflow, /--only hosting,firestore/);
  });

  it("collapses Pre-Test and Flashcards into a Study hub tab", () => {
    const html = read("index.html");
    const pages = read("js/hub-pages.js");
    const app = read("app.js");
    const platform = read("js/platform.js");
    assert.match(html, /id="study-subnav"/);
    assert.match(html, /data-study-tab="pretest"/);
    assert.match(html, /data-study-tab="cards"/);
    assert.match(pages, /label: "Study"/);
    assert.doesNotMatch(pages, /label: "Pre-Test"/);
    assert.doesNotMatch(pages, /label: "Flashcards"/);
    assert.match(app, /study-tab/);
    assert.match(platform, /showHub\("study"\)/);
    assert.match(html, /data-platform="start-pretest"/);
  });

  it("keeps a compact header with a user menu and short Manage tab", () => {
    const html = read("index.html");
    const css = read("styles.css");
    const platform = read("js/platform.js");
    const privacy = read("privacy.html");
    assert.match(html, /<strong>7 Degrees<\/strong>/);
    assert.match(html, /class="brand-subtitle">AI Study Groups</);
    assert.match(html, /class="brand-bar"/);
    assert.match(html, /class="beta-badge"[^>]*>Beta</);
    assert.match(html, /aria-label="7 Degrees: AI Study Groups, beta"/);
    assert.match(privacy, /class="beta-badge"[^>]*>Beta</);
    assert.match(privacy, /aria-label="7 Degrees: AI Study Groups, beta"/);
    assert.match(privacy, /<strong>7 Degrees<\/strong>/);
    assert.match(read("admin.html"), /<strong>7 Degrees<\/strong>/);
    assert.match(css, /\.beta-badge \{[\s\S]*background: #e0b03a/);
    assert.match(css, /\.beta-badge \{[\s\S]*color: #1c2430/);
    assert.match(css, /\.beta-badge \{[\s\S]*border: 1.5px solid #1c2430/);
    assert.match(css, /\.beta-badge \{[\s\S]*text-transform: uppercase/);
    assert.match(css, /\.beta-badge \{[\s\S]*white-space: nowrap/);
    assert.match(css, /\.brand-copy \{[\s\S]*flex-wrap: nowrap/);
    assert.match(platform, /7 Degrees: AI Study Groups \(Beta\)/);
    assert.match(css, /\.brand-copy strong \{[\s\S]*font-weight: 800/);
    assert.match(css, /\.brand-copy strong \{[\s\S]*letter-spacing: -0\.03em/);
    assert.match(css, /--honeycomb-gold:/);
    assert.match(css, /stroke-opacity='0\.05'/);
    assert.doesNotMatch(html, /<div class="platform-top">[\s\S]*study together[\s\S]*<section class="landing-view"/);
    assert.match(html, /study together/);
    assert.doesNotMatch(privacy, /<div class="platform-top">[\s\S]*study together[\s\S]*<main class="privacy-shell"/);
    assert.match(html, /class="group-switcher-icon"/);
    assert.doesNotMatch(html, /group-switcher-kicker/);
    assert.match(platform, /toggle-user-menu/);
    assert.match(platform, /user-menu-dropdown/);
    assert.match(platform, /text: headerAuth \? "Sign in" : "Sign in with Google"/);
    assert.match(platform, /text: "Sign out"/);
    assert.match(platform, /text: "Edit profile"/);
    assert.match(css, /\.user-chip/);
    assert.match(css, /\.user-menu-dropdown/);
    assert.match(css, /grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
    assert.match(css, /@media \(max-width: 759px\) \{[\s\S]*\.platform-top[\s\S]*width: 100%/);
  });

  it("moves Admin console into the profile menu for Super Admin only", () => {
    const html = read("index.html");
    const css = read("styles.css");
    const platform = read("js/platform.js");
    const groupsUi = read("js/groups-ui.js");
    assert.doesNotMatch(html, /data-admin-nav/);
    assert.doesNotMatch(html, /href="admin\.html"/);
    assert.doesNotMatch(html, />Admin</);
    assert.match(html, /data-app-nav="home"/);
    assert.match(html, /data-app-nav="hub"/);
    assert.match(html, /data-app-nav="groups"/);
    assert.match(html, /data-app-nav="manage"/);
    assert.match(platform, /href: "admin\.html"/);
    assert.match(platform, /text: "Admin console"/);
    assert.match(platform, /if \(state\.isModerator === true\) menuItems\.push\(adminConsoleMenuItem\(\)\)/);
    assert.match(platform, /if \(state\.session\) menuItems\.push\(betaTesterSwitchNode\(\)\);\s*if \(state\.isModerator === true\) menuItems\.push\(adminConsoleMenuItem\(\)\);/);
    assert.match(platform, /adminConsoleMenuItem\(\)[\s\S]*text: "Sign out"/);
    assert.match(platform, /user-menu-admin-icon/);
    assert.match(css, /\.user-menu-item \{[\s\S]*min-height: 44px/);
    assert.match(css, /\.user-menu-admin-icon/);
    assert.doesNotMatch(groupsUi, /data-admin-nav/);
    assert.doesNotMatch(css, /data-admin-nav/);
    assert.match(read("admin.html"), /<h1>Admin console<\/h1>/);
    assert.match(read("firestore.rules"), /function isSuperAdmin\(\)/);
  });

  it("makes Home an explore page and Hub the selected study group", () => {
    const html = read("index.html");
    const css = read("styles.css");
    const groupsUi = read("js/groups-ui.js");
    const platform = read("js/platform.js");
    const pages = read("js/hub-pages.js");
    const app = read("app.js");
    assert.match(html, /id="landing-title">7 Degrees: AI Study Groups</);
    assert.match(html, /class="eyebrow">Community study groups</);
    assert.match(html, /class="landing-tagline">Study AI, cloud &amp; tech certs together\.</);
    assert.match(html, /7 Degrees is a place to join small study groups for cloud and AI certifications\./);
    assert.match(html, /free official training/);
    assert.doesNotMatch(html, /Free community study groups/);
    assert.doesNotMatch(html, /7 Degrees is a free place/);
    assert.match(html, /Why 7 Degrees\?/);
    assert.match(html, /Six degrees separate us\. The seventh is the one where we learn together\./);
    assert.match(read("privacy.html"), /Six degrees separate us\. The seventh is the one where we learn together\./);
    assert.match(groupsUi, /data-why-degrees/);
    assert.match(css, /\.why-degrees-chip \{[\s\S]*min-height: 44px/);
    assert.match(css, /\.why-degrees-chip \{[\s\S]*background: #fff6dc/);
    assert.match(html, /Google Cloud Skills Boost/);
    assert.match(html, /AWS Skill Builder/);
    assert.match(html, /Microsoft Learn/);
    assert.match(html, /Claude Academy/);
    assert.match(html, /OpenAI Academy/);
    assert.match(html, /Grok University/);
    assert.match(html, /Hugging Face Learn/);
    assert.match(html, /up to 90 days/);
    assert.match(html, /id="expect-title">What to expect</);
    assert.match(html, /data-expect-card="pace"/);
    assert.match(html, /data-expect-card="study"/);
    assert.match(html, /25- or 50-question Practice Pre-Test/);
    assert.match(html, /size from 2 to 20/);
    assert.match(html, /id="home-open-groups"/);
    assert.match(html, /id="home-groups-empty"/);
    assert.match(html, /Join by invite code/);
    assert.match(html, /Create a group/);
    assert.doesNotMatch(html, /id="pace-panel-landing"/);
    assert.doesNotMatch(html, /id="commit-panel-landing"/);
    assert.doesNotMatch(html, /id="plan-grid"/);
    assert.match(html, /id="hub-empty"/);
    assert.match(html, /Explore groups on Home/);
    assert.match(html, /id="hub-switch-group"/);
    assert.match(html, /id="hub-context-name"/);
    assert.match(html, /id="hub-alt-group"/);
    assert.match(html, /<nav class="hub-nav hub-only" id="hub-nav"/);
    assert.match(html, /id="hub-chip-bar"/);
    assert.match(html, /id="hub-view-title"/);
    assert.match(html, /id="hub-tool-chips"/);
    assert.doesNotMatch(html, /<div class="platform-top">[\s\S]*id="hub-nav"[\s\S]*<\/div>\s*<nav class="hub-nav/);
    assert.match(css, /\.hub-nav \{[\s\S]*overflow-x: auto/);
    assert.match(css, /\.hub-nav \.nav-btn \{[\s\S]*min-height: 44px/);
    assert.match(css, /body\.is-hub \.hub-nav \{[\s\S]*position: static/);
    assert.match(css, /@media \(max-width: 759px\) \{[\s\S]*body\.is-hub \.hub-nav \{[\s\S]*position: static/);
    assert.match(css, /@media \(min-width: 760px\) \{[\s\S]*body\.is-hub \.hub-chip-bar \{[\s\S]*position: sticky/);
    assert.match(css, /\.hub-nav \.nav-btn\[aria-current="page"\]|app-nav \.nav-btn\[aria-current="page"\],\s*\.hub-nav \.nav-btn\[aria-current="page"\]/);
    assert.match(css, /\.milestone-card \{[\s\S]*background: #fff/);
    assert.match(css, /\.milestone-ring \{[\s\S]*width: 40px/);
    assert.match(css, /\.hub-view-title \{[\s\S]*margin: 20px auto 0/);
    assert.match(read("js/milestone-ui.js"), /milestone-compact-main/);
    assert.match(read("js/milestone-ui.js"), /aria-label": "Mark done"/);
    assert.match(read("app.js"), /placeHubTools/);
    assert.match(read("app.js"), /scrollToHubViewTitle/);
    assert.match(read("app.js"), /hub-view-title/);
    assert.match(groupsUi, /renderExploreHome/);
    assert.match(groupsUi, /Sign in to join/);
    assert.match(groupsUi, /hubHasAccess/);
    assert.match(groupsUi, /preview-aws-circle/);
    assert.match(groupsUi, /Cloud Architect Circle/);
    assert.match(platform, /renderHubSpace/);
    assert.match(platform, /state.view = "landing"/);
    assert.match(pages, /iconMarkup/);
    assert.match(app, /iconMarkup/);
    assert.match(app, /headerHeight/);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(ids.length, new Set(ids).size);
  });

  it("makes Hub sidebars collapsible and hides Hub scrollbars", () => {
    const html = read("index.html");
    const css = read("styles.css");
    const collapse = read("js/sidebar-collapse.js");
    const platform = read("js/platform.js");
    const dataMap = read("docs/data-map.md");
    assert.match(html, /id="progress-collapse-toggle"/);
    assert.match(html, /id="toolbar-collapse-toggle"/);
    assert.match(html, /aria-controls="progress-sidebar-body"/);
    assert.match(html, /aria-controls="study-toolbar-body"/);
    assert.match(html, /aria-label="Collapse Personal progress"/);
    assert.match(html, /aria-label="Collapse This week"/);
    assert.match(html, /aria-label="Expand Personal progress"/);
    assert.match(html, /aria-label="Expand This week"/);
    assert.match(html, /js\/sidebar-collapse\.js/);
    assert.match(collapse, /studyGroup\.sidebarCollapse\.v1/);
    assert.match(collapse, /localStorage/);
    assert.doesNotMatch(collapse, /firestore|Firestore/);
    assert.match(css, /--hub-sidebar-rail: 56px/);
    assert.match(css, /scrollbar-width: none/);
    assert.match(css, /::-webkit-scrollbar/);
    assert.match(css, /hub-chip-bar\.is-fade-right/);
    assert.match(css, /prefers-reduced-motion: reduce/);
    assert.match(css, /\.sidebar-collapse-toggle \{[\s\S]*min-height: 44px/);
    assert.match(css, /\.sidebar-rail-btn \{[\s\S]*min-width: 44px/);
    assert.match(css, /\.sidebar-rail-btn \{[\s\S]*min-height: 168px/);
    assert.match(platform, /sidebarAuth/);
    assert.match(platform, /auth-actions-toolbar/);
    assert.match(dataMap, /studyGroup\.sidebarCollapse\.v1/);
    assert.match(read("js/main.js"), /SidebarCollapse\.boot/);
  });

  it("explains Hub course details and links to the official course", () => {
    const html = read("index.html");
    const app = read("app.js");
    const helper = read("js/course-official-link.js");
    const groupsUi = read("js/groups-ui.js");
    assert.match(html, /id="course-facts"/);
    assert.match(html, /id="course-facts-official"/);
    assert.match(html, /id="learning-hero-card"[\s\S]*id="course-facts"/);
    assert.match(html, /js\/course-official-link\.js/);
    assert.match(app, /These details come from the official|renderOfficialCourseNote/);
    assert.match(app, /rel: "noopener noreferrer"/);
    assert.match(helper, /Open on Google Skills Boost|Open on " \+ platformLabel/);
    assert.match(helper, /cloudskillsboost\.google/);
    assert.match(helper, /skills\.google/);
    assert.match(groupsUi, /CourseOfficialLink/);
    assert.match(groupsUi, /noopener noreferrer/);
    assert.match(read("js/course-genai-leader.js"), /https:\/\/www\.skills\.google\/paths\/1951/);
  });

  it("uses honey and gold accents with readable contrast tokens", () => {
    const css = read("styles.css");
    assert.match(css, /--ink: #1c2430/);
    assert.match(css, /--navy: #1e293b/);
    assert.match(css, /--header: #e8b93a/);
    assert.match(css, /--header-text: #1c2430/);
    assert.match(css, /--line: #c5ced8/);
    assert.match(css, /\.header-controls \{[\s\S]*background-color: var\(--header\)/);
    assert.match(css, /\.brand-bar \{[\s\S]*background: #fffdf8/);
    assert.match(css, /\.site-footer \{[\s\S]*background-color: var\(--header\)/);
    assert.match(css, /\.btn-primary \{[\s\S]*#1c2430/);
    assert.match(css, /\.card \{[\s\S]*border: 1px solid #94a3b8/);
    assert.match(css, /\.chip\[aria-pressed="true"\] \{[\s\S]*background: var\(--navy\)/);
  });
});
