(function (root) {
  "use strict";

  var demo = null;
  var certsCache = [];
  var sheetOpen = false;
  var lastAnnounced = "";

  function logic() {
    return root.NextMilestone || null;
  }

  function groupsUi() {
    return root.StudyGroupsUi || null;
  }

  function platform() {
    return root.StudyPlatform || null;
  }

  function catalog() {
    return root.CertCatalog || null;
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

  function reducedMotion() {
    try {
      return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (err) {
      return false;
    }
  }

  function courseIdFor(group) {
    if (!group) return "genai-leader";
    if (group.id === "genai-leader" || group.certId === "genai-leader") return "genai-leader";
    return group.certId || "genai-leader";
  }

  function readProgress(courseId) {
    var api = platform();
    if (api && typeof api.loadLocalProgress === "function") {
      return api.loadLocalProgress(courseId) || {};
    }
    return {};
  }

  function completedIdsFrom(progress) {
    var api = logic();
    if (!api) return [];
    var set = api.completedSet(progress, []);
    return Object.keys(set);
  }

  function currentStageFrom(courseData, progress) {
    var weeks = (courseData && courseData.weeks) || [];
    var bag = progress || {};
    var stage = (weeks[0] && weeks[0].id) || "week-1";
    weeks.some(function (week) {
      var ids = (week.days || []).map(function (day) { return day.id; })
        .concat((week.tasks || []).map(function (task) { return task.id; }))
        .concat((week.lessons || []).map(function (lesson) { return lesson.courseId || lesson.id; }));
      var done = ids.length && ids.every(function (id) {
        return (bag.days && bag.days[id] === true)
          || (bag.tasks && bag.tasks[id] === true)
          || (bag.courses && bag.courses[id] === true);
      });
      if (done) return false;
      stage = week.id;
      return true;
    });
    return stage;
  }

  function activeGroup() {
    var ui = groupsUi();
    if (!ui || !ui.state) return null;
    var id = ui.activeGroupId ? ui.activeGroupId() : ui.state.activeGroupId;
    return ui.state.activeGroup
      || (ui.state.myGroups || []).concat(ui.state.groups || []).filter(function (group) {
        return group && group.id === id;
      })[0]
      || null;
  }

  function membershipFor(groupId) {
    var ui = groupsUi();
    if (!ui || !ui.state || !ui.state.memberships) return null;
    return ui.state.memberships[groupId] || null;
  }

  function isEnrolled(group) {
    if (demo && typeof demo.enrolled === "boolean") return demo.enrolled;
    var ui = groupsUi();
    if (!group || !ui || typeof ui.isMemberOf !== "function") return false;
    return ui.isMemberOf(group.id);
  }

  function signedIn() {
    if (demo && typeof demo.signedIn === "boolean") return demo.signedIn;
    var ui = groupsUi();
    if (ui && typeof ui.isSignedIn === "function" && ui.isSignedIn()) return true;
    var api = platform();
    return Boolean(api && api.isSignedIn && api.isSignedIn());
  }

  function paceIdFor(group, membership) {
    if (demo && demo.pace) return demo.pace;
    if (membership && membership.pace) return membership.pace;
    if (root.StudyPace && typeof root.StudyPace.read === "function" && courseIdFor(group) === "genai-leader") {
      return root.StudyPace.read();
    }
    var ui = groupsUi();
    if (ui && ui.state && ui.state.selectedPace) return ui.state.selectedPace;
    var cat = catalog();
    return cat && group ? cat.defaultPace(group.certId) : "2-week";
  }

  function stepsFor(group, paceId) {
    var api = logic();
    var cat = catalog();
    if (!api) return [];
    var courseId = courseIdFor(group);
    if (courseId === "genai-leader" && root.COURSE_DATA) {
      var data = root.COURSE_DATA;
      if (data.paces && data.paces[paceId] && data.paces[paceId].weeks) {
        data = Object.assign({}, data, { weeks: data.paces[paceId].weeks });
      }
      return api.flattenFlagshipSteps(data, (group && group.startDate) || "2026-12-24");
    }
    if (cat && group) {
      var plan = cat.buildStudyPlan({
        certId: group.certId,
        paceId: paceId,
        startDate: group.startDate,
        hostVideoCall: group.hostVideoCall === true,
        callSchedule: group.callSchedule || null,
        groupName: group.name
      });
      return api.flattenPlanSteps(plan, cat.getCert(group.certId));
    }
    return [];
  }

  function snapshot() {
    if (demo) return demo;
    var group = activeGroup();
    var membership = group ? membershipFor(group.id) : null;
    var courseId = courseIdFor(group);
    var progress = readProgress(courseId);
    var paceId = paceIdFor(group, membership);
    var cat = catalog();
    var cert = cat && group ? cat.getCert(group.certId) : (cat ? cat.getCert("genai-leader") : null);
    var weeks = [];
    if (courseId === "genai-leader" && root.COURSE_DATA) {
      weeks = (root.COURSE_DATA.paces && root.COURSE_DATA.paces[paceId] && root.COURSE_DATA.paces[paceId].weeks)
        || root.COURSE_DATA.weeks
        || [];
    } else if (cat && group) {
      var plan = cat.buildStudyPlan({
        certId: group.certId,
        paceId: paceId,
        startDate: group.startDate,
        hostVideoCall: false,
        groupName: group.name
      });
      weeks = (plan && plan.weeks) || [];
    }
    return {
      signedIn: signedIn(),
      enrolled: isEnrolled(group),
      selectedGroupOpen: Boolean(group && group.status === "open"),
      group: group,
      membership: membership,
      courseId: courseId,
      certId: (group && group.certId) || "genai-leader",
      cert: cert,
      pace: paceId,
      startDate: (group && group.startDate) || "2026-12-24",
      progress: progress,
      completedIds: completedIdsFrom(progress),
      currentStage: currentStageFrom({ weeks: weeks }, progress),
      finishStage: membership && membership.finishStage,
      hasPretest: courseId === "genai-leader",
      weekCount: weeks.length || 2,
      steps: stepsFor(group, paceId),
      certs: certsCache,
      openGroups: ((groupsUi() && groupsUi().state && groupsUi().state.groups) || []).filter(function (item) {
        return item && item.status === "open";
      }),
      today: new Date()
    };
  }

  function cardModel() {
    var api = logic();
    var snap = snapshot();
    if (!api) return { state: "signed-out", eyebrow: "Next milestone", title: "Sign in to see your next milestone" };
    return api.computeHubCard({
      signedIn: snap.signedIn,
      enrolled: snap.enrolled,
      selectedGroupOpen: snap.selectedGroupOpen,
      steps: snap.steps,
      progress: snap.progress,
      completedIds: snap.completedIds,
      currentStage: snap.currentStage,
      startDate: snap.startDate,
      weekCount: snap.weekCount,
      finishStage: snap.finishStage,
      certId: snap.certId,
      cert: snap.cert,
      hasPretest: snap.hasPretest,
      today: snap.today
    });
  }

  function announce(message) {
    var live = document.getElementById("milestone-live");
    if (!live || !message || message === lastAnnounced) return;
    lastAnnounced = message;
    live.textContent = message;
  }

  function celebrate(host) {
    if (!host || reducedMotion()) return;
    var burst = el("div", { className: "milestone-burst", "aria-hidden": "true" });
    for (var i = 0; i < 10; i += 1) {
      var bit = el("span", { className: "milestone-honey" + (i % 2 ? " is-gold" : "") });
      bit.style.setProperty("--dx", ((i % 5) - 2) * 18 + "px");
      bit.style.setProperty("--dy", (-20 - (i % 4) * 10) + "px");
      burst.appendChild(bit);
    }
    host.appendChild(burst);
    window.setTimeout(function () {
      if (burst.parentNode) burst.parentNode.removeChild(burst);
    }, 900);
  }

  function compactDueLabel(label) {
    var text = String(label || "");
    if (!text) return "";
    if (text === "Today") return "Today";
    var match = text.match(/^Due ([A-Za-z]{3})/);
    return match ? "Due " + match[1] : text;
  }

  function compactEstimate(model) {
    var minutes = model && model.step && Number(model.step.minutes);
    if (minutes >= 60) {
      var hours = minutes / 60;
      var rounded = Math.round(hours * 10) / 10;
      return "~" + rounded + " hr";
    }
    if (minutes > 0) return "~" + minutes + " min";
    return model && model.estimate ? model.estimate : "";
  }

  function compactMeta(model) {
    var parts = [];
    if (model.weekLine) parts.push(model.weekLine);
    else if (model.weekLabel) parts.push(String(model.weekLabel).replace(/\s+of\s+\d+$/i, ""));
    if (model.dueLabel) parts.push(compactDueLabel(model.dueLabel));
    var estimate = compactEstimate(model);
    if (estimate) parts.push(estimate);
    if (model.state === "next" && model.itemsLeft != null) {
      parts.push(model.itemsLeft === 1 ? "1 left" : model.itemsLeft + " left");
    }
    if (model.state === "next" && model.behindText) {
      parts.push(model.onTrack ? "On track" : String(model.behindText).replace(/^Catch up:\s*/i, ""));
    } else if (model.progressText && model.state !== "next") {
      parts.push(model.progressText);
    }
    return parts.filter(Boolean).join(" · ");
  }

  function ringNode(model) {
    var pct = Math.max(0, Math.min(100, Number(model.percent) || 0));
    var wrap = el("div", { className: "milestone-progress" });
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "milestone-ring");
    svg.setAttribute("viewBox", "0 0 72 72");
    svg.setAttribute("aria-hidden", "true");
    var track = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    track.setAttribute("class", "progress-ring-track");
    track.setAttribute("cx", "36");
    track.setAttribute("cy", "36");
    track.setAttribute("r", "30");
    var value = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    value.setAttribute("class", "progress-ring-value");
    value.setAttribute("cx", "36");
    value.setAttribute("cy", "36");
    value.setAttribute("r", "30");
    var circ = 2 * Math.PI * 30;
    value.style.strokeDasharray = String(circ);
    value.style.strokeDashoffset = String(circ * (1 - pct / 100));
    svg.appendChild(track);
    svg.appendChild(value);
    wrap.appendChild(svg);
    wrap.appendChild(el("p", { className: "milestone-progress-text sr-only", text: model.progressText || (pct + "%") }));
    return wrap;
  }

  function badgeRow(certs) {
    var list = certs || [];
    if (!list.length) return null;
    var row = el("div", { className: "cert-badge-row", "aria-label": "Earned certifications" });
    list.forEach(function (cert) {
      var badge = el("a", {
        className: "cert-badge",
        href: cert.verifyUrl || "#",
        target: "_blank",
        rel: "noopener noreferrer",
        title: cert.title || cert.certId
      }, [
        el("span", { className: "cert-badge-mark", "aria-hidden": "true", text: "★" }),
        el("span", { text: cert.title || cert.certId })
      ]);
      row.appendChild(badge);
    });
    return row;
  }

  function renderSheet(model, snap) {
    var sheet = document.getElementById("cert-sheet");
    if (!sheet) return;
    sheet.hidden = !sheetOpen;
    if (!sheetOpen) return;
    var form = sheet.querySelector("[data-cert-form]");
    if (!form) return;
    var select = form.querySelector("#cert-sheet-cert");
    var cat = catalog();
    if (select && cat) {
      while (select.firstChild) select.removeChild(select.firstChild);
      cat.CERTS.forEach(function (item) {
        var option = el("option", { value: item.id, text: item.name });
        if (item.id === (model.certId || snap.certId)) option.selected = true;
        select.appendChild(option);
      });
    }
    var title = form.querySelector("#cert-sheet-title");
    if (title && !title.value) title.value = (snap.cert && snap.cert.name) || model.certTitle || "";
    var date = form.querySelector("#cert-sheet-date");
    if (date && !date.value) date.value = logic().formatDate(logic().parseDate(new Date().toISOString().slice(0, 10)) || new Date());
    var first = form.querySelector("#cert-sheet-url");
    if (first) first.focus();
  }

  function renderNextClasses(host, model, snap) {
    var cat = catalog();
    var ids = model.nextCertIds || [];
    var list = el("div", { className: "milestone-next-list" });
    ids.forEach(function (certId) {
      var cert = cat ? cat.getCert(certId) : null;
      var groups = (snap.openGroups || []).filter(function (group) { return group.certId === certId; }).slice(0, 2);
      var card = el("article", { className: "milestone-next-cert" }, [
        el("h3", { text: cert ? cert.name : certId }),
        el("p", { className: "section-copy", text: cert ? cert.summary : "" })
      ]);
      if (!groups.length) {
        card.appendChild(el("p", { className: "group-meta", text: "No open groups yet." }));
      }
      groups.forEach(function (group) {
        var row = el("div", { className: "milestone-next-group" }, [
          el("span", { text: group.name })
        ]);
        var ui = groupsUi();
        var joined = ui && ui.isMemberOf && ui.isMemberOf(group.id);
        row.appendChild(el("button", {
          type: "button",
          className: "btn btn-ghost",
          "data-milestone-action": joined ? "open-group" : "join-group",
          "data-group-id": group.id,
          "data-code": group.inviteCode || "",
          text: joined ? "Open" : (snap.signedIn ? "Yes, I'm in" : "Join")
        }));
        card.appendChild(row);
      });
      list.appendChild(card);
    });
    host.appendChild(list);
  }

  function render() {
    var host = document.getElementById("next-milestone");
    if (!host) return;
    var onHub = document.body.classList.contains("is-hub");
    host.hidden = !onHub;
    host.classList.toggle("hidden", !onHub);
    if (!onHub) return;

    var snap = snapshot();
    var model = cardModel();
    var keepFocus = document.activeElement && host.contains(document.activeElement)
      ? document.activeElement.getAttribute("data-milestone-action")
      : "";

    while (host.firstChild) host.removeChild(host.firstChild);

    var card = el("article", {
      className: "milestone-card is-compact is-" + model.state + (model.behind > 0 ? " is-behind" : ""),
      id: "milestone-card",
      tabindex: "0",
      "data-milestone-card": "true"
    });

    var main = el("div", { className: "milestone-compact-main" });
    if (model.progressText || model.percent != null) main.appendChild(ringNode(model));
    var copy = el("div", { className: "milestone-copy" });
    copy.appendChild(el("p", { className: "milestone-eyebrow", text: model.eyebrow || "Next milestone" }));
    copy.appendChild(el("h2", { id: "milestone-title", text: model.title || "" }));
    var metaText = compactMeta(model);
    if (metaText) copy.appendChild(el("p", { className: "milestone-meta", text: metaText }));
    if (model.detail) copy.appendChild(el("p", { className: "milestone-detail", text: model.detail }));
    main.appendChild(copy);
    card.appendChild(main);

    var badges = badgeRow(snap.certs || certsCache);
    if (badges) card.appendChild(badges);

    var actions = el("div", { className: "milestone-actions" });
    if (model.primaryAction === "start" && model.step && model.step.url) {
      actions.appendChild(el("a", {
        className: "btn btn-primary milestone-cta",
        href: model.step.url,
        target: "_blank",
        rel: "noopener noreferrer",
        "data-milestone-action": "start",
        text: model.primaryLabel
      }));
    } else if (model.primaryAction === "exam" && model.examUrl) {
      actions.appendChild(el("a", {
        className: "btn btn-primary milestone-cta",
        href: model.examUrl,
        target: "_blank",
        rel: "noopener noreferrer",
        "data-milestone-action": "exam",
        text: model.primaryLabel
      }));
    } else if (model.primaryLabel) {
      actions.appendChild(el("button", {
        type: "button",
        className: "btn btn-primary milestone-cta",
        "data-milestone-action": model.primaryAction,
        text: model.primaryLabel
      }));
    }
    if (model.secondaryAction === "mark-done") {
      var doneBtn = el("button", {
        type: "button",
        className: "btn btn-ghost milestone-secondary milestone-done",
        "data-milestone-action": "mark-done",
        "aria-label": "Mark done",
        title: "Mark done"
      });
      doneBtn.appendChild(el("span", { className: "milestone-done-icon", "aria-hidden": "true", text: "✓" }));
      doneBtn.appendChild(el("span", { className: "milestone-done-label", text: "Mark done" }));
      actions.appendChild(doneBtn);
    } else if (model.secondaryLabel) {
      actions.appendChild(el("button", {
        type: "button",
        className: "btn btn-ghost milestone-secondary",
        "data-milestone-action": model.secondaryAction,
        text: model.secondaryLabel
      }));
    }
    if (model.tertiaryLabel) {
      actions.appendChild(el("button", {
        type: "button",
        className: "btn btn-ghost",
        "data-milestone-action": model.tertiaryAction,
        text: model.tertiaryLabel
      }));
    }
    card.appendChild(actions);
    if (model.state === "finish-next") renderNextClasses(card, model, snap);
    host.appendChild(card);

    renderSheet(model, snap);

    if (keepFocus) {
      var nextFocus = host.querySelector('[data-milestone-action="' + keepFocus + '"]');
      if (nextFocus) nextFocus.focus();
    }
  }

  function persistProgress(courseId, progress) {
    var api = platform();
    if (courseId === "genai-leader" && root.CourseApp && typeof root.CourseApp.applyProgress === "function") {
      root.CourseApp.applyProgress(progress);
    }
    if (api && typeof api.saveProgress === "function") {
      api.saveProgress(courseId, progress);
    }
  }

  async function writeFinishStage(stage) {
    var snap = snapshot();
    if (demo) {
      demo.finishStage = stage;
      render();
      return;
    }
    var ui = groupsUi();
    var api = platform();
    var fb = root.StudyFirebase;
    var session = api && api.getSession && api.getSession();
    if (!ui || !fb || !session || !snap.group) return;
    var membership = membershipFor(snap.group.id) || {};
    var payload = root.StudyGroups.membershipPayload(snap.group, membership.role || "member", membership.pace || snap.pace);
    payload.enrolledAt = membership.enrolledAt || fb.firestoreMod.serverTimestamp();
    payload.finishStage = stage;
    await fb.firestoreMod.setDoc(
      fb.firestoreMod.doc(fb.db, "users", session.uid, "memberships", snap.group.id),
      payload
    );
    ui.state.memberships[snap.group.id] = Object.assign({}, membership, payload);
  }

  async function saveCert(form) {
    var api = logic();
    var cat = catalog();
    var feedback = document.getElementById("cert-sheet-feedback");
    var certId = form.querySelector("#cert-sheet-cert").value;
    var title = String(form.querySelector("#cert-sheet-title").value || "").trim();
    var urlCheck = api.validateVerifyUrl(form.querySelector("#cert-sheet-url").value);
    var earnedOn = String(form.querySelector("#cert-sheet-date").value || "");
    if (!cat || !cat.isValidCertId(certId)) {
      if (feedback) feedback.textContent = "Pick a certification from the list.";
      return;
    }
    if (!title || title.length > 80) {
      if (feedback) feedback.textContent = "Enter a short certificate title.";
      return;
    }
    if (!urlCheck.ok) {
      if (feedback) feedback.textContent = "Use a public https verify link from Credly, Google Skills, Microsoft Learn, AWS, Credential.net, or Skilljar.";
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(earnedOn)) {
      if (feedback) feedback.textContent = "Pick the date earned.";
      return;
    }
    if (demo) {
      demo.certs = (demo.certs || []).concat([{ certId: certId, title: title, verifyUrl: urlCheck.url, earnedOn: earnedOn }]);
      demo.finishStage = "next";
      sheetOpen = false;
      celebrate(document.getElementById("milestone-card"));
      render();
      announce("Certificate saved. Next: sign up for the next class.");
      return;
    }
    var plat = platform();
    var session = plat && plat.getSession && plat.getSession();
    var fb = root.StudyFirebase;
    if (!session || !fb) {
      if (feedback) feedback.textContent = "Sign in to save your certificate.";
      return;
    }
    try {
      await fb.firestoreMod.setDoc(
        fb.firestoreMod.doc(fb.db, "users", session.uid, "certs", certId),
        {
          certId: certId,
          title: title,
          verifyUrl: urlCheck.url,
          earnedOn: earnedOn,
          addedAt: fb.firestoreMod.serverTimestamp(),
          schemaVersion: 1
        }
      );
      await writeFinishStage("next");
      await loadCerts();
      sheetOpen = false;
      celebrate(document.getElementById("milestone-card"));
      render();
      announce("Certificate saved. Next: sign up for the next class.");
    } catch (err) {
      if (feedback) feedback.textContent = "Could not save that certificate. Try again.";
    }
  }

  async function loadCerts() {
    if (demo) {
      certsCache = demo.certs || [];
      return certsCache;
    }
    var plat = platform();
    var session = plat && plat.getSession && plat.getSession();
    var fb = root.StudyFirebase;
    if (!session || !fb) {
      certsCache = [];
      return certsCache;
    }
    try {
      var snap = await fb.firestoreMod.getDocs(fb.firestoreMod.collection(fb.db, "users", session.uid, "certs"));
      var list = [];
      snap.forEach(function (docSnap) { list.push(docSnap.data() || {}); });
      certsCache = list;
    } catch (err) {
      certsCache = [];
    }
    return certsCache;
  }

  function markDone() {
    var snap = snapshot();
    var model = cardModel();
    if (!model.step) return;
    var nextProgress = logic().applyStepCompletion(snap.progress, model.step);
    if (demo) {
      demo.progress = nextProgress;
      demo.completedIds = completedIdsFrom(nextProgress);
    } else {
      persistProgress(snap.courseId, nextProgress);
    }
    celebrate(document.getElementById("milestone-card"));
    var host = document.getElementById("next-milestone");
    if (host) host.classList.add("is-sliding");
    render();
    var after = cardModel();
    announce(after.state === "next"
      ? ("Marked done. Next milestone: " + after.title)
      : (after.title || "Course steps complete."));
    window.setTimeout(function () {
      if (host) host.classList.remove("is-sliding");
    }, 420);
  }

  function startStep() {
    var model = cardModel();
    var step = model.step;
    if (!step) return;
    if (step.url) {
      window.open(step.url, "_blank", "noopener,noreferrer");
      return;
    }
    if (step.inApp === "pretest" && root.CourseApp && root.CourseApp.startPretest) {
      root.CourseApp.startPretest();
      return;
    }
    var plan = document.getElementById("course-overview") || document.getElementById("hub-alt-group");
    if (plan) plan.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
  }

  async function onAction(action, node) {
    var ui = groupsUi();
    var plat = platform();
    if (action === "sign-in") {
      if (plat && plat.requestSignIn) plat.requestSignIn();
      return;
    }
    if (action === "explore") {
      if (plat && plat.showGroupsHome) plat.showGroupsHome();
      else if (ui && ui.showTab) ui.showTab("browse");
      return;
    }
    if (action === "enroll") {
      var group = activeGroup();
      if (ui && ui.enrollInGroup && group) {
        await ui.enrollInGroup(group.id, snapshot().pace);
        render();
      }
      return;
    }
    if (action === "start") {
      startStep();
      return;
    }
    if (action === "mark-done") {
      markDone();
      return;
    }
    if (action === "pretest") {
      if (root.CourseApp && root.CourseApp.startPretest) root.CourseApp.startPretest();
      return;
    }
    if (action === "took-test") {
      await writeFinishStage("cert");
      celebrate(document.getElementById("milestone-card"));
      render();
      announce("Next: add your cert.");
      return;
    }
    if (action === "add-cert") {
      sheetOpen = true;
      render();
      return;
    }
    if (action === "close-cert") {
      sheetOpen = false;
      render();
      return;
    }
    if (action === "join-group" && ui && ui.enrollInGroup) {
      await ui.enrollInGroup(node.getAttribute("data-group-id"), "");
      render();
      return;
    }
    if (action === "open-group" && ui && ui.openGroup) {
      ui.openGroup(node.getAttribute("data-group-id"));
    }
  }

  function onClick(event) {
    var actionNode = event.target.closest("[data-milestone-action]");
    if (actionNode) {
      var action = actionNode.getAttribute("data-milestone-action");
      if (actionNode.tagName === "A" && (action === "start" || action === "exam")) return;
      event.preventDefault();
      onAction(action, actionNode);
      return;
    }
    var card = event.target.closest("[data-milestone-card]");
    if (!card) return;
    if (event.target.closest("a, button, input, select, textarea, label")) return;
    var primary = card.querySelector(".milestone-cta");
    if (primary) primary.click();
  }

  function onKey(event) {
    var card = event.target.closest("[data-milestone-card]");
    if (!card) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    if (event.target !== card) return;
    event.preventDefault();
    var primary = card.querySelector(".milestone-cta");
    if (primary) primary.click();
  }

  function onSubmit(event) {
    var form = event.target.closest("[data-cert-form]");
    if (!form) return;
    event.preventDefault();
    saveCert(form);
  }

  function boot() {
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    document.addEventListener("submit", onSubmit);
    loadCerts().then(render);
    render();
  }

  function renderBadges(host) {
    if (!host) return;
    while (host.firstChild) host.removeChild(host.firstChild);
    (certsCache || []).forEach(function (cert) {
      host.appendChild(el("a", {
        className: "cert-badge",
        href: cert.verifyUrl || "#",
        target: "_blank",
        rel: "noopener noreferrer",
        text: cert.title || cert.certId
      }));
    });
  }

  root.StudyMilestoneUi = {
    boot: boot,
    render: render,
    renderBadges: renderBadges,
    loadCerts: loadCerts,
    setDemo: function (next) {
      demo = next || null;
      certsCache = (demo && demo.certs) || certsCache;
      render();
    },
    snapshot: snapshot,
    cardModel: cardModel
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window);
