# UI Rework — Checklist and Page Plans

Branch: `ui-rework` (cut from `main` @ `8383706`). `main` keeps the current UI as the A/B control.
Design direction: `DESIGN_SPEC.md` (Section 11 is the combined direction used here).

**Scope (decided):** restyle every page, fix dead ends, and add the new flows listed in Section 5.

Work top to bottom. Tick a box only when the page is built, checked at 375 / 768 / 1280px, in
English, Kannada and Hindi (the DOM translator makes strings much longer), and in light and dark.

Total: **36 `page.tsx` files** = the 35 existing pages (7 public/auth, 7 restaurant, 6 grower,
15 admin; one of them, `/restaurant/order/[orderId]`, becomes a redirect with no UI) plus 1 new page
(`/admin/restaurants/[restaurantId]`).

---

## Verdelo principles (cited as V1–V6 in every page plan)

| Code | Principle | In practice |
|---|---|---|
| **V1** | One accent, solid | Active/primary = one solid fill (mint on dark, charcoal on light). Everything else is a tinted neutral |
| **V2** | Explain every number in words | A caption under each figure and a one-sentence page subtitle ("2 trays need a check-in today") |
| **V3** | Depth, not flatness | Gradient canvas + tinted translucent panels, built with CSS gradients, no images |
| **V4** | Charts are the content | Range pills, ghost bar tracks, area fills, tooltips, direct value labels |
| **V5** | Controls live next to what they change | Range pills on the chart, row-level actions, toggles beside their setting |
| **V6** | The sidebar carries state | Count badges + a pinned "next action" card show what needs attention without opening a page |

**G** = Grovia patterns (pill filters with counts, People-style table, bento panels, big light numerals, dark inset checklist card, ring dial).

Plan format per page: **Layout** · **Verdelo** (principles applied) · **Fix** · **New** (new flow) · **Data**.

## Shell (every dashboard page)

- **Sidebar 240px** (collapsible): logo tile + workspace subtitle (admin: cluster, restaurant: business name, grower: city); nav with icons + **count badges (V6)**; pinned next-action card; user chip with menu (sign out). Admin nav is grouped: Overview · Pipeline (Demand → Allocations → Dispatch → QC Review → Payouts, numbered because it is a real sequence) · Network (Growers, Restaurants, Hubs, Deliveries) · Insights (Analytics, KPIs).
- **Top bar:** ⌘K search pill (pages in v1), the portal's primary "+" action, **theme toggle, language toggle (there is no language switch on mobile today)**, bell with unread dot (uses `/api/notifications`), avatar.
- **Mobile:** floating bottom dock replaces the hamburger; restaurants and admin get one too.
- Replace the blocking `GlobalLoadingIndicator` overlay with a thin top progress bar + skeletons.
- Badges and pinned card come from one helper `getNavBadges(role, userId)` in `src/actions/dashboard.actions.ts`, reusing `getAdminPendingCounts`.

---

## 0. Foundation (do first)

- [x] **Tokens:** CSS-variable set (surface, ink, accent, tints good/watch/neutral, radius, shadow), light + dark; map shadcn `primary` to the accent. Files: `tailwind.config.ts`, `src/app/globals.css`
- [x] **Type:** Outfit via `next/font/google`; remove Inter `@import` and the unused Geist fonts; light numerals on light theme, regular on dark
- [x] **Theme provider** (`class` + `data-theme`, default light, persisted toggle): new `components/layout/ThemeProvider.tsx`
- [x] **Shell:** `AppShell`, `Sidebar` (rewrite), `TopBar`, `BottomDock`, `CommandPalette`, `NotificationsPanel` in `src/components/layout/`
- [x] **Nav config:** new `src/lib/nav.ts` (per-role nav + badge keys; replaces the hardcoded map in `Sidebar.tsx`)
- [x] **Shared UI** (`src/components/ui/`, `src/components/shared/`): `PageHeader`, `StatTile` (tint good/watch/neutral, caption, sparkline slot), `SegmentedControl`, `FilterChips` (with counts), `SearchPill`, `Tabs` (underline), `DataTable` (table on desktop, card list on mobile, row link), `StatusChip` (**single status map**, replaces 4 duplicates), `ChartCard`, `BarPairChart`, `AreaChart`, `Sparkline`, `Meter` (thick + thin), `Ring`, `ToggleRow`, `DetailLayout`, `Timeline`, `EmptyState`, `Skeleton` set, `Modal`, `PhotoLightbox` (with a close button)
- [x] **Reuse:** `ProgressRing` → `Ring`; recharts (already a dependency; `EarningsChart`, `PerformanceRadar` exist unused); `ScrollReveal`; `GlassCard` → `Panel`
- [x] **Shared logic:** new `src/lib/tasks.ts` (task check-in state + `CROP_CYCLE_DAYS` day math, currently duplicated in grower tasks and task detail)
- [x] **A/B tag:** `ui_variant=v2` (fixed in code, so a shared Vercel env var cannot mislabel it; `main` sends `v1`) sent as a GA4 user property in `src/lib/gtag.ts` / `GoogleAnalytics.tsx`
- [x] **Cleanup (delete dead code):** `components/marketing/*` (6), `components/onboarding/{Grower,Restaurant}OnboardingForm.tsx`, `MobileNav`, `DashboardShell`, shared `AnimatedCounter`, `admin/{AllocationTable,DemandCalculator,KPIGrid}`, `restaurant/{OrderBuilder,CropCatalog}`; remove the grain overlay, the global 36px button rule and `GlobalLoadingIndicator`
- [x] **i18n:** every new English string gets a `kn`/`hi` entry in `src/lib/i18n.ts`; no fixed-width pills, tabs or buttons; no copy split across inline JSX

### Phase 0 status (done 2026-11-15)

Built and verified (type-check, lint, production build, and the new shell checked in the browser at desktop and 375px with real admin data):
tokens + Outfit/Noto fonts, ThemeProvider, AppShell (floating sidebar with count badges and pinned card, top bar, bottom dock, command palette, notifications panel), `lib/nav.ts`, `lib/tasks.ts`, `lib/shell-data.ts`, 20+ shared components in `src/components/ui/`, `ui_variant` GA4 tag, kn/hi translations for the new strings.

