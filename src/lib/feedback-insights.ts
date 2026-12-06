// Order reviews from the redesign store quick tags on a first line ("Tags: Quality, Packaging");
// the current site stores plain text. Both share one database, so read both.
export const FEEDBACK_TAGS = ["Quality", "Freshness", "On time", "Packaging"] as const;
const TAG_PREFIX = "Tags: ";

export function parseFeedbackNotes(stored: string | null | undefined): { tags: (typeof FEEDBACK_TAGS)[number][]; text: string } {
  if (!stored) return { tags: [], text: "" };
  const [first, ...rest] = stored.split("\n");
  if (!first.startsWith(TAG_PREFIX)) return { tags: [], text: stored };
  const tags = first
    .slice(TAG_PREFIX.length)
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag): tag is (typeof FEEDBACK_TAGS)[number] => (FEEDBACK_TAGS as readonly string[]).includes(tag));
  return { tags, text: rest.join("\n").trim() };
}

// Turns stored feedback into what the admin Feedback page shows. Pure functions, so the
// page and the tests share one definition of every number.

// ---------------------------------------------------------------------------------------
// Design survey: "Do you like the new design, or do you prefer the old one?"
// ---------------------------------------------------------------------------------------

export type DesignChoice = "NEW" | "OLD" | "NO_PREFERENCE";
export type SurveyRole = "RESTAURANT" | "GROWER" | "ADMIN";

export const DESIGN_CHOICES: DesignChoice[] = ["NEW", "OLD", "NO_PREFERENCE"];
export const DESIGN_CHOICE_LABEL: Record<DesignChoice, string> = {
  NEW: "Prefer the new design",
  OLD: "Prefer the old design",
  NO_PREFERENCE: "No preference",
};

/** Quick reasons offered with each answer. */
export const NEW_DESIGN_REASONS = [
  "Easier to find things",
  "Cleaner look",
  "Better on my phone",
  "Faster to place an order",
  "Kannada option",
  "Dark mode",
] as const;
export const OLD_DESIGN_REASONS = [
  "Used to the old layout",
  "Hard to find a feature",
  "Too many changes at once",
  "Text feels too light",
] as const;

export interface DesignFeedbackRow {
  choice: DesignChoice;
  role: SurveyRole | null;
  rating: number | null;
  reasons: string[];
  comment: string | null;
  device: string | null;
  createdAt: Date;
}

export interface ChoiceSplit {
  total: number;
  counts: Record<DesignChoice, number>;
  /** Whole-number percentages that add up to 100 (largest remainder), or all 0 when empty. */
  percents: Record<DesignChoice, number>;
}

export interface CountedLabel {
  label: string;
  count: number;
  /** Share of the group it was counted in, 0-100. */
  percent: number;
}

export interface DesignSurveySummary {
  overall: ChoiceSplit;
  byRole: { role: SurveyRole; label: string; split: ChoiceSplit }[];
  byDevice: { device: string; split: ChoiceSplit }[];
  /** Mean of 1-5 ratings of the new design, one decimal, or null when nobody rated it. */
  averageRating: number | null;
  ratingCounts: number[]; // index 0 = 1 star ... index 4 = 5 stars
  reasonsForNew: CountedLabel[];
  reasonsForOld: CountedLabel[];
  weekly: { weekStart: Date; total: number; newPercent: number }[];
  recentComments: { choice: DesignChoice; role: SurveyRole | null; comment: string; createdAt: Date }[];
}

const ROLE_LABEL: Record<SurveyRole, string> = { RESTAURANT: "Restaurants", GROWER: "Growers", ADMIN: "Team" };

/** Percentages of `counts` that are whole numbers and still add up to 100. */
export function wholePercents<K extends string>(counts: Record<K, number>): Record<K, number> {
  const keys = Object.keys(counts) as K[];
  const total = keys.reduce((sum, key) => sum + counts[key], 0);
  const result = Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>;
  if (total === 0) return result;
  const exact = keys.map((key) => ({ key, value: (counts[key] / total) * 100 }));
  exact.forEach(({ key, value }) => (result[key] = Math.floor(value)));
  let left = 100 - keys.reduce((sum, key) => sum + result[key], 0);
  [...exact]
    .sort((a, b) => b.value - Math.floor(b.value) - (a.value - Math.floor(a.value)))
    .forEach(({ key }) => {
      if (left > 0) {
        result[key] += 1;
        left -= 1;
      }
    });
  return result;
}

