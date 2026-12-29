(function (root) {
  "use strict";

  var STORAGE_KEY = "studyGroup.sidebarCollapse.v1";
  var RAIL_WIDTH = 56;
  var LEFT_WIDTH = 280;
  var RIGHT_WIDTH = 380;
  var LEFT_PIN = 760;
  var RIGHT_PIN = 1100;
  var CUE_SLACK = 2;

  function defaultState() {
    return { left: false, right: false };
  }

  function parseState(raw) {
    var next = defaultState();
    if (raw == null || raw === "") return next;
    try {
      var parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (parsed && typeof parsed === "object") {
        next.left = parsed.left === true;
        next.right = parsed.right === true;
      }
    } catch (err) {
      return defaultState();
    }
    return next;
  }

  function serializeState(state) {
    var parsed = parseState(state);
    return JSON.stringify({ left: parsed.left, right: parsed.right });
  }

  function isLeftPinned(width) {
    return Number(width) >= LEFT_PIN;
  }

  function isRightPinned(width) {
    return Number(width) >= RIGHT_PIN;
  }

  function panelName(side) {
    return side === "right" ? "This week" : "Personal progress";
  }

  function actionLabel(side, collapsed) {
    return (collapsed ? "Expand " : "Collapse ") + panelName(side);
  }

  function shortLabel(side) {
    return side === "right" ? "This week" : "Progress";
  }

  function overflowCue(scrollLeft, clientWidth, scrollWidth) {
    var left = Number(scrollLeft) || 0;
    var view = Math.max(0, Number(clientWidth) || 0);
    var total = Math.max(0, Number(scrollWidth) || 0);
    return {
      left: left > CUE_SLACK,
      right: left + view < total - CUE_SLACK
    };
  }

  function readStoredState() {
    try {
      if (!root.localStorage) return defaultState();
      return parseState(root.localStorage.getItem(STORAGE_KEY));
    } catch (err) {
      return defaultState();
    }
  }

  function writeStoredState(state) {
    try {
      if (!root.localStorage) return;
      root.localStorage.setItem(STORAGE_KEY, serializeState(state));
    } catch (err) {
      /* UI preference only; ignore quota or private-mode failures */
    }
  }

  function viewportWidth() {
    if (root.innerWidth) return root.innerWidth;
    if (root.document && root.document.documentElement) {
      return root.document.documentElement.clientWidth || 0;
    }
    return 0;
  }

  function prefersReducedMotion() {
    try {
      return Boolean(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (err) {
      return false;
    }
  }

  var current = defaultState();
  var booted = false;

  function panelFor(side) {
    if (!root.document) return null;
    return root.document.getElementById(side === "right" ? "study-toolbar" : "progress-sidebar");
  }

  function bodyFor(side) {
    if (!root.document) return null;
    return root.document.getElementById(side === "right" ? "study-toolbar-body" : "progress-sidebar-body");
  }

  function pinned(side, width) {
    return side === "right" ? isRightPinned(width) : isLeftPinned(width);
  }

  function collapsedNow(side, width) {
    if (!pinned(side, width)) return false;
    return side === "right" ? current.right === true : current.left === true;
  }

  function focusControl(side, collapsed) {
    if (!root.document) return;
    var id = collapsed
      ? (side === "right" ? "toolbar-expand-toggle" : "progress-expand-toggle")
      : (side === "right" ? "toolbar-collapse-toggle" : "progress-collapse-toggle");
    var node = root.document.getElementById(id);
    if (node && typeof node.focus === "function") node.focus();
  }

  function syncToggle(button, side, collapsed) {
    if (!button) return;
    var label = actionLabel(side, collapsed);
    button.setAttribute("aria-expanded", collapsed ? "false" : "true");
    button.setAttribute("aria-label", label);
    button.setAttribute("title", label);
  }

  function applySide(side, width) {
    var panel = panelFor(side);
    var body = bodyFor(side);
    if (!panel) return;
    var isPinned = pinned(side, width);
    var collapsed = collapsedNow(side, width);
    panel.classList.toggle("is-collapsed", collapsed);
    panel.classList.toggle("is-pinned", isPinned);
    if (body) body.setAttribute("aria-hidden", collapsed ? "true" : "false");
    var collapseBtn = root.document.getElementById(side === "right" ? "toolbar-collapse-toggle" : "progress-collapse-toggle");
    var expandBtn = root.document.getElementById(side === "right" ? "toolbar-expand-toggle" : "progress-expand-toggle");
    syncToggle(collapseBtn, side, false);
    syncToggle(expandBtn, side, true);
    if (collapseBtn) collapseBtn.hidden = !isPinned || collapsed;
    if (expandBtn) expandBtn.hidden = !isPinned || !collapsed;
  }

  function applyLayout() {
    if (!root.document || !root.document.body) return;
    var width = viewportWidth();
    var leftCollapsed = collapsedNow("left", width);
    var rightCollapsed = collapsedNow("right", width);
    root.document.body.classList.toggle("hub-left-collapsed", leftCollapsed);
    root.document.body.classList.toggle("hub-right-collapsed", rightCollapsed);
    root.document.body.classList.toggle("hub-reduce-motion", prefersReducedMotion());
    applySide("left", width);
    applySide("right", width);
    updateOverflowCues();
  }

  function setCollapsed(side, collapsed, options) {
    var opts = options || {};
    if (side === "right") current.right = collapsed === true;
    else current.left = collapsed === true;
    if (opts.persist !== false) writeStoredState(current);
    applyLayout();
    if (opts.focus !== false) focusControl(side, collapsed === true);
  }

  function toggle(side) {
    var width = viewportWidth();
    if (!pinned(side, width)) return;
    var next = !collapsedNow(side, width);
    setCollapsed(side, next, { persist: true, focus: true });
  }

  function onClick(event) {
    var target = event.target;
    if (!target || typeof target.closest !== "function") return;
    var button = target.closest("[data-sidebar-collapse]");
    if (!button) return;
    var side = button.getAttribute("data-sidebar-collapse") === "right" ? "right" : "left";
    event.preventDefault();
    toggle(side);
  }

  function cueNode() {
    if (!root.document) return null;
    return root.document.getElementById("hub-chip-bar") || root.document.getElementById("hub-nav");
  }

  function updateOverflowCues() {
    var node = cueNode();
    if (!node) return;
    var cue = overflowCue(node.scrollLeft, node.clientWidth, node.scrollWidth);
    node.classList.toggle("is-fade-left", cue.left);
    node.classList.toggle("is-fade-right", cue.right);
  }

  function bindOverflowCues() {
    var node = cueNode();
    if (!node || node.getAttribute("data-overflow-cue") === "true") return;
    node.addEventListener("scroll", updateOverflowCues, { passive: true });
    node.setAttribute("data-overflow-cue", "true");
    if (typeof root.ResizeObserver === "function") {
      var observer = new root.ResizeObserver(updateOverflowCues);
      observer.observe(node);
    }
    updateOverflowCues();
  }

  function boot() {
    if (booted || !root.document) return;
    booted = true;
    current = readStoredState();
    applyLayout();
    root.document.addEventListener("click", onClick);
    root.addEventListener("resize", applyLayout);
    if (root.matchMedia) {
      var motion = root.matchMedia("(prefers-reduced-motion: reduce)");
      if (motion && typeof motion.addEventListener === "function") {
        motion.addEventListener("change", applyLayout);
      }
    }
    bindOverflowCues();
    if (root.document.fonts && root.document.fonts.ready && typeof root.document.fonts.ready.then === "function") {
      root.document.fonts.ready.then(updateOverflowCues).catch(function () {});
    }
    root.setTimeout(updateOverflowCues, 0);
  }

  root.SidebarCollapse = {
    STORAGE_KEY: STORAGE_KEY,
    RAIL_WIDTH: RAIL_WIDTH,
    LEFT_WIDTH: LEFT_WIDTH,
    RIGHT_WIDTH: RIGHT_WIDTH,
    LEFT_PIN: LEFT_PIN,
    RIGHT_PIN: RIGHT_PIN,
    defaultState: defaultState,
    parseState: parseState,
    serializeState: serializeState,
    isLeftPinned: isLeftPinned,
    isRightPinned: isRightPinned,
    actionLabel: actionLabel,
    shortLabel: shortLabel,
    overflowCue: overflowCue,
    boot: boot,
    applyLayout: applyLayout,
    setCollapsed: setCollapsed,
    toggle: toggle,
    updateOverflowCues: updateOverflowCues,
    readStoredState: readStoredState
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
