import { test } from "node:test";
import assert from "node:assert/strict";
import { UI_SPLIT, forcedUiVariant, uiSplitTarget } from "./ui-split";

const V2 = "https://v2.example.app";
const base = { pathname: "/", search: "", isBot: false, isLoggedIn: false, v2Url: V2 };
const ids = Array.from({ length: 10000 }, (_, i) => `visitor-${i}`);

test("splits new visitors roughly 50/50", () => {
  const sent = ids.filter((visitorId) => uiSplitTarget({ ...base, visitorId })).length;
  assert.ok(sent > 4800 && sent < 5200, `${sent} of 10000 sent to v2`);
});

test("the same visitor always lands on the same side", () => {
  for (const visitorId of ids.slice(0, 200)) {
    assert.equal(uiSplitTarget({ ...base, visitorId }), uiSplitTarget({ ...base, visitorId }));
  }
});

test("keeps the page and query when sending to v2", () => {
  const visitorId = ids.find((id) => uiSplitTarget({ ...base, visitorId: id }))!;
  assert.equal(
    uiSplitTarget({ ...base, visitorId, pathname: "/join/grower", search: "?utm_source=wa" }),
    `${V2}/join/grower?utm_source=wa`
  );
  assert.equal(uiSplitTarget({ ...base, visitorId, v2Url: `${V2}/` }), `${V2}/`);
});

test("bots, signed-in visitors and dashboard pages always stay", () => {
  const visitorId = ids.find((id) => uiSplitTarget({ ...base, visitorId: id }))!;
  assert.equal(uiSplitTarget({ ...base, visitorId, isBot: true }), null);
  assert.equal(uiSplitTarget({ ...base, visitorId, isLoggedIn: true }), null);
  for (const pathname of ["/grower/dashboard", "/restaurant/orders", "/admin/qc", "/api/auth/session"]) {
    assert.equal(uiSplitTarget({ ...base, visitorId, pathname }), null, pathname);
  }
});

test("entry pages are all eligible", () => {
  const visitorId = ids.find((id) => uiSplitTarget({ ...base, visitorId: id }))!;
  for (const pathname of ["/", "/about", "/login", "/register", "/join", "/join/restaurant"]) {
    assert.notEqual(uiSplitTarget({ ...base, visitorId, pathname }), null, pathname);
  }
});

test("a QA override wins over the bucket; unknown values are ignored", () => {
  const stays = ids.find((id) => !uiSplitTarget({ ...base, visitorId: id }))!;
  const goes = ids.find((id) => uiSplitTarget({ ...base, visitorId: id }))!;
  assert.equal(uiSplitTarget({ ...base, visitorId: stays, forced: "v2" }), `${V2}/`);
  assert.equal(uiSplitTarget({ ...base, visitorId: goes, forced: "v1" }), null);
  assert.equal(uiSplitTarget({ ...base, visitorId: stays, forced: "zzz" }), null);
  assert.equal(forcedUiVariant("hero_headline:b,ui_version:v2"), "v2");
  assert.equal(forcedUiVariant("hero_headline:b"), undefined);
  assert.equal(forcedUiVariant(null), undefined);
});

test("paused keeps everyone here; concluded sends everyone to the winner", () => {
  const paused = { ...UI_SPLIT, status: "paused" as const };
  assert.ok(ids.slice(0, 500).every((visitorId) => uiSplitTarget({ ...base, visitorId, experiment: paused }) === null));
  const v2Won = { ...UI_SPLIT, status: "concluded" as const, winner: "v2" };
  assert.ok(ids.slice(0, 500).every((visitorId) => uiSplitTarget({ ...base, visitorId, experiment: v2Won }) !== null));
});

test("the split is configured 50/50 and running", () => {
  assert.equal(UI_SPLIT.status, "running");
  assert.deepEqual(UI_SPLIT.variants.map((v) => [v.key, v.weight]), [["v1", 0.5], ["v2", 0.5]]);
});

test("a login reached from a protected page (callbackUrl) is never moved, so the sites can't loop", () => {
  const visitorId = ids.find((id) => uiSplitTarget({ ...base, visitorId: id }))!;
  assert.equal(uiSplitTarget({ ...base, visitorId, pathname: "/login", search: "?callbackUrl=%2Fadmin%2Fdashboard" }), null);
  assert.notEqual(uiSplitTarget({ ...base, visitorId, pathname: "/login", search: "" }), null);
});
