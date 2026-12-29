import assert from "node:assert/strict";
import { describe, it } from "node:test";
import vm from "node:vm";
import { readRepo } from "./repo-path.mjs";

function loadHelper() {
  const sandbox = { console, URL, String, Boolean };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(readRepo("js/course-official-link.js"), sandbox);
  vm.runInContext(readRepo("js/cert-catalog.js"), sandbox);
  vm.runInContext(readRepo("js/course-genai-leader.js"), sandbox);
  return sandbox;
}

describe("Official course link helper", () => {
  const sandbox = loadHelper();
  const helper = sandbox.CourseOfficialLink;

  it("uses the existing Google Skills path for Generative AI Leader", () => {
    const cert = sandbox.CertCatalog.getCert("genai-leader");
    const link = helper.officialCourseLink({ cert, courseData: sandbox.COURSE_DATA });
    assert.equal(link.href, "https://www.skills.google/paths/1951");
    assert.equal(link.label, "Open on Google Skills Boost");
    assert.match(link.note, /official Generative AI Leader course/);
    assert.match(link.note, /Google Skills Boost/);
  });

  it("allows Cloud Skills Boost hosts and rejects lookalike or http links", () => {
    assert.equal(helper.allowedOfficialUrl("https://www.cloudskillsboost.google/", true), "https://www.cloudskillsboost.google/");
    assert.equal(helper.allowedOfficialUrl("https://www.skills.google/paths/1951", true), "https://www.skills.google/paths/1951");
    assert.equal(helper.allowedOfficialUrl("http://www.cloudskillsboost.google/", true), "");
    assert.equal(helper.allowedOfficialUrl("https://evil.example/cloudskillsboost.google", true), "");
    assert.equal(helper.allowedOfficialUrl("https://academy.claude.com/courses", true), "");
  });

  it("uses the official academy link for courses that are not on Skills Boost", () => {
    const cert = sandbox.CertCatalog.getCert("anthropic-claude-101");
    const link = helper.officialCourseLink({ cert });
    assert.equal(link.href, "https://academy.claude.com/");
    assert.equal(link.label, "Open on Claude Academy");
    assert.match(link.note, /Claude 101/);
    assert.equal(link.google, false);
  });
});
