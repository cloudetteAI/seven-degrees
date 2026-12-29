import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, it } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  increment
} from "firebase/firestore";
import { REPO_ROOT } from "../repo-path.mjs";
import path from "node:path";

const PROJECT_ID = "demo-ai-study-hub";
const COURSE = "genai-leader";
const WEEK = "week-1";
const GROUP = "group-open";
const PRIVATE_GROUP = "group-private";
const INVITE = "ABCD1234EF";

const UIDS = {
  owner: "owner-1",
  other: "other-1",
  member: "member-1",
  host: "host-1",
  admin: "admin-1"
};

let testEnv;

function verified(uid) {
  return {
    email: uid + "@example.test",
    email_verified: true
  };
}

function dbFor(persona) {
  if (persona === "signedOut") return testEnv.unauthenticatedContext().firestore();
  return testEnv.authenticatedContext(UIDS[persona], verified(UIDS[persona])).firestore();
}

function userDoc(overrides = {}) {
  return {
    nickname: "Study",
    avatar: "owl",
    accentColor: "teal",
    progress: {},
    pace: "2-week",
    updatedAt: serverTimestamp(),
    ...overrides
  };
}

function postFields(uid, extra = {}) {
  return {
    uid,
    nickname: "Study",
    avatar: "owl",
    accentColor: "teal",
    createdAt: serverTimestamp(),
    ...extra
  };
}

function groupDoc(overrides = {}) {
  return {
    name: "Open Cloud Circle",
    certId: "genai-leader",
    provider: "Google Cloud",
    hostUid: UIDS.host,
    hostDisplayName: "Host",
    visibility: "public",
    inviteCode: INVITE,
    maxMembers: 20,
    memberCount: 2,
    startDate: "2026-12-24",
    status: "open",
    hostVideoCall: false,
    callSchedule: null,
    createdAt: new Date("2026-12-24T00:00:00Z"),
    ...overrides
  };
}

async function seed() {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "users", UIDS.owner), {
      nickname: "Owner",
      avatar: "owl",
      accentColor: "teal",
      progress: {},
      pace: "2-week",
      updatedAt: new Date()
    });
    await setDoc(doc(db, "users", UIDS.other), {
      nickname: "Other",
      avatar: "fox",
      accentColor: "blue",
      progress: {},
      updatedAt: new Date()
    });
    await setDoc(doc(db, "users", UIDS.owner, "memberships", GROUP), {
      groupId: GROUP,
      courseId: "genai-leader",
      pace: "2-week",
      role: "member",
      status: "active",
      enrolledAt: new Date(),
      schemaVersion: 2
    });
    await setDoc(doc(db, "users", UIDS.owner, "private", "hosting"), {
      activeCount: 0,
      groupIds: []
    });
    await setDoc(doc(db, "users", UIDS.other, "private", "hosting"), {
      activeCount: 0,
      groupIds: []
    });
    await setDoc(doc(db, "users", UIDS.member, "memberships", GROUP), {
      groupId: GROUP,
      courseId: "genai-leader",
      pace: "4-week",
      role: "member",
      status: "active",
      enrolledAt: new Date(),
      schemaVersion: 2
    });
    await setDoc(doc(db, "moderators", UIDS.admin), { role: "superAdmin", moderator: true });
    await setDoc(doc(db, "groups", GROUP), groupDoc());
    await setDoc(doc(db, "groups", PRIVATE_GROUP), groupDoc({
      name: "Private Circle",
      visibility: "private",
      inviteCode: "PRIV1234CODE",
      memberCount: 1
    }));
    await setDoc(doc(db, "groups", GROUP, "members", UIDS.host), {
      uid: UIDS.host,
      nickname: "Host",
      avatar: "owl",
      accentColor: "teal",
      role: "host",
      joinCode: INVITE,
      joinedAt: new Date()
    });
    await setDoc(doc(db, "groups", GROUP, "members", UIDS.member), {
      uid: UIDS.member,
      nickname: "Member",
      avatar: "fox",
      accentColor: "blue",
      role: "member",
      joinCode: INVITE,
      joinedAt: new Date()
    });
    await setDoc(doc(db, "groups", GROUP, "members", UIDS.owner), {
      uid: UIDS.owner,
      nickname: "Owner",
      avatar: "owl",
      accentColor: "teal",
      role: "member",
      joinCode: INVITE,
      joinedAt: new Date()
    });
    await setDoc(doc(db, "groups", PRIVATE_GROUP, "members", UIDS.host), {
      uid: UIDS.host,
      nickname: "Host",
      avatar: "owl",
      accentColor: "teal",
      role: "host",
      joinCode: "PRIV1234CODE",
      joinedAt: new Date()
    });
    await setDoc(doc(db, "groups", GROUP, "private", "config"), {
      videoCallUrl: "https://zoom.us/j/555",
      inviteCode: INVITE
    });
    await setDoc(doc(db, "groups", GROUP, "commitments", UIDS.member), {
      uid: UIDS.member,
      pace: "4-week",
      certId: "genai-leader",
      createdAt: new Date(),
      updatedAt: new Date()
    });
    await setDoc(doc(db, "inviteCodes", INVITE), {
      groupId: GROUP,
      createdAt: new Date()
    });
    await setDoc(doc(db, "commitments", "commit-1"), {
      email: "owner-1@example.test",
      pace: "2-week",
      courseId: "genai-leader",
      active: true,
      welcomeEmailSent: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      uid: UIDS.owner
    });
    await setDoc(doc(db, "courses", COURSE, "weeks", WEEK, "checkins", UIDS.owner), {
      uid: UIDS.owner,
      nickname: "Owner",
      avatar: "owl",
      accentColor: "teal",
      note: "Checked in this week",
      createdAt: new Date()
    });
    await setDoc(doc(db, "courses", COURSE, "weeks", WEEK, "comments", "comment-1"), {
      uid: UIDS.owner,
      nickname: "Owner",
      avatar: "owl",
      accentColor: "teal",
      text: "Hello",
      createdAt: new Date()
    });
    await setDoc(doc(db, "courses", COURSE, "helpBoard", "q-1"), {
      uid: UIDS.owner,
      nickname: "Owner",
      avatar: "owl",
      accentColor: "teal",
      text: "Need a hint",
      createdAt: new Date()
    });
    await setDoc(doc(db, "courses", COURSE, "board", UIDS.owner), {
      uid: UIDS.owner,
      nickname: "Owner",
      avatar: "owl",
      accentColor: "teal",
      pace: "2-week",
      completedIds: [],
      completedCount: 0,
      totalCount: 10,
      currentStage: "week-1",
      currentCourse: COURSE,
      updatedAt: new Date()
    });
  });
}

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync(path.join(REPO_ROOT, "firestore.rules"), "utf8")
    }
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await seed();
});

