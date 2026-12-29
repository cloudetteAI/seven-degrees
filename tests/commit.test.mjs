import assert from "node:assert/strict";
import { readRepo as read } from "./repo-path.mjs";
import { describe, it } from "node:test";
import vm from "node:vm";

function createStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(String(key), String(value));
    },
    removeItem(key) {
      data.delete(String(key));
    },
    key(index) {
      return [...data.keys()][index] ?? null;
    },
    get length() {
      return data.size;
    }
  };
}

function createNode(tag, attrs = {}) {
  const node = {
    tagName: String(tag || "div").toUpperCase(),
    hidden: Boolean(attrs.hidden),
    value: attrs.value || "",
    textContent: attrs.textContent || "",
    children: [],
    attributes: { ...attrs },
    classList: {
      toggle() {},
      add() {},
      remove() {}
    },
    setAttribute(key, value) {
      this.attributes[key] = String(value);
      if (key === "hidden") this.hidden = true;
    },
    getAttribute(key) {
      return this.attributes[key] == null ? null : this.attributes[key];
    },
    appendChild(child) {
      this.children.push(child);
      return child;
    },
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    },
    querySelectorAll(selector) {
      const found = [];
      const visit = (current) => {
        current.children.forEach((child) => {
          if (matches(child, selector)) found.push(child);
          visit(child);
        });
      };
      visit(this);
      return found;
    },
    closest(selector) {
      let current = this;
      while (current) {
        if (matches(current, selector)) return current;
        current = current.parent || null;
      }
      return null;
    },
    focus() {}
  };
  return node;
}

