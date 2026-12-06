import { format } from "date-fns";
import { MessageSquare, Repeat2, Star, ThumbsDown, ThumbsUp, Users } from "lucide-react";
import { Meter } from "@/components/ui/meter";
import { PageHeader } from "@/components/ui/page-header";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { Sparkline } from "@/components/ui/sparkline";
import { StatTile } from "@/components/ui/stat-tile";
import { StatusChip, type Tone } from "@/components/ui/status-chip";
import { Tabs } from "@/components/ui/tabs";
import { getFeedbackInsights } from "@/lib/admin-data";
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

const CHOICE_BAR: Record<DesignChoice, string> = { NEW: "bg-leaf", OLD: "bg-watch", NO_PREFERENCE: "bg-ink-muted/35" };
const CHOICE_CHIP: Record<DesignChoice, { label: string; tone: Tone }> = {
  NEW: { label: "New design", tone: "good" },
  OLD: { label: "Old design", tone: "watch" },
  NO_PREFERENCE: { label: "No preference", tone: "neutral" },
};
const SENTIMENT: Record<FeedbackTheme["sentiment"], { label: string; tone: Tone }> = {
  positive: { label: "Mostly positive", tone: "good" },
  mixed: { label: "Mixed", tone: "watch" },
  negative: { label: "Mostly negative", tone: "risk" },
};
const ROLE_WORD = { RESTAURANT: "Restaurant", GROWER: "Grower", ADMIN: "Team" } as const;

export const metadata = { title: "Feedback" };

export default async function AdminFeedbackPage({ searchParams }: { searchParams: { tab?: string } }) {
  const { design, restaurants } = await getFeedbackInsights();
  const tab = TABS.some((t) => t.value === searchParams.tab) ? searchParams.tab! : "design";

  return (
    <>
      <PageHeader title="Feedback" subtitle="What restaurants and growers tell us: the redesign survey, and the comments restaurants leave on their orders." />
      <Tabs ariaLabel="Feedback sections" items={TABS} value={tab} hrefFor={(value) => `/admin/feedback?tab=${value}`} className="mb-5" />
      {tab === "design" ? <DesignSurvey s={design} /> : <RestaurantComments s={restaurants} />}
    </>
  );
}

// --------------------------------------------------------------------------------------
// Design survey
// --------------------------------------------------------------------------------------

function SplitBar({ split, label }: { split: ChoiceSplit; label: string }) {
  const text = DESIGN_CHOICES.map((c) => `${DESIGN_CHOICE_LABEL[c]} ${split.percents[c]}%`).join(", ");
  return (
    <div role="img" aria-label={`${label}: ${text}`} className="flex h-3 w-full overflow-hidden rounded-full bg-inset">
      {DESIGN_CHOICES.map((choice) =>
        split.percents[choice] > 0 ? <div key={choice} className={CHOICE_BAR[choice]} style={{ width: `${split.percents[choice]}%` }} /> : null
      )}
    </div>
  );
}

function SplitRow({ label, split }: { label: string; split: ChoiceSplit }) {
  return (
    <li className="grid gap-2 py-3 first:pt-0 last:pb-0 sm:grid-cols-[10rem_1fr_auto] sm:items-center sm:gap-4">
      <p className="text-sm font-medium text-ink">
        {label} <span className="font-normal text-ink-muted">· {split.total}</span>
      </p>
      <SplitBar split={split} label={label} />
      <p className="text-sm tabular-nums text-ink-soft">
        <span className="font-medium text-good">{split.percents.NEW}% new</span> · {split.percents.OLD}% old · {split.percents.NO_PREFERENCE}% either
      </p>
    </li>
  );
}

