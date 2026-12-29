import assert from "node:assert/strict";
import { describe, it } from "node:test";
import vm from "node:vm";
import { readRepo as read } from "./repo-path.mjs";

function loadGroupsRuntime() {
  const context = { window: {}, globalThis: {}, Intl, URL, URLSearchParams, crypto: { getRandomValues(bytes) { for (let i = 0; i < bytes.length; i += 1) bytes[i] = i + 3; return bytes; } } };
  context.window = context;
  context.globalThis = context;
  vm.runInNewContext(read("js/cert-catalog.js"), context);
  vm.runInNewContext(read("js/groups.js"), context);
  return context;
}

describe("Preset certification catalog and group plans", () => {
  it("lists only preset certs across the official free learning platforms", () => {
    const { CertCatalog } = loadGroupsRuntime();
    const ids = CertCatalog.certIds();
    assert.equal(ids.includes("genai-leader"), true);
    assert.equal(ids.includes("aws-saa"), true);
    assert.equal(ids.includes("azure-az500"), true);
    assert.equal(ids.includes("anthropic-api-mcp"), true);
    assert.equal(ids.includes("openai-build-ai"), true);
    assert.equal(ids.includes("xai-agents-foundations"), true);
    assert.equal(ids.includes("hf-mcp"), true);
    assert.equal(CertCatalog.isValidCertId("custom-cert"), false);
    assert.equal(CertCatalog.PROVIDERS.find((item) => item.id === "google-cloud").platformUrl, "https://www.cloudskillsboost.google/");
    assert.equal(CertCatalog.PROVIDERS.find((item) => item.id === "aws").platformUrl, "https://skillbuilder.aws/");
    assert.equal(CertCatalog.PROVIDERS.find((item) => item.id === "azure").platformUrl, "https://learn.microsoft.com/en-us/training/");
    assert.equal(CertCatalog.PROVIDERS.find((item) => item.id === "anthropic").platformUrl, "https://academy.claude.com/");
    assert.equal(CertCatalog.PROVIDERS.find((item) => item.id === "openai").platformUrl, "https://academy.openai.com/");
    assert.equal(CertCatalog.PROVIDERS.find((item) => item.id === "xai").platformUrl, "https://learn.grok.com/catalog");
    assert.equal(CertCatalog.PROVIDERS.find((item) => item.id === "huggingface").platformUrl, "https://huggingface.co/learn");
    assert.equal(CertCatalog.getCert("genai-leader").paces.join(","), "2-week,4-week");
    assert.equal(CertCatalog.getCert("gcp-ace").paces.join(","), "4-week,6-week");
    assert.equal(CertCatalog.getCert("gcp-pcse").paces.join(","), "6-week,8-week,12-week");
  });

  it("builds a 90-day plan with 12 weekly blocks", () => {
    const { CertCatalog } = loadGroupsRuntime();
    const plan = CertCatalog.buildStudyPlan({
      certId: "aws-scs",
      paceId: "12-week",
      startDate: "2026-12-24",
      hostVideoCall: false,
      groupName: "Cloud Security Circle"
    });
    assert.equal(plan.pace.days, 90);
    assert.equal(plan.weeks.length, 12);
    assert.equal(plan.calendarWeeks.length, 12);
    assert.equal(plan.weeks[0].label, "Week 1");
    assert.equal(plan.weeks[11].label, "Week 12");
    assert.match(CertCatalog.planText(plan), /90-Day Pace/);
    assert.match(CertCatalog.planText(plan), /async-only/);
  });

  it("includes biweekly Sunday calls in ICS only when the host opted in", () => {
    const { CertCatalog } = loadGroupsRuntime();
    const optedIn = CertCatalog.buildStudyPlan({
      certId: "genai-leader",
      paceId: "4-week",
      startDate: "2026-12-24",
      hostVideoCall: true,
      callSchedule: { weekday: "sunday", intervalWeeks: 2, time: "18:00", timezone: "America/New_York" },
      groupName: "Group One"
    });
    const optedOut = CertCatalog.buildStudyPlan({
      certId: "genai-leader",
      paceId: "4-week",
      startDate: "2026-12-24",
      hostVideoCall: false,
      groupName: "Group One"
    });
    const icsIn = CertCatalog.planIcs(optedIn);
    const icsOut = CertCatalog.planIcs(optedOut);
    assert.ok(optedIn.callDates.length >= 2);
    assert.equal(optedOut.callDates.length, 0);
    assert.match(icsIn, /Sunday video call/);
    assert.doesNotMatch(icsOut, /Sunday video call/);
    assert.match(icsIn, /BEGIN:VCALENDAR/);
    assert.equal(icsIn.includes("Week 1"), true);
  });

  it("accepts only https Zoom, Meet, or Teams meeting URLs", () => {
    const { CertCatalog } = loadGroupsRuntime();
    assert.equal(CertCatalog.validateMeetingUrl("https://meet.google.com/abc-defg-hij").ok, true);
    assert.equal(CertCatalog.validateMeetingUrl("https://zoom.us/j/123456789").ok, true);
    assert.equal(CertCatalog.validateMeetingUrl("https://company.zoom.us/j/123456789").ok, true);
    assert.equal(CertCatalog.validateMeetingUrl("https://teams.microsoft.com/l/meetup-join/xyz").ok, true);
    assert.equal(CertCatalog.validateMeetingUrl("https://teams.live.com/meet/123").ok, true);
    assert.equal(CertCatalog.validateMeetingUrl("http://meet.google.com/abc-defg-hij").ok, false);
    assert.equal(CertCatalog.validateMeetingUrl("javascript:alert(1)").ok, false);
    assert.equal(CertCatalog.validateMeetingUrl("https://example.com/meet").ok, false);
    assert.equal(CertCatalog.validateMeetingUrl("https://evilzoom.us/j/1").ok, false);
  });
});

