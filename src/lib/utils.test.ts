import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("keeps the custom text-micro size next to a text colour", () => {
    expect(cn("text-micro font-medium", "text-good")).toBe("text-micro font-medium text-good");
  });

  it("still lets a later size replace text-micro", () => {
    expect(cn("text-micro", "text-sm")).toBe("text-sm");
  });

  it("treats the custom radii and shadows as their own groups", () => {
    expect(cn("rounded-tile", "rounded-full")).toBe("rounded-full");
    expect(cn("shadow-panel", "shadow-pop")).toBe("shadow-pop");
    expect(cn("shadow-panel", "text-ink")).toBe("shadow-panel text-ink");
  });
});