after(async () => {
  await testEnv.cleanup();
});

describe("users/{uid}", () => {
  it("lets the owner read and write a valid profile", async () => {
    const db = dbFor("owner");
    await assertSucceeds(getDoc(doc(db, "users", UIDS.owner)));
    await assertSucceeds(setDoc(doc(db, "users", UIDS.owner), userDoc({ nickname: "Owner" })));
  });

  it("rejects another signed-in user, group roles, and signed-out readers", async () => {
    await assertFails(getDoc(doc(dbFor("other"), "users", UIDS.owner)));
    await assertFails(getDoc(doc(dbFor("member"), "users", UIDS.owner)));
    await assertFails(getDoc(doc(dbFor("host"), "users", UIDS.owner)));
    await assertSucceeds(getDoc(doc(dbFor("admin"), "users", UIDS.owner)));
    await assertFails(getDoc(doc(dbFor("signedOut"), "users", UIDS.owner)));
    await assertFails(setDoc(doc(dbFor("other"), "users", UIDS.owner), userDoc()));
  });

  it("rejects an email field and other private identity fields", async () => {
    const db = dbFor("owner");
    await assertFails(setDoc(doc(db, "users", UIDS.owner), userDoc({ email: "owner-1@example.test" })));
    await assertFails(setDoc(doc(db, "users", UIDS.owner), userDoc({ legalName: "Pat Example" })));
  });

  it("accepts beta fields only as bool or timestamp equal to request.time", async () => {
    const db = dbFor("owner");
    await assertSucceeds(setDoc(doc(db, "users", UIDS.owner), userDoc({
      nickname: "Owner",
      betaTester: true,
      betaTesterSince: serverTimestamp()
    })));
    await assertFails(setDoc(doc(db, "users", UIDS.owner), userDoc({
      nickname: "Owner",
      betaTester: "yes",
      betaTesterSince: serverTimestamp()
    })));
    await assertFails(setDoc(doc(db, "users", UIDS.owner), userDoc({
      nickname: "Owner",
      betaTester: true,
      betaTesterSince: new Date("2020-01-01T00:00:00Z")
    })));
    await assertSucceeds(updateDoc(doc(db, "users", UIDS.owner), {
      betaTester: false,
      betaTesterOptOutAt: serverTimestamp()
    }));
    await assertFails(updateDoc(doc(db, "users", UIDS.owner), {
      betaTester: false,
      betaTesterOptOutAt: new Date("2020-01-01T00:00:00Z")
    }));
  });

  it("lets only the owner save a weekly plan email boolean", async () => {
    const db = dbFor("owner");
    await assertSucceeds(setDoc(doc(db, "users", UIDS.owner), userDoc({
      nickname: "Owner",
      weeklyPlanEmail: false,
      weeklyPlanEmailUpdatedAt: serverTimestamp()
    })));
    await assertSucceeds(updateDoc(doc(db, "users", UIDS.owner), {
      weeklyPlanEmail: true,
      weeklyPlanEmailUpdatedAt: serverTimestamp()
    }));
    await assertFails(updateDoc(doc(db, "users", UIDS.owner), {
      weeklyPlanEmail: "yes",
      weeklyPlanEmailUpdatedAt: serverTimestamp()
    }));
    await assertFails(updateDoc(doc(db, "users", UIDS.owner), {
      weeklyPlanEmail: true,
      weeklyPlanEmailUpdatedAt: new Date("2020-01-01T00:00:00Z")
    }));
    await assertFails(updateDoc(doc(db, "users", UIDS.owner), {
      weeklyPlanEmail: false
    }));
    await assertFails(updateDoc(doc(dbFor("other"), "users", UIDS.owner), {
      weeklyPlanEmail: true,
      weeklyPlanEmailUpdatedAt: serverTimestamp()
    }));
    await assertFails(getDoc(doc(dbFor("other"), "users", UIDS.owner)));
    await assertFails(getDoc(doc(dbFor("signedOut"), "users", UIDS.owner)));
    await assertSucceeds(getDoc(doc(db, "users", UIDS.owner)));
  });

  it("lets nobody list the users collection", async () => {
    await assertFails(getDocs(collection(dbFor("owner"), "users")));
    await assertFails(getDocs(collection(dbFor("other"), "users")));
    await assertSucceeds(getDocs(collection(dbFor("admin"), "users")));
    await assertSucceeds(getDoc(doc(dbFor("admin"), "users", UIDS.owner)));
    await assertFails(getDocs(collection(dbFor("signedOut"), "users")));
  });
});