describe("Group membership cap and invite helpers", () => {
  it("enforces per-group size from 2 to 20 and the hosted-group limit", () => {
    const { StudyGroups } = loadGroupsRuntime();
    assert.equal(StudyGroups.MAX_MEMBERS, 20);
    assert.equal(StudyGroups.MIN_MEMBERS, 2);
    assert.equal(StudyGroups.canJoinGroup({ maxMembers: 20, memberCount: 19, status: "open" }).ok, true);
    assert.equal(StudyGroups.canJoinGroup({ maxMembers: 8, memberCount: 8, status: "open" }).ok, false);
    assert.equal(StudyGroups.canJoinGroup({ maxMembers: 20, memberCount: 20, status: "full" }).reason, "full");
    assert.equal(StudyGroups.nextMemberCount(7, 1, 8).memberCount, 8);
    assert.equal(StudyGroups.nextMemberCount(7, 1, 8).status, "full");
    assert.equal(StudyGroups.nextMemberCount(8, 1, 8).ok, false);
    assert.equal(StudyGroups.nextMemberCount(1, -1, 8).memberCount, 0);
    assert.equal(StudyGroups.canSetMaxMembers(4, 6).ok, false);
    assert.equal(StudyGroups.canSetMaxMembers(6, 6).status, "full");
    assert.equal(StudyGroups.canHostAnother(1, false), true);
    assert.equal(StudyGroups.canHostAnother(2, false), false);
    assert.equal(StudyGroups.canHostAnother(2, true), true);
    assert.equal(StudyGroups.spotsLabel({ memberCount: 14, maxMembers: 20 }), "14 of 20 enrolled");
    assert.equal(StudyGroups.enrolledLabel({ memberCount: 3, maxMembers: 8 }), "3 of 8 enrolled");
  });

  it("keeps public summaries free of meeting links and member lists", () => {
    const { StudyGroups } = loadGroupsRuntime();
    const summary = StudyGroups.publicSummary({
      id: "demo-group",
      name: "Azure Study Circle",
      certId: "azure-ai900",
      provider: "Microsoft Azure",
      visibility: "public",
      hostDisplayName: "Host",
      memberCount: 4,
      maxMembers: 12,
      hostVideoCall: true,
      videoCallUrl: "https://meet.google.com/secret-link",
      members: [{ uid: "abc" }],
      status: "open"
    });
    assert.equal(summary.videoCallUrl, undefined);
    assert.equal(summary.members, undefined);
    assert.equal(summary.spotsLabel, "4 of 12 enrolled");
    assert.equal(StudyGroups.publicSummary({ visibility: "private", name: "Hidden" }), null);
    const filtered = StudyGroups.filterPublicGroups([
      { visibility: "public", status: "open", name: "Open AWS", provider: "AWS", certId: "aws-aip", memberCount: 3, hostDisplayName: "Host" },
      { visibility: "private", status: "open", name: "Secret", provider: "AWS", certId: "aws-aip", memberCount: 3, hostDisplayName: "Host" }
    ], { provider: "AWS" });
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].name, "Open AWS");
  });

  it("labels the flagship group for the top-bar switcher", () => {
    const { StudyGroups } = loadGroupsRuntime();
    assert.equal(StudyGroups.switcherLabel(StudyGroups.flagshipPreview("Host")), "Group #1 · Generative AI Leader");
    assert.equal(StudyGroups.hostLabel(StudyGroups.flagshipPreview("Host")), "Host");
    assert.equal(StudyGroups.hostLabel({ hostDisplayName: "Bee" }), "Host Bee");
    assert.equal(
      StudyGroups.switcherLabel({ id: "aws-circle", name: "Cloud Circle", certId: "aws-saa" }),
      "Cloud Circle · AWS Certified Solutions Architect – Associate"
    );
  });

  it("parses invite links and rejects custom certs or bad names", () => {
    const { StudyGroups } = loadGroupsRuntime();
    const invite = StudyGroups.parseInviteSearch("?group=genai-leader&code=ABCD1234EF");
    assert.equal(invite.groupId, "genai-leader");
    assert.equal(invite.code, "ABCD1234EF");
    assert.equal(StudyGroups.validInviteCode(StudyGroups.generateInviteCode()), true);
    assert.equal(StudyGroups.validateCreateInput({
      name: "AI",
      certId: "genai-leader",
      startDate: "2026-12-24",
      visibility: "public"
    }).ok, false);
    assert.equal(StudyGroups.validateCreateInput({
      name: "Leader Circle",
      certId: "not-a-cert",
      startDate: "2026-12-24",
      visibility: "public"
    }).reason, "cert");
    assert.equal(StudyGroups.validateCreateInput({
      name: "Leader Circle",
      certId: "genai-leader",
      startDate: "2026-12-24",
      visibility: "public",
      hostVideoCall: true,
      callSchedule: { weekday: "sunday", intervalWeeks: 2, time: "18:00", timezone: "America/New_York" },
      videoCallUrl: "https://zoom.us/j/555"
    }, { activeHostedCount: 0 }).ok, true);
    assert.equal(StudyGroups.validateCreateInput({
      name: "Leader Circle",
      certId: "genai-leader",
      startDate: "2026-12-24",
      visibility: "public",
      maxMembers: 1
    }).reason, "maxMembers");
    assert.equal(StudyGroups.validateCreateInput({
      name: "Leader Circle",
      certId: "genai-leader",
      startDate: "2026-12-24",
      visibility: "public",
      maxMembers: 8
    }, { activeHostedCount: 0 }).value.maxMembers, 8);
  });
});