function Reasons({ title, subtitle, items, tone }: { title: string; subtitle: string; items: DesignSurveySummary["reasonsForNew"]; tone: "leaf" | "watch" }) {
  return (
    <Panel>
      <PanelHeader title={title} subtitle={subtitle} />
      {items.length === 0 ? (
        <p className="text-sm text-ink-muted">No reasons given yet.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((reason) => (
            <li key={reason.label}>
              <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                <span className="text-ink">{reason.label}</span>
                <span className="tabular-nums text-ink-muted">
                  {reason.count} · {reason.percent}%
                </span>
              </div>
              <Meter value={reason.percent} tone={tone} label={`${reason.label}: ${reason.percent}%`} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5 tabular-nums", className)} aria-label={`${value} out of 5 stars`}>
      <Star className="h-3.5 w-3.5 fill-watch text-watch" aria-hidden="true" />
      {value}
    </span>
  );
}

function DesignSurvey({ s }: { s: DesignSurveySummary }) {
  const { overall } = s;
  if (overall.total === 0) {
    return (
      <Panel>
        <PanelHeader title="No answers yet" subtitle="Responses to “Do you like the new design, or do you prefer the old one?” will appear here." />
      </Panel>
    );
  }
  const rated = s.ratingCounts.reduce((a, b) => a + b, 0);
  const first = s.weekly[0]?.weekStart;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Prefer the new design"
          icon={<ThumbsUp />}
          value={`${overall.percents.NEW}%`}
          tone="good"
          caption={`${overall.counts.NEW} of ${overall.total} people asked`}
          trailing={<Sparkline values={s.weekly.map((w) => w.newPercent)} />}
        />
        <StatTile
          label="Prefer the old design"
          icon={<ThumbsDown />}
          value={`${overall.percents.OLD}%`}
          caption={`${overall.counts.OLD} people · ${overall.percents.NO_PREFERENCE}% had no preference`}
        />
        <StatTile
          label="Rating of the new design"
          icon={<Star />}
          value={s.averageRating !== null ? `${s.averageRating.toFixed(1)} / 5` : "–"}
          tone={s.averageRating !== null && s.averageRating >= 4 ? "good" : "neutral"}
          caption={`From ${rated} ratings`}
        />
        <StatTile label="Responses" icon={<Users />} value={overall.total} caption={first ? `Since the week of ${format(first, "d MMM")}` : "All time"} />
      </div>

      <Panel>
        <PanelHeader title="“Do you like the new design, or do you prefer the old one?”" subtitle="Everyone asked, then by who they are and the device they answered on" />
        <div className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-micro text-ink-soft">
          {DESIGN_CHOICES.map((choice) => (
            <span key={choice} className="inline-flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-full", CHOICE_BAR[choice])} aria-hidden="true" />
              {DESIGN_CHOICE_LABEL[choice]}
            </span>
          ))}
        </div>
        <ul className="divide-y divide-hairline/70">
          <SplitRow label="Everyone" split={overall} />
          {s.byRole.map((group) => (
            <SplitRow key={group.role} label={group.label} split={group.split} />
          ))}
          {s.byDevice.map((group) => (
            <SplitRow key={group.device} label={`On ${group.device}`} split={group.split} />
          ))}
        </ul>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-3">
        <Reasons title="Why they like the new design" subtitle={`Reasons ticked by the ${overall.counts.NEW} who prefer it`} items={s.reasonsForNew} tone="leaf" />
        <Reasons title="Why some prefer the old one" subtitle={`Reasons ticked by the ${overall.counts.OLD} who prefer it`} items={s.reasonsForOld} tone="watch" />
        <Panel>
          <PanelHeader title="Star rating of the new design" subtitle={`${rated} people rated it from 1 to 5`} />
          <ul className="space-y-2.5">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = s.ratingCounts[star - 1];
              const percent = rated ? Math.round((count / rated) * 100) : 0;
              return (
                <li key={star} className="grid grid-cols-[3rem_1fr_3.5rem] items-center gap-3 text-sm">
                  <Stars value={star} className="text-ink-soft" />
                  <Meter value={percent} tone={star >= 4 ? "leaf" : star === 3 ? "brand" : "watch"} label={`${star} stars: ${count}`} />
                  <span className="text-right tabular-nums text-ink-muted">{count}</span>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>

      <Panel>
        <PanelHeader title="What people wrote" subtitle="The latest comments left with an answer" />
        {s.recentComments.length === 0 ? (
          <p className="text-sm text-ink-muted">No written comments yet.</p>
        ) : (
          <ul className="divide-y divide-hairline/70">
            {s.recentComments.map((c, i) => (
              <li key={i} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:gap-4">
                <div className="flex shrink-0 items-center gap-2 sm:w-56">
                  <StatusChip label={CHOICE_CHIP[c.choice].label} tone={CHOICE_CHIP[c.choice].tone} />
                  <span className="text-micro text-ink-muted">
                    {c.role ? ROLE_WORD[c.role] : "Visitor"} · {format(c.createdAt, "d MMM")}
                  </span>
                </div>
                <p className="text-sm text-ink-soft">“{c.comment}”</p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

// --------------------------------------------------------------------------------------
// Restaurant comments: what repeats (from both versions of the site)
// --------------------------------------------------------------------------------------

function RestaurantComments({ s }: { s: RestaurantFeedbackSummary }) {
  if (s.total === 0) {
    return (
      <Panel>
        <PanelHeader title="No reviews yet" subtitle="When restaurants rate a delivered order, the comments that keep coming up appear here." />
      </Panel>
    );
  }
  const top = s.themes[0];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Order reviews" icon={<MessageSquare />} value={s.total} caption="From restaurants on both versions of the site" />
        <StatTile
          label="Average rating"
          icon={<Star />}
          value={s.averageRating !== null ? `${s.averageRating.toFixed(1)} / 5` : "–"}
          tone={s.averageRating !== null && s.averageRating >= 4 ? "good" : s.averageRating !== null && s.averageRating < 3 ? "watch" : "neutral"}
          caption="Across every reviewed order"
        />
        <StatTile
          label="Comes up most"
          icon={<Repeat2 />}
          value={top ? top.theme : "–"}
          caption={top ? `In ${top.mentions} of ${s.total} reviews (${top.percent}%)` : "No themes found yet"}
        />
        <StatTile
          label="Repeated comments"
          icon={<Repeat2 />}
          value={s.repeatedComments.length}
          caption={s.repeatedComments.length ? "Said word for word by more than one review" : "No comment repeated word for word yet"}
        />
      </div>

      <Panel>
        <PanelHeader title="What keeps coming up" subtitle="Themes from the quick tags and the words restaurants use, most mentioned first" />
        <ul className="divide-y divide-hairline/70">
          {s.themes.map((theme) => (
            <li key={theme.theme} className="grid gap-2 py-3.5 first:pt-0 last:pb-0 lg:grid-cols-[13rem_14rem_1fr] lg:items-center lg:gap-6">
              <div className="flex items-center justify-between gap-2 lg:block">
                <p className="text-sm font-medium text-ink">{theme.theme}</p>
                <div className="flex items-center gap-2 lg:mt-1">
                  <StatusChip label={SENTIMENT[theme.sentiment].label} tone={SENTIMENT[theme.sentiment].tone} />
                  <Stars value={theme.averageRating} className="text-micro text-ink-soft" />
                </div>
              </div>
              <div>
                <p className="mb-1 text-micro tabular-nums text-ink-muted">
                  {theme.mentions} of {s.total} reviews · {theme.percent}%
                </p>
                <Meter value={theme.percent} tone={theme.sentiment === "positive" ? "leaf" : theme.sentiment === "mixed" ? "watch" : "risk"} label={`${theme.theme}: ${theme.percent}% of reviews`} />
              </div>
              <p className="text-sm text-ink-soft">
                {theme.example ? (
                  <>
                    “{theme.example.text}” <span className="text-micro text-ink-muted">· {theme.example.restaurantName}</span>
                  </>
                ) : (
                  <span className="text-ink-muted">Tagged, no comment written</span>
                )}
              </p>
            </li>
          ))}
        </ul>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHeader title="Said more than once" subtitle="The same comment from different reviews" />
          {s.repeatedComments.length === 0 ? (
            <p className="text-sm text-ink-muted">No comment has been repeated word for word yet. The themes above group comments that say the same thing in different words.</p>
          ) : (
            <ul className="divide-y divide-hairline/70">
              {s.repeatedComments.map((c) => (
                <li key={c.text} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <p className="text-sm text-ink-soft">“{c.text}”</p>
                  <span className="shrink-0 text-sm tabular-nums text-ink">
                    ×{c.count} <Stars value={c.averageRating} className="ml-1 text-micro text-ink-muted" />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel>
          <PanelHeader title="Latest reviews" subtitle="Newest first" />
          <ul className="divide-y divide-hairline/70">
            {s.recent.map((r, i) => (
              <li key={i} className="py-3 first:pt-0 last:pb-0">
                <div className="mb-1 flex flex-wrap items-center gap-2 text-micro text-ink-muted">
                  <Stars value={r.rating} className="text-ink-soft" />
                  <span className="font-medium text-ink">{r.restaurantName}</span>
                  <span>· {format(r.createdAt, "d MMM")}</span>
                  {r.tags.map((tag) => (
                    <StatusChip key={tag} label={tag} tone="neutral" />
                  ))}
                </div>
                {r.text ? <p className="text-sm text-ink-soft">{r.text}</p> : null}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
