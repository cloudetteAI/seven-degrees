(function (root) {
  "use strict";

  var PACE_KEY = "studyGroup.pace.v1";
  var COMMIT_KEY = "studyGroup.commit.v1";
  var PRETEST_NOTE = "Written for our study group based on Google's official exam domains and scored locally in your browser—not an official Google exam.";
  var COACH_QUOTES = [
    "Champions keep showing up, one practice at a time.",
    "Small daily reps beat a perfect plan you never start.",
    "Stay with the next drill. That's how the game is won.",
    "You don't have to be perfect. You have to keep moving.",
    "The team that reviews together finishes stronger.",
    "Protect the basics, then take the next shot.",
    "Hard weeks build the habits that carry you through exam day.",
    "Trust the work you already put in, then do today's work."
  ];
  var ZOOM_OPTIONS = [
    "Study Zoom #1: early January, in two weeks (2-week pace)",
    "Study Zoom #2: end of January (4-week pace)"
  ];

  function data() {
    return root.COURSE_DATA || {};
  }

  function paces() {
    return data().paces || {};
  }

  function readPace() {
    try {
      var saved = localStorage.getItem(PACE_KEY);
      if (saved === "4-week" || saved === "2-week") return saved;
    } catch (err) {}
    return "2-week";
  }

  function writePace(paceId) {
    try { localStorage.setItem(PACE_KEY, paceId); } catch (err) {}
  }

  function currentPace() {
    var all = paces();
    return all[readPace()] || all["2-week"] || null;
  }

  function applyPace(paceId) {
    var course = data();
    var pace = paces()[paceId] || paces()["2-week"];
    if (!course || !pace) return pace;
    course.weeks = pace.weeks;
    course.meta.subtitle = pace.subtitle;
    course.meta.paceId = pace.id;
    course.overview.studyHours = pace.studyHours;
    course.overview.prepCall = pace.prepCall;
    return pace;
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        var value = attrs[key];
        if (value == null || value === false) return;
        if (key === "className") node.className = value;
        else if (key === "text") node.textContent = value;
        else node.setAttribute(key, value === true ? "" : String(value));
      });
    }
    (children || []).forEach(function (child) {
      if (child == null) return;
      node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    });
    return node;
  }

  function siteUrl() {
    var path = window.location.pathname.replace(/index\.html$/i, "");
    return window.location.origin + path.replace(/\/?$/, "/");
  }

  function courseLinks() {
    return (data().courses || []).map(function (course) {
      return "Course " + course.number + ": " + course.title + " (" + course.duration + ") — " + course.url;
    });
  }

  function planLines(pace) {
    var lines = [
      "7 Degrees: AI Study Groups",
      "Currently studying for: Google Cloud Generative AI Leader",
      "Selected pace: " + pace.label + " (" + pace.hoursLabel + ")",
      "Kickoff: December 24, 2026",
      "",
      "Study Group Practice Pre-Test",
      PRETEST_NOTE,
      "",
      "Schedule"
    ];
    (Array.isArray(pace.weeks) ? pace.weeks : []).forEach(function (week) {
      lines.push(week.label + ": " + week.title);
      lines.push("  " + (week.summary || week.skillsLabel || ""));
    });
    lines.push("");
    lines.push("Study Zoom options");
    ZOOM_OPTIONS.forEach(function (item) { lines.push("- " + item); });
    lines.push("Your selected pace uses: " + (pace.prepCall && pace.prepCall.title ? pace.prepCall.title : "Study Zoom"));
    lines.push("");
    lines.push("Google Skills path: " + ((data().skills && data().skills.pathUrl) || "https://www.skills.google/paths/1951"));
    courseLinks().forEach(function (line) { lines.push(line); });
    lines.push("Official certification page: " + ((data().overview && data().overview.certificationUrl) || "https://cloud.google.com/learn/certification/generative-ai-leader"));
    lines.push("Study group site: " + siteUrl());
    return lines;
  }

  function planText(pace) {
    return planLines(pace || currentPace()).join("\n");
  }

  function randomCoachQuote() {
    return COACH_QUOTES[Math.floor(Math.random() * COACH_QUOTES.length)];
  }

  function emailPlanBody(pace, quote) {
    return [
      quote || randomCoachQuote(),
      "",
      "Study AI, cloud & tech certs together.",
      "",
      planText(pace),
      "",
      "Want to stop weekly reminders? Reply to this email and we'll take you off the list.",
      "",
      "Six degrees separate us. The seventh is the one where we learn together."
    ].join("\n");
  }

  function reminderEmailBody(pace, quote) {
    return [
      "Your weekly 7 Degrees reminder.",
      "",
      "Study AI, cloud & tech certs together.",
      "",
      quote || randomCoachQuote(),
      "",
      planText(pace),
      "",
      "Want to stop these emails? Reply and we'll take you off the list.",
      "",
      "Six degrees separate us. The seventh is the one where we learn together."
    ].join("\n");
  }

  function icsEscape(value) {
    return String(value || "")
      .replace(/\\/g, "\\\\")
      .replace(/\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");
  }

  function icsEvent(uid, start, end, title, description) {
    return [
      "BEGIN:VEVENT",
      "UID:" + uid,
      "DTSTAMP:20261224T000000Z",
      "DTSTART;VALUE=DATE:" + start,
      "DTEND;VALUE=DATE:" + end,
      "SUMMARY:" + icsEscape(title),
      "DESCRIPTION:" + icsEscape(description),
      "END:VEVENT"
    ].join("\r\n");
  }

  function planIcs(pace) {
    pace = pace || currentPace();
    var events = [];
    (pace.calendar.weeks || []).forEach(function (week, index) {
      events.push(icsEvent(
        "ai-study-group-" + pace.id + "-week-" + (index + 1) + "@local",
        week.start,
        week.end,
        week.title,
        planText(pace)
      ));
    });
    if (pace.calendar.zoom) {
      events.push(icsEvent(
        "ai-study-group-" + pace.id + "-zoom@local",
        pace.calendar.zoom.start,
        pace.calendar.zoom.end,
        pace.calendar.zoom.title,
        ZOOM_OPTIONS.join("\n")
      ));
    }
    return [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//7 Degrees: AI Study Groups//Plan//EN",
      "CALSCALE:GREGORIAN",
      events.join("\r\n"),
      "END:VCALENDAR",
      ""
    ].join("\r\n");
  }

  function downloadFile(filename, content, type) {
    var blob = new Blob([content], { type: type });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () { URL.revokeObjectURL(url); }, 500);
  }

  function looksLikeEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function setFeedback(message) {
    document.querySelectorAll("[data-pace-feedback]").forEach(function (node) {
      node.textContent = message || "";
    });
  }

  function normalizeEmail(value) {
    return String(value || "").trim().toLowerCase();
  }

  function readCommitState() {
    try {
      var raw = localStorage.getItem(COMMIT_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      if (!parsed || typeof parsed !== "object") return { status: "prompt" };
      if (parsed.status === "form" || parsed.status === "done" || parsed.status === "dismissed") return parsed;
    } catch (err) {}
    return { status: "prompt" };
  }

  function writeCommitState(next) {
    try { localStorage.setItem(COMMIT_KEY, JSON.stringify(next || { status: "prompt" })); } catch (err) {}
  }

  function setCommitFeedback(message) {
    document.querySelectorAll("[data-commit-feedback]").forEach(function (node) {
      node.textContent = message || "";
    });
  }

  function commitEmailValue(rootNode) {
    var input = rootNode ? rootNode.querySelector(".commit-email") : document.querySelector(".commit-email");
    return input ? normalizeEmail(input.value) : "";
  }

  function mailtoHref(email, pace, quote) {
    return "mailto:" + (email ? encodeURIComponent(email) : "") +
      "?subject=" + encodeURIComponent("My 7 Degrees plan · " + pace.label) +
      "&body=" + encodeURIComponent(emailPlanBody(pace, quote));
  }

  function prefillCommitEmail() {
    var platform = root.StudyPlatform;
    var sessionEmail = platform && typeof platform.sessionEmail === "function" ? platform.sessionEmail() : "";
    if (!sessionEmail) return;
    document.querySelectorAll(".commit-email").forEach(function (input) {
      if (!input.value) input.value = sessionEmail;
    });
  }

  function renderCommitCards() {
    var state = readCommitState();
    var pace = selectedCommitPace() || currentPace();
    if (!pace) return;
    var enrolled = Boolean(root.StudyGroupsUi && typeof root.StudyGroupsUi.isMemberOf === "function" && root.StudyGroupsUi.isMemberOf(root.StudyGroupsUi.activeGroupId && root.StudyGroupsUi.activeGroupId()));
    var status = enrolled ? "done" : (state.status === "dismissed" ? "dismissed" : (state.status === "form" ? "form" : "prompt"));
    document.querySelectorAll("[data-commit-root]").forEach(function (card) {
      var prompt = card.querySelector("[data-commit-prompt]");
      var form = card.querySelector("[data-commit-form]");
      var done = card.querySelector("[data-commit-done]");
      var note = card.querySelector("[data-commit-note]");
      if (prompt) prompt.hidden = status !== "prompt";
      if (form) form.hidden = status !== "form";
      if (done) done.hidden = status !== "done";
      if (note) note.hidden = status !== "dismissed";
      card.querySelectorAll("[data-commit-pace-label]").forEach(function (node) {
        node.textContent = pace.label;
      });
      var paceRow = card.querySelector("[data-commit-paces]");
      if (paceRow) {
        while (paceRow.firstChild) paceRow.removeChild(paceRow.firstChild);
        groupPaceChoices().forEach(function (choice) {
          var button = document.createElement("button");
          button.type = "button";
          button.className = "btn btn-ghost pace-choice" + (choice.id === pace.id ? " is-selected" : "");
          button.setAttribute("data-commit-pace", choice.id);
          button.setAttribute("aria-pressed", choice.id === pace.id ? "true" : "false");
          button.textContent = choice.label + (choice.hoursLabel ? " (" + choice.hoursLabel + ")" : "");
          paceRow.appendChild(button);
        });
      }
      if (status === "done") {
        var copy = card.querySelector("[data-commit-done-copy]");
        if (copy) {
          copy.textContent = "You're on the " + pace.label + ". Your study plan is ready. Open the email button if you want to send it from your mail app.";
        }
        var mail = card.querySelector("[data-commit-mailto]");
        var sessionEmail = root.StudyPlatform && typeof root.StudyPlatform.sessionEmail === "function" ? root.StudyPlatform.sessionEmail() : "";
        var mailPace = (pace && pace.weeks) ? pace : (currentPace() || pace);
        if (mail) mail.setAttribute("href", mailtoHref(sessionEmail || "", mailPace, state.quote));
        var leave = card.querySelector("[data-commit-leave]");
        if (leave) leave.hidden = !enrolled;
      }
    });
  }

  function groupPaceChoices() {
    var groupsUi = root.StudyGroupsUi;
    var catalog = root.CertCatalog;
    var group = groupsUi && groupsUi.state && (groupsUi.state.activeGroup || null);
    if (catalog && group && group.certId && typeof catalog.pacesForCert === "function") {
      return catalog.pacesForCert(group.certId);
    }
    return [
      { id: "2-week", label: "2-Week Pace", hoursLabel: "~4 hrs/week" },
      { id: "4-week", label: "4-Week Pace", hoursLabel: "~2 hrs/week" }
    ];
  }

  function selectedCommitPace() {
    var choices = groupPaceChoices();
    var current = currentPace();
    var match = choices.filter(function (pace) { return current && pace.id === current.id; })[0];
    if (match) return match;
    if (root.StudyGroupsUi && root.StudyGroupsUi.state && root.StudyGroupsUi.state.selectedPace) {
      var picked = choices.filter(function (pace) { return pace.id === root.StudyGroupsUi.state.selectedPace; })[0];
      if (picked) return picked;
    }
    return choices[0] || currentPace();
  }

  function showCommitForm() {
    writeCommitState({ status: "form" });
    renderCommitCards();
  }

  function dismissCommit() {
    writeCommitState({ status: "dismissed" });
    renderCommitCards();
  }

  async function waitForFirebase() {
    if (root.StudyFirebaseReady) {
      try { await root.StudyFirebaseReady; } catch (err) {}
    }
    return root.StudyFirebase || null;
  }

  async function submitCommit() {
    var platform = root.StudyPlatform;
    var demo = false;
    try { demo = /(?:\?|&)demo=1(?:&|$)/.test(String((root.location && root.location.search) || "")); } catch (err) { demo = false; }
    if (!demo && (!platform || typeof platform.isSignedIn !== "function" || !platform.isSignedIn())) {
      setCommitFeedback("Sign in with Google to enroll and save your study plan.");
      if (platform && typeof platform.requestSignIn === "function") {
        try { await platform.requestSignIn(); } catch (err) {}
      }
      return;
    }
    var pace = selectedCommitPace() || currentPace();
    var quote = randomCoachQuote();
    setCommitFeedback("Enrolling you in this study group…");
    try {
      await waitForFirebase();
      if (!root.StudyGroupsUi || typeof root.StudyGroupsUi.enrollInGroup !== "function") {
        throw new Error("unavailable");
      }
      var groupId = root.StudyGroupsUi.activeGroupId ? root.StudyGroupsUi.activeGroupId() : "";
      await root.StudyGroupsUi.enrollInGroup(groupId, pace && pace.id);
      writeCommitState({ status: "done", pace: pace && pace.id, quote: quote, groupId: groupId });
      renderCommitCards();
      setCommitFeedback("");
    } catch (err) {
      var message = err && err.message;
      if (message === "sign-in required") {
        setCommitFeedback("Sign in with Google to enroll and save your study plan.");
      } else if (message === "verified email required") {
        setCommitFeedback("Verify your Google email before enrolling.");
      } else if (message === "full") {
        setCommitFeedback("This group is full.");
      } else {
        setCommitFeedback("Could not enroll in this study group. Try again in a moment.");
      }
    }
  }

  function syncCommitEmail(source) {
    var value = source ? source.value : "";
    setCommitFeedback("");
    document.querySelectorAll(".commit-email").forEach(function (input) {
      if (input !== source) input.value = value;
    });
    var state = readCommitState();
    if (state.status === "form") {
      state.email = normalizeEmail(value);
      writeCommitState(state);
    }
  }

  function resetCommit() {
    try { localStorage.removeItem(COMMIT_KEY); } catch (err) {}
    renderCommitCards();
    setCommitFeedback("");
  }

  async function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return;
      } catch (err) {}
    }
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.className = "offscreen-copy";
    document.body.appendChild(area);
    area.select();
    var copied = document.execCommand("copy");
    document.body.removeChild(area);
    if (!copied) throw new Error("copy failed");
  }

  function renderPlanCards() {
    var pace = currentPace();
    document.querySelectorAll("[data-plan-grid]").forEach(function (grid) {
      while (grid.firstChild) grid.removeChild(grid.firstChild);
      (Array.isArray(pace.weeks) ? pace.weeks : []).forEach(function (week) {
        var items = [];
        if (week.id === "week-1") items.push("Study Group Practice Pre-Test · 20m");
        items.push(week.skillsLabel);
        if (week.id === "week-1" && pace.id === "2-week") items.push("Domain review and practice");
        if (week.id === "week-2" && pace.id === "2-week") {
          items.push("Practice quizzes and flashcards for weak areas");
          items.push("Study Zoom #1 · early January");
        }
        if (week.id === "week-2" && pace.id === "4-week") items.push("Domain review and flashcards");
        if (week.id === "week-3") items.push("Practice quizzes");
        if (week.id === "week-4") {
          items.push("Weak-area drills");
          items.push("Study Zoom #2 · end of January");
        }
        var list = el("ul", { className: "hours-list" });
        items.forEach(function (item) {
          list.appendChild(el("li", { text: item }));
        });
        grid.appendChild(el("article", { className: "overview-card" }, [
          el("p", { className: "section-kicker", text: week.label }),
          el("h3", { text: week.title }),
          list
        ]));
      });
    });
  }

  function syncCopy() {
    var pace = currentPace();
    document.querySelectorAll("[data-pace-lead]").forEach(function (node) {
      node.textContent = pace.heroLead;
    });
    document.querySelectorAll("[data-pace-plan-copy]").forEach(function (node) {
      node.textContent = pace.planCopy;
    });
    document.querySelectorAll("[data-pace-kicker]").forEach(function (node) {
      node.textContent = pace.label + " · " + pace.hoursLabel + " · Kickoff December 24, 2026";
    });
    document.querySelectorAll("[data-pace-choice]").forEach(function (button) {
      var selected = button.getAttribute("data-pace-choice") === pace.id;
      button.setAttribute("aria-pressed", selected ? "true" : "false");
      button.classList.toggle("is-selected", selected);
    });
    renderPlanCards();
    renderCommitCards();
  }

  function refreshPaceUi() {
    applyPace(readPace());
    syncCopy();
    if (root.CourseApp && typeof root.CourseApp.applyPace === "function") {
      root.CourseApp.applyPace();
    }
  }

  function selectPace(paceId, options) {
    if (paceId !== "2-week" && paceId !== "4-week") return;
    writePace(paceId);
    refreshPaceUi();
    if (!(options && options.persist === false) && root.StudyPlatform && typeof root.StudyPlatform.onPaceChange === "function") {
      root.StudyPlatform.onPaceChange();
    }
    if (!(options && options.quiet)) {
      setFeedback(currentPace().label + " is selected.");
    }
  }

  function restorePace(paceId) {
    selectPace(paceId, { persist: false, quiet: true });
  }

  function resetPace() {
    try { localStorage.removeItem(PACE_KEY); } catch (err) {}
    refreshPaceUi();
    setFeedback("");
  }

  async function copyPlan() {
    try {
      await copyText(planText());
      setFeedback("Study plan copied.");
    } catch (err) {
      setFeedback("Could not copy the study plan.");
    }
  }

  function downloadTxt() {
    var pace = currentPace();
    downloadFile("ai-study-group-" + pace.id + "-plan.txt", planText(pace), "text/plain;charset=utf-8");
    setFeedback("Plan downloaded as a text file.");
  }

  function downloadIcs() {
    var pace = currentPace();
    downloadFile("ai-study-group-" + pace.id + "-plan.ics", planIcs(pace), "text/calendar;charset=utf-8");
    setFeedback("Calendar file downloaded. Weekly study blocks start December 24, 2026.");
  }

  function onClick(event) {
    var paceButton = event.target.closest("[data-pace-choice]");
    if (paceButton) {
      selectPace(paceButton.getAttribute("data-pace-choice"));
      return;
    }
    var commitPace = event.target.closest("[data-commit-pace]");
    if (commitPace) {
      if (root.StudyGroupsUi && root.StudyGroupsUi.state) {
        root.StudyGroupsUi.state.selectedPace = commitPace.getAttribute("data-commit-pace");
      }
      renderCommitCards();
      return;
    }
    var commitButton = event.target.closest("[data-commit-action]");
    if (commitButton) {
      var commitAction = commitButton.getAttribute("data-commit-action");
      if (commitAction === "yes") submitCommit();
      if (commitAction === "not-yet") dismissCommit();
      if (commitAction === "leave" && root.StudyGroupsUi && typeof root.StudyGroupsUi.requestLeave === "function") {
        root.StudyGroupsUi.requestLeave(root.StudyGroupsUi.activeGroupId && root.StudyGroupsUi.activeGroupId());
      }
      return;
    }
    var actionNode = event.target.closest("[data-pace-action]");
    if (!actionNode) return;
    var action = actionNode.getAttribute("data-pace-action");
    if (action === "copy-plan") copyPlan();
    if (action === "download-txt") downloadTxt();
    if (action === "download-ics") downloadIcs();
  }

  function onSubmit(event) {
    var form = event.target.closest("[data-commit-form]");
    if (!form) return;
    event.preventDefault();
    submitCommit();
  }

  function onInput(event) {
    var input = event.target.closest(".commit-email");
    if (!input) return;
    syncCommitEmail(input);
  }

  function boot() {
    applyPace(readPace());
    syncCopy();
    document.addEventListener("click", onClick);
    document.addEventListener("submit", onSubmit);
    document.addEventListener("input", onInput);
  }

  applyPace(readPace());

  root.StudyPace = {
    boot: boot,
    current: currentPace,
    apply: function () { return applyPace(readPace()); },
    restore: restorePace,
    reset: resetPace,
    resetCommit: resetCommit,
    syncCommit: renderCommitCards,
    read: readPace,
    planText: planText,
    emailPlanBody: emailPlanBody,
    reminderEmailBody: reminderEmailBody,
    coachQuotes: COACH_QUOTES.slice(),
    pretestNote: PRETEST_NOTE
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window);
