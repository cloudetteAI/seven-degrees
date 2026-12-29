import assert from "node:assert/strict";
import { describe, it } from "node:test";
import vm from "node:vm";
import { readRepo } from "./repo-path.mjs";

function loadHelper() {
  const sandbox = {
    console,
    Math,
    Number,
    JSON,
    setTimeout,
    matchMedia: () => ({ matches: false, addEventListener() {} })
  };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(readRepo("js/sidebar-collapse.js"), sandbox);
  return sandbox.SidebarCollapse;
}

describe("Hub sidebar collapse helper", () => {
  const helper = loadHelper();

  it("defaults both sidebars to expanded and ignores bad storage", () => {
    assert.equal(helper.defaultState().left, false);
    assert.equal(helper.defaultState().right, false);
    assert.equal(helper.parseState("").left, false);
    assert.equal(helper.parseState("").right, false);
    assert.equal(helper.parseState("{").left, false);
    assert.equal(helper.parseState('{"left":true,"right":"yes"}').left, true);
    assert.equal(helper.parseState('{"left":true,"right":"yes"}').right, false);
    assert.equal(helper.serializeState({ left: true, right: true }), '{"left":true,"right":true}');
    assert.equal(helper.STORAGE_KEY, "studyGroup.sidebarCollapse.v1");
  });

  it("pins the left sidebar from tablet width and the right sidebar from desktop width", () => {
    assert.equal(helper.isLeftPinned(759), false);
    assert.equal(helper.isLeftPinned(760), true);
    assert.equal(helper.isLeftPinned(768), true);
    assert.equal(helper.isRightPinned(1024), false);
    assert.equal(helper.isRightPinned(1099), false);
    assert.equal(helper.isRightPinned(1100), true);
    assert.equal(helper.RAIL_WIDTH >= 44 && helper.RAIL_WIDTH <= 56, true);
  });

  it("labels collapse and expand actions for each sidebar", () => {
    assert.equal(helper.actionLabel("left", false), "Collapse Personal progress");
    assert.equal(helper.actionLabel("left", true), "Expand Personal progress");
    assert.equal(helper.actionLabel("right", false), "Collapse This week");
    assert.equal(helper.actionLabel("right", true), "Expand This week");
    assert.equal(helper.shortLabel("left"), "Progress");
    assert.equal(helper.shortLabel("right"), "This week");
  });

  it("marks horizontal overflow cues when a tab row is cut off", () => {
    assert.equal(helper.overflowCue(0, 320, 320).left, false);
    assert.equal(helper.overflowCue(0, 320, 320).right, false);
    assert.equal(helper.overflowCue(0, 320, 640).left, false);
    assert.equal(helper.overflowCue(0, 320, 640).right, true);
    assert.equal(helper.overflowCue(40, 320, 640).left, true);
    assert.equal(helper.overflowCue(40, 320, 640).right, true);
    assert.equal(helper.overflowCue(320, 320, 640).left, true);
    assert.equal(helper.overflowCue(320, 320, 640).right, false);
  });
});