Deviations from the plan, on purpose:
- **Shell data** lives in `src/lib/shell-data.ts` (`getShellData`) instead of a `getNavBadges` action: one server-only call returns badges, pinned card, workspace name and unread count. It never throws.
- **Legacy shared components were reskinned in place** (`GlassCard`, `StatCard`, `StatusBadge`, `EmptyState`, `LoadingSkeleton`) so unconverted pages already match the new shell. New code uses `Panel`, `StatTile`, `StatusChip`.
- **Dark theme** was hidden until Phase 5; it is now on by default (`NEXT_PUBLIC_ENABLE_DARK=0` hides it).
- **Fonts:** Outfit has no Kannada/Devanagari glyphs, so Noto Sans Kannada and Noto Sans Devanagari are added as fallbacks.
- **Cleanup deferred:** `components/onboarding/{Grower,Restaurant}OnboardingForm.tsx` stay until Phase 1, because the FSSAI step and `trackSignUp` must be ported from them first. Everything else on the cleanup list is deleted (6 marketing components, MobileNav, DashboardShell, AnimatedCounter, 3 admin components, 2 restaurant components, GlobalLoadingIndicator, ProgressRing, scroll-progress, Geist fonts).
- **Floating language toggle** still shows on marketing and auth pages (it hides itself inside dashboards) until Phase 1 gives them their own chrome.
- **Dev server:** `.claude/launch.json` now runs `node node_modules/next/dist/bin/next dev -p 3001` with `NEXTAUTH_URL=http://localhost:3001`, because the `.bin` shims are not executable on this drive and port 3000 is taken.

### Phase 0 tests (done 2026-11-15)

`npm test` runs Vitest (jsdom + Testing Library): 129 tests in 13 files, all passing.
- **Logic:** `lib/tasks` (day maths, check-in vs pickup are never both offered), `lib/nav` (every nav link has a `page.tsx`, unique badges, dock is a subset of the nav, admin pipeline is steps 1 to 5), `lib/shell-data` (badge/pinned mapping per role, falls back instead of throwing), STATUS_MAP covers every Prisma status enum, every new UI string has kn/hi.
- **Coverage guard:** `tests/pages.test.ts` fails if a `page.tsx` is missing from this file, or this file plans a page that does not exist (apart from the new admin restaurant detail page).
- **Components:** StatusChip, DataTable (links, selection, mobile cards, empty), FilterChips, SegmentedControl, Meter, Ring, Sparkline, StatTile, BarPairChart (screen-reader table, tooltip), Modal (Esc, backdrop, non-dismissible, focus and scroll restore), ThemeProvider, Sidebar, BottomDock.
- **Each later phase** adds tests for its own pages and flows before it is pushed.
- On this drive esbuild's binary loses its execute bit, so run `ESBUILD_BINARY_PATH=<an executable copy of esbuild> npm test`. Not needed on a normal filesystem.

### Phase 1 status (done 2026-11-15)

Built, tested and checked in the browser (desktop and 375px, English, Kannada and Hindi):
the shared marketing chrome (nav, footer, mobile menu, skip link), landing page (split into six section components), About, login, register, sign-out, the grower and restaurant join wizards, a branded 404, and a themed global error page. New shared primitives: `Field`/`TextField`/`SelectField`, `ChoiceGroup`, and `components/join/*` (stepper, shell, summary, review list).

Deviations from the plan, on purpose:
- **No scroll-reveal or counter animations** on the landing page. The old reveal CSS has no reduced-motion handling, so the page is static. Every number comes from `constants.ts` (`landing/facts.ts`), and the two product mocks are labelled "illustrative".
- **Copy softened where the product cannot back it up:** "5 km radius" and "up to 40x more nutrients" (About), "what we grow, we consume" (the plan has a 25% buffer), "auto-orders" (nothing generates repeat orders), and the old FSSAI line "account stays inactive until verified" (see finding 4).
- **Join wizards are 6 and 5 steps** (grower gained Compliance; restaurant gained a separate Location step) and show a live summary beside the form.
- **Language and theme toggles** moved into each chrome; the floating toggle is deleted.
- **Deleted:** the dead onboarding forms and `StepProgress`, plus the old `layout/Navbar` and `layout/Footer`.

Findings worth a decision (found while porting, not fixed here):
1. **`sign_up` never fired on the live join pages.** Only the dead forms called `trackSignUp`, so the GA4 sign-up KPI was undercounting. Both wizards now fire it after the account is created.
2. **Collected but not stored.** The API ignores grower `spaceType` and `lightAccess`, and restaurant `selectedCrops`, `deliveryFrequency` and `preferredDay`. The wizards still ask (the copy does not promise anything) and send them, so a schema change would pick them up. Decide with Subscriptions in Phase 3. Grower `bankAccount`/`ifsc` were dead state and are gone; only UPI is collected.
3. **Phone is required** by the API (7+ characters) but the old forms treated it as optional, so an empty phone failed with a vague error. It is now required and validated.
4. **FSSAI is not enforced anywhere.** Allocation ignores it; only the admin verify action exists. The wizard collects it (optional, 14 digits) and says "our team checks each number". Phase 4 should decide whether to block unverified growers from allocation.
5. Restaurant `lat`/`lng` from the map were dropped by the old page; they are now sent.
6. `/login?callbackUrl=` could redirect off-site; it now only follows paths on this site.
7. `global-error.tsx` set no `data-theme`, so the new colour tokens would not have applied.

### Phase 1 tests (done 2026-11-15)

`tests/pages/*` render each page and drive its real flow (failed login, open-redirect guard, inline validation and focus, prefill handoff, every wizard step, FSSAI rules, `sign_up` fires only on success, duplicate email, Edit shortcuts, 404 and error pages). A shared helper (`src/test/translation.ts`) fails a test when any rendered text has no Kannada or Hindi entry, so a missed string is a failing test, not a visual bug. Also covered: `lib/validation`, `lib/join-validation` (checked against the server zod schemas so the client is never looser), form primitives, nav and footer, and a guard against importing data from a `"use client"` file into a server component (a bug jsdom cannot see; it crashed the footer in the browser).

**Must not break:** GA4 events (`sign_up`, `purchase`, `checkin_submitted`, `pickup_requested` in `src/lib/gtag.ts`), middleware role routing, Stripe and UploadThing flows, every API route.

### Phase 2 status (done 2026-11-15)

The grower portal is converted: dashboard, task list, task detail, earnings, profile and tutorial. Built, tested, and checked in the browser (desktop and 375px, empty states for a seeded grower with no tasks; populated states are covered by the tests).

