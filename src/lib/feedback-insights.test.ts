import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  parseFeedbackNotes,
  summarizeDesignSurvey,
  summarizeRestaurantFeedback,
  themesOf,
  wholePercents,
  type DesignFeedbackRow,
  type RestaurantFeedbackRow,
} from "./feedback-insights";

const day = (d: number) => new Date(2026, 10, d, 12);
const survey = (p: Partial<DesignFeedbackRow>): DesignFeedbackRow => ({
  choice: "NEW", role: "RESTAURANT", rating: 5, reasons: [], comment: null, device: "mobile", createdAt: day(10), ...p,
});
const review = (rating: number, notes: string | null, d = 10): RestaurantFeedbackRow => ({ rating, notes, createdAt: day(d), restaurantName: "Toit" });

describe("design survey", () => {
  const s = summarizeDesignSurvey([
    survey({ rating: 5, reasons: ["Cleaner look"], comment: "Love it", createdAt: day(12) }),
    survey({ rating: 4, reasons: ["Cleaner look"], role: "GROWER", device: "desktop" }),
    survey({ rating: 4 }),
    survey({ choice: "OLD", rating: 2, reasons: ["Used to the old layout"], role: "GROWER" }),
    survey({ choice: "NO_PREFERENCE", rating: null }),
  ]);

  test("splits answers into whole percentages that add to 100", () => {
    assert.deepEqual(s.overall.counts, { NEW: 3, OLD: 1, NO_PREFERENCE: 1 });
    assert.deepEqual(s.overall.percents, { NEW: 60, OLD: 20, NO_PREFERENCE: 20 });
    assert.deepEqual(wholePercents({ a: 1, b: 1, c: 1 }), { a: 34, b: 33, c: 33 });
  });

  test("averages ratings, counts reasons per answer, groups by role", () => {
    assert.equal(s.averageRating, 3.8);
    assert.deepEqual(s.reasonsForNew[0], { label: "Cleaner look", count: 2, percent: 67 });
    assert.deepEqual(s.byRole.map((r) => [r.role, r.split.total]), [["RESTAURANT", 3], ["GROWER", 2]]);
    assert.deepEqual(s.recentComments.map((c) => c.comment), ["Love it"]);
  });

  test("copes with no answers", () => {
    assert.equal(summarizeDesignSurvey([]).averageRating, null);
  });
});

describe("restaurant feedback", () => {
  test("reads both the redesign's tagged notes and plain notes", () => {
    assert.deepEqual(parseFeedbackNotes("Tags: Quality, Packaging\nGood"), { tags: ["Quality", "Packaging"], text: "Good" });
    assert.deepEqual(parseFeedbackNotes("Just plain text"), { tags: [], text: "Just plain text" });
  });

  test("finds themes without false matches", () => {
    assert.deepEqual(themesOf("The boxes could be sturdier for the morning run."), ["Packaging"]);
    assert.deepEqual(themesOf("Arrived late again"), ["Delivery timing"]);
  });

  test("counts repeats and themes", () => {
    const s = summarizeRestaurantFeedback([review(5, "Tags: Freshness\nVery fresh!"), review(4, "very fresh"), review(2, "Box was crushed")]);
    assert.deepEqual(s.repeatedComments, [{ text: "Very fresh!", count: 2, averageRating: 4.5 }]);
    assert.equal(s.themes.find((t) => t.theme === "Freshness")?.mentions, 2);
    assert.equal(s.themes.find((t) => t.theme === "Packaging")?.sentiment, "negative");
  });
});
