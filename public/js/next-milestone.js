(function (root) {
  "use strict";

  var VERIFY_HOSTS = [
    "credly.com",
    "www.credly.com",
    "cloudskillsboost.google",
    "www.cloudskillsboost.google",
    "learn.microsoft.com",
    "aws.amazon.com",
    "www.credential.net",
    "verify.skilljar.com"
  ];

  var NEXT_CERTS = {
    "genai-leader": ["gcp-ace", "aws-aip", "azure-ai900"],
    "gcp-ace": ["gcp-pcse", "aws-saa", "azure-ai102"],
    "gcp-pcse": ["aws-scs", "azure-az500", "gcp-ace"],
    "aws-aip": ["aws-saa", "genai-leader", "azure-ai900"],
    "aws-saa": ["aws-scs", "gcp-ace", "azure-ai102"],
    "aws-scs": ["gcp-pcse", "azure-az500", "aws-saa"],
    "azure-ai900": ["azure-ai102", "genai-leader", "aws-aip"],
    "azure-ai102": ["azure-az500", "aws-saa", "gcp-ace"],
    "azure-az500": ["gcp-pcse", "aws-scs", "azure-ai102"],
    "anthropic-claude-101": ["anthropic-api-mcp", "openai-apply-ai", "hf-mcp"],
    "anthropic-api-mcp": ["openai-build-ai", "hf-agents", "xai-agents-foundations"],
    "openai-apply-ai": ["openai-build-ai", "anthropic-claude-101", "genai-leader"],
    "openai-build-ai": ["hf-agents", "anthropic-api-mcp", "xai-agents-foundations"],
    "xai-agents-foundations": ["hf-agents", "openai-build-ai", "anthropic-api-mcp"],
    "hf-agents": ["hf-mcp", "openai-build-ai", "anthropic-api-mcp"],
    "hf-mcp": ["hf-agents", "anthropic-api-mcp", "openai-build-ai"]
  };

  var EXAM_URLS = {
    "genai-leader": "https://cloud.google.com/learn/certification/generative-ai-leader",
    "gcp-ace": "https://cloud.google.com/learn/certification/cloud-engineer",
    "gcp-pcse": "https://cloud.google.com/learn/certification/cloud-security-engineer",
    "aws-aip": "https://aws.amazon.com/certification/certified-ai-practitioner/",
    "aws-saa": "https://aws.amazon.com/certification/certified-solutions-architect-associate/",
    "aws-scs": "https://aws.amazon.com/certification/certified-security-specialty/",
    "azure-ai900": "https://learn.microsoft.com/en-us/credentials/certifications/azure-ai-fundamentals/",
    "azure-ai102": "https://learn.microsoft.com/en-us/credentials/certifications/azure-ai-engineer/",
    "azure-az500": "https://learn.microsoft.com/en-us/credentials/certifications/azure-security-engineer/",
    "anthropic-claude-101": "https://academy.claude.com/courses",
    "anthropic-api-mcp": "https://academy.claude.com/courses",
    "openai-apply-ai": "https://academy.openai.com/",
    "openai-build-ai": "https://academy.openai.com/",
    "xai-agents-foundations": "https://learn.grok.com/catalog",
    "hf-agents": "https://huggingface.co/learn/agents-course",
    "hf-mcp": "https://huggingface.co/learn/mcp-course"
  };

  function parseDate(value) {
    var match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return null;
    var date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    if (Number.isNaN(date.getTime())) return null;
    return date;
  }

  function formatDate(date) {
    if (!date) return "";
    var year = date.getUTCFullYear();
    var month = String(date.getUTCMonth() + 1).padStart(2, "0");
    var day = String(date.getUTCDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
  }

  function addDays(date, days) {
    var next = new Date(date.getTime());
    next.setUTCDate(next.getUTCDate() + days);
    return next;
  }

  function asDate(now) {
    if (now && typeof now.getTime === "function" && !Number.isNaN(now.getTime())) {
      return new Date(now.getTime());
    }
    if (typeof now === "string" || typeof now === "number") {
      var parsed = new Date(now);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return new Date();
  }

  function todayUtc(now) {
    var date = asDate(now);
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  }

  function weekdayShort(date) {
    return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][date.getUTCDay()];
  }

  function monthShort(date) {
    return ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][date.getUTCMonth()];
  }

  function formatDueLabel(dueDate, today) {
    var due = dueDate && typeof dueDate.getTime === "function" ? todayUtc(dueDate) : parseDate(dueDate);
    var now = todayUtc(today);
    if (!due) return "";
    if (formatDate(due) === formatDate(now)) return "Today";
    return "Due " + weekdayShort(due) + ", " + monthShort(due) + " " + due.getUTCDate();
  }

  function parseDurationMinutes(value) {
    var text = String(value || "").toLowerCase();
    if (!text) return 25;
    var hours = 0;
    var minutes = 0;
    var hourMatch = text.match(/(\d+(?:\.\d+)?)\s*h/);
    var minMatch = text.match(/(\d+)\s*m/);
    if (hourMatch) hours = Number(hourMatch[1]);
    if (minMatch) minutes = Number(minMatch[1]);
    var total = Math.round(hours * 60 + minutes);
    return total > 0 ? total : 25;
  }

  function formatEstimate(minutes) {
    var value = Number(minutes) || 25;
    if (value >= 60) {
      var hours = Math.floor(value / 60);
      var rest = value % 60;
      return rest ? "~" + hours + " hr " + rest + " min" : "~" + hours + " hr";
    }
    return "~" + value + " min";
  }

  function weekDueDate(startDate, weekIndex) {
    var start = parseDate(startDate) || parseDate("2026-12-24");
    return addDays(start, (Number(weekIndex) || 0) * 7 + 6);
  }

  function currentWeekIndex(startDate, weekCount, today) {
    var start = parseDate(startDate) || parseDate("2026-12-24");
    var now = todayUtc(today);
    var elapsed = Math.floor((now.getTime() - start.getTime()) / 86400000);
    var index = Math.floor(Math.max(0, elapsed) / 7);
    var max = Math.max(0, (Number(weekCount) || 1) - 1);
    if (index > max) return max;
    return index;
  }

  function flagValue(map, id) {
    return Boolean(map && id && map[id] === true);
  }

  function completedSet(progress, completedIds) {
    var bag = progress || {};
    var set = {};
    function take(map) {
      Object.keys(map || {}).forEach(function (id) {
        if (map[id] === true) set[id] = true;
      });
    }
    take(bag.courses);
    take(bag.parts);
    take(bag.days);
    take(bag.tasks);
    take(bag.mastered);
    if (bag.quiz && bag.quiz.completed) set.quiz = true;
    if (bag.pretest && bag.pretest.completed) set.pretest = true;
    (completedIds || []).forEach(function (id) {
      if (id) set[id] = true;
    });
    return set;
  }

  function lessonStep(lesson, week, weekIndex, startDate) {
    var courseId = lesson.courseId || lesson.id;
    return {
      id: lesson.id || courseId,
      kind: lesson.kind || "course",
      courseId: courseId,
      title: lesson.title || courseId,
      weekId: week.id,
      weekLabel: week.label || ("Week " + (weekIndex + 1)),
      weekIndex: weekIndex,
      url: lesson.url || "",
      minutes: parseDurationMinutes(lesson.duration),
      dueDate: formatDate(weekDueDate(startDate, weekIndex)),
      completeKeys: [lesson.id, courseId].filter(Boolean)
    };
  }

  function taskStep(task, week, weekIndex, startDate, fallbackUrl) {
    var keys = [task.id];
    if (task.kind === "pretest") keys.push("pretest");
    return {
      id: task.id,
      kind: task.kind || "task",
      title: task.title || task.id,
      weekId: week.id,
      weekLabel: week.label || ("Week " + (weekIndex + 1)),
      weekIndex: weekIndex,
      url: task.url || fallbackUrl || "",
      minutes: task.kind === "pretest" ? 20 : (task.kind === "prep-call" ? 60 : 25),
      dueDate: formatDate(weekDueDate(startDate, weekIndex)),
      completeKeys: keys,
      inApp: task.kind === "pretest" ? "pretest" : (task.url ? "" : "plan")
    };
  }

  function flattenFlagshipSteps(courseData, startDate) {
    var weeks = (courseData && courseData.weeks) || [];
    var steps = [];
    weeks.forEach(function (week, weekIndex) {
      (week.tasks || []).forEach(function (task) {
        if (task.kind === "pretest") steps.push(taskStep(task, week, weekIndex, startDate, ""));
      });
      (week.lessons || []).forEach(function (lesson) {
        steps.push(lessonStep(lesson, week, weekIndex, startDate));
      });
      (week.tasks || []).forEach(function (task) {
        if (task.kind !== "pretest") steps.push(taskStep(task, week, weekIndex, startDate, ""));
      });
    });
    return steps;
  }

  function flattenPlanSteps(plan, cert) {
    var weeks = (plan && plan.weeks) || [];
    var startDate = (plan && plan.startDate) || "2026-12-24";
    var fallbackUrl = (cert && (cert.platformUrl || cert.examUrl)) || "";
    var steps = [];
    weeks.forEach(function (week, weekIndex) {
      (week.items || []).forEach(function (item, itemIndex) {
        var id = week.id + "-item-" + (itemIndex + 1);
        steps.push({
          id: id,
          kind: "plan",
          title: item,
          weekId: week.id,
          weekLabel: week.label || ("Week " + (weekIndex + 1)),
          weekIndex: weekIndex,
          url: fallbackUrl,
          minutes: 25,
          dueDate: formatDate(weekDueDate(startDate, weekIndex)),
          completeKeys: [id]
        });
      });
    });
    return steps;
  }

  function isStepComplete(step, done) {
    if (!step) return false;
    return (step.completeKeys || [step.id]).some(function (key) {
      return done[key] === true;
    });
  }

  function firstIncomplete(steps, done, currentStage) {
    var stage = String(currentStage || "");
    var preferred = [];
    var rest = [];
    (steps || []).forEach(function (step) {
      if (isStepComplete(step, done)) return;
      if (stage && stage !== "done" && step.weekId === stage) preferred.push(step);
      else rest.push(step);
    });
    return preferred[0] || rest[0] || null;
  }

  function behindCount(steps, done, today) {
    var now = todayUtc(today);
    var count = 0;
    (steps || []).forEach(function (step) {
      if (isStepComplete(step, done)) return;
      var due = parseDate(step.dueDate);
      if (due && due.getTime() < now.getTime()) count += 1;
    });
    return count;
  }

  function itemsLeftThisWeek(steps, done, weekIndex) {
    var count = 0;
    (steps || []).forEach(function (step) {
      if (step.weekIndex === weekIndex && !isStepComplete(step, done)) count += 1;
    });
    return count;
  }

  function progressPercent(steps, done) {
    var total = (steps || []).length;
    if (!total) return 0;
    var complete = 0;
    steps.forEach(function (step) {
      if (isStepComplete(step, done)) complete += 1;
    });
    return Math.round((complete / total) * 100);
  }

  function allStepsDone(steps, done) {
    return (steps || []).length > 0 && (steps || []).every(function (step) {
      return isStepComplete(step, done);
    });
  }

  function examUrlFor(certId, cert) {
    if (cert && cert.examUrl) return cert.examUrl;
    return EXAM_URLS[certId] || (cert && cert.platformUrl) || "";
  }

  function suggestedNextCertIds(certId) {
    return (NEXT_CERTS[certId] || ["genai-leader", "aws-aip", "azure-ai900"]).filter(function (id) {
      return id !== certId;
    }).slice(0, 3);
  }

  function validateVerifyUrl(value) {
    var raw = String(value || "").trim();
    if (!raw) return { ok: false, reason: "empty" };
    if (/[\s<>"']/.test(raw)) return { ok: false, reason: "invalid" };
    var parsed;
    try {
      parsed = new URL(raw);
    } catch (err) {
      return { ok: false, reason: "invalid" };
    }
    if (parsed.protocol !== "https:") return { ok: false, reason: "https" };
    var host = parsed.hostname.toLowerCase();
    if (VERIFY_HOSTS.indexOf(host) === -1) return { ok: false, reason: "domain" };
    if (!parsed.pathname || parsed.pathname === "/") return { ok: false, reason: "path" };
    if (raw.length > 400) return { ok: false, reason: "size" };
    return { ok: true, url: parsed.toString() };
  }

  function finishStageOf(value) {
    if (value === "cert" || value === "next" || value === "test") return value;
    return "test";
  }

  function computeHubCard(input) {
    var opts = input || {};
    var today = opts.today || new Date();
    if (!opts.signedIn) {
      return {
        state: "signed-out",
        eyebrow: "Your Next Milestone",
        title: "Sign in to see your next milestone",
        primaryLabel: "Sign in with Google",
        primaryAction: "sign-in"
      };
    }
    if (!opts.enrolled) {
      return {
        state: "not-enrolled",
        eyebrow: "Your Next Milestone",
        title: "Your next milestone: join a group",
        primaryLabel: opts.selectedGroupOpen ? "Yes, I'm in" : "Explore open groups",
        primaryAction: opts.selectedGroupOpen ? "enroll" : "explore",
        secondaryLabel: opts.selectedGroupOpen ? "Explore open groups" : "",
        secondaryAction: opts.selectedGroupOpen ? "explore" : ""
      };
    }

    var steps = opts.steps || [];
    var done = completedSet(opts.progress, opts.completedIds);
    var weekCount = opts.weekCount || Math.max.apply(null, steps.map(function (step) { return step.weekIndex + 1; }).concat([1]));
    var weekIndex = currentWeekIndex(opts.startDate, weekCount, today);
    var percent = progressPercent(steps, done);
    var left = itemsLeftThisWeek(steps, done, weekIndex);
    var behind = behindCount(steps, done, today);
    var summary = {
      weekLabel: "Week " + (weekIndex + 1) + " of " + weekCount,
      percent: percent,
      progressText: "Week " + (weekIndex + 1) + " of " + weekCount + " · " + percent + "%",
      itemsLeft: left,
      itemsLeftText: left === 1 ? "1 item left this week" : left + " items left this week",
      behind: behind,
      behindText: behind > 0 ? ("Catch up: " + behind + (behind === 1 ? " step behind" : " steps behind")) : "On track",
      onTrack: behind === 0
    };

    if (!allStepsDone(steps, done)) {
      var next = firstIncomplete(steps, done, opts.currentStage);
      if (!next) {
        return Object.assign({
          state: "all-done",
          eyebrow: "Your Next Milestone",
          title: "Take the practice pre-test",
          primaryLabel: "Take the practice pre-test",
          primaryAction: "pretest"
        }, summary);
      }
      return Object.assign({
        state: "next",
        eyebrow: "Your Next Milestone",
        title: next.title,
        step: next,
        weekLine: next.weekLabel,
        dueLabel: formatDueLabel(next.dueDate, today),
        estimate: formatEstimate(next.minutes),
        primaryLabel: "Start now",
        primaryAction: "start",
        secondaryLabel: "Mark done",
        secondaryAction: "mark-done"
      }, summary);
    }

    var stage = finishStageOf(opts.finishStage);
    var cert = opts.cert || {};
    if (stage === "test") {
      return Object.assign({
        state: "finish-test",
        finishStage: "test",
        eyebrow: "Finish line · Step 1 of 3",
        title: "Take the test",
        detail: (cert.name || "Your certification") + " exam registration and info",
        examUrl: examUrlFor(opts.certId, cert),
        hasPretest: opts.hasPretest === true,
        primaryLabel: "Take the test",
        primaryAction: "exam",
        secondaryLabel: "I took the test",
        secondaryAction: "took-test",
        tertiaryLabel: opts.hasPretest ? "Take the practice pre-test first" : "",
        tertiaryAction: opts.hasPretest ? "pretest" : ""
      }, summary, { percent: 100, progressText: "Week " + weekCount + " of " + weekCount + " · 100%" });
    }
    if (stage === "cert") {
      return Object.assign({
        state: "finish-cert",
        finishStage: "cert",
        eyebrow: "Finish line · Step 2 of 3",
        title: "Add your cert",
        detail: "Paste the public verify link for your badge. No file upload.",
        certId: opts.certId,
        certTitle: cert.name || "",
        primaryLabel: "Add your cert",
        primaryAction: "add-cert"
      }, summary, { percent: 100, progressText: "Week " + weekCount + " of " + weekCount + " · 100%" });
    }
    return Object.assign({
      state: "finish-next",
      finishStage: "next",
      eyebrow: "Finish line · Step 3 of 3",
      title: "Sign up for the next class",
      detail: "Pick a related certification and join an open group.",
      nextCertIds: suggestedNextCertIds(opts.certId),
      primaryLabel: "Browse all groups",
      primaryAction: "explore"
    }, summary, { percent: 100, progressText: "Week " + weekCount + " of " + weekCount + " · 100%" });
  }

  function applyStepCompletion(progress, step) {
    var next = {
      days: Object.assign({}, (progress && progress.days) || {}),
      courses: Object.assign({}, (progress && progress.courses) || {}),
      parts: Object.assign({}, (progress && progress.parts) || {}),
      tasks: Object.assign({}, (progress && progress.tasks) || {}),
      mastered: Object.assign({}, (progress && progress.mastered) || {}),
      quiz: Object.assign({ answers: {}, completed: false, score: 0, total: 0 }, (progress && progress.quiz) || {}),
      pretest: Object.assign({ answers: {}, completed: false, score: 0, total: 0 }, (progress && progress.pretest) || {})
    };
    if (!step) return next;
    if (step.kind === "course" || step.kind === "course-part") {
      if (step.courseId) next.courses[step.courseId] = true;
      if (step.kind === "course-part" && step.id) next.parts[step.id] = true;
      if (step.courseId === "course-5") {
        next.parts["course-5-part-1"] = true;
        next.parts["course-5-part-2"] = true;
      }
    } else if (step.kind === "pretest") {
      next.pretest.completed = true;
      next.tasks[step.id] = true;
    } else if (step.kind === "plan") {
      next.tasks[step.id] = true;
    } else {
      next.tasks[step.id] = true;
    }
    (step.completeKeys || []).forEach(function (key) {
      if (next.courses[key] === true || next.parts[key] === true || next.days[key] === true) return;
      if (key === "pretest") next.pretest.completed = true;
      else if (step.kind === "course") next.courses[key] = true;
      else next.tasks[key] = true;
    });
    return next;
  }

  root.NextMilestone = {
    VERIFY_HOSTS: VERIFY_HOSTS.slice(),
    EXAM_URLS: EXAM_URLS,
    parseDate: parseDate,
    formatDate: formatDate,
    formatDueLabel: formatDueLabel,
    parseDurationMinutes: parseDurationMinutes,
    formatEstimate: formatEstimate,
    weekDueDate: weekDueDate,
    currentWeekIndex: currentWeekIndex,
    flattenFlagshipSteps: flattenFlagshipSteps,
    flattenPlanSteps: flattenPlanSteps,
    completedSet: completedSet,
    isStepComplete: isStepComplete,
    firstIncomplete: firstIncomplete,
    behindCount: behindCount,
    itemsLeftThisWeek: itemsLeftThisWeek,
    progressPercent: progressPercent,
    allStepsDone: allStepsDone,
    examUrlFor: examUrlFor,
    suggestedNextCertIds: suggestedNextCertIds,
    validateVerifyUrl: validateVerifyUrl,
    finishStageOf: finishStageOf,
    computeHubCard: computeHubCard,
    applyStepCompletion: applyStepCompletion
  };
})(typeof window !== "undefined" ? window : globalThis);
