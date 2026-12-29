import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readRepo as read } from "./repo-path.mjs";

describe("Weekly plan emails", () => {
  it("replaces web plan download and calendar export with an honest email switch", () => {
    const html = read("index.html");
    const platform = read("js/platform.js");
    const pace = read("js/pace.js");
    const groupsUi = read("js/groups-ui.js");
    const catalog = read("js/cert-catalog.js");
    const rules = read("firestore.rules");
    const privacy = read("privacy.html");
    const dataMap = read("docs/data-map.md");
    assert.doesNotMatch(html, /Download plan|Add to calendar|download-txt|download-ics/);
    assert.doesNotMatch(groupsUi, /Download plan|Add to calendar|download-plan|download-ics|planIcs/);
    assert.doesNotMatch(pace, /download-txt|download-ics|planIcs|downloadTxt|downloadIcs/);
    assert.doesNotMatch(catalog, /planIcs|BEGIN:VCALENDAR/);
    assert.match(html, /Weekly plan emails/);
    assert.match(html, /Get your plan for the week in your inbox every Sunday\. Emails start soon\./);
    assert.match(html, /data-platform="toggle-weekly-plan-email"/);
    assert.match(html, /role="switch"/);
    assert.match(html, /aria-checked="false"/);
    assert.match(platform, /weeklyPlanEmail/);
    assert.match(platform, /weeklyPlanEmailUpdatedAt/);
    assert.match(platform, /Emails start soon/);
    assert.doesNotMatch(platform, /weekly plan emails are live|emails are on their way/i);
    assert.match(rules, /weeklyPlanEmail is bool/);
    assert.match(rules, /validOptionalWeeklyPlanEmail/);
    assert.match(privacy, /Weekly plan emails start soon/);
    assert.match(dataMap, /weeklyPlanEmail/);
    assert.match(read("docs/governance.md"), /weeklyPlanEmail/);
    assert.match(html, /data-pace-action="copy-plan"/);
  });
});