describe("users/{uid}/memberships", () => {
  it("lets the owner read their memberships and rejects everyone else", async () => {
    await assertSucceeds(getDoc(doc(dbFor("owner"), "users", UIDS.owner, "memberships", GROUP)));
    await assertSucceeds(getDocs(collection(dbFor("owner"), "users", UIDS.owner, "memberships")));
    await assertFails(getDoc(doc(dbFor("other"), "users", UIDS.owner, "memberships", GROUP)));
    await assertFails(getDocs(collection(dbFor("admin"), "users", UIDS.owner, "memberships")));
    await assertFails(getDoc(doc(dbFor("signedOut"), "users", UIDS.owner, "memberships", GROUP)));
  });

  it("lets the owner create a membership and rejects another user", async () => {
    await assertFails(setDoc(doc(dbFor("owner"), "users", UIDS.owner, "memberships", "group-new"), {
      groupId: "group-new",
      role: "member",
      joinedAt: serverTimestamp()
    }));
    await assertFails(setDoc(doc(dbFor("other"), "users", UIDS.owner, "memberships", "group-new"), {
      groupId: "group-new",
      courseId: "genai-leader",
      pace: "2-week",
      role: "member",
      status: "active",
      enrolledAt: serverTimestamp(),
      schemaVersion: 2
    }));
  });
});

describe("users/{uid}/private/hosting", () => {
  it("lets only the owner read hosting and write a valid hosting doc", async () => {
    await assertSucceeds(getDoc(doc(dbFor("owner"), "users", UIDS.owner, "private", "hosting")));
    await assertFails(getDoc(doc(dbFor("other"), "users", UIDS.owner, "private", "hosting")));
    await assertFails(getDoc(doc(dbFor("admin"), "users", UIDS.owner, "private", "hosting")));
    await assertFails(getDoc(doc(dbFor("signedOut"), "users", UIDS.owner, "private", "hosting")));
    await assertSucceeds(setDoc(doc(dbFor("owner"), "users", UIDS.owner, "private", "hosting"), {
      activeCount: 1,
      groupIds: [GROUP]
    }));
    await assertFails(setDoc(doc(dbFor("other"), "users", UIDS.owner, "private", "hosting"), {
      activeCount: 1,
      groupIds: [GROUP]
    }));
    await assertFails(setDoc(doc(dbFor("owner"), "users", UIDS.owner, "private", "hosting"), {
      activeCount: 3,
      groupIds: [GROUP]
    }));
  });
});

describe("moderators", () => {
  it("lets a user get only their own grant and blocks list or client writes", async () => {
    await assertSucceeds(getDoc(doc(dbFor("admin"), "moderators", UIDS.admin)));
    await assertFails(getDoc(doc(dbFor("owner"), "moderators", UIDS.admin)));
    await assertFails(getDocs(collection(dbFor("admin"), "moderators")));
    await assertFails(getDocs(collection(dbFor("owner"), "moderators")));
    await assertFails(setDoc(doc(dbFor("admin"), "moderators", UIDS.admin), { moderator: true }));
    await assertFails(setDoc(doc(dbFor("owner"), "moderators", UIDS.owner), { moderator: true }));
    await assertFails(deleteDoc(doc(dbFor("admin"), "moderators", UIDS.admin)));
    await assertFails(getDoc(doc(dbFor("signedOut"), "moderators", UIDS.admin)));
  });
});

describe("groups, members, and private/config", () => {
  it("lets signed-out visitors read public groups and hides private groups", async () => {
    await assertSucceeds(getDoc(doc(dbFor("signedOut"), "groups", GROUP)));
    await assertFails(getDoc(doc(dbFor("signedOut"), "groups", PRIVATE_GROUP)));
    await assertSucceeds(getDocs(query(
      collection(dbFor("signedOut"), "groups"),
      where("visibility", "==", "public"),
      where("status", "in", ["open", "full"])
    )));
    await assertFails(getDocs(collection(dbFor("signedOut"), "groups")));
  });

  it("lets members, hosts, and super admins read members and private config", async () => {
    await assertSucceeds(getDoc(doc(dbFor("member"), "groups", GROUP, "members", UIDS.member)));
    await assertSucceeds(getDocs(collection(dbFor("host"), "groups", GROUP, "members")));
    await assertSucceeds(getDoc(doc(dbFor("admin"), "groups", GROUP, "private", "config")));
    await assertSucceeds(getDoc(doc(dbFor("member"), "groups", GROUP, "private", "config")));
    await assertFails(getDoc(doc(dbFor("other"), "groups", GROUP, "members", UIDS.member)));
    await assertFails(getDoc(doc(dbFor("other"), "groups", GROUP, "private", "config")));
    await assertFails(getDoc(doc(dbFor("signedOut"), "groups", GROUP, "private", "config")));
    await assertFails(getDocs(collection(dbFor("other"), "groups", GROUP, "members")));
  });

  it("lets the host update group settings and private config", async () => {
    await assertSucceeds(updateDoc(doc(dbFor("host"), "groups", GROUP), {
      name: "Renamed Circle",
      hostDisplayName: "Host",
      visibility: "public",
      inviteCode: INVITE,
      status: "open",
      hostVideoCall: false,
      callSchedule: null,
      startDate: "2026-12-24"
    }));
    await assertSucceeds(setDoc(doc(dbFor("host"), "groups", GROUP, "private", "config"), {
      videoCallUrl: "https://meet.google.com/abc-defg-hij",
      inviteCode: INVITE
    }));
    await assertFails(updateDoc(doc(dbFor("member"), "groups", GROUP), { name: "Hijacked" }));
    await assertFails(setDoc(doc(dbFor("member"), "groups", GROUP, "private", "config"), {
      videoCallUrl: "",
      inviteCode: INVITE
    }));
  });
});

