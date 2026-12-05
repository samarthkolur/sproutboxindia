import { assignVariant } from "./assign";
import type { Experiment } from "./config";

/* ────────────────────────────────────────────────────────────
   Whole-site UI A/B test: this deployment (main, ui_variant=v1)
   against the redesigned ui-rework deployment (ui_variant=v2).

   It is not in the EXPERIMENTS registry on purpose: visitors in
   the v2 bucket are redirected to the other deployment before any
   page renders here, so this site's exposure events would only
   ever see the control half. Compare the two with the GA4 user
   property `ui_variant` instead (see EXPERIMENTS.md).

   status works like the registry: "running" splits by weight,
   "paused"/"draft" keeps everyone here, "concluded" sends
   everyone to `winner`.
   ──────────────────────────────────────────────────────────── */
export const UI_SPLIT: Experiment = {
  key: "ui_version",
  description: "Whole site: current UI (main) vs redesigned UI (ui-rework branch)",
  status: "running",
  variants: [
    { key: "v1", weight: 0.5 },
    { key: "v2", weight: 0.5 },
  ],
  primaryMetric: "sign_up",
  area: "whole_site",
};

/** Stable address of the ui-rework branch deployment. */
export const UI_V2_URL =
  process.env.UI_V2_URL || "https://sproutboxindia-git-ui-rework-samarthkolurs-projects.vercel.app";

/** Entry pages where a visitor can be sent to v2. Dashboards are left alone. */
function isEntryPage(pathname: string) {
  return (
    pathname === "/" ||
    pathname === "/about" ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/join" ||
    pathname.startsWith("/join/")
  );
}

/**
 * Where this request should go for the UI split: a full URL on the v2
 * deployment, or null to stay here. Bots stay (search engines index one
 * site), signed-in visitors stay (their session lives on this domain), and
 * the same visitor id always lands in the same bucket.
 */
export function uiSplitTarget(opts: {
  visitorId: string;
  pathname: string;
  search: string;
  isBot: boolean;
  isLoggedIn: boolean;
  /** QA override, e.g. "v1" or "v2" (from ?sb_force=ui_version:v2). */
  forced?: string;
  experiment?: Experiment;
  v2Url?: string;
}): string | null {
  const exp = opts.experiment ?? UI_SPLIT;
  if (opts.isBot || opts.isLoggedIn || !isEntryPage(opts.pathname)) return null;
  // A login page reached by being bounced from a protected page
  // (?callbackUrl=...) stays here. Moving it across deployments, which keep
  // separate sessions, is how a redirect loop between the two sites starts.
  if (new URLSearchParams(opts.search).has("callbackUrl")) return null;

  const known = exp.variants.some((v) => v.key === opts.forced);
  const variant = known ? opts.forced : assignVariant(exp, opts.visitorId);
  if (variant !== "v2") return null;

  const base = (opts.v2Url ?? UI_V2_URL).replace(/\/+$/, "");
  return `${base}${opts.pathname}${opts.search}`;
}

/** Reads "ui_version:v2" out of a QA override string such as "hero_headline:b,ui_version:v2". */
export function forcedUiVariant(raw: string | null | undefined): string | undefined {
  for (const pair of (raw ?? "").split(",")) {
    const [key, variant] = pair.split(":").map((s) => s?.trim());
    if (key === UI_SPLIT.key && variant) return variant;
  }
  return undefined;
}
