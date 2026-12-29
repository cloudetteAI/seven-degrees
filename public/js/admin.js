(function (root) {
  "use strict";

  var state = {
    session: null,
    isAdmin: false,
    groups: [],
    testers: []
  };

  function demoMode() {
    try {
      return /(?:\?|&)demo=1(?:&|$)/.test(String(root.location.search || ""));
    } catch (err) {
      return false;
    }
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

  function setFeedback(message) {
    var node = document.getElementById("admin-feedback");
    if (node) node.textContent = message || "";
  }

  function firebase() {
    return root.StudyFirebase || null;
  }

  function formatDate(value) {
    if (!value) return "Unknown date";
    var ms = value && typeof value.toDate === "function" ? value.toDate().getTime() : Date.parse(value);
    if (!ms && value && value.seconds) ms = value.seconds * 1000;
    if (!ms) return "Unknown date";
    try {
      return new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    } catch (err) {
      return "Unknown date";
    }
  }

  function occupancy(group) {
    var api = root.StudyGroups;
    var wrap = el("div", { className: "enroll-meter" });
    wrap.appendChild(el("p", { className: "group-meta enroll-label", text: api.enrolledLabel(group) }));
    return wrap;
  }

  function render() {
    var locked = document.getElementById("admin-locked");
    var groups = document.getElementById("admin-groups");
    var beta = document.getElementById("admin-beta");
    var moderation = document.getElementById("admin-moderation");
    var allowed = state.isAdmin === true;
    if (locked) locked.hidden = allowed;
    if (groups) groups.hidden = !allowed;
    if (beta) beta.hidden = !allowed;
    if (moderation) moderation.hidden = !allowed;
    if (!allowed) return;
    var list = document.getElementById("admin-group-list");
    if (list) {
      while (list.firstChild) list.removeChild(list.firstChild);
      if (!state.groups.length) list.appendChild(el("p", { className: "empty-state", text: "No groups yet." }));
      state.groups.forEach(function (group) {
        var card = el("article", { className: "card group-card" }, [
          el("h3", { text: group.name || "Study group" }),
          occupancy(group),
          el("p", { className: "group-meta", text: "Host " + (group.hostDisplayName || "Host") }),
          el("p", { className: "group-meta", text: (group.visibility || "public") + " · " + (group.status || "open") }),
          el("p", { className: "group-meta", text: "Created " + formatDate(group.createdAt) })
        ]);
        var actions = el("div", { className: "invite-actions" });
        actions.appendChild(el("button", {
          type: "button",
          className: "btn btn-ghost",
          "data-admin-action": "archive-group",
          "data-group-id": group.id,
          text: "Archive"
        }));
        actions.appendChild(el("button", {
          type: "button",
          className: "btn btn-danger",
          "data-admin-action": "delete-group",
          "data-group-id": group.id,
          text: "Delete group"
        }));
        card.appendChild(actions);
        list.appendChild(card);
      });
    }
    var testers = document.getElementById("admin-beta-list");
    if (testers) {
      while (testers.firstChild) testers.removeChild(testers.firstChild);
      if (!state.testers.length) testers.appendChild(el("p", { className: "empty-state", text: "No beta testers opted in." }));
      state.testers.forEach(function (user) {
        testers.appendChild(el("article", { className: "card" }, [
          el("p", { className: "group-meta", text: (user.nickname || "Study") + " · " + user.uid }),
          el("p", { className: "group-meta", text: "Since " + formatDate(user.betaTesterSince) })
        ]));
      });
    }
  }

  async function loadAdminData() {
    if (demoMode()) {
      state.isAdmin = /(?:\?|&)admin=1(?:&|$)/.test(String(root.location.search || ""));
      state.groups = [
        Object.assign(root.StudyGroups.flagshipPreview("Bee"), { createdAt: "2026-12-24" }),
        {
          id: "demo-circle",
          name: "Cloud Architect Circle",
          hostDisplayName: "Nia",
          visibility: "public",
          memberCount: 6,
          maxMembers: 8,
          status: "open",
          createdAt: "2026-12-24"
        },
        {
          id: "demo-full",
          name: "Azure Security Sprint",
          hostDisplayName: "Nia",
          visibility: "public",
          memberCount: 4,
          maxMembers: 4,
          status: "full",
          createdAt: "2026-12-20"
        }
      ];
      state.testers = [
        { uid: "demo-bee", nickname: "Bee", betaTesterSince: "2026-12-20" }
      ];
      render();
      return;
    }
    var fb = firebase();
    if (!fb || !state.session) {
      state.isAdmin = false;
      render();
      return;
    }
    var grant = await fb.firestoreMod.getDoc(fb.firestoreMod.doc(fb.db, "moderators", state.session.uid));
    var data = grant.exists() ? (grant.data() || {}) : {};
    state.isAdmin = data.role === "superAdmin" || data.moderator === true;
    if (!state.isAdmin) {
      setFeedback("This account is not a Super Admin.");
      render();
      return;
    }
    var groupSnap = await fb.firestoreMod.getDocs(fb.firestoreMod.collection(fb.db, "groups"));
    var groups = [];
    groupSnap.forEach(function (docSnap) {
      var item = docSnap.data() || {};
      item.id = docSnap.id;
      groups.push(item);
    });
    state.groups = groups;
    var userSnap = await fb.firestoreMod.getDocs(
      fb.firestoreMod.query(
        fb.firestoreMod.collection(fb.db, "users"),
        fb.firestoreMod.where("betaTester", "==", true)
      )
    );
    var testers = [];
    userSnap.forEach(function (docSnap) {
      var item = docSnap.data() || {};
      testers.push({
        uid: docSnap.id,
        nickname: item.nickname || "Study",
        betaTesterSince: item.betaTesterSince || null
      });
    });
    state.testers = testers;
    setFeedback("");
    render();
  }

  async function signIn() {
    if (demoMode()) {
      root.location.search = "demo=1&admin=1";
      return;
    }
    if (root.StudyFirebaseReady) await root.StudyFirebaseReady;
    var fb = firebase();
    if (!fb) {
      setFeedback("Firebase is not ready.");
      return;
    }
    try {
      await fb.authMod.signInWithPopup(fb.auth, fb.provider);
    } catch (err) {
      await fb.authMod.signInWithRedirect(fb.auth, fb.provider);
    }
  }

  async function archiveGroup(groupId) {
    if (demoMode()) {
      state.groups = state.groups.map(function (group) {
        if (group.id === groupId) group.status = "archived";
        return group;
      });
      render();
      return;
    }
    var fb = firebase();
    await fb.firestoreMod.updateDoc(fb.firestoreMod.doc(fb.db, "groups", groupId), { status: "archived" });
    await loadAdminData();
  }

  async function deleteGroup(groupId) {
    if (demoMode()) {
      state.groups = state.groups.filter(function (group) { return group.id !== groupId; });
      render();
      return;
    }
    var fb = firebase();
    var members = await fb.firestoreMod.getDocs(fb.firestoreMod.collection(fb.db, "groups", groupId, "members"));
    var batch = fb.firestoreMod.writeBatch(fb.db);
    members.forEach(function (docSnap) {
      batch.delete(docSnap.ref);
      batch.delete(fb.firestoreMod.doc(fb.db, "users", docSnap.id, "memberships", groupId));
    });
    batch.delete(fb.firestoreMod.doc(fb.db, "groups", groupId, "private", "config"));
    batch.delete(fb.firestoreMod.doc(fb.db, "groups", groupId));
    await batch.commit();
    await loadAdminData();
  }

  async function boot() {
    var signInBtn = document.getElementById("admin-sign-in");
    if (signInBtn) signInBtn.addEventListener("click", function () { signIn().catch(function () { setFeedback("Could not sign in."); }); });
    document.addEventListener("click", function (event) {
      var target = event.target.closest("[data-admin-action]");
      if (!target) return;
      var action = target.getAttribute("data-admin-action");
      var groupId = target.getAttribute("data-group-id");
      if (action === "archive-group") archiveGroup(groupId).catch(function () { setFeedback("Could not archive that group."); });
      if (action === "delete-group") deleteGroup(groupId).catch(function () { setFeedback("Could not delete that group."); });
    });
    var commentForm = document.getElementById("admin-delete-comment");
    if (commentForm) {
      commentForm.addEventListener("submit", function (event) {
        event.preventDefault();
        var fb = firebase();
        if (!fb || demoMode()) {
          setFeedback("Comment deleted in demo.");
          return;
        }
        fb.firestoreMod.deleteDoc(fb.firestoreMod.doc(
          fb.db,
          "courses",
          document.getElementById("admin-course-id").value,
          "weeks",
          document.getElementById("admin-week-id").value,
          "comments",
          document.getElementById("admin-comment-id").value
        )).then(function () { setFeedback("Comment deleted."); }).catch(function () { setFeedback("Could not delete that comment."); });
      });
    }
    var boardForm = document.getElementById("admin-delete-board");
    if (boardForm) {
      boardForm.addEventListener("submit", function (event) {
        event.preventDefault();
        var fb = firebase();
        if (!fb || demoMode()) {
          setFeedback("Board entry deleted in demo.");
          return;
        }
        fb.firestoreMod.deleteDoc(fb.firestoreMod.doc(
          fb.db,
          "courses",
          document.getElementById("admin-board-course").value,
          "board",
          document.getElementById("admin-board-uid").value
        )).then(function () { setFeedback("Board entry deleted."); }).catch(function () { setFeedback("Could not delete that board entry."); });
      });
    }
    if (demoMode()) {
      await loadAdminData();
      return;
    }
    if (root.StudyFirebaseReady) await root.StudyFirebaseReady;
    var fb = firebase();
    if (!fb) {
      render();
      return;
    }
    fb.authMod.onAuthStateChanged(fb.auth, function (user) {
      state.session = user;
      loadAdminData().catch(function () {
        state.isAdmin = false;
        setFeedback("Could not load the admin console.");
        render();
      });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})(window);