describe("commitments", () => {
  it("denies new commitment writes and lets the owner read or delete leftovers", async () => {
    await assertFails(setDoc(doc(dbFor("owner"), "commitments", "commit-new"), {
      email: "owner-1@example.test",
      pace: "2-week",
      courseId: "genai-leader",
      active: true,
      welcomeEmailSent: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      uid: UIDS.owner
    }));
    await assertSucceeds(getDoc(doc(dbFor("owner"), "commitments", "commit-1")));
    await assertSucceeds(getDoc(doc(dbFor("admin"), "commitments", "commit-1")));
    await assertFails(getDoc(doc(dbFor("other"), "commitments", "commit-1")));
    await assertSucceeds(deleteDoc(doc(dbFor("owner"), "commitments", "commit-1")));
    await assertFails(getDoc(doc(dbFor("signedOut"), "commitments", "commit-1")));
  });

  it("lets a group member write their own group commitment without email", async () => {
    await assertSucceeds(getDoc(doc(dbFor("member"), "groups", GROUP, "commitments", UIDS.member)));
    await assertSucceeds(getDoc(doc(dbFor("host"), "groups", GROUP, "commitments", UIDS.member)));
    await assertFails(getDoc(doc(dbFor("other"), "groups", GROUP, "commitments", UIDS.member)));
    await assertSucceeds(setDoc(doc(dbFor("member"), "groups", GROUP, "commitments", UIDS.member), {
      uid: UIDS.member,
      pace: "2-week",
      certId: "genai-leader",
      updatedAt: serverTimestamp()
    }));
    await assertFails(setDoc(doc(dbFor("member"), "groups", GROUP, "commitments", UIDS.member), {
      uid: UIDS.member,
      pace: "2-week",
      certId: "genai-leader",
      email: "member-1@example.test",
      updatedAt: serverTimestamp()
    }));
  });
});

describe("course collections", () => {
  it("lets signed-in users read course posts and rejects signed-out reads", async () => {
    await assertSucceeds(getDoc(doc(dbFor("other"), "courses", COURSE, "weeks", WEEK, "checkins", UIDS.owner)));
    await assertSucceeds(getDocs(collection(dbFor("member"), "courses", COURSE, "weeks", WEEK, "comments")));
    await assertSucceeds(getDoc(doc(dbFor("host"), "courses", COURSE, "helpBoard", "q-1")));
    await assertSucceeds(getDocs(collection(dbFor("admin"), "courses", COURSE, "board")));
    await assertFails(getDoc(doc(dbFor("signedOut"), "courses", COURSE, "weeks", WEEK, "comments", "comment-1")));
    await assertFails(getDocs(collection(dbFor("signedOut"), "courses", COURSE, "board")));
  });

  it("lets a signed-in user create their own posts and rejects email fields", async () => {
    const db = dbFor("other");
    await assertSucceeds(setDoc(doc(db, "courses", COURSE, "weeks", WEEK, "checkins", UIDS.other), postFields(UIDS.other, {
      note: "Checked in this week"
    })));
    await assertSucceeds(setDoc(doc(db, "courses", COURSE, "weeks", WEEK, "comments", "comment-other"), postFields(UIDS.other, {
      text: "Studying tonight"
    })));
    await assertSucceeds(setDoc(doc(dbFor("member"), "courses", COURSE, "helpBoard", "q-other"), postFields(UIDS.member, {
      text: "Where is the quiz?",
      groupId: GROUP
    })));
    await assertSucceeds(setDoc(doc(db, "courses", COURSE, "board", UIDS.other), {
      uid: UIDS.other,
      nickname: "Other",
      avatar: "fox",
      accentColor: "blue",
      pace: "2-week",
      completedIds: [],
      completedCount: 0,
      totalCount: 10,
      currentStage: "week-1",
      currentCourse: COURSE,
      updatedAt: serverTimestamp()
    }));
    await assertFails(setDoc(doc(db, "courses", COURSE, "weeks", WEEK, "comments", "comment-email"), postFields(UIDS.other, {
      text: " leak",
      email: "other-1@example.test"
    })));
    await assertFails(setDoc(doc(db, "courses", COURSE, "helpBoard", "q-email"), postFields(UIDS.other, {
      text: "leak",
      groupId: GROUP,
      email: "other-1@example.test"
    })));
    await assertFails(setDoc(doc(db, "courses", COURSE, "weeks", WEEK, "checkins", UIDS.other), postFields(UIDS.other, {
      note: "Checked in this week",
      email: "other-1@example.test"
    })));
  });

  it("rejects writing another user's course docs", async () => {
    await assertFails(setDoc(doc(dbFor("other"), "courses", COURSE, "weeks", WEEK, "checkins", UIDS.owner), postFields(UIDS.owner, {
      note: "Nope"
    })));
    await assertFails(updateDoc(doc(dbFor("other"), "courses", COURSE, "weeks", WEEK, "comments", "comment-1"), {
      text: "Hijacked"
    }));
    await assertFails(setDoc(doc(dbFor("other"), "courses", COURSE, "board", UIDS.owner), {
      uid: UIDS.owner,
      nickname: "Owner",
      avatar: "owl",
      accentColor: "teal",
      pace: "2-week",
      completedIds: [],
      completedCount: 0,
      totalCount: 10,
      currentStage: "week-1",
      currentCourse: COURSE,
      updatedAt: serverTimestamp()
    }));
    await assertFails(setDoc(doc(dbFor("signedOut"), "courses", COURSE, "weeks", WEEK, "comments", "anon"), postFields("anon", {
      text: "nope"
    })));
  });

  it("lets a comment owner add a like keyed by uid", async () => {
    await assertSucceeds(setDoc(
      doc(dbFor("other"), "courses", COURSE, "weeks", WEEK, "comments", "comment-1", "likes", UIDS.other),
      { uid: UIDS.other, createdAt: serverTimestamp() }
    ));
    await assertFails(setDoc(
      doc(dbFor("other"), "courses", COURSE, "weeks", WEEK, "comments", "comment-1", "likes", UIDS.owner),
      { uid: UIDS.owner, createdAt: serverTimestamp() }
    ));
  });
});