describe("Firestore multi-group rule invariants", () => {
  const rules = read("firestore.rules");

  it("isolates Super Admin, host, and member roles", () => {
    assert.match(rules, /function isSuperAdmin\(\)/);
    assert.match(rules, /function isGroupHost\(groupId\)/);
    assert.match(rules, /function isGroupMember\(groupId\)/);
    assert.match(rules, /function isModerator\(\)/);
    assert.match(rules, /get\(moderatorPath\(\)\)\.data\.role == 'superAdmin'/);
    assert.match(rules, /exists\(moderatorPath\(\)\)/);
    assert.match(rules, /match \/groups\/\{groupId\}/);
    assert.match(rules, /match \/members\/\{uid\}/);
    assert.match(rules, /match \/private\/\{docId\}/);
    assert.match(rules, /match \/inviteCodes\/\{code\}/);
    assert.match(rules, /allow list: if false;/);
  });

  it("keeps private groups, rosters, and meeting links off public reads", () => {
    assert.match(rules, /resource\.data\.visibility == 'public'/);
    assert.match(rules, /allow get: if isSuperAdmin\(\)/);
    assert.match(rules, /isGroupMember\(groupId\) \|\| isGroupHost\(groupId\) \|\| isSuperAdmin\(\)/);
    assert.match(rules, /validVideoCallUrl/);
    assert.match(rules, /!\('videoCallUrl' in request\.resource\.data\)/);
    assert.match(rules, /meet\\\\\.google\\\\\.com|meet\\.google\\.com/);
    assert.match(rules, /zoom\\\\\.us|zoom\\.us/);
    assert.match(rules, /teams\\\\\.microsoft\\\\\.com|teams\\.microsoft\\.com/);
  });

  it("enforces verified email, preset certs, and the 20-person cap in rules", () => {
    assert.match(rules, /function verifiedEmail\(\)/);
    assert.match(rules, /request\.auth\.token\.email_verified == true/);
    assert.match(rules, /function validCertId\(value\)/);
    assert.match(rules, /'genai-leader'/);
    assert.match(rules, /'hf-mcp'/);
    assert.match(rules, /function validMaxMembers\(value\)/);
    assert.match(rules, /value >= 2 && value <= 20/);
    assert.match(rules, /request\.resource\.data\.memberCount == resource\.data\.memberCount \+ 1/);
    assert.match(rules, /request\.resource\.data\.memberCount <= groupCap\(resource\.data\)/);
    assert.match(rules, /existsAfter\(memberPath\(groupId, request\.auth\.uid\)\)/);
    assert.match(rules, /existsAfter\(membershipPath\(request\.auth\.uid, groupId\)\)/);
    assert.match(rules, /validGroupName/);
    assert.match(rules, /value\.size\(\) >= 3 && value\.size\(\) <= 80/);
    assert.match(rules, /activeCount <= 2/);
    assert.doesNotMatch(rules, /custom-cert/);
  });
});
