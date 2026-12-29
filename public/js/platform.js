(function (root) {
  "use strict";

  var AVATARS = [
    { id: "owl", label: "Owl" },
    { id: "fox", label: "Fox" },
    { id: "cat", label: "Cat" },
    { id: "panda", label: "Panda" },
    { id: "rocket", label: "Rocket" },
    { id: "book", label: "Book" },
    { id: "star", label: "Star" },
    { id: "leaf", label: "Leaf" },
    { id: "bee", label: "Bee" },
    { id: "moon", label: "Moon" },
    { id: "cloud", label: "Cloud" },
    { id: "spark", label: "Spark" }
  ];
  var ACCENTS = ["teal", "blue", "amber", "rose", "navy", "violet"];
  var LOCAL_PROFILE_KEY = "studyGroup.localProfile.v1";
  var PACE_KEY = "studyGroup.pace.v1";
  var COMMIT_KEY = "studyGroup.commit.v1";
  var LOCAL_PROGRESS_PREFIX = "studyGroup.localProgress.";
  var SIGNED_OUT_FEED_PROMPT = "Sign in with Google to check in and comment";
  var SIGNED_OUT_HELP_PROMPT = "Sign in with Google to use the Chat Room";
  var SIGNED_OUT_BOARD_PROMPT = "Sign in with Google to see the group progress board";
  var COURSE_TAGS = [
    { id: "general", label: "General" },
    { id: "course-1", label: "Course 1" },
    { id: "course-2", label: "Course 2" },
    { id: "course-3", label: "Course 3" },
    { id: "course-4", label: "Course 4" },
    { id: "course-5", label: "Course 5" }
  ];

  var explicitSignOut = false;

  var state = {
    config: null,
    firebaseReady: false,
    session: null,
    profileComplete: false,
    profileOpen: false,
    profile: { nickname: "Study", avatarId: "owl", accentColor: "teal" },
    progressByCourse: {},
    feed: { checkins: [], comments: [] },
    helpBoard: [],
    groupBoard: [],
    boardFilter: "all",
    courseId: "genai-leader",
    weekId: "week-1",
    toolbarOpen: false,
    progressOpen: false,
    editingCommentId: null,
    editingTarget: null,
    messageMenuId: null,
    saveTimer: null,
    view: "landing",
    userMenuOpen: false,
    betaTester: false,
    betaSaving: false,
    weeklyPlanEmail: false,
    weeklyPlanEmailSaving: false,
    betaToastTimer: null,
    inviteOpen: false,
    authBusy: false,
    isModerator: false,
    commentCourseTag: "general",
    commentFilter: "all",
    helpCourseFilter: "all",
    helpSort: "newest",
    helpSearch: "",
    helpUnanswered: false,
    helpComposerCourse: "course-1",
    helpCourseManual: false,
    helpComposerTyping: false,
    replyOpenId: null,
    cyborgStudio: {
      image: null,
      zoom: 1,
      offsetY: 0.35,
      style: "honey",
      previewUrl: ""
    }
  };

  function cyborg() {
    return root.CyborgAvatar || null;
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

  function svgIcon(avatarId) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 64 64");
    svg.setAttribute("aria-hidden", "true");
    var circle = document.createElementNS(ns, "circle");
    circle.setAttribute("cx", "32");
    circle.setAttribute("cy", "32");
    circle.setAttribute("r", "30");
    circle.setAttribute("fill", "currentColor");
    circle.setAttribute("opacity", "0.16");
    svg.appendChild(circle);
    var path = document.createElementNS(ns, "path");
    path.setAttribute("fill", "currentColor");
    var d = {
      owl: "M20 28c0-8 5-14 12-14s12 6 12 14v8c0 7-5 12-12 12s-12-5-12-12v-8zm8 2a3 3 0 1 0 0.1 0zm8 0a3 3 0 1 0 0.1 0zM32 36l-3 4h6l-3-4z",
      fox: "M16 40l6-20 10 8 10-8 6 20-16 10-16-10zm12-6a2.5 2.5 0 1 0 0.1 0zm8 0a2.5 2.5 0 1 0 0.1 0z",
      cat: "M18 24l6-8 4 8h8l4-8 6 8v16c0 8-6 14-14 14s-14-6-14-14V24zm10 12a2.5 2.5 0 1 0 0.1 0zm8 0a2.5 2.5 0 1 0 0.1 0z",
      panda: "M18 30c0-8 6-14 14-14s14 6 14 14v6c0 8-6 14-14 14s-14-6-14-14v-6zm4-8a5 5 0 1 0 0.1 0zm20 0a5 5 0 1 0 0.1 0zM28 34a3 3 0 1 0 0.1 0zm8 0a3 3 0 1 0 0.1 0z",
      rocket: "M32 10c8 8 10 18 10 26l-6 4v8l-4 4-4-4v-8l-6-4c0-8 2-18 10-26zm0 16a4 4 0 1 0 0.1 0z",
      book: "M16 16h14c4 0 6 2 6 2s2-2 6-2h14v34H42c-4 0-6 2-6 2s-2-2-6-2H16V16zm16 4v28",
      star: "M32 12l5.5 12.5L51 26l-10 8.5L44 48 32 41.5 20 48l3-13.5L13 26l13.5-1.5L32 12z",
      leaf: "M18 40c0-14 12-24 28-26-2 16-12 28-26 30 4-8 10-14 18-18-10 2-16 8-20 14z",
      bee: "M20 28c0-8 5-12 12-12s12 4 12 12-5 16-12 16-12-8-12-16zm-8 2c4-2 8-1 10 2m30-2c-4-2-8-1-10 2M24 22h16M28 34h8",
      moon: "M38 14c-10 2-16 10-16 20s6 18 16 20c-12 2-24-8-24-20s12-22 24-20z",
      cloud: "M20 40c-6 0-10-4-10-9s4-8 9-8c1-6 6-10 12-10 7 0 12 5 13 11 5 0 9 4 9 8s-4 8-9 8H20z",
      spark: "M32 8l4 16 16 4-16 4-4 16-4-16-16-4 16-4 4-16z"
    };
    path.setAttribute("d", d[avatarId] || d.owl);
    svg.appendChild(path);
    return svg;
  }

  function avatarValue(profile) {
    return (profile && (profile.avatarId || profile.avatar)) || "owl";
  }

  function avatarNode(profile, sizeClass) {
    var value = avatarValue(profile);
    var photo = cyborg() && cyborg().isStoredPhotoAvatar(value);
    var wrap = el("span", {
      className: "study-avatar " + (sizeClass || "") + " accent-" + ((profile && profile.accentColor) || "teal") + (photo ? " is-photo" : ""),
      title: (profile && profile.nickname) || "Study"
    });
    if (photo) {
      wrap.appendChild(el("img", {
        className: "study-avatar-photo",
        src: value,
        alt: ""
      }));
    } else {
      wrap.appendChild(svgIcon(sanitizeAvatar(value)));
    }
    return wrap;
  }

  function readJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) {}
  }

  function firebase() {
    return root.StudyFirebase || null;
  }

  function configReady(config) {
    return Boolean(config && config.apiKey && config.authDomain && config.projectId && config.appId);
  }

  function defaultProfile() {
    return { nickname: "Study", avatarId: "owl", accentColor: "teal" };
  }

  function trimmedNickname(value) {
    return String(value || "").trim().replace(/\s+/g, " ");
  }

  function nicknameIsValid(value) {
    var nick = trimmedNickname(value);
    return nick.length >= 1 && nick.length <= 7;
  }

  function sanitizeNickname(value) {
    var nick = trimmedNickname(value);
    if (!nick) return "Study";
    return nick.slice(0, 7);
  }

  function sanitizeAvatar(value) {
    var id = String(value || "");
    if (cyborg() && cyborg().isStoredPhotoAvatar(id)) return id;
    return AVATARS.some(function (avatar) { return avatar.id === id; }) ? id : "owl";
  }

  function sanitizeAccent(value) {
    return ACCENTS.indexOf(value) >= 0 ? value : "teal";
  }

  function sanitizePace(value) {
    return value === "4-week" || value === "2-week" ? value : null;
  }

  function profileFromStore(data) {
    var source = data || {};
    return {
      nickname: sanitizeNickname(source.nickname),
      avatarId: sanitizeAvatar(source.avatar || source.avatarId),
      accentColor: sanitizeAccent(source.accentColor)
    };
  }

  function emptyProgress() {
    return {
      days: {},
      courses: {},
      parts: {},
      tasks: {},
      mastered: {},
      quiz: { answers: {}, completed: false, score: 0, total: 0 },
      pretest: { answers: {}, completed: false, score: 0, total: 0 }
    };
  }

  function mergeFlags(a, b) {
    var out = {};
    [a, b].forEach(function (src) {
      Object.keys(src || {}).forEach(function (key) {
        if (src[key] === true) out[key] = true;
      });
    });
    return out;
  }

  function mergeScoreBag(a, b) {
    var left = a || {};
    var right = b || {};
    var preferRight = (right.completed === true && left.completed !== true) ||
      ((Number(right.score) || 0) > (Number(left.score) || 0));
    var primary = preferRight ? right : left;
    var secondary = preferRight ? left : right;
    return {
      answers: Object.assign({}, secondary.answers || {}, primary.answers || {}),
      completed: left.completed === true || right.completed === true,
      score: Math.max(Number(left.score) || 0, Number(right.score) || 0),
      total: Math.max(Number(left.total) || 0, Number(right.total) || 0)
    };
  }

  function mergeProgress(localProgress, remoteProgress) {
    var local = localProgress || {};
    var remote = remoteProgress || {};
    return {
      days: mergeFlags(local.days, remote.days),
      courses: mergeFlags(local.courses, remote.courses),
      parts: mergeFlags(local.parts, remote.parts),
      tasks: mergeFlags(local.tasks, remote.tasks),
      mastered: mergeFlags(local.mastered, remote.mastered),
      quiz: mergeScoreBag(local.quiz, remote.quiz),
      pretest: mergeScoreBag(local.pretest, remote.pretest)
    };
  }

  function courseStorageKey(courseId) {
    var course = root.StudyCatalog && root.StudyCatalog.get(courseId);
    if (course && course.data && course.data.meta && course.data.meta.storageKey) {
      return course.data.meta.storageKey;
    }
    return "studyGroup.localProgress." + courseId;
  }

  function readLocalProgress(courseId) {
    if (state.progressByCourse[courseId]) return state.progressByCourse[courseId];
    var fromPlatform = readJson("studyGroup.localProgress." + courseId, null);
    var fromCourse = readJson(courseStorageKey(courseId), null);
    if (fromPlatform && fromCourse) return mergeProgress(fromPlatform, fromCourse);
    return fromPlatform || fromCourse || null;
  }

  function writeLocalProgress(courseId, progress) {
    writeJson("studyGroup.localProgress." + courseId, progress);
    writeJson(courseStorageKey(courseId), progress);
  }

  function userDocRef() {
    var fb = firebase();
    if (!fb || !state.session) return null;
    return fb.firestoreMod.doc(fb.db, "users", state.session.uid);
  }

  function weekCollection(kind) {
    var fb = firebase();
    return fb.firestoreMod.collection(fb.db, "courses", state.courseId, "weeks", state.weekId, kind);
  }

  function publicMemberFields() {
    return {
      uid: state.session.uid,
      nickname: sanitizeNickname(state.profile.nickname),
      avatar: sanitizeAvatar(state.profile.avatarId),
      accentColor: sanitizeAccent(state.profile.accentColor)
    };
  }

  function mapFeedItem(id, data) {
    var item = data || {};
    return {
      id: id,
      uid: item.uid,
      sub: item.uid,
      nickname: item.nickname || "Study",
      avatar: item.avatar,
      avatarId: sanitizeAvatar(item.avatar || item.avatarId || "owl"),
      accentColor: item.accentColor || "teal",
      note: item.note || "",
      text: item.text || "",
      body: item.text || item.body || "",
      courseTag: sanitizeCourseTag(item.courseTag),
      createdAt: item.createdAt,
      updatedAt: item.updatedAt || null,
      editedAt: item.editedAt || item.updatedAt || null,
      edited: Boolean(item.editedAt || item.updatedAt),
      likes: [],
      likeCount: 0,
      likedByMe: false,
      replies: []
    };
  }

  function sanitizeCourseTag(value) {
    var tag = String(value || "general");
    return COURSE_TAGS.some(function (item) { return item.id === tag; }) ? tag : "general";
  }

  function courseTagLabel(value) {
    var tag = sanitizeCourseTag(value);
    var found = COURSE_TAGS.filter(function (item) { return item.id === tag; })[0];
    return found ? found.label : "General";
  }

  function hubPages() {
    return root.HubPages || null;
  }

  function skillsCourses() {
    var data = courseData();
    return (data && data.courses) || [];
  }

  function helpCourseOptionLabel(tag) {
    if (tag === "general") return "General question";
    var course = skillsCourses().filter(function (item) { return item.id === tag; })[0];
    if (!course) return courseTagLabel(tag);
    return "Course " + course.number + " · " + course.title;
  }

  function currentHelpCourseTag() {
    var pages = hubPages();
    var progress = state.progressByCourse[state.courseId] || readLocalProgress(state.courseId);
    if (pages && typeof pages.defaultCourseTag === "function") {
      return pages.defaultCourseTag(progress, skillsCourses());
    }
    var summary = summarizeProgress(progress);
    return summary.currentCourse === "done" ? "general" : sanitizeCourseTag(summary.currentCourse);
  }

  function inferHelpCourseTag(question) {
    var pages = hubPages();
    if (pages && typeof pages.inferCourseTag === "function") return pages.inferCourseTag(question);
    if (question && question.courseTag) return sanitizeCourseTag(question.courseTag);
    return "general";
  }

  function helpComposerIsTyping() {
    var title = ((document.getElementById("help-title") || {}).value || "").trim();
    var text = ((document.getElementById("help-text") || {}).value || "").trim();
    return Boolean(title || text);
  }

  function fillHelpCourseSelect(select, selected, includeAll) {
    if (!select) return;
    while (select.firstChild) select.removeChild(select.firstChild);
    if (includeAll) {
      select.appendChild(el("option", { value: "all", text: "All" }));
    }
    COURSE_TAGS.forEach(function (item) {
      var label = includeAll
        ? (item.id === "general" ? "General" : item.label)
        : helpCourseOptionLabel(item.id);
      select.appendChild(el("option", { value: item.id, text: label }));
    });
    select.value = selected;
  }

  function syncHelpComposerCourse(force) {
    var pages = hubPages();
    var typing = helpComposerIsTyping();
    state.helpComposerTyping = typing;
    var allow = force === true || !pages || pages.shouldPrefillCourse({
      manualChoice: state.helpCourseManual,
      typing: typing
    });
    if (!allow) return;
    state.helpComposerCourse = currentHelpCourseTag();
    var select = document.getElementById("help-course");
    if (select) {
      fillHelpCourseSelect(select, state.helpComposerCourse, false);
    }
  }

  function renderHelpToolbar() {
    var toolbar = document.getElementById("help-toolbar");
    if (!toolbar) return;
    toolbar.hidden = !state.session;
    var filter = document.getElementById("help-course-filter");
    var sort = document.getElementById("help-sort");
    var search = document.getElementById("help-search");
    var unanswered = document.getElementById("help-unanswered");
    if (filter) fillHelpCourseSelect(filter, state.helpCourseFilter === "all" ? "all" : sanitizeCourseTag(state.helpCourseFilter), true);
    if (filter && state.helpCourseFilter === "all") filter.value = "all";
    if (sort) sort.value = state.helpSort || "newest";
    if (search && search.value !== state.helpSearch) search.value = state.helpSearch || "";
    if (unanswered) unanswered.setAttribute("aria-pressed", state.helpUnanswered ? "true" : "false");
    syncHelpComposerCourse(false);
  }

  function resetHelpFilters() {
    state.helpCourseFilter = "all";
    state.helpSort = "newest";
    state.helpSearch = "";
    state.helpUnanswered = false;
    renderHelpBoard();
  }

  function formatWhen(value) {
    var ms = timestampValue(value);
    if (!ms) return "";
    try {
      return new Date(ms).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit"
      });
    } catch (err) {
      return "";
    }
  }

  async function refreshModeratorFlag(user) {
    state.isModerator = false;
    if (!user || user.emailVerified !== true) return;
    try {
      if (typeof user.getIdTokenResult === "function") {
        var token = await user.getIdTokenResult();
        if (token && token.claims && token.claims.moderator === true) {
          state.isModerator = true;
          return;
        }
      }
      var fb = firebase();
      if (!fb || !user.uid) return;
      var snap = await fb.firestoreMod.getDoc(fb.firestoreMod.doc(fb.db, "moderators", user.uid));
      var grant = snap && typeof snap.exists === "function" ? (snap.exists() ? (snap.data() || {}) : null) : (snap && snap.exists ? snap : null);
      state.isModerator = Boolean(grant && (grant.role === "superAdmin" || grant.moderator === true));
    } catch (err) {
      state.isModerator = false;
    }
  }

  function canDeleteShared(item) {
    if (!state.session || !item) return false;
    return item.uid === state.session.uid || state.isModerator === true;
  }

  function commentDocRef(commentId) {
    var fb = firebase();
    return fb.firestoreMod.doc(fb.db, "courses", state.courseId, "weeks", state.weekId, "comments", commentId);
  }

  function timestampValue(value) {
    if (!value) return 0;
    if (typeof value.toMillis === "function") return value.toMillis();
    var parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  async function loadConfig() {
    if (root.StudyFirebaseConfig) {
      state.config = root.StudyFirebaseConfig;
    } else {
      try {
        var response = await fetch("config.json", { cache: "no-store" });
        if (!response.ok) throw new Error("missing config");
        state.config = await response.json();
      } catch (err) {
        state.config = {};
      }
    }
    if (root.StudyFirebaseReady) {
      try { await root.StudyFirebaseReady; } catch (err) {}
    }
    state.firebaseReady = Boolean(firebase() && configReady(state.config));
  }

  function persistLocalProfile() {
    writeJson(LOCAL_PROFILE_KEY, state.profile);
  }

  function currentPaceId() {
    if (root.StudyPace && typeof root.StudyPace.read === "function") {
      return sanitizePace(root.StudyPace.read()) || "2-week";
    }
    try {
      var saved = localStorage.getItem(PACE_KEY);
      if (saved === "4-week" || saved === "2-week") return saved;
    } catch (err) {}
    return "2-week";
  }

  function restorePace(paceId) {
    var pace = sanitizePace(paceId);
    if (!pace) return;
    if (root.StudyPace && typeof root.StudyPace.restore === "function") {
      root.StudyPace.restore(pace);
      return;
    }
    try { localStorage.setItem(PACE_KEY, pace); } catch (err) {}
  }

  function localStorageKeyList() {
    var keys = [];
    try {
      for (var i = 0; i < localStorage.length; i += 1) {
        keys.push(localStorage.key(i));
      }
    } catch (err) {}
    return keys;
  }

  function clearSignedInLocalState() {
    var keysToRemove = {};
    keysToRemove[LOCAL_PROFILE_KEY] = true;
    keysToRemove[PACE_KEY] = true;
    keysToRemove[COMMIT_KEY] = true;
    keysToRemove["studyGroup.genaiLeader.v1"] = true;
    ((root.StudyCatalog && root.StudyCatalog.courses) || []).forEach(function (course) {
      if (!course || !course.id) return;
      keysToRemove[LOCAL_PROGRESS_PREFIX + course.id] = true;
      keysToRemove[courseStorageKey(course.id)] = true;
    });
    localStorageKeyList().forEach(function (key) {
      if (key && key.indexOf(LOCAL_PROGRESS_PREFIX) === 0) keysToRemove[key] = true;
    });
    Object.keys(keysToRemove).forEach(function (key) {
      try { localStorage.removeItem(key); } catch (err) {}
    });
    state.progressByCourse = {};
    state.profile = defaultProfile();
    state.profileComplete = false;
    if (root.StudyPace && typeof root.StudyPace.reset === "function") {
      root.StudyPace.reset();
    } else {
      try { localStorage.removeItem(PACE_KEY); } catch (err) {}
    }
    if (root.StudyPace && typeof root.StudyPace.resetCommit === "function") {
      root.StudyPace.resetCommit();
    } else {
      try { localStorage.removeItem(COMMIT_KEY); } catch (err) {}
    }
    if (root.CourseApp && typeof root.CourseApp.resetLocal === "function") {
      root.CourseApp.resetLocal();
    } else if (root.CourseApp && typeof root.CourseApp.applyProgress === "function") {
      root.CourseApp.applyProgress(emptyProgress());
    }
  }

  async function writeUserDoc(progressByCourse) {
    var fb = firebase();
    var ref = userDocRef();
    if (!fb || !ref) return;
    var progress = {};
    Object.keys(progressByCourse || state.progressByCourse || {}).forEach(function (courseId) {
      progress[courseId] = progressByCourse[courseId] || state.progressByCourse[courseId];
    });
    if (!state.profileComplete || !nicknameIsValid(state.profile.nickname)) return;
    await fb.firestoreMod.setDoc(ref, {
      nickname: sanitizeNickname(state.profile.nickname),
      avatar: sanitizeAvatar(state.profile.avatarId),
      accentColor: sanitizeAccent(state.profile.accentColor),
      pace: currentPaceId(),
      progress: progress,
      updatedAt: fb.firestoreMod.serverTimestamp()
    }, { merge: true });
    await writeBoardDoc();
  }

  async function syncSignedInUser(user) {
    var fb = firebase();
    state.session = {
      uid: user.uid,
      sub: user.uid,
      email: user.email || "",
      emailVerified: user.emailVerified === true
    };
    await refreshModeratorFlag(user);
    var localProfile = profileFromStore(readJson(LOCAL_PROFILE_KEY, defaultProfile()));
    var remote = null;
    try {
      var snap = await fb.firestoreMod.getDoc(fb.firestoreMod.doc(fb.db, "users", user.uid));
      remote = snap.exists() ? snap.data() : null;
    } catch (err) {
      setStatus("Signed in, but cloud progress could not be loaded.");
    }

    state.profileComplete = Boolean(remote && nicknameIsValid(remote.nickname) && remote.avatar);
    state.profile = remote ? profileFromStore(remote) : localProfile;
    state.betaTester = Boolean(remote && remote.betaTester === true);
    state.weeklyPlanEmail = Boolean(remote && remote.weeklyPlanEmail === true);
    persistLocalProfile();
    syncBetaTesterSwitch();
    syncWeeklyPlanEmailSwitch();
    if (remote && sanitizePace(remote.pace)) {
      restorePace(remote.pace);
    }

    var remoteProgress = {};
    if (remote && remote.progress && typeof remote.progress === "object") {
      if (remote.progress.days || remote.progress.courses || remote.progress.quiz) {
        remoteProgress[state.courseId] = remote.progress;
      } else {
        remoteProgress = remote.progress;
      }
    }

    var courseIds = {};
    courseIds[state.courseId] = true;
    Object.keys(remoteProgress).forEach(function (id) { courseIds[id] = true; });
    Object.keys(state.progressByCourse).forEach(function (id) { courseIds[id] = true; });

    var merged = {};
    Object.keys(courseIds).forEach(function (courseId) {
      merged[courseId] = mergeProgress(readLocalProgress(courseId), remoteProgress[courseId]);
      state.progressByCourse[courseId] = merged[courseId];
      writeLocalProgress(courseId, merged[courseId]);
    });

    if (state.profileComplete) {
      try {
        await writeUserDoc(merged);
      } catch (err) {
        setStatus("Signed in. Progress is saved on this device and will retry syncing.");
      }
    } else {
      openProfileDialog(true);
    }

    if (root.CourseApp && typeof root.CourseApp.applyProgress === "function") {
      root.CourseApp.applyProgress(merged[state.courseId] || emptyProgress());
    }
  }

  function clearSession() {
    state.session = null;
    state.profileComplete = false;
    state.profileOpen = false;
    state.betaTester = false;
    state.betaSaving = false;
    state.weeklyPlanEmail = false;
    state.weeklyPlanEmailSaving = false;
    state.isModerator = false;
    state.feed = { checkins: [], comments: [] };
    state.helpBoard = [];
    state.groupBoard = [];
    state.replyOpenId = null;
    state.profile = profileFromStore(readJson(LOCAL_PROFILE_KEY, defaultProfile()));
  }

  async function startGoogleSignIn() {
    var fb = firebase();
    if (!state.firebaseReady || !fb) {
      setStatus("Sign-in is unavailable right now. You can still browse the course.");
      return;
    }
    if (state.authBusy) return;
    state.authBusy = true;
    setStatus("Opening Google Sign-In…");
    try {
      await fb.authMod.signInWithPopup(fb.auth, fb.provider);
      setStatus("");
    } catch (err) {
      var code = err && err.code;
      if (code === "auth/popup-blocked" || code === "auth/cancelled-popup-request" || code === "auth/operation-not-supported-in-this-environment") {
        try {
          await fb.authMod.signInWithRedirect(fb.auth, fb.provider);
          return;
        } catch (redirectErr) {
          setStatus("Google Sign-In could not start. Try again in this browser.");
        }
      } else if (code === "auth/popup-closed-by-user") {
        setStatus("Sign-in was cancelled.");
      } else if (code === "auth/unauthorized-domain") {
        setStatus("This domain is not authorized for Google Sign-In yet.");
      } else {
        setStatus("Google Sign-In could not be completed.");
      }
    } finally {
      state.authBusy = false;
    }
  }

  async function signOut() {
    explicitSignOut = true;
    state.userMenuOpen = false;
    var fb = firebase();
    if (fb) {
      try { await fb.authMod.signOut(fb.auth); } catch (err) {}
    }
    clearSignedInLocalState();
    clearSession();
    explicitSignOut = false;
    renderChrome();
    renderToolbar();
    renderProgressSidebar();
    renderHelpBoard();
    renderGroupBoard();
    if (root.StudyPace && typeof root.StudyPace.syncCommit === "function") {
      root.StudyPace.syncCommit();
    }
    await loadFeed();
  }

  async function loadFeed() {
    if (!state.session || !firebase()) {
      state.feed = { checkins: [], comments: [] };
      renderToolbar();
      return;
    }
    var fb = firebase();
    try {
      var checkinSnap = await fb.firestoreMod.getDocs(weekCollection("checkins"));
      var commentSnap = await fb.firestoreMod.getDocs(weekCollection("comments"));
      var checkins = [];
      var comments = [];
      checkinSnap.forEach(function (docSnap) {
        checkins.push(mapFeedItem(docSnap.id, docSnap.data()));
      });
      for (var i = 0; i < commentSnap.docs.length; i += 1) {
        var commentDoc = commentSnap.docs[i];
        var comment = mapFeedItem(commentDoc.id, commentDoc.data());
        var likeSnap = await fb.firestoreMod.getDocs(
          fb.firestoreMod.collection(fb.db, "courses", state.courseId, "weeks", state.weekId, "comments", commentDoc.id, "likes")
        );
        var replySnap = await fb.firestoreMod.getDocs(
          fb.firestoreMod.collection(fb.db, "courses", state.courseId, "weeks", state.weekId, "comments", commentDoc.id, "replies")
        );
        comment.likes = [];
        likeSnap.forEach(function (likeDoc) {
          comment.likes.push(likeDoc.id);
        });
        comment.likeCount = comment.likes.length;
        comment.likedByMe = Boolean(state.session && comment.likes.indexOf(state.session.uid) >= 0);
        comment.replies = [];
        replySnap.forEach(function (replyDoc) {
          comment.replies.push(mapFeedItem(replyDoc.id, replyDoc.data()));
        });
        comment.replies.sort(function (a, b) { return timestampValue(a.createdAt) - timestampValue(b.createdAt); });
        comments.push(comment);
      }
      checkins.sort(function (a, b) { return timestampValue(a.createdAt) - timestampValue(b.createdAt); });
      comments.sort(function (a, b) { return timestampValue(a.createdAt) - timestampValue(b.createdAt); });
      state.feed = { checkins: checkins, comments: comments };
    } catch (err) {
      state.feed = { checkins: [], comments: [] };
      setStatus("Weekly check-ins and comments could not be loaded.");
    }
    renderToolbar();
  }

  function requireReadyProfile() {
    if (!state.session) return false;
    if (state.profileComplete && nicknameIsValid(state.profile.nickname)) return true;
    openProfileDialog(true);
    setStatus("Pick a display name of 1–7 characters and an avatar to continue.");
    return false;
  }

  async function saveProfile(partial, options) {
    var nextNick = trimmedNickname((partial && partial.nickname) || state.profile.nickname);
    if (options && options.requireValid && !nicknameIsValid(nextNick)) {
      setProfileFeedback("Use a display name with 1–7 characters.");
      return false;
    }
    state.profile = {
      nickname: sanitizeNickname(nextNick),
      avatarId: sanitizeAvatar((partial && partial.avatarId) || state.profile.avatarId),
      accentColor: sanitizeAccent((partial && partial.accentColor) || state.profile.accentColor)
    };
    persistLocalProfile();
    renderChrome();
    renderToolbar();
    renderProfileDialog();
    if (!state.session) return true;
    if (!nicknameIsValid(state.profile.nickname)) return false;
    state.profileComplete = true;
    try {
      await writeUserDoc(state.progressByCourse);
      await loadFeed();
      await loadHelpBoard();
      await loadGroupBoard();
    } catch (err) {
      setStatus("Profile saved on this device; cloud sync will retry.");
    }
    return true;
  }

  async function saveProgress(courseId, progress) {
    state.progressByCourse[courseId] = progress;
    writeLocalProgress(courseId, progress);
    renderProgressSidebar();
    if (root.StudyMilestoneUi && typeof root.StudyMilestoneUi.render === "function") {
      root.StudyMilestoneUi.render();
    }
    if (!state.session || !state.profileComplete) return;
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(function () {
      writeUserDoc(state.progressByCourse).catch(function () {
        setStatus("Progress saved on this device; cloud sync will retry on the next change.");
      });
    }, 250);
  }

  function loadLocalProgress(courseId) {
    return readLocalProgress(courseId);
  }

  async function checkIn() {
    if (!state.session) {
      setStatus(SIGNED_OUT_FEED_PROMPT);
      return;
    }
    if (!requireReadyProfile()) return;
    var fb = firebase();
    var fields = publicMemberFields();
    var optimistic = mapFeedItem(fields.uid, Object.assign({}, fields, {
      note: "Checked in this week",
      createdAt: new Date().toISOString()
    }));
    state.feed.checkins = (state.feed.checkins || []).filter(function (item) {
      return item.uid !== optimistic.uid;
    }).concat([optimistic]);
    renderToolbar();
    try {
      var ref = fb.firestoreMod.doc(fb.db, "courses", state.courseId, "weeks", state.weekId, "checkins", fields.uid);
      var existing = await fb.firestoreMod.getDoc(ref);
      if (existing.exists()) {
        await fb.firestoreMod.updateDoc(ref, {
          uid: fields.uid,
          nickname: fields.nickname,
          avatar: fields.avatar,
          accentColor: fields.accentColor,
          note: "Checked in this week",
          createdAt: existing.data().createdAt
        });
      } else {
        await fb.firestoreMod.setDoc(ref, {
          uid: fields.uid,
          nickname: fields.nickname,
          avatar: fields.avatar,
          accentColor: fields.accentColor,
          note: "Checked in this week",
          createdAt: fb.firestoreMod.serverTimestamp()
        });
      }
      await loadFeed();
    } catch (err) {
      setStatus("Check-in could not be saved.");
    }
  }

  async function submitComment(body) {
    if (!state.session) {
      setStatus(SIGNED_OUT_FEED_PROMPT);
      return;
    }
    if (!requireReadyProfile()) return;
    var text = String(body || "").trim().slice(0, 1000);
    if (!text) return;
    var fb = firebase();
    var fields = publicMemberFields();
    try {
      await fb.firestoreMod.addDoc(weekCollection("comments"), {
        uid: fields.uid,
        nickname: fields.nickname,
        avatar: fields.avatar,
        accentColor: fields.accentColor,
        text: text,
        courseTag: sanitizeCourseTag(state.commentCourseTag),
        createdAt: fb.firestoreMod.serverTimestamp()
      });
      await loadFeed();
    } catch (err) {
      setStatus("Comment could not be saved.");
    }
  }

  function cleanMessageText(body, maxLen) {
    return String(body || "").trim().slice(0, maxLen);
  }

  function activeChatGroupId() {
    if (root.StudyGroupsUi && typeof root.StudyGroupsUi.activeGroupId === "function") {
      var groupId = String(root.StudyGroupsUi.activeGroupId() || "").trim();
      if (groupId) return groupId;
    }
    return "genai-leader";
  }

  function isPhoneMessages() {
    try {
      return window.matchMedia && window.matchMedia("(max-width: 759px)").matches;
    } catch (err) {
      return window.innerWidth <= 759;
    }
  }

  function editedLabel(item) {
    return item && item.edited ? el("span", { className: "edited-label", text: "(edited)" }) : null;
  }

  function startEdit(kind, id, parentId) {
    state.editingTarget = { kind: kind, id: id, parentId: parentId || "" };
    state.editingCommentId = kind === "comment" ? id : null;
    state.messageMenuId = null;
  }

  function cancelEdit() {
    state.editingTarget = null;
    state.editingCommentId = null;
  }

  function isEditing(kind, id) {
    return Boolean(state.editingTarget && state.editingTarget.kind === kind && state.editingTarget.id === id);
  }

  async function saveEditedMessage(kind, id, parentId, body) {
    if (!state.session) return;
    var maxLen = kind === "help" || kind === "help-reply" ? 2000 : 1000;
    var text = cleanMessageText(body, maxLen);
    if (!text) return;
    var fb = firebase();
    var ref = null;
    var current = null;
    if (kind === "comment") {
      current = (state.feed.comments || []).filter(function (item) { return item.id === id; })[0];
      ref = commentDocRef(id);
    } else if (kind === "comment-reply") {
      var comment = (state.feed.comments || []).filter(function (item) { return item.id === parentId; })[0];
      current = comment && (comment.replies || []).filter(function (item) { return item.id === id; })[0];
      ref = fb.firestoreMod.doc(fb.db, "courses", state.courseId, "weeks", state.weekId, "comments", parentId, "replies", id);
    } else if (kind === "help") {
      current = (state.helpBoard || []).filter(function (item) { return item.id === id; })[0];
      ref = fb.firestoreMod.doc(fb.db, "courses", state.courseId, "helpBoard", id);
    } else if (kind === "help-reply") {
      var question = (state.helpBoard || []).filter(function (item) { return item.id === parentId; })[0];
      current = question && (question.replies || []).filter(function (item) { return item.id === id; })[0];
      ref = fb.firestoreMod.doc(fb.db, "courses", state.courseId, "helpBoard", parentId, "replies", id);
    }
    if (!current || current.uid !== state.session.uid || !ref) return;
    cancelEdit();
    try {
      await fb.firestoreMod.updateDoc(ref, {
        text: text,
        editedAt: fb.firestoreMod.serverTimestamp()
      });
      if (kind === "help" || kind === "help-reply") await loadHelpBoard();
      else await loadFeed();
    } catch (err) {
      setStatus("Could not edit that message.");
    }
  }

  async function editComment(commentId, body) {
    return saveEditedMessage("comment", commentId, "", body);
  }

  function editComposer(kind, id, parentId, value, maxLen) {
    var wrap = el("div", { className: "message-edit" });
    var area = el("textarea", {
      className: "comment-input",
      maxlength: String(maxLen),
      "data-edit-kind": kind,
      "data-edit-id": id,
      "data-edit-parent": parentId || ""
    });
    area.value = value || "";
    wrap.appendChild(area);
    wrap.appendChild(el("div", { className: "comment-actions" }, [
      el("button", { type: "button", className: "btn btn-primary", "data-platform": "save-edit", "data-kind": kind, "data-id": id, "data-parent": parentId || "", text: "Save" }),
      el("button", { type: "button", className: "btn btn-ghost", "data-platform": "cancel-edit", text: "Cancel" })
    ]));
    return wrap;
  }

  function ownMessageActions(kind, id, parentId, mine) {
    if (!mine) return null;
    var menuId = kind + ":" + id;
    if (isPhoneMessages()) {
      var wrap = el("div", { className: "message-overflow" });
      wrap.appendChild(el("button", {
        type: "button",
        className: "btn btn-ghost message-more",
        "data-platform": "toggle-message-menu",
        "data-menu": menuId,
        "aria-expanded": state.messageMenuId === menuId ? "true" : "false",
        "aria-label": "Message actions",
        text: "More"
      }));
      if (state.messageMenuId === menuId) {
        wrap.appendChild(el("button", {
          type: "button",
          className: "btn btn-ghost",
          "data-platform": "start-edit",
          "data-kind": kind,
          "data-id": id,
          "data-parent": parentId || "",
          text: "Edit"
        }));
      }
      return wrap;
    }
    return el("button", {
      type: "button",
      className: "btn btn-ghost",
      "data-platform": "start-edit",
      "data-kind": kind,
      "data-id": id,
      "data-parent": parentId || "",
      text: "Edit"
    });
  }

  async function deleteSubcollection(parentRef, name, onlyOwn) {
    var fb = firebase();
    var snap = await fb.firestoreMod.getDocs(fb.firestoreMod.collection(parentRef, name));
    for (var i = 0; i < snap.docs.length; i += 1) {
      var docSnap = snap.docs[i];
      var data = docSnap.data() || {};
      if (onlyOwn && data.uid !== state.session.uid && docSnap.id !== state.session.uid) continue;
      try {
        await fb.firestoreMod.deleteDoc(docSnap.ref);
      } catch (err) {}
    }
  }

  async function deleteComment(commentId) {
    var comments = state.feed.comments || [];
    var current = comments.filter(function (item) { return item.id === commentId; })[0];
    if (!canDeleteShared(current)) return;
    var fb = firebase();
    try {
      var ref = commentDocRef(commentId);
      var onlyOwn = state.isModerator !== true;
      await deleteSubcollection(ref, "likes", onlyOwn);
      await deleteSubcollection(ref, "replies", onlyOwn);
      await fb.firestoreMod.deleteDoc(ref);
      await loadFeed();
    } catch (err) {
      setStatus("Could not delete that comment.");
    }
  }

  async function toggleLike(commentId) {
    if (!state.session) {
      setStatus(SIGNED_OUT_FEED_PROMPT);
      return;
    }
    if (!requireReadyProfile()) return;
    var fb = firebase();
    var likeRef = fb.firestoreMod.doc(
      fb.db, "courses", state.courseId, "weeks", state.weekId, "comments", commentId, "likes", state.session.uid
    );
    try {
      var existing = await fb.firestoreMod.getDoc(likeRef);
      if (existing.exists()) {
        await fb.firestoreMod.deleteDoc(likeRef);
      } else {
        await fb.firestoreMod.setDoc(likeRef, {
          uid: state.session.uid,
          createdAt: fb.firestoreMod.serverTimestamp()
        });
      }
      await loadFeed();
    } catch (err) {
      setStatus("Could not update that like.");
    }
  }

  async function submitCommentReply(commentId) {
    if (!state.session) {
      setStatus(SIGNED_OUT_FEED_PROMPT);
      return;
    }
    if (!requireReadyProfile()) return;
    var area = document.querySelector('textarea[data-comment-reply-for="' + commentId + '"]');
    var text = area && area.value.trim().slice(0, 1000);
    if (!text) return;
    var fb = firebase();
    var fields = publicMemberFields();
    try {
      await fb.firestoreMod.addDoc(
        fb.firestoreMod.collection(fb.db, "courses", state.courseId, "weeks", state.weekId, "comments", commentId, "replies"),
        {
          uid: fields.uid,
          nickname: fields.nickname,
          avatar: fields.avatar,
          accentColor: fields.accentColor,
          text: text,
          createdAt: fb.firestoreMod.serverTimestamp()
        }
      );
      state.replyOpenId = commentId;
      await loadFeed();
    } catch (err) {
      setStatus("Reply could not be saved.");
    }
  }

  async function deleteCommentReply(commentId, replyId) {
    var comments = state.feed.comments || [];
    var comment = comments.filter(function (item) { return item.id === commentId; })[0];
    var reply = comment && (comment.replies || []).filter(function (item) { return item.id === replyId; })[0];
    if (!canDeleteShared(reply)) return;
    var fb = firebase();
    try {
      await fb.firestoreMod.deleteDoc(
        fb.firestoreMod.doc(fb.db, "courses", state.courseId, "weeks", state.weekId, "comments", commentId, "replies", replyId)
      );
      await loadFeed();
    } catch (err) {
      setStatus("Could not delete that reply.");
    }
  }

  async function deleteCheckin(checkinId) {
    var checkins = state.feed.checkins || [];
    var current = checkins.filter(function (item) { return item.id === checkinId || item.uid === checkinId; })[0];
    if (!canDeleteShared(current)) return;
    var fb = firebase();
    try {
      await fb.firestoreMod.deleteDoc(
        fb.firestoreMod.doc(fb.db, "courses", state.courseId, "weeks", state.weekId, "checkins", current.id)
      );
      await loadFeed();
    } catch (err) {
      setStatus("Could not delete that check-in.");
    }
  }

  async function deleteHelpQuestion(questionId) {
    var current = (state.helpBoard || []).filter(function (item) { return item.id === questionId; })[0];
    if (!canDeleteShared(current)) return;
    var fb = firebase();
    try {
      var ref = fb.firestoreMod.doc(fb.db, "courses", state.courseId, "helpBoard", questionId);
      await deleteSubcollection(ref, "replies", state.isModerator !== true);
      await fb.firestoreMod.deleteDoc(ref);
      await loadHelpBoard();
    } catch (err) {
      setStatus("Could not delete that question.");
    }
  }

  async function deleteHelpReply(questionId, replyId) {
    var question = (state.helpBoard || []).filter(function (item) { return item.id === questionId; })[0];
    var reply = question && (question.replies || []).filter(function (item) { return item.id === replyId; })[0];
    if (!canDeleteShared(reply)) return;
    var fb = firebase();
    try {
      await fb.firestoreMod.deleteDoc(
        fb.firestoreMod.doc(fb.db, "courses", state.courseId, "helpBoard", questionId, "replies", replyId)
      );
      await loadHelpBoard();
    } catch (err) {
      setStatus("Could not delete that reply.");
    }
  }

  async function deleteBoardMember(uid) {
    if (!state.session || !state.isModerator || !uid || uid === state.session.uid) return;
    var fb = firebase();
    try {
      await fb.firestoreMod.deleteDoc(
        fb.firestoreMod.doc(fb.db, "courses", state.courseId, "board", uid)
      );
      await loadGroupBoard();
    } catch (err) {
      setStatus("Could not remove that member from the progress board.");
    }
  }

  function setStatus(message) {
    ["platform-status", "landing-status"].forEach(function (id) {
      var node = document.getElementById(id);
      if (node) node.textContent = message || "";
    });
  }

  function setProfileFeedback(message) {
    var node = document.getElementById("profile-feedback");
    if (node) node.textContent = message || "";
  }

  function courseData() {
    var course = root.StudyCatalog && root.StudyCatalog.get(state.courseId);
    return (course && course.data) || root.COURSE_DATA || {};
  }

  function labelForId(id) {
    var data = courseData();
    var found = null;
    (data.courses || []).forEach(function (course) {
      if (course.id === id) found = "Course " + course.number;
    });
    (data.weeks || []).forEach(function (week) {
      if (week.id === id) found = week.label || week.title || id;
      (week.days || []).forEach(function (day) {
        if (day.id === id) found = day.title || id;
      });
      (week.tasks || []).forEach(function (task) {
        if (task.id === id) found = task.title || id;
      });
    });
    if (id === "quiz") return "Study-group quiz";
    if (id === "pretest") return "Practice Pre-Test";
    return found || id;
  }

  function summarizeProgress(progress) {
    var data = courseData();
    var bag = progress || emptyProgress();
    var completedIds = [];
    function takeTrue(map) {
      Object.keys(map || {}).forEach(function (id) {
        if (map[id] === true && completedIds.indexOf(id) === -1) completedIds.push(id);
      });
    }
    takeTrue(bag.courses);
    takeTrue(bag.parts);
    takeTrue(bag.days);
    takeTrue(bag.tasks);
    takeTrue(bag.mastered);
    if (bag.quiz && bag.quiz.completed) completedIds.push("quiz");
    if (bag.pretest && bag.pretest.completed) completedIds.push("pretest");
    var totalCount = (data.courses || []).length + (data.weeks || []).reduce(function (sum, week) {
      return sum + ((week.days || []).length) + ((week.tasks || []).length);
    }, 0) + 2;
    var currentCourse = "course-1";
    (data.courses || []).some(function (course) {
      if (bag.courses && bag.courses[course.id] === true) return false;
      currentCourse = course.id;
      return true;
    });
    if ((data.courses || []).every(function (course) { return bag.courses && bag.courses[course.id] === true; })) {
      currentCourse = "done";
    }
    var currentStage = ((data.weeks || [])[0] && data.weeks[0].id) || "week-1";
    (data.weeks || []).some(function (week) {
      var ids = (week.days || []).map(function (day) { return day.id; })
        .concat((week.tasks || []).map(function (task) { return task.id; }));
      var done = ids.length && ids.every(function (id) {
        return (bag.days && bag.days[id] === true) || (bag.tasks && bag.tasks[id] === true);
      });
      if (done) return false;
      currentStage = week.id;
      return true;
    });
    if ((data.weeks || []).length && (data.weeks || []).every(function (week) {
      var ids = (week.days || []).map(function (day) { return day.id; })
        .concat((week.tasks || []).map(function (task) { return task.id; }));
      return ids.length && ids.every(function (id) {
        return (bag.days && bag.days[id] === true) || (bag.tasks && bag.tasks[id] === true);
      });
    })) {
      currentStage = "done";
    }
    return {
      completedIds: completedIds.slice(0, 80),
      completedCount: Math.min(completedIds.length, 80),
      totalCount: Math.min(Math.max(totalCount, 1), 80),
      currentStage: currentStage,
      currentCourse: currentCourse,
      pace: currentPaceId()
    };
  }

  async function writeBoardDoc() {
    var fb = firebase();
    if (!fb || !state.session || !state.profileComplete) return;
    var summary = summarizeProgress(state.progressByCourse[state.courseId] || readLocalProgress(state.courseId));
    await fb.firestoreMod.setDoc(
      fb.firestoreMod.doc(fb.db, "courses", state.courseId, "board", state.session.uid),
      {
        uid: state.session.uid,
        nickname: sanitizeNickname(state.profile.nickname),
        avatar: sanitizeAvatar(state.profile.avatarId),
        accentColor: sanitizeAccent(state.profile.accentColor),
        pace: summary.pace,
        completedIds: summary.completedIds,
        completedCount: summary.completedCount,
        totalCount: summary.totalCount,
        currentStage: summary.currentStage,
        currentCourse: summary.currentCourse,
        updatedAt: fb.firestoreMod.serverTimestamp()
      }
    );
  }

  function looksLikeEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function sessionEmail() {
    return state.session && state.session.email ? String(state.session.email).trim() : "";
  }

  function sessionNickname() {
    if (!state.session || !state.profileComplete || !nicknameIsValid(state.profile.nickname)) return "";
    return sanitizeNickname(state.profile.nickname);
  }

  async function saveCommitment(details) {
    if (!state.session || !state.session.uid) {
      throw new Error("sign-in required");
    }
    if (state.session.emailVerified !== true) {
      throw new Error("verified email required");
    }
    if (!root.StudyGroupsUi || typeof root.StudyGroupsUi.enrollInGroup !== "function") {
      throw new Error("unavailable");
    }
    var groupId = root.StudyGroupsUi.activeGroupId ? root.StudyGroupsUi.activeGroupId() : "";
    return root.StudyGroupsUi.enrollInGroup(groupId, details && details.pace);
  }

  function openProfileDialog(force) {
    if (!state.session && !force) return;
    state.profileOpen = true;
    renderProfileDialog();
    var nick = document.getElementById("profile-nickname");
    if (nick) nick.focus();
  }

  function closeProfileDialog() {
    state.profileOpen = false;
    renderProfileDialog();
  }

  function updateNicknameCounter() {
    var nick = document.getElementById("profile-nickname");
    var counter = document.getElementById("nickname-counter");
    var value = nick ? trimmedNickname(nick.value) : "";
    if (counter) counter.textContent = value.length + " / 7";
  }

  function renderProfileDialog() {
    var dialog = document.getElementById("profile-dialog");
    if (dialog) dialog.hidden = !state.profileOpen;
    var nick = document.getElementById("profile-nickname");
    if (nick && document.activeElement !== nick) nick.value = state.profile.nickname || "";
    updateNicknameCounter();
    renderCyborgStudio();
  }

  function renderCyborgStudio() {
    var helper = cyborg();
    var preview = document.getElementById("cyborg-studio-preview");
    var canvas = document.getElementById("cyborg-preview-canvas");
    var zoom = document.getElementById("cyborg-zoom");
    var offset = document.getElementById("cyborg-offset");
    var picker = document.getElementById("cyborg-style-picker");
    if (zoom && document.activeElement !== zoom) zoom.value = String(state.cyborgStudio.zoom);
    if (offset && document.activeElement !== offset) offset.value = String(state.cyborgStudio.offsetY);
    if (picker && helper) {
      while (picker.firstChild) picker.removeChild(picker.firstChild);
      helper.STYLES.forEach(function (style) {
        picker.appendChild(el("button", {
          type: "button",
          className: "chip",
          "data-platform": "pick-cyborg-style",
          "data-style": style.id,
          "aria-pressed": state.cyborgStudio.style === style.id ? "true" : "false",
          text: style.label
        }));
      });
    }
    if (!preview || !canvas || !helper) return;
    if (!state.cyborgStudio.image) {
      preview.hidden = true;
      return;
    }
    preview.hidden = false;
    helper.renderCyborgCanvas(canvas, state.cyborgStudio.image, {
      zoom: state.cyborgStudio.zoom,
      offsetY: state.cyborgStudio.offsetY,
      style: state.cyborgStudio.style
    });
    state.cyborgStudio.previewUrl = helper.exportCompactDataUrl(canvas);
  }

  function useCyborgAvatar() {
    var helper = cyborg();
    var canvas = document.getElementById("cyborg-preview-canvas");
    if (!helper || !canvas || !state.cyborgStudio.image) {
      setProfileFeedback("Upload a photo first to make a cyborg avatar.");
      return;
    }
    helper.renderCyborgCanvas(canvas, state.cyborgStudio.image, {
      zoom: state.cyborgStudio.zoom,
      offsetY: state.cyborgStudio.offsetY,
      style: state.cyborgStudio.style
    });
    var dataUrl = helper.exportCompactDataUrl(canvas);
    if (!helper.isCompactPhotoAvatar(dataUrl)) {
      setProfileFeedback("That photo could not be saved. Try another image.");
      return;
    }
    state.profile.avatarId = dataUrl;
    persistLocalProfile();
    setProfileFeedback("Cyborg avatar ready. Save profile to keep it.");
    renderToolbar();
    renderChrome();
  }

  function bindCyborgStudio() {
    var input = document.getElementById("cyborg-photo-input");
    var zoom = document.getElementById("cyborg-zoom");
    var offset = document.getElementById("cyborg-offset");
    if (input) {
      input.addEventListener("change", function () {
        var file = input.files && input.files[0];
        var helper = cyborg();
        if (!file || !helper) return;
        helper.loadImageFromFile(file).then(function (image) {
          state.cyborgStudio.image = image;
          state.cyborgStudio.zoom = 1;
          state.cyborgStudio.offsetY = 0.35;
          state.cyborgStudio.style = "honey";
          setProfileFeedback("");
          renderCyborgStudio();
        }).catch(function (err) {
          setProfileFeedback((err && err.message) || "Could not use that photo. Try another image.");
        });
      });
    }
    if (zoom) {
      zoom.addEventListener("input", function () {
        state.cyborgStudio.zoom = Number(zoom.value) || 1;
        renderCyborgStudio();
      });
    }
    if (offset) {
      offset.addEventListener("input", function () {
        state.cyborgStudio.offsetY = Number(offset.value);
        renderCyborgStudio();
      });
    }
  }

  async function loadHelpBoard() {
    var prompt = document.getElementById("help-board-prompt");
    var composer = document.getElementById("help-composer");
    if (!state.session || !firebase()) {
      state.helpBoard = [];
      if (prompt) {
        prompt.hidden = false;
        prompt.textContent = SIGNED_OUT_HELP_PROMPT;
      }
      if (composer) composer.hidden = true;
      renderHelpToolbar();
      renderHelpBoard();
      return;
    }
    if (prompt) prompt.hidden = true;
    if (composer) composer.hidden = !state.profileComplete;
    renderHelpToolbar();
    var fb = firebase();
    try {
      var snap = await fb.firestoreMod.getDocs(
        fb.firestoreMod.collection(fb.db, "courses", state.courseId, "helpBoard")
      );
      var questions = [];
      for (var i = 0; i < snap.docs.length; i += 1) {
        var docSnap = snap.docs[i];
        var raw = docSnap.data() || {};
        var item = mapFeedItem(docSnap.id, raw);
        item.title = raw.title || "";
        item.topic = raw.topic || raw.week || "";
        item.courseTag = (hubPages() && hubPages().isCourseTag(raw.courseTag)) ? raw.courseTag : "";
        var replySnap = await fb.firestoreMod.getDocs(
          fb.firestoreMod.collection(fb.db, "courses", state.courseId, "helpBoard", docSnap.id, "replies")
        );
        item.replies = [];
        replySnap.forEach(function (replyDoc) {
          item.replies.push(mapFeedItem(replyDoc.id, replyDoc.data()));
        });
        item.replies.sort(function (a, b) { return timestampValue(a.createdAt) - timestampValue(b.createdAt); });
        questions.push(item);
      }
      questions.sort(function (a, b) { return timestampValue(b.createdAt) - timestampValue(a.createdAt); });
      state.helpBoard = questions;
    } catch (err) {
      state.helpBoard = [];
      setStatus("The Chat Room could not be loaded.");
    }
    renderHelpBoard();
  }

  function memberLine(item) {
    return el("div", { className: "member-line" }, [
      avatarNode(item, "avatar-sm"),
      el("strong", { text: item.nickname || "Study" })
    ]);
  }

  function renderHelpBoard() {
    var thread = document.getElementById("help-thread");
    if (!thread) return;
    while (thread.firstChild) thread.removeChild(thread.firstChild);
    renderHelpToolbar();
    if (!state.session) return;
    var pages = hubPages();
    var visible = pages && typeof pages.visibleHelpPosts === "function"
      ? pages.visibleHelpPosts(state.helpBoard, {
        course: state.helpCourseFilter,
        unanswered: state.helpUnanswered,
        query: state.helpSearch,
        sort: state.helpSort
      })
      : state.helpBoard;
    if (!state.helpBoard.length) {
      thread.appendChild(el("p", { className: "empty-state", text: "No questions yet. Ask the first one." }));
      return;
    }
    if (!visible.length) {
      var empty = el("div", { className: "empty-state help-empty" }, [
        el("p", { text: "No questions match these filters." }),
        el("button", {
          type: "button",
          className: "btn btn-ghost",
          "data-platform": "reset-help-filters",
          text: "Show all questions"
        })
      ]);
      thread.appendChild(empty);
      return;
    }
    visible.forEach(function (question) {
      var courseTag = inferHelpCourseTag(question);
      var badge = courseTag === "general" ? "General" : courseTagLabel(courseTag);
      var mine = state.session && question.uid === state.session.uid;
      var card = el("article", { className: "help-card" }, [
        memberLine(question),
        el("span", { className: "help-tag", text: badge }),
        editedLabel(question),
        question.title ? el("h3", { text: question.title }) : null
      ]);
      if (isEditing("help", question.id)) {
        card.appendChild(editComposer("help", question.id, "", question.body || question.text, 2000));
      } else {
        card.appendChild(el("p", { text: question.body || question.text }));
        var questionEdit = ownMessageActions("help", question.id, "", mine);
        if (questionEdit) card.appendChild(questionEdit);
      }
      if (canDeleteShared(question)) {
        card.appendChild(el("button", {
          type: "button",
          className: "btn btn-ghost mod-delete",
          "data-platform": "delete-help",
          "data-id": question.id,
          text: "Delete"
        }));
      }
      (question.replies || []).forEach(function (reply) {
        var replyMine = state.session && reply.uid === state.session.uid;
        var replyNode = el("div", { className: "help-reply" }, [
          memberLine(reply),
          editedLabel(reply)
        ]);
        if (isEditing("help-reply", reply.id)) {
          replyNode.appendChild(editComposer("help-reply", reply.id, question.id, reply.body || reply.text, 2000));
        } else {
          replyNode.appendChild(el("p", { text: reply.body || reply.text }));
          var replyEdit = ownMessageActions("help-reply", reply.id, question.id, replyMine);
          if (replyEdit) replyNode.appendChild(replyEdit);
        }
        if (canDeleteShared(reply)) {
          replyNode.appendChild(el("button", {
            type: "button",
            className: "btn btn-ghost mod-delete",
            "data-platform": "delete-help-reply",
            "data-id": question.id,
            "data-reply": reply.id,
            text: "Delete"
          }));
        }
        card.appendChild(replyNode);
      });
      if (state.profileComplete) {
        var replyBox = el("textarea", {
          className: "comment-input",
          maxlength: "2000",
          "data-reply-for": question.id,
          placeholder: "Write a helpful reply"
        });
        card.appendChild(replyBox);
        card.appendChild(el("button", {
          type: "button",
          className: "btn btn-primary",
          "data-platform": "post-reply",
          "data-id": question.id,
          text: "Reply"
        }));
      }
      thread.appendChild(card);
    });
  }

  async function postQuestion() {
    if (!state.session) {
      setStatus(SIGNED_OUT_HELP_PROMPT);
      return;
    }
    if (!requireReadyProfile()) return;
    var title = ((document.getElementById("help-title") || {}).value || "").trim().slice(0, 80);
    var text = ((document.getElementById("help-text") || {}).value || "").trim().slice(0, 2000);
    var courseSelect = document.getElementById("help-course");
    var courseTag = sanitizeCourseTag((courseSelect && courseSelect.value) || state.helpComposerCourse);
    var topic = courseTag === "general" ? "General" : courseTagLabel(courseTag);
    if (!text) {
      setStatus("Write a short question first.");
      return;
    }
    var fb = firebase();
    var fields = publicMemberFields();
    var payload = {
      uid: fields.uid,
      nickname: fields.nickname,
      avatar: fields.avatar,
      accentColor: fields.accentColor,
      text: text,
      courseTag: courseTag,
      topic: topic,
      groupId: activeChatGroupId(),
      createdAt: fb.firestoreMod.serverTimestamp()
    };
    if (title) payload.title = title;
    try {
      await fb.firestoreMod.addDoc(
        fb.firestoreMod.collection(fb.db, "courses", state.courseId, "helpBoard"),
        payload
      );
      var titleInput = document.getElementById("help-title");
      var textInput = document.getElementById("help-text");
      if (titleInput) titleInput.value = "";
      if (textInput) textInput.value = "";
      state.helpCourseManual = false;
      state.helpComposerTyping = false;
      syncHelpComposerCourse(true);
      await loadHelpBoard();
    } catch (err) {
      setStatus("Question could not be posted.");
    }
  }

  async function postReply(questionId) {
    if (!state.session) {
      setStatus(SIGNED_OUT_HELP_PROMPT);
      return;
    }
    if (!requireReadyProfile()) return;
    var area = document.querySelector('textarea[data-reply-for="' + questionId + '"]');
    var text = area && area.value.trim().slice(0, 2000);
    if (!text) return;
    var fb = firebase();
    var fields = publicMemberFields();
    try {
      await fb.firestoreMod.addDoc(
        fb.firestoreMod.collection(fb.db, "courses", state.courseId, "helpBoard", questionId, "replies"),
        {
          uid: fields.uid,
          nickname: fields.nickname,
          avatar: fields.avatar,
          accentColor: fields.accentColor,
          text: text,
          groupId: activeChatGroupId(),
          createdAt: fb.firestoreMod.serverTimestamp()
        }
      );
      await loadHelpBoard();
    } catch (err) {
      setStatus("Reply could not be posted.");
    }
  }

  async function loadGroupBoard() {
    var prompt = document.getElementById("progress-board-prompt");
    var filters = document.getElementById("board-filters");
    if (!state.session || !firebase()) {
      state.groupBoard = [];
      if (prompt) {
        prompt.hidden = false;
        prompt.textContent = SIGNED_OUT_BOARD_PROMPT;
      }
      if (filters) filters.hidden = true;
      renderGroupBoard();
      return;
    }
    if (prompt) prompt.hidden = true;
    if (filters) filters.hidden = false;
    var fb = firebase();
    try {
      var snap = await fb.firestoreMod.getDocs(
        fb.firestoreMod.collection(fb.db, "courses", state.courseId, "board")
      );
      var members = [];
      snap.forEach(function (docSnap) {
        var data = docSnap.data() || {};
        members.push({
          uid: data.uid || docSnap.id,
          nickname: data.nickname || "Study",
          avatar: data.avatar,
          avatarId: sanitizeAvatar(data.avatar || "owl"),
          accentColor: data.accentColor || "teal",
          pace: data.pace || "2-week",
          completedIds: Array.isArray(data.completedIds) ? data.completedIds : [],
          completedCount: Number(data.completedCount) || 0,
          totalCount: Number(data.totalCount) || 1,
          currentStage: data.currentStage || "week-1",
          currentCourse: data.currentCourse || "course-1"
        });
      });
      members.sort(function (a, b) { return b.completedCount - a.completedCount; });
      state.groupBoard = members;
    } catch (err) {
      state.groupBoard = [];
      setStatus("The group progress board could not be loaded.");
    }
    renderGroupBoard();
  }

  function myBoardEntry() {
    var mine = (state.groupBoard || []).filter(function (item) {
      return state.session && item.uid === state.session.uid;
    })[0];
    if (mine) return mine;
    var summary = summarizeProgress(state.progressByCourse[state.courseId] || readLocalProgress(state.courseId));
    return {
      uid: state.session && state.session.uid,
      currentStage: summary.currentStage,
      currentCourse: summary.currentCourse,
      completedCount: summary.completedCount
    };
  }

  function sameStage(member, mine) {
    if (!member || !mine) return false;
    return member.currentStage === mine.currentStage ||
      member.currentCourse === mine.currentCourse ||
      member.completedCount === mine.completedCount;
  }

  function renderMemberCard(member, highlight) {
    var pct = Math.round((member.completedCount / Math.max(member.totalCount, 1)) * 100);
    var badges = (member.completedIds || []).slice(0, 8).map(function (id) {
      return el("span", { className: "board-badge", text: labelForId(id) });
    });
    return el("article", { className: "board-card" + (highlight ? " is-same-stage" : "") }, [
      memberLine(member),
      highlight ? el("p", { className: "same-stage-label", text: "At the same stage as you" }) : null,
      el("p", { className: "board-meta", text: (member.pace === "4-week" ? "4-week pace" : "2-week pace") + " · " + labelForId(member.currentCourse) + " · " + labelForId(member.currentStage) }),
      (function () {
        var bar = el("div", { className: "bar board-bar", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(pct) });
        var fill = el("span");
        fill.style.width = pct + "%";
        bar.appendChild(fill);
        return bar;
      })(),
      el("p", { className: "board-meta", text: member.completedCount + " / " + member.totalCount + " checked off" }),
      el("div", { className: "board-badges" }, badges.length ? badges : [el("span", { className: "empty-state", text: "Nothing checked off yet" })]),
      state.isModerator && state.session && member.uid !== state.session.uid
        ? el("button", {
          type: "button",
          className: "btn btn-ghost mod-delete",
          "data-platform": "delete-board",
          "data-id": member.uid,
          text: "Delete"
        })
        : null
    ]);
  }

  function renderGroupBoard() {
    var filters = document.getElementById("board-filters");
    var sameWrap = document.getElementById("board-same-stage");
    var membersWrap = document.getElementById("board-members");
    if (!membersWrap) return;
    while (membersWrap.firstChild) membersWrap.removeChild(membersWrap.firstChild);
    if (sameWrap) {
      while (sameWrap.firstChild) sameWrap.removeChild(sameWrap.firstChild);
      sameWrap.hidden = true;
    }
    if (!state.session) return;

    var mine = myBoardEntry();
    var data = courseData();
    if (filters) {
      while (filters.firstChild) filters.removeChild(filters.firstChild);
      [
        { id: "all", label: "All members" },
        { id: "same", label: "Same stage as you" }
      ].concat((data.weeks || []).map(function (week) {
        return { id: "stage:" + week.id, label: week.label || week.id };
      })).concat((data.courses || []).map(function (course) {
        return { id: "course:" + course.id, label: "Course " + course.number };
      })).forEach(function (filter) {
        filters.appendChild(el("button", {
          type: "button",
          className: "btn btn-ghost",
          "data-platform": "board-filter",
          "data-filter": filter.id,
          "aria-pressed": state.boardFilter === filter.id ? "true" : "false",
          text: filter.label
        }));
      });
    }

    var visible = (state.groupBoard || []).filter(function (member) {
      if (state.boardFilter === "same") return sameStage(member, mine);
      if (state.boardFilter.indexOf("stage:") === 0) return member.currentStage === state.boardFilter.slice(6);
      if (state.boardFilter.indexOf("course:") === 0) return member.currentCourse === state.boardFilter.slice(7);
      return true;
    });

    var peers = (state.groupBoard || []).filter(function (member) {
      return state.session && member.uid !== state.session.uid && sameStage(member, mine);
    });
    if (sameWrap && peers.length && state.boardFilter === "all") {
      sameWrap.hidden = false;
      sameWrap.appendChild(el("h3", { text: "At the same stage as you" }));
      peers.forEach(function (member) {
        sameWrap.appendChild(renderMemberCard(member, true));
      });
    }

    if (!visible.length) {
      membersWrap.appendChild(el("p", { className: "empty-state", text: "No members match this filter yet." }));
      return;
    }
    visible.forEach(function (member) {
      membersWrap.appendChild(renderMemberCard(member, sameStage(member, mine) && member.uid !== (state.session && state.session.uid)));
    });
  }

  function openHubView(viewId) {
    showHub(viewId);
    if (root.CourseApp && root.CourseApp.showView) root.CourseApp.showView(viewId);
    if (viewId === "help") {
      syncHelpComposerCourse(false);
      loadHelpBoard();
    }
    if (viewId === "board") loadGroupBoard();
  }

  function closeUserMenu(restoreFocus) {
    if (!state.userMenuOpen) return;
    state.userMenuOpen = false;
    var toggle = document.getElementById("user-menu-toggle");
    var menu = document.getElementById("user-menu-dropdown");
    if (toggle) toggle.setAttribute("aria-expanded", "false");
    if (menu) menu.hidden = true;
    if (restoreFocus && toggle) toggle.focus();
  }

  function openUserMenu() {
    state.userMenuOpen = true;
    var toggle = document.getElementById("user-menu-toggle");
    var menu = document.getElementById("user-menu-dropdown");
    if (toggle) toggle.setAttribute("aria-expanded", "true");
    if (menu) {
      menu.hidden = false;
      var first = menu.querySelector("[role='menuitem']");
      if (first) first.focus();
    }
  }

  function toggleUserMenu() {
    if (state.userMenuOpen) closeUserMenu(true);
    else openUserMenu();
  }

  function adminConsoleIcon() {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    var path = document.createElementNS(ns, "path");
    path.setAttribute("d", "M12 3l7.5 3v5.2c0 4.7-3.1 8.1-7.5 9.8-4.4-1.7-7.5-5.1-7.5-9.8V6L12 3z");
    svg.appendChild(path);
    return svg;
  }

  function adminConsoleMenuItem() {
    return el("a", {
      className: "user-menu-item",
      role: "menuitem",
      href: "admin.html"
    }, [
      el("span", { className: "user-menu-admin-icon", "aria-hidden": "true" }, [adminConsoleIcon()]),
      el("span", { text: "Admin console" })
    ]);
  }

  function betaTesterSwitchNode() {
    var on = state.betaTester === true;
    return el("div", {
      className: "user-menu-beta",
      "data-platform": "toggle-beta-tester"
    }, [
      el("span", {
        className: "user-menu-beta-label",
        id: "beta-tester-label",
        text: "Beta tester"
      }),
      el("button", {
        type: "button",
        className: "beta-switch",
        id: "beta-tester-toggle",
        role: "switch",
        "aria-checked": on ? "true" : "false",
        "aria-labelledby": "beta-tester-label",
        disabled: state.betaSaving === true
      }, [
        el("span", { className: "beta-switch-track", "aria-hidden": "true" }, [
          el("span", { className: "beta-switch-knob" })
        ])
      ])
    ]);
  }

  function renderHeaderUserMenu(container) {
    var nickname = (state.profile && state.profile.nickname) || "Study";
    var wrap = el("div", { className: "user-menu", id: "user-menu" });
    wrap.appendChild(el("button", {
      type: "button",
      className: "user-chip",
      id: "user-menu-toggle",
      "data-platform": "toggle-user-menu",
      "aria-haspopup": "menu",
      "aria-expanded": state.userMenuOpen ? "true" : "false",
      "aria-controls": "user-menu-dropdown",
      "aria-label": "Account menu for " + nickname
    }, [
      avatarNode(state.profile, "avatar-sm"),
      el("span", { className: "auth-nickname", text: nickname }),
      el("span", { className: "user-chip-chevron", "aria-hidden": "true" })
    ]));
    var menuItems = [
      el("button", {
        type: "button",
        className: "user-menu-item",
        role: "menuitem",
        "data-platform": "open-profile",
        text: "Edit profile"
      })
    ];
    if (state.session) menuItems.push(betaTesterSwitchNode());
    if (state.isModerator === true) menuItems.push(adminConsoleMenuItem());
    menuItems.push(el("button", {
      type: "button",
      className: "user-menu-item",
      role: "menuitem",
      "data-platform": "sign-out",
      text: "Sign out"
    }));
    var menu = el("div", {
      className: "user-menu-dropdown",
      id: "user-menu-dropdown",
      role: "menu",
      "aria-label": "Account"
    }, menuItems);
    menu.hidden = !state.userMenuOpen;
    wrap.appendChild(menu);
    container.appendChild(wrap);
  }

  function renderAuthButtons(container) {
    if (!container) return;
    while (container.firstChild) container.removeChild(container.firstChild);
    var headerAuth = container.id === "auth-actions";
    var sidebarAuth = container.id === "auth-actions-toolbar" || container.id === "auth-actions-progress";
    if (state.session) {
      if (headerAuth) {
        renderHeaderUserMenu(container);
        return;
      }
      if (sidebarAuth) {
        container.hidden = true;
        return;
      }
      container.appendChild(el("button", {
        type: "button",
        className: "profile-chip",
        "data-platform": "open-profile",
        "aria-label": "Edit display name and avatar"
      }, [
        avatarNode(state.profile, "avatar-sm"),
        el("span", { className: "auth-nickname", text: state.profile.nickname })
      ]));
      container.appendChild(el("button", {
        type: "button",
        className: "btn btn-ghost",
        "data-platform": "sign-out",
        text: "Sign out"
      }));
      return;
    }
    if (sidebarAuth) container.hidden = false;
    if (headerAuth) state.userMenuOpen = false;
    container.appendChild(el("button", {
      type: "button",
      className: headerAuth ? "btn btn-google header-signin" : "btn btn-google",
      "data-platform": "sign-google",
      disabled: !state.firebaseReady,
      "aria-disabled": state.firebaseReady ? "false" : "true",
      "aria-label": "Sign in with Google",
      text: headerAuth ? "Sign in" : "Sign in with Google"
    }));
  }

  function setPrivacyCopy(note, message) {
    if (!note) return;
    var copy = note.querySelector("[data-privacy-copy]");
    if (copy) copy.textContent = message;
    else note.textContent = message;
  }

  function updateSignInCopy() {
    var live = state.firebaseReady;
    var signinCopy = document.getElementById("signin-copy");
    var signinNote = document.getElementById("signin-privacy-note");
    var hubNote = document.getElementById("hub-privacy-note");
    var toolbarHint = document.getElementById("toolbar-signin-hint");
    if (signinCopy) {
      signinCopy.textContent = live
        ? "Sign in with Google to save progress across devices. Your Google email stays private unless you save a study plan."
        : "Browse the study hub, take the Study Group Practice Pre-Test, and invite a friend without an account.";
    }
    setPrivacyCopy(
      signinNote,
      live
        ? "You can browse without an account. Sign in to save progress, check in, and use the Chat Room."
        : "You can browse the course and take the Study Group Practice Pre-Test without an account."
    );
    setPrivacyCopy(
      hubNote,
      live
        ? "Sign in with Google to save progress across devices."
        : "Progress stays on this device until you sign in."
    );
    if (toolbarHint) {
      toolbarHint.textContent = state.session
        ? ""
        : SIGNED_OUT_FEED_PROMPT;
    }
  }

  function renderChrome() {
    updateSignInCopy();
    renderAuthButtons(document.getElementById("auth-actions"));
    renderAuthButtons(document.getElementById("auth-actions-toolbar"));
    renderAuthButtons(document.getElementById("auth-actions-landing"));
    renderAuthButtons(document.getElementById("auth-actions-progress"));
    applyView();
    renderProgressSidebar();
    syncWeeklyPlanEmailSwitch();
    if (root.StudyGroupsUi && typeof root.StudyGroupsUi.renderSwitcher === "function") {
      root.StudyGroupsUi.renderSwitcher();
    }
    var switcher = document.getElementById("course-switcher");
    if (switcher) {
      while (switcher.firstChild) switcher.removeChild(switcher.firstChild);
      var catalogCourses = root.StudyCatalog.courses || [];
      switcher.hidden = catalogCourses.length < 2;
      catalogCourses.forEach(function (course) {
        switcher.appendChild(el("button", {
          type: "button",
          className: "course-chip",
          "aria-pressed": course.id === state.courseId ? "true" : "false",
          "data-platform": "select-course",
          "data-course": course.id,
          text: course.kicker + " · " + course.shortTitle
        }));
      });
    }
  }

  function renderToolbar() {
    var panel = document.getElementById("study-toolbar");
    var backdrop = document.getElementById("toolbar-backdrop");
    if (!panel) return;
    if (root.DrawerSwipe && typeof root.DrawerSwipe.clearDragStyles === "function") {
      root.DrawerSwipe.clearDragStyles(panel);
    }
    panel.classList.toggle("is-open", state.toolbarOpen);
    panel.setAttribute("aria-hidden", state.toolbarOpen || window.matchMedia("(min-width: 1100px)").matches ? "false" : "true");
    if (backdrop) backdrop.hidden = !state.toolbarOpen || window.matchMedia("(min-width: 1100px)").matches;
    document.body.classList.toggle("toolbar-open", state.toolbarOpen);

    var weekRow = document.getElementById("toolbar-weeks");
    var course = root.StudyCatalog.get(state.courseId);
    if (weekRow && course && course.data && course.data.weeks) {
      while (weekRow.firstChild) weekRow.removeChild(weekRow.firstChild);
      course.data.weeks.forEach(function (week) {
        weekRow.appendChild(el("button", {
          type: "button",
          className: "pill",
          "aria-selected": week.id === state.weekId ? "true" : "false",
          "data-platform": "select-week",
          "data-week": week.id,
          text: week.label
        }));
      });
    }

    var signedIn = Boolean(state.session);
    var checkins = document.getElementById("toolbar-checkins");
    if (checkins) {
      while (checkins.firstChild) checkins.removeChild(checkins.firstChild);
      if (!signedIn) {
        checkins.appendChild(el("p", { className: "empty-state", text: "Check-ins appear here after you sign in." }));
      } else {
        var list = state.feed.checkins || [];
        if (!list.length) {
          checkins.appendChild(el("p", { className: "empty-state", text: "No check-ins yet this week." }));
        }
        list.forEach(function (item) {
          var row = el("div", { className: "checkin-row" }, [
            avatarNode(item, "avatar-sm"),
            el("span", { text: item.nickname || "Study" })
          ]);
          if (canDeleteShared(item)) {
            row.appendChild(el("button", {
              type: "button",
              className: "btn btn-ghost mod-delete",
              "data-platform": "delete-checkin",
              "data-id": item.id,
              text: "Delete"
            }));
          }
          checkins.appendChild(row);
        });
      }
    }

    renderCourseChips(document.getElementById("comment-course-filter"), state.commentFilter, "filter-comment-course", true);
    renderCourseChips(document.getElementById("comment-course-select"), state.commentCourseTag, "select-comment-course", false);

    var comments = document.getElementById("toolbar-comments");
    if (comments) {
      while (comments.firstChild) comments.removeChild(comments.firstChild);
      if (!signedIn) {
        comments.appendChild(el("p", { className: "empty-state", text: "Comments appear here after you sign in." }));
      } else {
        var thread = (state.feed.comments || []).filter(function (comment) {
          return state.commentFilter === "all" || sanitizeCourseTag(comment.courseTag) === state.commentFilter;
        });
        if (!thread.length) {
          comments.appendChild(el("p", { className: "empty-state", text: "No comments yet. Start the weekly discussion." }));
        }
        thread.forEach(function (comment) {
          var mine = state.session && comment.uid === state.session.uid;
          var when = formatWhen(comment.createdAt);
          var card = el("article", { className: "comment-card" }, [
            el("div", { className: "comment-head" }, [
              avatarNode(comment, "avatar-sm"),
              el("strong", { text: comment.nickname || "Study" }),
              el("span", { className: "help-tag", text: courseTagLabel(comment.courseTag) }),
              editedLabel(comment)
            ]),
            when ? el("p", { className: "comment-time", text: when }) : null
          ]);
          if (isEditing("comment", comment.id)) {
            card.appendChild(editComposer("comment", comment.id, "", comment.body, 1000));
          } else {
            card.appendChild(el("p", { text: comment.body }));
            var actions = el("div", { className: "comment-actions" }, [
              el("button", {
                type: "button",
                className: "btn btn-ghost like-btn" + (comment.likedByMe ? " is-liked" : ""),
                "data-platform": "toggle-like",
                "data-id": comment.id,
                "aria-pressed": comment.likedByMe ? "true" : "false",
                text: (comment.likedByMe ? "Liked" : "Like") + " · " + String(comment.likeCount || 0)
              }),
              el("button", {
                type: "button",
                className: "btn btn-ghost",
                "data-platform": "open-reply",
                "data-id": comment.id,
                text: "Reply"
              })
            ]);
            var editAction = ownMessageActions("comment", comment.id, "", mine);
            if (editAction) actions.appendChild(editAction);
            if (canDeleteShared(comment)) {
              actions.appendChild(el("button", {
                type: "button",
                className: mine ? "btn btn-danger" : "btn btn-ghost mod-delete",
                "data-platform": "delete-comment",
                "data-id": comment.id,
                text: "Delete"
              }));
            }
            card.appendChild(actions);
            (comment.replies || []).forEach(function (reply) {
              var replyWhen = formatWhen(reply.createdAt);
              var replyMine = state.session && reply.uid === state.session.uid;
              var replyNode = el("div", { className: "comment-reply" }, [
                el("div", { className: "comment-head" }, [
                  avatarNode(reply, "avatar-sm"),
                  el("strong", { text: reply.nickname || "Study" }),
                  replyWhen ? el("span", { className: "comment-time", text: replyWhen }) : null,
                  editedLabel(reply)
                ])
              ]);
              if (isEditing("comment-reply", reply.id)) {
                replyNode.appendChild(editComposer("comment-reply", reply.id, comment.id, reply.body || reply.text, 1000));
              } else {
                replyNode.appendChild(el("p", { text: reply.body || reply.text }));
                var replyEdit = ownMessageActions("comment-reply", reply.id, comment.id, replyMine);
                if (replyEdit) replyNode.appendChild(replyEdit);
              }
              if (canDeleteShared(reply)) {
                replyNode.appendChild(el("button", {
                  type: "button",
                  className: "btn btn-ghost mod-delete",
                  "data-platform": "delete-comment-reply",
                  "data-id": comment.id,
                  "data-reply": reply.id,
                  text: "Delete"
                }));
              }
              card.appendChild(replyNode);
            });
            if (state.profileComplete && state.replyOpenId === comment.id) {
              card.appendChild(el("textarea", {
                className: "comment-input",
                maxlength: "1000",
                "data-comment-reply-for": comment.id,
                placeholder: "Write a reply"
              }));
              card.appendChild(el("button", {
                type: "button",
                className: "btn btn-primary",
                "data-platform": "post-comment-reply",
                "data-id": comment.id,
                text: "Post reply"
              }));
            }
          }
          comments.appendChild(card);
        });
      }
    }

    var composer = document.getElementById("comment-composer");
    if (composer) composer.hidden = !signedIn;
    var signinHint = document.getElementById("toolbar-signin-hint");
    if (signinHint) signinHint.hidden = signedIn;
    var checkinBtn = document.querySelector("[data-platform='check-in']");
    if (checkinBtn) checkinBtn.disabled = !signedIn;

    renderProfileDialog();
    var avatarPicker = document.getElementById("avatar-picker");
    if (avatarPicker) {
      while (avatarPicker.firstChild) avatarPicker.removeChild(avatarPicker.firstChild);
      AVATARS.forEach(function (avatar) {
        var btn = el("button", {
          type: "button",
          className: "avatar-choice accent-" + state.profile.accentColor,
          "aria-pressed": state.profile.avatarId === avatar.id ? "true" : "false",
          "data-platform": "pick-avatar",
          "data-avatar": avatar.id,
          "aria-label": avatar.label
        });
        btn.appendChild(svgIcon(avatar.id));
        avatarPicker.appendChild(btn);
      });
    }
    renderCyborgStudio();
    var accentPicker = document.getElementById("accent-picker");
    if (accentPicker) {
      while (accentPicker.firstChild) accentPicker.removeChild(accentPicker.firstChild);
      ACCENTS.forEach(function (accent) {
        accentPicker.appendChild(el("button", {
          type: "button",
          className: "accent-choice accent-" + accent,
          "aria-pressed": state.profile.accentColor === accent ? "true" : "false",
          "data-platform": "pick-accent",
          "data-accent": accent,
          "aria-label": accent
        }));
      });
    }
    var profileBox = document.getElementById("profile-editor");
    if (profileBox) profileBox.hidden = !signedIn;
  }

  function renderCourseChips(container, selected, action, includeAll) {
    if (!container) return;
    while (container.firstChild) container.removeChild(container.firstChild);
    var options = includeAll ? [{ id: "all", label: "All" }].concat(COURSE_TAGS) : COURSE_TAGS;
    options.forEach(function (option) {
      container.appendChild(el("button", {
        type: "button",
        className: "chip",
        "data-platform": action,
        "data-course": option.id,
        "aria-pressed": selected === option.id ? "true" : "false",
        text: option.label
      }));
    });
  }

  function progressPinned() {
    return window.matchMedia("(min-width: 760px)").matches;
  }

  function setProgressOpen(open) {
    state.progressOpen = open;
    renderProgressSidebar();
  }

  function renderProgressSidebar() {
    var panel = document.getElementById("progress-sidebar");
    var backdrop = document.getElementById("progress-backdrop");
    if (!panel) return;
    var pinned = progressPinned();
    var open = pinned || state.progressOpen;
    if (root.DrawerSwipe && typeof root.DrawerSwipe.clearDragStyles === "function") {
      root.DrawerSwipe.clearDragStyles(panel);
    }
    panel.classList.toggle("is-open", open);
    panel.setAttribute("aria-hidden", open && state.view === "hub" ? "false" : "true");
    if (backdrop) backdrop.hidden = pinned || !state.progressOpen || state.view !== "hub";
    document.body.classList.toggle("progress-open", state.progressOpen && !pinned);

    var identity = document.getElementById("progress-identity");
    if (identity) {
      while (identity.firstChild) identity.removeChild(identity.firstChild);
      if (state.session) {
        identity.appendChild(avatarNode(state.profile, ""));
        identity.appendChild(el("div", {}, [
          el("strong", { text: state.profile.nickname || "Study" }),
          el("p", { className: "board-meta", text: "Progress is saved" })
        ]));
        if (root.StudyMilestoneUi && typeof root.StudyMilestoneUi.renderBadges === "function") {
          root.StudyMilestoneUi.renderBadges(document.getElementById("profile-cert-badges"));
        }
      } else {
        identity.appendChild(el("div", { className: "guest-progress" }, [
          el("strong", { text: "Guest" }),
          el("p", { className: "board-meta", text: "Progress stays on this device until you sign in." })
        ]));
      }
    }

    var progressAuth = document.getElementById("auth-actions-progress");
    if (progressAuth) progressAuth.hidden = Boolean(state.session);
    var toolbarAuth = document.getElementById("auth-actions-toolbar");
    if (toolbarAuth) toolbarAuth.hidden = Boolean(state.session);

    var view = root.CourseApp && typeof root.CourseApp.getProgressView === "function"
      ? root.CourseApp.getProgressView()
      : { percent: 0, pretestLabel: "Not started", courses: [] };
    var pct = Number(view.percent) || 0;
    var fill = document.getElementById("sidebar-progress-fill");
    var bar = document.getElementById("sidebar-progress-bar");
    var pctNode = document.getElementById("sidebar-progress-pct");
    if (fill) fill.style.width = pct + "%";
    if (bar) bar.setAttribute("aria-valuenow", String(pct));
    if (pctNode) pctNode.textContent = pct + "%";

    var paceNode = document.getElementById("sidebar-pace");
    var pace = root.StudyPace && root.StudyPace.current ? root.StudyPace.current() : null;
    if (paceNode) {
      paceNode.textContent = pace
        ? pace.label + " (" + pace.hoursLabel + ")"
        : (currentPaceId() === "4-week" ? "4-Week Pace (~2 hrs/week)" : "2-Week Pace (~4 hrs/week)");
    }
    var pretestNode = document.getElementById("sidebar-pretest");
    if (pretestNode) pretestNode.textContent = view.pretestLabel || "Not started";

    var list = document.getElementById("sidebar-course-list");
    if (list) {
      while (list.firstChild) list.removeChild(list.firstChild);
      (view.courses || []).forEach(function (course) {
        list.appendChild(el("div", { className: "sidebar-course-row" + (course.done ? " is-done" : "") }, [
          el("button", {
            type: "button",
            className: "check-btn",
            "aria-pressed": course.done ? "true" : "false",
            "aria-label": (course.done ? "Mark incomplete: " : "Mark complete: ") + course.title,
            "data-action": "toggle-course",
            "data-id": course.id,
            text: course.done ? "✓" : ""
          }),
          el("div", {}, [
            el("strong", { text: "Course " + course.number }),
            el("p", { className: "board-meta", text: course.title }),
            el("span", { className: "course-status", text: course.done ? "Complete" : "In progress" })
          ])
        ]));
      });
    }
  }

  function focusCourseDiscussion(courseTag) {
    var tag = sanitizeCourseTag(courseTag);
    state.commentFilter = tag;
    state.commentCourseTag = tag;
    state.helpCourseFilter = tag;
    state.helpComposerCourse = tag;
    state.helpCourseManual = true;
    openHubView("help");
    var select = document.getElementById("help-course");
    if (select) {
      fillHelpCourseSelect(select, tag, false);
      select.value = tag;
    }
    var filter = document.getElementById("help-course-filter");
    if (filter) filter.value = tag;
    renderHelpBoard();
  }

  function setToolbarOpen(open) {
    state.toolbarOpen = open;
    if (open) setProgressOpen(false);
    renderToolbar();
  }

  function showBetaToast(message) {
    var toast = document.getElementById("beta-toast");
    if (!toast) return;
    toast.hidden = false;
    toast.textContent = message || "";
    if (state.betaToastTimer) clearTimeout(state.betaToastTimer);
    state.betaToastTimer = setTimeout(function () {
      toast.hidden = true;
    }, 3200);
  }

  function syncBetaTesterSwitch() {
    var toggle = document.getElementById("beta-tester-toggle");
    if (!toggle) return;
    var on = state.betaTester === true;
    toggle.setAttribute("aria-checked", on ? "true" : "false");
    toggle.disabled = state.betaSaving === true;
  }

  function setBetaTesterSwitch(on) {
    var toggle = document.getElementById("beta-tester-toggle");
    if (!toggle) return;
    toggle.setAttribute("aria-checked", on ? "true" : "false");
  }

  async function saveBetaTester(nextValue) {
    var fb = firebase();
    var ref = userDocRef();
    if (!state.session) {
      showBetaToast("Sign in with Google to register as a beta tester.");
      syncBetaTesterSwitch();
      return false;
    }
    if (!state.profileComplete) {
      showBetaToast("Save your display name before joining the beta list.");
      closeUserMenu(false);
      openProfileDialog(true);
      syncBetaTesterSwitch();
      return false;
    }
    if (!fb || !ref) {
      showBetaToast("Beta tester signup is unavailable right now.");
      syncBetaTesterSwitch();
      return false;
    }
    var payload = nextValue
      ? { betaTester: true, betaTesterSince: fb.firestoreMod.serverTimestamp() }
      : { betaTester: false, betaTesterOptOutAt: fb.firestoreMod.serverTimestamp() };
    try {
      await fb.firestoreMod.updateDoc(ref, payload);
      state.betaTester = nextValue === true;
      syncBetaTesterSwitch();
      showBetaToast(nextValue
        ? "You're on the beta tester list. You can turn this off anytime."
        : "Beta tester contact is off.");
      return true;
    } catch (err) {
      syncBetaTesterSwitch();
      showBetaToast("Could not save your beta tester choice.");
      return false;
    }
  }

  async function toggleBetaTester() {
    if (state.betaSaving) return;
    var next = !(state.betaTester === true);
    state.betaSaving = true;
    setBetaTesterSwitch(next);
    var toggle = document.getElementById("beta-tester-toggle");
    if (toggle) toggle.disabled = true;
    await saveBetaTester(next);
    state.betaSaving = false;
    syncBetaTesterSwitch();
  }

  function weeklyPlanEmailToggles() {
    return Array.prototype.slice.call(document.querySelectorAll("[data-weekly-plan-email-toggle]"));
  }

  function setWeeklyPlanEmailFeedback(message) {
    var nodes = [
      document.getElementById("weekly-plan-email-feedback")
    ];
    document.querySelectorAll("[data-weekly-plan-email-feedback]").forEach(function (node) {
      nodes.push(node);
    });
    nodes.forEach(function (node) {
      if (node) node.textContent = message || "";
    });
  }

  function syncWeeklyPlanEmailSwitch() {
    var on = state.weeklyPlanEmail === true;
    weeklyPlanEmailToggles().forEach(function (toggle) {
      toggle.setAttribute("aria-checked", on ? "true" : "false");
      toggle.disabled = state.weeklyPlanEmailSaving === true;
    });
  }

  function weeklyPlanEmailCard(suffix) {
    var id = "weekly-plan-email-" + (suffix || "card");
    var labelId = id + "-label";
    var helpId = id + "-help";
    var wrap = el("div", { className: "weekly-plan-email card", "data-weekly-plan-email": true });
    wrap.appendChild(el("div", { className: "weekly-plan-email-copy" }, [
      el("p", { className: "weekly-plan-email-label", id: labelId, text: "Weekly plan emails" }),
      el("p", {
        className: "privacy-note",
        id: helpId,
        text: "Get your plan for the week in your inbox every Sunday. Emails start soon."
      })
    ]));
    wrap.appendChild(el("button", {
      type: "button",
      className: "beta-switch",
      id: id + "-toggle",
      "data-platform": "toggle-weekly-plan-email",
      "data-weekly-plan-email-toggle": true,
      role: "switch",
      "aria-checked": state.weeklyPlanEmail === true ? "true" : "false",
      "aria-labelledby": labelId,
      "aria-describedby": helpId
    }, [
      el("span", { className: "beta-switch-track", "aria-hidden": "true" }, [
        el("span", { className: "beta-switch-knob" })
      ])
    ]));
    wrap.appendChild(el("p", {
      className: "invite-feedback",
      "data-weekly-plan-email-feedback": true,
      role: "status",
      "aria-live": "polite"
    }));
    return wrap;
  }

  async function saveWeeklyPlanEmail(nextValue) {
    var fb = firebase();
    var ref = userDocRef();
    if (!state.session) {
      setWeeklyPlanEmailFeedback("Sign in with Google to save weekly plan emails.");
      syncWeeklyPlanEmailSwitch();
      return false;
    }
    if (!state.profileComplete) {
      setWeeklyPlanEmailFeedback("Save your display name before turning on weekly plan emails.");
      openProfileDialog(true);
      syncWeeklyPlanEmailSwitch();
      return false;
    }
    if (!fb || !ref) {
      setWeeklyPlanEmailFeedback("Weekly plan emails are unavailable right now.");
      syncWeeklyPlanEmailSwitch();
      return false;
    }
    try {
      await fb.firestoreMod.updateDoc(ref, {
        weeklyPlanEmail: nextValue === true,
        weeklyPlanEmailUpdatedAt: fb.firestoreMod.serverTimestamp()
      });
      state.weeklyPlanEmail = nextValue === true;
      syncWeeklyPlanEmailSwitch();
      setWeeklyPlanEmailFeedback(nextValue
        ? "Weekly plan emails are on. Emails start soon."
        : "Weekly plan emails are off.");
      return true;
    } catch (err) {
      syncWeeklyPlanEmailSwitch();
      setWeeklyPlanEmailFeedback("Could not save your weekly plan email choice.");
      return false;
    }
  }

  async function toggleWeeklyPlanEmail() {
    if (state.weeklyPlanEmailSaving) return;
    var next = !(state.weeklyPlanEmail === true);
    state.weeklyPlanEmailSaving = true;
    weeklyPlanEmailToggles().forEach(function (toggle) {
      toggle.setAttribute("aria-checked", next ? "true" : "false");
      toggle.disabled = true;
    });
    await saveWeeklyPlanEmail(next);
    state.weeklyPlanEmailSaving = false;
    syncWeeklyPlanEmailSwitch();
  }

  async function onPlatformClick(event) {
    var menuRoot = document.getElementById("user-menu");
    if (state.userMenuOpen && menuRoot && !menuRoot.contains(event.target)) closeUserMenu(false);
    var target = event.target.closest("[data-platform]");
    if (!target) return;
    var action = target.getAttribute("data-platform");
    if (action === "toggle-user-menu") {
      toggleUserMenu();
      return;
    }
    if (action === "toggle-toolbar") setToolbarOpen(!state.toolbarOpen);
    if (action === "close-toolbar") setToolbarOpen(false);
    if (action === "toggle-progress") setProgressOpen(!state.progressOpen);
    if (action === "close-progress") setProgressOpen(false);
    if (action === "filter-comment-course") {
      state.commentFilter = target.getAttribute("data-course") || "all";
      renderToolbar();
    }
    if (action === "select-comment-course") {
      state.commentCourseTag = sanitizeCourseTag(target.getAttribute("data-course"));
      renderToolbar();
    }
    if (action === "toggle-like") toggleLike(target.getAttribute("data-id"));
    if (action === "open-reply") {
      if (!requireReadyProfile()) return;
      state.replyOpenId = target.getAttribute("data-id");
      renderToolbar();
    }
    if (action === "post-comment-reply") submitCommentReply(target.getAttribute("data-id"));
    if (action === "delete-comment-reply") {
      deleteCommentReply(target.getAttribute("data-id"), target.getAttribute("data-reply"));
    }
    if (action === "delete-checkin") deleteCheckin(target.getAttribute("data-id"));
    if (action === "delete-help") deleteHelpQuestion(target.getAttribute("data-id"));
    if (action === "delete-help-reply") {
      deleteHelpReply(target.getAttribute("data-id"), target.getAttribute("data-reply"));
    }
    if (action === "delete-board") deleteBoardMember(target.getAttribute("data-id"));
    if (action === "toggle-beta-tester") {
      toggleBetaTester();
      return;
    }
    if (action === "toggle-weekly-plan-email") {
      toggleWeeklyPlanEmail();
      return;
    }
    if (action === "sign-google") startGoogleSignIn();
    if (action === "sign-out") {
      closeUserMenu(false);
      signOut();
    }
    if (action === "show-landing") showLanding();
    if (action === "show-groups") showGroupsHome();
    if (action === "show-manage") {
      if (root.StudyGroupsUi && typeof root.StudyGroupsUi.showManagement === "function") {
        root.StudyGroupsUi.showManagement();
      } else {
        showGroupManagement();
      }
    }
    if (action === "open-active-hub") {
      if (root.StudyGroupsUi && typeof root.StudyGroupsUi.openActiveHub === "function") {
        root.StudyGroupsUi.openActiveHub();
      } else {
        showHub("overview");
      }
    }
    if (action === "explore-course") {
      if (root.StudyGroupsUi && typeof root.StudyGroupsUi.openActiveHub === "function") {
        root.StudyGroupsUi.openActiveHub();
      } else {
        showHub("overview");
      }
    }
    if (action === "start-pretest") {
      showHub("study");
      if (root.CourseApp && root.CourseApp.startPretest) root.CourseApp.startPretest();
    }
    if (action === "open-help") openHubView("help");
    if (action === "open-board") openHubView("board");
    if (action === "open-profile") {
      closeUserMenu(false);
      openProfileDialog(false);
    }
    if (action === "close-profile") closeProfileDialog();
    if (action === "post-question") postQuestion();
    if (action === "post-reply") postReply(target.getAttribute("data-id"));
    if (action === "toggle-help-unanswered") {
      state.helpUnanswered = !state.helpUnanswered;
      renderHelpBoard();
    }
    if (action === "reset-help-filters") resetHelpFilters();
    if (action === "board-filter") {
      state.boardFilter = target.getAttribute("data-filter") || "all";
      renderGroupBoard();
    }
    if (action === "open-invite") openInvite();
    if (action === "close-invite") closeInvite();
    if (action === "email-invite") sendEmailInvite(target);
    if (action === "copy-invite-link") copyInviteLink(target);
    if (action === "copy-invite-message") copyInviteMessage(target);
    if (action === "check-in") checkIn();
    if (action === "select-week") {
      state.weekId = target.getAttribute("data-week");
      if (root.CourseApp && root.CourseApp.setWeek) root.CourseApp.setWeek(state.weekId);
      loadFeed();
    }
    if (action === "select-course") {
      state.courseId = target.getAttribute("data-course");
      var course = root.StudyCatalog.get(state.courseId);
      if (course && course.data && course.data.weeks) state.weekId = course.data.weeks[0].id;
      if (root.CourseApp && root.CourseApp.loadCourse) root.CourseApp.loadCourse(course);
      renderChrome();
      loadFeed();
    }
    if (action === "pick-avatar") {
      state.profile.avatarId = sanitizeAvatar(target.getAttribute("data-avatar"));
      persistLocalProfile();
      renderToolbar();
      renderChrome();
    }
    if (action === "pick-cyborg-style") {
      state.cyborgStudio.style = cyborg() ? cyborg().sanitizeStyle(target.getAttribute("data-style")) : "honey";
      renderCyborgStudio();
    }
    if (action === "use-cyborg-avatar") {
      useCyborgAvatar();
    }
    if (action === "pick-accent") {
      state.profile.accentColor = sanitizeAccent(target.getAttribute("data-accent"));
      persistLocalProfile();
      renderToolbar();
      renderChrome();
    }
    if (action === "save-profile") {
      var nick = document.getElementById("profile-nickname");
      saveProfile({ nickname: nick && nick.value, avatarId: state.profile.avatarId, accentColor: state.profile.accentColor }, { requireValid: true }).then(function (ok) {
        if (ok) {
          setProfileFeedback("");
          closeProfileDialog();
        }
      });
    }
    if (action === "post-comment") {
      var input = document.getElementById("comment-input");
      var body = input && input.value.trim();
      if (!body) return;
      input.value = "";
      submitComment(body).catch(function () { setStatus("Comment could not be saved."); });
    }
    if (action === "edit-comment" || action === "start-edit") {
      startEdit(target.getAttribute("data-kind") || "comment", target.getAttribute("data-id"), target.getAttribute("data-parent") || "");
      renderToolbar();
      renderHelpBoard();
    }
    if (action === "toggle-message-menu") {
      var menuId = target.getAttribute("data-menu");
      state.messageMenuId = state.messageMenuId === menuId ? null : menuId;
      renderToolbar();
      renderHelpBoard();
    }
    if (action === "cancel-edit") {
      cancelEdit();
      renderToolbar();
      renderHelpBoard();
    }
    if (action === "save-edit") {
      var id = target.getAttribute("data-id");
      var kind = target.getAttribute("data-kind") || "comment";
      var parentId = target.getAttribute("data-parent") || "";
      var area = document.querySelector('textarea[data-edit-id="' + id + '"]');
      if (area && area.value.trim()) {
        saveEditedMessage(kind, id, parentId, area.value.trim()).catch(function () { setStatus("Could not edit that message."); });
      }
    }
    if (action === "delete-comment") {
      deleteComment(target.getAttribute("data-id")).catch(function () { setStatus("Could not delete that comment."); });
    }
  }

  function siteUrl() {
    var configured = state.config && typeof state.config.siteUrl === "string" ? state.config.siteUrl.trim() : "";
    if (configured) return configured.replace(/\/$/, "") + "/";
    var path = window.location.pathname.replace(/index\.html$/i, "");
    return window.location.origin + path.replace(/\/?$/, "/");
  }

  function inviteMessage() {
    return "Join me on 7 Degrees: AI Study Groups. Study AI, cloud & tech certs together. We're currently studying for Google Cloud Generative AI Leader with the Google Skills track: " + siteUrl() + " Six degrees separate us. The seventh is the one where we learn together.";
  }

  function inviteEmailBody() {
    return [
      "Hi,",
      "",
      "I'm studying with a small group on 7 Degrees: AI Study Groups.",
      "Study AI, cloud & tech certs together.",
      "We are currently studying for Google Cloud Generative AI Leader, following the Google Skills track.",
      "",
      "Join us here: " + siteUrl(),
      "",
      "Six degrees separate us. The seventh is the one where we learn together."
    ].join("\n");
  }

  function inviteRoot(target) {
    return target && target.closest ? target.closest("[data-invite-root]") : null;
  }

  function inviteEmailValue(target) {
    var rootNode = inviteRoot(target);
    var input = rootNode ? rootNode.querySelector(".invite-email") : null;
    return input ? input.value.trim() : "";
  }

  function setInviteFeedback(target, message) {
    var rootNode = inviteRoot(target);
    var note = rootNode ? rootNode.querySelector(".invite-feedback") : null;
    if (note) note.textContent = message || "";
  }

  function looksLikeEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function sendEmailInvite(target) {
    var email = inviteEmailValue(target);
    if (email && !looksLikeEmail(email)) {
      setInviteFeedback(target, "Enter a valid friend email, or leave it blank.");
      return;
    }
    var href = "mailto:" + (email ? encodeURIComponent(email) : "") +
      "?subject=" + encodeURIComponent("Join me on 7 Degrees: Generative AI Leader study group") +
      "&body=" + encodeURIComponent(inviteEmailBody());
    window.location.href = href;
    setInviteFeedback(target, "Opening your mail app with a ready-to-send invite.");
  }

  async function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return;
      } catch (err) {
        /* Fall through to a selection-based copy when clipboard permission is blocked. */
      }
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

  async function copyInviteLink(target) {
    try {
      await copyText(siteUrl());
      setInviteFeedback(target, "Invite link copied.");
    } catch (err) {
      setInviteFeedback(target, "Could not copy the invite link.");
    }
  }

  async function copyInviteMessage(target) {
    try {
      await copyText(inviteMessage());
      setInviteFeedback(target, "Invite message copied.");
    } catch (err) {
      setInviteFeedback(target, "Could not copy the invite message.");
    }
  }

  function hashView() {
    var hash = window.location.hash || "";
    var pages = hubPages();
    if (pages && pages.isIgnorableHash(hash)) {
      return state.view === "hub" ? "hub" : (state.view === "landing" ? "landing" : null);
    }
    if ((pages && pages.isLandingHash(hash)) || hash === "#home" || hash === "#landing") return "landing";
    if (hash === "#groups" || hash === "#groups-home") return "groups";
    if (hash === "#manage" || hash === "#group-management") return "manage";
    if (hash.indexOf("#group-") === 0) return "group";
    if ((pages && pages.isHubHash(hash)) || hash === "#course" || hash === "#hub") return "hub";
    return null;
  }

  function currentHubPage() {
    var pages = hubPages();
    var fromHash = pages && pages.pageFromHash(window.location.hash);
    if (fromHash) return fromHash;
    if (root.CourseApp && typeof root.CourseApp.currentView === "function") {
      return root.CourseApp.currentView() || "overview";
    }
    return "overview";
  }

  function writeLocationHash(hash, replace) {
    if (window.location.hash === hash) return;
    var url = window.location.pathname + window.location.search + hash;
    if (replace) window.history.replaceState({ hub: hash }, document.title, url);
    else window.history.pushState({ hub: hash }, document.title, url);
  }

  function resolveView() {
    var hashed = hashView();
    if (hashed) return hashed;
    return "landing";
  }

  function applyView() {
    var landing = state.view === "landing";
    var groups = state.view === "groups";
    var groupDetail = state.view === "group";
    var manage = state.view === "manage";
    var hub = state.view === "hub";
    document.body.classList.toggle("is-landing", landing);
    document.body.classList.toggle("is-hub", hub);
    document.body.classList.toggle("is-groups", groups);
    document.body.classList.toggle("is-group-detail", groupDetail);
    document.body.classList.toggle("is-manage", manage);
    var landingView = document.getElementById("landing-view");
    if (landingView) landingView.hidden = !landing;
    var groupsView = document.getElementById("groups-view");
    if (groupsView) groupsView.hidden = !groups;
    var groupDetailView = document.getElementById("group-detail-view");
    if (groupDetailView) groupDetailView.hidden = !groupDetail;
    var manageView = document.getElementById("group-manage-view");
    if (manageView) manageView.hidden = !manage;
    var skip = document.getElementById("skip-link");
    if (skip) {
      skip.setAttribute("href", landing ? "#landing-main" : (manage ? "#group-manage-title" : (groups || groupDetail ? "#groups-home-title" : "#main")));
      skip.textContent = landing ? "Skip to welcome" : (manage ? "Skip to group management" : (groups || groupDetail ? "Skip to study groups" : "Skip to course content"));
    }
    document.title = landing
      ? "7 Degrees: AI Study Groups (Beta)"
      : (manage ? "7 Degrees: AI Study Groups (Beta) · Group Management" : (groups || groupDetail ? "7 Degrees: AI Study Groups (Beta) · Study groups" : "7 Degrees: AI Study Groups (Beta) · Hub"));
    var dialog = document.getElementById("invite-dialog");
    if (dialog) dialog.hidden = !state.inviteOpen;
    syncBetaTesterSwitch();
    renderProfileDialog();
    renderProgressSidebar();
    if (root.StudyGroupsUi && typeof root.StudyGroupsUi.renderChrome === "function") {
      root.StudyGroupsUi.renderChrome();
    }
    if (root.StudyGroupsUi && typeof root.StudyGroupsUi.renderHubSpace === "function") {
      root.StudyGroupsUi.renderHubSpace();
    }
  }

  function setHash(next, page, replace) {
    var hash = next === "landing"
      ? "#home"
      : next === "groups"
        ? "#groups"
        : next === "manage"
          ? "#manage"
          : next === "group"
            ? ("#group-" + (page || "detail"))
            : ("#" + ((hubPages() && hubPages().hashForPage(
            page || currentHubPage(),
            root.CourseApp && root.CourseApp.currentStudyTab
              ? root.CourseApp.currentStudyTab()
              : (hubPages().studyTabFromHash && hubPages().studyTabFromHash(window.location.hash))
          )) || "overview"));
    writeLocationHash(hash, replace === true);
  }

  function showLanding() {
    state.view = "landing";
    state.inviteOpen = false;
    setHash("landing");
    applyView();
    window.scrollTo(0, 0);
  }

  function showGroupsHome() {
    state.view = "groups";
    state.inviteOpen = false;
    setHash("groups");
    applyView();
    if (root.StudyGroupsUi && typeof root.StudyGroupsUi.render === "function") {
      root.StudyGroupsUi.render();
    }
    window.scrollTo(0, 0);
  }

  function showGroupDetail(groupId) {
    state.view = "group";
    state.inviteOpen = false;
    setHash("group", groupId || "detail");
    applyView();
    if (root.StudyGroupsUi && typeof root.StudyGroupsUi.render === "function") {
      root.StudyGroupsUi.render();
    }
    window.scrollTo(0, 0);
  }

  function showGroupManagement() {
    state.view = "manage";
    state.inviteOpen = false;
    setHash("manage");
    applyView();
    if (root.StudyGroupsUi && typeof root.StudyGroupsUi.render === "function") {
      root.StudyGroupsUi.render();
    }
    window.scrollTo(0, 0);
  }

  function showHub(page) {
    state.view = "hub";
    state.inviteOpen = false;
    var nextPage = page || currentHubPage() || "overview";
    setHash("hub", nextPage);
    applyView();
    if (root.CourseApp && root.CourseApp.showView) {
      root.CourseApp.showView(nextPage, { updateHash: false });
    }
    window.scrollTo(0, 0);
  }

  function openInvite() {
    if (state.view === "landing") {
      var panel = document.getElementById("invite-title");
      if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
      var email = document.getElementById("invite-email");
      if (email) email.focus();
      return;
    }
    state.inviteOpen = true;
    applyView();
    var dialogEmail = document.getElementById("invite-email-dialog");
    if (dialogEmail) dialogEmail.focus();
  }

  function closeInvite() {
    state.inviteOpen = false;
    applyView();
  }

  function bindAuthListener() {
    var fb = firebase();
    if (!fb) return Promise.resolve();
    return new Promise(function (resolve) {
      var settled = false;
      fb.authMod.getRedirectResult(fb.auth).catch(function () {
        setStatus("Google Sign-In could not be completed.");
      }).finally(function () {
        fb.authMod.onAuthStateChanged(fb.auth, function (user) {
          var work = Promise.resolve();
          if (user) {
            explicitSignOut = false;
            work = syncSignedInUser(user);
          } else {
            if (explicitSignOut) clearSignedInLocalState();
            clearSession();
          }
          work.finally(function () {
            if (state.session && !hashView()) state.view = "landing";
            if (root.StudyGroupsUi && typeof root.StudyGroupsUi.refresh === "function") {
              root.StudyGroupsUi.refresh();
            }
            renderChrome();
            renderToolbar();
            renderProgressSidebar();
            if (root.StudyPace && typeof root.StudyPace.syncCommit === "function") {
              root.StudyPace.syncCommit();
            }
            loadFeed();
            loadHelpBoard();
            loadGroupBoard();
            if (!settled) {
              settled = true;
              resolve();
            }
          });
        });
      });
    });
  }

  function applyHashRoute() {
    var hash = window.location.hash || "";
    var pages = hubPages();
    if (pages && pages.isIgnorableHash(hash)) return;
    var hashed = hashView();
    if (!hashed) return;
    state.view = hashed;
    applyView();
    if (hashed === "hub" && root.CourseApp && root.CourseApp.showView) {
      var page = (pages && pages.pageFromHash(hash)) || "overview";
      root.CourseApp.showView(page, { updateHash: false });
    }
    if (hashed === "manage" && root.StudyGroupsUi && typeof root.StudyGroupsUi.showManagement === "function") {
      root.StudyGroupsUi.showManagement();
      return;
    }
    if (hashed === "group") {
      var groupId = String(hash || "").replace(/^#group-/, "");
      if (groupId && groupId !== "detail" && root.StudyGroupsUi && typeof root.StudyGroupsUi.openGroup === "function") {
        root.StudyGroupsUi.openGroup(groupId);
        return;
      }
    }
    if ((hashed === "groups" || hashed === "group") && root.StudyGroupsUi && root.StudyGroupsUi.render) {
      root.StudyGroupsUi.render();
    }
    window.scrollTo(0, 0);
  }

  function onHelpFieldEvent(event) {
    var target = event.target;
    if (!target || !target.id) return;
    if (target.id === "help-course-filter") {
      state.helpCourseFilter = target.value || "all";
      renderHelpBoard();
      return;
    }
    if (target.id === "help-sort") {
      state.helpSort = target.value || "newest";
      renderHelpBoard();
      return;
    }
    if (target.id === "help-search") {
      state.helpSearch = String(target.value || "").slice(0, 80);
      renderHelpBoard();
      return;
    }
    if (target.id === "help-course") {
      state.helpComposerCourse = sanitizeCourseTag(target.value);
      state.helpCourseManual = true;
      return;
    }
    if (target.id === "help-title" || target.id === "help-text") {
      state.helpComposerTyping = helpComposerIsTyping();
    }
  }

  async function boot() {
    state.profile = profileFromStore(readJson(LOCAL_PROFILE_KEY, defaultProfile()));
    await loadConfig();
    await bindAuthListener();
    if (!state.session) {
      state.view = resolveView();
      renderChrome();
      renderToolbar();
      renderProgressSidebar();
      await loadFeed();
      renderHelpBoard();
      renderGroupBoard();
    }
    document.addEventListener("click", onPlatformClick);
    document.addEventListener("change", onHelpFieldEvent);
    document.addEventListener("input", onHelpFieldEvent);
    var nickInput = document.getElementById("profile-nickname");
    if (nickInput) nickInput.addEventListener("input", updateNicknameCounter);
    bindCyborgStudio();
    window.addEventListener("resize", function () {
      renderToolbar();
      renderProgressSidebar();
    });
    window.addEventListener("hashchange", applyHashRoute);
    window.addEventListener("popstate", applyHashRoute);
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && state.userMenuOpen) {
        closeUserMenu(true);
        return;
      }
      if (event.key === "Escape" && state.inviteOpen) closeInvite();
      if (event.key === "Escape" && state.profileOpen && state.profileComplete) closeProfileDialog();
      if (event.key === "Escape" && state.progressOpen) setProgressOpen(false);
      if (event.key === "Escape" && state.toolbarOpen) setToolbarOpen(false);
      if (event.key === "ArrowDown" && event.target && event.target.id === "user-menu-toggle" && !state.userMenuOpen) {
        event.preventDefault();
        openUserMenu();
        return;
      }
      if (state.userMenuOpen && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
        var items = Array.prototype.slice.call(document.querySelectorAll("#user-menu-dropdown [role='menuitem'], #user-menu-dropdown [role='switch']"));
        if (!items.length) return;
        event.preventDefault();
        var index = items.indexOf(document.activeElement);
        var next = event.key === "ArrowDown"
          ? items[(index + 1 + items.length) % items.length]
          : items[(index - 1 + items.length) % items.length];
        next.focus();
      }
    });
    var inviteDialog = document.getElementById("invite-dialog");
    if (inviteDialog) {
      inviteDialog.addEventListener("click", function (event) {
        if (event.target === inviteDialog) closeInvite();
      });
    }
    if (root.CourseApp && typeof root.CourseApp.start === "function") {
      var course = root.StudyCatalog.get(state.courseId);
      root.CourseApp.start(course, loadLocalProgress(state.courseId));
    }
    if (state.view === "hub") {
      var bootPage = (hubPages() && hubPages().pageFromHash(window.location.hash)) || "overview";
      if (root.CourseApp && root.CourseApp.showView) {
        root.CourseApp.showView(bootPage, { updateHash: false });
      }
      setHash("hub", bootPage, true);
    }
    if (state.view === "groups") setHash("groups", null, true);
    if (state.view === "manage") setHash("manage", null, true);
    if (root.StudyGroupsUi && typeof root.StudyGroupsUi.boot === "function") {
      await root.StudyGroupsUi.boot();
    }
    if (root.StudyPace && typeof root.StudyPace.syncCommit === "function") {
      root.StudyPace.syncCommit();
    }
  }

  root.StudyPlatform = {
    boot: boot,
    saveProgress: saveProgress,
    loadLocalProgress: loadLocalProgress,
    setWeek: function (weekId) {
      if (state.weekId === weekId) return;
      state.weekId = weekId;
      loadFeed();
    },
    getCourseId: function () { return state.courseId; },
    isPreview: function () { return !state.firebaseReady; },
    isSignedIn: function () { return Boolean(state.session); },
    isModerator: function () { return state.isModerator === true; },
    getSession: function () { return state.session; },
    getProfile: function () { return state.profile; },
    sessionEmail: sessionEmail,
    requestSignIn: startGoogleSignIn,
    saveCommitment: saveCommitment,
    isHubVisible: function () { return state.view === "hub"; },
    showGroupsHome: showGroupsHome,
    showGroupDetail: showGroupDetail,
    showGroupManagement: showGroupManagement,
    showHub: showHub,
    onViewChange: function (view) {
      if (view === "help") {
        syncHelpComposerCourse(false);
        loadHelpBoard();
      }
      if (view === "board") loadGroupBoard();
    },
    onPaceChange: function () {
      var course = root.StudyCatalog.get(state.courseId);
      var weeks = course && course.data && course.data.weeks ? course.data.weeks : [];
      if (!weeks.filter(function (week) { return week.id === state.weekId; }).length) {
        state.weekId = weeks[0] ? weeks[0].id : "week-1";
      }
      renderToolbar();
      renderProgressSidebar();
      loadFeed();
      if (state.session && state.profileComplete) {
        writeUserDoc(state.progressByCourse).catch(function () {});
      }
    },
    onProgressChange: function () {
      renderProgressSidebar();
      syncHelpComposerCourse(false);
      if (root.StudyMilestoneUi && typeof root.StudyMilestoneUi.render === "function") {
        root.StudyMilestoneUi.render();
      }
    },
    closeProgress: function () { setProgressOpen(false); },
    closeToolbar: function () { setToolbarOpen(false); },
    closeUserMenu: function () { closeUserMenu(false); },
    weeklyPlanEmailCard: weeklyPlanEmailCard,
    focusCourseDiscussion: focusCourseDiscussion
  };
})(window);
