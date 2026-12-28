(function (root) {
  "use strict";

  var PAGES = [
    { id: "overview", hash: "overview", label: "Overview", icon: "overview" },
    { id: "help", hash: "chat-room", label: "Chat Room", icon: "chat" },
    { id: "courses", hash: "courses", label: "Courses", icon: "courses" },
    { id: "study", hash: "study", label: "Study", icon: "study" },
    { id: "plan", hash: "plan", label: "Plan", icon: "plan" },
    { id: "quiz", hash: "quiz", label: "Quiz", icon: "quiz" },
    { id: "domains", hash: "domains", label: "Domains", icon: "domains" },
    { id: "board", hash: "board", label: "Board", icon: "board" },
    { id: "links", hash: "links", label: "Links", icon: "links" }
  ];

  var PAGE_ICONS = {
    overview: '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.5"></rect><rect x="13" y="4" width="7" height="7" rx="1.5"></rect><rect x="4" y="13" width="7" height="7" rx="1.5"></rect><rect x="13" y="13" width="7" height="7" rx="1.5"></rect></svg>',
    chat: '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path d="M5 6h14v9H8l-3 3V6z"></path></svg>',
    courses: '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path d="M5 5h10a3 3 0 0 1 3 3v11H8a3 3 0 0 0-3 3V5z"></path><path d="M8 5v14"></path></svg>',
    study: '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><rect x="5" y="4" width="14" height="16" rx="2"></rect><path d="M8 9h8M8 13h5"></path></svg>',
    plan: '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"></rect><path d="M8 3v4M16 3v4M4 10h16"></path></svg>',
    quiz: '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><circle cx="12" cy="12" r="8"></circle><path d="M9 12l2 2 4-4"></path></svg>',
    domains: '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"></path></svg>',
    board: '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path d="M5 19V9M12 19V5M19 19v-7"></path></svg>',
    links: '<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"></path><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"></path></svg>'
  };

  function iconMarkup(pageId) {
    var page = pageById(pageId);
    var key = page && page.icon ? page.icon : pageId;
    return PAGE_ICONS[key] || PAGE_ICONS.overview;
  }

  var HASH_ALIASES = {
    overview: "overview",
    "chat-room": "help",
    chat: "help",
    help: "help",
    courses: "courses",
    study: "study",
    pretest: "study",
    "pre-test": "study",
    plan: "plan",
    flashcards: "study",
    cards: "study",
    quiz: "quiz",
    domains: "domains",
    board: "board",
    links: "links",
    course: "overview",
    hub: "overview"
  };

  var COURSE_TAGS = ["general", "course-1", "course-2", "course-3", "course-4", "course-5"];

  function normalizeHash(hash) {
    return String(hash || "").replace(/^#/, "").trim().toLowerCase();
  }

  function pageById(id) {
    return PAGES.filter(function (page) { return page.id === id; })[0] || null;
  }

  function studyTabFromHash(hash) {
    var key = normalizeHash(hash);
    if (key === "flashcards" || key === "cards" || key === "study-flashcards") return "cards";
    return "pretest";
  }

  function hashForPage(pageId, studyTab) {
    if (pageId === "cards" || (pageId === "study" && studyTab === "cards")) return "flashcards";
    if (pageId === "pretest" || pageId === "study") return "study";
    var page = pageById(pageId);
    return page ? page.hash : "overview";
  }

  function pageFromHash(hash) {
    var key = normalizeHash(hash);
    if (!key) return null;
    return HASH_ALIASES[key] || null;
  }

  function isLandingHash(hash) {
    var key = normalizeHash(hash);
    return key === "home" || key === "landing";
  }

  function isHubHash(hash) {
    return Boolean(pageFromHash(hash));
  }

  function isIgnorableHash(hash) {
    var key = normalizeHash(hash);
    return key === "main" || key === "landing-main" || key === "privacy-main";
  }

  function isCourseTag(value) {
    return COURSE_TAGS.indexOf(String(value || "")) !== -1;
  }

  function inferCourseTag(post) {
    var item = post || {};
    if (isCourseTag(item.courseTag)) return item.courseTag;
    var topic = String(item.topic || item.week || "").trim().toLowerCase();
    if (!topic) return "general";
    if (topic === "general" || topic === "general question") return "general";
    var numbered = topic.match(/(?:course|week)\s*([1-5])\b/) || topic.match(/^([1-5])$/);
    if (numbered) return "course-" + numbered[1];
    var dashed = topic.match(/course-([1-5])/);
    if (dashed) return "course-" + dashed[1];
    return "general";
  }

  function defaultCourseTag(progress, courses) {
    var bag = progress || {};
    var list = courses || [];
    var next = "";
    list.some(function (course) {
      if (bag.courses && bag.courses[course.id] === true) return false;
      next = course.id;
      return true;
    });
    if (next && isCourseTag(next)) return next;
    if (list.length && list.every(function (course) { return bag.courses && bag.courses[course.id] === true; })) {
      return "general";
    }
    return list[0] && isCourseTag(list[0].id) ? list[0].id : "course-1";
  }

  function postSearchText(post) {
    var item = post || {};
    var parts = [item.title || "", item.text || item.body || "", item.topic || ""];
    (item.replies || []).forEach(function (reply) {
      parts.push(reply.text || reply.body || "");
    });
    return parts.join(" ").toLowerCase();
  }

  function isUnanswered(post) {
    return !post || !post.replies || post.replies.length === 0;
  }

  function timestampValue(value) {
    if (!value) return 0;
    if (typeof value === "number") return value;
    if (typeof value.toMillis === "function") return value.toMillis();
    if (value.seconds) return value.seconds * 1000;
    var parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  function filterHelpPosts(posts, options) {
    var opts = options || {};
    var course = opts.course || "all";
    var unanswered = opts.unanswered === true;
    var query = String(opts.query || "").trim().toLowerCase();
    return (posts || []).filter(function (post) {
      if (course !== "all" && inferCourseTag(post) !== course) return false;
      if (unanswered && !isUnanswered(post)) return false;
      if (query && postSearchText(post).indexOf(query) === -1) return false;
      return true;
    });
  }

  function sortHelpPosts(posts, sortId) {
    var list = (posts || []).slice();
    var mode = sortId || "newest";
    list.sort(function (a, b) {
      if (mode === "oldest") return timestampValue(a.createdAt) - timestampValue(b.createdAt);
      if (mode === "replies") {
        var replyDiff = ((b.replies && b.replies.length) || 0) - ((a.replies && a.replies.length) || 0);
        if (replyDiff) return replyDiff;
      }
      return timestampValue(b.createdAt) - timestampValue(a.createdAt);
    });
    return list;
  }

  function visibleHelpPosts(posts, options) {
    var opts = options || {};
    return sortHelpPosts(filterHelpPosts(posts, opts), opts.sort || "newest");
  }

  function shouldPrefillCourse(state) {
    var info = state || {};
    if (info.manualChoice) return false;
    if (info.typing) return false;
    return true;
  }

  root.HubPages = {
    PAGES: PAGES,
    PAGE_ICONS: PAGE_ICONS,
    iconMarkup: iconMarkup,
    COURSE_TAGS: COURSE_TAGS,
    hashForPage: hashForPage,
    pageFromHash: pageFromHash,
    studyTabFromHash: studyTabFromHash,
    isLandingHash: isLandingHash,
    isHubHash: isHubHash,
    isIgnorableHash: isIgnorableHash,
    isCourseTag: isCourseTag,
    inferCourseTag: inferCourseTag,
    defaultCourseTag: defaultCourseTag,
    filterHelpPosts: filterHelpPosts,
    sortHelpPosts: sortHelpPosts,
    visibleHelpPosts: visibleHelpPosts,
    shouldPrefillCourse: shouldPrefillCourse,
    isUnanswered: isUnanswered
  };
})(typeof window !== "undefined" ? window : globalThis);
