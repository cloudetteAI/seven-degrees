(function (root) {
  "use strict";

  var state = {
    tab: "mine",
    groups: [],
    myGroups: [],
    allGroups: [],
    members: [],
    privateConfig: null,
    activeGroup: null,
    activeGroupId: "genai-leader",
    selectedPace: "",
    memberships: {},
    confirmLeave: null,
    previewSeeded: false,
    createSize: 20,
    pendingInviteCode: "",
    switcherOpen: false,
    browseQuery: "",
    browseProvider: "all",
    browseCert: "all",
    browseOpenOnly: false,
    feedback: "",
    loading: false
  };

  function groupsApi() { return root.StudyGroups; }
  function catalog() { return root.CertCatalog; }
  function platform() { return root.StudyPlatform || null; }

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

  function firebase() {
    return root.StudyFirebase || null;
  }

  function demoMode() {
    try {
      return /(?:\?|&)demo=1(?:&|$)/.test(String((root.location && root.location.search) || ""));
    } catch (err) {
      return false;
    }
  }

  function demoAdmin() {
    try {
      return demoMode() && /(?:\?|&)admin=1(?:&|$)/.test(String((root.location && root.location.search) || ""));
    } catch (err) {
      return false;
    }
  }

  function session() {
    if (demoMode()) {
      return { uid: demoAdmin() ? "demo-admin" : "demo-bee", emailVerified: true, email: "bee@example.test" };
    }
    var api = platform();
    return api && typeof api.getSession === "function" ? api.getSession() : null;
  }

  function isSignedIn() {
    if (demoMode()) return true;
    var api = platform();
    return Boolean(api && api.isSignedIn && api.isSignedIn());
  }

  function isAdmin() {
    if (demoAdmin()) return true;
    var api = platform();
    return Boolean(api && api.isModerator && api.isModerator());
  }

  function profile() {
    var api = platform();
    return api && typeof api.getProfile === "function" ? api.getProfile() : { nickname: "Study", avatarId: "owl", accentColor: "teal" };
  }

  function setFeedback(message) {
    state.feedback = message || "";
    document.querySelectorAll("[data-groups-feedback]").forEach(function (node) {
      node.textContent = state.feedback;
    });
  }

  async function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    throw new Error("copy failed");
  }

  var ACTIVE_GROUP_KEY = "studyGroup.activeGroup.v1";

  function previewMode() {
    if (demoMode()) return true;
    var api = platform();
    return !firebase() || (api && api.isPreview && api.isPreview());
  }

  function readActiveGroupId() {
    try {
      return String(localStorage.getItem(ACTIVE_GROUP_KEY) || groupsApi().FLAGSHIP_GROUP_ID);
    } catch (err) {
      return groupsApi().FLAGSHIP_GROUP_ID;
    }
  }

  function writeActiveGroupId(groupId) {
    state.activeGroupId = groupId || groupsApi().FLAGSHIP_GROUP_ID;
    try { localStorage.setItem(ACTIVE_GROUP_KEY, state.activeGroupId); } catch (err) {}
  }

  function switcherGroups() {
    var api = groupsApi();
    var list = [];
    var seen = {};
    function add(group) {
      if (!group || !group.id || seen[group.id] || group.status === "archived") return;
      seen[group.id] = true;
      list.push(group);
    }
    (state.myGroups || []).forEach(add);
    if (!list.length) add(api.flagshipPreview(profile().nickname || "Host"));
    var active = (state.myGroups || []).concat(state.groups || []).concat(state.allGroups || []).filter(function (group) {
      return group && group.id === state.activeGroupId;
    })[0];
    add(active);
    if (state.activeGroup) add(state.activeGroup);
    return list;
  }

  function currentSwitcherGroup() {
    var id = state.activeGroupId || readActiveGroupId();
    var match = switcherGroups().filter(function (group) { return group.id === id; })[0];
    if (match) return match;
    if (state.activeGroup && state.activeGroup.id === id) return state.activeGroup;
    return groupsApi().flagshipPreview(profile().nickname || "Host");
  }

  function closeSwitcher() {
    state.switcherOpen = false;
    var menu = document.getElementById("group-switcher-menu");
    var toggle = document.getElementById("group-switcher-toggle");
    if (menu) menu.hidden = true;
    if (toggle) toggle.setAttribute("aria-expanded", "false");
  }

  function renderSwitcher() {
    var label = document.getElementById("group-switcher-label");
    var menu = document.getElementById("group-switcher-menu");
    var toggle = document.getElementById("group-switcher-toggle");
    if (!menu || !toggle) return;
    var current = currentSwitcherGroup();
    if (label) {
      var fullLabel = groupsApi().switcherLabel(current);
      var phone = false;
      try { phone = window.matchMedia && window.matchMedia("(max-width: 759px)").matches; } catch (err) { phone = false; }
      label.textContent = phone && current && current.id === groupsApi().FLAGSHIP_GROUP_ID ? "Group #1" : fullLabel;
    }
    while (menu.firstChild) menu.removeChild(menu.firstChild);
    switcherGroups().forEach(function (group) {
      var selected = group.id === (current && current.id);
      menu.appendChild(el("button", {
        type: "button",
        className: "group-switcher-option" + (selected ? " is-selected" : ""),
        role: "option",
        "aria-selected": selected ? "true" : "false",
        "data-groups-action": "select-group",
        "data-group-id": group.id,
        text: groupsApi().switcherLabel(group)
      }));
    });
    menu.appendChild(el("button", {
      type: "button",
      className: "group-switcher-option group-switcher-browse",
      "data-groups-action": "browse-or-create",
      text: "+ Browse or Create Group"
    }));
    menu.hidden = !state.switcherOpen;
    toggle.setAttribute("aria-expanded", state.switcherOpen ? "true" : "false");
  }

  function previewCircle() {
    return {
      id: "preview-aws-circle",
      name: "Cloud Architect Circle",
      certId: "aws-saa",
      provider: "AWS",
      hostUid: "preview-host",
      hostDisplayName: "Host",
      visibility: "public",
      inviteCode: "PREVIEW02A",
      maxMembers: 8,
      memberCount: 6,
      startDate: "2027-01-12",
      status: "open",
      hostVideoCall: true,
      callSchedule: { weekday: "sunday", intervalWeeks: 2, time: "17:00", timezone: "America/Chicago" },
      createdAt: "preview"
    };
  }

  function seedPreview() {
    var flagship = groupsApi().flagshipPreview("Host");
    var circle = previewCircle();
    var hosted = {
      id: "preview-hosted-circle",
      name: "Honey Study Circle",
      certId: "gcp-ace",
      provider: "Google Cloud",
      hostUid: "demo-bee",
      hostDisplayName: "Bee",
      visibility: "public",
      inviteCode: "PREVIEW04A",
      maxMembers: 8,
      memberCount: 3,
      startDate: "2027-01-20",
      status: "open",
      hostVideoCall: false,
      callSchedule: null,
      createdAt: "preview",
      description: "A hosted demo group."
    };
    var full = {
      id: "preview-full-circle",
      name: "Azure Security Sprint",
      certId: "azure-az500",
      provider: "Microsoft Azure",
      hostUid: "preview-host-2",
      hostDisplayName: "Nia",
      visibility: "public",
      inviteCode: "PREVIEW03A",
      maxMembers: 4,
      memberCount: 4,
      startDate: "2027-02-02",
      status: "full",
      hostVideoCall: false,
      callSchedule: null,
      createdAt: "preview",
      description: "A small exam sprint."
    };
    if (!state.previewSeeded) {
      state.groups = [flagship, circle, hosted, full];
      state.myGroups = isSignedIn() ? [flagship, circle, hosted] : [];
      state.previewSeeded = true;
    }
    state.allGroups = isAdmin() ? (state.groups || []).slice() : [];
    state.memberships = {};
    (state.myGroups || []).forEach(function (group) {
      state.memberships[group.id] = {
        groupId: group.id,
        courseId: group.certId,
        pace: group.certId === "genai-leader" ? "2-week" : "4-week",
        role: group.hostUid === "demo-bee" ? "host" : "member",
        status: "active",
        enrolledAt: "2026-12-24T00:00:00Z",
        schemaVersion: 2,
        chatPostEmail: group.hostUid === "demo-bee" ? true : undefined
      };
      if (state.memberships[group.id].chatPostEmail === undefined) delete state.memberships[group.id].chatPostEmail;
    });
  }

  function groupFromSnap(snap) {
    var data = snap.data() || {};
    data.id = snap.id;
    return data;
  }

  function defaultPaceFor(group) {
    var cat = catalog();
    if (state.selectedPace) return state.selectedPace;
    if (cat && group && group.certId) return cat.defaultPace(group.certId);
    return "2-week";
  }

  function membershipWrite(group, role, pace, fb, existing) {
    var payload = groupsApi().membershipPayload(group, role, pace || defaultPaceFor(group));
    payload.enrolledAt = fb.firestoreMod.serverTimestamp();
    var prior = existing || (state.memberships && group && state.memberships[group.id]) || null;
    if (prior && prior.finishStage) payload.finishStage = prior.finishStage;
    if (role === "host") payload.chatPostEmail = !prior || prior.chatPostEmail !== false;
    return payload;
  }

  function chatPostEmailOn(groupId) {
    var membership = state.memberships && state.memberships[groupId];
    return !membership || membership.chatPostEmail !== false;
  }

  function chatPostEmailSwitch(group) {
    var on = chatPostEmailOn(group.id);
    var wrap = el("div", { className: "weekly-plan-email chat-post-email" });
    wrap.appendChild(el("div", { className: "weekly-plan-email-copy" }, [
      el("p", { className: "weekly-plan-email-label", id: "chat-post-email-label", text: "Email me when someone posts in the chat" }),
      el("p", { className: "privacy-note", text: "Hosts get a short note with the group name, how many new posts there are, and a link back to the chat. Emails start soon." })
    ]));
    wrap.appendChild(el("button", {
      type: "button",
      className: "beta-switch",
      "data-groups-action": "toggle-chat-post-email",
      "data-group-id": group.id,
      role: "switch",
      "aria-checked": on ? "true" : "false",
      "aria-labelledby": "chat-post-email-label"
    }, [
      el("span", { className: "beta-switch-track", "aria-hidden": "true" }, [
        el("span", { className: "beta-switch-knob" })
      ])
    ]));
    return wrap;
  }

  async function saveChatPostEmail(groupId, enabled) {
    var user = session();
    var group = state.activeGroup;
    if (!user || !group || group.id !== groupId || group.hostUid !== user.uid) return;
    if (previewMode()) {
      state.memberships[groupId] = Object.assign({}, state.memberships[groupId] || {}, { chatPostEmail: enabled === true });
      setFeedback(enabled ? "Chat emails are on. Emails start soon." : "Chat emails are off.");
      render();
      return;
    }
    var fb = firebase();
    var membership = state.memberships[groupId] || {};
    var payload = membershipWrite(group, "host", membership.pace || defaultPaceFor(group), fb, membership);
    payload.enrolledAt = membership.enrolledAt || fb.firestoreMod.serverTimestamp();
    payload.chatPostEmail = enabled === true;
    try {
      await fb.firestoreMod.setDoc(fb.firestoreMod.doc(fb.db, "users", user.uid, "memberships", groupId), payload);
      state.memberships[groupId] = Object.assign({}, membership, { chatPostEmail: enabled === true });
      setFeedback(enabled ? "Chat emails are on. Emails start soon." : "Chat emails are off.");
    } catch (err) {
      setFeedback("Could not save that chat email choice.");
    }
    render();
  }

  function occupancyNode(group) {
    var api = groupsApi();
    var cap = api.groupCap(group);
    var count = Math.min(cap, api.memberCountOf(group));
    var wrap = el("div", { className: "enroll-meter" });
    wrap.appendChild(el("p", { className: "group-meta enroll-label", text: api.enrolledLabel(group) }));
    var bar = el("div", {
      className: "enroll-bar",
      role: "progressbar",
      "aria-valuemin": "0",
      "aria-valuemax": String(cap),
      "aria-valuenow": String(count),
      "aria-label": api.enrolledLabel(group)
    });
    var fill = el("span", { className: "enroll-bar-fill" });
    fill.style.width = Math.round((count / cap) * 100) + "%";
    bar.appendChild(fill);
    wrap.appendChild(bar);
    if (api.isGroupFull(group)) wrap.appendChild(el("span", { className: "full-chip", text: "Full" }));
    return wrap;
  }

  function sizePicker(selected, minCap) {
    var api = groupsApi();
    var current = api.clampMaxMembers(selected || api.DEFAULT_MAX_MEMBERS);
    var floor = Math.max(api.MIN_MEMBERS, Number(minCap) || api.MIN_MEMBERS);
    var wrap = el("div", { className: "size-picker", role: "group", "aria-label": "Group size" });
    wrap.appendChild(el("p", { className: "composer-label", text: "Group size" }));
    var row = el("div", { className: "chip-row size-chip-row" });
    for (var n = api.MIN_MEMBERS; n <= api.MAX_MEMBERS; n += 1) {
      row.appendChild(el("button", {
        type: "button",
        className: "chip size-chip" + (n === current ? " is-selected" : ""),
        "data-groups-action": "pick-size",
        "data-size": String(n),
        "aria-pressed": n === current ? "true" : "false",
        disabled: n < floor,
        text: String(n)
      }));
    }
    wrap.appendChild(row);
    wrap.appendChild(el("input", { type: "hidden", id: "groups-create-size", value: String(current) }));
    wrap.appendChild(el("p", { className: "privacy-note", text: "Pick 2 to 20. 20 is the hard maximum." }));
    return wrap;
  }

  async function ensureFlagshipGroup() {
    var fb = firebase();
    var user = session();
    if (!fb || !user || !isAdmin()) return;
    var api = groupsApi();
    var ref = fb.firestoreMod.doc(fb.db, "groups", api.FLAGSHIP_GROUP_ID);
    var snap = await fb.firestoreMod.getDoc(ref);
    if (snap.exists()) return;
    var code = api.generateInviteCode();
    var payload = api.groupDocPayload({
      name: "Google Cloud Generative AI Leader",
      certId: "genai-leader",
      provider: "Google Cloud",
      visibility: "public",
      inviteCode: code,
      startDate: "2026-12-24",
      hostVideoCall: true,
      callSchedule: { weekday: "sunday", intervalWeeks: 2, time: "18:00", timezone: "America/New_York" },
      createdAt: fb.firestoreMod.serverTimestamp()
    }, { uid: user.uid, displayName: profile().nickname || "Host" });
    var batch = fb.firestoreMod.writeBatch(fb.db);
    batch.set(ref, payload);
    batch.set(fb.firestoreMod.doc(fb.db, "groups", api.FLAGSHIP_GROUP_ID, "members", user.uid), {
      uid: user.uid,
      nickname: profile().nickname || "Host",
      avatar: profile().avatarId || "owl",
      accentColor: profile().accentColor || "teal",
      role: "host",
      joinCode: code,
      joinedAt: fb.firestoreMod.serverTimestamp()
    });
    batch.set(fb.firestoreMod.doc(fb.db, "groups", api.FLAGSHIP_GROUP_ID, "private", "config"), {
      videoCallUrl: "",
      inviteCode: code
    });
    batch.set(fb.firestoreMod.doc(fb.db, "inviteCodes", code), {
      groupId: api.FLAGSHIP_GROUP_ID,
      createdAt: fb.firestoreMod.serverTimestamp()
    });
    batch.set(fb.firestoreMod.doc(fb.db, "users", user.uid, "memberships", api.FLAGSHIP_GROUP_ID), membershipWrite(api.flagshipPreview(profile().nickname || "Host"), "host", "2-week", fb));
    await batch.commit();
  }

  async function loadPublicGroups() {
    if (previewMode()) {
      seedPreview();
      return;
    }
    var fb = firebase();
    var q = fb.firestoreMod.query(
      fb.firestoreMod.collection(fb.db, "groups"),
      fb.firestoreMod.where("visibility", "==", "public")
    );
    var snap = await fb.firestoreMod.getDocs(q);
    var list = [];
    snap.forEach(function (docSnap) { list.push(groupFromSnap(docSnap)); });
    state.groups = list.filter(function (group) { return group.status !== "archived"; });
  }

  async function loadMyGroups() {
    var user = session();
    if (!user) {
      if (!isSignedIn()) state.myGroups = [];
      return;
    }
    if (previewMode()) {
      seedPreview();
      return;
    }
    var fb = firebase();
    var snap = await fb.firestoreMod.getDocs(fb.firestoreMod.collection(fb.db, "users", user.uid, "memberships"));
    var memberships = {};
    snap.forEach(function (docSnap) {
      memberships[docSnap.id] = docSnap.data() || {};
    });
    var groupsById = {};
    var ids = Object.keys(memberships);
    for (var i = 0; i < ids.length; i += 1) {
      var groupId = ids[i];
      try {
        var groupSnap = await fb.firestoreMod.getDoc(fb.firestoreMod.doc(fb.db, "groups", groupId));
        if (groupSnap.exists()) {
          var group = groupFromSnap(groupSnap);
          groupsById[groupId] = group;
          var membership = memberships[groupId] || {};
          if (!membership.schemaVersion || membership.schemaVersion < 2 || !membership.enrolledAt) {
            try {
              await fb.firestoreMod.setDoc(
                fb.firestoreMod.doc(fb.db, "users", user.uid, "memberships", groupId),
                membershipWrite(group, membership.role === "host" || group.hostUid === user.uid ? "host" : "member", membership.pace || defaultPaceFor(group), fb, membership)
              );
            } catch (migrateErr) {}
          }
        }
      } catch (err) {
        /* Keep the membership even if the group document cannot be read. */
      }
    }
    state.memberships = memberships;
    state.myGroups = root.MyGroups && typeof root.MyGroups.groupsFromMemberships === "function"
      ? root.MyGroups.groupsFromMemberships(memberships, groupsById, groupsApi())
      : ids.map(function (id) { return groupsById[id] || { id: id, certId: (memberships[id] && memberships[id].courseId) || "genai-leader" }; });
    for (var r = 0; r < ids.length; r += 1) {
      try { await repairOwnMembership(ids[r]); } catch (repairErr) {}
    }
    if (!state.activeGroupId) writeActiveGroupId(readActiveGroupId());
  }

  async function loadAllGroups() {
    if (!isAdmin()) {
      state.allGroups = [];
      return;
    }
    if (previewMode()) {
      seedPreview();
      return;
    }
    var fb = firebase();
    var snap = await fb.firestoreMod.getDocs(fb.firestoreMod.collection(fb.db, "groups"));
    var list = [];
    snap.forEach(function (docSnap) { list.push(groupFromSnap(docSnap)); });
    state.allGroups = list;
  }

  async function loadGroupDetail(groupId) {
    var api = groupsApi();
    if (previewMode()) {
      state.activeGroup = groupId === api.FLAGSHIP_GROUP_ID ? api.flagshipPreview("Host") : (state.groups.filter(function (g) { return g.id === groupId; })[0] || null);
      state.members = [];
      state.privateConfig = null;
      return state.activeGroup;
    }
    var fb = firebase();
    try {
      var snap = await fb.firestoreMod.getDoc(fb.firestoreMod.doc(fb.db, "groups", groupId));
      if (!snap.exists()) {
        if (groupId === api.FLAGSHIP_GROUP_ID) {
          state.activeGroup = api.flagshipPreview("Host");
          return state.activeGroup;
        }
        state.activeGroup = null;
        return null;
      }
      state.activeGroup = groupFromSnap(snap);
    } catch (err) {
      if (groupId === api.FLAGSHIP_GROUP_ID) {
        state.activeGroup = api.flagshipPreview("Host");
        return state.activeGroup;
      }
      state.activeGroup = null;
      return null;
    }
    state.members = [];
    state.privateConfig = null;
    var user = session();
    if (!user) return state.activeGroup;
    try {
      var memberSnap = await fb.firestoreMod.getDocs(fb.firestoreMod.collection(fb.db, "groups", groupId, "members"));
      memberSnap.forEach(function (docSnap) {
        var data = docSnap.data() || {};
        data.id = docSnap.id;
        state.members.push(data);
      });
    } catch (err) {}
    try {
      var privateSnap = await fb.firestoreMod.getDoc(fb.firestoreMod.doc(fb.db, "groups", groupId, "private", "config"));
      if (privateSnap.exists()) state.privateConfig = privateSnap.data() || {};
    } catch (err) {}
    return state.activeGroup;
  }

  async function hostingCount(uid) {
    var fb = firebase();
    var snap = await fb.firestoreMod.getDoc(fb.firestoreMod.doc(fb.db, "users", uid, "private", "hosting"));
    if (!snap.exists()) return { activeCount: 0, groupIds: [] };
    var data = snap.data() || {};
    return { activeCount: Number(data.activeCount) || 0, groupIds: Array.isArray(data.groupIds) ? data.groupIds : [] };
  }

  async function createGroup(form) {
    var api = groupsApi();
    var user = session();
    if (!user) {
      setFeedback("Sign in with Google to create a study group.");
      if (platform() && platform().requestSignIn) await platform().requestSignIn();
      return;
    }
    if (user.emailVerified !== true) {
      setFeedback("Verify your Google email before creating a group.");
      return;
    }
    var hosted = previewMode() ? { activeCount: 0, groupIds: [] } : await hostingCount(user.uid);
    var checked = api.validateCreateInput(form, { activeHostedCount: hosted.activeCount, isAdmin: isAdmin() });
    if (!checked.ok) {
      var reasons = {
        name: "Use a group name between 3 and 80 characters.",
        cert: "Choose a certification from the preset list.",
        startDate: "Pick a start date.",
        visibility: "Choose public or private.",
        schedule: "Pick a Sunday time and timezone for the video call.",
        videoCallUrl: "Use an https:// Zoom, Google Meet, or Microsoft Teams link.",
        hostLimit: "You can host up to 2 active groups.",
        maxMembers: "Pick a group size from 2 to 20."
      };
      setFeedback(reasons[checked.reason] || "Check the group details and try again.");
      return;
    }
    if (previewMode()) {
      setFeedback("Preview mode cannot save a new group. Connect Firebase to create one.");
      return;
    }
    var fb = firebase();
    var code = api.generateInviteCode();
    var groupRef = fb.firestoreMod.doc(fb.firestoreMod.collection(fb.db, "groups"));
    var value = checked.value;
    value.inviteCode = code;
    value.createdAt = fb.firestoreMod.serverTimestamp();
    var payload = api.groupDocPayload(value, { uid: user.uid, displayName: profile().nickname || "Host" });
    var nextHosted = {
      activeCount: hosted.activeCount + 1,
      groupIds: hosted.groupIds.concat([groupRef.id]).slice(0, 20)
    };
    var batch = fb.firestoreMod.writeBatch(fb.db);
    batch.set(groupRef, payload);
    batch.set(fb.firestoreMod.doc(fb.db, "groups", groupRef.id, "members", user.uid), {
      uid: user.uid,
      nickname: profile().nickname || "Host",
      avatar: profile().avatarId || "owl",
      accentColor: profile().accentColor || "teal",
      role: "host",
      joinCode: code,
      joinedAt: fb.firestoreMod.serverTimestamp()
    });
    batch.set(fb.firestoreMod.doc(fb.db, "groups", groupRef.id, "private", "config"), {
      videoCallUrl: value.videoCallUrl || "",
      inviteCode: code
    });
    batch.set(fb.firestoreMod.doc(fb.db, "inviteCodes", code), {
      groupId: groupRef.id,
      createdAt: fb.firestoreMod.serverTimestamp()
    });
    batch.set(
      fb.firestoreMod.doc(fb.db, "users", user.uid, "memberships", groupRef.id),
      membershipWrite({ id: groupRef.id, certId: value.certId }, "host", defaultPaceFor({ certId: value.certId }), fb)
    );
    batch.set(fb.firestoreMod.doc(fb.db, "users", user.uid, "private", "hosting"), nextHosted);
    await batch.commit();
    setFeedback("Study group created.");
    await refresh();
    openGroup(groupRef.id);
  }

  async function resolveInvite(groupId, code) {
    var api = groupsApi();
    if (previewMode()) {
      var preview = (state.groups || []).concat(state.myGroups || []).filter(function (group) {
        if (groupId && group.id === groupId) return true;
        if (code && group.inviteCode === code) return true;
        return false;
      })[0];
      if (preview) return preview;
      var flagship = api.flagshipPreview("Host");
      if ((!groupId || groupId === flagship.id) && (!code || code === flagship.inviteCode)) return flagship;
      return null;
    }
    if (!api.validInviteCode(code) && code !== "FLAGSHIP01") return null;
    var fb = firebase();
    var resolvedId = groupId;
    if (code) {
      var codeSnap = await fb.firestoreMod.getDoc(fb.firestoreMod.doc(fb.db, "inviteCodes", code));
      if (!codeSnap.exists()) return null;
      resolvedId = codeSnap.data().groupId;
      if (groupId && groupId !== resolvedId) return null;
    }
    if (!resolvedId) return null;
    try {
      var groupSnap = await fb.firestoreMod.getDoc(fb.firestoreMod.doc(fb.db, "groups", resolvedId));
      if (groupSnap.exists()) return groupFromSnap(groupSnap);
    } catch (err) {}
    return { id: resolvedId, inviteCode: code, visibility: "private", name: "Private study group", status: "open", memberCount: 0, maxMembers: 20, certId: "genai-leader" };
  }

  async function joinGroup(groupId, code) {
    var api = groupsApi();
    var user = session();
    if (!user) {
      setFeedback("Sign in with Google to join a study group.");
      if (platform() && platform().requestSignIn) await platform().requestSignIn();
      return;
    }
    if (user.emailVerified !== true) {
      setFeedback("Verify your Google email before joining a group.");
      return;
    }
    var group = await resolveInvite(groupId, code);
    if (!group) {
      setFeedback("That invite code did not match a study group.");
      return;
    }
    var joinCheck = api.canJoinGroup(group.memberCount != null ? group : { maxMembers: 20, memberCount: 0, status: "open" });
    if (group.memberCount != null && !joinCheck.ok && !isMemberOf(group.id)) {
      setFeedback(joinCheck.reason === "full" ? "This group is full." : "This group is not open to join.");
      return;
    }
    writeActiveGroupId(group.id);
    if (code) state.pendingInviteCode = code;
    setFeedback("Open Hub and tap Yes, I'm in to enroll in this group.");
    if (platform() && platform().showHub) platform().showHub("overview");
    await loadGroupDetail(group.id);
    render();
    if (root.StudyPace && typeof root.StudyPace.syncCommit === "function") root.StudyPace.syncCommit();
  }

  async function enrollInGroup(groupId, pace) {
    var api = groupsApi();
    var user = session();
    if (!user) {
      setFeedback("Sign in with Google to enroll.");
      if (platform() && platform().requestSignIn) await platform().requestSignIn();
      throw new Error("sign-in required");
    }
    if (user.emailVerified !== true) {
      setFeedback("Verify your Google email before enrolling.");
      throw new Error("verified email required");
    }
    var targetId = groupId || state.activeGroupId || readActiveGroupId();
    if (previewMode()) {
      var previewGroup = (state.groups || []).concat(state.myGroups || []).filter(function (item) { return item.id === targetId; })[0]
        || api.flagshipPreview(profile().nickname || "Host");
      if (!isMemberOf(previewGroup.id)) {
        var next = api.nextMemberCount(previewGroup.memberCount, 1, api.groupCap(previewGroup));
        if (!next.ok) throw new Error("full");
        previewGroup.memberCount = next.memberCount;
        previewGroup.status = next.status;
        state.myGroups = (state.myGroups || []).concat([previewGroup]);
      }
      state.memberships[previewGroup.id] = api.membershipPayload(previewGroup, previewGroup.hostUid === user.uid ? "host" : "member", pace || defaultPaceFor(previewGroup));
      state.memberships[previewGroup.id].enrolledAt = new Date().toISOString();
      setFeedback("You are a member of this group.");
      render();
      if (root.StudyPace && typeof root.StudyPace.syncCommit === "function") root.StudyPace.syncCommit();
      return { groupId: previewGroup.id, pace: pace || defaultPaceFor(previewGroup) };
    }
    var fb = firebase();
    var groupRef = fb.firestoreMod.doc(fb.db, "groups", targetId);
    var memberRef = fb.firestoreMod.doc(fb.db, "groups", targetId, "members", user.uid);
    var membershipRef = fb.firestoreMod.doc(fb.db, "users", user.uid, "memberships", targetId);
    var liveGroup = null;
    try {
      var liveSnap = await fb.firestoreMod.getDoc(groupRef);
      if (liveSnap.exists()) liveGroup = groupFromSnap(liveSnap);
    } catch (err) {}
    var existingMember = await fb.firestoreMod.getDoc(memberRef).catch(function () { return null; });
    if (existingMember && existingMember.exists && existingMember.exists()) {
      await fb.firestoreMod.setDoc(membershipRef, membershipWrite(state.activeGroup || { id: targetId, certId: (state.activeGroup && state.activeGroup.certId) || "genai-leader" }, "member", pace, fb));
      await refresh();
      return { groupId: targetId, pace: pace };
    }
    var memberPayload = {
      uid: user.uid,
      nickname: profile().nickname || "Study",
      avatar: profile().avatarId || "owl",
      accentColor: profile().accentColor || "teal",
      role: "member",
      joinCode: state.pendingInviteCode || (liveGroup && liveGroup.inviteCode) || "",
      joinedAt: fb.firestoreMod.serverTimestamp()
    };
    if (!liveGroup) {
      var privateBatch = fb.firestoreMod.writeBatch(fb.db);
      privateBatch.set(memberRef, memberPayload);
      privateBatch.update(groupRef, { memberCount: fb.firestoreMod.increment(1) });
      privateBatch.set(membershipRef, membershipWrite({ id: targetId, certId: "genai-leader" }, "member", pace || "2-week", fb));
      await privateBatch.commit();
    } else {
      await fb.firestoreMod.runTransaction(fb.db, async function (tx) {
        var live = await tx.get(groupRef);
        if (!live.exists()) throw new Error("missing");
        var data = live.data() || {};
        data.id = targetId;
        var joinCheck = api.canJoinGroup(data);
        if (!joinCheck.ok) throw new Error(joinCheck.reason || "full");
        var next = api.nextMemberCount(data.memberCount, 1, api.groupCap(data));
        if (!next.ok) throw new Error("full");
        var chosenPace = pace || defaultPaceFor(data);
        var allowed = catalog() && catalog().pacesForCert(data.certId) || [];
        if (allowed.length && !allowed.filter(function (item) { return item.id === chosenPace; }).length) {
          chosenPace = catalog().defaultPace(data.certId);
        }
        memberPayload.joinCode = state.pendingInviteCode || data.inviteCode;
        tx.set(memberRef, memberPayload);
        tx.update(groupRef, { memberCount: next.memberCount, status: next.status });
        tx.set(membershipRef, membershipWrite(data, "member", chosenPace, fb));
      });
    }
    await refresh();
    clearStaleEnrollFeedback();
    if (isMemberOf(targetId)) setFeedback("You are a member of this group.");
    else setFeedback("Enrollment did not finish. Try Yes, I'm in again.");
    render();
    return { groupId: targetId, pace: pace };
  }

  function requestLeave(groupId) {
    state.confirmLeave = groupId || (state.activeGroup && state.activeGroup.id) || state.activeGroupId;
    renderLeaveSheet();
  }

  function closeLeaveSheet() {
    state.confirmLeave = null;
    renderLeaveSheet();
  }

  function renderLeaveSheet() {
    var sheet = document.getElementById("leave-sheet");
    if (!sheet) return;
    sheet.hidden = !state.confirmLeave;
    var copy = document.getElementById("leave-sheet-copy");
    var group = (state.myGroups || []).concat(state.groups || []).filter(function (item) { return item && item.id === state.confirmLeave; })[0] || state.activeGroup;
    if (copy && group) {
      copy.textContent = "Leave " + (group.name || "this group") + "? You can enroll again later if a spot is open.";
    }
  }

  async function deleteGroup(groupId) {
    var user = session();
    if (!user) return;
    if (previewMode()) {
      state.myGroups = (state.myGroups || []).filter(function (group) { return group.id !== groupId; });
      state.groups = (state.groups || []).filter(function (group) { return group.id !== groupId; });
      delete state.memberships[groupId];
      setFeedback("Group deleted.");
      await refresh();
      showTab("mine");
      return;
    }
    var fb = firebase();
    var membersSnap = await fb.firestoreMod.getDocs(fb.firestoreMod.collection(fb.db, "groups", groupId, "members"));
    var batch = fb.firestoreMod.writeBatch(fb.db);
    membersSnap.forEach(function (docSnap) {
      batch.delete(docSnap.ref);
      batch.delete(fb.firestoreMod.doc(fb.db, "users", docSnap.id, "memberships", groupId));
    });
    try {
      var commitSnap = await fb.firestoreMod.getDocs(fb.firestoreMod.collection(fb.db, "groups", groupId, "commitments"));
      commitSnap.forEach(function (docSnap) { batch.delete(docSnap.ref); });
    } catch (err) {}
    batch.delete(fb.firestoreMod.doc(fb.db, "groups", groupId, "private", "config"));
    var group = state.activeGroup && state.activeGroup.id === groupId ? state.activeGroup : null;
    if (group && group.inviteCode) batch.delete(fb.firestoreMod.doc(fb.db, "inviteCodes", group.inviteCode));
    batch.delete(fb.firestoreMod.doc(fb.db, "groups", groupId));
    await batch.commit();
    try {
      var hosted = await hostingCount(user.uid);
      await fb.firestoreMod.setDoc(fb.firestoreMod.doc(fb.db, "users", user.uid, "private", "hosting"), {
        activeCount: Math.max(0, hosted.activeCount - 1),
        groupIds: hosted.groupIds.filter(function (id) { return id !== groupId; })
      });
    } catch (err) {}
    setFeedback("Group deleted.");
    await refresh();
    showTab("mine");
  }

  async function leaveGroup(groupId) {
    var user = session();
    if (!user) return;
    var api = groupsApi();
    var group = (state.myGroups || []).concat([state.activeGroup]).filter(function (item) { return item && item.id === groupId; })[0];
    var isHost = Boolean(group && group.hostUid === user.uid);
    if (isHost && api.memberCountOf(group) > 1) {
      setFeedback("Hosts stay until they delete the group or are the only member.");
      closeLeaveSheet();
      return;
    }
    if (isHost) {
      closeLeaveSheet();
      await deleteGroup(groupId);
      return;
    }
    if (previewMode()) {
      state.myGroups = (state.myGroups || []).filter(function (item) { return item.id !== groupId; });
      delete state.memberships[groupId];
      if (group) {
        var left = api.nextMemberCount(group.memberCount, -1, api.groupCap(group));
        group.memberCount = left.memberCount;
        group.status = left.status;
      }
      closeLeaveSheet();
      setFeedback("You left the study group.");
      if (root.StudyPace && typeof root.StudyPace.resetCommit === "function") root.StudyPace.resetCommit();
      render();
      return;
    }
    var fb = firebase();
    var groupRef = fb.firestoreMod.doc(fb.db, "groups", groupId);
    await fb.firestoreMod.runTransaction(fb.db, async function (tx) {
      var live = await tx.get(groupRef);
      if (!live.exists()) {
        tx.delete(fb.firestoreMod.doc(fb.db, "users", user.uid, "memberships", groupId));
        return;
      }
      var next = api.nextMemberCount(live.data().memberCount, -1, api.groupCap(live.data()));
      tx.delete(fb.firestoreMod.doc(fb.db, "groups", groupId, "members", user.uid));
      tx.update(groupRef, { memberCount: next.memberCount, status: live.data().status === "archived" ? "archived" : next.status });
      tx.delete(fb.firestoreMod.doc(fb.db, "users", user.uid, "memberships", groupId));
    });
    try {
      await fb.firestoreMod.deleteDoc(fb.firestoreMod.doc(fb.db, "groups", groupId, "commitments", user.uid));
    } catch (err) {}
    closeLeaveSheet();
    setFeedback("You left the study group.");
    if (root.StudyPace && typeof root.StudyPace.resetCommit === "function") root.StudyPace.resetCommit();
    await refresh();
    showTab("mine");
  }

  async function rotateInvite(groupId) {
    var user = session();
    if (!user || previewMode()) return;
    var fb = firebase();
    var api = groupsApi();
    var group = state.activeGroup;
    if (!group) return;
    var nextCode = api.generateInviteCode();
    var batch = fb.firestoreMod.writeBatch(fb.db);
    batch.update(fb.firestoreMod.doc(fb.db, "groups", groupId), { inviteCode: nextCode });
    batch.set(fb.firestoreMod.doc(fb.db, "groups", groupId, "private", "config"), {
      videoCallUrl: (state.privateConfig && state.privateConfig.videoCallUrl) || "",
      inviteCode: nextCode
    });
    if (group.inviteCode) batch.delete(fb.firestoreMod.doc(fb.db, "inviteCodes", group.inviteCode));
    batch.set(fb.firestoreMod.doc(fb.db, "inviteCodes", nextCode), {
      groupId: groupId,
      createdAt: fb.firestoreMod.serverTimestamp()
    });
    await batch.commit();
    setFeedback("Invite code rotated.");
    await loadGroupDetail(groupId);
    render();
  }

  async function archiveGroup(groupId) {
    if (previewMode()) return;
    var fb = firebase();
    await fb.firestoreMod.updateDoc(fb.firestoreMod.doc(fb.db, "groups", groupId), { status: "archived" });
    var group = state.activeGroup;
    if (group && group.hostUid && session()) {
      try {
        var hosted = await hostingCount(group.hostUid);
        var ids = hosted.groupIds.filter(function (id) { return id !== groupId; });
        await fb.firestoreMod.setDoc(fb.firestoreMod.doc(fb.db, "users", group.hostUid, "private", "hosting"), {
          activeCount: Math.max(0, hosted.activeCount - 1),
          groupIds: ids
        });
      } catch (err) {}
    }
    setFeedback("Group archived.");
    await refresh();
    showTab(isAdmin() ? "admin" : "mine");
  }

  async function removeMember(groupId, uid) {
    if (previewMode() || !uid) return;
    var fb = firebase();
    var api = groupsApi();
    var groupRef = fb.firestoreMod.doc(fb.db, "groups", groupId);
    await fb.firestoreMod.runTransaction(fb.db, async function (tx) {
      var live = await tx.get(groupRef);
      if (!live.exists()) throw new Error("missing");
      var next = api.nextMemberCount(live.data().memberCount, -1, api.groupCap(live.data()));
      tx.delete(fb.firestoreMod.doc(fb.db, "groups", groupId, "members", uid));
      tx.update(groupRef, { memberCount: next.memberCount, status: live.data().status === "archived" ? "archived" : next.status });
    });
    try {
      await fb.firestoreMod.deleteDoc(fb.firestoreMod.doc(fb.db, "users", uid, "memberships", groupId));
    } catch (err) {}
    setFeedback("Member removed.");
    await loadGroupDetail(groupId);
    render();
  }

  async function saveHostSettings(groupId, form) {
    var api = groupsApi();
    var cat = catalog();
    if (!api.validGroupName(form.name)) {
      setFeedback("Use a group name between 3 and 80 characters.");
      return;
    }
    if (!api.validVisibility(form.visibility)) {
      setFeedback("Choose public or private.");
      return;
    }
    var sizeCheck = api.canSetMaxMembers(form.maxMembers, state.activeGroup && state.activeGroup.memberCount);
    if (!sizeCheck.ok) {
      setFeedback(sizeCheck.reason === "belowCount" ? "Size cannot go below the current enrolled count." : "Pick a group size from 2 to 20.");
      return;
    }
    var hostVideoCall = form.hostVideoCall === true;
    if (!api.validCallSchedule(form.callSchedule || null, hostVideoCall)) {
      setFeedback("Pick a Sunday time and timezone for the video call.");
      return;
    }
    var videoCallUrl = "";
    if (hostVideoCall) {
      var urlCheck = cat.validateMeetingUrl(form.videoCallUrl);
      if (!urlCheck.ok) {
        setFeedback("Use an https:// Zoom, Google Meet, or Microsoft Teams link.");
        return;
      }
      videoCallUrl = urlCheck.url;
    }
    if (previewMode()) {
      setFeedback("Preview mode cannot save host changes.");
      return;
    }
    var fb = firebase();
    await fb.firestoreMod.updateDoc(fb.firestoreMod.doc(fb.db, "groups", groupId), {
      name: api.clampName(form.name),
      description: api.clampDescription(form.description),
      visibility: form.visibility,
      maxMembers: sizeCheck.maxMembers,
      status: (state.activeGroup && state.activeGroup.status === "archived") ? "archived" : sizeCheck.status,
      hostVideoCall: hostVideoCall,
      callSchedule: hostVideoCall ? form.callSchedule : null
    });
    await fb.firestoreMod.setDoc(fb.firestoreMod.doc(fb.db, "groups", groupId, "private", "config"), {
      videoCallUrl: videoCallUrl,
      inviteCode: (state.activeGroup && state.activeGroup.inviteCode) || (state.privateConfig && state.privateConfig.inviteCode) || ""
    });
    setFeedback("Group details saved.");
    await loadGroupDetail(groupId);
    render();
  }

  function currentPlan() {
    var group = state.activeGroup;
    var cat = catalog();
    if (!group || !cat) return null;
    var paceId = state.selectedPace || cat.defaultPace(group.certId);
    return cat.buildStudyPlan({
      certId: group.certId,
      paceId: paceId,
      startDate: group.startDate,
      hostVideoCall: group.hostVideoCall === true,
      callSchedule: group.callSchedule,
      groupName: group.name
    });
  }

  function certName(certId) {
    var cert = catalog() && catalog().getCert(certId);
    return cert ? cert.name : certId;
  }

  function renderGroupCard(group, options) {
    var opts = options || {};
    var api = groupsApi();
    var card = el("article", { className: "card group-card" }, [
      el("p", { className: "section-kicker", text: group.provider || "" }),
      el("h3", { text: group.name }),
      el("p", { className: "section-copy", text: certName(group.certId) }),
      occupancyNode(group),
      el("p", { className: "group-meta", text: api.hostLabel(group) }),
      el("p", { className: "group-meta", text: group.hostVideoCall ? "Biweekly Sunday calls" : "Async-only" })
    ]);
    var actions = el("div", { className: "invite-actions" });
    actions.appendChild(el("button", {
      type: "button",
      className: "btn btn-primary",
      "data-groups-action": "open-group",
      "data-group-id": group.id,
      text: group.id === api.FLAGSHIP_GROUP_ID ? "Open Group #1" : "Open group"
    }));
    if (opts.join && !isMemberOf(group.id)) {
      actions.appendChild(el("button", {
        type: "button",
        className: "btn btn-ghost",
        "data-groups-action": "join-public",
        "data-group-id": group.id,
        "data-code": group.inviteCode || "",
        text: api.canJoinGroup(group).ok ? "Join" : "Full"
      }));
    }
    if (opts.admin) {
      actions.appendChild(el("button", {
        type: "button",
        className: "btn btn-ghost",
        "data-groups-action": "archive-group",
        "data-group-id": group.id,
        text: "Archive"
      }));
      actions.appendChild(el("button", {
        type: "button",
        className: "btn btn-ghost",
        "data-groups-action": "rotate-invite",
        "data-group-id": group.id,
        text: "Rotate invite"
      }));
    }
    card.appendChild(actions);
    return card;
  }

  function renderTabs() {
    var nav = document.getElementById("groups-tabs");
    if (!nav) return;
    while (nav.firstChild) nav.removeChild(nav.firstChild);
    var tabs = [
      { id: "mine", label: "My Study Groups" },
      { id: "browse", label: "Browse Open Groups" },
      { id: "join", label: "Join by Invite" },
      { id: "create", label: "Create a Study Group" }
    ];
    if (isAdmin()) tabs.push({ id: "admin", label: "All Groups" });
    tabs.forEach(function (tab) {
      nav.appendChild(el("button", {
        type: "button",
        className: "btn groups-tab" + (state.tab === tab.id ? " is-selected" : " btn-ghost"),
        "data-groups-action": "show-tab",
        "data-tab": tab.id,
        "aria-pressed": state.tab === tab.id ? "true" : "false",
        "aria-current": state.tab === tab.id ? "page" : null,
        text: tab.label
      }));
    });
  }

  function formatEnrolledAt(value) {
    if (!value) return "Enrollment date pending";
    if (value === "preview") return "Enrolled in preview";
    var ms = value && typeof value.toDate === "function" ? value.toDate().getTime() : Date.parse(value);
    if (!ms && value && value.seconds) ms = value.seconds * 1000;
    if (!ms) return "Enrolled";
    try {
      return "Enrolled " + new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    } catch (err) {
      return "Enrolled";
    }
  }

  function paceLabelFor(group, membership) {
    var cat = catalog();
    var paceId = (membership && membership.pace) || defaultPaceFor(group);
    var pace = cat && cat.getPace ? cat.getPace(paceId) : null;
    return pace ? pace.label : "Pace pending";
  }

  function progressForGroup(group) {
    if (!group || group.certId !== "genai-leader") return null;
    if (root.CourseApp && typeof root.CourseApp.getProgressView === "function") {
      return Number(root.CourseApp.getProgressView().percent) || 0;
    }
    return 0;
  }

  function renderMineBubble(group) {
    var membership = state.memberships[group.id] || group.membership || {};
    var current = group.id === readActiveGroupId();
    var progress = progressForGroup(group);
    var bubble = el("article", {
      className: "my-group-bubble" + (current ? " is-current" : ""),
      "data-group-id": group.id
    });
    var open = el("button", {
      type: "button",
      className: "my-group-bubble-main",
      "data-groups-action": "open-group",
      "data-group-id": group.id,
      "aria-label": "Open " + (group.name || "study group") + " in Hub"
    });
    var head = el("div", { className: "my-group-bubble-head" }, [
      el("p", { className: "section-kicker", text: certName(group.certId) }),
      current ? el("span", { className: "current-chip", text: "Current" }) : null
    ]);
    open.appendChild(head);
    open.appendChild(el("h3", { text: group.name || "Study group" }));
    open.appendChild(el("span", { className: "pace-pill", text: paceLabelFor(group, membership) }));
    open.appendChild(el("p", { className: "group-meta", text: formatEnrolledAt(membership.enrolledAt || membership.joinedAt) }));
    open.appendChild(occupancyNode(group));
    if (progress != null) {
      var meter = el("div", { className: "my-group-progress" }, [
        el("p", { className: "group-meta", text: "Progress " + progress + "%" })
      ]);
      var bar = el("div", { className: "enroll-bar", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(progress) });
      var fill = el("span", { className: "enroll-bar-fill" });
      fill.style.width = progress + "%";
      bar.appendChild(fill);
      meter.appendChild(bar);
      open.appendChild(meter);
    } else {
      open.appendChild(el("p", { className: "group-meta", text: "Open Hub to track progress" }));
    }
    bubble.appendChild(open);
    var host = session() && group.hostUid === session().uid;
    bubble.appendChild(el("button", {
      type: "button",
      className: host && groupsApi().memberCountOf(group) > 1 ? "btn btn-danger" : "btn btn-ghost",
      "data-groups-action": host && groupsApi().memberCountOf(group) > 1 ? "delete-group" : "leave-group",
      "data-group-id": group.id,
      text: host && groupsApi().memberCountOf(group) > 1 ? "Delete group" : (host ? "Leave and delete group" : "Leave group")
    }));
    return bubble;
  }

  function renderMine(rootNode) {
    rootNode.appendChild(el("h2", { text: "My groups" }));
    rootNode.appendChild(el("p", { className: "section-copy", text: "Your enrolled courses and study groups. Tap a bubble to open it in Hub." }));
    if (!isSignedIn()) {
      rootNode.appendChild(el("p", { className: "empty-state", text: "Sign in with Google to see your study groups." }));
      return;
    }
    if (!state.myGroups.length) {
      var empty = el("div", { className: "my-groups-empty" }, [
        el("p", { className: "empty-state", text: "You have not enrolled in a study group yet. Pick a group, then tap Yes, I'm in." }),
        el("div", { className: "landing-hero-actions" }, [
          el("button", { type: "button", className: "btn btn-primary", "data-groups-action": "show-tab", "data-tab": "browse", text: "Browse open groups" }),
          el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "show-tab", "data-tab": "join", text: "Join by invite" })
        ])
      ]);
      rootNode.appendChild(empty);
      return;
    }
    if (state.feedback === "You're enrolled in this study group." || state.feedback === "You're enrolled.") {
      state.feedback = "";
    }
    var grid = el("div", { className: "my-group-bubbles" });
    state.myGroups.forEach(function (group) {
      grid.appendChild(renderMineBubble(group));
    });
    rootNode.appendChild(grid);
  }

  function renderBrowse(rootNode) {
    var api = groupsApi();
    var cat = catalog();
    rootNode.appendChild(el("h2", { text: "Browse Open Groups" }));
    rootNode.appendChild(el("p", { className: "section-copy", text: "Public groups only. Meeting links and member lists stay inside each group." }));
    var filters = el("div", { className: "group-filters" });
    var search = el("input", {
      className: "search-field",
      id: "groups-browse-search",
      type: "search",
      maxlength: "80",
      placeholder: "Search groups, certs, or hosts",
      value: state.browseQuery
    });
    search.value = state.browseQuery;
    filters.appendChild(search);
    var provider = el("select", { className: "search-field chat-select", id: "groups-browse-provider" });
    provider.appendChild(el("option", { value: "all", text: "All providers" }));
    (cat.PROVIDERS || []).forEach(function (item) {
      provider.appendChild(el("option", { value: item.name, text: item.name }));
    });
    provider.value = state.browseProvider;
    filters.appendChild(provider);
    var cert = el("select", { className: "search-field chat-select", id: "groups-browse-cert" });
    cert.appendChild(el("option", { value: "all", text: "All certifications" }));
    (cat.CERTS || []).forEach(function (item) {
      cert.appendChild(el("option", { value: item.id, text: item.name }));
    });
    cert.value = state.browseCert;
    filters.appendChild(cert);
    filters.appendChild(el("button", {
      type: "button",
      className: "btn btn-ghost" + (state.browseOpenOnly ? " is-selected" : ""),
      "data-groups-action": "toggle-open-only",
      "aria-pressed": state.browseOpenOnly ? "true" : "false",
      text: "Open spots only"
    }));
    rootNode.appendChild(filters);
    var visible = api.filterPublicGroups(state.groups, {
      query: state.browseQuery,
      provider: state.browseProvider,
      certId: state.browseCert,
      openOnly: state.browseOpenOnly
    });
    if (!visible.length) {
      rootNode.appendChild(el("p", { className: "empty-state", text: "No public groups match those filters." }));
      return;
    }
    var grid = el("div", { className: "group-grid" });
    visible.forEach(function (group) { grid.appendChild(renderGroupCard(group, { join: true })); });
    rootNode.appendChild(grid);
  }

  function renderJoin(rootNode) {
    rootNode.appendChild(el("h2", { text: "Join by Invite Code" }));
    rootNode.appendChild(el("p", { className: "section-copy", text: "Works for public and private groups. Paste a code or open an invite link." }));
    var form = el("form", { id: "groups-join-form", className: "group-form" });
    form.appendChild(el("label", { for: "groups-join-code", text: "Invite code" }));
    form.appendChild(el("input", {
      className: "search-field",
      id: "groups-join-code",
      maxlength: "12",
      autocomplete: "off",
      spellcheck: "false"
    }));
    form.appendChild(el("button", { type: "submit", className: "btn btn-primary", text: "Join group" }));
    rootNode.appendChild(form);
  }

  function renderCreate(rootNode) {
    var cat = catalog();
    rootNode.appendChild(el("h2", { text: "Create a Study Group" }));
    rootNode.appendChild(el("p", { className: "section-copy", text: "Pick a preset certification and a group size from 2 to 20. Custom certifications are not available." }));
    if (!isSignedIn()) {
      rootNode.appendChild(el("p", { className: "empty-state", text: "Sign in with a verified Google account to create a group." }));
    }
    var form = el("form", { id: "groups-create-form", className: "group-form" });
    form.appendChild(el("label", { for: "groups-create-name", text: "Group name" }));
    form.appendChild(el("input", { className: "search-field", id: "groups-create-name", maxlength: "80", required: true }));
    form.appendChild(el("label", { for: "groups-create-description", text: "Description" }));
    form.appendChild(el("input", { className: "search-field", id: "groups-create-description", maxlength: "280" }));
    form.appendChild(sizePicker(state.createSize || 20, 2));
    form.appendChild(el("label", { for: "groups-create-cert", text: "Certification" }));
    var cert = el("select", { className: "search-field chat-select", id: "groups-create-cert", required: true });
    (cat.PROVIDERS || []).forEach(function (provider) {
      var groupEl = document.createElement("optgroup");
      groupEl.label = provider.name;
      (cat.CERTS || []).filter(function (item) { return item.providerId === provider.id; }).forEach(function (item) {
        groupEl.appendChild(el("option", { value: item.id, text: item.name + " · " + item.level }));
      });
      cert.appendChild(groupEl);
    });
    form.appendChild(cert);
    form.appendChild(el("label", { for: "groups-create-start", text: "Start date" }));
    form.appendChild(el("input", { className: "search-field", id: "groups-create-start", type: "date", required: true }));
    form.appendChild(el("p", { className: "composer-label", text: "Visibility" }));
    var vis = el("div", { className: "pace-choices", role: "group", "aria-label": "Group visibility" }, [
      el("label", { className: "group-radio" }, [
        el("input", { type: "radio", name: "groups-visibility", value: "public", checked: true }),
        " Public / Searchable"
      ]),
      el("label", { className: "group-radio" }, [
        el("input", { type: "radio", name: "groups-visibility", value: "private" }),
        " Private (invite code only)"
      ])
    ]);
    form.appendChild(vis);
    form.appendChild(el("label", { className: "group-radio" }, [
      el("input", { type: "checkbox", id: "groups-create-call" }),
      " Host a biweekly Sunday video call"
    ]));
    var callFields = el("div", { id: "groups-create-call-fields", hidden: true });
    callFields.appendChild(el("label", { for: "groups-create-time", text: "Sunday time" }));
    callFields.appendChild(el("input", { className: "search-field", id: "groups-create-time", type: "time", value: "18:00" }));
    callFields.appendChild(el("label", { for: "groups-create-tz", text: "Timezone" }));
    var tz = el("select", { className: "search-field chat-select", id: "groups-create-tz" });
    ["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "UTC", "Europe/London", "Asia/Kolkata"].forEach(function (zone) {
      tz.appendChild(el("option", { value: zone, text: zone }));
    });
    var localTz = "UTC";
    try { localTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (err) { localTz = "UTC"; }
    var hasLocalTz = false;
    Array.prototype.forEach.call(tz.options, function (option) {
      if (option.value === localTz) hasLocalTz = true;
    });
    if (!hasLocalTz) tz.appendChild(el("option", { value: localTz, text: localTz }));
    tz.value = localTz;
    callFields.appendChild(tz);
    callFields.appendChild(el("label", { for: "groups-create-url", text: "Meeting link" }));
    callFields.appendChild(el("input", {
      className: "search-field",
      id: "groups-create-url",
      type: "url",
      placeholder: "https://meet.google.com/..."
    }));
    form.appendChild(callFields);
    form.appendChild(el("button", { type: "submit", className: "btn btn-primary", text: "Create group" }));
    rootNode.appendChild(form);
  }

  function renderAdmin(rootNode) {
    rootNode.appendChild(el("h2", { text: "All Groups" }));
    rootNode.appendChild(el("p", { className: "section-copy", text: "Super Admin view of public, private, and archived groups." }));
    if (!state.allGroups.length) {
      rootNode.appendChild(el("p", { className: "empty-state", text: "No groups yet." }));
      return;
    }
    var grid = el("div", { className: "group-grid" });
    state.allGroups.forEach(function (group) { grid.appendChild(renderGroupCard(group, { admin: true })); });
    rootNode.appendChild(grid);
  }

  function localZone() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (err) { return "UTC"; }
  }

  function renderDetail() {
    var view = document.getElementById("group-detail-view");
    var home = document.getElementById("groups-view");
    if (!view) return;
    var group = state.activeGroup;
    var showing = Boolean(group) && document.body.classList.contains("is-group-detail");
    view.hidden = !showing;
    if (home) home.hidden = showing || !document.body.classList.contains("is-groups");
    if (!showing || !group) return;
    while (view.firstChild) view.removeChild(view.firstChild);
    var cat = catalog();
    var api = groupsApi();
    var user = session();
    var isHost = Boolean(user && group.hostUid === user.uid) || isAdmin();
    view.appendChild(el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "back-home", text: "Back to Groups" }));
    view.appendChild(el("p", { className: "eyebrow", text: group.provider || "" }));
    view.appendChild(el("h1", { text: group.name }));
    view.appendChild(el("p", { className: "hero-lead", text: certName(group.certId) }));
    view.appendChild(occupancyNode(group));
    if (group.id === api.FLAGSHIP_GROUP_ID) {
      view.appendChild(el("button", {
        type: "button",
        className: "btn btn-primary",
        "data-platform": "explore-course",
        text: "Open the Generative AI Leader hub"
      }));
    }
    var paces = cat.pacesForCert(group.certId);
    if (!state.selectedPace) state.selectedPace = cat.defaultPace(group.certId);
    var paceRow = el("div", { className: "pace-choices", role: "group", "aria-label": "Study pace" });
    paces.forEach(function (pace) {
      paceRow.appendChild(el("button", {
        type: "button",
        className: "btn btn-ghost pace-choice" + (state.selectedPace === pace.id ? " is-selected" : ""),
        "data-groups-action": "select-pace",
        "data-pace": pace.id,
        "aria-pressed": state.selectedPace === pace.id ? "true" : "false",
        text: pace.label + " (" + pace.hoursLabel + ")"
      }));
    });
    view.appendChild(paceRow);
    var plan = currentPlan();
    var exportRow = el("div", { className: "invite-actions" }, [
      el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "copy-plan", text: "Copy plan" })
    ]);
    view.appendChild(exportRow);
    if (platform() && typeof platform().weeklyPlanEmailCard === "function") {
      view.appendChild(platform().weeklyPlanEmailCard("group"));
    }
    var grid = el("div", { className: "plan-grid" });
    (plan && plan.weeks || []).forEach(function (week) {
      var list = el("ul", { className: "hours-list" });
      (week.items || []).forEach(function (item) { list.appendChild(el("li", { text: item })); });
      grid.appendChild(el("article", { className: "overview-card" }, [
        el("p", { className: "section-kicker", text: week.label }),
        el("h3", { text: week.title }),
        list
      ]));
    });
    view.appendChild(grid);
    if (group.hostVideoCall && group.callSchedule) {
      var callCard = el("section", { className: "card", id: "group-call-card" }, [
        el("h2", { text: "Biweekly Sunday video call" }),
        el("p", { className: "section-copy", text: "Hosted every other Sunday at " + group.callSchedule.time + " " + group.callSchedule.timezone + "." })
      ]);
      (plan.callDates || []).forEach(function (dateStr) {
        callCard.appendChild(el("p", {
          className: "group-meta",
          text: cat.formatCallInZone(dateStr, group.callSchedule.time, group.callSchedule.timezone, localZone()) + " · your local time"
        }));
      });
      if (state.privateConfig && state.privateConfig.videoCallUrl) {
        callCard.appendChild(el("a", {
          className: "btn btn-primary",
          href: state.privateConfig.videoCallUrl,
          target: "_blank",
          rel: "noopener noreferrer",
          text: "Join video call"
        }));
      } else {
        callCard.appendChild(el("p", { className: "privacy-note", text: "The meeting link is visible to group members after you join." }));
      }
      view.appendChild(callCard);
    }
    if (state.members.length) {
      var roster = el("section", { className: "card" }, [el("h2", { text: "Members" })]);
      state.members.forEach(function (member) {
        var row = el("div", { className: "group-member-row" }, [
          el("span", { text: (member.nickname || "Study") + (member.role === "host" ? " · Host" : "") })
        ]);
        if (isHost && member.uid !== group.hostUid) {
          row.appendChild(el("button", {
            type: "button",
            className: "btn btn-ghost",
            "data-groups-action": "remove-member",
            "data-uid": member.uid,
            text: "Remove"
          }));
        }
        roster.appendChild(row);
      });
      view.appendChild(roster);
    }
    if (isHost) {
      var host = el("section", { className: "card", id: "group-host-controls" }, [el("h2", { text: "Host controls" })]);
      var form = el("form", { id: "groups-host-form", className: "group-form" });
      form.appendChild(el("label", { for: "groups-host-name", text: "Group name" }));
      var nameInput = el("input", { className: "search-field", id: "groups-host-name", maxlength: "80" });
      nameInput.value = group.name || "";
      form.appendChild(nameInput);
      form.appendChild(el("label", { for: "groups-host-description", text: "Description" }));
      var descInput = el("input", { className: "search-field", id: "groups-host-description", maxlength: "280" });
      descInput.value = group.description || "";
      form.appendChild(descInput);
      form.appendChild(el("label", { for: "groups-host-size", text: "Group size" }));
      var sizeInput = el("input", { className: "search-field", id: "groups-host-size", type: "number", min: String(Math.max(2, api.memberCountOf(group))), max: "20" });
      sizeInput.value = String(api.groupCap(group));
      form.appendChild(sizeInput);
      form.appendChild(el("label", { for: "groups-host-visibility", text: "Visibility" }));
      var vis = el("select", { className: "search-field chat-select", id: "groups-host-visibility" }, [
        el("option", { value: "public", text: "Public / Searchable" }),
        el("option", { value: "private", text: "Private (invite code only)" })
      ]);
      vis.value = group.visibility || "public";
      form.appendChild(vis);
      form.appendChild(el("label", { className: "group-radio" }, [
        el("input", { type: "checkbox", id: "groups-host-call" }),
        " Host a biweekly Sunday video call"
      ]));
      form.appendChild(el("label", { for: "groups-host-time", text: "Sunday time" }));
      var time = el("input", { className: "search-field", id: "groups-host-time", type: "time" });
      time.value = (group.callSchedule && group.callSchedule.time) || "18:00";
      form.appendChild(time);
      form.appendChild(el("label", { for: "groups-host-tz", text: "Timezone" }));
      var hostTz = el("select", { className: "search-field chat-select", id: "groups-host-tz" });
      ["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "UTC", "Europe/London", "Asia/Kolkata"].forEach(function (zone) {
        hostTz.appendChild(el("option", { value: zone, text: zone }));
      });
      var hostZone = (group.callSchedule && group.callSchedule.timezone) || localZone();
      var hasHostZone = false;
      Array.prototype.forEach.call(hostTz.options, function (option) {
        if (option.value === hostZone) hasHostZone = true;
      });
      if (!hasHostZone) hostTz.appendChild(el("option", { value: hostZone, text: hostZone }));
      hostTz.value = hostZone;
      form.appendChild(hostTz);
      form.appendChild(el("label", { for: "groups-host-url", text: "Meeting link" }));
      var url = el("input", { className: "search-field", id: "groups-host-url", type: "url" });
      url.value = (state.privateConfig && state.privateConfig.videoCallUrl) || "";
      form.appendChild(url);
      form.appendChild(el("p", { className: "group-meta", text: "Invite code: " + (group.inviteCode || "") }));
      form.appendChild(el("button", { type: "submit", className: "btn btn-primary", text: "Save group details" }));
      host.appendChild(form);
      if (user && group.hostUid === user.uid) host.appendChild(chatPostEmailSwitch(group));
      host.appendChild(el("div", { className: "invite-actions" }, [
        el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "copy-invite", text: "Copy invite link" }),
        el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "rotate-invite", "data-group-id": group.id, text: "Rotate invite code" }),
        el("button", { type: "button", className: "btn btn-danger", "data-groups-action": "delete-group", "data-group-id": group.id, text: "Delete group" })
      ]));
      view.appendChild(host);
    } else if (user && isMemberOf(group.id)) {
      view.appendChild(el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "leave-group", "data-group-id": group.id, text: "Leave group" }));
    }
    view.appendChild(el("p", { className: "invite-feedback", "data-groups-feedback": true, role: "status", text: state.feedback }));
    var hostCall = document.getElementById("groups-host-call");
    if (hostCall) hostCall.checked = group.hostVideoCall === true;
  }

  function isMemberOf(groupId) {
    var user = session();
    if (root.MyGroups && typeof root.MyGroups.isEnrolled === "function") {
      return root.MyGroups.isEnrolled(state.myGroups, groupId, state.memberships, state.members, user && user.uid);
    }
    return (state.myGroups || []).some(function (group) { return group && group.id === groupId; })
      || Boolean(state.memberships && state.memberships[groupId]);
  }

  function clearStaleEnrollFeedback() {
    if (state.feedback === "You're enrolled in this study group." || state.feedback === "You're enrolled.") {
      state.feedback = "";
    }
  }

  async function repairOwnMembership(groupId) {
    var user = session();
    if (!user || previewMode() || !groupId) return;
    var fb = firebase();
    var membershipRef = fb.firestoreMod.doc(fb.db, "users", user.uid, "memberships", groupId);
    var memberRef = fb.firestoreMod.doc(fb.db, "groups", groupId, "members", user.uid);
    var groupRef = fb.firestoreMod.doc(fb.db, "groups", groupId);
    var membershipSnap = null;
    var memberSnap = null;
    var groupSnap = null;
    try { membershipSnap = await fb.firestoreMod.getDoc(membershipRef); } catch (err) { membershipSnap = null; }
    try { memberSnap = await fb.firestoreMod.getDoc(memberRef); } catch (err) { memberSnap = null; }
    try { groupSnap = await fb.firestoreMod.getDoc(groupRef); } catch (err) { groupSnap = null; }
    var hasMembership = Boolean(membershipSnap && membershipSnap.exists());
    var hasMember = Boolean(memberSnap && memberSnap.exists());
    var group = groupSnap && groupSnap.exists() ? groupFromSnap(groupSnap) : null;
    var status = root.MyGroups && root.MyGroups.membershipState
      ? root.MyGroups.membershipState(hasMembership, hasMember)
      : (hasMembership && hasMember ? "enrolled" : "none");
    if (status === "repair-membership" && hasMember) {
      try {
        await fb.firestoreMod.setDoc(membershipRef, membershipWrite(group || { id: groupId, certId: "genai-leader" }, "member", defaultPaceFor(group), fb));
      } catch (err) {}
      return;
    }
    if (status !== "repair-member" || !group || group.visibility !== "public") return;
    var api = groupsApi();
    if (!api.canJoinGroup(group).ok) return;
    var next = api.nextMemberCount(group.memberCount, 1, api.groupCap(group));
    if (!next.ok) return;
    var memberPayload = {
      uid: user.uid,
      nickname: profile().nickname || "Study",
      avatar: profile().avatarId || "owl",
      accentColor: profile().accentColor || "teal",
      role: "member",
      joinCode: group.inviteCode || "",
      joinedAt: fb.firestoreMod.serverTimestamp()
    };
    try {
      var batch = fb.firestoreMod.writeBatch(fb.db);
      batch.set(memberRef, memberPayload);
      batch.update(groupRef, { memberCount: next.memberCount, status: next.status });
      await batch.commit();
    } catch (err) {}
  }

  function renderHostControls(rootNode, group, prefix) {
    var host = el("section", { className: "card", id: prefix + "-host-controls" }, [el("h2", { text: "Host controls" })]);
    var form = el("form", { id: prefix + "-host-form", className: "group-form" });
    form.appendChild(el("label", { for: prefix + "-host-name", text: "Group name" }));
    var nameInput = el("input", { className: "search-field", id: prefix + "-host-name", maxlength: "80" });
    nameInput.value = group.name || "";
    form.appendChild(nameInput);
    form.appendChild(el("label", { for: prefix + "-host-description", text: "Description" }));
    var descInput = el("input", { className: "search-field", id: prefix + "-host-description", maxlength: "280" });
    descInput.value = group.description || "";
    form.appendChild(descInput);
    form.appendChild(el("label", { for: prefix + "-host-size", text: "Group size" }));
    var sizeInput = el("input", { className: "search-field", id: prefix + "-host-size", type: "number", min: "2", max: "20" });
    sizeInput.value = String(groupsApi().groupCap(group));
    form.appendChild(sizeInput);
    form.appendChild(el("label", { for: prefix + "-host-visibility", text: "Visibility" }));
    var vis = el("select", { className: "search-field chat-select", id: prefix + "-host-visibility" }, [
      el("option", { value: "public", text: "Public / Searchable" }),
      el("option", { value: "private", text: "Private (invite code only)" })
    ]);
    vis.value = group.visibility || "public";
    form.appendChild(vis);
    form.appendChild(el("label", { className: "group-radio" }, [
      el("input", { type: "checkbox", id: prefix + "-host-call" }),
      " Host a biweekly Sunday video call"
    ]));
    form.appendChild(el("label", { for: prefix + "-host-time", text: "Sunday time" }));
    var time = el("input", { className: "search-field", id: prefix + "-host-time", type: "time" });
    time.value = (group.callSchedule && group.callSchedule.time) || "18:00";
    form.appendChild(time);
    form.appendChild(el("label", { for: prefix + "-host-tz", text: "Timezone" }));
    var hostTz = el("select", { className: "search-field chat-select", id: prefix + "-host-tz" });
    ["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "UTC", "Europe/London", "Asia/Kolkata"].forEach(function (zone) {
      hostTz.appendChild(el("option", { value: zone, text: zone }));
    });
    var hostZone = (group.callSchedule && group.callSchedule.timezone) || localZone();
    var hasHostZone = false;
    Array.prototype.forEach.call(hostTz.options, function (option) {
      if (option.value === hostZone) hasHostZone = true;
    });
    if (!hasHostZone) hostTz.appendChild(el("option", { value: hostZone, text: hostZone }));
    hostTz.value = hostZone;
    form.appendChild(hostTz);
    form.appendChild(el("label", { for: prefix + "-host-url", text: "Meeting link" }));
    var url = el("input", { className: "search-field", id: prefix + "-host-url", type: "url" });
    url.value = (state.privateConfig && state.privateConfig.videoCallUrl) || "";
    form.appendChild(url);
    form.appendChild(el("p", { className: "group-meta", text: "Invite code: " + (group.inviteCode || "") }));
    form.appendChild(el("button", { type: "submit", className: "btn btn-primary", text: "Save group details" }));
    host.appendChild(form);
    if (session() && group.hostUid === session().uid) host.appendChild(chatPostEmailSwitch(group));
    host.appendChild(el("div", { className: "invite-actions" }, [
      el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "copy-invite", text: "Copy invite link" }),
      el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "rotate-invite", "data-group-id": group.id, text: "Rotate invite code" }),
      el("button", { type: "button", className: "btn btn-danger", "data-groups-action": "delete-group", "data-group-id": group.id, text: "Delete group" })
    ]));
    rootNode.appendChild(host);
    var hostCall = document.getElementById(prefix + "-host-call");
    if (hostCall) hostCall.checked = group.hostVideoCall === true;
  }

  function renderManage() {
    var view = document.getElementById("group-manage-view");
    if (!view) return;
    var showing = document.body.classList.contains("is-manage");
    view.hidden = !showing;
    if (!showing) return;
    while (view.firstChild) view.removeChild(view.firstChild);
    var api = groupsApi();
    var cat = catalog();
    var user = session();
    var group = state.activeGroup || currentSwitcherGroup();
    var isHost = Boolean(user && group && group.hostUid === user.uid);
    var canManage = isHost || isAdmin();
    var member = Boolean(group && isMemberOf(group.id));
    view.appendChild(el("p", { className: "eyebrow", text: "Group Management" }));
    view.appendChild(el("h1", { id: "group-manage-title", text: group ? group.name : "Study group" }));
    if (group) view.appendChild(occupancyNode(group));
    if (!group) {
      view.appendChild(el("p", { className: "empty-state", text: "Open a study group to manage it." }));
      view.appendChild(el("button", { type: "button", className: "btn btn-primary", "data-groups-action": "browse-or-create", text: "Browse or Create Group" }));
      return;
    }
    view.appendChild(el("p", { className: "hero-lead", text: certName(group.certId) }));
    var status = !user
      ? "You are browsing without an account."
      : (isHost ? "You host this group." : (member ? "You are a member of this group." : (isAdmin() ? "You are viewing this group as Super Admin." : "You are not a member of this group.")));
    clearStaleEnrollFeedback();
    view.appendChild(el("p", { className: "section-copy", text: status }));
    var details = el("section", { className: "card" }, [
      el("h2", { text: "Group details" }),
      el("p", { className: "group-meta", text: (group.visibility === "private" ? "Private" : "Public") + " · " + (group.status || "open") }),
      el("p", { className: "group-meta", text: "Pace options: " + ((cat && cat.pacesForCert(group.certId)) || []).map(function (pace) { return pace.label; }).join(", ") }),
      el("p", { className: "group-meta", text: group.hostVideoCall ? "Biweekly Sunday calls" : "Async-only" }),
      el("p", { className: "group-meta", text: api.hostLabel(group) })
    ]);
    if (member || canManage) {
      details.appendChild(el("p", { className: "group-meta", text: "Invite code: " + (group.inviteCode || "Available after you join") }));
      details.appendChild(el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "copy-invite", text: "Copy invite link" }));
    } else if (group.visibility === "public") {
      details.appendChild(el("p", { className: "privacy-note", text: "Join this public group to use the invite link and member tools." }));
    }
    view.appendChild(details);
    if (state.members.length && (member || canManage)) {
      var roster = el("section", { className: "card" }, [el("h2", { text: "Members" })]);
      state.members.forEach(function (item) {
        var row = el("div", { className: "group-member-row" }, [
          el("span", { text: (item.nickname || "Study") + (item.role === "host" ? " · Host" : "") })
        ]);
        if (canManage && item.uid !== group.hostUid) {
          row.appendChild(el("button", {
            type: "button",
            className: "btn btn-ghost",
            "data-groups-action": "remove-member",
            "data-uid": item.uid,
            text: "Remove"
          }));
        }
        roster.appendChild(row);
      });
      view.appendChild(roster);
    }
    if (canManage) renderHostControls(view, group, "manage");
    var actions = el("div", { className: "invite-actions" });
    actions.appendChild(el("button", {
      type: "button",
      className: "btn btn-primary",
      "data-groups-action": "open-group",
      "data-group-id": group.id,
      text: "Open this study group"
    }));
    if (user && member && !isHost && group.id !== api.FLAGSHIP_GROUP_ID) {
      actions.appendChild(el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "leave-group", text: "Leave group" }));
    }
    actions.appendChild(el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "create-own-group", text: "Create your own study group" }));
    if (!user) {
      actions.appendChild(el("button", { type: "button", className: "btn btn-ghost", "data-platform": "sign-google", text: "Sign in with Google" }));
    }
    view.appendChild(actions);
    if (isAdmin()) {
      var admin = el("section", { className: "card", id: "manage-all-groups" });
      renderAdmin(admin);
      view.appendChild(admin);
    }
    view.appendChild(el("p", { className: "invite-feedback", "data-groups-feedback": true, role: "status", text: state.feedback }));
  }

  function renderHome() {
    renderTabs();
    var panel = document.getElementById("groups-panel");
    if (!panel) return;
    while (panel.firstChild) panel.removeChild(panel.firstChild);
    if (state.tab === "browse") renderBrowse(panel);
    else if (state.tab === "join") renderJoin(panel);
    else if (state.tab === "create") renderCreate(panel);
    else if (state.tab === "admin") renderAdmin(panel);
    else renderMine(panel);
    panel.appendChild(el("p", { className: "invite-feedback", "data-groups-feedback": true, role: "status", text: state.feedback }));
    var callToggle = document.getElementById("groups-create-call");
    var callFields = document.getElementById("groups-create-call-fields");
    if (callToggle && callFields) {
      callToggle.addEventListener("change", function () {
        callFields.hidden = !callToggle.checked;
      });
    }
  }

  function paceSummary(group) {
    var cat = catalog();
    var paces = cat && group ? cat.pacesForCert(group.certId) : [];
    if (!paces.length) return "Pace set after you join";
    return paces.map(function (pace) { return pace.label; }).join(" · ");
  }

  function formatStartDate(value) {
    if (!value) return "Start date TBA";
    var parsed = new Date(String(value) + "T00:00:00");
    if (Number.isNaN(parsed.getTime())) return String(value);
    try {
      return parsed.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    } catch (err) {
      return String(value);
    }
  }

  function memberLabel(group) {
    return groupsApi().enrolledLabel(group);
  }

  function renderHomeExploreCard(group) {
    var api = groupsApi();
    var joined = isMemberOf(group.id);
    var card = el("article", { className: "card group-card home-group-card" }, [
      el("p", { className: "section-kicker", text: group.provider || "" }),
      el("h3", { text: group.name }),
      el("p", { className: "section-copy", text: certName(group.certId) }),
      el("p", { className: "group-meta", text: paceSummary(group) }),
      el("p", { className: "group-meta", text: "Starts " + formatStartDate(group.startDate) }),
      occupancyNode(group),
      el("p", { className: "group-meta", text: group.hostVideoCall ? "Biweekly Sunday calls" : "Async-only" })
    ]);
    var actions = el("div", { className: "invite-actions" });
    if (joined) {
      actions.appendChild(el("button", {
        type: "button",
        className: "btn btn-primary",
        "data-groups-action": "open-group",
        "data-group-id": group.id,
        text: "Open in Hub"
      }));
    } else if (!isSignedIn()) {
      actions.appendChild(el("button", {
        type: "button",
        className: "btn btn-primary",
        "data-groups-action": "join-public",
        "data-group-id": group.id,
        "data-code": group.inviteCode || "",
        text: "Sign in to join"
      }));
    } else {
      actions.appendChild(el("button", {
        type: "button",
        className: "btn btn-primary",
        "data-groups-action": "join-public",
        "data-group-id": group.id,
        "data-code": group.inviteCode || "",
        text: api.canJoinGroup(group).ok ? "Join" : "Full"
      }));
    }
    card.appendChild(actions);
    return card;
  }

  function renderExploreHome() {
    var grid = document.getElementById("home-open-groups");
    var empty = document.getElementById("home-groups-empty");
    if (!grid) return;
    while (grid.firstChild) grid.removeChild(grid.firstChild);
    var visible = groupsApi().filterPublicGroups(state.groups, {});
    if (!visible.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;
    visible.forEach(function (group) {
      grid.appendChild(renderHomeExploreCard(group));
    });
  }

  function hubHasAccess() {
    return isSignedIn();
  }

  function isFlagshipGroup(group) {
    var api = groupsApi();
    return Boolean(group && (group.id === api.FLAGSHIP_GROUP_ID || group.certId === "genai-leader"));
  }

  function renderHubAltGroup(group) {
    var rootNode = document.getElementById("hub-alt-group");
    if (!rootNode) return;
    while (rootNode.firstChild) rootNode.removeChild(rootNode.firstChild);
    if (!group) return;
    var api = groupsApi();
    var cat = catalog();
    rootNode.appendChild(el("p", { className: "eyebrow", text: group.provider || "Study group" }));
    rootNode.appendChild(el("h1", { text: group.name }));
    rootNode.appendChild(el("p", { className: "hero-lead", text: certName(group.certId) + " · Starts " + formatStartDate(group.startDate) }));
    rootNode.appendChild(occupancyNode(group));
    var commit = el("section", { className: "card commit-card", "data-commit-root": true });
    var prompt = el("div", { "data-commit-prompt": true }, [
      el("h2", { text: "Do you want to commit?" }),
      el("p", { className: "section-copy", text: "Yes, I'm in enrolls you in this study group with your Google account. No extra email is stored." }),
      el("div", { className: "pace-choices", "data-commit-paces": true, role: "group", "aria-label": "Study pace for this group" }),
      el("div", { className: "commit-actions" }, [
        el("button", { type: "button", className: "btn btn-primary", "data-commit-action": "yes", text: "Yes, I'm in" }),
        el("button", { type: "button", className: "btn btn-ghost", "data-commit-action": "not-yet", text: "Not yet" })
      ]),
      el("p", { className: "invite-feedback", "data-commit-feedback": true, role: "status" })
    ]);
    var done = el("div", { "data-commit-done": true, hidden: true }, [
      el("h2", { text: "You're committed!" }),
      el("p", { className: "section-copy", "data-commit-done-copy": true, text: "Your study plan is ready." }),
      el("div", { className: "commit-actions" }, [
        el("a", { className: "btn btn-primary", "data-commit-mailto": true, href: "mailto:", text: "Open study plan email" }),
        el("button", { type: "button", className: "btn btn-ghost", "data-commit-action": "leave", "data-commit-leave": true, text: "Leave group" })
      ])
    ]);
    commit.appendChild(prompt);
    commit.appendChild(el("form", { "data-commit-form": true, hidden: true }));
    commit.appendChild(done);
    commit.appendChild(el("p", { className: "section-copy", "data-commit-note": true, hidden: true, text: "No pressure — browse anytime." }));
    rootNode.appendChild(commit);
    if (!state.selectedPace) state.selectedPace = cat.defaultPace(group.certId);
    var plan = currentPlan();
    var grid = el("div", { className: "plan-grid" });
    (plan && plan.weeks || []).forEach(function (week) {
      var list = el("ul", { className: "hours-list" });
      (week.items || []).forEach(function (item) { list.appendChild(el("li", { text: item })); });
      grid.appendChild(el("article", { className: "overview-card" }, [
        el("p", { className: "section-kicker", text: week.label }),
        el("h3", { text: week.title }),
        list
      ]));
    });
    rootNode.appendChild(el("section", { className: "card" }, [
      el("h2", { text: "Weekly study plan" }),
      el("p", { className: "section-copy", text: "This plan follows the official " + ((cat.getCert(group.certId) || {}).platformName || "training") + " path for your pace." }),
      grid
    ]));
    if (group.hostVideoCall && group.callSchedule) {
      rootNode.appendChild(el("section", { className: "card" }, [
        el("h2", { text: "Biweekly Sunday video call" }),
        el("p", { className: "section-copy", text: "Hosted every other Sunday at " + group.callSchedule.time + " " + group.callSchedule.timezone + "." })
      ]));
    }
    var cert = cat.getCert(group.certId);
    var official = root.CourseOfficialLink && typeof root.CourseOfficialLink.officialCourseLink === "function"
      ? root.CourseOfficialLink.officialCourseLink({ cert: cert })
      : null;
    if (cert && official && official.href) {
      rootNode.appendChild(el("section", { className: "card course-facts" }, [
        el("h2", { text: "Course details" }),
        el("p", { className: "section-copy", text: official.note }),
        el("p", { className: "section-copy", text: cert.summary || cert.name }),
        el("a", {
          className: "btn btn-primary course-facts-link",
          href: official.href,
          target: "_blank",
          rel: "noopener noreferrer",
          text: official.label
        })
      ]));
    }
    rootNode.appendChild(el("p", { className: "privacy-note", text: "Practice Pre-Test, Flashcards, Chat Room, and the progress board stay on the Group #1 Generative AI Leader hub. Switch back to Group #1 for those tools." }));
    rootNode.appendChild(el("p", { className: "invite-feedback", "data-groups-feedback": true, role: "status", text: state.feedback }));
    if (root.StudyPace && typeof root.StudyPace.syncCommit === "function") root.StudyPace.syncCommit();
  }

  function renderHubSpace() {
    var empty = document.getElementById("hub-empty");
    var context = document.getElementById("hub-context");
    var alt = document.getElementById("hub-alt-group");
    var shell = document.getElementById("hub-shell");
    var nav = document.getElementById("hub-nav");
    var chipBar = document.getElementById("hub-chip-bar");
    var viewTitle = document.getElementById("hub-view-title");
    var name = document.getElementById("hub-context-name");
    var hero = document.getElementById("hub-hero-title");
    var onHub = document.body.classList.contains("is-hub");
    var locked = onHub && !hubHasAccess();
    document.body.classList.toggle("hub-locked", locked);
    if (!onHub || locked) document.body.classList.remove("hub-alt-active");
    if (empty) {
      empty.hidden = true;
      empty.classList.add("hidden");
    }
    if (!onHub) {
      if (alt) {
        alt.hidden = true;
        alt.classList.add("hidden");
      }
      return;
    }
    if (locked) {
      if (context) {
        context.hidden = false;
        context.classList.remove("hidden");
      }
      if (root.StudyMilestoneUi && typeof root.StudyMilestoneUi.render === "function") {
        root.StudyMilestoneUi.render();
      }
      if (alt) {
        alt.hidden = true;
        alt.classList.add("hidden");
      }
      if (shell) {
        shell.hidden = true;
        shell.classList.add("hidden");
      }
      if (nav) {
        nav.hidden = true;
        nav.classList.add("hidden");
      }
      if (chipBar) {
        chipBar.hidden = true;
        chipBar.classList.add("hidden");
      }
      if (viewTitle) {
        viewTitle.hidden = true;
        viewTitle.classList.add("hidden");
      }
      var copy = document.getElementById("hub-empty-copy");
      if (copy) {
        copy.textContent = isSignedIn()
          ? "Pick a study group, then tap Yes, I'm in to enroll. Explore open groups on Home, then come back here for your weekly plan, Study tools, and group progress."
          : "Sign in, pick a study group, and tap Yes, I'm in to enroll. Explore open groups on Home, then come back here for your weekly plan, Study tools, and group progress.";
      }
      return;
    }
    var group = currentSwitcherGroup();
    if (name) name.textContent = groupsApi().switcherLabel(group) + (group ? " · " + groupsApi().enrolledLabel(group) : "");
    if (hero && group) {
      hero.textContent = group.id === groupsApi().FLAGSHIP_GROUP_ID
        ? "Currently studying for: Google Cloud Generative AI Leader"
        : "Currently studying for: " + certName(group.certId);
    }
    if (context) {
      context.hidden = false;
      context.classList.remove("hidden");
    }
    var flagship = isFlagshipGroup(group);
    if (alt) {
      alt.hidden = flagship;
      alt.classList.toggle("hidden", flagship);
      if (!flagship) renderHubAltGroup(group);
    }
    if (shell) {
      shell.hidden = !flagship;
      shell.classList.toggle("hidden", !flagship);
    }
    if (nav) {
      nav.hidden = false;
      nav.classList.remove("hidden");
    }
    if (chipBar) {
      chipBar.hidden = false;
      chipBar.classList.remove("hidden");
    }
    if (viewTitle) {
      viewTitle.hidden = false;
      viewTitle.classList.remove("hidden");
    }
    document.body.classList.toggle("hub-alt-active", !flagship);
    if (root.StudyMilestoneUi && typeof root.StudyMilestoneUi.render === "function") {
      root.StudyMilestoneUi.render();
    }
  }

  function renderAppNav() {
    var current = document.body.classList.contains("is-manage")
      ? "manage"
      : (document.body.classList.contains("is-groups") || document.body.classList.contains("is-group-detail")
        ? "groups"
        : (document.body.classList.contains("is-hub") ? "hub" : "home"));
    document.querySelectorAll("[data-app-nav]").forEach(function (btn) {
      var selected = btn.getAttribute("data-app-nav") === current;
      if (selected) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });
  }

  function renderChrome() {
    renderSwitcher();
    renderAppNav();
  }

  function render() {
    renderChrome();
    renderHome();
    renderExploreHome();
    renderHubSpace();
    renderDetail();
    renderManage();
    renderLeaveSheet();
    renderCommitLeave();
  }

  function renderCommitLeave() {
    var enrolled = isMemberOf(state.activeGroupId);
    document.querySelectorAll("[data-commit-leave]").forEach(function (node) {
      node.hidden = !enrolled;
    });
  }

  async function refresh() {
    state.loading = true;
    try {
      if (isAdmin()) await ensureFlagshipGroup();
      await loadPublicGroups();
      await loadMyGroups();
      await loadAllGroups();
    } catch (err) {
      if (previewMode()) seedPreview();
    }
    if (!state.activeGroupId) writeActiveGroupId(readActiveGroupId());
    try { await loadGroupDetail(state.activeGroupId); } catch (err) {}
    state.loading = false;
    render();
  }

  function showTab(tab) {
    state.tab = tab || "mine";
    document.body.classList.remove("is-group-detail");
    if (platform() && platform().showGroupsHome) platform().showGroupsHome();
    render();
  }

  async function openGroup(groupId) {
    writeActiveGroupId(groupId);
    closeSwitcher();
    try { await loadGroupDetail(groupId); } catch (err) {}
    state.selectedPace = catalog().defaultPace((state.activeGroup && state.activeGroup.certId) || "genai-leader");
    if ((isMemberOf(groupId) || groupId === groupsApi().FLAGSHIP_GROUP_ID) && platform() && platform().showHub) {
      document.body.classList.remove("is-group-detail");
      platform().showHub("overview");
      render();
      return;
    }
    document.body.classList.add("is-group-detail");
    if (platform() && platform().showGroupDetail) platform().showGroupDetail(groupId);
    render();
  }

  async function selectGroup(groupId) {
    writeActiveGroupId(groupId);
    closeSwitcher();
    await loadGroupDetail(groupId);
    state.selectedPace = catalog().defaultPace((state.activeGroup && state.activeGroup.certId) || "genai-leader");
    if (document.body.classList.contains("is-manage") && platform() && platform().showGroupManagement) {
      platform().showGroupManagement();
      render();
      return;
    }
    if (platform() && platform().showHub) {
      document.body.classList.remove("is-group-detail");
      platform().showHub("overview");
      render();
      return;
    }
    await openGroup(groupId);
  }

  async function showManagement() {
    closeSwitcher();
    var groupId = state.activeGroupId || readActiveGroupId();
    writeActiveGroupId(groupId);
    try { await loadGroupDetail(groupId); } catch (err) {}
    document.body.classList.remove("is-group-detail");
    if (platform() && platform().showGroupManagement) platform().showGroupManagement();
    render();
  }

  async function openActiveHub() {
    var groupId = state.activeGroupId || readActiveGroupId();
    writeActiveGroupId(groupId);
    try { await loadGroupDetail(groupId); } catch (err) {}
    if (platform() && platform().showHub) {
      platform().showHub("overview");
      render();
      return;
    }
    await openGroup(groupId);
  }

  function readCreateForm() {
    var callOn = document.getElementById("groups-create-call");
    var vis = document.querySelector("input[name='groups-visibility']:checked");
    return {
      name: (document.getElementById("groups-create-name") || {}).value,
      certId: (document.getElementById("groups-create-cert") || {}).value,
      startDate: (document.getElementById("groups-create-start") || {}).value,
      visibility: vis ? vis.value : "public",
      hostVideoCall: Boolean(callOn && callOn.checked),
      callSchedule: callOn && callOn.checked ? {
        weekday: "sunday",
        intervalWeeks: 2,
        time: (document.getElementById("groups-create-time") || {}).value,
        timezone: (document.getElementById("groups-create-tz") || {}).value
      } : null,
      videoCallUrl: (document.getElementById("groups-create-url") || {}).value,
      description: (document.getElementById("groups-create-description") || {}).value,
      maxMembers: Number((document.getElementById("groups-create-size") || {}).value || state.createSize || 20)
    };
  }

  function readHostForm() {
    var callOn = document.getElementById("groups-host-call");
    return {
      name: (document.getElementById("groups-host-name") || {}).value,
      visibility: (document.getElementById("groups-host-visibility") || {}).value,
      hostVideoCall: Boolean(callOn && callOn.checked),
      callSchedule: callOn && callOn.checked ? {
        weekday: "sunday",
        intervalWeeks: 2,
        time: (document.getElementById("groups-host-time") || {}).value,
        timezone: (document.getElementById("groups-host-tz") || {}).value || (state.activeGroup && state.activeGroup.callSchedule && state.activeGroup.callSchedule.timezone) || localZone()
      } : null,
      videoCallUrl: (document.getElementById("groups-host-url") || {}).value,
      description: (document.getElementById("groups-host-description") || {}).value,
      maxMembers: Number((document.getElementById("groups-host-size") || {}).value || 20)
    };
  }

  function readManageHostForm() {
    var callOn = document.getElementById("manage-host-call");
    return {
      name: (document.getElementById("manage-host-name") || {}).value,
      visibility: (document.getElementById("manage-host-visibility") || {}).value,
      hostVideoCall: Boolean(callOn && callOn.checked),
      callSchedule: callOn && callOn.checked ? {
        weekday: "sunday",
        intervalWeeks: 2,
        time: (document.getElementById("manage-host-time") || {}).value,
        timezone: (document.getElementById("manage-host-tz") || {}).value || localZone()
      } : null,
      videoCallUrl: (document.getElementById("manage-host-url") || {}).value,
      description: (document.getElementById("manage-host-description") || {}).value,
      maxMembers: Number((document.getElementById("manage-host-size") || {}).value || 20)
    };
  }

  function toggleExpectCard(button) {
    var expanded = button.getAttribute("aria-expanded") === "true";
    document.querySelectorAll("[data-expect-card]").forEach(function (card) {
      var detail = document.getElementById(card.getAttribute("aria-controls"));
      var open = card === button && !expanded;
      card.setAttribute("aria-expanded", open ? "true" : "false");
      if (detail) detail.hidden = !open;
    });
  }

  async function onClick(event) {
    var expect = event.target.closest("[data-expect-card]");
    if (expect) {
      toggleExpectCard(expect);
      return;
    }
    var whyDegrees = event.target.closest("[data-why-degrees]");
    if (whyDegrees) {
      var copy = document.getElementById("why-degrees-copy");
      var open = whyDegrees.getAttribute("aria-expanded") !== "true";
      whyDegrees.setAttribute("aria-expanded", open ? "true" : "false");
      if (copy) copy.hidden = !open;
      return;
    }
    var scrollTarget = event.target.closest("[data-home-scroll]");
    if (scrollTarget) {
      var section = document.getElementById(scrollTarget.getAttribute("data-home-scroll"));
      if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    var switcher = document.getElementById("group-switcher");
    var hubSwitch = document.getElementById("hub-switch-group");
    var insideSwitcher = Boolean(switcher && switcher.contains(event.target)) || Boolean(hubSwitch && hubSwitch.contains(event.target));
    if (state.switcherOpen && !insideSwitcher) closeSwitcher();
    var target = event.target.closest("[data-groups-action]");
    if (!target) {
      if (state.switcherOpen) renderSwitcher();
      return;
    }
    var action = target.getAttribute("data-groups-action");
    if (action === "toggle-switcher") {
      if (platform() && typeof platform().closeUserMenu === "function") platform().closeUserMenu();
      state.switcherOpen = !state.switcherOpen;
      renderSwitcher();
      return;
    }
    if (action === "select-group") {
      try { await selectGroup(target.getAttribute("data-group-id")); } catch (err) { setFeedback("Could not switch study groups."); }
      return;
    }
    if (action === "browse-or-create") {
      closeSwitcher();
      showTab(isSignedIn() ? "browse" : "browse");
      return;
    }
    if (action === "create-own-group") {
      showTab("create");
      return;
    }
    if (action === "show-tab") showTab(target.getAttribute("data-tab"));
    if (action === "toggle-open-only") {
      state.browseOpenOnly = !state.browseOpenOnly;
      render();
    }
    if (action === "open-group") openGroup(target.getAttribute("data-group-id"));
    if (action === "join-public") joinGroup(target.getAttribute("data-group-id"), target.getAttribute("data-code"));
    if (action === "back-home") showTab(state.tab || "mine");
    if (action === "select-pace") {
      state.selectedPace = target.getAttribute("data-pace");
      render();
    }
    if (action === "copy-plan") {
      try {
        await copyText(catalog().planText(currentPlan()));
        setFeedback("Study plan copied.");
      } catch (err) { setFeedback("Could not copy the study plan."); }
    }
    if (action === "rotate-invite") rotateInvite(target.getAttribute("data-group-id") || (state.activeGroup && state.activeGroup.id));
    if (action === "archive-group") archiveGroup(target.getAttribute("data-group-id") || (state.activeGroup && state.activeGroup.id));
    if (action === "remove-member") removeMember(state.activeGroup && state.activeGroup.id, target.getAttribute("data-uid"));
    if (action === "leave-group") requestLeave(target.getAttribute("data-group-id") || (state.activeGroup && state.activeGroup.id));
    if (action === "confirm-leave") leaveGroup(state.confirmLeave);
    if (action === "cancel-leave") closeLeaveSheet();
    if (action === "delete-group") deleteGroup(target.getAttribute("data-group-id") || (state.activeGroup && state.activeGroup.id));
    if (action === "pick-size") {
      state.createSize = groupsApi().clampMaxMembers(target.getAttribute("data-size"));
      var sizeField = document.getElementById("groups-create-size");
      if (sizeField) sizeField.value = String(state.createSize);
      document.querySelectorAll(".size-chip").forEach(function (chip) {
        var selected = chip.getAttribute("data-size") === String(state.createSize);
        chip.classList.toggle("is-selected", selected);
        chip.setAttribute("aria-pressed", selected ? "true" : "false");
      });
    }
    if (action === "toggle-chat-post-email") {
      var chatGroupId = target.getAttribute("data-group-id") || (state.activeGroup && state.activeGroup.id);
      var nextOn = target.getAttribute("aria-checked") !== "true";
      try { await saveChatPostEmail(chatGroupId, nextOn); } catch (err) { setFeedback("Could not save that chat email choice."); }
      return;
    }
    if (action === "copy-invite") {
      var group = state.activeGroup;
      if (!group) return;
      var path = window.location.origin + window.location.pathname.replace(/index\.html$/i, "");
      try {
        await copyText(groupsApi().inviteLink(path, group.id, group.inviteCode));
        setFeedback("Invite link copied.");
      } catch (err) { setFeedback("Could not copy the invite link."); }
    }
  }

  async function onSubmit(event) {
    if (event.target && event.target.id === "groups-create-form") {
      event.preventDefault();
      try { await createGroup(readCreateForm()); } catch (err) { setFeedback("Could not create that group."); }
    }
    if (event.target && event.target.id === "groups-join-form") {
      event.preventDefault();
      var code = String((document.getElementById("groups-join-code") || {}).value || "").trim();
      try { await joinGroup("", code); } catch (err) { setFeedback("Could not join that group."); }
    }
    if (event.target && event.target.id === "groups-host-form") {
      event.preventDefault();
      try { await saveHostSettings(state.activeGroup.id, readHostForm()); } catch (err) { setFeedback("Could not save group details."); }
    }
    if (event.target && event.target.id === "manage-host-form") {
      event.preventDefault();
      try { await saveHostSettings(state.activeGroup.id, readManageHostForm()); } catch (err) { setFeedback("Could not save group details."); }
    }
  }

  function onInput(event) {
    if (!event.target) return;
    if (event.target.id === "groups-browse-search") {
      state.browseQuery = String(event.target.value || "").slice(0, 80);
      render();
      var again = document.getElementById("groups-browse-search");
      if (again) {
        again.focus();
        again.setSelectionRange(state.browseQuery.length, state.browseQuery.length);
      }
    }
  }

  function onChange(event) {
    if (!event.target) return;
    if (event.target.id === "groups-browse-provider") {
      state.browseProvider = event.target.value || "all";
      render();
    }
    if (event.target.id === "groups-browse-cert") {
      state.browseCert = event.target.value || "all";
      render();
    }
  }

  async function handleInviteFromUrl() {
    var parsed = groupsApi().parseInviteSearch(window.location.search);
    if (!parsed.code && !parsed.groupId) return;
    state.tab = "join";
    if (platform() && platform().showGroupsHome) platform().showGroupsHome();
    render();
    var input = document.getElementById("groups-join-code");
    if (input && parsed.code) input.value = parsed.code;
    if (parsed.code) {
      try { await joinGroup(parsed.groupId, parsed.code); } catch (err) {
        setFeedback("Sign in to join with that invite link.");
      }
    }
  }

  function bind() {
    document.addEventListener("click", onClick);
    document.addEventListener("submit", onSubmit);
    document.addEventListener("input", onInput);
    document.addEventListener("change", onChange);
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && state.switcherOpen) {
        closeSwitcher();
        renderSwitcher();
      }
    });
    window.addEventListener("resize", renderSwitcher);
  }

  async function boot() {
    writeActiveGroupId(readActiveGroupId());
    bind();
    await refresh();
    await handleInviteFromUrl();
  }

  root.StudyGroupsUi = {
    boot: boot,
    refresh: refresh,
    render: render,
    renderSwitcher: renderSwitcher,
    renderChrome: renderChrome,
    renderHubSpace: renderHubSpace,
    hubHasAccess: hubHasAccess,
    isSignedIn: isSignedIn,
    showTab: showTab,
    openGroup: openGroup,
    openActiveHub: openActiveHub,
    showManagement: showManagement,
    selectGroup: selectGroup,
    enrollInGroup: enrollInGroup,
    requestLeave: requestLeave,
    isMemberOf: isMemberOf,
    activeGroupId: function () { return state.activeGroupId; },
    state: state
  };
})(window);