What changed beyond the restyle:
- **Data layer:** `lib/grower.ts` (pure helpers: IST greeting, real weekly earnings buckets, QC tile, FSSAI state, masking, task filters, day plan) and `lib/grower-data.ts` (reads scoped to the signed-in user, no swallowed errors, so a failed read reaches the error page with its retry instead of showing "no tasks"). `getTaskState` is generic so callers keep their own batch type.
- **One action per task** (`TaskAction`): check in, request pickup, or a quiet "checked in / pickup requested" note. `CheckinModal` now uses the shared `Modal`; the uploader and pickup button use the new tokens.
- **Dashboard:** weekly earnings are real 7-day buckets (the old chart was the last seven payouts), range pills 4/8/12 weeks, Recent activity comes from notifications, the QC tile no longer shows a default 50% as a result.
- **Task list:** `HARVEST_READY` tasks have their own "Ready for pickup" filter (they vanished before); filters live in the URL; list and detail agree on total days.
- **Task detail:** crop photo hero, per-tray status and payout, check-in photo history in a lightbox with a close button, QC reviewer notes shown beside each check-in, and a banner with the reason when a tray fails.
- **Earnings:** each payout names its crop and tray and links to its task.
- **Profile:** edit per group (contact, payout, space, FSSAI) through the existing `PATCH /api/grower/profile`; bank account masked with a reveal; FSSAI number can be submitted from here.
- **Tutorial:** uses each crop's own `CROP_INSTRUCTIONS` instead of one generic schedule; tips as an accordion; `Timeline` gained a plain numbered "step" state.
- **Removed:** `TaskCard`, `DayInstructions`, `TrayStatusBoard`, the dashboard `client.tsx` wrapper, and the `getGrowerDashboard` server action (it took any `userId` from the caller and nothing uses it now).
- **Translations:** every new string has Kannada and Hindi, including all 42 crop instructions and the date, count and plural patterns.

Deviations from the plan, on purpose:
- **Landing growth animation reverted.** An experimental 3D scroll hero was started in Phase 1 and rolled back; its engine and timeline code (`lib/acts`, `lib/plant-growth`, `lib/quality-tier`, `components/marketing/world/*`) is still in the repo, unused, for the landing rework later.
- **"Earned" is the sum of paid payouts**, not the stored `totalEarnings` column, so the tile, the chart and the table always add up.
- **Scores only show once a tray has finished.** The yield, quality and timeliness scores are computed from harvested or rejected trays (`updateGrowerScores`), not from QC check-ins; until the first one the stored 0.5 is a default, so the tiles show a dash and the radar is hidden.

Findings worth a decision:
1. **A verified FSSAI number could be edited silently.** `PATCH /api/grower/profile` kept `fssaiVerifiedAt` when the number changed. It now clears it, so the grower goes back to the admin's queue. The profile UI also locks a verified number.
2. **QC reasons reach the grower only if the reviewer wrote one.** The page shows `qcNotes` when present and says "No reason was recorded" otherwise. Phase 4 (`/admin/qc`) should make a reason mandatory on a reject.
3. **Quality score is the share of finished trays that were harvested, not rejected**, so it says nothing about QC risk flags. The tile captions say exactly that; rename or redefine it if the product means something else.
4. **Bottom dock label** "Dashboard" is cut to "Dashboa…" at 375px (Phase 0 component). Not touched here.
5. **Dashboard and earnings pull recharts** (about 237 kB and 211 kB first load). Fine for now; lazy-load the chart if mobile performance becomes a problem.

### Phase 2 tests (done 2026-11-15)

431 tests in 36 files, all passing; `tsc`, `next lint` and `next build` are clean.
- **Logic:** `lib/grower` (greeting by IST, weekly buckets, paid vs pending, QC tile, FSSAI state, masking, filters, day plan), `lib/grower-profile` (validation, request bodies checked against the server zod schema, every schema field editable), `lib/i18n` (all crop instructions, number-leading patterns, dates).
- **API:** `PATCH /api/grower/profile` (role check, scoped to the caller, validation, verification cleared only when the number changes).
- **Pages** (`tests/pages/grower/*`, rendering the real server components with mocked reads): each page's states, the one-action rule, URL filters, 404 for another grower's task, QC reasons, lightbox, masked values and reveal, edit/validate/save/cancel flows, and "no Kannada/Hindi missing" on every page and every crop.

### Phase 3 status (done 2026-11-15)

The restaurant portal is converted: dashboard, new order, orders list, order detail, feedback, subscriptions, and the old `/restaurant/order/[orderId]` path now redirects to the real order page. Built, tested, and checked in the browser at desktop and 375px with the seeded restaurant (two delivered orders; unpaid and in-production states are covered by the tests).

What changed beyond the restyle:
- **Pure logic** in `lib/restaurant.ts`: cart maths, the earliest delivery date, the five-step order timeline, growth progress, list filters, search and sort, month-over-month spend, feedback tags, the dashboard sentence, and how a multi-line order submission is split into placed and failed lines. Reads are in `lib/restaurant-data.ts`, scoped to the signed-in user and without a row limit.
- **Dashboard:** totals come from every order (they were from the latest five), the monthly change is real or absent (the "+12%" was hardcoded), a pay-now banner leads the page when something is unpaid, orders in progress show a growth ring from the trays' real day count, and the crop cards deep-link to New order with the crop preselected.
- **New order:** cart panel beside the crops with a price breakdown, delivery date, repeat preference and notes (both already accepted by the API). The earliest date is the slowest crop's grow time plus 2 days, matching the production planner, and dates are written in local time (`toISOString` was a day early in India in the evening). A failed line stays in the cart and the ones that went through leave it, so a retry cannot place an order twice.
- **Checkout and Pay now:** `CheckoutModal` is on the shared `Modal` with a "Payment 1 of N" stepper and Stripe fields coloured from the CSS tokens. `GET /api/restaurant/orders/[id]/payment` returns the existing PaymentIntent's secret, so paying later never creates a second charge and an already-paid or cancelled intent is reported instead of charged. This fulfils the old "Pay later from the Orders page" promise.
- **Orders list:** status chips with counts, search and sort in the URL, and Pay now, Rate and Invoice actions per row.
- **Order detail:** five-step tracker with timestamps (the old tracker looked the delivery status up in a three-step list and showed an empty bar for any order without a delivery record), growth ring, facts, payment state, invoice, feedback, and the rating already given.
- **Feedback:** stars, quick tags (stored on the first line of the notes, no schema change), existing feedback prefilled, and the API now accepts feedback only for delivered orders and no longer marks an order delivered.
- **Subscriptions:** lists orders placed with a repeat preference, with Order again. It says plainly that repeat orders are not placed automatically.
- **Removed:** `DeliveryTracker`, `SubscriptionCard`, the old dashboard wrapper, the `getRestaurantDashboard` action, and a hidden `FeedbackForm` that the admin QC panel was rendering.

