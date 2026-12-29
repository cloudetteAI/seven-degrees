import assert from "node:assert/strict";
import { describe, it } from "node:test";
import vm from "node:vm";
import { readRepo as read } from "./repo-path.mjs";

function loadLogic() {
  const context = { window: {}, globalThis: {}, URL };
  context.window = context;
  context.globalThis = context;
  vm.runInNewContext(read("js/next-milestone.js"), context);
  vm.runInNewContext(read("js/cert-catalog.js"), context);
  vm.runInNewContext(read("js/course-genai-leader.js"), context);
  return context;
}

describe("Next milestone logic", () => {
  it("picks the first uncompleted flagship step and formats due dates by pace", () => {
    const { NextMilestone, COURSE_DATA } = loadLogic();
    const steps = NextMilestone.flattenFlagshipSteps(COURSE_DATA, "2026-12-24");
    assert.ok(steps.length >= 6);
    assert.equal(steps[0].kind, "pretest");
    const empty = NextMilestone.computeHubCard({
      signedIn: true,
      enrolled: true,
      steps,
      progress: {},
      startDate: "2026-12-24",
      weekCount: 2,
      today: new Date("2026-12-29T12:00:00Z")
    });
    assert.equal(empty.state, "next");
    assert.equal(empty.title, "Study Group Practice Pre-Test");
    assert.equal(empty.primaryLabel, "Start now");
    assert.match(empty.dueLabel, /^Due |^Today$/);
    assert.match(empty.estimate, /^~/);
    assert.match(empty.progressText, /Week \d of 2 · \d+%/);
  });

  it("marks a step complete and slides to the next milestone", () => {
    const { NextMilestone, COURSE_DATA } = loadLogic();
    const steps = NextMilestone.flattenFlagshipSteps(COURSE_DATA, "2026-12-24");
    const progress = NextMilestone.applyStepCompletion({}, steps[0]);
    assert.equal(progress.pretest.completed, true);
    const next = NextMilestone.computeHubCard({
      signedIn: true,
      enrolled: true,
      steps,
      progress,
      startDate: "2026-12-24",
      weekCount: 2,
      today: new Date("2026-12-29T12:00:00Z")
    });
    assert.equal(next.state, "next");
    assert.notEqual(next.title, steps[0].title);
    assert.equal(next.step.id, steps[1].id);
  });

  it("counts steps behind pace and items left this week", () => {
    const { NextMilestone, COURSE_DATA } = loadLogic();
    const steps = NextMilestone.flattenFlagshipSteps(COURSE_DATA, "2026-12-24");
    const today = new Date("2027-01-06T12:00:00Z");
    const behind = NextMilestone.behindCount(steps, {}, today);
    assert.ok(behind >= 2);
    const card = NextMilestone.computeHubCard({
      signedIn: true,
      enrolled: true,
      steps,
      progress: {},
      startDate: "2026-12-24",
      weekCount: 2,
      today
    });
    assert.match(card.behindText, /^Catch up: \d+ steps? behind$/);
    assert.ok(card.itemsLeft >= 1);
    assert.equal(NextMilestone.formatDueLabel("2026-12-29", today), "Due Tue, Dec 29");
    assert.equal(NextMilestone.formatDueLabel("2027-01-06", today), "Today");
  });

  it("returns signed-out, not-enrolled, and finish-line states", () => {
    const { NextMilestone, COURSE_DATA, CertCatalog } = loadLogic();
    assert.equal(NextMilestone.computeHubCard({ signedIn: false }).title, "Sign in to see your next milestone");
    assert.equal(NextMilestone.computeHubCard({ signedIn: true, enrolled: false, selectedGroupOpen: true }).primaryLabel, "Yes, I'm in");
    const steps = NextMilestone.flattenFlagshipSteps(COURSE_DATA, "2026-12-24");
    let progress = {};
    steps.forEach((step) => {
      progress = NextMilestone.applyStepCompletion(progress, step);
    });
    const testStep = NextMilestone.computeHubCard({
      signedIn: true,
      enrolled: true,
      steps,
      progress,
      finishStage: "test",
      certId: "genai-leader",
      cert: CertCatalog.getCert("genai-leader"),
      hasPretest: true,
      startDate: "2026-12-24",
      weekCount: 2,
      today: new Date("2027-01-10T12:00:00Z")
    });
    assert.equal(testStep.state, "finish-test");
    assert.equal(testStep.primaryLabel, "Take the test");
    assert.match(testStep.examUrl, /^https:\/\/cloud\.google\.com\//);
    const certStep = NextMilestone.computeHubCard({
      signedIn: true,
      enrolled: true,
      steps,
      progress,
      finishStage: "cert",
      certId: "genai-leader",
      cert: CertCatalog.getCert("genai-leader"),
      weekCount: 2
    });
    assert.equal(certStep.state, "finish-cert");
    const nextStep = NextMilestone.computeHubCard({
      signedIn: true,
      enrolled: true,
      steps,
      progress,
      finishStage: "next",
      certId: "genai-leader",
      weekCount: 2
    });
    assert.equal(nextStep.state, "finish-next");
    assert.equal(nextStep.nextCertIds.length >= 2, true);
  });

  it("allowlists public verify links and rejects other domains", () => {
    const { NextMilestone } = loadLogic();
    assert.equal(NextMilestone.validateVerifyUrl("https://www.credly.com/badges/abc").ok, true);
    assert.equal(NextMilestone.validateVerifyUrl("https://www.cloudskillsboost.google/public_profiles/abc").ok, true);
    assert.equal(NextMilestone.validateVerifyUrl("https://learn.microsoft.com/api/credentials/share/abc").ok, true);
    assert.equal(NextMilestone.validateVerifyUrl("https://aws.amazon.com/verification/abc").ok, true);
    assert.equal(NextMilestone.validateVerifyUrl("https://www.credential.net/abc").ok, true);
    assert.equal(NextMilestone.validateVerifyUrl("https://verify.skilljar.com/abc").ok, true);
    assert.equal(NextMilestone.validateVerifyUrl("https://evil.example/badge").ok, false);
    assert.equal(NextMilestone.validateVerifyUrl("http://www.credly.com/badges/abc").ok, false);
    assert.equal(NextMilestone.validateVerifyUrl("javascript:alert(1)").ok, false);
  });

  it("builds generated-plan steps for non-flagship certs", () => {
    const { NextMilestone, CertCatalog } = loadLogic();
    const plan = CertCatalog.buildStudyPlan({
      certId: "aws-saa",
      paceId: "6-week",
      startDate: "2026-12-24",
      hostVideoCall: false,
      groupName: "Demo Circle"
    });
    const steps = NextMilestone.flattenPlanSteps(plan, CertCatalog.getCert("aws-saa"));
    assert.equal(steps.length, 18);
    assert.equal(CertCatalog.getCert("aws-saa").examUrl.startsWith("https://aws.amazon.com/"), true);
    assert.equal(NextMilestone.suggestedNextCertIds("genai-leader").includes("gcp-ace"), true);
  });
});
