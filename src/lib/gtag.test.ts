import { describe, expect, it } from "vitest";
import { UI_VARIANT } from "./gtag";

describe("ui_variant", () => {
  it("is always v2 on the ui-rework branch (main is v1)", () => {
    expect(UI_VARIANT).toBe("v2");
  });
});