Findings worth a decision:
1. **Repeat orders are still not generated by anything.** The UI no longer implies they are. Real subscriptions need a scheduled job that creates the next order from a repeat preference.
2. **The earliest-date rule is a product call.** It is grow time plus 2 days (allocate, then harvest and deliver). If the team wants more or less slack, change `LEAD_BUFFER_DAYS`.
3. **Payment is confirmed by the Stripe webhook.** After a successful payment the order can show "Awaiting payment" for a moment until the webhook runs; the page says "confirmed in a moment".
4. **On a phone the cart sits below the crops**, so a long list needs a scroll to reach it. A sticky bottom summary would fix that.

### Phase 3 tests (done 2026-11-15)

619 tests in 52 files, all passing; `tsc`, `next lint` and `next build` are clean.
- **Logic:** `lib/restaurant` (cart, dates, tracker, growth, filters, spend, tags, submission outcome), `lib/restaurant-data` (scoped reads, no row limit).
- **API:** pay-now (role, ownership, paid, cancelled, no Stripe) and feedback (delivered only, never changes status, one per order).
- **Pages and flows** (`tests/pages/restaurant/*`, plus the checkout and pay-now component tests): every page's states, the URL filters, the earliest-date rule, partial failure and safe retry, the unpaid-to-paid purchase tracking, feedback create and update, 404 for another restaurant's order, the redirect, and Kannada and Hindi for everything on every page.

### Phase 4 status (done 2026-11-15)

The admin portal is converted: dashboard, demand, allocate, dispatch, QC review (queue and per-tray page), hubs and hub detail, growers and grower detail, restaurants and the new restaurant detail page, deliveries, analytics, KPI scorecard and payouts. Checked in the browser against the real data; every page's states are covered by tests.

What changed beyond the restyle:
- **Admin server actions now check the caller.** `createProductionPlan`, `processQCCheckIn`, `markPayoutAsPaid` and a few more checked nothing, so any signed-in user who could send the request could call them. All now go through `requireAdmin()` (`lib/admin-auth.ts`), with a test that every admin action refuses signed-out, grower and restaurant callers without touching the database. Admin reads moved out of `"use server"` files into `lib/admin-data.ts`, so they are no longer callable as actions.
- **Pipeline strip on the dashboard** (Demand, Allocate, Dispatch, QC, Payout) with live counts; the weekly chart is real ordered-vs-delivered kilos; the hardcoded series, "+12 this week" and "+18%" are gone; recent orders and top growers link to their pages.
- **Demand:** one `planOrder()` is the single place the tray maths lives; the page previews it and the action stores it, and a test checks it against `calculateProductionPlan`. Urgency chips, crop filter, multi-select and "Create plans (n)".
- **Allocate:** capacity is measured in trays (the old code counted tasks), a grower can't be given more than their kit holds, a send must add up to exactly the plan's trays (a plan leaves the queue once allocated, so a partial send could never be finished), nearest tag, filters.
- **Dispatch:** grouped by grower, "Mark seeds delivered" (not "dispatch"), "Mark all delivered" with an undo that only works while nobody has started growing.
- **QC:** one workspace with queue, every check-in as a day strip, photo lightbox with a close button, reason chips and a note that reaches the grower, a mandatory reason on reject, P / R / X and J / K shortcuts, auto-advance. A tray that already has a verdict can't be passed or rejected again, which used to send the grower a second notification. `/admin/qc/[batchId]` is a real page now.
- **Growers:** the "FSSAI pending" chip is the verification queue with an inline Verify behind a confirmation; detail has Tasks, Payouts and Compliance tabs and an Active switch.
- **Restaurants:** aggregate queries instead of loading every order; Active, Dormant (no order in 30 days) and Never ordered filters; the new detail page has history with invoices, ratings and feedback.
- **Hubs:** the invented "expected 25 kg / received 0" meter is removed rather than shown.
- **Deliveries:** filters with counts, a late flag, and the next step as a button on the row.
- **Payouts:** totals are over every payout (they were over the 30 rows loaded), filters, search and a confirmed bulk "Mark paid"; order settlements with invoice links stay.
- **Analytics and KPIs:** weekly revenue vs grower payouts vs what was kept, orders over time, per-crop and per-restaurant breakdowns, QC and grower quality; the KPI scorecard has tinted tiles, targets in one file (`lib/kpi.ts`) and a Definitions accordion. The QC pass rate counts harvested trays as passed (it read 0% on a finished order).
- **Removed:** `GrowerComplianceCard`, `HubAggregator`, `QCReviewPanel`, `ActivityFeed`, the old payout client, `dashboard.actions` and `kpi.actions`.

Findings worth a decision:
1. **Notifications don't deep-link to `/admin/qc/[batchId]` yet.** The page exists, the notification panel just doesn't point at it.
2. **KPI "grower acceptance" and "MRR" are stand-ins.** There is no accept step and no subscription billing; the Definitions section says so.
3. **Hubs look like legacy.** Allocation talks about direct delivery. They are restyled, not expanded, and nothing can create one.
4. **The team's real test data shows through.** Restaurants renamed "Test - ..." are tagged as test accounts; their old orders still count in revenue and demand.

### Phase 4 tests (done 2026-11-15)

Every admin page has a test file under `tests/pages/admin/`, plus `lib/admin`, `lib/kpi`, the action guard and the overview queries. Each page test also fails on any English text without a Kannada or Hindi entry.

## 1. Layouts and states

