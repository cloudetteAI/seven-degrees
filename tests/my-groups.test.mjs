import assert from "node:assert/strict";
import { describe, it } from "node:test";
import vm from "node:vm";
import { readRepo } from "./repo-path.mjs";

function loadHelper() {
  const sandbox = { console, Object, Number };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(readRepo("js/groups.js"), sandbox);
  vm.runInContext(readRepo("js/my-groups.js"), sandbox);
  return sandbox;
}

describe("My groups membership list", () => {
  const sandbox = loadHelper();
  const helper = sandbox.MyGroups;
  const api = sandbox.StudyGroups;

  it("builds enrolled groups from users memberships even when a group read is missing", () => {
    const memberships = {
      "genai-leader": { groupId: "genai-leader", courseId: "genai-leader", pace: "2-week", enrolledAt: "2026-12-24T00:00:00Z" },
      "aws-circle": { groupId: "aws-circle", courseId: "aws-saa", pace: "4-week" }
    };
    const groups = helper.groupsFromMemberships(memberships, {
      "aws-circle": { id: "aws-circle", name: "Cloud Architect Circle", certId: "aws-saa", memberCount: 6, maxMembers: 8 }
    }, api);
    assert.equal(groups.length, 2);
    assert.equal(groups[0].id, "genai-leader");
    assert.equal(groups[0].name, "Google Cloud Generative AI Leader");
    assert.equal(groups[1].name, "Cloud Architect Circle");
    assert.equal(helper.emptyStateVisible(groups), false);
    assert.equal(helper.isEnrolled(groups, "genai-leader"), true);
  });

  it("shows the empty state only when there are no memberships", () => {
    assert.equal(helper.emptyStateVisible([]), true);
    assert.equal(helper.emptyStateVisible(null), true);
    assert.equal(helper.groupsFromMemberships({}, {}, api).length, 0);
  });

  it("keeps My groups wired to memberships and does not delete them after a failed group read", () => {
    const ui = readRepo("js/groups-ui.js");
    assert.match(ui, /users", user\.uid, "memberships"/);
    assert.match(ui, /MyGroups\.groupsFromMemberships/);
    assert.doesNotMatch(ui, /catch \(err\) \{\s*try \{ await fb\.firestoreMod\.deleteDoc\(fb\.firestoreMod\.doc\(fb\.db, "users", user\.uid, "memberships"/);
    assert.match(ui, /Browse open groups/);
    assert.match(ui, /Join by invite/);
    assert.match(ui, /Current/);
  });

  it("repairs a missing member record from a membership and hides the empty state", () => {
    assert.equal(helper.membershipState(true, false), "repair-member");
    assert.equal(helper.membershipState(false, true), "repair-membership");
    assert.equal(helper.membershipState(true, true), "enrolled");
    const ui = readRepo("js/groups-ui.js");
    assert.match(ui, /repairOwnMembership/);
    assert.match(ui, /repair-member/);
    assert.match(ui, /clearStaleEnrollFeedback/);
  });

  it("removes a host member and that membership in one batch so self-repair cannot restore them", () => {
    const ui = readRepo("js/groups-ui.js");
    assert.match(ui, /writeBatch/);
    assert.match(ui, /groups", groupId, "members", uid/);
    assert.match(ui, /users", uid, "memberships", groupId/);
    assert.doesNotMatch(ui, /deleteDoc\(fb\.firestoreMod\.doc\(fb\.db, "users", uid, "memberships", groupId\)\)/);
    assert.match(readRepo("docs/governance.md"), /one batched write/);
    assert.match(readRepo("firestore.rules"), /canPostToChatGroup/);
  });
});