function matches(node, selector) {
  if (!node || !selector) return false;
  if (selector.startsWith("[") && selector.endsWith("]")) {
    const body = selector.slice(1, -1);
    if (body.includes("=")) {
      const [key, raw] = body.split("=");
      return node.getAttribute(key) === raw.replace(/['"]/g, "");
    }
    return Object.prototype.hasOwnProperty.call(node.attributes, body) || node[body] === true || node.attributes[body] === "";
  }
  if (selector.startsWith(".")) return (node.attributes.className || "").split(/\s+/).includes(selector.slice(1));
  if (selector.includes(":not([hidden])")) {
    const base = selector.replace(":not([hidden])", "");
    return matches(node, base) && node.hidden !== true;
  }
  return node.tagName === selector.toUpperCase();
}

function createCommitDocument() {
  const listeners = {};
  const card = createNode("section", { "data-commit-root": "", className: "commit-card" });
  const prompt = createNode("div", { "data-commit-prompt": "" });
  const yes = createNode("button", { "data-commit-action": "yes" });
  const notYet = createNode("button", { "data-commit-action": "not-yet" });
  const form = createNode("form", { "data-commit-form": "", hidden: true });
  const email = createNode("input", { className: "commit-email", value: "" });
  const paceLabel = createNode("span", { "data-commit-pace-label": "", textContent: "2-Week Pace" });
  const feedback = createNode("p", { "data-commit-feedback": "" });
  const done = createNode("div", { "data-commit-done": "", hidden: true });
  const doneCopy = createNode("p", { "data-commit-done-copy": "" });
  const mailto = createNode("a", { "data-commit-mailto": "", href: "mailto:" });
  const note = createNode("p", { "data-commit-note": "", hidden: true, textContent: "No pressure — browse anytime." });
  [yes, notYet].forEach((child) => {
    child.parent = prompt;
    prompt.appendChild(child);
  });
  [email, paceLabel, feedback].forEach((child) => {
    child.parent = form;
    form.appendChild(child);
  });
  [doneCopy, mailto].forEach((child) => {
    child.parent = done;
    done.appendChild(child);
  });
  [prompt, form, done, note].forEach((child) => {
    child.parent = card;
    card.appendChild(child);
  });
  form.hidden = true;
  done.hidden = true;
  note.hidden = true;

  const document = {
    readyState: "complete",
    body: {
      classList: { toggle() {}, add() {}, remove() {} },
      appendChild() {},
      removeChild() {}
    },
    listeners,
    card,
    prompt,
    form,
    email,
    done,
    note,
    feedback,
    mailto,
    doneCopy,
    yes,
    notYet,
    getElementById() {
      return null;
    },
    querySelector(selector) {
      return document.querySelectorAll(selector)[0] || null;
    },
    querySelectorAll(selector) {
      if (selector === "[data-commit-root]") return [card];
      if (selector === "[data-commit-feedback]") return [feedback];
      if (selector === ".commit-email") return [email];
      if (selector === "[data-commit-form]:not([hidden]) .commit-email") {
        return form.hidden ? [] : [email];
      }
      if (selector === "[data-pace-choice]" || selector === "[data-pace-lead]" || selector === "[data-pace-plan-copy]" || selector === "[data-pace-kicker]" || selector === "[data-plan-grid]" || selector === "[data-pace-feedback]") {
        return [];
      }
      return card.querySelectorAll(selector);
    },
    addEventListener(type, handler) {
      listeners[type] = listeners[type] || [];
      listeners[type].push(handler);
    },
    createElement(tag) {
      return createNode(tag);
    },
    createElementNS() {
      return createNode("svg");
    }
  };
  return document;
}

function loadPaceApp({ storage, document, saveCommitment, signedIn = true, sessionEmail = "learner@example.com" } = {}) {
  const localStorage = storage || createStorage();
  const doc = document || createCommitDocument();
  const saved = [];
  const sandbox = {
    console,
    localStorage,
    document: doc,
    location: { pathname: "/", origin: "http://localhost", href: "http://localhost/", search: "" },
    COURSE_DATA: {
      paces: {
        "2-week": { id: "2-week", label: "2-Week Pace", hoursLabel: "~4 hrs/week", weeks: [], calendar: { weeks: [] }, heroLead: "", planCopy: "" },
        "4-week": { id: "4-week", label: "4-Week Pace", hoursLabel: "~2 hrs/week", weeks: [], calendar: { weeks: [] }, heroLead: "", planCopy: "" }
      },
      meta: {},
      overview: {},
      courses: [],
      skills: {}
    },
    StudyPlatform: {
      isSignedIn() {
        return signedIn;
      },
      sessionEmail() {
        return sessionEmail;
      },
      async requestSignIn() {
        sandbox.signInRequests = (sandbox.signInRequests || 0) + 1;
      },
      async saveCommitment(details) {
        saved.push(details);
        if (typeof saveCommitment === "function") return saveCommitment(details);
        return details;
      }
    },
    StudyGroupsUi: {
      state: { activeGroup: { id: "genai-leader", certId: "genai-leader" }, selectedPace: "2-week", myGroups: [] },
      activeGroupId() { return "genai-leader"; },
      isMemberOf() { return saved.length > 0; },
      async enrollInGroup(groupId, pace) {
        saved.push({ groupId, pace });
        this.state.myGroups = [{ id: groupId }];
        return { groupId, pace };
      },
      requestLeave() {}
    },
    StudyFirebaseReady: Promise.resolve({}),
    StudyFirebase: {}
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(read("js/pace.js"), sandbox);
  return { sandbox, localStorage, document: doc, saved };
}

function fire(document, type, target) {
  (document.listeners[type] || []).forEach((handler) => {
    handler({
      target,
      preventDefault() {}
    });
  });
}

function verifiedAuth(overrides = {}) {
  return {
    uid: "user-a",
    emailVerified: true,
    email: "learner@example.com",
    ...overrides
  };
}

function validCommitmentPayload(overrides = {}) {
  return {
    email: "learner@example.com",
    pace: "2-week",
    courseId: "genai-leader",
    active: true,
    welcomeEmailSent: false,
    createdAt: "request.time",
    updatedAt: "request.time",
    uid: "user-a",
    ...overrides
  };
}

function commitmentCreateAllowed(rules, data, auth) {
  const required = ["email", "pace", "courseId", "active", "welcomeEmailSent", "createdAt", "updatedAt", "uid"];
  const allowed = required.concat(["nickname"]);
  const keys = Object.keys(data);
  if (!auth || auth.emailVerified !== true || typeof auth.email !== "string" || !auth.uid) return false;
  if (!required.every((key) => keys.includes(key))) return false;
  if (!keys.every((key) => allowed.includes(key))) return false;
  if (typeof data.email !== "string" || data.email.length < 5 || data.email.length > 160) return false;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return false;
  if (data.email.toLowerCase() !== String(auth.email).toLowerCase()) return false;
  if (data.uid !== auth.uid) return false;
  if (data.pace !== "2-week" && data.pace !== "4-week") return false;
  if (data.courseId !== "genai-leader" || data.active !== true || data.welcomeEmailSent !== false) return false;
  if (data.createdAt !== "request.time" || data.updatedAt !== "request.time") return false;
  if ("nickname" in data && (typeof data.nickname !== "string" || data.nickname.length < 1 || data.nickname.length > 7)) return false;
  assert.match(rules, /allow create: if validCommitmentCreate\(\);/);
  assert.match(rules, /verifiedEmail\(\)/);
  assert.match(rules, /request\.resource\.data\.email\.lower\(\) == request\.auth\.token\.email\.lower\(\)/);
  return true;
}

describe("Commitments Firestore rules", () => {
  const rules = read("firestore.rules");

  it("stops new root commitment writes and lets the owner read or delete leftovers", () => {
    const block = rules.match(/match \/commitments\/\{commitmentId\} \{[\s\S]*?\n    \}/);
    assert.ok(block);
    assert.match(block[0], /allow create, update: if false;/);
    assert.match(block[0], /resource\.data\.uid == request\.auth\.uid/);
    assert.match(rules, /function isValidMembership\(groupId\)/);
    assert.match(rules, /schemaVersion == 2/);
    assert.doesNotMatch(rules, /function validCommitmentCreate\(\)/);
  });
});

describe("Do you want to commit UI", () => {
  it("places the commit card beside the pace plan on the hub", () => {
    const html = read("index.html");
    const css = read("styles.css");
    assert.doesNotMatch(html, /id="commit-panel-landing"/);
    assert.doesNotMatch(html, /id="pace-panel-landing"/);
    assert.match(html, /id="commit-panel-hub"/);
    assert.match(html, /Do you want to commit\?/);
    assert.match(html, /Yes, I'm in/);
    assert.match(html, /Not yet/);
    assert.match(html, /No pressure — browse anytime\./);
    assert.match(html, /Yes, I'm in enrolls you in the selected study group/);
    assert.match(html, /Your study plan is ready\. Open the email button if you want to send it from your mail app\./);
    assert.doesNotMatch(html, /queued for your email/);
    assert.doesNotMatch(html, /Commit &amp; email my study plan/);
    assert.match(html, /data-commit-form hidden novalidate/);
    assert.match(html, /You're committed!/);
    assert.match(html, /Open study plan email/);
    assert.match(html, /Leave group/);
    assert.doesNotMatch(html, /id="commit-email-hub"/);
    assert.doesNotMatch(html, /pace-email/);
    assert.doesNotMatch(html, /Email to myself/);
    assert.doesNotMatch(html, /data-pace-action="email-plan"/);
    assert.match(css, /\.commit-card/);
    assert.match(css, /\.commit-actions/);
    const hubPace = html.indexOf('id="pace-panel-hub"');
    const hubCommit = html.indexOf('id="commit-panel-hub"');
    assert.ok(hubPace >= 0 && hubCommit > hubPace);
  });

  it("enrolls on Yes, I'm in and confirms the saved study plan", async () => {
    const app = loadPaceApp();
    assert.equal(app.document.prompt.hidden, false);
    fire(app.document, "click", app.document.yes);
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(app.saved.length, 1);
    assert.equal(app.saved[0].pace, "2-week");
    assert.equal(app.document.done.hidden, false);
    assert.match(app.document.doneCopy.textContent, /2-Week Pace/);
    assert.match(app.document.doneCopy.textContent, /mail app/);
    const stored = JSON.parse(app.localStorage.getItem("studyGroup.commit.v1"));
    assert.equal(stored.status, "done");
    assert.equal(stored.email, undefined);
  });

  it("tucks the prompt away after Not yet and keeps weekly reminder copy ready", () => {
    const app = loadPaceApp();
    fire(app.document, "click", app.document.notYet);
    assert.equal(app.document.prompt.hidden, true);
    assert.equal(app.document.note.hidden, false);
    assert.equal(JSON.parse(app.localStorage.getItem("studyGroup.commit.v1")).status, "dismissed");

    const pace = { id: "4-week", label: "4-Week Pace", hoursLabel: "~2 hrs/week", weeks: [], prepCall: { title: "Study Zoom" } };
    const quote = app.sandbox.StudyPace.coachQuotes[0];
    const welcome = app.sandbox.StudyPace.emailPlanBody(pace, quote);
    const reminder = app.sandbox.StudyPace.reminderEmailBody(pace, quote);
    assert.match(welcome, new RegExp(quote.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(reminder, /weekly 7 Degrees reminder/);
    assert.match(welcome, /7 Degrees/);
    assert.match(welcome, /AI Study Groups/);
    assert.match(reminder, /4-Week Pace/);
    assert.ok(app.sandbox.StudyPace.coachQuotes.length >= 4);
    assert.doesNotMatch(read("js/platform.js"), /collection\(fb\.db, "commitments"\)/);
    assert.match(read("js/platform.js"), /sign-in required/);
    assert.match(read("js/pace.js"), /Sign in with Google to enroll/);
    assert.match(read("privacy.html"), /We do not copy your email into that membership/);
  });

  it("asks a signed-out visitor to sign in before enrolling", async () => {
    const app = loadPaceApp({ signedIn: false, sessionEmail: "" });
    fire(app.document, "click", app.document.yes);
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(app.saved.length, 0);
    assert.match(app.document.feedback.textContent, /Sign in with Google/);
    assert.equal(app.sandbox.signInRequests, 1);
  });
});