export function choiceSplit(rows: Pick<DesignFeedbackRow, "choice">[]): ChoiceSplit {
  const counts: Record<DesignChoice, number> = { NEW: 0, OLD: 0, NO_PREFERENCE: 0 };
  rows.forEach((row) => (counts[row.choice] += 1));
  return { total: rows.length, counts, percents: wholePercents(counts) };
}

function countLabels(lists: string[][], groupSize: number): CountedLabel[] {
  const counts = new Map<string, number>();
  lists.flat().forEach((label) => counts.set(label, (counts.get(label) ?? 0) + 1));
  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count, percent: groupSize ? Math.round((count / groupSize) * 100) : 0 }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/** Monday 00:00 (local) of the week holding `date`. */
export function weekStart(date: Date) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

export function summarizeDesignSurvey(rows: DesignFeedbackRow[], commentLimit = 8): DesignSurveySummary {
  const rated = rows.map((r) => r.rating).filter((r): r is number => r !== null && r >= 1 && r <= 5);
  const ratingCounts = [1, 2, 3, 4, 5].map((star) => rated.filter((r) => r === star).length);
  const forNew = rows.filter((r) => r.choice === "NEW");
  const forOld = rows.filter((r) => r.choice === "OLD");

  const roles = (["RESTAURANT", "GROWER", "ADMIN"] as SurveyRole[])
    .map((role) => ({ role, label: ROLE_LABEL[role], split: choiceSplit(rows.filter((r) => r.role === role)) }))
    .filter((group) => group.split.total > 0);

  const devices = Array.from(new Set(rows.map((r) => r.device).filter((d): d is string => Boolean(d))))
    .map((device) => ({ device, split: choiceSplit(rows.filter((r) => r.device === device)) }))
    .sort((a, b) => b.split.total - a.split.total);

  const weeks = new Map<number, DesignFeedbackRow[]>();
  rows.forEach((row) => {
    const key = weekStart(row.createdAt).getTime();
    weeks.set(key, [...(weeks.get(key) ?? []), row]);
  });

  return {
    overall: choiceSplit(rows),
    byRole: roles,
    byDevice: devices,
    averageRating: rated.length ? Math.round((rated.reduce((a, b) => a + b, 0) / rated.length) * 10) / 10 : null,
    ratingCounts,
    reasonsForNew: countLabels(forNew.map((r) => r.reasons), forNew.length),
    reasonsForOld: countLabels(forOld.map((r) => r.reasons), forOld.length),
    weekly: Array.from(weeks.entries())
      .sort(([a], [b]) => a - b)
      .map(([key, group]) => ({ weekStart: new Date(key), total: group.length, newPercent: choiceSplit(group).percents.NEW })),
    recentComments: rows
      .filter((r) => r.comment && r.comment.trim())
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, commentLimit)
      .map((r) => ({ choice: r.choice, role: r.role, comment: r.comment!.trim(), createdAt: r.createdAt })),
  };
}

// ---------------------------------------------------------------------------------------
// Restaurant feedback: what keeps coming up in order reviews (both site versions)
// ---------------------------------------------------------------------------------------

export interface RestaurantFeedbackRow {
  rating: number;
  notes: string | null;
  createdAt: Date;
  restaurantName: string;
}

