export type PlacementVerdict = "selected" | "rejected";
export type PlacementTypeKey =
  | "internship_fte"
  | "internship_only"
  | "fte_only"
  | "summer_internship";

export const PLACEMENT_SOURCE_FALLBACK = {
  name: "PESU Placement Tales",
  url: "https://pesu-placement-tales.vercel.app/",
  repository:
    "https://github.com/karthik2603-theBrogrammer/pesu-placement-tales",
  license: "MIT",
} as const;

export const PLACEMENT_TYPE_LABELS: Record<PlacementTypeKey, string> = {
  internship_fte: "Intern + FTE",
  internship_only: "Intern only",
  fte_only: "FTE only",
  summer_internship: "Summer internship",
};

export interface PlacementSourceMeta {
  name: string;
  url: string;
  repository: string;
  license: string;
  last_synced_at: string | null;
  last_attempted_at: string | null;
  status: "idle" | "ok" | "error" | string;
  error: string | null;
}

export interface PlacementFacetCount {
  value: string | number;
  count: number;
}

export interface PlacementTypeFacet {
  key: PlacementTypeKey;
  label: string;
  count: number;
}

export interface PlacementCompanySummary {
  id: number;
  name: string;
  description: string;
  logo_url: string | null;
  story_count: number;
  selected_count: number;
  rejected_count: number;
  branches: string[];
  placement_types: PlacementTypeKey[];
  batches: number[];
  latest_batch: number | null;
  upvote_total: number;
  latest_created_at: string | null;
}

export interface PlacementStorySummary {
  id: number;
  company_id: number | null;
  company: string;
  company_logo_url: string | null;
  author: string;
  anonymous: boolean;
  job_title: string;
  verdict: PlacementVerdict;
  batch_of: number | null;
  year_placed: number | null;
  placement_types: PlacementTypeKey[];
  branch: string;
  interview_rounds: number;
  has_compensation: boolean;
  has_tips: boolean;
  upvote: number;
  downvote: number;
  created_at: string | null;
  source_url: string;
  excerpt: string;
}

export interface PlacementStoryDetail extends PlacementStorySummary {
  markdown: string;
  related: PlacementStorySummary[];
}

export interface PlacementCatalogStory extends PlacementStorySummary {
  markdown: string;
}

export interface PlacementCatalog extends PlacementOverview {
  catalog: {
    mode: "client" | "server";
    reason: "too_many_stories" | "payload_too_large" | null;
    gzip_bytes: number | null;
    stories: PlacementCatalogStory[];
    limits: {
      max_stories: number;
      max_gzip_kb: number;
    };
  };
}

export interface PlacementOverview {
  source: PlacementSourceMeta;
  totals: {
    companies: number;
    stories: number;
    selected: number;
    rejected: number;
  };
  facets: {
    branches: Array<{ value: string; count: number }>;
    batches: Array<{ value: number; count: number }>;
    placement_types: PlacementTypeFacet[];
    rounds: Array<{ value: number; count: number }>;
  };
  companies: PlacementCompanySummary[];
  top_stories: PlacementStorySummary[];
  recent_stories: PlacementStorySummary[];
}

export interface PlacementStoriesResponse {
  items: PlacementStorySummary[];
  page: number;
  limit: number;
  total: number;
  pages: number;
  has_previous: boolean;
  has_next: boolean;
}

export interface PlacementStoryFilters {
  q: string;
  company: number | "";
  verdict: PlacementVerdict | "";
  placement_type: PlacementTypeKey | "";
  batch: number | "";
  branch: string;
  sort: "helpful" | "recent" | "batch" | "company";
  page: number;
  limit?: number;
}

export function placementTypeLabel(key: PlacementTypeKey): string {
  return PLACEMENT_TYPE_LABELS[key] ?? key;
}

export function placementStoriesPath(filters: PlacementStoryFilters): string {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.company !== "") params.set("company", String(filters.company));
  if (filters.verdict) params.set("verdict", filters.verdict);
  if (filters.placement_type) {
    params.set("placement_type", filters.placement_type);
  }
  if (filters.batch !== "") params.set("batch", String(filters.batch));
  if (filters.branch) params.set("branch", filters.branch);
  params.set("sort", filters.sort);
  params.set("page", String(filters.page));
  params.set("limit", String(filters.limit ?? 12));
  return `/placements/stories?${params.toString()}`;
}

export function verdictLabel(verdict: PlacementVerdict): string {
  return verdict === "rejected" ? "Rejected" : "Selected";
}
