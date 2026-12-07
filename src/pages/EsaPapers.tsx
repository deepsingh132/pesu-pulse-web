import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  Search,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import {
  Badge,
  Button,
  Card,
  EmptyState,
  cx,
} from "../components/ui";
import {
  ESA_AUTHOR,
  ESA_SEMESTERS,
  ESA_SOURCE_NAME,
  ESA_SOURCE_URL,
  ESA_YEARS,
} from "../lib/esaPapers";

export function EsaPapersPage() {
  const [semester, setSemester] = useState(ESA_SEMESTERS[0].key);
  const [year, setYear] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  useEffect(() => {
    setCollapsed(new Set());
  }, [semester]);

  const activeSemester = ESA_SEMESTERS.find((item) => item.key === semester) ??
    ESA_SEMESTERS[0];
  const needle = query.trim().toLowerCase();
  const filtering = Boolean(needle) || year !== "all";

  const subjects = useMemo(() => {
    return activeSemester.subjects.map((subject) => ({
      ...subject,
      papers: subject.papers.filter((paper) => {
        if (year !== "all" && paper.year !== year) return false;
        if (!needle) return true;
        return `${subject.name} ${subject.id} ${paper.title} ${paper.code}`
          .toLowerCase()
          .includes(needle);
      }),
    }));
  }, [activeSemester, needle, year]);

  const shownSubjects = filtering
    ? subjects.filter((subject) => subject.papers.length > 0)
    : subjects;
  const paperCount = subjects.reduce(
    (total, subject) => total + subject.papers.length,
    0,
  );
  const subjectCount = subjects.filter(
    (subject) => subject.papers.length > 0,
  ).length;

  function toggleSubject(id: string) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="space-y-5">
      <header>
        <Link
          to="/study"
          className="inline-flex items-center gap-1 text-[11px] text-dim hover:text-ink"
        >
          <ArrowLeft className="size-3" /> Study
        </Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-dim">
              <FileText className="size-3.5" /> ESA Paper Vault
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
              Previous end-semester papers
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Semester-wise ESA question papers grouped by subject and year.
              Papers open on the original archive.
            </p>
          </div>
          <a href={ESA_SOURCE_URL} target="_blank" rel="noreferrer noopener">
            <Button size="sm" variant="secondary">
              Open PES-ESA <ExternalLink className="size-3.5" />
            </Button>
          </a>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div
          role="tablist"
          aria-label="Semester"
          className="flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1"
        >
          {ESA_SEMESTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={semester === item.key}
              onClick={() => {
                setSemester(item.key);
                setQuery("");
                setYear("all");
              }}
              className={cx(
                "shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-medium transition",
                semester === item.key
                  ? "bg-elevated text-ink"
                  : "text-dim hover:text-ink",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <Badge tone="muted">
          {paperCount} paper{paperCount === 1 ? "" : "s"}
        </Badge>
        <Badge tone="muted">
          {subjectCount} subject{subjectCount === 1 ? "" : "s"}
        </Badge>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-dim" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search papers or subject codes…"
            aria-label="Search ESA papers"
            className="w-full rounded-xl border border-line bg-surface py-2 pl-9 pr-3 text-xs text-ink outline-none placeholder:text-dim focus:border-lime/50"
          />
        </label>
        <div className="flex flex-wrap gap-1">
          {["all", ...ESA_YEARS].map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={year === value}
              onClick={() => setYear(value)}
              className={cx(
                "rounded-lg border px-2.5 py-1.5 text-[10px] font-medium transition",
                year === value
                  ? "border-lime/40 bg-lime/10 text-lime"
                  : "border-line text-dim hover:text-ink",
              )}
            >
              {value === "all" ? "All years" : value}
            </button>
          ))}
        </div>
      </div>

      {activeSemester.subjects.length === 0 ? (
        <Card>
          <EmptyState
            title="No papers for this semester yet"
            body={`${ESA_SOURCE_NAME} has not added papers for ${activeSemester.label} yet. Check the original archive for updates.`}
            action={
              <a href={ESA_SOURCE_URL} target="_blank" rel="noreferrer noopener">
                <Button variant="secondary">Open PES-ESA</Button>
              </a>
            }
          />
        </Card>
      ) : shownSubjects.length === 0 ? (
        <Card>
          <EmptyState
            title="No matching papers"
            body="Try a different subject code, year or search word."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery("");
                  setYear("all");
                }}
              >
                Clear filters
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-2">
          {shownSubjects.map((subject) => {
            const isCollapsed =
              !filtering && collapsed.has(subject.id);
            return (
              <Card key={subject.id} className="overflow-hidden">
                <button
                  type="button"
                  aria-expanded={!isCollapsed}
                  onClick={() => toggleSubject(subject.id)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-elevated/40"
                >
                  <span
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg border-2 bg-elevated text-[9px] font-bold text-ink"
                    style={{ borderColor: subject.color }}
                  >
                    {subject.id}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">
                      {subject.name}
                    </span>
                    <span className="text-[10px] text-dim">
                      {subject.papers.length} paper
                      {subject.papers.length === 1 ? "" : "s"}
                    </span>
                  </span>
                  {isCollapsed ? (
                    <ChevronRight className="size-4 text-dim" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="size-4 text-dim" aria-hidden="true" />
                  )}
                </button>
                {isCollapsed ? null : subject.papers.length === 0 ? (
                  <p className="border-t border-line/60 px-4 py-3 text-[11px] text-dim">
                    No papers have been added for this subject yet.
                  </p>
                ) : (
                  <div className="divide-y divide-line/60 border-t border-line/60">
                    {subject.papers.map((paper) => (
                      <a
                        key={`${paper.url}-${paper.title}`}
                        href={paper.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="group flex items-center gap-3 px-4 py-2.5 transition hover:bg-elevated/50"
                      >
                        <FileText
                          className="size-4 shrink-0 text-rose-400"
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium text-ink">
                            {paper.title}
                          </span>
                          <span className="block truncate text-[11px] text-dim">
                            {paper.code}
                          </span>
                        </span>
                        <span className="shrink-0 text-[10px] text-dim">
                          {paper.year}
                        </span>
                        <ExternalLink
                          className="size-3.5 shrink-0 text-dim transition group-hover:text-sky"
                          aria-hidden="true"
                        />
                      </a>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <p className="text-[10px] leading-relaxed text-dim">
        Linked archive and PDFs:{" "}
        <a
          href={ESA_SOURCE_URL}
          target="_blank"
          rel="noreferrer noopener"
          className="text-sky hover:underline"
        >
          {ESA_SOURCE_NAME} ({new URL(ESA_SOURCE_URL).host})
        </a>
        , by developer {ESA_AUTHOR}. This page only lists links to the original
        archive; it does not re-host the PDFs.
      </p>
    </div>
  );
}