/** Themes found from the review's quick tags and from words in the comment. */
export const FEEDBACK_THEMES: { theme: string; tag?: (typeof FEEDBACK_TAGS)[number]; words: RegExp }[] = [
  { theme: "Freshness", tag: "Freshness", words: /\b(fresh|crisp|crunchy|wilt\w*|limp|soggy)\b/i },
  { theme: "Quality", tag: "Quality", words: /\b(quality|tender|healthy|uniform|yellow\w*|damaged)\b/i },
  { theme: "Taste", words: /\b(taste\w*|tasty|flavou?r\w*|sweet|nutty|peppery|bitter|bland)\b/i },
  { theme: "Packaging", tag: "Packaging", words: /\b(packag\w*|box(es)?|container\w*|sturd\w*|crushed|leak\w*)\b/i },
  { theme: "Delivery timing", tag: "On time", words: /\b(on time|late|early|delay\w*|delivered|arrived)\b/i },
  { theme: "Quantity", words: /\b(quantity|weight|short|less than|more than|portion|kg)\b/i },
  { theme: "Price", words: /\b(price\w*|cost\w*|expensive|cheap|value)\b/i },
  { theme: "Wants it regularly", words: /\b(weekly|regular\w*|every week|subscription|standing order|order more)\b/i },
];

export interface FeedbackTheme {
  theme: string;
  mentions: number;
  /** Share of all reviews that mention it, 0-100. */
  percent: number;
  averageRating: number;
  /** "positive" at 4+ stars on average, "negative" under 3, else "mixed". */
  sentiment: "positive" | "mixed" | "negative";
  example: { text: string; restaurantName: string; rating: number } | null;
}

export interface RestaurantFeedbackSummary {
  total: number;
  averageRating: number | null;
  ratingCounts: number[];
  themes: FeedbackTheme[];
  /** Comments said by more than one review (after trimming and lower-casing). */
  repeatedComments: { text: string; count: number; averageRating: number }[];
  recent: { rating: number; tags: string[]; text: string; restaurantName: string; createdAt: Date }[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function themesOf(notes: string | null): string[] {
  const { tags, text } = parseFeedbackNotes(notes);
  return FEEDBACK_THEMES.filter(({ tag, words }) => (tag && tags.includes(tag)) || words.test(text)).map((t) => t.theme);
}

export function summarizeRestaurantFeedback(rows: RestaurantFeedbackRow[], recentLimit = 6): RestaurantFeedbackSummary {
  const parsed = rows.map((row) => ({ ...row, ...parseFeedbackNotes(row.notes), themes: themesOf(row.notes) }));
  const ratings = rows.map((r) => r.rating);

  const themes = FEEDBACK_THEMES.map(({ theme }): FeedbackTheme | null => {
    const hits = parsed.filter((p) => p.themes.includes(theme));
    if (hits.length === 0) return null;
    const average = round1(hits.reduce((sum, h) => sum + h.rating, 0) / hits.length);
    const withText = hits.filter((h) => h.text).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
    return {
      theme,
      mentions: hits.length,
      percent: Math.round((hits.length / rows.length) * 100),
      averageRating: average,
      sentiment: average >= 4 ? "positive" : average < 3 ? "negative" : "mixed",
      example: withText ? { text: withText.text, restaurantName: withText.restaurantName, rating: withText.rating } : null,
    };
  })
    .filter((t): t is FeedbackTheme => t !== null)
    .sort((a, b) => b.mentions - a.mentions || a.theme.localeCompare(b.theme));

  const same = new Map<string, { text: string; ratings: number[] }>();
  parsed.forEach((p) => {
    const key = p.text.toLowerCase().replace(/\s+/g, " ").replace(/[.!]+$/, "").trim();
    if (!key) return;
    const entry = same.get(key) ?? { text: p.text.trim(), ratings: [] };
    entry.ratings.push(p.rating);
    same.set(key, entry);
  });

  return {
    total: rows.length,
    averageRating: ratings.length ? round1(ratings.reduce((a, b) => a + b, 0) / ratings.length) : null,
    ratingCounts: [1, 2, 3, 4, 5].map((star) => ratings.filter((r) => r === star).length),
    themes,
    repeatedComments: Array.from(same.values())
      .filter((e) => e.ratings.length > 1)
      .map((e) => ({ text: e.text, count: e.ratings.length, averageRating: round1(e.ratings.reduce((a, b) => a + b, 0) / e.ratings.length) }))
      .sort((a, b) => b.count - a.count),
    recent: [...parsed]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, recentLimit)
      .map((p) => ({ rating: p.rating, tags: p.tags, text: p.text, restaurantName: p.restaurantName, createdAt: p.createdAt })),
  };
}