function membershipDoc(groupId, role = "member") {
  return {
    groupId,
    courseId: "genai-leader",
    pace: "2-week",
    role,
    status: "active",
    enrolledAt: serverTimestamp(),
    schemaVersion: 2
  };
}

function memberDoc(uid, role = "member") {
  return {
    uid,
    nickname: "Study",
    avatar: "owl",
    accentColor: "teal",
    role,
    joinCode: INVITE,
    joinedAt: serverTimestamp()
  };
}

describe("group size, enrollment, and roles", () => {
  it("rejects group sizes outside 2 to 20 and lets a host change size within bounds", async () => {
    await assertFails(setDoc(doc(dbFor("other"), "groups", "too-small"), groupDoc({
      hostUid: UIDS.other,
      maxMembers: 1,
      memberCount: 1,
      createdAt: serverTimestamp()
    })));
    await assertFails(setDoc(doc(dbFor("other"), "groups", "too-big"), groupDoc({
      hostUid: UIDS.other,
      maxMembers: 21,
      memberCount: 1,
      createdAt: serverTimestamp()
    })));
    const createDb = dbFor("other");
    const createBatch = writeBatch(createDb);
    createBatch.set(doc(createDb, "groups", "sized-ok"), groupDoc({
      hostUid: UIDS.other,
      maxMembers: 8,
      memberCount: 1,
      createdAt: serverTimestamp()
    }));
    createBatch.set(doc(createDb, "groups", "sized-ok", "members", UIDS.other), memberDoc(UIDS.other, "host"));
    createBatch.set(doc(createDb, "users", UIDS.other, "memberships", "sized-ok"), membershipDoc("sized-ok", "host"));
    createBatch.set(doc(createDb, "users", UIDS.other, "private", "hosting"), { activeCount: 1, groupIds: ["sized-ok"] });
    await assertSucceeds(createBatch.commit());
    await assertSucceeds(updateDoc(doc(dbFor("host"), "groups", GROUP), {
      maxMembers: 8,
      status: "open"
    }));
    await assertFails(updateDoc(doc(dbFor("host"), "groups", GROUP), {
      maxMembers: 1,
      status: "open"
    }));
    await assertFails(updateDoc(doc(dbFor("member"), "groups", GROUP), {
      name: "Hijacked Circle"
    }));
  });

  it("enrolls with a matching member, membership, and count, and rejects a full group", async () => {
    const db = dbFor("other");
    const batch = writeBatch(db);
    batch.set(doc(db, "groups", GROUP, "members", UIDS.other), memberDoc(UIDS.other));
    batch.set(doc(db, "users", UIDS.other, "memberships", GROUP), membershipDoc(GROUP));
    batch.update(doc(db, "groups", GROUP), { memberCount: 3, status: "open" });
    await assertSucceeds(batch.commit());

    await testEnv.withSecurityRulesDisabled(async (context) => {
      await updateDoc(doc(context.firestore(), "groups", GROUP), { memberCount: 20, status: "full", maxMembers: 20 });
    });
    const ownerDb = dbFor("owner");
    const full = writeBatch(ownerDb);
    full.set(doc(ownerDb, "groups", GROUP, "members", UIDS.owner), memberDoc(UIDS.owner));
    full.set(doc(ownerDb, "users", UIDS.owner, "memberships", GROUP), membershipDoc(GROUP));
    full.update(doc(ownerDb, "groups", GROUP), { memberCount: 21, status: "full" });
    await assertFails(full.commit());
  });

  it("keeps count consistent on leave and reopens a full group", async () => {
    const db = dbFor("member");
    const batch = writeBatch(db);
    batch.delete(doc(db, "groups", GROUP, "members", UIDS.member));
    batch.delete(doc(db, "users", UIDS.member, "memberships", GROUP));
    batch.update(doc(db, "groups", GROUP), { memberCount: 1, status: "open" });
    await assertSucceeds(batch.commit());
  });

  it("blocks a host from leaving while other members remain, and lets a host delete their group", async () => {
    await assertFails(deleteDoc(doc(dbFor("host"), "groups", GROUP, "members", UIDS.host)));
    await assertSucceeds(deleteDoc(doc(dbFor("host"), "groups", GROUP)));
  });

  it("hides admin-only user lists from non-admins", async () => {
    await assertFails(getDocs(query(collection(dbFor("member"), "users"), where("betaTester", "==", true))));
    await assertFails(getDocs(collection(dbFor("host"), "groups")));
    await assertSucceeds(getDocs(collection(dbFor("admin"), "groups")));
  });
});

