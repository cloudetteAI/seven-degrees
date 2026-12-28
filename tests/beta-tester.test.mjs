import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

function read(path) {
  return readFileSync(new URL("../" + path, import.meta.url), "utf8");
}

function userWriteAllowed(rules, { authUid, docUid, existing, next, requestTime }) {
  if (!authUid || authUid !== docUid) return false;
  const allowed = ["nickname", "avatar", "accentColor", "progress", "pace", "updatedAt", "betaTester", "betaTesterSince", "betaTesterOptOutAt"];
  const keys = Object.keys(next);
  if (!keys.every((key) => allowed.includes(key))) return false;
  if (!["nickname", "avatar", "accentColor", "progress", "updatedAt"].every((key) => key in next)) return false;
  if ("email" in next) return false;
  if ("betaTester" in next && typeof next.betaTester !== "boolean") return false;
  if ("betaTesterSince" in next && next.betaTesterSince !== requestTime && next.betaTesterSince !== existing?.betaTesterSince) return false;
  if ("betaTesterOptOutAt" in next && next.betaTesterOptOutAt !== requestTime && next.betaTesterOptOutAt !== existing?.betaTesterOptOutAt) return false;
  if (next.betaTester === true) {
    if (next.betaTesterSince !== requestTime && !(existing?.betaTester === true && next.betaTesterSince === existing.betaTesterSince)) return false;
  }
  if (next.betaTester === false && "betaTesterOptOutAt" in next) {
    if (next.betaTesterOptOutAt !== requestTime && !(existing?.betaTester === false && next.betaTesterOptOutAt === existing.betaTesterOptOutAt)) return false;
  }
  return /match \/users\/\{userId\}/.test(rules) && /validOptionalBetaFields\(\)/.test(rules);
}

describe("Beta tester opt-in", () => {
  it("adds header, home CTA, toggle sheet, and privacy copy", () => {
    const html = read("index.html");
    const css = read("styles.css");
    const platform = read("js/platform.js");
    const privacy = read("privacy.html");
    assert.match(html, /Register to be a beta tester/);
    assert.match(html, /id="beta-tester-dialog"/);
    assert.match(html, /Beta tester — OK to contact me about updates and feedback/);
    assert.match(html, /We'll only use your account email to contact you about AI Study Hub beta/);
    assert.match(html, /id="beta-tester-toggle"/);
    assert.match(html, /data-platform="open-beta-tester"/);
    assert.match(html, /id="beta-toast"/);
    assert.match(css, /\.beta-tester-link/);
    assert.match(css, /@media \(max-width: 759px\) \{[\s\S]*\.beta-tester-link \{[\s\S]*display: none/);
    assert.match(platform, /open-beta-tester/);
    assert.match(platform, /betaTesterSince/);
    assert.match(platform, /betaTesterOptOutAt/);
    assert.match(platform, /updateDoc/);
    assert.match(platform, /merge: true/);
    assert.match(privacy, /beta tester/);
  });

  it("keeps beta writes on the signed-in user's own doc with typed fields", () => {
    const rules = read("firestore.rules");
    assert.match(rules, /function validOptionalBetaFields\(\)/);
    assert.match(rules, /request\.resource\.data\.betaTester is bool/);
    assert.match(rules, /request\.resource\.data\.betaTesterSince is timestamp/);
    assert.match(rules, /request\.resource\.data\.betaTesterOptOutAt is timestamp/);
    assert.match(rules, /request\.resource\.data\[field\] == request\.time/);
    assert.match(rules, /allow read, write: if request\.auth != null && request\.auth\.uid == userId/);
    assert.doesNotMatch(rules, /match \/users\/\{userId\} \{\s*allow read: if true/);
    assert.match(rules, /!\('email' in request\.resource\.data\)/);

    const existing = {
      nickname: "Study",
      avatar: "owl",
      accentColor: "teal",
      progress: {},
      updatedAt: "old"
    };
    const requestTime = "request.time";
    const ownOn = {
      ...existing,
      betaTester: true,
      betaTesterSince: requestTime,
      updatedAt: requestTime
    };
    assert.equal(userWriteAllowed(rules, { authUid: "user-a", docUid: "user-a", existing, next: ownOn, requestTime }), true);
    assert.equal(userWriteAllowed(rules, { authUid: "user-a", docUid: "user-b", existing, next: ownOn, requestTime }), false);
    assert.equal(userWriteAllowed(rules, {
      authUid: "user-a",
      docUid: "user-a",
      existing,
      next: { ...ownOn, email: "learner@example.com" },
      requestTime
    }), false);
    assert.equal(userWriteAllowed(rules, {
      authUid: "user-a",
      docUid: "user-a",
      existing,
      next: { ...ownOn, betaTester: "yes" },
      requestTime
    }), false);
    assert.equal(userWriteAllowed(rules, {
      authUid: "user-a",
      docUid: "user-a",
      existing,
      next: { ...ownOn, betaTesterSince: "yesterday" },
      requestTime
    }), false);
    assert.equal(userWriteAllowed(rules, {
      authUid: "user-a",
      docUid: "user-a",
      existing: { ...existing, betaTester: true, betaTesterSince: "earlier" },
      next: { ...existing, betaTester: false, betaTesterSince: "earlier", betaTesterOptOutAt: requestTime, updatedAt: requestTime },
      requestTime
    }), true);
  });
});
