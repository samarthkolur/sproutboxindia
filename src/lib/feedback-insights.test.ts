import { describe, expect, it } from "vitest";
import {
  choiceSplit,
  summarizeDesignSurvey,
  summarizeRestaurantFeedback,
  themesOf,
  weekStart,
  wholePercents,
  type DesignFeedbackRow,
  type RestaurantFeedbackRow,
} from "./feedback-insights";

const day = (d: number) => new Date(2026, 10, d, 12); // November 2026

function survey(partial: Partial<DesignFeedbackRow>): DesignFeedbackRow {
  return { choice: "NEW", role: "RESTAURANT", rating: 5, reasons: [], comment: null, device: "mobile", createdAt: day(10), ...partial };
}

function review(rating: number, notes: string | null, d = 10, restaurantName = "Toit"): RestaurantFeedbackRow {
  return { rating, notes, createdAt: day(d), restaurantName };
}

describe("wholePercents", () => {
  it("adds up to exactly 100 using the largest remainders", () => {
    expect(wholePercents({ a: 1, b: 1, c: 1 })).toEqual({ a: 34, b: 33, c: 33 });
    const p = wholePercents({ NEW: 71, OLD: 17, NO_PREFERENCE: 12 });
    expect(p.NEW + p.OLD + p.NO_PREFERENCE).toBe(100);
  });

  it("is all zero for no answers", () => {
    expect(wholePercents({ a: 0, b: 0 })).toEqual({ a: 0, b: 0 });
  });
});

describe("summarizeDesignSurvey", () => {
  const rows = [
    survey({ choice: "NEW", rating: 5, reasons: ["Cleaner look", "Better on my phone"], comment: "Love it", createdAt: day(12) }),
    survey({ choice: "NEW", rating: 4, reasons: ["Cleaner look"], role: "GROWER", device: "desktop" }),
    survey({ choice: "NEW", rating: 4, reasons: ["Faster to place an order"], comment: "  ", createdAt: day(11) }),
    survey({ choice: "OLD", rating: 2, reasons: ["Used to the old layout"], role: "GROWER", comment: "Miss the old menu", createdAt: day(3) }),
    survey({ choice: "NO_PREFERENCE", rating: null }),
  ];
  const s = summarizeDesignSurvey(rows);

  it("splits answers and works out the headline numbers", () => {
    expect(s.overall.total).toBe(5);
    expect(s.overall.counts).toEqual({ NEW: 3, OLD: 1, NO_PREFERENCE: 1 });
    expect(s.overall.percents).toEqual({ NEW: 60, OLD: 20, NO_PREFERENCE: 20 });
    expect(s.averageRating).toBe(3.8); // (5+4+4+2)/4, unrated ignored
    expect(s.ratingCounts).toEqual([0, 1, 0, 2, 1]);
  });

  it("counts reasons within the group that chose that answer", () => {
    expect(s.reasonsForNew[0]).toEqual({ label: "Cleaner look", count: 2, percent: 67 });
    expect(s.reasonsForOld).toEqual([{ label: "Used to the old layout", count: 1, percent: 100 }]);
  });

  it("breaks down by role and device, leaving out empty groups", () => {
    expect(s.byRole.map((r) => [r.role, r.split.total])).toEqual([["RESTAURANT", 3], ["GROWER", 2]]);
    expect(s.byDevice.map((d) => [d.device, d.split.total])).toEqual([["mobile", 4], ["desktop", 1]]);
  });

  it("lists non-empty comments newest first", () => {
    expect(s.recentComments.map((c) => c.comment)).toEqual(["Love it", "Miss the old menu"]);
  });

  it("groups responses by Monday-starting week", () => {
    expect(weekStart(new Date(2026, 10, 12)).getDay()).toBe(1);
    expect(s.weekly.reduce((sum, w) => sum + w.total, 0)).toBe(5);
  });

  it("copes with no responses", () => {
    const empty = summarizeDesignSurvey([]);
    expect(empty.overall.total).toBe(0);
    expect(empty.averageRating).toBeNull();
    expect(choiceSplit([]).percents.NEW).toBe(0);
  });
});

describe("summarizeRestaurantFeedback", () => {
  it("finds themes from tags and from words in the comment", () => {
    expect(themesOf("Tags: Packaging\nArrived a bit late")).toEqual(["Packaging", "Delivery timing"]);
    expect(themesOf("Very sweet and crisp pea shoots")).toEqual(["Freshness", "Taste"]);
    expect(themesOf(null)).toEqual([]);
  });

  it("counts how often each theme repeats and how it is rated", () => {
    const s = summarizeRestaurantFeedback([
      review(5, "Tags: Freshness, Quality\nCrisp and nutty, we want them weekly.", 12),
      review(4, "Tags: Quality, Packaging\nSweet pea shoots. The boxes could be sturdier.", 11),
      review(2, "Tags: Packaging\nBox was crushed.", 9, "Glen's"),
    ]);
    expect(s.total).toBe(3);
    expect(s.averageRating).toBe(3.7);
    const packaging = s.themes.find((t) => t.theme === "Packaging")!;
    expect(packaging).toMatchObject({ mentions: 2, percent: 67, averageRating: 3, sentiment: "mixed" });
    expect(packaging.example?.text).toContain("sturdier");
    expect(s.themes.find((t) => t.theme === "Freshness")?.sentiment).toBe("positive");
    expect(s.themes[0].mentions).toBeGreaterThanOrEqual(s.themes[s.themes.length - 1].mentions);
  });

  it("finds the same comment said more than once", () => {
    const s = summarizeRestaurantFeedback([
      review(5, "Tags: Freshness\nVery fresh!"),
      review(4, "very fresh"),
      review(3, "Okay"),
    ]);
    expect(s.repeatedComments).toEqual([{ text: "Very fresh!", count: 2, averageRating: 4.5 }]);
  });

  it("copes with no reviews", () => {
    const s = summarizeRestaurantFeedback([]);
    expect(s).toMatchObject({ total: 0, averageRating: null, themes: [], repeatedComments: [], recent: [] });
  });
});

describe("theme words", () => {
  it("does not count a time of day as a delivery-timing complaint", () => {
    expect(themesOf("The boxes could be a little sturdier for the morning run.")).toEqual(["Packaging"]);
    expect(themesOf("Arrived late again")).toEqual(["Delivery timing"]);
  });
});
