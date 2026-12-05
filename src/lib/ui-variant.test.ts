import { test } from "node:test";
import assert from "node:assert/strict";
import { UI_VARIANT, gaInitScript } from "./gtag";

// main is the control in the UI A/B test; the ui-rework branch sends "v2".
test("this build is ui_variant v1 by default", () => {
  assert.equal(UI_VARIANT, "v1");
});

test("ui_variant is set before config, so the first page view carries it", () => {
  const script = gaInitScript();
  const set = script.indexOf("gtag('set', 'user_properties', { ui_variant: 'v1' })");
  assert.ok(set > -1, "ui_variant is not set");
  assert.ok(set < script.indexOf("gtag('config'"), "ui_variant must come before config");
});
