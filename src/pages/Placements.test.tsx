import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { clearPrefetchedApi } from "../lib/useApi";
import type {
  PlacementCatalog,
  PlacementStoriesResponse,
  PlacementStoryDetail,
  PlacementStorySummary,
} from "../lib/placementTales";
import { PlacementsPage } from "./Placements";

const mocks = vi.hoisted(() => {
  class MockApiError extends Error {
    status: number;
    constructor(message: string, status = 400) {
      super(message);
      this.name = "ApiError";
      this.status = status;
    }
  }
  return {
    ApiError: MockApiError,
    api: { get: vi.fn() },
  };
});

vi.mock("../lib/api", () => ({
  api: mocks.api,
  ApiError: mocks.ApiError,
}));

const companyStory: PlacementStorySummary = {
  id: 101,
  company_id: 10,
  company: "Acme",
  company_logo_url: "/api/placements/companies/10/logo",
  author: "Anonymous",
  anonymous: true,
  job_title: "Software Engineer Intern",
  verdict: "selected",
  batch_of: 2027,
  year_placed: 2026,
  placement_types: ["internship_fte"],
  branch: "B.Tech CSE",
  interview_rounds: 3,
  has_compensation: true,
  has_tips: true,
  upvote: 42,
  downvote: 2,
  created_at: "2026-12-01T10:00:00Z",
  source_url: "https://pesu-placement-tales.vercel.app/browse/10/101",
  excerpt: "Round 1 was an online assessment on graphs.",
};

const rejectedStory: PlacementStorySummary = {
  ...companyStory,
  id: 102,
  author: "Asha Rao",
  anonymous: false,
  job_title: "ML Intern",
  verdict: "rejected",
  placement_types: ["internship_only"],
  branch: "B.Tech AIML",
  interview_rounds: 1,
  upvote: 8,
  downvote: 0,
  source_url: "https://pesu-placement-tales.vercel.app/browse/10/102",
  excerpt: "Rejected after the first technical round.",
};

const storyMarkdown = `# Interview & Offer — Acme
## About Me
- **Branch:** B.Tech CSE
## Interview Experience
- **Round 1**
  - **Description:** Online assessment
  - **Key questions:** Graphs and OS
`;

const catalogStories = [
  { ...companyStory, markdown: storyMarkdown },
  {
    ...rejectedStory,
    markdown: `# Interview & Offer — Acme
## About Me
- **Branch:** B.Tech AIML
## Interview Experience
- **Round 1**
  - **Description:** Screening call
`,
  },
];

const catalog: PlacementCatalog = {
  source: {
    name: "PESU Placement Tales",
    url: "https://pesu-placement-tales.vercel.app/",
    repository:
      "https://github.com/karthik2603-theBrogrammer/pesu-placement-tales",
    license: "MIT",
    last_synced_at: "2026-12-24T10:00:00Z",
    last_attempted_at: "2026-12-24T10:00:00Z",
    status: "ok",
    error: null,
  },
  totals: { companies: 1, stories: 2, selected: 1, rejected: 1 },
  facets: {
    branches: [
      { value: "B.Tech CSE", count: 1 },
      { value: "B.Tech AIML", count: 1 },
    ],
    batches: [
      { value: 2027, count: 1 },
      { value: 2025, count: 1 },
    ],
    placement_types: [
      { key: "internship_fte", label: "Intern + FTE", count: 1 },
      { key: "internship_only", label: "Intern only", count: 1 },
    ],
    rounds: [
      { value: 1, count: 1 },
      { value: 3, count: 1 },
    ],
  },
  companies: [
    {
      id: 10,
      name: "Acme",
      description: "Acme description",
      logo_url: "/api/placements/companies/10/logo",
      story_count: 2,
      selected_count: 1,
      rejected_count: 1,
      branches: ["B.Tech AIML", "B.Tech CSE"],
      placement_types: ["internship_fte", "internship_only"],
      batches: [2027, 2025],
      latest_batch: 2027,
      upvote_total: 50,
      latest_created_at: "2026-12-01T10:00:00Z",
    },
  ],
  top_stories: [companyStory, rejectedStory],
  recent_stories: [companyStory, rejectedStory],
  catalog: {
    mode: "client",
    reason: null,
    gzip_bytes: 1200,
    stories: catalogStories,
    limits: { max_stories: 300, max_gzip_kb: 400 },
  },
};

const storiesResponse: PlacementStoriesResponse = {
  items: [companyStory, rejectedStory],
  page: 1,
  limit: 12,
  total: 2,
  pages: 1,
  has_previous: false,
  has_next: false,
};

const detail: PlacementStoryDetail = {
  ...companyStory,
  markdown: storyMarkdown,
  related: [{ ...rejectedStory }],
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/placements"]}>
      <PlacementsPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  clearPrefetchedApi();
  mocks.api.get.mockReset();
  mocks.api.get.mockImplementation((path: string) => {
    if (path === "/placements/catalog") return Promise.resolve(catalog);
    if (path.startsWith("/placements/stories?")) {
      return Promise.resolve(storiesResponse);
    }
    if (path === "/placements/stories/101") return Promise.resolve(detail);
    if (path === "/placements/stories/102") {
      return Promise.resolve({ ...detail, ...rejectedStory, id: 102 });
    }
    return Promise.reject(new mocks.ApiError("not found", 404));
  });
});