- [x] `src/app/layout.tsx`: Outfit, ThemeProvider, toaster, top progress bar; drop the floating language toggle (moves into the top bars)
- [x] `(marketing)/layout.tsx` + `loading.tsx`: becomes the **one marketing chrome** (nav with logo, anchors, Sign in, Get started, language, theme; footer), used by landing, About and join (today: three different navbars, join has none)
- [x] `(auth)/layout.tsx` + `loading.tsx`: centered frosted panel on the glow canvas (V3), language + theme toggles, back link
- [x] `(dashboard)/layout.tsx` + `loading.tsx` + `error.tsx`: `AppShell`; remove the `pt-[72px]`/`pb-28` hacks; skeletons shaped like the page; restyled error with retry and home
- [x] `(dashboard)/admin|grower|restaurant/layout.tsx`: stay pass-through (nav lives in `lib/nav.ts`)
- [x] `global-error.tsx`: tokens instead of hardcoded `#F8FAF7`
- [x] `not-found.tsx` (**new**): branded 404 with a role-aware link home

---

## 2. Public and auth (7)

- [x] **`/` Landing** (static hero; the scroll growth animation stays deferred, its engine is unused in `components/marketing/world`)
  - **Layout:** marketing chrome; hero with a sentence headline, two CTAs and a product preview built from the new components (labelled "illustrative"); How it works as a **connected stepper** (a real sequence); For Growers / For Restaurants as two bento panels with product mocks; "Built on a real system" as StatTiles with captions; crop strip with real prices and photos from `lib/constants`; closing CTA.
  - **Verdelo:** V2 (every fact has a plain caption), V3 (glow canvas), V1 (one CTA style).
  - **Fix:** split the 876-line file into section components; footer anchors (`#about`, `#for-growers`) → real ids/routes; link `/about`; emoji → lucide icons; no fake traction; respect reduced motion; one shared scroll/counter helper.
  - **Data:** none; real constants only.
- [x] **`/about`**
  - **Layout:** shared chrome; hero; four values as StatTile-style panels (tokens, not blue/amber/purple); story as a panel with a one-sentence lead; CTA band.
  - **Verdelo:** V2, V3. **Fix:** linked from nav and footer.
- [x] **`/join/grower`** (6-step wizard)
  - **Layout:** inside the marketing chrome; pill stepper with labels; form panel + **live summary panel** ("Starter kit · 5 trays · earn ₹50+ per tray"); map picker in its own panel; space/light options as segmented controls.
  - **Verdelo:** V5, V2.
  - **Fix:** the live page lacks the FSSAI step and `trackSignUp` that exist only in the dead `GrowerOnboardingForm` → port both into the live form; confirm where bank/IFSC/UPI are collected; delete the dead duplicate.
  - **New:** optional FSSAI step (the API already accepts `fssaiRegNumber`).
- [x] **`/join/restaurant`** (5-step wizard)
  - **Layout:** same wizard pattern; crops as selectable photo chips; delivery frequency/day as segmented controls; summary panel.
  - **Verdelo:** V5, V2. **Fix:** keep `trackSignUp`; delete the dead duplicate.
- [x] **`/login`**
  - **Layout:** centered panel; email/password; solid accent Sign in.
  - **Verdelo:** V1.
  - **Fix:** show a success banner for `?registered=true` (join pages append it, login ignores it); errors say what to do.
- [x] **`/register`**
  - **Layout:** role picker as two large selectable panels (Grower / Restaurant), then fields.
  - **Verdelo:** V2 (says what happens next, since no account is created here).
  - **Fix:** inline validation; prefill handoff unchanged.
- [x] **`/signout`**
  - **Layout:** small confirmation panel; neutral solid primary (not red), cancel.
  - **Verdelo:** V1.

---

## 3. Restaurant portal (7 pages, 6 with UI)

Nav: Overview · New order · Orders (**badge: awaiting payment**) · Subscriptions. Pinned card: "Next delivery: Thu 11:00". Primary "+": New order.

- [x] **`/restaurant/dashboard`**
  - **Layout:** greeting + sentence subtitle ("2 orders growing, next delivery Thursday"); 4 StatTiles with captions; bento: orders-in-progress cards with growth ring, "next delivery" hero card, crop strip (photo cards).
  - **Verdelo:** V2, V6 (pending-payment banner with Pay now), V1 (one "New order" CTA, not two).
  - **Fix:** rows and crop cards become real links; totals computed from all orders (today `take: 5` makes them wrong); remove hardcoded "+12%" (real month-over-month or none); extract the inline `OrderProgressVisualizer`.
  - **New:** crop cards deep-link to New order with the crop preselected.
- [x] **`/restaurant/order/new`**
  - **Layout:** master–detail (Verdelo Cards pattern): crop photo grid left, sticky cart panel right with price breakdown; delivery date, notes and repeat cadence (segmented control).
  - **Verdelo:** V5 (cadence and date beside the total), V2 (grow time per crop in words).
  - **Fix:** grow-time text from `CROP_CYCLE_DAYS` (hardcoded today); min delivery date = longest cart crop cycle + buffer (copy says 9–10 days, code uses +9); partial failure lists which orders were created and links to Orders; `CheckoutModal` restyled as a "1 of N" stepper with Stripe Elements themed to tokens.
  - **New:** `notes` and `recurrence` (both already accepted by the order API/schema).
- [x] **`/restaurant/orders`**
  - **Layout:** PageHeader; FilterChips with counts (All · Awaiting payment · In production · In transit · Delivered · Cancelled); search; DataTable (cards on mobile).
  - **Verdelo:** G (People pattern), V5 (row actions), V6.
  - **Fix:** filters, search, sort.
  - **New:** **Pay now** on awaiting-payment rows (fulfils the "Pay later from the Orders page" promise); **Rate** on delivered rows.
  - **Data:** new endpoint: retrieve the existing PaymentIntent (`stripePaymentId`) and return its client secret.
- [x] **`/restaurant/orders/[id]`**
  - **Layout:** master–detail: left hero (crop photo, status chip, growth ring from batches, "Day 4 of 9") + 5-step timeline (Confirmed → In production → At hub → In transit → Delivered, with timestamps); right facts panel (kg, price, delivery date, payment) and actions.
  - **Verdelo:** V2, V5, V6.
  - **Fix:** crop display name (raw `cropType` today); tracker bug (with no delivery record it gets `order.status`, which matches no step, so the bar is empty); breadcrumb back.
  - **New:** Pay now (if pending), Leave feedback (if delivered), show the rating if given.
- [x] **`/restaurant/order/[orderId]`** (**no UI**)
  - **Plan:** replace the broken re-export (wrong param, nothing links to it) with a redirect to `/restaurant/orders/[orderId]`, so any old links keep working.
