"use server";

import { prisma } from "@/lib/prisma";
import { summarizeDesignSurvey, summarizeRestaurantFeedback } from "@/lib/feedback-insights";

/** Everything the admin Feedback page shows: the redesign survey and restaurant order reviews. */
export async function getFeedbackInsights() {
  const [survey, reviews] = await Promise.all([
    prisma.designFeedback.findMany({
      orderBy: { createdAt: "asc" },
      select: { choice: true, role: true, rating: true, reasons: true, comment: true, device: true, createdAt: true },
    }),
    prisma.feedback.findMany({
      orderBy: { createdAt: "asc" },
      select: { rating: true, notes: true, createdAt: true, restaurant: { select: { businessName: true } } },
    }),
  ]);
  return {
    design: summarizeDesignSurvey(survey),
    restaurants: summarizeRestaurantFeedback(
      reviews.map((r) => ({ rating: r.rating, notes: r.notes, createdAt: r.createdAt, restaurantName: r.restaurant.businessName }))
    ),
  };
}
