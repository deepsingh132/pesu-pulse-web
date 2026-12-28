import {
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  Inbox,
  Search,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Skeleton,
  cx,
} from "../components/ui";
import { JagoCoach } from "../components/JagoCoach";
import { SyllabusCard } from "../components/SyllabusCard";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import type {
  MaterialBookmark,
  MaterialClass,
  MaterialFile,
  MaterialKind,
  MaterialQuestion,
  MaterialRunStatus,
  MaterialSearchHit,
  MaterialSubject,
  MaterialUnit,
} from "../lib/types";
import { useApi } from "../lib/useApi";

const KINDS: { key: MaterialKind; label: string }[] = [
  { key: "slides", label: "Slides" },
  { key: "notes", label: "Notes" },
  { key: "qb", label: "QB" },
  { key: "qa", label: "Q&A" },
  { key: "mcqs", label: "MCQs" },
];

export function MaterialsPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const { data, loading, error, refetch } = useApi<{ subjects: MaterialSubject[] }>(
    "/materials",
  );
  const { data: bookmarkData, refetch: refetchBookmarks } = useApi<{
    bookmarks: MaterialBookmark[];
  }>("/materials/bookmarks");
  const { data: indexRun, refetch: refetchIndexRun } = useApi<MaterialRunStatus>(
    "/materials/index-all/status",
    { pollMs: 4000 },
  );
  const { data: subjectRun, refetch: refetchSubjectRun } =
    useApi<MaterialRunStatus>("/materials/index-subject/active", {
      pollMs: 4000,
    });
  const { data: unitRun, refetch: refetchUnitRun } = useApi<MaterialRunStatus>(
    "/materials/index-unit/active",
    { pollMs: 4000 },
  );
  const [startingAll, setStartingAll] = useState(false);
  const [startingSubject, setStartingSubject] = useState<number | null>(null);
  const [startingUnit, setStartingUnit] = useState<string | null>(null);
  const [unitInfo, setUnitInfo] = useState<
    Record<
      string,
      {
        state: string;
        done: number;
        total: number;
        indexed: number;
        skipped: number;
        indexed_total: number;
      }
    >
  >({});
  const [search, setSearch] = useState("");
  const [hits, setHits] = useState<MaterialSearchHit[]>([]);
  const [hitsIndexed, setHitsIndexed] = useState(0);
  const [searching, setSearching] = useState(false);
  const [openSubject, setOpenSubject] = useState<number | null>(null);
  const [units, setUnits] = useState<Record<number, MaterialUnit[]>>({});
  const [openUnit, setOpenUnit] = useState<string | null>(null);
  const [classes, setClasses] = useState<Record<string, MaterialClass[]>>({});
  const [openClass, setOpenClass] = useState<string | null>(null);
  const [activeKind, setActiveKind] = useState<Record<string, MaterialKind>>({});
  const [files, setFiles] = useState<Record<string, MaterialFile[]>>({});
  const [questions, setQuestions] = useState<Record<string, MaterialQuestion[]>>({});
  const [showAnswers, setShowAnswers] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [indexBusy, setIndexBusy] = useState<string | null>(null);
  const [indexInfo, setIndexInfo] = useState<
    Record<
      string,
      {
        state: string;
        done: number;
        total: number;
        indexed: number;
        skipped: number;
        indexed_total: number;
      }
    >
  >({});
  const [searchNonce, setSearchNonce] = useState(0);
  const inFlight = useRef(new Set<string>());

  useEffect(() => {
    const query = search.trim();
    if (query.length < 2) {
      setHits([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const result = await api.get<{
          results: MaterialSearchHit[];
          indexed: number;
        }>(`/materials/search?q=${encodeURIComponent(query)}`);
        if (cancelled) return;
        setHits(result.results);
        setHitsIndexed(result.indexed);
      } catch {
        if (!cancelled) setHits([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [search, searchNonce]);

  const subjects = data?.subjects ?? [];
  const bookmarks = bookmarkData?.bookmarks ?? [];

  async function toggleSubject(subject: MaterialSubject) {
    const id = subject.subject_id;
    if (openSubject === id) {
      setOpenSubject(null);
      return;
    }
    setOpenSubject(id);
    if (units[id]) return;
    setBusy(`subject-${id}`);
    try {
      const res = await api.get<{ units: MaterialUnit[] }>(
        `/materials/units?subject_id=${id}`,
      );
      setUnits((prev) => ({ ...prev, [id]: res.units }));
    } finally {
      setBusy(null);
    }
  }

  async function refreshUnitStatus(
    subject: MaterialSubject,
    unit: MaterialUnit,
  ) {
    const key = `${subject.subject_id}:${unit.coursecontent_id}`;
    try {
      const status = await api.get<{
        state: string;
        done?: number;
        total?: number;
        indexed?: number;
        skipped?: number;
        indexed_total?: number;
      }>(
        `/materials/index-unit/status?subject_id=${subject.subject_id}&coursecontent_id=${unit.coursecontent_id}`,
      );
      setUnitInfo((prev) => ({
        ...prev,
        [key]: {
          state: status.state,
          done: status.done ?? 0,
          total: status.total ?? 0,
          indexed: status.indexed ?? 0,
          skipped: status.skipped ?? 0,
          indexed_total: status.indexed_total ?? 0,
        },
      }));
    } catch {
      /* status is an enhancement; never block the unit list */
    }
  }

  async function indexUnit(subject: MaterialSubject, unit: MaterialUnit) {
    const key = `${subject.subject_id}:${unit.coursecontent_id}`;
    setStartingUnit(key);
    try {
      const result = await api.post<{ started: boolean }>(
        "/materials/index-unit",
        {
          subject_id: subject.subject_id,
          coursecontent_id: unit.coursecontent_id,
          subject_code: subject.code,
          subject_title: subject.title,
        },
      );
      await refetchUnitRun(true);
      toast.push(
        result.started
          ? `Indexing ${unit.title} one PDF at a time.`
          : "This unit is already being indexed.",
        "success",
      );

      for (let attempt = 0; attempt < 90; attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 3000));
        const status = await api.get<{
          state: string;
          done?: number;
          total?: number;
          indexed?: number;
          skipped?: number;
          indexed_total?: number;
        }>(
          `/materials/index-unit/status?subject_id=${subject.subject_id}&coursecontent_id=${unit.coursecontent_id}`,
        );
        const info = {
          state: status.state,
          done: status.done ?? 0,
          total: status.total ?? 0,
          indexed: status.indexed ?? 0,
          skipped: status.skipped ?? 0,
          indexed_total: status.indexed_total ?? 0,
        };
        setUnitInfo((prev) => ({ ...prev, [key]: info }));
        if (status.state === "queued" || status.state === "running") continue;
        setSearchNonce((value) => value + 1);
        if (status.state === "failed") {
          toast.push("Unit indexing stopped. Try again in a moment.", "error");
        } else if (info.indexed_total) {
          toast.push(
            `Indexed ${info.indexed_total} PDF${
              info.indexed_total === 1 ? "" : "s"
            } in ${unit.title}${info.skipped ? ` · ${info.skipped} skipped` : ""}`,
            "success",
          );
        } else {
          toast.push("No extractable PDF pages found in this unit.", "error");
        }
        break;
      }
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not index this unit.",
        "error",
      );
    } finally {
      setStartingUnit(null);
    }
  }

  async function toggleUnit(subject: MaterialSubject, unit: MaterialUnit) {
    const key = `${subject.subject_id}:${unit.coursecontent_id}`;
    if (openUnit === key) {
      setOpenUnit(null);
      return;
    }
    setOpenUnit(key);
    void refreshUnitStatus(subject, unit);
    if (classes[key]) return;
    setBusy(`unit-${key}`);
    try {
      const res = await api.get<{ classes: MaterialClass[] }>(
        `/materials/classes?subject_id=${subject.subject_id}&coursecontent_id=${unit.coursecontent_id}`,
      );
      setClasses((prev) => ({ ...prev, [key]: res.classes }));
    } finally {
      setBusy(null);
    }
  }

  async function loadKind(
    subject: MaterialSubject,
    unit: MaterialUnit,
    item: MaterialClass,
    kind: MaterialKind,
  ) {
    const classKey = `${subject.subject_id}:${unit.coursecontent_id}:${item.class_no}`;
    const cacheKey = `${classKey}:${kind}`;
    if (kind !== "mcqs") void refreshIndexStatus(subject, unit, item, kind);
    if (kind === "mcqs" ? questions[cacheKey] : files[cacheKey]) return;
    if (inFlight.current.has(cacheKey)) return;
    inFlight.current.add(cacheKey);

    setBusy(cacheKey);
    setErrors((prev) => {
      if (!prev[cacheKey]) return prev;
      const next = { ...prev };
      delete next[cacheKey];
      return next;
    });

    const query = `subject_id=${subject.subject_id}&coursecontent_id=${unit.coursecontent_id}&class_no=${encodeURIComponent(item.class_no)}`;
    try {
      if (kind === "mcqs") {
        const res = await api.get<{ questions: MaterialQuestion[] }>(
          `/materials/mcqs?${query}`,
        );
        setQuestions((prev) => ({ ...prev, [cacheKey]: res.questions }));
      } else {
        const res = await api.get<{ files: MaterialFile[] }>(
          `/materials/files?${query}&kind=${kind}`,
        );
        setFiles((prev) => ({ ...prev, [cacheKey]: res.files }));
      }
    } catch (exc) {
      setErrors((prev) => ({
        ...prev,
        [cacheKey]: exc instanceof Error ? exc.message : "Could not load this tab.",
      }));
    } finally {
      inFlight.current.delete(cacheKey);
      setBusy((current) => (current === cacheKey ? null : current));
    }
  }

  async function toggleClass(
    subject: MaterialSubject,
    unit: MaterialUnit,
    item: MaterialClass,
  ) {
    const key = `${subject.subject_id}:${unit.coursecontent_id}:${item.class_no}`;
    if (openClass === key) {
      setOpenClass(null);
      return;
    }
    setOpenClass(key);
    await loadKind(subject, unit, item, activeKind[key] ?? "slides");
  }

  function pickKind(
    subject: MaterialSubject,
    unit: MaterialUnit,
    item: MaterialClass,
    kind: MaterialKind,
  ) {
    const key = `${subject.subject_id}:${unit.coursecontent_id}:${item.class_no}`;
    setActiveKind((prev) => ({ ...prev, [key]: kind }));
    void loadKind(subject, unit, item, kind);
  }

  async function refreshIndexStatus(
    subject: MaterialSubject,
    unit: MaterialUnit,
    item: MaterialClass,
    kind: MaterialKind,
  ) {
    const key = `index-${subject.subject_id}-${unit.coursecontent_id}-${item.class_no}-${kind}`;
    const query = new URLSearchParams({
      subject_id: String(subject.subject_id),
      coursecontent_id: String(unit.coursecontent_id),
      class_no: item.class_no,
      kind,
    });
    try {
      const status = await api.get<{
        state: string;
        done?: number;
        total?: number;
        indexed?: number;
        skipped?: number;
        indexed_total?: number;
      }>(`/materials/index/status?${query.toString()}`);
      setIndexInfo((prev) => ({
        ...prev,
        [key]: {
          state: status.state,
          done: status.done ?? 0,
          total: status.total ?? 0,
          indexed: status.indexed ?? 0,
          skipped: status.skipped ?? 0,
          indexed_total: status.indexed_total ?? 0,
        },
      }));
    } catch {
      /* status is an enhancement; never block the file list */
    }
  }

  async function indexKind(
    subject: MaterialSubject,
    unit: MaterialUnit,
    item: MaterialClass,
    kind: MaterialKind,
  ) {
    const key = `index-${subject.subject_id}-${unit.coursecontent_id}-${item.class_no}-${kind}`;
    const prior = indexInfo[key];
    if (
      prior &&
      ["queued", "running", "done", "partial"].includes(prior.state)
    ) {
      return;
    }
    setIndexBusy(key);
    setIndexInfo((prev) => ({
      ...prev,
      [key]: {
        state: "queued",
        done: 0,
        total: 0,
        indexed: 0,
        skipped: 0,
        indexed_total: prev[key]?.indexed_total ?? 0,
      },
    }));
    try {
      const started = await api.post<{ started: boolean }>("/materials/index", {
        subject_id: subject.subject_id,
        coursecontent_id: unit.coursecontent_id,
        class_no: item.class_no,
        kind,
        subject_code: subject.code,
        subject_title: subject.title,
      });
      toast.push(
        started.started
          ? "Indexing PDFs in the background — search will fill in as pages are read."
          : "This tab is already being indexed.",
        "success",
      );

      const query = new URLSearchParams({
        subject_id: String(subject.subject_id),
        coursecontent_id: String(unit.coursecontent_id),
        class_no: item.class_no,
        kind,
      });
      // The server budgets the job to four minutes; poll a little longer so the
      // final count is shown even on the constrained VM.
      for (let attempt = 0; attempt < 90; attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 3000));
        const status = await api.get<{
          state: string;
          done?: number;
          total?: number;
          indexed?: number;
          skipped?: number;
          indexed_total?: number;
        }>(`/materials/index/status?${query.toString()}`);
        const info = {
          state: status.state,
          done: status.done ?? 0,
          total: status.total ?? 0,
          indexed: status.indexed ?? 0,
          skipped: status.skipped ?? 0,
          indexed_total: status.indexed_total ?? 0,
        };
        setIndexInfo((prev) => ({ ...prev, [key]: info }));
        if (status.state === "queued" || status.state === "running") continue;
        setSearchNonce((value) => value + 1);
        if (status.state === "failed") {
          toast.push("Indexing stopped. Try again in a moment.", "error");
        } else if (info.indexed_total) {
          toast.push(
            `Indexed ${info.indexed_total} PDF${
              info.indexed_total === 1 ? "" : "s"
            } for search${info.skipped ? ` · ${info.skipped} skipped` : ""}`,
            "success",
          );
        } else {
          toast.push("No extractable PDF pages found in this tab.", "error");
        }
        break;
      }
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not index this class.",
        "error",
      );
    } finally {
      setIndexBusy(null);
    }
  }

  function fileHref(
    file: MaterialFile,
    context: {
      subject: MaterialSubject;
      unit: MaterialUnit;
      item: MaterialClass;
      kind: MaterialKind;
    },
    download = false,
  ) {
    const query = new URLSearchParams();
    if (file.source === "course") query.set("source", "course");
    if (download) query.set("download", "1");
    query.set("title", file.title);
    query.set("subject_id", String(context.subject.subject_id));
    query.set("subject_code", context.subject.code);
    query.set("subject_title", context.subject.title);
    query.set("coursecontent_id", String(context.unit.coursecontent_id));
    query.set("class_no", context.item.class_no);
    query.set("kind", context.kind);
    return `/api/materials/file/${file.doc_id}?${query.toString()}`;
  }

  async function rememberFile(
    subject: MaterialSubject,
    unit: MaterialUnit,
    item: MaterialClass,
    file: MaterialFile,
    kind: MaterialKind,
  ): Promise<number | null> {
    try {
      const saved = await api.post<{ id: number }>("/materials/bookmarks", {
        label: file.title,
        href: fileHref(file, { subject, unit, item, kind }),
        kind: "file",
        subject_id: subject.subject_id,
        coursecontent_id: unit.coursecontent_id,
        class_no: item.class_no,
        doc_id: file.doc_id,
        source: file.source,
      });
      await refetchBookmarks(true);
      return saved.id;
    } catch {
      /* bookmarking should never block opening the file */
      return null;
    }
  }

  async function openFile(
    subject: MaterialSubject,
    unit: MaterialUnit,
    item: MaterialClass,
    file: MaterialFile,
    kind: MaterialKind,
  ) {
    const href = fileHref(file, { subject, unit, item, kind });
    const id = await rememberFile(subject, unit, item, file, kind);
    const params = new URLSearchParams({ href, title: file.title });
    if (id) params.set("bookmark", String(id));
    navigate(`/materials/view?${params.toString()}`);
  }

  function viewerHref(bookmark: MaterialBookmark, page?: number) {
    const params = new URLSearchParams({
      href: bookmark.href,
      title: bookmark.label,
      bookmark: String(bookmark.id),
    });
    if (page) params.set("page", String(page));
    return `/materials/view?${params.toString()}`;
  }

  async function indexSubject(subject: MaterialSubject) {
    setStartingSubject(subject.subject_id);
    try {
      const result = await api.post<{ started: boolean }>(
        "/materials/index-subject",
        {
          subject_id: subject.subject_id,
          subject_code: subject.code,
          subject_title: subject.title,
        },
      );
      await refetchSubjectRun(true);
      toast.push(
        result.started
          ? `Indexing ${subject.code || subject.title} one PDF at a time. Sit back and relax.`
          : "That subject is already being indexed.",
        "success",
      );
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not index this subject.",
        "error",
      );
    } finally {
      setStartingSubject(null);
    }
  }

  async function startAllIndex() {
    setStartingAll(true);
    try {
      const result = await api.post<{ started: boolean }>("/materials/index-all");
      await refetchIndexRun(true);
      toast.push(
        result.started
          ? "Indexing every PDF in the background. Sit back and relax — this runs one file at a time."
          : "An indexing run is already in progress.",
        "success",
      );
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not start indexing.",
        "error",
      );
    } finally {
      setStartingAll(false);
    }
  }

  async function removeBookmark(id: number) {
    try {
      await api.del(`/materials/bookmarks/${id}`);
      await refetchBookmarks(true);
    } catch {
      /* ignore */
    }
  }

  const subjectRunActive =
    subjectRun?.state === "queued" || subjectRun?.state === "running";
  const filteredSubjects = subjects.filter((subject) => {
    const needle = search.trim().toLowerCase();
    if (!needle) return true;
    return `${subject.title} ${subject.code}`.toLowerCase().includes(needle);
  });
  const indexRunning =
    indexRun?.state === "queued" || indexRun?.state === "running";
  const indexDisabled =
    subjectRunActive || indexRunning || startingAll;

  return (
    <div className="space-y-3 lg:space-y-6">
      <header className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-[30px] font-semibold leading-9 tracking-[-0.02em] text-ink">
            Course materials
          </h1>
          <p className="mt-1 max-w-[538px] text-[13px] leading-5 text-muted">
            <span className="hidden sm:inline">
              Slides, notes, question banks and MCQs from the portal — indexed
              privately for search.
            </span>
            <span className="sm:hidden">
              Slides, notes, question banks &amp; MCQs — searchable.
            </span>
          </p>
        </div>
        <div className="hidden shrink-0 flex-wrap items-center gap-3 lg:flex">
          <button
            type="button"
            onClick={() => void startAllIndex()}
            disabled={indexDisabled}
            data-tooltip="Index every PDF sequentially in the background"
            className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-line bg-elevated px-2.5 text-xs font-semibold text-ink transition hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Search className="size-3.5" aria-hidden="true" />
            {indexRunning ? "Indexing…" : startingAll ? "Starting…" : "Index all PDFs"}
          </button>
          <Link
            to="/study/esa-papers"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition hover:text-ink"
          >
            <FileText className="size-3.5" aria-hidden="true" /> ESA papers
          </Link>
          <Link
            to="/share"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition hover:text-ink"
          >
            <Inbox className="size-3.5" aria-hidden="true" /> Shared inbox
          </Link>
        </div>
      </header>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-dim"
          aria-hidden="true"
        />
        <input
          aria-label="Search course titles, codes, or text inside PDFs"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search courses or inside PDFs…"
          className="h-[42px] w-full rounded-[10px] border border-line bg-surface pl-10 pr-12 text-[13px] text-ink outline-none placeholder:text-muted focus:border-lime/60 lg:h-12 lg:pl-11 lg:pr-14"
        />
        <kbd
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 items-center rounded-lg border border-line bg-elevated px-1.5 py-0.5 text-[10px] font-medium leading-3 text-dim sm:inline-flex"
        >
          ⌘K
        </kbd>
      </div>

      <div className="grid h-[34px] grid-cols-3 gap-2 lg:hidden">
        <button
          type="button"
          onClick={() => void startAllIndex()}
          disabled={indexDisabled}
          className="inline-flex h-[34px] min-w-0 items-center justify-center gap-1 rounded-[10px] border border-lime/24 bg-lime/12 px-2 text-[11px] font-semibold text-success transition disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Search className="size-3 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {indexRunning ? "Indexing…" : "Index all PDFs"}
          </span>
        </button>
        <Link
          to="/study/esa-papers"
          className="inline-flex h-[34px] min-w-0 items-center justify-center gap-1 rounded-[10px] border border-line bg-surface px-2 text-[11px] font-semibold text-muted transition hover:text-ink"
        >
          <FileText className="size-3 shrink-0" aria-hidden="true" />
          <span className="truncate">ESA papers</span>
        </Link>
        <Link
          to="/share"
          className="inline-flex h-[34px] min-w-0 items-center justify-center gap-1 rounded-[10px] border border-line bg-surface px-2 text-[11px] font-semibold text-muted transition hover:text-ink"
        >
          <Inbox className="size-3 shrink-0" aria-hidden="true" />
          <span className="truncate">Shared inbox</span>
        </Link>
      </div>

      {search.trim().length >= 2 ? (
        <Card>
          <CardHeader
            title="Inside course PDFs"
            subtitle={
              searching
                ? "Searching your indexed files…"
                : `${hitsIndexed} file${hitsIndexed === 1 ? "" : "s"} indexed on this account`
            }
            icon={<Search className="size-4" />}
          />
          {searching ? (
            <div className="space-y-2 p-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : hits.length ? (
            <div className="divide-y divide-line/60">
              {hits.map((hit) => (
                <Link
                  key={hit.id}
                  to={hit.href}
                  className="block px-4 py-3 transition hover:bg-elevated/60"
                >
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <p className="min-w-0 flex-1 truncate text-xs font-semibold text-ink">
                      {hit.title}
                    </p>
                    <span className="shrink-0 font-mono text-[10px] text-dim">
                      {hit.page ? `p. ${hit.page}` : hit.kind}
                      {hit.page_count ? ` / ${hit.page_count}` : ""}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-dim">
                    {[
                      hit.subject_code || hit.subject_title,
                      hit.class_no ? `Class ${hit.class_no}` : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted">
                    {hit.snippet || "No readable text on this page."}
                  </p>
                </Link>
              ))}
            </div>
          ) : (
            <div className="px-4 py-4 text-[11px] leading-relaxed text-muted">
              No match inside the PDFs you have opened so far. Open a PDF once
              and its text becomes searchable here. Course titles still filter
              the list below.
            </div>
          )}
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_376px] lg:items-start lg:gap-x-6 lg:gap-y-5">
        <section className="order-3 overflow-hidden rounded-[14px] border border-line bg-surface lg:order-none lg:col-start-1 lg:row-start-1">
          <div className="flex items-center justify-between gap-3 px-3.5 pb-2.5 pt-3.5 lg:px-[18px] lg:pb-2.5 lg:pt-3.5">
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold leading-5 tracking-[-0.005em] text-ink">
                My courses
              </h2>
              <p className="mt-0.5 text-[11px] leading-[15px] text-dim">
                Pick a subject to open its materials
              </p>
            </div>
            <p className="shrink-0 text-[11px] leading-4 text-dim">
              {filteredSubjects.length} subject
              {filteredSubjects.length === 1 ? "" : "s"}
            </p>
          </div>
          {loading && !data ? (
            <div className="space-y-2 px-3.5 pb-4 lg:px-[18px]">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : error ? (
            <ErrorState
              title="Could not load courses"
              body={error}
              onRetry={() => void refetch()}
            />
          ) : subjects.length === 0 ? (
            <div className="space-y-3 p-4">
              <EmptyState
                title="No courses found"
                body="Sync once, then try again."
              />
              <JagoCoach
                title="Your PDFs can become searchable"
                action={
                  <Link to="/settings">
                    <Button size="sm" variant="secondary">
                      Pick a semester
                    </Button>
                  </Link>
                }
              >
                Choose your semester in Settings. Then Jago can index the PDFs
                and let you search inside notes, slides and question banks.
              </JagoCoach>
            </div>
          ) : filteredSubjects.length === 0 ? (
            <p className="border-t border-line/70 px-3.5 py-6 text-center text-[11px] text-muted lg:px-[18px]">
              No course matches “{search.trim()}”.
            </p>
          ) : (
            <div className="divide-y divide-line/70 border-t border-line/70">
              {filteredSubjects.map((subject) => (
                <div key={subject.subject_id}>
                  <div className="flex min-h-[48px] items-center gap-2.5 px-3.5 transition hover:bg-elevated/30 lg:h-[72px] lg:gap-3 lg:px-[18px]">
                    <button
                      type="button"
                      onClick={() => void toggleSubject(subject)}
                      aria-expanded={openSubject === subject.subject_id}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left lg:gap-3"
                    >
                      <span className="flex size-[26px] shrink-0 items-center justify-center rounded-lg bg-sky/10 text-sky lg:size-8">
                        <FileText
                          className="size-[13px] lg:size-[15px]"
                          aria-hidden="true"
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold leading-5 text-ink lg:text-sm">
                          {subject.title}
                        </span>
                        <span className="block truncate text-[10px] leading-4 text-dim lg:text-[11px]">
                          {subject.code}
                          {subject.type ? ` · ${subject.type}` : ""}
                        </span>
                        {subjectRunActive &&
                        subjectRun?.subject_id === subject.subject_id ? (
                          <span className="mt-0.5 block truncate text-[10px] text-sky">
                            {subjectRun.current || "Reading PDF links…"}
                          </span>
                        ) : null}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void indexSubject(subject)}
                      disabled={
                        startingSubject !== null ||
                        subjectRunActive ||
                        indexRun?.state === "queued" ||
                        indexRun?.state === "running"
                      }
                      className="hidden shrink-0 items-center gap-1.5 text-[11px] text-muted transition hover:text-ink disabled:cursor-default disabled:opacity-50 lg:inline-flex"
                      data-tooltip={`Index every PDF in ${subject.code || subject.title}, one at a time`}
                    >
                      {subjectRunActive &&
                      subjectRun?.subject_id === subject.subject_id ? (
                        <Search
                          className="size-[11px] animate-pulse"
                          aria-hidden="true"
                        />
                      ) : (
                        <Search className="size-[11px]" aria-hidden="true" />
                      )}
                      {subjectRunActive &&
                      subjectRun?.subject_id === subject.subject_id
                        ? subjectRun.total
                          ? `Indexing ${subjectRun.done}/${subjectRun.total}`
                          : "Starting…"
                        : startingSubject === subject.subject_id
                          ? "Starting…"
                          : "Index PDFs"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleSubject(subject)}
                      aria-label={`${
                        openSubject === subject.subject_id ? "Close" : "Open"
                      } materials for ${subject.title}`}
                      aria-expanded={openSubject === subject.subject_id}
                      className="-mr-1 inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-dim transition hover:bg-elevated hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
                    >
                      <ChevronRight
                        className={cx(
                          "size-4 transition",
                          openSubject === subject.subject_id &&
                            "rotate-90 text-lime",
                        )}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  {openSubject === subject.subject_id ? (
                    <div className="border-t border-line/50 bg-elevated/20 px-3 pb-3 pt-2 lg:px-[18px]">
                      {busy === `subject-${subject.subject_id}` ? (
                        <Skeleton className="h-8 w-full" />
                      ) : (
                        (units[subject.subject_id] ?? []).map((unit) => {
                          const key = `${subject.subject_id}:${unit.coursecontent_id}`;
                          const info = unitInfo[key];
                          const activeHere =
                            unitRun?.subject_id === subject.subject_id &&
                            unitRun.coursecontent_id ===
                              unit.coursecontent_id &&
                            ["queued", "running"].includes(unitRun.state);
                          const anotherUnitActive =
                            ["queued", "running"].includes(
                              unitRun?.state ?? "",
                            ) && !activeHere;
                          const checked =
                            info?.state === "done" || info?.state === "partial";
                          const disabled =
                            startingUnit !== null ||
                            startingSubject !== null ||
                            startingAll ||
                            subjectRunActive ||
                            indexRun?.state === "queued" ||
                            indexRun?.state === "running" ||
                            activeHere ||
                            anotherUnitActive ||
                            checked;
                          const label = activeHere
                            ? unitRun?.total
                              ? `Indexing ${unitRun.done}/${unitRun.total}`
                              : "Starting…"
                            : startingUnit === key
                              ? "Starting…"
                              : checked
                                ? info?.indexed_total
                                  ? `Indexed ${info.indexed_total} ✓`
                                  : "No PDFs"
                                : "Index unit";
                          return (
                            <div key={key}>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void toggleUnit(subject, unit)}
                                  className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-muted transition hover:bg-elevated"
                                >
                                  {openUnit === key ? (
                                    <ChevronDown className="size-3.5 shrink-0 text-lime" />
                                  ) : (
                                    <ChevronRight className="size-3.5 shrink-0 text-dim" />
                                  )}
                                  <span className="truncate">{unit.title}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void indexUnit(subject, unit)}
                                  disabled={disabled}
                                  data-tooltip={
                                    checked
                                      ? "This unit was already indexed for search"
                                      : `Index every PDF in ${unit.title}, one at a time`
                                  }
                                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line/60 px-2 py-1 text-[10px] text-dim transition hover:bg-elevated hover:text-ink disabled:cursor-default disabled:opacity-60"
                                >
                                  {checked ? (
                                    <Check className="size-2.5" />
                                  ) : activeHere || startingUnit === key ? (
                                    <Search className="size-2.5 animate-pulse" />
                                  ) : (
                                    <Search className="size-2.5" />
                                  )}
                                  {label}
                                </button>
                              </div>

                              {openUnit === key ? (
                                <div className="ml-6 space-y-0.5 border-l border-line pl-3">
                                  {busy === `unit-${key}` ? (
                                    <Skeleton className="h-6 w-3/4" />
                                  ) : (
                                    (classes[key] ?? [])
                                      .filter(
                                        (c, i, arr) =>
                                          arr.findIndex(
                                            (x) => x.class_no === c.class_no,
                                          ) === i,
                                      )
                                      .map((item) => {
                                        const ckey = `${key}:${item.class_no}`;
                                        const kind =
                                          activeKind[ckey] ?? "slides";
                                        const cacheKey = `${ckey}:${kind}`;
                                        const loadingTab =
                                          busy === cacheKey;
                                        return (
                                          <div key={ckey}>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                void toggleClass(
                                                  subject,
                                                  unit,
                                                  item,
                                                )
                                              }
                                              className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-[11px] text-muted transition hover:bg-elevated"
                                            >
                                              {openClass === ckey ? (
                                                <ChevronDown className="size-3 shrink-0 text-lime" />
                                              ) : (
                                                <ChevronRight className="size-3 shrink-0 text-dim" />
                                              )}
                                              <span className="truncate">
                                                {item.title}
                                              </span>
                                            </button>
                                            {openClass === ckey ? (
                                              <div className="ml-5 space-y-2 py-1">
                                                <div className="flex flex-wrap gap-1">
                                                  {KINDS.map((option) => (
                                                    <button
                                                      key={option.key}
                                                      type="button"
                                                      onClick={() =>
                                                        pickKind(
                                                          subject,
                                                          unit,
                                                          item,
                                                          option.key,
                                                        )
                                                      }
                                                      className={`rounded-full border px-2 py-0.5 text-[10px] transition ${
                                                        kind === option.key
                                                          ? "border-lime/60 bg-lime/10 text-lime"
                                                          : "border-line/60 text-dim hover:bg-elevated"
                                                      }`}
                                                    >
                                                      {option.label}
                                                    </button>
                                                  ))}
                                                  {kind !== "mcqs" ? (
                                                    (() => {
                                                      const key = `index-${subject.subject_id}-${unit.coursecontent_id}-${item.class_no}-${kind}`;
                                                      const info =
                                                        indexInfo[key];
                                                      const running =
                                                        info?.state ===
                                                          "queued" ||
                                                        info?.state ===
                                                          "running";
                                                      const checked =
                                                        info?.state === "done" ||
                                                        info?.state ===
                                                          "partial";
                                                      const finishedEmpty =
                                                        checked &&
                                                        (info?.indexed_total ??
                                                          0) === 0;
                                                      const disabled =
                                                        indexBusy !== null ||
                                                        running ||
                                                        checked ||
                                                        finishedEmpty;
                                                      return (
                                                        <button
                                                          type="button"
                                                          onClick={() =>
                                                            void indexKind(
                                                              subject,
                                                              unit,
                                                              item,
                                                              kind,
                                                            )
                                                          }
                                                          disabled={disabled}
                                                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] transition ${
                                                            checked
                                                              ? "border-line/40 text-dim/70"
                                                              : "border-line/60 text-dim hover:bg-elevated hover:text-ink"
                                                          } disabled:cursor-default disabled:opacity-60`}
                                                          data-tooltip={
                                                            checked
                                                              ? "This tab was already indexed for search"
                                                              : "Download and index this tab's PDFs for search"
                                                          }
                                                        >
                                                          {checked ? (
                                                            <Check className="size-2.5" />
                                                          ) : running ? (
                                                            <Search className="size-2.5 animate-pulse" />
                                                          ) : (
                                                            <Search className="size-2.5" />
                                                          )}
                                                          {running
                                                            ? info?.total
                                                              ? `Indexing ${info.done}/${info.total}`
                                                              : "Starting…"
                                                            : checked
                                                              ? (info?.indexed_total ??
                                                                  0) > 0
                                                                ? `Indexed ${info?.indexed_total} ✓`
                                                                : "No PDFs"
                                                              : "Index PDFs"}
                                                        </button>
                                                      );
                                                    })()
                                                  ) : null}
                                                </div>

                                                {loadingTab ? (
                                                  <Skeleton className="h-6 w-2/3" />
                                                ) : errors[cacheKey] ? (
                                                  <p className="text-[11px] text-danger">
                                                    {errors[cacheKey]}
                                                  </p>
                                                ) : kind === "mcqs" ? (
                                                  <McqList
                                                    questions={
                                                      questions[cacheKey] ?? []
                                                    }
                                                    showAnswers={
                                                      showAnswers[cacheKey] ??
                                                      false
                                                    }
                                                    onToggleAnswers={() =>
                                                      setShowAnswers((prev) => ({
                                                        ...prev,
                                                        [cacheKey]:
                                                          !prev[cacheKey],
                                                      }))
                                                    }
                                                  />
                                                ) : (
                                                    files[cacheKey] ?? []
                                                  ).length === 0 ? (
                                                  <p className="text-[11px] text-dim">
                                                    No{" "}
                                                    {labelFor(
                                                      kind,
                                                    ).toLowerCase()}{" "}
                                                    for this class.
                                                  </p>
                                                ) : (
                                                  (files[cacheKey] ?? []).map(
                                                    (file) => (
                                                      <div
                                                        key={`${file.source}:${file.doc_id}`}
                                                        className="flex items-center gap-1"
                                                      >
                                                        <button
                                                          type="button"
                                                          onClick={() =>
                                                            void openFile(
                                                              subject,
                                                              unit,
                                                              item,
                                                              file,
                                                              kind,
                                                            )
                                                          }
                                                          className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1 text-left text-[11px] text-sky hover:bg-elevated"
                                                        >
                                                          <FileText className="size-3.5 shrink-0" />
                                                          <span className="truncate">
                                                            {file.title}
                                                          </span>
                                                        </button>
                                                        <a
                                                          href={fileHref(
                                                            file,
                                                            {
                                                              subject,
                                                              unit,
                                                              item,
                                                              kind,
                                                            },
                                                            true,
                                                          )}
                                                          aria-label={`Download ${file.title} for offline use`}
                                                          className="tap-target flex shrink-0 items-center justify-center rounded text-dim hover:text-sky"
                                                          data-tooltip="Download for offline"
                                                        >
                                                          <Download
                                                            aria-hidden="true"
                                                            className="size-3"
                                                          />
                                                        </a>
                                                      </div>
                                                    ),
                                                  )
                                                )}
                                              </div>
                                            ) : null}
                                          </div>
                                        );
                                      })
                                  )}
                                </div>
                              ) : null}
                            </div>
                          );
                        })
                      )}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>

        <SyllabusCard className="order-1 lg:order-none lg:col-start-1 lg:row-start-2" />

        <section className="order-2 overflow-hidden rounded-[14px] border-0 bg-transparent lg:order-none lg:col-start-2 lg:row-start-1 lg:border lg:border-line lg:bg-surface">
          <div className="flex items-center justify-between gap-3 pb-2 lg:px-4 lg:pb-2.5 lg:pt-3.5">
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold leading-5 tracking-[-0.005em] text-ink">
                Continue reading
              </h2>
              <p className="mt-0.5 text-[11px] leading-[15px] text-dim">
                Recent files you opened
              </p>
            </div>
            <p className="shrink-0 text-[11px] leading-4 text-dim">
              <span className="lg:hidden">{bookmarks.length} recent</span>
              <span className="hidden lg:inline">
                {bookmarks.length} file{bookmarks.length === 1 ? "" : "s"}
              </span>
            </p>
          </div>

          {bookmarks.length === 0 ? (
            <p className="text-[11px] leading-relaxed text-dim lg:border-t lg:border-line/60 lg:px-4 lg:py-5">
              Files you open appear here so you can jump back in.
            </p>
          ) : (
            <>
              <div className="hidden lg:block lg:divide-y lg:divide-line/60 lg:border-t lg:border-line/60">
                {bookmarks.slice(0, 5).map((bookmark) => {
                  const progress = bookmark.pages
                    ? Math.min(100, (bookmark.page / bookmark.pages) * 100)
                    : 0;
                  return (
                    <div
                      key={bookmark.id}
                      className="group relative flex min-h-[68px] items-center"
                    >
                      <Link
                        to={viewerHref(bookmark, bookmark.page || undefined)}
                        className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2.5"
                      >
                        <span className="flex size-[30px] shrink-0 items-center justify-center rounded-lg bg-sky/10 text-sky">
                          <FileText
                            className="size-[14px]"
                            aria-hidden="true"
                          />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 text-[12px] font-semibold leading-4 text-ink transition group-hover:text-sky">
                            {bookmark.label}
                          </span>
                          <span className="mt-1.5 flex items-center gap-2 text-[10px] text-dim">
                            {bookmark.pages ? (
                              <>
                                <span className="h-1 w-[72px] shrink-0 overflow-hidden rounded-full bg-elevated">
                                  <span
                                    className="block h-full rounded-full bg-lime"
                                    style={{ width: `${progress}%` }}
                                  />
                                </span>
                                <span className="truncate">
                                  Page {Math.max(1, bookmark.page)} of{" "}
                                  {bookmark.pages}
                                </span>
                              </>
                            ) : (
                              <span className="truncate">
                                {bookmark.class_no
                                  ? `Class ${bookmark.class_no}`
                                  : "File"}
                                {" · open"}
                              </span>
                            )}
                            {bookmark.annotation_count ? (
                              <span className="shrink-0 text-sky">
                                · {bookmark.annotation_count} annotation
                                {bookmark.annotation_count === 1 ? "" : "s"}
                              </span>
                            ) : null}
                          </span>
                        </span>
                        <ChevronRight
                          className="size-4 shrink-0 text-dim transition group-hover:text-ink"
                          aria-hidden="true"
                        />
                      </Link>
                      <button
                        type="button"
                        onClick={() => void removeBookmark(bookmark.id)}
                        className="absolute right-3 top-1/2 hidden -translate-y-1/2 items-center justify-center rounded-md bg-surface p-1.5 text-dim transition hover:text-danger group-hover:inline-flex focus-visible:inline-flex"
                        aria-label={`Remove ${bookmark.label}`}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 lg:hidden">
                {bookmarks.slice(0, 5).map((bookmark) => {
                  const progress = bookmark.pages
                    ? Math.min(100, (bookmark.page / bookmark.pages) * 100)
                    : 0;
                  return (
                    <Link
                      key={bookmark.id}
                      to={viewerHref(bookmark, bookmark.page || undefined)}
                      className="flex h-[92px] w-[240px] shrink-0 flex-col justify-between rounded-[14px] border border-line bg-surface px-3 py-[11px] text-left transition active:bg-elevated/50"
                    >
                      <span className="flex items-start gap-2">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-sky/10 text-sky">
                          <FileText
                            className="size-3"
                            aria-hidden="true"
                          />
                        </span>
                        <span className="line-clamp-2 text-[12px] font-semibold leading-4 text-ink">
                          {bookmark.label}
                        </span>
                      </span>
                      <span className="flex items-center gap-2">
                        {bookmark.pages ? (
                          <>
                            <span className="h-1 w-20 shrink-0 overflow-hidden rounded-full bg-elevated">
                              <span
                                className="block h-full rounded-full bg-lime"
                                style={{ width: `${progress}%` }}
                              />
                            </span>
                            <span className="truncate text-[10px] text-dim">
                              Page {Math.max(1, bookmark.page)} of{" "}
                              {bookmark.pages}
                            </span>
                          </>
                        ) : (
                          <span className="truncate text-[10px] text-dim">
                            {bookmark.class_no
                              ? `Class ${bookmark.class_no}`
                              : "File"}
                            {" · open"}
                          </span>
                        )}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {indexRun && indexRun.state !== "idle" ? (
          <div className="order-4 lg:hidden">
            <IndexRunCard run={indexRun} />
          </div>
        ) : null}
        {indexRun && indexRun.state !== "idle" ? (
          <div className="hidden lg:col-start-2 lg:row-start-2 lg:block">
            <IndexRunCard run={indexRun} />
          </div>
        ) : null}
      </div>

      <p className="text-[11px] leading-4 text-dim">
        <span className="hidden sm:inline">
          Files stream from the portal on demand; PESU Pulse keeps only
          short-lived metadata in memory — no PDFs are written to disk. Opening
          a PDF indexes its text for search.
        </span>
        <span className="sm:hidden">
          Files stream on demand; PDFs aren&apos;t saved to disk.
        </span>
      </p>
    </div>
  );
}

function IndexRunCard({ run }: { run: MaterialRunStatus }) {
  const active = run.state === "queued" || run.state === "running";
  const title = active
    ? "Indexing every PDF"
    : run.state === "failed"
      ? "Indexing stopped"
      : run.state === "partial"
        ? "Indexing paused"
        : "PDF indexing finished";
  const pct = run.total
    ? Math.min(100, (run.done / run.total) * 100)
    : active
      ? 4
      : 0;
  return (
    <section className="rounded-[14px] border border-line bg-surface p-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-[12px] font-semibold text-ink">
          <span
            aria-hidden="true"
            className={cx(
              "size-1.5 rounded-full",
              run.state === "failed"
                ? "bg-danger"
                : run.state === "partial"
                  ? "bg-amber"
                  : "bg-lime",
            )}
          />
          {title}
        </p>
        <span className="shrink-0 font-mono text-[11px] font-semibold text-lime">
          {run.total ? `${run.done}/${run.total}` : "scanning…"}
        </span>
      </div>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-elevated">
        <div
          className="h-full rounded-full bg-lime transition-[width]"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-2 text-[10px] leading-4 text-dim">
        {active
          ? run.current || "Working through your course materials…"
          : run.state === "partial"
            ? "Paused before the full scan completed."
            : run.state === "failed"
              ? "The scan stopped unexpectedly."
              : "Runs safely in the background."}{" "}
        {run.indexed} indexed · {run.skipped} skipped
        {run.error ? ` · ${run.error}` : ""}
      </p>
    </section>
  );
}

function labelFor(kind: MaterialKind) {
  return KINDS.find((option) => option.key === kind)?.label ?? kind;
}

function McqList({
  questions,
  showAnswers,
  onToggleAnswers,
}: {
  questions: MaterialQuestion[];
  showAnswers: boolean;
  onToggleAnswers: () => void;
}) {
  if (questions.length === 0) {
    return <p className="text-[11px] text-dim">No MCQs for this class.</p>;
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggleAnswers}
          className="rounded-full border border-line/60 px-2 py-0.5 text-[10px] text-dim transition hover:bg-elevated"
        >
          {showAnswers ? "Hide answers" : "Show answers"}
        </button>
      </div>
      {questions.map((question, index) => (
        <div
          key={`${index}-${question.question}`}
          className="rounded-lg border border-line/60 bg-elevated/30 p-2"
        >
          <p className="break-words text-[11px] font-medium text-ink">
            {index + 1}. {question.question}
          </p>
          <ul className="mt-1 space-y-0.5">
            {question.options.map((option, optionIndex) => {
              const correct = showAnswers && option.correct;
              return (
                <li
                  key={`${optionIndex}-${option.text}`}
                  className={`flex items-start gap-1.5 text-[11px] ${
                    correct ? "text-lime" : "text-muted"
                  }`}
                >
                  {correct ? (
                    <Check className="mt-0.5 size-3 shrink-0" />
                  ) : (
                    <span className="mt-1.5 size-1 shrink-0 rounded-full bg-dim/60" />
                  )}
                  <span className="min-w-0 break-words">{option.text}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