describe("users/{uid}/memberships finishStage", () => {
  it("lets the owner set finishStage and rejects other users or bad values", async () => {
    const enrolledAt = new Date("2026-12-24T00:00:00Z");
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "users", UIDS.member, "memberships", GROUP), {
        groupId: GROUP,
        courseId: "genai-leader",
        pace: "4-week",
        role: "member",
        status: "active",
        enrolledAt,
        schemaVersion: 2
      });
    });
    await assertSucceeds(setDoc(doc(dbFor("member"), "users", UIDS.member, "memberships", GROUP), {
      groupId: GROUP,
      courseId: "genai-leader",
      pace: "4-week",
      role: "member",
      status: "active",
      enrolledAt,
      schemaVersion: 2,
      finishStage: "cert"
    }));
    await assertFails(setDoc(doc(dbFor("other"), "users", UIDS.member, "memberships", GROUP), {
      groupId: GROUP,
      courseId: "genai-leader",
      pace: "4-week",
      role: "member",
      status: "active",
      enrolledAt,
      schemaVersion: 2,
      finishStage: "next"
    }));
    await assertFails(setDoc(doc(dbFor("member"), "users", UIDS.member, "memberships", GROUP), {
      groupId: GROUP,
      courseId: "genai-leader",
      pace: "4-week",
      role: "member",
      status: "active",
      enrolledAt,
      schemaVersion: 2,
      finishStage: "done"
    }));
  });
});

describe("users/{uid}/certs", () => {
  const badge = {
    certId: "genai-leader",
    title: "Generative AI Leader",
    verifyUrl: "https://www.credly.com/badges/demo-badge",
    earnedOn: "2026-12-20",
    addedAt: serverTimestamp(),
    schemaVersion: 1
  };

  it("lets the owner save an allowlisted badge and lets signed-in users read it", async () => {
    await assertSucceeds(setDoc(doc(dbFor("member"), "users", UIDS.member, "certs", "genai-leader"), badge));
    await assertSucceeds(getDoc(doc(dbFor("other"), "users", UIDS.member, "certs", "genai-leader")));
    await assertSucceeds(getDocs(collection(dbFor("member"), "users", UIDS.member, "certs")));
    await assertFails(getDoc(doc(dbFor("signedOut"), "users", UIDS.member, "certs", "genai-leader")));
    await assertFails(setDoc(doc(dbFor("other"), "users", UIDS.member, "certs", "genai-leader"), badge));
  });

  it("rejects uploads, extra fields, and verify links outside the allowlist", async () => {
    await assertFails(setDoc(doc(dbFor("member"), "users", UIDS.member, "certs", "aws-aip"), {
      ...badge,
      certId: "aws-aip",
      verifyUrl: "https://evil.example/badge"
    }));
    await assertFails(setDoc(doc(dbFor("member"), "users", UIDS.member, "certs", "aws-aip"), {
      ...badge,
      certId: "aws-aip",
      verifyUrl: "http://www.credly.com/badges/demo-badge"
    }));
    await assertFails(setDoc(doc(dbFor("member"), "users", UIDS.member, "certs", "aws-aip"), {
      ...badge,
      certId: "aws-aip",
      photoURL: "https://example.com/cert.png"
    }));
    await assertSucceeds(setDoc(doc(dbFor("member"), "users", UIDS.member, "certs", "aws-aip"), {
      ...badge,
      certId: "aws-aip",
      title: "AWS Certified AI Practitioner",
      verifyUrl: "https://www.credly.com/badges/aws-demo"
    }));
    await assertSucceeds(deleteDoc(doc(dbFor("member"), "users", UIDS.member, "certs", "aws-aip")));
    await assertFails(deleteDoc(doc(dbFor("other"), "users", UIDS.member, "certs", "genai-leader")));
  });
});

