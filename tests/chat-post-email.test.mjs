import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readRepo as read } from "./repo-path.mjs";

describe("Host chat post emails", () => {
  it("adds a host-only switch and stores chatPostEmail on the host membership", () => {
    const ui = read("js/groups-ui.js");
    const rules = read("firestore.rules");
    const dataMap = read("docs/data-map.md");
    const governance = read("docs/governance.md");
    const indexes = JSON.parse(read("firestore.indexes.json"));
    const platform = read("js/platform.js");

    assert.match(ui, /Email me when someone posts in the chat/);
    assert.match(ui, /chatPostEmail/);
    assert.match(ui, /toggle-chat-post-email/);
    assert.match(ui, /group\.hostUid === session\(\)\.uid/);
    assert.doesNotMatch(ui, /sendEmail|mailto:.*chat post/i);
    assert.match(rules, /chatPostEmail is bool/);
    assert.match(rules, /validOptionalChatPostEmail/);
    assert.match(rules, /createdAt == request\.time/);
    assert.match(rules, /validGroupId\(request\.resource\.data\.groupId\)/);
    assert.match(platform, /groupId: activeChatGroupId\(\)/);
    assert.match(platform, /createdAt: fb\.firestoreMod\.serverTimestamp\(\)/);
    assert.match(dataMap, /chatPostEmail/);
    assert.match(dataMap, /group name, the number of new Chat Room posts/);
    assert.match(governance, /message text and poster names are not included/);
    assert.match(governance, /Hosts can turn the switch off/);
    assert.equal(indexes.indexes.some((index) => index.collectionGroup === "helpBoard"), true);
    assert.equal(indexes.indexes.some((index) => index.collectionGroup === "replies" && index.queryScope === "COLLECTION_GROUP"), true);
  });
});