- [x] **`/restaurant/feedback/[orderId]`**
  - **Layout:** panel with order context (crop, delivered date); large star rating; quick tag chips (Quality, Freshness, On time, Packaging); labelled notes; success state with thank-you and back link.
  - **Verdelo:** V2, V5.
  - **Fix:** ownership + delivered check; show existing feedback if already given (one per order); loading/error/success states.
  - **New:** entry points from Orders, Order detail and Dashboard. Tags are appended to notes (no schema change).
- [x] **`/restaurant/subscriptions`**
  - **Layout:** list of recurring orders (`Order.recurrence`) as cards (crop, kg, cadence, next delivery); empty state with CTA to New order with cadence preselected.
  - **Verdelo:** V2, V6.
  - **New:** the page stops being a dead end.
  - **Open decision:** nothing in the backend generates the repeat orders; pause/cancel and auto-creation need a scheduled job. The UI must not claim automation that does not exist.

---

## 4. Grower portal (6, mobile-first)

Nav: Overview · Tasks (**badge: check-ins due**) · Earnings · Tutorial · Profile. Mobile dock: Home, Tasks, Earnings, Profile (+ More → Tutorial). Pinned card: "Next check-in: Tray 3, Day 4". Primary "+": Check in.

- [x] **`/grower/dashboard`**
  - **Layout:** greeting + sentence ("2 trays need a check-in today"); 4 StatTiles; **dark inset "Today's tasks" card** (G) with inline Check in; grow-cycle **ring** ("Day 4 of 9"); weekly earnings chart with range pills; recent activity from real notifications.
  - **Verdelo:** V2, V4, V5, V6.
  - **Fix:** rows become links; "Tasks due" label; QC score shows "No reviews yet" for new growers (0% / "Needs improvement" is misleading); "Weekly earnings" is the last 7 payouts, make it real weekly buckets; Recent Activity duplicates Active Tasks, use notifications; add "View all tasks".
  - **Data:** weekly payout aggregation.
- [x] **`/grower/tasks`**
  - **Layout:** FilterChips (Active · Ready for pickup · Completed) with counts; task cards with crop photo, ring, trays, date range, today's instruction, **one** primary action (Check in / Request pickup / Checked in ✓).
  - **Verdelo:** V5, V6.
  - **Fix:** `HARVEST_READY` tasks vanish from the list today; shared `lib/tasks.ts` for day math and check-in state (list and detail disagree on `totalDays`); cards link to detail.
- [x] **`/grower/tasks/[taskId]`**
  - **Layout:** master–detail: left hero (crop photo, ring, status) + actions; right vertical **Timeline** of day-by-day instructions (done ✓ / today / upcoming) + batches panel (per-tray status chips, check-in photo history with lightbox).
  - **Verdelo:** V2, V5.
  - **Fix:** crop display name; breadcrumb as a real link.
  - **New:** QC failed/rejected messaging **with the reason** (depends on the QC reason flow, `/admin/qc`).
- [x] **`/grower/earnings`**
  - **Layout:** hero numeral (total earned) with caption ("₹X paid · ₹Y pending"); range pills; earnings chart (reuse `EarningsChart`); payouts table.
  - **Verdelo:** V2, V4.
  - **Fix:** payout rows say which task/crop they belong to (all say "Batch Payout" today) and link to it; pending vs paid summary.
- [x] **`/grower/profile`**
  - **Layout:** panels: Account (read-only), Contact & address (editable), Payout details (UPI/bank **masked** with reveal), Space & kit, FSSAI card, performance (restyled `PerformanceRadar` + three score tiles with captions).
  - **Verdelo:** V5 (edit beside each field group), V2.
  - **Fix:** bank account is shown in full today; 11 identical stacked rows.
  - **New:** editing (`PATCH /api/grower/profile` exists, no form uses it); FSSAI submit field with status chip ("required" has no action today).
- [x] **`/grower/tutorial`**
  - **Layout:** crop FilterChips; vertical Timeline of steps; Pro Tips as an accordion.
  - **Verdelo:** V2.
  - **Fix:** use per-crop `CROP_INSTRUCTIONS` (generic hardcoded ranges today); reachable from the mobile "More".

---

## 5. Admin portal (15 pages + 1 new)

Nav grouped as in the Shell section. Badges: Demand (confirmed orders without a plan), Allocations (draft plans), Dispatch (assigned tasks), QC Review (pending), Payouts (pending). Pinned card: "N batches awaiting QC". Primary "+": New allocation.

- [x] **`/admin/dashboard`**
  - **Layout:** greeting; tinted StatTiles; **Pipeline strip** (Demand → Allocate → Dispatch → QC → Payout, each a count linking to its page); weekly production chart with range pills; recent orders; top growers.
  - **Verdelo:** V6 (the pipeline is implicit today), V4, V2.
  - **Fix:** weekly chart is hardcoded (`[65,78,85…]`, labels W7–W14), replace with real data; remove fake deltas ("+12 this week", "+18%"); "Deliveries / In transit" shows the wrong number; top-growers "tasks" shown under trays; order rows link nowhere (drop the false affordance or link); top growers link to detail; use the unused `ActivityFeed` with real events.
  - **Data:** weekly production/delivery aggregation.
- [x] **`/admin/demand`**
  - **Layout:** master–detail: left list of orders needing plans sorted by urgency (days to delivery) with crop filter; right preview of the calculation (Base + Buffer = Total trays) and **planned sow/harvest dates**.
  - **Verdelo:** V5, V2.
  - **Fix:** tray math is duplicated on the client; use `calculateProductionPlan` in `src/lib/business.ts`.
  - **New:** multi-select + **Create plans (n)** bulk action.
  - **Decision:** buffer stays display-only (25% constant); editable buffer deferred.
- [x] **`/admin/allocate`**
  - **Layout:** two sticky panels: plans left; right grower assignment with a **capacity meter per grower** ("5 of 15 trays free"), search and filters (city, FSSAI verified), NEAREST tag, score bar, thick assigned-vs-total Meter; mobile: panels stack with a sticky action bar.
  - **Verdelo:** V4, V5, V2.
  - **Fix:** `kitSize` and `activeTasks` are fetched but never shown and nothing stops over-allocation → warn and block over capacity; urgency chip on plans; `<a>` → `Link`; remove the unreachable "Done" state.
