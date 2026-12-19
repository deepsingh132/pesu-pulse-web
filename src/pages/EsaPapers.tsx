import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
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
  const allYears = activeSemester.subjects
    .flatMap((subject) => subject.papers.map((paper) => paper.year))
    .sort();
  const yearRange =
    allYears.length > 0 ? `${allYears[0]}–${allYears[allYears.length - 1]}` : "";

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
          <ArrowLeft className="size-3" aria-hidden="true" /> Study
        </Link>
        <div className="mt-2 flex items-start justify-between gap-3 sm:items-center">
          <div className="min-w-0">
            <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[30px]">
              ESA Paper Vault
            </h1>
            <p className="mt-1 max-w-2xl text-[13px] leading-5 text-muted">
              Previous end-semester papers by subject and year — links open on
              the PES-ESA archive.
            </p>
          </div>
          <a
            href={ESA_SOURCE_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="shrink-0"
          >
            <Button size="sm" variant="secondary" className="whitespace-nowrap">
              <span className="sm:hidden">PES-ESA</span>
              <span className="hidden sm:inline">Open PES-ESA</span>
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </Button>
          </a>
        </div>
      </header>

      <Card className="p-3 sm:p-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Semester"
              className="flex w-full gap-1 overflow-x-auto rounded-xl border border-line bg-canvas/50 p-1 sm:w-auto sm:min-w-0"
            >
              {ESA_SEMESTERS.map((item) => {
                const count = item.subjects.reduce(
                  (total, subject) => total + subject.papers.length,
                  0,
                );
                const selected = semester === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => {
                      setSemester(item.key);
                      setQuery("");
                      setYear("all");
                    }}
                    className={cx(
                      "inline-flex flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition sm:flex-none sm:px-3",
                      selected
                        ? "bg-elevated text-ink"
                        : "text-dim hover:text-ink",
                    )}
                  >
                    <span className="sm:hidden">
                      {item.label.replace("Semester", "Sem")}
                    </span>
                    <span className="hidden sm:inline">{item.label}</span>
                    <span
                      className={cx(
                        "rounded-md px-1.5 py-0.5 font-mono text-[10px]",
                        selected
                          ? "bg-lime/10 text-lime"
                          : "bg-elevated text-dim",
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="hidden items-center gap-2 sm:flex">
              <Badge tone="muted">
                {paperCount} paper{paperCount === 1 ? "" : "s"}
              </Badge>
              <Badge tone="muted">
                {subjectCount} subject{subjectCount === 1 ? "" : "s"}
              </Badge>
            </div>
          </div>

          <div className="border-t border-line/60 pt-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-dim" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search papers or subject codes…"
                  aria-label="Search ESA papers"
                  className="w-full rounded-xl border border-line bg-surface py-2 pl-9 pr-3 text-xs text-ink outline-none placeholder:text-dim focus:border-lime/50"
                />
              </label>
              <div className="flex flex-wrap gap-1.5">
                {["all", ...ESA_YEARS].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={year === value}
                    onClick={() => setYear(value)}
                    className={cx(
                      "rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition",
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
            <div className="mt-3 flex items-center justify-between text-[10px] text-dim sm:hidden">
              <span>
                {paperCount} paper{paperCount === 1 ? "" : "s"} · {subjectCount}{" "}
                subject{subjectCount === 1 ? "" : "s"}
              </span>
              {yearRange ? <span>{yearRange}</span> : null}
            </div>
          </div>
        </div>
      </Card>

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
        <div className="grid items-start gap-3 lg:grid-cols-2">
          {shownSubjects.map((subject) => {
            const isCollapsed = !filtering && collapsed.has(subject.id);
            return (
              <Card key={subject.id} className="overflow-hidden">
                <button
                  type="button"
                  aria-expanded={!isCollapsed}
                  onClick={() => toggleSubject(subject.id)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-elevated/40"
                >
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-xl border-2 bg-elevated text-[11px] font-bold tracking-wide text-ink"
                    style={{
                      borderColor: subject.color,
                      backgroundColor: `${subject.color}14`,
                    }}
                    aria-hidden="true"
                  >
                    {subject.id}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">
                      {subject.name}
                    </span>
                    <span className="text-[11px] text-dim">
                      {subject.papers.length} paper
                      {subject.papers.length === 1 ? "" : "s"}
                    </span>
                  </span>
                  {isCollapsed ? (
                    <ChevronDown
                      className="size-4 shrink-0 text-dim"
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronUp
                      className="size-4 shrink-0 text-dim"
                      aria-hidden="true"
                    />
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
                          className="size-4 shrink-0 text-sky"
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium text-ink">
                            {paper.title}
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] text-dim">
                            {paper.code}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-dim">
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
