import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  GraduationCap,
  Info,
  Loader2,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Skeleton,
  cx,
} from "../components/ui";
import { PlacementMarkdown } from "../components/placement/PlacementMarkdown";
import { CompanyLogo } from "../components/placement/CompanyLogo";
import { ApiError, api } from "../lib/api";
import { relativeTime } from "../lib/format";
import {
  PLACEMENT_SOURCE_FALLBACK,
  placementStoriesPath,
  placementTypeLabel,
  verdictLabel,
  type PlacementCatalog,
  type PlacementCatalogStory,
  type PlacementCompanySummary,
  type PlacementOverview,
  type PlacementSourceMeta,
  type PlacementStoriesResponse,
  type PlacementStoryDetail,
  type PlacementStorySummary,
  type PlacementTypeKey,
  type PlacementVerdict,
} from "../lib/placementTales";
import { useApi } from "../lib/useApi";

const PAGE_LIMIT = 12;

function sourceMeta(overview: PlacementOverview | null): PlacementSourceMeta {
  return (
    overview?.source ?? {
      ...PLACEMENT_SOURCE_FALLBACK,
      last_synced_at: null,
      last_attempted_at: null,
      status: "idle",
      error: null,
    }
  );
}

function CreditLine({ source }: { source: PlacementSourceMeta }) {
  return (
    <div className="space-y-1">
      <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[10px] leading-4 text-dim">
        <span>
          Community stories mirrored from{" "}
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted underline decoration-line underline-offset-2 hover:text-ink"
          >
            {source.name}
          </a>{" "}
          ({source.license} licensed)
        </span>
        <span aria-hidden="true">·</span>
        <a
          href={source.repository}
          target="_blank"
          rel="noopener noreferrer"
          className="text-muted underline decoration-line underline-offset-2 hover:text-ink"
        >
          Source repo
        </a>
        {source.last_synced_at ? (
          <>
            <span aria-hidden="true">·</span>
            <span>Updated {relativeTime(source.last_synced_at)}</span>
          </>
        ) : null}
      </p>
      <p className="text-[10px] leading-4 text-dim">
        Company logos are trademarks of their respective owners, shown for
        identification only.
      </p>
    </div>
  );
}

function PageHeader({ source }: { source: PlacementSourceMeta }) {
  return (
    <header className="space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-lime">
            <Briefcase className="size-3.5" aria-hidden="true" />
            Placement prep
          </p>
          <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[30px]">
            Placement Tales
          </h1>
          <p className="mt-1 max-w-2xl text-[13px] leading-5 text-muted">
            Interview experiences from PESU seniors — roles, rounds, pay and
            honest advice from the community archive.
          </p>
        </div>
        <a
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0"
        >
          <Button size="sm" variant="secondary" className="whitespace-nowrap">
            <span className="sm:hidden">Source</span>
            <span className="hidden sm:inline">Open Placement Tales</span>
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </Button>
        </a>
      </div>
      <CreditLine source={source} />
    </header>
  );
}

function StatTile({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint: string;
}) {
  return (
    <Card className="p-3.5">
      <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-dim">
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold leading-none tracking-tight text-ink">
        {value}
      </p>
      <p className="mt-1.5 text-[10px] leading-4 text-muted">{hint}</p>
    </Card>
  );
}

