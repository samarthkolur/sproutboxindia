import Link from "next/link";
import { format } from "date-fns";
import { MessageSquareHeart, Star } from "lucide-react";
import { GlassCard } from "@/components/shared/GlassCard";
import { getFeedbackInsights } from "@/actions/feedback.actions";
import {
  DESIGN_CHOICES,
  DESIGN_CHOICE_LABEL,
  type ChoiceSplit,
  type DesignChoice,
  type DesignSurveySummary,
  type FeedbackTheme,
  type RestaurantFeedbackSummary,
} from "@/lib/feedback-insights";
import { cn } from "@/lib/utils";

const TABS = [
  { value: "design", label: "Design survey" },
  { value: "restaurants", label: "Restaurant feedback" },
];

const CHOICE_BAR: Record<DesignChoice, string> = { NEW: "bg-sprout-600", OLD: "bg-amber-400", NO_PREFERENCE: "bg-gray-300" };
const CHOICE_PILL: Record<DesignChoice, string> = {
  NEW: "bg-sprout-100 text-sprout-700",
  OLD: "bg-amber-50 text-amber-700",
  NO_PREFERENCE: "bg-gray-100 text-gray-600",
};
const CHOICE_SHORT: Record<DesignChoice, string> = { NEW: "New design", OLD: "Old design", NO_PREFERENCE: "No preference" };
const SENTIMENT: Record<FeedbackTheme["sentiment"], { label: string; pill: string; bar: string }> = {
  positive: { label: "Mostly positive", pill: "bg-sprout-100 text-sprout-700", bar: "bg-sprout-600" },
  mixed: { label: "Mixed", pill: "bg-amber-50 text-amber-700", bar: "bg-amber-400" },
  negative: { label: "Mostly negative", pill: "bg-red-50 text-red-600", bar: "bg-red-400" },
};
const ROLE_WORD = { RESTAURANT: "Restaurant", GROWER: "Grower", ADMIN: "Team" } as const;

