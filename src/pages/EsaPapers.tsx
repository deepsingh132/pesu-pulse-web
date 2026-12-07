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

