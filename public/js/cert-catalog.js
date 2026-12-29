(function (root) {
  "use strict";

  var PROVIDERS = [
    {
      id: "google-cloud",
      name: "Google Cloud",
      platformName: "Google Cloud Skills Boost",
      platformUrl: "https://www.cloudskillsboost.google/"
    },
    {
      id: "aws",
      name: "AWS",
      platformName: "AWS Skill Builder",
      platformUrl: "https://skillbuilder.aws/"
    },
    {
      id: "azure",
      name: "Microsoft Azure",
      platformName: "Microsoft Learn",
      platformUrl: "https://learn.microsoft.com/en-us/training/"
    },
    {
      id: "anthropic",
      name: "Anthropic",
      platformName: "Claude Academy",
      platformUrl: "https://academy.claude.com/"
    },
    {
      id: "openai",
      name: "OpenAI",
      platformName: "OpenAI Academy",
      platformUrl: "https://academy.openai.com/"
    },
    {
      id: "xai",
      name: "xAI",
      platformName: "Grok University",
      platformUrl: "https://learn.grok.com/catalog"
    },
    {
      id: "huggingface",
      name: "Hugging Face",
      platformName: "Hugging Face Learn",
      platformUrl: "https://huggingface.co/learn"
    }
  ];

  var PACE_DEFS = {
    "2-week": { id: "2-week", weeks: 2, days: 14, label: "2-Week Pace", hoursLabel: "~4 hrs/week" },
    "4-week": { id: "4-week", weeks: 4, days: 28, label: "4-Week Pace", hoursLabel: "~2 hrs/week" },
    "6-week": { id: "6-week", weeks: 6, days: 42, label: "6-Week Pace", hoursLabel: "~3 hrs/week" },
    "8-week": { id: "8-week", weeks: 8, days: 56, label: "8-Week Pace", hoursLabel: "~2.5 hrs/week" },
    "12-week": { id: "12-week", weeks: 12, days: 90, label: "90-Day Pace", hoursLabel: "~2 hrs/week" }
  };

  var LEVEL_PACES = {
    Foundational: ["2-week", "4-week"],
    Associate: ["4-week", "6-week"],
    Intermediate: ["4-week", "6-week"],
    Professional: ["6-week", "8-week", "12-week"],
    Specialty: ["6-week", "8-week", "12-week"]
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

  var CERTS = [
    cert("genai-leader", "google-cloud", "Generative AI Leader", "Foundational", "Google Cloud generative AI strategy, responsible use, and Google Cloud AI products."),
    cert("gcp-ace", "google-cloud", "Associate Cloud Engineer", "Associate", "Deploy, monitor, and operate workloads on Google Cloud."),
    cert("gcp-pcse", "google-cloud", "Professional Cloud Security Engineer", "Professional", "Design and implement secure Google Cloud infrastructure."),
    cert("aws-aip", "aws", "AWS Certified AI Practitioner", "Foundational", "Foundational AI, ML, and generative AI concepts on AWS."),
    cert("aws-saa", "aws", "AWS Certified Solutions Architect – Associate", "Associate", "Design resilient, high-performing AWS architectures."),
    cert("aws-scs", "aws", "AWS Certified Security – Specialty", "Specialty", "Secure AWS workloads, data, and identities."),
    cert("azure-ai900", "azure", "Azure AI Fundamentals (AI-900)", "Foundational", "Core AI and Azure AI services concepts."),
    cert("azure-ai102", "azure", "Azure AI Engineer Associate (AI-102)", "Associate", "Build, manage, and deploy Azure AI solutions."),
    cert("azure-az500", "azure", "Azure Security Engineer Associate (AZ-500)", "Professional", "Implement Azure security controls and threat protection."),
    cert("anthropic-claude-101", "anthropic", "Claude 101 & AI Fluency", "Foundational", "Claude basics and practical AI fluency."),
    cert("anthropic-api-mcp", "anthropic", "Building with the Claude API & MCP", "Intermediate", "Build apps with the Claude API and Model Context Protocol."),
    cert("openai-apply-ai", "openai", "Apply AI at Work (AI Foundations)", "Foundational", "Use AI tools productively and safely at work."),
    cert("openai-build-ai", "openai", "Build with AI: Agents, API & Codex", "Intermediate", "Build agents and apps with OpenAI APIs and Codex."),
    cert("xai-agents-foundations", "xai", "AI Agents & Grok Build Foundations", "Foundational", "Foundations for AI agents and Grok Build."),
    cert("hf-agents", "huggingface", "Hugging Face AI Agents Course", "Intermediate", "Build and evaluate AI agents with Hugging Face tools."),
    cert("hf-mcp", "huggingface", "Model Context Protocol (MCP) Course", "Foundational", "Connect models to tools and data with MCP.")
  ];

  function cert(id, providerId, name, level, summary) {
    var provider = providerById(providerId);
    return {
      id: id,
      providerId: providerId,
      provider: provider ? provider.name : providerId,
      name: name,
      level: level,
      summary: summary,
      paces: (LEVEL_PACES[level] || LEVEL_PACES.Foundational).slice(),
      platformName: provider ? provider.platformName : "",
      platformUrl: provider ? provider.platformUrl : "",
      examUrl: EXAM_URLS[id] || (provider ? provider.platformUrl : "")
    };
  }

  function providerById(id) {
    return PROVIDERS.filter(function (item) { return item.id === id; })[0] || null;
  }

  function getCert(certId) {
    return CERTS.filter(function (item) { return item.id === certId; })[0] || null;
  }

  function isValidCertId(certId) {
    return Boolean(getCert(certId));
  }

  function certIds() {
    return CERTS.map(function (item) { return item.id; });
  }

  function pacesForCert(certId) {
    var item = getCert(certId);
    if (!item) return [];
    return item.paces.map(function (paceId) { return PACE_DEFS[paceId]; }).filter(Boolean);
  }

  function getPace(paceId) {
    return PACE_DEFS[paceId] || null;
  }

  function isPaceAllowed(certId, paceId) {
    var item = getCert(certId);
    return Boolean(item && item.paces.indexOf(paceId) !== -1);
  }

  function defaultPace(certId) {
    var item = getCert(certId);
    return item && item.paces[0] ? item.paces[0] : "2-week";
  }

  function parseDate(value) {
    var match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return null;
    var date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    if (Number.isNaN(date.getTime())) return null;
    return date;
  }

  function formatDate(date) {
    var year = date.getUTCFullYear();
    var month = String(date.getUTCMonth() + 1).padStart(2, "0");
    var day = String(date.getUTCDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
  }

  function icsDate(date) {
    return formatDate(date).replace(/-/g, "");
  }

  function addDays(date, days) {
    var next = new Date(date.getTime());
    next.setUTCDate(next.getUTCDate() + days);
    return next;
  }

  function weekTitle(certItem, weekIndex, weekCount) {
    if (weekIndex === 0) return "Foundations and setup";
    if (weekIndex === weekCount - 1) return "Review, practice, and exam readiness";
    if (weekIndex === Math.floor(weekCount / 2)) return "Core skills and guided practice";
    return "Build depth on " + certItem.name;
  }

  function weekSummary(certItem, weekIndex, weekCount) {
    var platform = certItem.platformName || "the official free learning platform";
    if (weekIndex === 0) {
      return "Open " + platform + ", set up your study rhythm, and cover the first official modules.";
    }
    if (weekIndex === weekCount - 1) {
      return "Review weak areas, take practice questions, and decide whether you are ready to sit the exam.";
    }
    return "Continue the official " + certItem.name + " path on " + platform + " and capture notes for the group.";
  }

  function firstSundayOnOrAfter(date) {
    var day = date.getUTCDay();
    var delta = (7 - day) % 7;
    return addDays(date, delta);
  }

  function biweeklySundays(startDate, weekCount) {
    var start = parseDate(startDate);
    if (!start) return [];
    var end = addDays(start, weekCount * 7);
    var cursor = firstSundayOnOrAfter(start);
    var dates = [];
    while (cursor.getTime() < end.getTime()) {
      dates.push(formatDate(cursor));
      cursor = addDays(cursor, 14);
    }
    return dates;
  }

  function zonedLocalToUtcStamp(dateStr, timeStr, timeZone) {
    var dateMatch = String(dateStr || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    var timeMatch = String(timeStr || "").match(/^([01]\d|2[0-3]):([0-5]\d)$/);
    if (!dateMatch || !timeMatch) return "";
    var year = Number(dateMatch[1]);
    var month = Number(dateMatch[2]);
    var day = Number(dateMatch[3]);
    var hour = Number(timeMatch[1]);
    var minute = Number(timeMatch[2]);
    var utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0);
    var formatter;
    try {
      formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: timeZone || "UTC",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23"
      });
    } catch (err) {
      formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: "UTC",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23"
      });
    }
    function partsOf(ms) {
      var bag = {};
      formatter.formatToParts(new Date(ms)).forEach(function (part) {
        if (part.type !== "literal") bag[part.type] = part.value;
      });
      return bag;
    }
    var shown = partsOf(utcGuess);
    var shownUtc = Date.UTC(
      Number(shown.year),
      Number(shown.month) - 1,
      Number(shown.day),
      Number(shown.hour),
      Number(shown.minute),
      Number(shown.second || 0)
    );
    var offset = shownUtc - utcGuess;
    var actual = utcGuess - offset;
    var check = partsOf(actual);
    var checkUtc = Date.UTC(
      Number(check.year),
      Number(check.month) - 1,
      Number(check.day),
      Number(check.hour),
      Number(check.minute),
      Number(check.second || 0)
    );
    actual -= (checkUtc - Date.UTC(year, month - 1, day, hour, minute, 0));
    var stamp = new Date(actual);
    return stamp.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  }

  function formatCallInZone(dateStr, timeStr, fromZone, toZone) {
    var stamp = zonedLocalToUtcStamp(dateStr, timeStr, fromZone);
    if (!stamp) return "";
    var iso = stamp.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/, "$1-$2-$3T$4:$5:$6Z");
    try {
      return new Intl.DateTimeFormat(undefined, {
        timeZone: toZone || undefined,
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit"
      }).format(new Date(iso));
    } catch (err) {
      return dateStr + " " + timeStr;
    }
  }

  function buildStudyPlan(options) {
    var opts = options || {};
    var certItem = getCert(opts.certId);
    var pace = getPace(opts.paceId) || getPace(defaultPace(opts.certId));
    if (!certItem || !pace || !isPaceAllowed(certItem.id, pace.id)) return null;
    var start = parseDate(opts.startDate) || parseDate("2026-12-24");
    var weeks = [];
    var calendarWeeks = [];
    for (var i = 0; i < pace.weeks; i += 1) {
      var weekStart = addDays(start, i * 7);
      var weekEnd = addDays(weekStart, 7);
      var title = weekTitle(certItem, i, pace.weeks);
      var summary = weekSummary(certItem, i, pace.weeks);
      weeks.push({
        id: "week-" + (i + 1),
        label: "Week " + (i + 1),
        title: title,
        summary: summary,
        items: [
          summary,
          "Study on " + certItem.platformName,
          i === pace.weeks - 1 ? "Practice questions and weak-area review" : "Notes and questions for the group"
        ]
      });
      calendarWeeks.push({
        start: icsDate(weekStart),
        end: icsDate(weekEnd),
        title: "Week " + (i + 1) + " · " + title
      });
    }
    var callDates = opts.hostVideoCall ? biweeklySundays(formatDate(start), pace.weeks) : [];
    return {
      cert: certItem,
      pace: pace,
      startDate: formatDate(start),
      weeks: weeks,
      calendarWeeks: calendarWeeks,
      hostVideoCall: opts.hostVideoCall === true,
      callSchedule: opts.hostVideoCall ? (opts.callSchedule || null) : null,
      callDates: callDates,
      groupName: opts.groupName || certItem.name
    };
  }

  function icsEscape(value) {
    return String(value || "")
      .replace(/\\/g, "\\\\")
      .replace(/\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");
  }

  function planText(plan) {
    if (!plan) return "";
    var lines = [
      "7 Degrees: AI Study Groups",
      "Group: " + plan.groupName,
      "Certification: " + plan.cert.name,
      "Provider: " + plan.cert.provider,
      "Selected pace: " + plan.pace.label + " (" + plan.pace.hoursLabel + ")",
      "Start date: " + plan.startDate,
      "Official free learning: " + plan.cert.platformUrl,
      "",
      "Schedule"
    ];
    plan.weeks.forEach(function (week) {
      lines.push(week.label + ": " + week.title);
      lines.push("  " + week.summary);
    });
    if (plan.hostVideoCall && plan.callSchedule) {
      lines.push("");
      lines.push("Biweekly Sunday video calls");
      plan.callDates.forEach(function (dateStr) {
        lines.push("- " + dateStr + " " + plan.callSchedule.time + " " + plan.callSchedule.timezone);
      });
    } else {
      lines.push("");
      lines.push("This group is async-only. No hosted video calls are scheduled.");
    }
    return lines.join("\n");
  }

  function planIcs(plan) {
    if (!plan) return "";
    var events = [];
    plan.calendarWeeks.forEach(function (week, index) {
      events.push([
        "BEGIN:VEVENT",
        "UID:ai-study-hub-" + plan.cert.id + "-" + plan.pace.id + "-week-" + (index + 1) + "@local",
        "DTSTAMP:20261224T000000Z",
        "DTSTART;VALUE=DATE:" + week.start,
        "DTEND;VALUE=DATE:" + week.end,
        "SUMMARY:" + icsEscape(week.title),
        "DESCRIPTION:" + icsEscape(planText(plan)),
        "END:VEVENT"
      ].join("\r\n"));
    });
    if (plan.hostVideoCall && plan.callSchedule) {
      plan.callDates.forEach(function (dateStr, index) {
        var start = zonedLocalToUtcStamp(dateStr, plan.callSchedule.time, plan.callSchedule.timezone);
        var endDate = start ? new Date(start.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/, "$1-$2-$3T$4:$5:$6Z")) : null;
        var end = "";
        if (endDate && !Number.isNaN(endDate.getTime())) {
          endDate = new Date(endDate.getTime() + 60 * 60 * 1000);
          end = endDate.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
        }
        events.push([
          "BEGIN:VEVENT",
          "UID:ai-study-hub-" + plan.cert.id + "-call-" + (index + 1) + "@local",
          "DTSTAMP:20261224T000000Z",
          "DTSTART:" + start,
          "DTEND:" + end,
          "SUMMARY:" + icsEscape((plan.groupName || plan.cert.name) + " · Sunday video call"),
          "DESCRIPTION:" + icsEscape("Biweekly Sunday study call. Open the group in 7 Degrees: AI Study Groups for the member meeting link."),
          "END:VEVENT"
        ].join("\r\n"));
      });
    }
    return [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//7 Degrees: AI Study Groups//Group Plan//EN",
      "CALSCALE:GREGORIAN",
      events.join("\r\n"),
      "END:VCALENDAR",
      ""
    ].join("\r\n");
  }

  function validateMeetingUrl(value) {
    var raw = String(value || "").trim();
    if (!raw) return { ok: false, reason: "empty" };
    if (/[\s<>"']/.test(raw)) return { ok: false, reason: "invalid" };
    var lower = raw.toLowerCase();
    if (lower.indexOf("javascript:") === 0 || lower.indexOf("data:") === 0) {
      return { ok: false, reason: "scheme" };
    }
    var parsed;
    try {
      parsed = new URL(raw);
    } catch (err) {
      return { ok: false, reason: "invalid" };
    }
    if (parsed.protocol !== "https:") return { ok: false, reason: "https" };
    var host = parsed.hostname.toLowerCase();
    var allowed = host === "zoom.us"
      || host.endsWith(".zoom.us")
      || host === "meet.google.com"
      || host === "teams.microsoft.com"
      || host === "teams.live.com";
    if (!allowed) return { ok: false, reason: "domain" };
    if (!parsed.pathname || parsed.pathname === "/") return { ok: false, reason: "path" };
    return { ok: true, url: parsed.toString() };
  }

  root.CertCatalog = {
    PROVIDERS: PROVIDERS,
    CERTS: CERTS,
    PACE_DEFS: PACE_DEFS,
    LEVEL_PACES: LEVEL_PACES,
    providerById: providerById,
    getCert: getCert,
    isValidCertId: isValidCertId,
    certIds: certIds,
    pacesForCert: pacesForCert,
    getPace: getPace,
    isPaceAllowed: isPaceAllowed,
    defaultPace: defaultPace,
    buildStudyPlan: buildStudyPlan,
    planText: planText,
    planIcs: planIcs,
    biweeklySundays: biweeklySundays,
    validateMeetingUrl: validateMeetingUrl,
    formatCallInZone: formatCallInZone,
    zonedLocalToUtcStamp: zonedLocalToUtcStamp
  };
})(typeof window !== "undefined" ? window : globalThis);
