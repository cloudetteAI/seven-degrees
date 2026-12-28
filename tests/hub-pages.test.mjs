import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import vm from "node:vm";

function loadHubPages() {
  const context = { window: {}, globalThis: {} };
  context.window = context;
  context.globalThis = context;
  vm.runInNewContext(readFileSync(new URL("../js/hub-pages.js", import.meta.url), "utf8"), context);
  return context.HubPages;
}

const courses = [
  { id: "course-1", number: 1, title: "Gen AI: Beyond the Chatbot" },
  { id: "course-2", number: 2, title: "Gen AI: Unlock Foundational Concepts" },
  { id: "course-3", number: 3, title: "Gen AI: Navigate the Landscape" },
  { id: "course-4", number: 4, title: "Gen AI Apps: Transform Your Work" },
  { id: "course-5", number: 5, title: "Gen AI Agents: Transform Your Organization" }
];

describe("Hub page routing and Chat Room helpers", () => {
  it("maps nav pages to hashes and back for browser history", () => {
    const pages = loadHubPages();
    assert.equal(pages.hashForPage("overview"), "overview");
    assert.equal(pages.hashForPage("help"), "chat-room");
    assert.equal(pages.hashForPage("courses"), "courses");
    assert.equal(pages.hashForPage("study"), "study");
    assert.equal(pages.hashForPage("pretest"), "study");
    assert.equal(pages.hashForPage("plan"), "plan");
    assert.equal(pages.hashForPage("cards"), "flashcards");
    assert.equal(pages.hashForPage("study", "cards"), "flashcards");
    assert.equal(pages.hashForPage("quiz"), "quiz");
    assert.equal(pages.hashForPage("board"), "board");
    assert.equal(pages.pageFromHash("#chat-room"), "help");
    assert.equal(pages.pageFromHash("#flashcards"), "study");
    assert.equal(pages.pageFromHash("#pretest"), "study");
    assert.equal(pages.pageFromHash("#study"), "study");
    assert.equal(pages.studyTabFromHash("#flashcards"), "cards");
    assert.equal(pages.studyTabFromHash("#pretest"), "pretest");
    assert.equal(pages.pageFromHash("#overview"), "overview");
    assert.equal(pages.pageFromHash("#course"), "overview");
    assert.equal(pages.pageFromHash("#help"), "help");
    assert.equal(pages.isLandingHash("#home"), true);
    assert.equal(pages.isHubHash("#chat-room"), true);
    assert.equal(pages.isHubHash("#pretest"), true);
    assert.equal(pages.isIgnorableHash("#main"), true);
    assert.equal(
      pages.PAGES.map((page) => page.hash).join(","),
      "overview,chat-room,courses,study,plan,quiz,domains,board,links"
    );
    assert.equal(pages.PAGES.some((page) => page.label === "Study"), true);
    assert.equal(pages.PAGES.some((page) => page.label === "Pre-Test" || page.label === "Flashcards"), false);
    assert.match(pages.iconMarkup("overview"), /<svg /);
    assert.match(pages.iconMarkup("study"), /<svg /);
    assert.equal(pages.PAGES.every((page) => Boolean(page.icon)), true);
  });

  it("filters, searches, and sorts Chat Room posts", () => {
    const pages = loadHubPages();
    const posts = [
      {
        id: "a",
        title: "Course 2 question",
        text: "What is a token?",
        courseTag: "course-2",
        createdAt: 30,
        replies: [{ text: "A token is a chunk of text." }]
      },
      {
        id: "b",
        title: "Need help",
        text: "Stuck on Course 1",
        topic: "Course 1",
        createdAt: 10,
        replies: []
      },
      {
        id: "c",
        title: "General note",
        text: "When is the Zoom?",
        courseTag: "general",
        createdAt: 20,
        replies: [{ text: "Early January." }, { text: "Same here." }]
      }
    ];

    assert.equal(pages.inferCourseTag(posts[1]), "course-1");
    assert.equal(pages.filterHelpPosts(posts, { course: "course-2" }).map((post) => post.id).join(","), "a");
    assert.equal(pages.filterHelpPosts(posts, { course: "general" }).map((post) => post.id).join(","), "c");
    assert.equal(pages.filterHelpPosts(posts, { unanswered: true }).map((post) => post.id).join(","), "b");
    assert.equal(pages.filterHelpPosts(posts, { query: "token" }).map((post) => post.id).join(","), "a");
    assert.equal(pages.filterHelpPosts(posts, { query: "january" }).map((post) => post.id).join(","), "c");
    assert.equal(pages.sortHelpPosts(posts, "newest").map((post) => post.id).join(","), "a,c,b");
    assert.equal(pages.sortHelpPosts(posts, "oldest").map((post) => post.id).join(","), "b,c,a");
    assert.equal(pages.sortHelpPosts(posts, "replies").map((post) => post.id).join(","), "c,a,b");
    assert.equal(
      pages.visibleHelpPosts(posts, { course: "all", sort: "newest", query: "course" }).map((post) => post.id).join(","),
      "a,b"
    );
  });

  it("prefills the active course unless the member already chose one", () => {
    const pages = loadHubPages();
    assert.equal(pages.defaultCourseTag({ courses: {} }, courses), "course-1");
    assert.equal(pages.defaultCourseTag({ courses: { "course-1": true } }, courses), "course-2");
    assert.equal(
      pages.defaultCourseTag({
        courses: {
          "course-1": true,
          "course-2": true,
          "course-3": true,
          "course-4": true,
          "course-5": true
        }
      }, courses),
      "general"
    );
    assert.equal(pages.shouldPrefillCourse({ manualChoice: false, typing: false }), true);
    assert.equal(pages.shouldPrefillCourse({ manualChoice: true, typing: false }), false);
    assert.equal(pages.shouldPrefillCourse({ manualChoice: false, typing: true }), false);
    assert.equal(pages.shouldPrefillCourse({ manualChoice: true, typing: true }), false);
  });

  it("keeps firestore rules backward compatible while allowing courseTag", () => {
    const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
    const helpBlock = rules.match(/function isValidHelpQuestion\(\) \{[\s\S]*?\n    \}/);
    assert.ok(helpBlock);
    assert.match(helpBlock[0], /'courseTag'/);
    assert.match(helpBlock[0], /validOptionalCourseTag\(\)/);
    assert.match(helpBlock[0], /hasAll\(\['uid', 'nickname', 'avatar', 'accentColor', 'text', 'createdAt'\]\)/);
    assert.doesNotMatch(helpBlock[0], /hasAll\(\[[^\]]*courseTag/);
    assert.match(rules, /function validCourseTag\(value\)/);
    assert.match(rules, /value in \['general', 'course-1', 'course-2', 'course-3', 'course-4', 'course-5'\]/);
  });
});