- [x] **`/admin/dispatch`**
  - **Layout:** tasks **grouped by grower** (accordion), waiting-time chip ("allocated 2 days ago"), grower city.
  - **Verdelo:** V5, V6.
  - **Fix:** the double card layer; "dispatch" is overloaded (Allocate's button is also "Dispatch Tasks") → rename this action "Mark seeds delivered".
  - **New:** per-grower "Mark all delivered"; undo toast.
- [x] **`/admin/qc`** (queue = review workspace)
  - **Layout:** master–detail: left queue (grower, crop, tray, day, waiting time; filters by crop/grower; counts); right **review panel**: large photo pair, day strip of all check-ins, notes quote, **decision bar** Pass / Risk / Reject.
  - **Verdelo:** V5, V6, V1 (the decision bar is the only solid-accent area).
  - **Fix:** long scroll of huge images; lightbox has no close button; only the latest check-in is shown; no link to batch detail; Risk can be clicked repeatedly with no feedback.
  - **New:** reason chips + notes (`processQCCheckIn` already accepts `notes`, the UI never sends them); keyboard shortcuts (P/R/X, J/K); auto-advance after a decision. The reason reaches the grower (`/grower/tasks/[taskId]`).
- [x] **`/admin/qc/[batchId]`**
  - **Plan:** build it properly (a stub today: placeholder text, hidden form, nothing links to it): the same review component deep-linked, with the full check-in history; linked from queue rows and notifications. Remove `QCReviewPanel`'s placeholder.
- [x] **`/admin/hubs`**
  - **Layout:** tiles: name, cluster, drop-off window, grower count, upcoming deliveries.
  - **Verdelo:** V2. **Fix:** the empty state says "create hubs" but no create exists (copy fix).
  - **Decision:** allocation now describes "direct delivery", so hubs may be legacy. Restyle, do not expand.
- [x] **`/admin/hubs/[hubId]`**
  - **Layout:** master–detail: hub facts + drop-off window; deliveries for the hub; growers list.
  - **Verdelo:** V2.
  - **Fix:** `HubAggregator` is fed hardcoded `expectedKg=25 / receivedKg=0` → compute from deliveries, or **remove the meter** rather than show fake data; grower rows link to grower detail.
- [x] **`/admin/growers`**
  - **Layout:** People pattern: title + subtitle; FilterChips with counts (All · FSSAI verified · Pending · No FSSAI · Inactive); search pill; DataTable (name, city, kit, score with mini meter, FSSAI chip, active); row → detail.
  - **Verdelo:** V6, V5, V2.
  - **Fix:** the "Pending FSSAI" chip becomes the **verification queue** (today you open each grower); show `isActive` and cluster; score has no breakdown.
  - **New:** inline Verify (action exists) with confirm.
- [x] **`/admin/growers/[growerId]`**
  - **Layout:** profile panel + tinted StatTiles (composite, yield, quality, timeliness, earnings, each with a caption) + Tabs: **Tasks · Payouts · Compliance** (`GrowerComplianceCard` under Compliance).
  - **Verdelo:** V2, V5.
  - **Fix:** `tasks` and `payouts` are fetched and never shown; no contact info.
  - **New:** activate/deactivate toggle (small new server action on `Grower.isActive`).
- [x] **`/admin/restaurants`**
  - **Layout:** People pattern: DataTable (name, city, orders, revenue, last order, status, contact); FilterChips with counts: **All · Active · Dormant (no order in 30 days) · Never ordered** (the funnel findings as a working filter); search.
  - **Verdelo:** V2, V6.
  - **Fix:** it loads every order only to count them → aggregate query; cards link nowhere.
- [x] **`/admin/restaurants/[restaurantId]`** (**new page**)
  - **Layout:** profile panel; tiles (orders, revenue, average rating, last order); order history table; feedback list; status chip.
  - **Verdelo:** V2. **Why:** there is no restaurant detail anywhere today.
- [x] **`/admin/deliveries`**
  - **Layout:** DataTable + FilterChips by status (counts); columns: order, restaurant, kg, delivery date, hub, status, late flag; inline segmented progress; "Load more" beyond 20.
  - **Verdelo:** V5, V6.
  - **Fix:** nothing actionable today; FAILED has no state; no order id/kg/date/late flag.
  - **New:** advance status inline (check that `/api/admin/delivery/[id]` supports it).
- [x] **`/admin/analytics`**
  - **Layout:** Verdelo Insights: 4 tinted StatTiles with sparklines; range pills; **Revenue vs Grower payouts vs Commission kept** as paired bars (our version of "Money in & out"); orders-over-time area chart; per-crop and top-restaurant breakdowns; underline Tabs: Revenue · Production · Quality.
  - **Verdelo:** V4 (the page's job), V2, V5.
  - **Fix:** no time dimension or charts today; overlaps the dashboard KPIs, so remove the duplicates.
  - **Data:** new time-bucketed aggregation actions.
- [x] **`/admin/feedback`**
  - **Layout:** underline Tabs: Design survey · Restaurant feedback. Survey: 4 StatTiles (prefer new with weekly sparkline, prefer old, star rating, responses); split bars for everyone, by role and by device; reasons for each answer as Meters; star distribution; latest comments with a choice chip. Restaurant feedback: StatTiles; "What keeps coming up" theme rows (mentions Meter, sentiment chip, average stars, an example quote); repeated comments; latest reviews.
  - **Verdelo:** V2, V6.
  - **New:** answers to "Do you like the new design, or do you prefer the old one?" (`DesignFeedback` table); themes found from review tags and words, across both site versions.
  - **Data:** `getFeedbackInsights` in admin-data; summaries in `src/lib/feedback-insights.ts`.
- [x] **`/admin/kpis`**
  - **Layout:** 7 StatTiles (tint by status: good / watch amber / no data grey), big number, thin target Meter, caption; sparkline only where a series can be computed (kg delivered, MRR); the long text table becomes a "Definitions" accordion.
  - **Verdelo:** V2, V1, V6.
  - **Fix:** targets are hardcoded strings → constants; the table scrolls on mobile (720px min).
- [x] **`/admin/payouts`**
  - **Layout:** StatTiles (pending ₹, paid ₹); FilterChips (Pending · Paid · Failed); search; DataTable with a batch/task/crop column; grower names link.
  - **Verdelo:** V6, V5.
  - **Fix:** summaries are computed from the 30 loaded rows only → aggregate over all payouts.
  - **New:** bulk select + "Mark paid (n)" with a confirm dialog.

---

## 6. New work beyond restyling (explicit list)

| Item | Needs |
|---|---|
| Pay now for pending orders | New endpoint: retrieve the PaymentIntent for `stripePaymentId`, return `client_secret` |
| Feedback entry points + guard | UI only (API exists); ownership/delivered check |
| QC reasons/notes + deep-linked review | UI only (action already accepts `notes`); notes surfaced to the grower |
| Grower profile editing + FSSAI submit | UI only (`PATCH /api/grower/profile` exists) |
| Admin restaurant detail | New read-only page + queries |
| Grower activate/deactivate | New small server action |
| Bulk create plans / bulk mark paid / mark all delivered | New server actions looping existing logic |
| Time-series aggregations (dashboard, analytics, grower earnings) | New query helpers in `src/actions/` |
| Nav badge counts | New helper `getNavBadges` |
| Subscriptions | **Needs a product decision** (repeat-order generation) |

## 7. Order of work

0. Foundation. 1. Marketing chrome, landing, About, auth, join wizards. 2. Grower portal (mobile-first, smallest). 3. Restaurant portal. 4. Admin portal (largest). 5. Dark theme polish and final pass.

Commit per phase on `ui-rework`; commits list only the user as author (no co-author line).

## 8. Existing code to reuse

`calculateProductionPlan` / `allocateTrays` (`src/lib/business.ts`), `getAdminPendingCounts` and the dashboard actions (`src/actions/dashboard.actions.ts`), `getKpiSnapshot` (`src/actions/kpi.actions.ts`), `verifyGrowerFssai` (`src/actions/grower.actions.ts`), `markPayoutAsPaid`, `processQCCheckIn`, `markSeedsDelivered`, `CROP_CYCLE_DAYS` / `CROP_INSTRUCTIONS` (`src/lib/constants.ts`), `ProgressRing`, `EarningsChart`, `PerformanceRadar`, `ScrollReveal`, `CheckinModal`, `CheckoutModal`, `ImageUploader`.

## 9. Risks and open decisions

- **Translations:** every new string needs `kn`/`hi` entries or it shows English; budget real time for this.
- **Backdrop blur** cost on low-end phones: limit blur layers, use CSS gradients for the glow.
- **Subscriptions** needs a backend decision (repeat-order generation); until then the page lists requested recurring orders and must not promise automation.
- **Hubs** may be legacy; restyle without expanding.
- **A/B:** two deployments (main vs the branch preview) are compared by `ui_variant` in GA4; a true single-URL visitor split is out of scope.
- Scope is large (36 page files + shell + new flows): phases are independently committable so the branch always builds.

## 10. Final pass

- [x] Every item above ticked; `find src/app -name page.tsx` returns 36
- [x] `npx tsc --noEmit`, `npx next lint` and `npx next build` clean
- [x] 375 / 768 / 1280px spot-check of every portal; light and dark; English, Kannada, Hindi
- [x] Flows: register → join → login; new order (Stripe unconfigured) and Pay-now states; grower check-in with photo; QC decision with reason reaching the grower; bulk payout; delivery status change (covered by page and action tests; not replayed live, because the hosted database is shared with the team)
- [x] GA4 `dataLayer` shows `sign_up`, `purchase`, `checkin_submitted`, `pickup_requested`, and `ui_variant=v2`
- [x] Accessibility: 12px minimum text, 4.5:1 muted-text contrast, visible focus rings, `prefers-reduced-motion`, charts labelled (not colour alone)
- [x] No references to deleted components; no hardcoded demo numbers left on admin dashboard, hubs, restaurant dashboard
- [x] Push the branch and compare the Vercel preview against `main`

### Phase 5 status (done 2026-12-05)

Dark theme and the final pass. Every page was screenshotted in dark at 1280px (admin, grower, restaurant, marketing, auth, 404), key pages at 375px in light, and a Kannada/Hindi sample at 375 and 768px.

What changed:
- **Dark theme on.** The toggle shows by default. New tokens: `edge` (the light top border on tiles, which was a bright line in dark) and `on-color` (text on leaf/risk fills: white in light, dark ink on the pale dark fills). Neutral chips are a tint in dark instead of near-black pills.
- **`cn()` was dropping `text-micro`.** tailwind-merge read it as a colour, so every StatusChip rendered at 16px instead of 12px. The custom size, radii and shadows are now registered (`lib/utils.ts`).
- **Contrast** measured against the real tokens and fixed where under 4.5:1 (light muted text on insets and amber tiles, amber chip text, dark muted text over the glow, meter labels on the light leaf fill). `src/app/theme-contrast.test.ts` reads `globals.css` and checks these pairs in both themes.
- **Mobile:** table cards put row actions in their own unlabelled row (no empty "Actions" label); bar-chart labels no longer cut to "10 …"; the active dock item shows its full label ("New Ord…" before); the empty cart no longer says "on the left".
- **i18n:** SVG chart labels (area-chart dates, radar axes) go through `useTranslate()`, since the DOM translator skips SVG; the admin pipeline tiles ("1. Demand") are translated now.
- **The chart's screen-reader table** widened the admin dashboard past 768px in Kannada (a table ignores `sr-only`'s 1px width); it sits in a wrapper now.
- **Reduced motion:** sheets and popovers don't slide, transitions are instant.
- **Cleanup:** the last unused components (StatCard, MiniBarChart, StatusBadge, GlassCard, LoadingSkeleton, ScrollReveal, old EarningsChart), three client hooks, an unused restaurant server action, the legacy glass/blob/reveal/btn CSS and the old sprout/text/status Tailwind palette.

Findings worth a decision:
1. **`main` sends no `ui_variant`.** This branch tags every visitor `ui_variant=v2`; the control has no tag, so in GA4 compare `v2` against "(not set)", or add `ui_variant=v1` to `main` for a cleaner split.
2. **The landing growth animation** is still deferred; its engine code is in the repo, unused.
3. Open items from Phases 1 to 4 (repeat-order generator, FSSAI not enforced in allocation, KPI stand-ins, hubs) are unchanged.

### Phase 5 tests (done 2026-12-05)

874 Vitest tests pass. New: `cn` merge rules, theme-contrast pairs, theme toggle on by default and off with the env flag, DataTable mobile actions row, the chart's screen-reader table wrapper, `useTranslate` fallback, and the two grower GA4 events firing only on success.
