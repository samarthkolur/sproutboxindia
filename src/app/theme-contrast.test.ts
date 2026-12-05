import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Reads the real token values from globals.css so a later colour tweak that
// breaks 4.5:1 for small text fails here instead of in an audit.
const css = readFileSync(path.join(__dirname, "globals.css"), "utf8");

type RGB = [number, number, number];

function block(selector: string) {
  const start = css.indexOf(selector);
  return css.slice(start, css.indexOf("}", start));
}

function tokens(selector: string): Record<string, RGB> {
  const out: Record<string, RGB> = {};
  for (const m of Array.from(block(selector).matchAll(/--c-([a-z-]+):\s*(\d+) (\d+) (\d+);/g))) {
    out[m[1]] = [Number(m[2]), Number(m[3]), Number(m[4])];
  }
  return out;
}

function luminance([r, g, b]: RGB) {
  const f = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrast(a: RGB, b: RGB) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const blend = (fg: RGB, bg: RGB, alpha: number) => fg.map((v, i) => v * alpha + bg[i] * (1 - alpha)) as RGB;

const themes = [
  // Panels are translucent: check them over the plain canvas and over the glow corner.
  { name: "light", t: tokens(':root[data-theme="light"]'), panelAlpha: 0.55, glowAlpha: 0.55 },
  { name: "dark", t: tokens(':root[data-theme="dark"]'), panelAlpha: 0.6, glowAlpha: 0.8 },
];

describe.each(themes)("$name theme contrast", ({ t, panelAlpha, glowAlpha }) => {
  const glowCanvas = blend(t["canvas-glow"], t.canvas, glowAlpha);
  const panels = [blend(t.panel, t.canvas, panelAlpha), blend(t.panel, glowCanvas, panelAlpha)];

  it("muted text is at least 4.5:1 on panels, insets and watch tiles", () => {
    for (const bg of [...panels, t.inset, t["watch-soft"], t["panel-solid"]]) {
      expect(contrast(t["ink-muted"], bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("status chip text is at least 4.5:1 on its tint", () => {
    expect(contrast(t.watch, t["watch-soft"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t.good, t["good-soft"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t.risk, t["risk-soft"])).toBeGreaterThanOrEqual(4.5);
  });

  it("text on the solid accent and on risk fills is at least 4.5:1", () => {
    expect(contrast(t["brand-ink"], t.brand)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t["on-color"], t.risk)).toBeGreaterThanOrEqual(4.5);
  });
});
