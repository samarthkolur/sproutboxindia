import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { summarizeDesignSurvey, summarizeRestaurantFeedback } from "@/lib/feedback-insights";

const at = (d: number) => new Date(2026, 10, d, 12);

const design = summarizeDesignSurvey([
  { choice: "NEW", role: "RESTAURANT", rating: 5, reasons: ["Cleaner look"], comment: "Placing the weekly order takes half the time now.", device: "mobile", createdAt: at(20) },
  { choice: "NEW", role: "GROWER", rating: 4, reasons: ["Kannada option"], comment: null, device: "mobile", createdAt: at(21) },
  { choice: "NEW", role: "GROWER", rating: 5, reasons: ["Better on my phone"], comment: null, device: "mobile", createdAt: at(27) },
  { choice: "OLD", role: "GROWER", rating: 2, reasons: ["Used to the old layout"], comment: "Old menu was simpler for me.", device: "desktop", createdAt: at(22) },
]);
const restaurants = summarizeRestaurantFeedback([
  { rating: 5, notes: "Tags: Freshness, Quality\nCrisp and nutty, we want them weekly.", createdAt: at(12), restaurantName: "Toit" },
  { rating: 4, notes: "Tags: Quality, Packaging\nThe boxes could be sturdier.", createdAt: at(13), restaurantName: "Glen's Bakehouse" },
]);

vi.mock("@/lib/admin-data", () => ({ getFeedbackInsights: vi.fn(async () => ({ design, restaurants })) }));

import AdminFeedbackPage from "./page";

describe("Admin feedback page", () => {
  it("shows the design survey by default", async () => {
    render(await AdminFeedbackPage({ searchParams: {} }));
    expect(screen.getByRole("tab", { name: "Design survey" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByText("Prefer the new design").length).toBeGreaterThanOrEqual(2); // tile + legend
    expect(screen.getByText("75%")).toBeInTheDocument(); // 3 of 4
    expect(screen.getByRole("img", { name: /Everyone: Prefer the new design 75%/ })).toBeInTheDocument();
    expect(screen.getByText("Restaurants")).toBeInTheDocument();
    expect(screen.getByText("“Placing the weekly order takes half the time now.”")).toBeInTheDocument();
  });

  it("shows repeated restaurant themes on the second tab", async () => {
    render(await AdminFeedbackPage({ searchParams: { tab: "restaurants" } }));
    expect(screen.getByRole("heading", { name: "What keeps coming up" })).toBeInTheDocument();
    expect(screen.getAllByText("Quality", { selector: "p" }).length).toBe(2); // "comes up most" tile + theme row
    expect(screen.getByText("From restaurants on both versions of the site")).toBeInTheDocument();
    expect(screen.getByText(/No comment has been repeated word for word yet/)).toBeInTheDocument();
  });
});