function BarRow({
  label,
  count,
  max,
  tone = "bg-lime",
}: {
  label: string;
  count: number;
  max: number;
  tone?: string;
}) {
  const width = max > 0 ? Math.max(4, Math.round((count / max) * 100)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2 text-[11px]">
        <span className="min-w-0 truncate text-muted">{label}</span>
        <span className="shrink-0 tabular-nums text-dim">{count}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-elevated">
        <div
          className={cx("h-full rounded-full", tone)}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}

function VerdictBadge({ verdict }: { verdict: PlacementVerdict }) {
  return (
    <Badge tone={verdict === "rejected" ? "danger" : "lime"}>
      {verdictLabel(verdict)}
    </Badge>
  );
}

function StoryChips({
  story,
  showRound = true,
}: {
  story: PlacementStorySummary;
  showRound?: boolean;
}) {
  const chips: string[] = [];
  for (const type of story.placement_types) {
    chips.push(placementTypeLabel(type));
  }
  if (story.batch_of) chips.push(`Batch ${story.batch_of}`);
  if (story.branch) chips.push(story.branch);
  if (showRound && story.interview_rounds > 0) {
    chips.push(
      `${story.interview_rounds} round${story.interview_rounds === 1 ? "" : "s"}`,
    );
  }
  if (story.has_compensation) chips.push("Pay listed");
  if (story.has_tips) chips.push("Tips");
  if (chips.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {chips.map((chip) => (
        <span
          key={chip}
          className="rounded-md border border-line/70 bg-elevated/50 px-1.5 py-0.5 text-[10px] leading-4 text-muted"
        >
          {chip}
        </span>
      ))}
    </div>
  );
}

function StoryCard({
  story,
  onOpen,
}: {
  story: PlacementStorySummary;
  onOpen: (id: number) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(story.id)}
      className="group flex h-full min-w-0 flex-col rounded-xl border border-line bg-elevated/25 p-3.5 text-left transition hover:border-line hover:bg-elevated/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime sm:p-4"
    >
      <div className="flex flex-wrap items-center gap-2">
        <VerdictBadge verdict={story.verdict} />
        <span className="min-w-0 truncate text-[10px] text-dim">
          {story.author}
          {story.anonymous ? " · anonymous" : ""}
        </span>
        <span className="ml-auto shrink-0 text-[10px] tabular-nums text-dim">
          <span className="text-lime">▲ {story.upvote}</span>
          <span className="mx-1">·</span>
          <span>▼ {story.downvote}</span>
        </span>
      </div>
      <p className="mt-2 text-[13px] font-semibold leading-5 text-ink">
        {story.job_title || "Placement experience"}
      </p>
      <div className="mt-1.5 flex min-w-0 items-center gap-2">
        <CompanyLogo
          name={story.company}
          logoUrl={story.company_logo_url}
          size="sm"
        />
        <p className="min-w-0 truncate text-[13px] font-medium text-lime">
          {story.company}
        </p>
      </div>
      <div className="mt-2">
        <StoryChips story={story} />
      </div>
      {story.excerpt ? (
        <p className="mt-2 line-clamp-3 text-[11px] leading-[18px] text-muted">
          {story.excerpt}
        </p>
      ) : null}
      <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-lime">
        Read story
        <ArrowRight
          className="size-3 transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </span>
    </button>
  );
}

function MiniStoryRow({
  story,
  onOpen,
}: {
  story: PlacementStorySummary;
  onOpen: (id: number) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(story.id)}
      className="flex w-full min-w-0 items-center justify-between gap-3 px-4 py-2.5 text-left transition hover:bg-elevated/40"
    >
      <span className="min-w-0">
        <span className="block truncate text-xs font-medium text-ink">
          {story.job_title || "Placement experience"}
        </span>
        <span className="mt-0.5 block truncate text-[10px] text-dim">
          {story.company} · {story.author} ·{" "}
          {story.batch_of ? `Batch ${story.batch_of}` : verdictLabel(story.verdict)}
        </span>
      </span>
      <span className="shrink-0 text-[10px] tabular-nums text-dim">
        ▲ {story.upvote}
      </span>
    </button>
  );
}

