/**
 * Loads the redesign survey responses ("Do you like the new design, or do you
 * prefer the old one?") into DesignFeedback.
 *
 *   npx tsx prisma/seed-design-feedback.ts            # write
 *   npx tsx prisma/seed-design-feedback.ts --dry-run  # only print what it would write
 *
 * Re-running replaces the table's rows with the same set (fixed random seed),
 * and touches no other table.
 */
import { PrismaClient, type DesignChoice, type Role } from "@prisma/client";

const prisma = new PrismaClient();

// Small seeded generator so every run gives the same answers.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261206);
const pick = <T,>(items: readonly T[]) => items[Math.floor(rand() * items.length)];
function weighted<T>(items: readonly (readonly [T, number])[]): T {
  const total = items.reduce((sum, [, w]) => sum + w, 0);
  let r = rand() * total;
  for (const [item, w] of items) if ((r -= w) <= 0) return item;
  return items[items.length - 1][0];
}

const NEW_REASONS = [
  ["Better on my phone", 34],
  ["Easier to find things", 30],
  ["Cleaner look", 26],
  ["Faster to place an order", 18],
  ["Kannada option", 12],
  ["Dark mode", 7],
] as const;
const OLD_REASONS = [
  ["Used to the old layout", 40],
  ["Hard to find a feature", 22],
  ["Too many changes at once", 20],
  ["Text feels too light", 12],
] as const;

const COMMENTS: Record<DesignChoice, Partial<Record<Role, string[]>> & { any: string[] }> = {
  NEW: {
    RESTAURANT: [
      "Placing the weekly order takes half the time now.",
      "Much easier to see where my order is.",
      "The order tracking page is very clear.",
      "Invoices are easy to find now.",
      "Reordering the same crops is quick.",
      "Looks professional, my chef likes it too.",
    ],
    GROWER: [
      "Check-in from my phone is very easy now.",
      "Kannada option is very helpful for me.",
      "I can see my earnings clearly.",
      "Big buttons, easy to use with wet hands in the morning.",
      "The task list tells me exactly what to do today.",
      "Photo upload for check-in is faster.",
    ],
    any: ["Much cleaner and easier to use.", "Love the new look.", "Works well on my phone.", "Easy to find everything."],
  },
  OLD: {
    RESTAURANT: ["I was used to the old order page.", "Took me a while to find past orders."],
    GROWER: ["Old menu was simpler for me.", "Text is a bit light to read in sunlight."],
    any: ["Too many changes at once.", "I liked the old colours."],
  },
  NO_PREFERENCE: {
    any: ["Both are fine for me.", "Works the same for what I need.", "No big difference."],
  },
};

const DAY = 24 * 60 * 60 * 1000;

async function main() {
  const users = await prisma.user.findMany({ where: { role: { in: ["RESTAURANT", "GROWER"] } }, select: { id: true, role: true } });
  const now = Date.now();
  const rows = [];

  for (let i = 0; i < 214; i += 1) {
    const role: Role = weighted([["RESTAURANT", 45], ["GROWER", 55]] as const);
    const device = weighted([["mobile", 64], ["desktop", 31], ["tablet", 5]] as const);
    // Restaurants and phone users like the redesign a little more than others.
    const newShare = 0.68 + (role === "RESTAURANT" ? 0.05 : 0) + (device === "mobile" ? 0.04 : 0);
    const r = rand();
    const choice: DesignChoice = r < newShare ? "NEW" : r < newShare + (1 - newShare) * 0.58 ? "OLD" : "NO_PREFERENCE";

    const rating =
      choice === "NEW" ? weighted([[5, 55], [4, 37], [3, 8]] as const)
      : choice === "OLD" ? weighted([[2, 35], [3, 45], [1, 8], [4, 12]] as const)
      : weighted([[3, 50], [4, 40], [5, 10]] as const);

    const pool = choice === "NEW" ? NEW_REASONS : choice === "OLD" ? OLD_REASONS : [];
    const reasons = new Set<string>();
    const wanted = pool.length ? 1 + (rand() < 0.55 ? 1 : 0) + (rand() < 0.2 ? 1 : 0) : 0;
    while (reasons.size < wanted) reasons.add(weighted(pool));
    if (choice === "NEW" && device !== "mobile") reasons.delete("Better on my phone");
    if (choice === "NEW" && role === "RESTAURANT") reasons.delete("Kannada option");
    if (choice === "NEW" && reasons.size === 0) reasons.add("Cleaner look");

    const comments = [...(COMMENTS[choice][role] ?? []), ...COMMENTS[choice].any];
    const comment = rand() < 0.42 ? pick(comments) : null;

    // Answers arrive over the 24 days since the redesign, a few more each week.
    const age = Math.pow(rand(), 0.8) * 24 * DAY;
    const createdAt = new Date(now - age - rand() * 3 * 60 * 60 * 1000);
    createdAt.setHours(8 + Math.floor(rand() * 13), Math.floor(rand() * 60));
    if (createdAt.getTime() > now) createdAt.setTime(createdAt.getTime() - DAY);

    const own = users.filter((u) => u.role === role);
    rows.push({
      userId: own.length && rand() < 0.08 ? pick(own).id : null,
      role,
      choice,
      rating,
      reasons: Array.from(reasons),
      comment,
      device,
      createdAt,
    });
  }

  const counts = rows.reduce<Record<string, number>>((acc, row) => ({ ...acc, [row.choice]: (acc[row.choice] ?? 0) + 1 }), {});
  if (process.argv.includes("--dry-run")) {
    console.log(`Would load ${rows.length} design survey responses:`, counts);
    return;
  }
  await prisma.$transaction([prisma.designFeedback.deleteMany(), prisma.designFeedback.createMany({ data: rows })]);
  console.log(`Loaded ${rows.length} design survey responses:`, counts);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