describe("PlacementsPage", () => {
  it("renders insights, credits and stories, and opens a story from the loaded catalog", async () => {
    renderPage();

    expect(
      await screen.findByRole("heading", { name: "Placement Tales" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "PESU Placement Tales" }).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(/MIT licensed/).length).toBeGreaterThan(0);
    expect(
      screen.getByRole("link", { name: /Open Placement Tales/ }),
    ).toHaveAttribute("href", "https://pesu-placement-tales.vercel.app/");
    expect(
      document.querySelector(
        'img[src="/api/placements/companies/10/logo"]',
      ),
    ).toHaveAttribute("loading", "lazy");
    expect(screen.getByText("Patterns across stories")).toBeInTheDocument();
    expect(screen.getByText("Outcome mix")).toBeInTheDocument();

    const cards = await screen.findAllByRole("button", {
      name: /Software Engineer Intern/,
    });
    fireEvent.click(cards[cards.length - 1]);

    expect(
      await screen.findByRole("heading", {
        name: "Software Engineer Intern",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Shared by Anonymous/)).toBeInTheDocument();
    expect(screen.getAllByText("Description:").length).toBeGreaterThan(0);
    expect(screen.getByText("Graphs and OS")).toBeInTheDocument();
    expect(screen.getByText("More from Acme")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Open original \/ vote/ }),
    ).toHaveAttribute(
      "href",
      "https://pesu-placement-tales.vercel.app/browse/10/101",
    );

    // The entire page used only the catalog request; no detail or list calls.
    expect(mocks.api.get.mock.calls.map(([path]) => String(path))).toEqual([
      "/placements/catalog",
    ]);

    fireEvent.click(
      screen.getByRole("button", { name: /All placement stories/ }),
    );
    expect(
      await screen.findByRole("heading", { name: "Placement Tales" }),
    ).toBeInTheDocument();
  });

  it("searches and filters instantly on the client without extra API requests", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Placement Tales" });
    expect(await screen.findByText("2 stories")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Search placement stories"), {
      target: { value: "graphs" },
    });
    expect(screen.getByText("1 story matching your filters")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Search placement stories"), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByLabelText("Verdict"));
    fireEvent.click(screen.getByRole("option", { name: "Rejected" }));
    expect(screen.getByText("1 story matching your filters")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Branch"));
    fireEvent.click(screen.getByRole("option", { name: /B\.Tech CSE/ }));
    expect(screen.getByText("No matching stories")).toBeInTheDocument();

    fireEvent.click(
      screen.getAllByRole("button", { name: /Clear filters/ })[0],
    );
    expect(screen.getByText("2 stories")).toBeInTheDocument();

    expect(mocks.api.get.mock.calls.map(([path]) => String(path))).toEqual([
      "/placements/catalog",
    ]);
  });

  it("shows the company directory and filters locally to a company's stories", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Placement Tales" });
    expect(await screen.findByText("2 stories")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "companies" }));
    const companyButton = screen.getByRole("button", {
      name: /Acme description/,
    });
    expect(companyButton).toBeInTheDocument();
    fireEvent.click(companyButton);

    expect(
      await screen.findByText("2 stories matching your filters"),
    ).toBeInTheDocument();
    expect(mocks.api.get.mock.calls.map(([path]) => String(path))).toEqual([
      "/placements/catalog",
    ]);
  });

  it("falls back to paginated server search and detail when the catalog says so", async () => {
    mocks.api.get.mockImplementation((path: string) => {
      if (path === "/placements/catalog") {
        return Promise.resolve({
          ...catalog,
          catalog: {
            ...catalog.catalog,
            mode: "server",
            reason: "too_many_stories",
            gzip_bytes: null,
            stories: [],
          },
        });
      }
      if (path.startsWith("/placements/stories?")) {
        return Promise.resolve(storiesResponse);
      }
      if (path === "/placements/stories/101") return Promise.resolve(detail);
      return Promise.reject(new mocks.ApiError("not found", 404));
    });

    renderPage();
    await screen.findByRole("heading", { name: "Placement Tales" });
    expect(await screen.findByText("2 stories")).toBeInTheDocument();

    await waitFor(() => {
      const paths = mocks.api.get.mock.calls.map(([path]) => String(path));
      expect(
        paths.some((path) => path.startsWith("/placements/stories?")),
      ).toBe(true);
    });

    const cards = await screen.findAllByRole("button", {
      name: /Software Engineer Intern/,
    });
    fireEvent.click(cards[cards.length - 1]);
    expect(
      await screen.findByRole("heading", {
        name: "Software Engineer Intern",
      }),
    ).toBeInTheDocument();
    await waitFor(() => {
      const paths = mocks.api.get.mock.calls.map(([path]) => String(path));
      expect(paths).toContain("/placements/stories/101");
    });
  });
});