export default async function AdminFeedbackPage({ searchParams }: { searchParams: { tab?: string } }) {
  const { design, restaurants } = await getFeedbackInsights();
  const tab = TABS.some((t) => t.value === searchParams.tab) ? searchParams.tab! : "design";

  return (
    <div>
      <div className="mb-6 sm:mb-8">
        <div className="mb-1 flex items-center gap-2 sm:gap-3">
          <MessageSquareHeart className="h-6 w-6 flex-shrink-0 text-sprout-700 sm:h-7 sm:w-7" />
          <h1 className="text-2xl font-black tracking-tight text-text-primary sm:text-3xl">Feedback</h1>
        </div>
        <p className="text-sm text-text-secondary sm:text-base">
          What restaurants and growers tell us: the redesign survey, and the comments restaurants leave on their orders.
        </p>
      </div>

      <div role="tablist" aria-label="Feedback sections" className="mb-6 flex gap-2">
        {TABS.map((t) => (
          <Link
            key={t.value}
            role="tab"
            aria-selected={t.value === tab}
            href={`/admin/feedback?tab=${t.value}`}
            className={cn(
              "rounded-full px-4 py-2 text-sm font-semibold transition-colors",
              t.value === tab ? "bg-sprout-700 text-white" : "bg-white/60 text-text-secondary hover:bg-sprout-50"
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {tab === "design" ? <DesignSurvey s={design} /> : <RestaurantComments s={restaurants} />}
    </div>
  );
}

function Stat({ label, value, caption, highlight = false }: { label: string; value: React.ReactNode; caption: string; highlight?: boolean }) {
  return (
    <GlassCard padding="sm" className={cn(highlight && "ring-2 ring-sprout-300")}>
      <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">{label}</p>
      <p className={cn("mt-1 text-3xl font-black", highlight ? "text-sprout-700" : "text-text-primary")}>{value}</p>
      <p className="mt-1 text-xs text-text-muted">{caption}</p>
    </GlassCard>
  );
}

function Bar({ percent, className }: { percent: number; className: string }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-sprout-100/60" aria-hidden="true">
      <div className={cn("h-full rounded-full", className)} style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
    </div>
  );
}

function StarValue({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 tabular-nums" aria-label={`${value} out of 5 stars`}>
      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
      {value}
    </span>
  );
}

function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-lg font-bold text-text-primary">{title}</h2>
      {subtitle ? <p className="text-sm text-text-muted">{subtitle}</p> : null}
    </div>
  );
}

// --------------------------------------------------------------------------------------
// Design survey
// --------------------------------------------------------------------------------------

function SplitBar({ split, label }: { split: ChoiceSplit; label: string }) {
  const text = DESIGN_CHOICES.map((c) => `${DESIGN_CHOICE_LABEL[c]} ${split.percents[c]}%`).join(", ");
  return (
    <div role="img" aria-label={`${label}: ${text}`} className="flex h-3 w-full overflow-hidden rounded-full bg-gray-100">
      {DESIGN_CHOICES.map((choice) =>
        split.percents[choice] > 0 ? <div key={choice} className={CHOICE_BAR[choice]} style={{ width: `${split.percents[choice]}%` }} /> : null
      )}
    </div>
  );
}

function SplitRow({ label, split }: { label: string; split: ChoiceSplit }) {
  return (
    <li className="grid gap-2 border-b border-sprout-200/20 py-3 last:border-0 sm:grid-cols-[10rem_1fr_auto] sm:items-center sm:gap-4">
      <p className="text-sm font-semibold text-text-primary">
        {label} <span className="font-normal text-text-muted">· {split.total}</span>
      </p>
      <SplitBar split={split} label={label} />
      <p className="text-sm tabular-nums text-text-secondary">
        <span className="font-semibold text-sprout-700">{split.percents.NEW}% new</span> · {split.percents.OLD}% old · {split.percents.NO_PREFERENCE}% either
      </p>
    </li>
  );
}

function Reasons({ title, subtitle, items, bar }: { title: string; subtitle: string; items: DesignSurveySummary["reasonsForNew"]; bar: string }) {
  return (
    <GlassCard>
      <SectionTitle title={title} subtitle={subtitle} />
      {items.length === 0 ? (
        <p className="text-sm text-text-muted">No reasons given yet.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((reason) => (
            <li key={reason.label}>
              <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                <span className="text-text-primary">{reason.label}</span>
                <span className="tabular-nums text-text-muted">
                  {reason.count} · {reason.percent}%
                </span>
              </div>
              <Bar percent={reason.percent} className={bar} />
            </li>
          ))}
        </ul>
      )}
    </GlassCard>
  );
}

function DesignSurvey({ s }: { s: DesignSurveySummary }) {
  const { overall } = s;
  if (overall.total === 0) {
    return (
      <GlassCard>
        <SectionTitle title="No answers yet" subtitle="Responses to “Do you like the new design, or do you prefer the old one?” will appear here." />
      </GlassCard>
    );
  }
  const rated = s.ratingCounts.reduce((a, b) => a + b, 0);
  const first = s.weekly[0]?.weekStart;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Prefer the new design" value={`${overall.percents.NEW}%`} caption={`${overall.counts.NEW} of ${overall.total} people asked`} highlight />
        <Stat label="Prefer the old design" value={`${overall.percents.OLD}%`} caption={`${overall.counts.OLD} people · ${overall.percents.NO_PREFERENCE}% had no preference`} />
        <Stat label="Rating of the new design" value={s.averageRating !== null ? `${s.averageRating.toFixed(1)} / 5` : "—"} caption={`From ${rated} ratings`} />
        <Stat label="Responses" value={overall.total} caption={first ? `Since the week of ${format(first, "d MMM")}` : "All time"} />
      </div>

      <GlassCard>
        <SectionTitle title="“Do you like the new design, or do you prefer the old one?”" subtitle="Everyone asked, then by who they are and the device they answered on" />
        <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-text-secondary">
          {DESIGN_CHOICES.map((choice) => (
            <span key={choice} className="inline-flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-full", CHOICE_BAR[choice])} aria-hidden="true" />
              {DESIGN_CHOICE_LABEL[choice]}
            </span>
          ))}
        </div>
        <ul>
          <SplitRow label="Everyone" split={overall} />
          {s.byRole.map((group) => (
            <SplitRow key={group.role} label={group.label} split={group.split} />
          ))}
          {s.byDevice.map((group) => (
            <SplitRow key={group.device} label={`On ${group.device}`} split={group.split} />
          ))}
        </ul>
      </GlassCard>

      <div className="grid gap-6 lg:grid-cols-3">
        <Reasons title="Why they like the new design" subtitle={`Reasons ticked by the ${overall.counts.NEW} who prefer it`} items={s.reasonsForNew} bar="bg-sprout-600" />
        <Reasons title="Why some prefer the old one" subtitle={`Reasons ticked by the ${overall.counts.OLD} who prefer it`} items={s.reasonsForOld} bar="bg-amber-400" />
        <GlassCard>
          <SectionTitle title="Star rating of the new design" subtitle={`${rated} people rated it from 1 to 5`} />
          <ul className="space-y-2.5">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = s.ratingCounts[star - 1];
              const percent = rated ? Math.round((count / rated) * 100) : 0;
              return (
                <li key={star} className="grid grid-cols-[3rem_1fr_3rem] items-center gap-3 text-sm">
                  <StarValue value={star} />
                  <Bar percent={percent} className={star >= 4 ? "bg-sprout-600" : star === 3 ? "bg-sprout-300" : "bg-amber-400"} />
                  <span className="text-right tabular-nums text-text-muted">{count}</span>
                </li>
              );
            })}
          </ul>
        </GlassCard>
      </div>

      <GlassCard>
        <SectionTitle title="What people wrote" subtitle="The latest comments left with an answer" />
        {s.recentComments.length === 0 ? (
          <p className="text-sm text-text-muted">No written comments yet.</p>
        ) : (
          <ul>
            {s.recentComments.map((c, i) => (
              <li key={i} className="flex flex-col gap-1.5 border-b border-sprout-200/20 py-3 last:border-0 sm:flex-row sm:items-start sm:gap-4">
                <div className="flex shrink-0 items-center gap-2 sm:w-60">
                  <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", CHOICE_PILL[c.choice])}>{CHOICE_SHORT[c.choice]}</span>
                  <span className="text-xs text-text-muted">
                    {c.role ? ROLE_WORD[c.role] : "Visitor"} · {format(c.createdAt, "d MMM")}
                  </span>
                </div>
                <p className="text-sm text-text-secondary">“{c.comment}”</p>
              </li>
            ))}
          </ul>
        )}
      </GlassCard>
    </div>
  );
}

