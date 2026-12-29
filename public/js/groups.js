(function (root) {
  "use strict";

  var FLAGSHIP_GROUP_ID = "genai-leader";
  var MAX_MEMBERS = 20;
  var MIN_MEMBERS = 2;
  var DEFAULT_MAX_MEMBERS = 20;
  var MAX_HOSTED_GROUPS = 2;
  var NAME_MIN = 3;
  var NAME_MAX = 80;
  var DESCRIPTION_MAX = 280;
  var MEMBERSHIP_SCHEMA = 2;
  var INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  function catalog() {
    return root.CertCatalog || null;
  }

  function clampName(value) {
    return String(value || "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
  }

  function validGroupName(value) {
    var name = clampName(value);
    return name.length >= NAME_MIN && name.length <= NAME_MAX && !/[<>]/.test(name);
  }

  function validInviteCode(value) {
    return typeof value === "string" && /^[A-Za-z0-9]{10,12}$/.test(value);
  }

  function generateInviteCode(randomBytes) {
    var bytes = randomBytes;
    if (!bytes) {
      bytes = new Uint8Array(12);
      if (root.crypto && typeof root.crypto.getRandomValues === "function") {
        root.crypto.getRandomValues(bytes);
      } else {
        for (var i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    var out = "";
    for (var j = 0; j < 12; j += 1) {
      out += INVITE_ALPHABET[bytes[j % bytes.length] % INVITE_ALPHABET.length];
    }
    return out;
  }

  function validStartDate(value) {
    return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  }

  function validVisibility(value) {
    return value === "public" || value === "private";
  }

  function validStatus(value) {
    return value === "open" || value === "full" || value === "archived";
  }

  function validCallTime(value) {
    return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  }

  function validTimezone(value) {
    if (typeof value !== "string" || value.length < 3 || value.length > 64) return false;
    try {
      Intl.DateTimeFormat("en-US", { timeZone: value }).format(new Date());
      return true;
    } catch (err) {
      return false;
    }
  }

  function validCallSchedule(schedule, hostVideoCall) {
    if (!hostVideoCall) return schedule == null;
    return Boolean(
      schedule
      && schedule.weekday === "sunday"
      && schedule.intervalWeeks === 2
      && validCallTime(schedule.time)
      && validTimezone(schedule.timezone)
    );
  }

  function clampMaxMembers(value) {
    var cap = Number(value);
    if (!Number.isFinite(cap)) return DEFAULT_MAX_MEMBERS;
    cap = Math.round(cap);
    if (cap < MIN_MEMBERS) return MIN_MEMBERS;
    if (cap > MAX_MEMBERS) return MAX_MEMBERS;
    return cap;
  }

  function validMaxMembers(value) {
    var cap = Number(value);
    return Number.isInteger(cap) && cap >= MIN_MEMBERS && cap <= MAX_MEMBERS;
  }

  function groupCap(group) {
    if (group && validMaxMembers(Number(group.maxMembers))) return Number(group.maxMembers);
    return DEFAULT_MAX_MEMBERS;
  }

  function memberCountOf(group) {
    return Math.max(0, Number(group && group.memberCount) || 0);
  }

  function spotsLeft(group) {
    return Math.max(0, groupCap(group) - memberCountOf(group));
  }

  function enrolledLabel(group) {
    var cap = groupCap(group);
    var count = Math.min(cap, memberCountOf(group));
    return count + " of " + cap + " enrolled";
  }

  function spotsLabel(group) {
    return enrolledLabel(group);
  }

  function isGroupFull(group) {
    if (!group) return false;
    if (group.status === "full") return true;
    return memberCountOf(group) >= groupCap(group);
  }

  function canJoinGroup(group) {
    if (!group) return { ok: false, reason: "missing" };
    if (group.status === "archived") return { ok: false, reason: "archived" };
    if (!validMaxMembers(groupCap(group))) return { ok: false, reason: "cap" };
    if (memberCountOf(group) >= groupCap(group)) return { ok: false, reason: "full" };
    if (group.status === "full") return { ok: false, reason: "full" };
    return { ok: true };
  }

  function nextMemberCount(current, delta, maxMembers) {
    var cap = validMaxMembers(Number(maxMembers)) ? Number(maxMembers) : DEFAULT_MAX_MEMBERS;
    var next = (Number(current) || 0) + delta;
    if (delta === 1 && next > cap) return { ok: false, reason: "full", memberCount: current };
    if (delta === -1 && next < 0) return { ok: false, reason: "empty", memberCount: current };
    if (delta !== 1 && delta !== -1) return { ok: false, reason: "delta", memberCount: current };
    return {
      ok: true,
      memberCount: next,
      status: next >= cap ? "full" : "open"
    };
  }

  function canSetMaxMembers(nextCap, memberCount) {
    var cap = Number(nextCap);
    var count = Number(memberCount) || 0;
    if (!validMaxMembers(cap)) return { ok: false, reason: "cap" };
    if (cap < count) return { ok: false, reason: "belowCount" };
    return { ok: true, maxMembers: cap, status: count >= cap ? "full" : "open" };
  }

  function clampDescription(value) {
    return String(value || "").replace(/\s+/g, " ").trim().slice(0, DESCRIPTION_MAX);
  }

  function membershipPayload(group, role, pace) {
    return {
      groupId: group.id,
      courseId: group.certId,
      pace: pace,
      role: role === "host" ? "host" : "member",
      status: "active",
      schemaVersion: MEMBERSHIP_SCHEMA
    };
  }

  function canHostAnother(activeCount, isAdmin) {
    if (isAdmin) return true;
    return (Number(activeCount) || 0) < MAX_HOSTED_GROUPS;
  }

  function publicSummary(group) {
    if (!group || group.visibility !== "public") return null;
    var cert = catalog() && catalog().getCert(group.certId);
    return {
      id: group.id,
      name: group.name,
      certId: group.certId,
      certName: cert ? cert.name : group.certId,
      provider: group.provider,
      paces: cert ? cert.paces.slice() : [],
      memberCount: group.memberCount,
      maxMembers: groupCap(group),
      spotsLeft: spotsLeft(group),
      spotsLabel: spotsLabel(group),
      enrolledLabel: enrolledLabel(group),
      hostVideoCall: group.hostVideoCall === true,
      hostDisplayName: group.hostDisplayName,
      startDate: group.startDate,
      status: group.status
    };
  }

  function parseInviteSearch(search) {
    var params;
    try {
      params = new URLSearchParams(String(search || "").replace(/^\?/, ""));
    } catch (err) {
      return { groupId: "", code: "" };
    }
    return {
      groupId: String(params.get("group") || "").trim(),
      code: String(params.get("code") || "").trim()
    };
  }

  function inviteLink(originPath, groupId, code) {
    var base = String(originPath || "").replace(/\/?$/, "/");
    return base + "?group=" + encodeURIComponent(groupId) + "&code=" + encodeURIComponent(code);
  }

  function filterPublicGroups(groups, filters) {
    var opts = filters || {};
    var query = String(opts.query || "").trim().toLowerCase();
    return (groups || []).filter(function (group) {
      if (!group || group.visibility !== "public" || group.status === "archived") return false;
      if (opts.provider && opts.provider !== "all" && group.provider !== opts.provider) return false;
      if (opts.certId && opts.certId !== "all" && group.certId !== opts.certId) return false;
      if (opts.openOnly && spotsLeft(group) <= 0) return false;
      if (!query) return true;
      var cert = catalog() && catalog().getCert(group.certId);
      var hay = [group.name, group.provider, group.hostDisplayName, cert && cert.name, group.certId].join(" ").toLowerCase();
      return hay.indexOf(query) !== -1;
    });
  }

  function hostLabel(group) {
    var name = String((group && group.hostDisplayName) || "").replace(/\s+/g, " ").trim();
    if (!name || /^host$/i.test(name)) return "Host";
    return "Host " + name;
  }

  function switcherLabel(group) {
    if (!group || group.id === FLAGSHIP_GROUP_ID) return "Group #1 · Generative AI Leader";
    var cert = catalog() && catalog().getCert(group.certId);
    var certLabel = cert ? cert.name : (group.certId || "Study group");
    var name = clampName(group.name) || "Study group";
    if (name === certLabel) return name;
    return name + " · " + certLabel;
  }

  function flagshipPreview(hostDisplayName) {
    return {
      id: FLAGSHIP_GROUP_ID,
      name: "Google Cloud Generative AI Leader",
      certId: "genai-leader",
      provider: "Google Cloud",
      hostUid: "super-admin",
      hostDisplayName: hostDisplayName || "Host",
      visibility: "public",
      inviteCode: "FLAGSHIP01",
      maxMembers: MAX_MEMBERS,
      memberCount: 1,
      startDate: "2026-12-24",
      status: "open",
      hostVideoCall: true,
      callSchedule: { weekday: "sunday", intervalWeeks: 2, time: "18:00", timezone: "America/New_York" },
      createdAt: "preview"
    };
  }

  function validateCreateInput(input, options) {
    var data = input || {};
    var opts = options || {};
    var cat = catalog();
    if (!validGroupName(data.name)) return { ok: false, reason: "name" };
    var maxMembers = data.maxMembers == null || data.maxMembers === "" ? DEFAULT_MAX_MEMBERS : Number(data.maxMembers);
    if (!validMaxMembers(maxMembers)) return { ok: false, reason: "maxMembers" };
    if (!cat || !cat.isValidCertId(data.certId)) return { ok: false, reason: "cert" };
    var cert = cat.getCert(data.certId);
    if (data.provider && data.provider !== cert.provider) return { ok: false, reason: "provider" };
    if (!validStartDate(data.startDate)) return { ok: false, reason: "startDate" };
    var visibility = data.visibility || "public";
    if (!validVisibility(visibility)) return { ok: false, reason: "visibility" };
    var hostVideoCall = data.hostVideoCall === true;
    if (!validCallSchedule(data.callSchedule || null, hostVideoCall)) return { ok: false, reason: "schedule" };
    if (hostVideoCall) {
      var urlCheck = cat.validateMeetingUrl(data.videoCallUrl);
      if (!urlCheck.ok) return { ok: false, reason: "videoCallUrl" };
    }
    if (!canHostAnother(opts.activeHostedCount, opts.isAdmin)) return { ok: false, reason: "hostLimit" };
    return {
      ok: true,
      value: {
        name: clampName(data.name),
        description: clampDescription(data.description),
        certId: cert.id,
        maxMembers: maxMembers,
        provider: cert.provider,
        startDate: data.startDate,
        visibility: visibility,
        hostVideoCall: hostVideoCall,
        callSchedule: hostVideoCall ? {
          weekday: "sunday",
          intervalWeeks: 2,
          time: data.callSchedule.time,
          timezone: data.callSchedule.timezone
        } : null,
        videoCallUrl: hostVideoCall ? cat.validateMeetingUrl(data.videoCallUrl).url : ""
      }
    };
  }

  function groupDocPayload(value, host) {
    return {
      name: value.name,
      certId: value.certId,
      provider: value.provider,
      hostUid: host.uid,
      hostDisplayName: host.displayName,
      visibility: value.visibility,
      inviteCode: value.inviteCode,
      maxMembers: validMaxMembers(Number(value.maxMembers)) ? Number(value.maxMembers) : DEFAULT_MAX_MEMBERS,
      memberCount: 1,
      description: clampDescription(value.description),
      startDate: value.startDate,
      status: "open",
      hostVideoCall: value.hostVideoCall,
      callSchedule: value.callSchedule,
      createdAt: value.createdAt
    };
  }

  root.StudyGroups = {
    FLAGSHIP_GROUP_ID: FLAGSHIP_GROUP_ID,
    MAX_MEMBERS: MAX_MEMBERS,
    MIN_MEMBERS: MIN_MEMBERS,
    DEFAULT_MAX_MEMBERS: DEFAULT_MAX_MEMBERS,
    MAX_HOSTED_GROUPS: MAX_HOSTED_GROUPS,
    NAME_MIN: NAME_MIN,
    NAME_MAX: NAME_MAX,
    DESCRIPTION_MAX: DESCRIPTION_MAX,
    MEMBERSHIP_SCHEMA: MEMBERSHIP_SCHEMA,
    clampName: clampName,
    validGroupName: validGroupName,
    validInviteCode: validInviteCode,
    generateInviteCode: generateInviteCode,
    validStartDate: validStartDate,
    validVisibility: validVisibility,
    validStatus: validStatus,
    validCallTime: validCallTime,
    validTimezone: validTimezone,
    validCallSchedule: validCallSchedule,
    clampMaxMembers: clampMaxMembers,
    validMaxMembers: validMaxMembers,
    groupCap: groupCap,
    memberCountOf: memberCountOf,
    spotsLeft: spotsLeft,
    enrolledLabel: enrolledLabel,
    spotsLabel: spotsLabel,
    isGroupFull: isGroupFull,
    canJoinGroup: canJoinGroup,
    nextMemberCount: nextMemberCount,
    canSetMaxMembers: canSetMaxMembers,
    clampDescription: clampDescription,
    membershipPayload: membershipPayload,
    canHostAnother: canHostAnother,
    publicSummary: publicSummary,
    parseInviteSearch: parseInviteSearch,
    inviteLink: inviteLink,
    filterPublicGroups: filterPublicGroups,
    hostLabel: hostLabel,
    switcherLabel: switcherLabel,
    flagshipPreview: flagshipPreview,
    validateCreateInput: validateCreateInput,
    groupDocPayload: groupDocPayload
  };
})(typeof window !== "undefined" ? window : globalThis);