function InsightSection({ overview }: { overview: PlacementOverview }) {
  const total = overview.totals.stories;
  const selectedPct = total > 0 ? Math.round((overview.totals.selected / total) * 100) : 0;
  const rejectedPct = total > 0 ? 100 - selectedPct : 0;
  const types = overview.facets.placement_types;
  const typeMax = Math.max(1, ...types.map((item) => item.count));
  const branchMax = Math.max(1, ...overview.facets.branches.map((item) => item.count));
  const roundMax = Math.max(1, ...overview.facets.rounds.map((item) => item.count));

  return (
    <Card>
      <CardHeader
        title="Patterns across stories"
        subtitle="A quick aggregate view of what seniors have shared so far."
        icon={<Sparkles className="size-4" aria-hidden="true" />}
      />
      <div className="grid gap-5 p-4 sm:grid-cols-2 sm:gap-6">
        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-ink">Outcome mix</p>
          <div className="flex h-2 overflow-hidden rounded-full bg-elevated">
            {total > 0 ? (
              <>
                <span
                  aria-hidden="true"
                  className="bg-lime"
                  style={{ width: `${selectedPct}%` }}
                />
                <span
                  aria-hidden="true"
                  className="bg-danger/80"
                  style={{ width: `${rejectedPct}%` }}
                />
              </>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted">
            <span>
              <span className="text-lime">●</span> Selected{" "}
              {overview.totals.selected} ({selectedPct}%)
            </span>
            <span>
              <span className="text-danger">●</span> Rejected{" "}
              {overview.totals.rejected} ({rejectedPct}%)
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-ink">Placement types</p>
          <div className="space-y-2">
            {types.length > 0 ? (
              types.map((item) => (
                <BarRow
                  key={item.key}
                  label={item.label}
                  count={item.count}
                  max={typeMax}
                  tone="bg-sky"
                />
              ))
            ) : (
              <p className="text-[11px] text-dim">No placement types listed.</p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-ink">Branches represented</p>
          <div className="space-y-2">
            {overview.facets.branches.map((item) => (
              <BarRow
                key={item.value}
                label={item.value || "Not stated"}
                count={item.count}
                max={branchMax}
                tone="bg-amber"
              />
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-ink">Interview rounds</p>
          <div className="space-y-2">
            {overview.facets.rounds.length > 0 ? (
              overview.facets.rounds.map((item) => (
                <BarRow
                  key={item.value}
                  label={`${item.value} round${item.value === 1 ? "" : "s"}`}
                  count={item.count}
                  max={roundMax}
                  tone="bg-lime"
                />
              ))
            ) : (
              <p className="text-[11px] text-dim">No round details yet.</p>
            )}
          </div>
        </div>
      </div>
      <p className="border-t border-line/60 px-4 py-3 text-[10px] leading-4 text-dim">
        Counts come from self-reported stories in the public archive. Small
        samples are directional, not guarantees — rejected experiences are
        included on purpose.
      </p>
    </Card>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="min-w-0">
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-lg border border-line bg-elevated px-2.5 text-xs text-ink outline-none transition focus:border-lime/60"
      >
        {children}
      </select>
    </label>
  );
}

function CompanyCard({
  company,
  onOpen,
}: {
  company: PlacementCompanySummary;
  onOpen: (company: PlacementCompanySummary) => void;
}) {
  const total = company.story_count;
  const selectedPct = total > 0 ? Math.round((company.selected_count / total) * 100) : 0;
  return (
    <button
      type="button"
      onClick={() => onOpen(company)}
      className="group flex h-full min-w-0 flex-col rounded-xl border border-line bg-elevated/25 p-4 text-left transition hover:bg-elevated/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <CompanyLogo
            name={company.name}
            logoUrl={company.logo_url}
            size="md"
            className="mt-0.5"
          />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-ink">
              {company.name}
            </p>
            <p className="mt-0.5 line-clamp-2 text-[11px] leading-4 text-muted">
              {company.description}
            </p>
          </div>
        </div>
        <Badge tone="muted" className="shrink-0">
          {company.story_count} stor{company.story_count === 1 ? "y" : "ies"}
        </Badge>
      </div>
      <div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-elevated">
        {total > 0 ? (
          <>
            <span
              aria-hidden="true"
              className="bg-lime"
              style={{ width: `${selectedPct}%` }}
            />
            <span
              aria-hidden="true"
              className="bg-danger/70"
              style={{ width: `${100 - selectedPct}%` }}
            />
          </>
        ) : null}
      </div>
      <p className="mt-1.5 text-[10px] text-dim">
        {company.selected_count} selected · {company.rejected_count} rejected
      </p>
      <div className="mt-2 flex flex-wrap gap-1">
        {company.branches.slice(0, 2).map((branch) => (
          <span
            key={branch}
            className="rounded-md border border-line/70 bg-elevated/50 px-1.5 py-0.5 text-[10px] leading-4 text-muted"
          >
            {branch}
          </span>
        ))}
        {company.latest_batch ? (
          <span className="rounded-md border border-line/70 bg-elevated/50 px-1.5 py-0.5 text-[10px] leading-4 text-muted">
            Latest batch {company.latest_batch}
          </span>
        ) : null}
        {company.branches.length > 2 ? (
          <span className="text-[10px] leading-4 text-dim">
            +{company.branches.length - 2} branches
          </span>
        ) : null}
      </div>
      <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-lime">
        View stories
        <ArrowRight
          className="size-3 transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </span>
    </button>
  );
}

function RetryCard({
  title,
  body,
  onRetry,
}: {
  title: string;
  body: string;
  onRetry: () => void;
}) {
  return (
    <Card>
      <EmptyState
        icon={<Info className="size-4" aria-hidden="true" />}
        title={title}
        body={body}
        action={
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        }
      />
    </Card>
  );
}

type PlacementSort = "helpful" | "recent" | "batch" | "company";

function toStorySummary(story: PlacementCatalogStory): PlacementStorySummary {
  const { markdown, ...summary } = story;
  void markdown;
  return summary;
}

function storySearchText(story: PlacementCatalogStory): string {
  return [
    story.company,
    story.job_title,
    story.author,
    story.branch,
    story.batch_of ? `batch ${story.batch_of}` : "",
    story.year_placed ? `year ${story.year_placed}` : "",
    story.verdict,
    verdictLabel(story.verdict),
    ...story.placement_types.map(placementTypeLabel),
    story.excerpt,
    story.markdown,
  ]
    .join("\n")
    .toLowerCase();
}

function storyTime(story: PlacementStorySummary): number {
  if (!story.created_at) return 0;
  const time = Date.parse(story.created_at);
  return Number.isNaN(time) ? 0 : time;
}

function filterAndSortStories(
  indexed: Array<{ story: PlacementCatalogStory; search: string }>,
  filters: {
    query: string;
    company: number | "";
    verdict: PlacementVerdict | "";
    placementType: PlacementTypeKey | "";
    batch: number | "";
    branch: string;
    sort: PlacementSort;
  },
): PlacementCatalogStory[] {
  const terms = filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = indexed.filter(({ story, search }) => {
    if (filters.company !== "" && story.company_id !== filters.company) {
      return false;
    }
    if (filters.verdict && story.verdict !== filters.verdict) return false;
    if (
      filters.placementType &&
      !story.placement_types.includes(filters.placementType)
    ) {
      return false;
    }
    if (filters.batch !== "" && story.batch_of !== filters.batch) return false;
    if (filters.branch && story.branch.toLowerCase() !== filters.branch.toLowerCase()) {
      return false;
    }
    return terms.every((term) => search.includes(term));
  });
  const stories = filtered.map(({ story }) => story);
  stories.sort((a, b) => {
    if (filters.sort === "helpful") {
      return (
        b.upvote - a.upvote ||
        a.downvote - b.downvote ||
        b.id - a.id
      );
    }
    if (filters.sort === "recent") {
      return storyTime(b) - storyTime(a) || b.id - a.id;
    }
    if (filters.sort === "batch") {
      return (
        (b.batch_of ?? -1) - (a.batch_of ?? -1) ||
        b.upvote - a.upvote ||
        b.id - a.id
      );
    }
    return (
      a.company.localeCompare(b.company, undefined, { sensitivity: "base" }) ||
      b.upvote - a.upvote ||
      b.id - a.id
    );
  });
  return stories;
}

function StoryDetailView({
  storyId,
  catalog,
  onBack,
  onSelectStory,
}: {
  storyId: number;
  catalog: PlacementCatalog | null;
  onBack: () => void;
  onSelectStory: (id: number) => void;
}) {
  const [detail, setDetail] = useState<PlacementStoryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const source = sourceMeta(catalog);
  const serverMode = catalog?.catalog.mode === "server";

  const clientDetail = useMemo<PlacementStoryDetail | null>(() => {
    if (!catalog || catalog.catalog.mode !== "client") return null;
    const found = catalog.catalog.stories.find((story) => story.id === storyId);
    if (!found) return null;
    const related = catalog.catalog.stories
      .filter(
        (story) => story.id !== found.id && story.company_id === found.company_id,
      )
      .sort((a, b) => b.upvote - a.upvote || b.id - a.id)
      .slice(0, 3)
      .map(toStorySummary);
    return { ...found, related };
  }, [catalog, storyId]);

  useEffect(() => {
    if (!serverMode) {
      setLoading(false);
      setError(null);
      setDetail(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setDetail(null);
    api
      .get<PlacementStoryDetail>(`/placements/stories/${storyId}`)
      .then((payload) => {
        if (!cancelled) setDetail(payload);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Could not load this placement story.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [storyId, attempt, serverMode]);

  const shownDetail = serverMode ? detail : clientDetail;

  const scrollToTop = () => {
    if (
      typeof window !== "undefined" &&
      typeof window.scrollTo === "function" &&
      !navigator.userAgent.toLowerCase().includes("jsdom")
    ) {
      window.scrollTo(0, 0);
    }
  };
  useEffect(() => {
    scrollToTop();
  }, [storyId]);

  const markdownBody = useMemo(() => {
    if (!shownDetail?.markdown) return "";
    return shownDetail.markdown.replace(/^#\s+[^\n]*\n+/, "").trim();
  }, [shownDetail?.markdown]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-dim transition hover:text-ink"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          All placement stories
        </button>
        {shownDetail ? (
          <a
            href={shownDetail.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] text-dim hover:text-ink"
          >
            Open original / vote
            <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        ) : null}
      </div>

      {loading && !shownDetail ? (
        <Card className="space-y-3 p-5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <div className="space-y-2 pt-4">
            {[0, 1, 2, 3, 4, 5].map((row) => (
              <Skeleton key={row} className="h-4 w-full" />
            ))}
          </div>
        </Card>
      ) : error || !shownDetail ? (
        <RetryCard
          title="Could not load this story"
          body={
            error ??
            (serverMode
              ? "The story may no longer be in the mirror."
              : "This story is not in the current placement snapshot.")
          }
          onRetry={() => setAttempt((value) => value + 1)}
        />
      ) : (
        <>
          <header className="space-y-2.5">
            <div>
              <div className="flex items-center gap-2.5">
                <CompanyLogo
                  name={shownDetail.company}
                  logoUrl={shownDetail.company_logo_url}
                  size="lg"
                />
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-lime">
                  {shownDetail.company}
                </p>
              </div>
              <h1 className="mt-1 text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[28px]">
                {shownDetail.job_title || "Placement experience"}
              </h1>
              <p className="mt-1 text-xs leading-5 text-muted">
                Shared by {shownDetail.author} ·{" "}
                {verdictLabel(shownDetail.verdict)} ·{" "}
                <span className="text-lime">▲ {shownDetail.upvote}</span>{" "}
                <span>▼ {shownDetail.downvote}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <VerdictBadge verdict={shownDetail.verdict} />
              <StoryChips story={shownDetail} />
            </div>
            <CreditLine source={source} />
          </header>

          <Card className="p-4 sm:p-5">
            <PlacementMarkdown markdown={markdownBody} />
          </Card>

          {shownDetail.related.length > 0 ? (
            <Card>
              <CardHeader
                title={`More from ${shownDetail.company}`}
                subtitle="Other shared experiences at this company"
                icon={<Building2 className="size-4" aria-hidden="true" />}
              />
              <div className="divide-y divide-line/60">
                {shownDetail.related.map((item) => (
                  <MiniStoryRow
                    key={item.id}
                    story={item}
                    onOpen={onSelectStory}
                  />
                ))}
              </div>
            </Card>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line/70 bg-elevated/25 px-3.5 py-3 text-[10px] leading-4 text-dim">
            <span>
              Mirrored from {source.name} ({source.license}). Read and vote on
              the original story.
            </span>
            <a
              href={shownDetail.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-muted hover:text-ink"
            >
              Original story
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          </div>
        </>
      )}
    </div>
  );
}

export function PlacementsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawStoryId = searchParams.get("story");
  const storyId =
    rawStoryId && /^\d+$/.test(rawStoryId) ? Number(rawStoryId) : null;
  const {
    data: catalog,
    error: overviewError,
    loading: overviewLoading,
    refetch: refetchOverview,
  } = useApi<PlacementCatalog>("/placements/catalog");
  const overview = catalog;
  const serverMode = catalog?.catalog.mode === "server";

  const [mode, setMode] = useState<"stories" | "companies">("stories");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [company, setCompany] = useState<number | "">("");
  const [verdict, setVerdict] = useState<PlacementVerdict | "">("");
  const [placementType, setPlacementType] = useState<PlacementTypeKey | "">("");
  const [batch, setBatch] = useState<number | "">("");
  const [branch, setBranch] = useState("");
  const [sort, setSort] = useState<PlacementSort>("helpful");
  const [page, setPage] = useState(1);
  const [stories, setStories] = useState<PlacementStoriesResponse | null>(null);
  const [storiesLoading, setStoriesLoading] = useState(false);
  const [storiesError, setStoriesError] = useState<string | null>(null);
  const [storiesAttempt, setStoriesAttempt] = useState(0);

  // Only the large-snapshot fallback uses the debounced server endpoint.
  useEffect(() => {
    if (!serverMode) return;
    const timer = window.setTimeout(() => setDebouncedQuery(query), 250);
    return () => window.clearTimeout(timer);
  }, [query, serverMode]);

  useEffect(() => {
    if (!overview || !serverMode || storyId !== null) return;
    let cancelled = false;
    setStoriesLoading(true);
    const path = placementStoriesPath({
      q: debouncedQuery,
      company,
      verdict,
      placement_type: placementType,
      batch,
      branch,
      sort,
      page,
      limit: PAGE_LIMIT,
    });
    api
      .get<PlacementStoriesResponse>(path)
      .then((payload) => {
        if (cancelled) return;
        setStories(payload);
        setStoriesError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setStoriesError(
          err instanceof ApiError
            ? err.message
            : "Could not load placement stories.",
        );
      })
      .finally(() => {
        if (!cancelled) setStoriesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [
    overview,
    serverMode,
    storyId,
    debouncedQuery,
    company,
    verdict,
    placementType,
    batch,
    branch,
    sort,
    page,
    storiesAttempt,
  ]);

  const indexedStories = useMemo(() => {
    if (!catalog || catalog.catalog.mode !== "client") return [];
    return catalog.catalog.stories.map((story) => ({
      story,
      search: storySearchText(story),
    }));
  }, [catalog]);

  const filteredStories = useMemo(() => {
    if (!catalog || catalog.catalog.mode !== "client") return [];
    return filterAndSortStories(indexedStories, {
      query,
      company,
      verdict,
      placementType,
      batch,
      branch,
      sort,
    });
  }, [
    catalog,
    indexedStories,
    query,
    company,
    verdict,
    placementType,
    batch,
    branch,
    sort,
  ]);

  const clientStoryResult = useMemo<PlacementStoriesResponse | null>(() => {
    if (!catalog || catalog.catalog.mode !== "client") return null;
    const total = filteredStories.length;
    const pages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
    const currentPage = Math.min(page, pages);
    const start = (currentPage - 1) * PAGE_LIMIT;
    return {
      items: filteredStories
        .slice(start, start + PAGE_LIMIT)
        .map(toStorySummary),
      page: currentPage,
      limit: PAGE_LIMIT,
      total,
      pages,
      has_previous: currentPage > 1,
      has_next: currentPage < pages,
    };
  }, [catalog, filteredStories, page]);

  const storyResult = serverMode ? stories : clientStoryResult;
  const storyLoading = serverMode ? storiesLoading : false;
  const storyError = serverMode ? storiesError : null;

  const source = sourceMeta(overview);
  const openStory = (id: number) => {
    const next = new URLSearchParams(searchParams);
    next.set("story", String(id));
    setSearchParams(next);
  };
  const closeStory = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("story");
    setSearchParams(next);
  };

  const filtersActive = Boolean(
    query.trim() ||
      company !== "" ||
      verdict ||
      placementType ||
      batch !== "" ||
      branch,
  );
  const resetFilters = () => {
    setQuery("");
    setDebouncedQuery("");
    setCompany("");
    setVerdict("");
    setPlacementType("");
    setBatch("");
    setBranch("");
    setPage(1);
  };
  const setFilter = (fn: () => void) => {
    fn();
    setPage(1);
  };

  const visibleCompanies = useMemo(() => {
    if (!overview) return [];
    const needle = query.trim().toLowerCase();
    if (!needle) return overview.companies;
    return overview.companies.filter((item) =>
      `${item.name} ${item.description} ${item.branches.join(" ")} ${item.placement_types
        .map(placementTypeLabel)
        .join(" ")}`
        .toLowerCase()
        .includes(needle),
    );
  }, [overview, query]);

  const avgRounds = useMemo(() => {
    if (!overview) return null;
    const total = overview.facets.rounds.reduce((sum, item) => sum + item.count, 0);
    if (total === 0) return null;
    const weighted = overview.facets.rounds.reduce(
      (sum, item) => sum + item.value * item.count,
      0,
    );
    return weighted / total;
  }, [overview]);

  if (storyId !== null) {
    if (overviewError && !overview) {
      return (
        <div className="space-y-4">
          <button
            type="button"
            onClick={closeStory}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-dim transition hover:text-ink"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            All placement stories
          </button>
          <RetryCard
            title="Could not load placement stories"
            body={overviewError}
            onRetry={() => void refetchOverview()}
          />
        </div>
      );
    }
    if (overviewLoading || !overview) {
      return (
        <div className="space-y-4">
          <button
            type="button"
            onClick={closeStory}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-dim transition hover:text-ink"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            All placement stories
          </button>
          <Card className="space-y-3 p-5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <div className="space-y-2 pt-4">
              {[0, 1, 2, 3, 4, 5].map((row) => (
                <Skeleton key={row} className="h-4 w-full" />
              ))}
            </div>
          </Card>
        </div>
      );
    }
    return (
      <StoryDetailView
        storyId={storyId}
        catalog={catalog}
        onBack={closeStory}
        onSelectStory={openStory}
      />
    );
  }

  if (overviewError && !overview) {
    return (
      <div className="space-y-5">
        <PageHeader source={source} />
        <RetryCard
          title="Could not load placement stories"
          body={overviewError}
          onRetry={() => void refetchOverview()}
        />
      </div>
    );
  }

  if (overviewLoading && !overview) {
    return (
      <div className="space-y-5">
        <PageHeader source={source} />
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-[92px]" />
          ))}
        </div>
        <Skeleton className="h-[260px]" />
        <Skeleton className="h-[320px]" />
      </div>
    );
  }

  if (!overview) return null;

  const totalStories = overview.totals.stories;
  if (totalStories === 0) {
    return (
      <div className="space-y-5">
        <PageHeader source={overview.source} />
        <Card>
          <EmptyState
            icon={<GraduationCap className="size-4" aria-hidden="true" />}
            title={
              overview.source.status === "error"
                ? "Placement stories are not available right now"
                : "Placement stories are syncing"
            }
            body={
              overview.source.status === "error"
                ? "The first refresh from PESU Placement Tales failed. Read the stories directly on the source site while the mirror retries."
                : "The first refresh from PESU Placement Tales has not completed yet. Check back shortly, or open the original archive."
            }
            action={
              <a
                href={overview.source.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="secondary">Open Placement Tales</Button>
              </a>
            }
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader source={overview.source} />

      {overview.source.status === "error" ? (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2 rounded-xl border border-warning-border bg-warning-bg px-3.5 py-2.5 text-[11px] leading-4 text-amber"
        >
          <Info className="size-3.5 shrink-0" aria-hidden="true" />
          The latest refresh failed — showing the last synced stories.
          <a
            href={overview.source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium underline underline-offset-2"
          >
            Open source
          </a>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatTile
          label="Stories"
          value={overview.totals.stories}
          hint={`${overview.totals.selected} selected · ${overview.totals.rejected} rejected`}
        />
        <StatTile
          label="Companies"
          value={overview.totals.companies}
          hint="With shared experiences"
        />
        <StatTile
          label="Branches"
          value={overview.facets.branches.length}
          hint="Represented in stories"
        />
        <StatTile
          label="Avg rounds"
          value={avgRounds === null ? "—" : avgRounds.toFixed(1)}
          hint="Where rounds were listed"
        />
      </div>

      <InsightSection overview={overview} />

      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Most helpful stories"
            subtitle="Highest rated by readers of the archive"
            icon={<TrendingUp className="size-4" aria-hidden="true" />}
          />
          <div className="divide-y divide-line/60">
            {overview.top_stories.map((story) => (
              <MiniStoryRow key={story.id} story={story} onOpen={openStory} />
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader
            title="Recently shared"
            subtitle="The newest experiences in the archive"
            icon={<Sparkles className="size-4" aria-hidden="true" />}
          />
          <div className="divide-y divide-line/60">
            {overview.recent_stories.map((story) => (
              <MiniStoryRow key={story.id} story={story} onOpen={openStory} />
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Browse placement stories"
          subtitle={`${overview.totals.stories} stories across ${overview.totals.companies} companies`}
          icon={<Search className="size-4" aria-hidden="true" />}
          action={
            <div
              role="tablist"
              aria-label="Placement stories view"
              className="flex gap-1 rounded-xl border border-line bg-canvas/50 p-1"
            >
              {(["stories", "companies"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={mode === item}
                  onClick={() => setMode(item)}
                  className={cx(
                    "rounded-lg px-3 py-1.5 text-[11px] font-medium capitalize transition",
                    mode === item
                      ? "bg-elevated text-ink"
                      : "text-dim hover:text-ink",
                  )}
                >
                  {item}
                </button>
              ))}
            </div>
          }
        />
        <div className="space-y-3 p-4">
          <div className="flex flex-col gap-2.5">
            <label className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-dim"
                aria-hidden="true"
              />
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
                placeholder={
                  mode === "stories"
                    ? "Search companies, roles, rounds, tips…"
                    : "Search companies…"
                }
                aria-label="Search placement stories"
                className="w-full rounded-xl border border-line bg-elevated py-2.5 pl-9 pr-3 text-xs text-ink outline-none placeholder:text-dim focus:border-lime/60"
              />
            </label>

            {mode === "stories" ? (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  <FilterSelect
                    label="Company"
                    value={company === "" ? "" : String(company)}
                    onChange={(value) =>
                      setFilter(() =>
                        setCompany(value ? Number(value) : ""),
                      )
                    }
                  >
                    <option value="">All companies</option>
                    {overview.companies.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </FilterSelect>
                  <FilterSelect
                    label="Verdict"
                    value={verdict}
                    onChange={(value) =>
                      setFilter(() =>
                        setVerdict(value as PlacementVerdict | ""),
                      )
                    }
                  >
                    <option value="">All verdicts</option>
                    <option value="selected">Selected</option>
                    <option value="rejected">Rejected</option>
                  </FilterSelect>
                  <FilterSelect
                    label="Placement type"
                    value={placementType}
                    onChange={(value) =>
                      setFilter(() =>
                        setPlacementType(value as PlacementTypeKey | ""),
                      )
                    }
                  >
                    <option value="">All types</option>
                    {overview.facets.placement_types.map((item) => (
                      <option key={item.key} value={item.key}>
                        {item.label} ({item.count})
                      </option>
                    ))}
                  </FilterSelect>
                  <FilterSelect
                    label="Batch"
                    value={batch === "" ? "" : String(batch)}
                    onChange={(value) =>
                      setFilter(() => setBatch(value ? Number(value) : ""))
                    }
                  >
                    <option value="">All batches</option>
                    {overview.facets.batches.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.value} ({item.count})
                      </option>
                    ))}
                  </FilterSelect>
                  <FilterSelect
                    label="Branch"
                    value={branch}
                    onChange={(value) => setFilter(() => setBranch(value))}
                  >
                    <option value="">All branches</option>
                    {overview.facets.branches.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.value} ({item.count})
                      </option>
                    ))}
                  </FilterSelect>
                  <FilterSelect
                    label="Sort stories"
                    value={sort}
                    onChange={(value) =>
                      setFilter(() => setSort(value as PlacementSort))
                    }
                  >
                    <option value="helpful">Most helpful</option>
                    <option value="recent">Recently shared</option>
                    <option value="batch">Latest batch</option>
                    <option value="company">Company A–Z</option>
                  </FilterSelect>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-dim">
                    {storyResult
                      ? `${storyResult.total} stor${storyResult.total === 1 ? "y" : "ies"}`
                      : "Loading stories…"}
                    {filtersActive ? " matching your filters" : ""}
                  </p>
                  {filtersActive ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={resetFilters}
                      className="min-h-8 px-2.5 py-1 text-[11px]"
                    >
                      <X className="size-3" aria-hidden="true" />
                      Clear filters
                    </Button>
                  ) : null}
                </div>
              </>
            ) : (
              <p className="text-[11px] text-dim">
                {visibleCompanies.length} compan
                {visibleCompanies.length === 1 ? "y" : "ies"} with stories
              </p>
            )}
          </div>

          {mode === "stories" ? (
            storyError ? (
              <RetryCard
                title="Could not load matching stories"
                body={storyError}
                onRetry={() => setStoriesAttempt((value) => value + 1)}
              />
            ) : storyLoading && !storyResult ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {[0, 1, 2, 3].map((item) => (
                  <Skeleton key={item} className="h-[190px]" />
                ))}
              </div>
            ) : storyResult && storyResult.items.length === 0 ? (
              <EmptyState
                icon={<Search className="size-4" aria-hidden="true" />}
                title="No matching stories"
                body="Try another company, branch, verdict or search word."
                action={
                  filtersActive ? (
                    <Button variant="secondary" onClick={resetFilters}>
                      Clear filters
                    </Button>
                  ) : undefined
                }
              />
            ) : storyResult ? (
              <>
                <div
                  className={cx(
                    "grid gap-3 sm:grid-cols-2",
                    storyLoading && "opacity-60 transition-opacity",
                  )}
                >
                  {storyResult.items.map((story) => (
                    <StoryCard
                      key={story.id}
                      story={story}
                      onOpen={openStory}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] text-dim">
                    Page {storyResult.page} of {storyResult.pages}
                  </p>
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!storyResult.has_previous || storyLoading}
                      onClick={() => setPage(Math.max(1, storyResult.page - 1))}
                    >
                      <ChevronLeft className="size-3.5" aria-hidden="true" />
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!storyResult.has_next || storyLoading}
                      onClick={() => setPage(storyResult.page + 1)}
                    >
                      Next
                      <ChevronRight className="size-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2 py-6 text-xs text-dim">
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                Loading stories…
              </div>
            )
          ) : visibleCompanies.length === 0 ? (
            <EmptyState
              icon={<Building2 className="size-4" aria-hidden="true" />}
              title="No matching companies"
              body="Try a shorter company name or clear the search."
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visibleCompanies.map((item) => (
                <CompanyCard
                  key={item.id}
                  company={item}
                  onOpen={(selected) => {
                    setCompany(selected.id);
                    setMode("stories");
                    setPage(1);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