// --------------------------------------------------------------------------------------
// Restaurant comments: what repeats (from both versions of the site)
// --------------------------------------------------------------------------------------

function RestaurantComments({ s }: { s: RestaurantFeedbackSummary }) {
  if (s.total === 0) {
    return (
      <GlassCard>
        <SectionTitle title="No reviews yet" subtitle="When restaurants rate a delivered order, the comments that keep coming up appear here." />
      </GlassCard>
    );
  }
  const top = s.themes[0];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Order reviews" value={s.total} caption="From restaurants on both versions of the site" />
        <Stat label="Average rating" value={s.averageRating !== null ? `${s.averageRating.toFixed(1)} / 5` : "—"} caption="Across every reviewed order" highlight={(s.averageRating ?? 0) >= 4} />
        <Stat label="Comes up most" value={top ? top.theme : "—"} caption={top ? `In ${top.mentions} of ${s.total} reviews (${top.percent}%)` : "No themes found yet"} />
        <Stat
          label="Repeated comments"
          value={s.repeatedComments.length}
          caption={s.repeatedComments.length ? "Said word for word by more than one review" : "No comment repeated word for word yet"}
        />
      </div>

      <GlassCard>
        <SectionTitle title="What keeps coming up" subtitle="Themes from the quick tags and the words restaurants use, most mentioned first" />
        <ul>
          {s.themes.map((theme) => (
            <li key={theme.theme} className="grid gap-2 border-b border-sprout-200/20 py-3.5 last:border-0 lg:grid-cols-[13rem_14rem_1fr] lg:items-center lg:gap-6">
              <div className="flex items-center justify-between gap-2 lg:block">
                <p className="text-sm font-semibold text-text-primary">{theme.theme}</p>
                <div className="flex items-center gap-2 text-xs text-text-secondary lg:mt-1">
                  <span className={cn("rounded-full px-2.5 py-0.5 font-semibold", SENTIMENT[theme.sentiment].pill)}>{SENTIMENT[theme.sentiment].label}</span>
                  <StarValue value={theme.averageRating} />
                </div>
              </div>
              <div>
                <p className="mb-1 text-xs tabular-nums text-text-muted">
                  {theme.mentions} of {s.total} reviews · {theme.percent}%
                </p>
                <Bar percent={theme.percent} className={SENTIMENT[theme.sentiment].bar} />
              </div>
              <p className="text-sm text-text-secondary">
                {theme.example ? (
                  <>
                    “{theme.example.text}” <span className="text-xs text-text-muted">· {theme.example.restaurantName}</span>
                  </>
                ) : (
                  <span className="text-text-muted">Tagged, no comment written</span>
                )}
              </p>
            </li>
          ))}
        </ul>
      </GlassCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <GlassCard>
          <SectionTitle title="Said more than once" subtitle="The same comment from different reviews" />
          {s.repeatedComments.length === 0 ? (
            <p className="text-sm text-text-muted">No comment has been repeated word for word yet. The themes above group comments that say the same thing in different words.</p>
          ) : (
            <ul>
              {s.repeatedComments.map((c) => (
                <li key={c.text} className="flex items-start justify-between gap-4 border-b border-sprout-200/20 py-3 last:border-0">
                  <p className="text-sm text-text-secondary">“{c.text}”</p>
                  <span className="shrink-0 text-sm tabular-nums text-text-primary">
                    ×{c.count} <StarValue value={c.averageRating} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
        <GlassCard>
          <SectionTitle title="Latest reviews" subtitle="Newest first" />
          <ul>
            {s.recent.map((r, i) => (
              <li key={i} className="border-b border-sprout-200/20 py-3 last:border-0">
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-text-muted">
                  <StarValue value={r.rating} />
                  <span className="font-semibold text-text-primary">{r.restaurantName}</span>
                  <span>· {format(r.createdAt, "d MMM")}</span>
                  {r.tags.map((tag) => (
                    <span key={tag} className="rounded-full bg-sprout-50 px-2 py-0.5 text-sprout-700">
                      {tag}
                    </span>
                  ))}
                </div>
                {r.text ? <p className="text-sm text-text-secondary">{r.text}</p> : null}
              </li>
            ))}
          </ul>
        </GlassCard>
      </div>
    </div>
  );
}