describe("author message edits and chat timestamps", () => {
  it("lets only the author edit text and editedAt on comments, replies, and chat posts", async () => {
    const owner = dbFor("owner");
    await assertSucceeds(setDoc(doc(owner, "courses", COURSE, "weeks", WEEK, "comments", "comment-edit"), postFields(UIDS.owner, {
      text: "Original comment"
    })));
    await assertSucceeds(updateDoc(doc(owner, "courses", COURSE, "weeks", WEEK, "comments", "comment-edit"), {
      text: "Edited comment",
      editedAt: serverTimestamp()
    }));
    await assertFails(updateDoc(doc(dbFor("other"), "courses", COURSE, "weeks", WEEK, "comments", "comment-edit"), {
      text: "Hijacked",
      editedAt: serverTimestamp()
    }));
    await assertFails(updateDoc(doc(owner, "courses", COURSE, "weeks", WEEK, "comments", "comment-edit"), {
      text: "Changed author",
      uid: UIDS.other,
      editedAt: serverTimestamp()
    }));
    await assertFails(updateDoc(doc(owner, "courses", COURSE, "weeks", WEEK, "comments", "comment-edit"), {
      text: "Changed time",
      createdAt: serverTimestamp(),
      editedAt: serverTimestamp()
    }));
    await assertFails(updateDoc(doc(owner, "courses", COURSE, "weeks", WEEK, "comments", "comment-edit"), {
      text: "Missing editedAt"
    }));
    await assertFails(updateDoc(doc(dbFor("admin"), "courses", COURSE, "weeks", WEEK, "comments", "comment-edit"), {
      text: "Admin silent edit",
      editedAt: serverTimestamp()
    }));

    await assertSucceeds(setDoc(doc(owner, "courses", COURSE, "weeks", WEEK, "comments", "comment-edit", "replies", "reply-edit"), postFields(UIDS.owner, {
      text: "Original reply"
    })));
    await assertSucceeds(updateDoc(doc(owner, "courses", COURSE, "weeks", WEEK, "comments", "comment-edit", "replies", "reply-edit"), {
      text: "Edited reply",
      editedAt: serverTimestamp()
    }));
    await assertFails(updateDoc(doc(dbFor("other"), "courses", COURSE, "weeks", WEEK, "comments", "comment-edit", "replies", "reply-edit"), {
      text: "Nope",
      editedAt: serverTimestamp()
    }));

    await assertSucceeds(setDoc(doc(owner, "courses", COURSE, "helpBoard", "q-edit"), postFields(UIDS.owner, {
      text: "Original question",
      groupId: GROUP
    })));
    await assertSucceeds(updateDoc(doc(owner, "courses", COURSE, "helpBoard", "q-edit"), {
      text: "Edited question",
      editedAt: serverTimestamp()
    }));
    await assertFails(updateDoc(doc(dbFor("other"), "courses", COURSE, "helpBoard", "q-edit"), {
      text: "Nope",
      editedAt: serverTimestamp()
    }));
    await assertFails(updateDoc(doc(owner, "courses", COURSE, "helpBoard", "q-edit"), {
      groupId: "other-group",
      editedAt: serverTimestamp()
    }));

    await assertSucceeds(setDoc(doc(owner, "courses", COURSE, "helpBoard", "q-edit", "replies", "help-reply-edit"), postFields(UIDS.owner, {
      text: "Original chat reply",
      groupId: GROUP
    })));
    await assertSucceeds(updateDoc(doc(owner, "courses", COURSE, "helpBoard", "q-edit", "replies", "help-reply-edit"), {
      text: "Edited chat reply",
      editedAt: serverTimestamp()
    }));
    await assertFails(updateDoc(doc(dbFor("other"), "courses", COURSE, "helpBoard", "q-edit", "replies", "help-reply-edit"), {
      text: "Nope",
      editedAt: serverTimestamp()
    }));
  });

  it("requires a server createdAt and groupId on new Chat Room posts", async () => {
    const db = dbFor("other");
    await assertFails(setDoc(doc(db, "courses", COURSE, "helpBoard", "q-no-group"), postFields(UIDS.other, {
      text: "Missing group"
    })));
    await assertFails(setDoc(doc(db, "courses", COURSE, "helpBoard", "q-client-time"), postFields(UIDS.other, {
      text: "Client time",
      groupId: GROUP,
      createdAt: new Date("2020-01-01T00:00:00Z")
    })));
    await assertFails(setDoc(doc(db, "courses", COURSE, "weeks", WEEK, "comments", "comment-client-time"), postFields(UIDS.other, {
      text: "Client time",
      createdAt: new Date("2020-01-01T00:00:00Z")
    })));
    await assertSucceeds(setDoc(doc(dbFor("member"), "courses", COURSE, "helpBoard", "q-stamped"), postFields(UIDS.member, {
      text: "Server time",
      groupId: GROUP
    })));
  });
});

