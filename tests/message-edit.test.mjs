import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readRepo as read } from "./repo-path.mjs";

describe("Author message editing", () => {
  it("wires Chat Room and week comments to author-only inline edits", () => {
    const platform = read("js/platform.js");
    const rules = read("firestore.rules");
    const governance = read("docs/governance.md");
    assert.match(platform, /data-platform": "start-edit"/);
    assert.match(platform, /saveEditedMessage/);
    assert.match(platform, /ownMessageActions\("help"/);
    assert.match(platform, /ownMessageActions\("comment"/);
    assert.match(platform, /\(edited\)/);
    assert.match(rules, /function isAuthorTextEdit\(\)/);
    assert.match(rules, /affectedKeys\(\)\.hasOnly\(\['text', 'editedAt'\]\)/);
    assert.match(governance, /editedAt/);
    assert.match(governance, /keeps no edit history/);
  });
});
