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

  function session() {
    var api = platform();
    return api && typeof api.getSession === "function" ? api.getSession() : null;
  }

  function isSignedIn() {
    var api = platform();
    return Boolean(api && api.isSignedIn && api.isSignedIn());
  }

  function isAdmin() {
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

  async function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    throw new Error("copy failed");
  }

  var ACTIVE_GROUP_KEY = "studyGroup.activeGroup.v1";

  function previewMode() {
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
    if (label) label.textContent = groupsApi().switcherLabel(current);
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
      inviteCode: "PREVIEW02",
      maxMembers: 20,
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
    state.groups = [flagship, circle];
    state.myGroups = isSignedIn() ? [flagship, circle] : [];
    state.allGroups = isAdmin() ? [flagship, circle] : [];
  }

  function groupFromSnap(snap) {
    var data = snap.data() || {};
    data.id = snap.id;
    return data;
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
    batch.set(fb.firestoreMod.doc(fb.db, "users", user.uid, "memberships", api.FLAGSHIP_GROUP_ID), {
      groupId: api.FLAGSHIP_GROUP_ID,
      role: "host",
      joinedAt: fb.firestoreMod.serverTimestamp()
    });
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
      state.myGroups = [];
      return;
    }
    if (previewMode()) {
      seedPreview();
      return;
    }
    var fb = firebase();
    var snap = await fb.firestoreMod.getDocs(fb.firestoreMod.collection(fb.db, "users", user.uid, "memberships"));
    var ids = [];
    snap.forEach(function (docSnap) { ids.push(docSnap.id); });
    var mine = [];
    for (var i = 0; i < ids.length; i += 1) {
      try {
        var groupSnap = await fb.firestoreMod.getDoc(fb.firestoreMod.doc(fb.db, "groups", ids[i]));
        if (groupSnap.exists()) mine.push(groupFromSnap(groupSnap));
      } catch (err) {}
    }
    var flagship = mine.filter(function (group) { return group.id === groupsApi().FLAGSHIP_GROUP_ID; })[0];
    if (!flagship) {
      try {
        var flagSnap = await fb.firestoreMod.getDoc(fb.firestoreMod.doc(fb.db, "groups", groupsApi().FLAGSHIP_GROUP_ID));
        if (flagSnap.exists()) mine.unshift(groupFromSnap(flagSnap));
        else mine.unshift(groupsApi().flagshipPreview(profile().nickname || "Host"));
      } catch (err) {
        mine.unshift(groupsApi().flagshipPreview(profile().nickname || "Host"));
      }
    }
    state.myGroups = mine;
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

  async function activityState(uid) {
    var fb = firebase();
    var snap = await fb.firestoreMod.getDoc(fb.firestoreMod.doc(fb.db, "users", uid, "private", "activity"));
    if (!snap.exists()) return { activeCount: 0, groupIds: [] };
    var data = snap.data() || {};
    return { activeCount: Number(data.activeCount) || 0, groupIds: Array.isArray(data.groupIds) ? data.groupIds : [] };
  }

  async function paidMembershipActive(uid) {
    var fb = firebase();
    var snap = await fb.firestoreMod.getDoc(fb.firestoreMod.doc(fb.db, "users", uid, "private", "membership"));
    return snap.exists() && snap.data() && snap.data().active === true;
  }

  async function assertCanJoinOrCreate(uid) {
    if (isAdmin()) return true;
    var activity = await activityState(uid);
    if (activity.activeCount < 1) return true;
    if (await paidMembershipActive(uid)) return true;
    setFeedback("A second study group requires a 7 Degrees Membership.");
    return false;
  }

  function nextActivity(activity, groupId) {
    var ids = activity.groupIds.indexOf(groupId) === -1 ? activity.groupIds.concat([groupId]) : activity.groupIds.slice();
    return { activeCount: ids.length, groupIds: ids };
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
    if (!previewMode() && !(await assertCanJoinOrCreate(user.uid))) return;
    var checked = api.validateCreateInput(form, { activeHostedCount: hosted.activeCount, isAdmin: isAdmin() });
    if (!checked.ok) {
      var reasons = {
        name: "Use a group name between 3 and 80 characters.",
        cert: "Choose a certification from the preset list.",
        startDate: "Pick a start date.",
        visibility: "Choose public or private.",
        schedule: "Pick a Sunday time and timezone for the video call.",
        videoCallUrl: "Use an https:// Zoom, Google Meet, or Microsoft Teams link.",
        hostLimit: "You can host up to 2 active groups."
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
    batch.set(fb.firestoreMod.doc(fb.db, "users", user.uid, "memberships", groupRef.id), {
      groupId: groupRef.id,
      role: "host",
      joinedAt: fb.firestoreMod.serverTimestamp()
    });
    batch.set(fb.firestoreMod.doc(fb.db, "users", user.uid, "private", "hosting"), nextHosted);
    var activity = await activityState(user.uid);
    batch.set(fb.firestoreMod.doc(fb.db, "users", user.uid, "private", "activity"), nextActivity(activity, groupRef.id));
    await batch.commit();
    setFeedback("Study group created.");
    await refresh();
    openGroup(groupRef.id);
  }

  async function resolveInvite(groupId, code) {
    var api = groupsApi();
    if (!api.validInviteCode(code) && code !== "FLAGSHIP01") return null;
    if (previewMode()) {
      var preview = api.flagshipPreview("Host");
      if ((!groupId || groupId === preview.id) && (code === preview.inviteCode || api.validInviteCode(code))) return preview;
      return null;
    }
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
    return { id: resolvedId, inviteCode: code, visibility: "private", name: "Private study group", status: "open", memberCount: 0, maxMembers: 20 };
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
    if (group.memberCount != null && !joinCheck.ok) {
      setFeedback(joinCheck.reason === "full" ? "This group is full (20 members)." : "This group is not open to join.");
      return;
    }
    if (previewMode()) {
      setFeedback("Preview mode cannot join a live group.");
      return;
    }
    if (!(await assertCanJoinOrCreate(user.uid))) return;
    var fb = firebase();
    var memberRef = fb.firestoreMod.doc(fb.db, "groups", group.id, "members", user.uid);
    var existing = await fb.firestoreMod.getDoc(memberRef).catch(function () { return null; });
    if (existing && existing.exists && existing.exists()) {
      setFeedback("You are already in this group.");
      openGroup(group.id);
      return;
    }
    var groupRef = fb.firestoreMod.doc(fb.db, "groups", group.id);
    var joinCode = code || group.inviteCode;
    var memberPayload = {
      uid: user.uid,
      nickname: profile().nickname || "Study",
      avatar: profile().avatarId || "owl",
      accentColor: profile().accentColor || "teal",
      role: "member",
      joinCode: joinCode,
      joinedAt: fb.firestoreMod.serverTimestamp()
    };
    var membershipPayload = {
      groupId: group.id,
      role: "member",
      joinedAt: fb.firestoreMod.serverTimestamp()
    };
    if (group.visibility === "private" || group.memberCount == null) {
      var guessed = api.nextMemberCount(Number(group.memberCount) || 0, 1);
      var batch = fb.firestoreMod.writeBatch(fb.db);
      batch.set(memberRef, memberPayload);
      batch.update(groupRef, {
        memberCount: fb.firestoreMod.increment(1)
      });
      if (!guessed.ok) throw new Error("full");
      batch.set(fb.firestoreMod.doc(fb.db, "users", user.uid, "memberships", group.id), membershipPayload);
      var privateActivity = await activityState(user.uid);
      batch.set(fb.firestoreMod.doc(fb.db, "users", user.uid, "private", "activity"), nextActivity(privateActivity, group.id));
      await batch.commit();
    } else {
      var publicActivity = await activityState(user.uid);
      await fb.firestoreMod.runTransaction(fb.db, async function (tx) {
        var live = await tx.get(groupRef);
        if (!live.exists()) throw new Error("missing");
        var next = api.nextMemberCount(live.data().memberCount, 1);
        if (!next.ok) throw new Error("full");
        tx.set(memberRef, memberPayload);
        tx.update(groupRef, { memberCount: next.memberCount, status: next.status });
        tx.set(fb.firestoreMod.doc(fb.db, "users", user.uid, "memberships", group.id), membershipPayload);
        tx.set(fb.firestoreMod.doc(fb.db, "users", user.uid, "private", "activity"), nextActivity(publicActivity, group.id));
      });
    }
    setFeedback("You joined the study group.");
    await refresh();
    openGroup(group.id);
  }

  async function leaveGroup(groupId) {
    var user = session();
    if (!user || previewMode()) return;
    var fb = firebase();
    var api = groupsApi();
    var groupRef = fb.firestoreMod.doc(fb.db, "groups", groupId);
    var activity = await activityState(user.uid);
    var ids = activity.groupIds.filter(function (id) { return id !== groupId; });
    await fb.firestoreMod.runTransaction(fb.db, async function (tx) {
      var live = await tx.get(groupRef);
      if (!live.exists()) throw new Error("missing");
      var next = api.nextMemberCount(live.data().memberCount, -1);
      tx.delete(fb.firestoreMod.doc(fb.db, "groups", groupId, "members", user.uid));
      tx.update(groupRef, { memberCount: next.memberCount, status: live.data().status === "archived" ? "archived" : next.status });
      tx.delete(fb.firestoreMod.doc(fb.db, "users", user.uid, "memberships", groupId));
      tx.set(fb.firestoreMod.doc(fb.db, "users", user.uid, "private", "activity"), {
        activeCount: ids.length,
        groupIds: ids
      });
    });
    setFeedback("You left the study group.");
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
        var activity = await activityState(group.hostUid);
        var activeIds = activity.groupIds.filter(function (id) { return id !== groupId; });
        await fb.firestoreMod.setDoc(fb.firestoreMod.doc(fb.db, "users", group.hostUid, "private", "activity"), {
          activeCount: activeIds.length,
          groupIds: activeIds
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
      var next = api.nextMemberCount(live.data().memberCount, -1);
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
      visibility: form.visibility,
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
      el("p", { className: "group-meta", text: api.spotsLabel(group) + " · " + api.hostLabel(group) }),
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
    if (opts.join) {
      actions.appendChild(el("button", {
        type: "button",
        className: "btn btn-ghost",
        "data-groups-action": "join-public",
        "data-group-id": group.id,
        "data-code": group.inviteCode || "",
        text: "Join"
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
        className: "btn btn-ghost groups-tab" + (state.tab === tab.id ? " is-selected" : ""),
        "data-groups-action": "show-tab",
        "data-tab": tab.id,
        "aria-pressed": state.tab === tab.id ? "true" : "false",
        text: tab.label
      }));
    });
  }

  function renderMine(rootNode) {
    rootNode.appendChild(el("h2", { text: "My Study Groups" }));
    rootNode.appendChild(el("p", { className: "section-copy", text: "Groups you host or have joined. Group #1 stays the Google Cloud Generative AI Leader hub." }));
    if (!isSignedIn()) {
      rootNode.appendChild(el("p", { className: "empty-state", text: "Sign in with Google to see your study groups." }));
      return;
    }
    if (!state.myGroups.length) {
      rootNode.appendChild(el("p", { className: "empty-state", text: "You have not joined a study group yet." }));
      return;
    }
    var grid = el("div", { className: "group-grid" });
    state.myGroups.forEach(function (group) { grid.appendChild(renderGroupCard(group)); });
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
    rootNode.appendChild(el("p", { className: "section-copy", text: "Pick a preset certification. Custom certifications are not available. Groups are capped at 20 members." }));
    if (!isSignedIn()) {
      rootNode.appendChild(el("p", { className: "empty-state", text: "Sign in with a verified Google account to create a group." }));
    }
    var form = el("form", { id: "groups-create-form", className: "group-form" });
    form.appendChild(el("label", { for: "groups-create-name", text: "Group name" }));
    form.appendChild(el("input", { className: "search-field", id: "groups-create-name", maxlength: "80", required: true }));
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
    view.appendChild(el("p", { className: "hero-lead", text: certName(group.certId) + " · " + api.spotsLabel(group) }));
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
      el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "copy-plan", text: "Copy plan" }),
      el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "download-plan", text: "Download plan" }),
      el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "download-ics", text: "Add to calendar" })
    ]);
    view.appendChild(exportRow);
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
      host.appendChild(el("div", { className: "invite-actions" }, [
        el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "copy-invite", text: "Copy invite link" }),
        el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "rotate-invite", "data-group-id": group.id, text: "Rotate invite code" }),
        el("button", { type: "button", className: "btn btn-danger", "data-groups-action": "archive-group", "data-group-id": group.id, text: "Archive group" })
      ]));
      view.appendChild(host);
    } else if (user && group.id !== api.FLAGSHIP_GROUP_ID) {
      view.appendChild(el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "leave-group", text: "Leave group" }));
    }
    view.appendChild(el("p", { className: "invite-feedback", "data-groups-feedback": true, role: "status", text: state.feedback }));
    var hostCall = document.getElementById("groups-host-call");
    if (hostCall) hostCall.checked = group.hostVideoCall === true;
  }

  function isMemberOf(groupId) {
    return (state.myGroups || []).some(function (group) { return group && group.id === groupId; });
  }

  function renderHostControls(rootNode, group, prefix) {
    var host = el("section", { className: "card", id: prefix + "-host-controls" }, [el("h2", { text: "Host controls" })]);
    var form = el("form", { id: prefix + "-host-form", className: "group-form" });
    form.appendChild(el("label", { for: prefix + "-host-name", text: "Group name" }));
    var nameInput = el("input", { className: "search-field", id: prefix + "-host-name", maxlength: "80" });
    nameInput.value = group.name || "";
    form.appendChild(nameInput);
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
    host.appendChild(el("div", { className: "invite-actions" }, [
      el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "copy-invite", text: "Copy invite link" }),
      el("button", { type: "button", className: "btn btn-ghost", "data-groups-action": "rotate-invite", "data-group-id": group.id, text: "Rotate invite code" }),
      el("button", { type: "button", className: "btn btn-danger", "data-groups-action": "archive-group", "data-group-id": group.id, text: "Archive group" })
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
    if (!group) {
      view.appendChild(el("p", { className: "empty-state", text: "Open a study group to manage it." }));
      view.appendChild(el("button", { type: "button", className: "btn btn-primary", "data-groups-action": "browse-or-create", text: "Browse or Create Group" }));
      return;
    }
    view.appendChild(el("p", { className: "hero-lead", text: certName(group.certId) + " · " + api.spotsLabel(group) }));
    var status = !user
      ? "You are browsing without an account."
      : (isHost ? "You host this group." : (member ? "You are a member of this group." : (isAdmin() ? "You are viewing this group as Super Admin." : "You are not a member of this group.")));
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
    var api = groupsApi();
    var count = Math.min(api.MAX_MEMBERS, Math.max(0, Number(group && group.memberCount) || 0));
    return count + " / " + api.MAX_MEMBERS + " members";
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
      el("p", { className: "group-meta", text: memberLabel(group) }),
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
    return isSignedIn() && (state.myGroups || []).length > 0;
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
    rootNode.appendChild(el("p", { className: "hero-lead", text: certName(group.certId) + " · " + memberLabel(group) + " · Starts " + formatStartDate(group.startDate) }));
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
    rootNode.appendChild(paceRow);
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
    if (cert && cert.platformUrl) {
      rootNode.appendChild(el("section", { className: "card" }, [
        el("h2", { text: "Official training" }),
        el("p", { className: "section-copy", text: cert.summary || cert.name }),
        el("a", {
          className: "btn btn-primary",
          href: cert.platformUrl,
          target: "_blank",
          rel: "noopener noreferrer",
          text: "Open " + cert.platformName
        })
      ]));
    }
    rootNode.appendChild(el("p", { className: "privacy-note", text: "Practice Pre-Test, Flashcards, Chat Room, and the progress board stay on the Group #1 Generative AI Leader hub. Switch back to Group #1 for those tools." }));
    rootNode.appendChild(el("p", { className: "invite-feedback", "data-groups-feedback": true, role: "status", text: state.feedback }));
  }

  function renderHubSpace() {
    var empty = document.getElementById("hub-empty");
    var context = document.getElementById("hub-context");
    var alt = document.getElementById("hub-alt-group");
    var shell = document.getElementById("hub-shell");
    var nav = document.getElementById("hub-nav");
    var name = document.getElementById("hub-context-name");
    var hero = document.getElementById("hub-hero-title");
    var onHub = document.body.classList.contains("is-hub");
    var locked = onHub && !hubHasAccess();
    document.body.classList.toggle("hub-locked", locked);
    if (!onHub || locked) document.body.classList.remove("hub-alt-active");
    if (empty) {
      empty.hidden = !locked;
      empty.classList.toggle("hidden", !locked);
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
        context.hidden = true;
        context.classList.add("hidden");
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
      var copy = document.getElementById("hub-empty-copy");
      if (copy) {
        copy.textContent = isSignedIn()
          ? "Join a study group to open Hub. Explore open groups on Home, then come back here for your weekly plan, Study tools, and group progress."
          : "Sign in and join a study group to open Hub. Explore open groups on Home, then come back here for your weekly plan, Study tools, and group progress.";
      }
      return;
    }
    var group = currentSwitcherGroup();
    if (name) name.textContent = groupsApi().switcherLabel(group);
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
    document.body.classList.toggle("hub-alt-active", !flagship);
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
  }

  async function refresh() {
    state.loading = true;
    try {
      if (isAdmin()) await ensureFlagshipGroup();
      await loadPublicGroups();
      await loadMyGroups();
      await loadAllGroups();
    } catch (err) {
      seedPreview();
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
      videoCallUrl: (document.getElementById("groups-create-url") || {}).value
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
      videoCallUrl: (document.getElementById("groups-host-url") || {}).value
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
      videoCallUrl: (document.getElementById("manage-host-url") || {}).value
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
    if (action === "download-plan") {
      var plan = currentPlan();
      downloadFile("ai-study-hub-plan.txt", catalog().planText(plan), "text/plain;charset=utf-8");
      setFeedback("Plan downloaded as a text file.");
    }
    if (action === "download-ics") {
      var icsPlan = currentPlan();
      downloadFile("ai-study-hub-plan.ics", catalog().planIcs(icsPlan), "text/calendar;charset=utf-8");
      setFeedback("Calendar file downloaded.");
    }
    if (action === "rotate-invite") rotateInvite(target.getAttribute("data-group-id") || (state.activeGroup && state.activeGroup.id));
    if (action === "archive-group") archiveGroup(target.getAttribute("data-group-id") || (state.activeGroup && state.activeGroup.id));
    if (action === "remove-member") removeMember(state.activeGroup && state.activeGroup.id, target.getAttribute("data-uid"));
    if (action === "leave-group") leaveGroup(state.activeGroup && state.activeGroup.id);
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
    showTab: showTab,
    openGroup: openGroup,
    openActiveHub: openActiveHub,
    showManagement: showManagement,
    selectGroup: selectGroup,
    state: state
  };
})(window);