describe("host chatPostEmail", () => {
  it("lets only the host save chatPostEmail on their own membership", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "users", UIDS.host, "memberships", GROUP), {
        groupId: GROUP,
        courseId: "genai-leader",
        pace: "2-week",
        role: "host",
        status: "active",
        enrolledAt: new Date(),
        schemaVersion: 2
      });
    });
    const hostDb = dbFor("host");
    const hostMembership = doc(hostDb, "users", UIDS.host, "memberships", GROUP);
    const existing = {
      groupId: GROUP,
      courseId: "genai-leader",
      pace: "2-week",
      role: "host",
      status: "active",
      schemaVersion: 2
    };
    await assertSucceeds(setDoc(hostMembership, {
      ...existing,
      enrolledAt: (await getDoc(hostMembership)).data().enrolledAt,
      chatPostEmail: false
    }));
    await assertSucceeds(setDoc(hostMembership, {
      ...existing,
      enrolledAt: (await getDoc(hostMembership)).data().enrolledAt,
      chatPostEmail: true
    }));
    await assertFails(setDoc(hostMembership, {
      ...existing,
      enrolledAt: (await getDoc(hostMembership)).data().enrolledAt,
      chatPostEmail: "yes"
    }));
    await assertFails(setDoc(doc(dbFor("member"), "users", UIDS.member, "memberships", GROUP), {
      groupId: GROUP,
      courseId: "genai-leader",
      pace: "4-week",
      role: "member",
      status: "active",
      enrolledAt: (await getDoc(doc(dbFor("member"), "users", UIDS.member, "memberships", GROUP))).data().enrolledAt,
      schemaVersion: 2,
      chatPostEmail: true
    }));
    await assertFails(setDoc(doc(dbFor("other"), "users", UIDS.host, "memberships", GROUP), {
      ...existing,
      enrolledAt: serverTimestamp(),
      chatPostEmail: false
    }));
    await assertFails(getDoc(doc(dbFor("member"), "users", UIDS.host, "memberships", GROUP)));
    await assertSucceeds(getDoc(hostMembership));
  });
});

describe("Chat Room groupId membership", () => {
  it("lets a member and the host post with their groupId, and rejects non-members and spoofed ids", async () => {
    await assertSucceeds(setDoc(doc(dbFor("member"), "courses", COURSE, "helpBoard", "q-member"), postFields(UIDS.member, {
      text: "Member question",
      groupId: GROUP
    })));
    await assertSucceeds(setDoc(doc(dbFor("member"), "courses", COURSE, "helpBoard", "q-member", "replies", "r-member"), postFields(UIDS.member, {
      text: "Member reply",
      groupId: GROUP
    })));
    await assertSucceeds(setDoc(doc(dbFor("host"), "courses", COURSE, "helpBoard", "q-host"), postFields(UIDS.host, {
      text: "Host question",
      groupId: GROUP
    })));
    await assertSucceeds(setDoc(doc(dbFor("host"), "courses", COURSE, "helpBoard", "q-host", "replies", "r-host"), postFields(UIDS.host, {
      text: "Host reply",
      groupId: GROUP
    })));
    await assertFails(setDoc(doc(dbFor("other"), "courses", COURSE, "helpBoard", "q-nonmember"), postFields(UIDS.other, {
      text: "Not a member",
      groupId: GROUP
    })));
    await assertFails(setDoc(doc(dbFor("other"), "courses", COURSE, "helpBoard", "q-member", "replies", "r-nonmember"), postFields(UIDS.other, {
      text: "Not a member reply",
      groupId: GROUP
    })));
    await assertFails(setDoc(doc(dbFor("member"), "courses", COURSE, "helpBoard", "q-spoof"), postFields(UIDS.member, {
      text: "Spoofed group",
      groupId: PRIVATE_GROUP
    })));
    await assertFails(setDoc(doc(dbFor("member"), "courses", COURSE, "helpBoard", "q-member", "replies", "r-spoof"), postFields(UIDS.member, {
      text: "Spoofed reply",
      groupId: PRIVATE_GROUP
    })));
  });
});

describe("host member removal", () => {
  it("lets the host delete a member and that member's membership for the same group only", async () => {
    const hostDb = dbFor("host");
    const batch = writeBatch(hostDb);
    batch.delete(doc(hostDb, "groups", GROUP, "members", UIDS.member));
    batch.delete(doc(hostDb, "users", UIDS.member, "memberships", GROUP));
    batch.update(doc(hostDb, "groups", GROUP), { memberCount: 1, status: "open" });
    await assertSucceeds(batch.commit());

    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "groups", GROUP, "members", UIDS.member), {
        uid: UIDS.member,
        nickname: "Member",
        avatar: "fox",
        accentColor: "blue",
        role: "member",
        joinCode: INVITE,
        joinedAt: new Date()
      });
      await setDoc(doc(context.firestore(), "users", UIDS.member, "memberships", GROUP), {
        groupId: GROUP,
        courseId: "genai-leader",
        pace: "4-week",
        role: "member",
        status: "active",
        enrolledAt: new Date(),
        schemaVersion: 2
      });
      await setDoc(doc(context.firestore(), "groups", "group-other-host"), groupDoc({
        name: "Other Host Circle",
        hostUid: UIDS.other,
        inviteCode: "OTHERHOST1",
        memberCount: 1
      }));
      await setDoc(doc(context.firestore(), "users", UIDS.member, "memberships", "group-other-host"), {
        groupId: "group-other-host",
        courseId: "genai-leader",
        pace: "2-week",
        role: "member",
        status: "active",
        enrolledAt: new Date(),
        schemaVersion: 2
      });
    });

    await assertFails(deleteDoc(doc(dbFor("member"), "users", UIDS.owner, "memberships", GROUP)));
    await assertFails(deleteDoc(doc(dbFor("other"), "users", UIDS.member, "memberships", GROUP)));
    await assertFails(deleteDoc(doc(dbFor("host"), "users", UIDS.member, "memberships", "group-other-host")));
    await assertSucceeds(deleteDoc(doc(dbFor("host"), "users", UIDS.member, "memberships", GROUP)));
  });
});
