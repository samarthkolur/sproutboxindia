export const GA_MEASUREMENT_ID =
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "G-3S2T96R14P";

// Which UI this build is, for the A/B test against the ui-rework branch
// ("v2"). Sent as a GA4 user property on every page view; register
// ui_variant as a user-scoped custom dimension to compare the two.
// Fixed on purpose, not read from the environment: Vercel env vars can be
// shared across branches, and main must always report itself as v1.
export const UI_VARIANT = "v1";

// The inline GA4 bootstrap. ui_variant is set before config, so the first
// page view already carries it.
export function gaInitScript() {
  return `
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('set', 'user_properties', { ui_variant: '${UI_VARIANT}' });
    gtag('config', '${GA_MEASUREMENT_ID}', {
      page_path: window.location.pathname,
      send_page_view: true,
    });
  `;
}

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag: (...args: unknown[]) => void;
  }
}

export function pageview(url: string) {
  if (typeof window === "undefined" || !window.gtag) return;
  window.gtag("config", GA_MEASUREMENT_ID, { page_path: url });
}

type GtagEventParams = Record<string, string | number | boolean | undefined>;

export function event(name: string, params?: GtagEventParams) {
  if (typeof window === "undefined" || !window.gtag) return;
  window.gtag("event", name, params);
}

// Used by A/B experiments: tags all later events with the visitor's
// variants (exp_<experiment> = <variant>). Register each exp_* key as a
// user-scoped custom dimension in GA4 Admin to see it in reports.
export function setUserProperties(props: Record<string, string>) {
  if (typeof window === "undefined" || !window.gtag) return;
  window.gtag("set", "user_properties", props);
}

// Maps to the assignment's Acquisition KPI category (Active Certified
// Growers / restaurant partner count) — fired once a registration
// actually completes, not on form start.
export function trackSignUp(method: "grower" | "restaurant", params?: GtagEventParams) {
  event("sign_up", { method, ...params });
}

// Maps to the assignment's Revenue/MRR KPI category — GA4's recommended
// ecommerce event so it shows up in built-in Monetization reports.
export function trackPurchase(params: {
  transactionId: string;
  value: number;
  cropType: string;
  quantityKg: number;
}) {
  event("purchase", {
    currency: "INR",
    transaction_id: params.transactionId,
    value: params.value,
    item_name: params.cropType,
    quantity: params.quantityKg,
  });
}

// Maps to the assignment's Engagement KPI category (grower activity
// feeding Grower Acceptance Rate / task completion as a proxy — there
// is no explicit accept/reject step in the product yet, so this tracks
// what actually exists: check-in submission and pickup requests).
export function trackGrowerEngagement(
  action: "checkin_submitted" | "pickup_requested",
  params?: GtagEventParams
) {
  event(action, params);
}
