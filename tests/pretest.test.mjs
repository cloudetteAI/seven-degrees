import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import vm from "node:vm";

function read(path) {
  return readFileSync(new URL("../" + path, import.meta.url), "utf8");
}

function loadPretestRuntime() {
  const context = { window: {}, globalThis: {}, Math };
  context.window = context;
  context.globalThis = context;
  vm.runInNewContext(read("js/course-genai-leader.js"), context);
  vm.runInNewContext(read("js/pretest.js"), context);
  return context;
}

function seededRandom(seed) {
  let value = seed;
  return function () {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

describe("Practice Pre-Test bank and length modes", () => {
  it("keeps a 50-question bank with unique IDs, prompts, valid answers, and explanations", () => {
    const { COURSE_DATA, StudyPretest } = loadPretestRuntime();
    const report = StudyPretest.inspectBank(COURSE_DATA.quiz);
    assert.equal(COURSE_DATA.quiz.length, 50);
    assert.equal(report.ok, true, report.errors.join("; "));
    assert.equal(report.domains.d1 > 0, true);
    assert.equal(report.domains.d2 > 0, true);
    assert.equal(report.domains.d3 > 0, true);
    assert.equal(report.domains.d4 > 0, true);
    const ids = COURSE_DATA.quiz.map((question) => question.id);
    assert.equal(new Set(ids).size, 50);
    COURSE_DATA.quiz.forEach((question) => {
      assert.equal(Number.isInteger(question.answer), true, question.id);
      assert.equal(question.answer >= 0 && question.answer < question.choices.length, true, question.id);
      assert.equal(String(question.explanation || "").trim().length > 20, true, question.id);
    });
    assert.equal(COURSE_DATA.overview.pretestQuestionIds.length, 50);
  });

  it("samples 25 questions across every domain", () => {
    const { COURSE_DATA, StudyPretest } = loadPretestRuntime();
    const sample = StudyPretest.sampleQuestions(COURSE_DATA.quiz, 25, seededRandom(7));
    assert.equal(sample.length, 25);
    assert.equal(new Set(sample.map((question) => question.id)).size, 25);
    const domains = { d1: 0, d2: 0, d3: 0, d4: 0 };
    sample.forEach((question) => { domains[question.domain] += 1; });
    assert.equal(domains.d1, 7);
    assert.equal(domains.d2, 9);
    assert.equal(domains.d3, 5);
    assert.equal(domains.d4, 4);
  });

  it("runs all 50 questions when the 50-question mode is chosen", () => {
    const { COURSE_DATA, StudyPretest } = loadPretestRuntime();
    const sample = StudyPretest.sampleQuestions(COURSE_DATA.quiz, 50, seededRandom(11));
    assert.equal(sample.length, 50);
    assert.equal(new Set(sample.map((question) => question.id)).size, 50);
  });

  it("builds domain-level feedback from answers", () => {
    const { COURSE_DATA, StudyPretest } = loadPretestRuntime();
    const sample = StudyPretest.sampleQuestions(COURSE_DATA.quiz, 25, seededRandom(3));
    const answers = {};
    sample.forEach((question, index) => {
      answers[question.id] = index % 2 === 0 ? question.answer : (question.answer + 1) % question.choices.length;
    });
    const feedback = StudyPretest.domainFeedback(sample, answers, COURSE_DATA.domains);
    assert.equal(feedback.length, 4);
    const total = feedback.reduce((sum, row) => sum + row.total, 0);
    const correct = feedback.reduce((sum, row) => sum + row.correct, 0);
    assert.equal(total, 25);
    assert.equal(correct > 0 && correct < 25, true);
  });

  it("shows a 25 or 50 selector and domain feedback in the pre-test UI", () => {
    const app = read("app.js");
    const html = read("index.html");
    assert.match(html, /js\/pretest\.js/);
    assert.match(app, /data-action": "pretest-length"/);
    assert.match(app, /25 questions/);
    assert.match(app, /50 questions/);
    assert.match(app, /Domain feedback/);
    assert.match(app, /Pre-test progress/);
    assert.match(app, /Choose a pre-test length/);
  });
});
