import {
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  Download,
  FileText,
  FolderOpen,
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

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Course materials</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Slides, notes, question banks and MCQs from your subjects, streamed
            from the portal. Text is indexed privately for search.
          </p>
        </div>
        <Button
          variant="secondary"
          onClick={() => void startAllIndex()}
          loading={startingAll}
          disabled={
            subjectRunActive ||
            indexRun?.state === "queued" ||
            indexRun?.state === "running"
          }
          title="Index every PDF sequentially in the background"
        >
          <Search className="size-3.5" />
          {indexRun?.state === "queued" || indexRun?.state === "running"
            ? "Indexing…"
            : "Index all PDFs"}
        </Button>
        <Link
          to="/study/esa-papers"
          className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-[11px] text-muted transition hover:bg-elevated hover:text-ink"
        >
          <FileText className="size-3.5" /> ESA papers
        </Link>
        <Link
          to="/share"
          className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-[11px] text-muted transition hover:bg-elevated hover:text-ink"
        >
          <Inbox className="size-3.5" /> Shared inbox
        </Link>
      </header>

      <SyllabusCard />

      {indexRun && indexRun.state !== "idle" ? (
        <Card className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-ink">
              {indexRun.state === "running" || indexRun.state === "queued"
                ? "Indexing every PDF"
                : indexRun.state === "failed"
                  ? "Indexing stopped"
                  : indexRun.state === "partial"
                    ? "Indexing paused"
                    : "PDF indexing finished"}
            </p>
            <span className="font-mono text-[11px] text-dim">
              {indexRun.total
                ? `${indexRun.done}/${indexRun.total}`
                : "scanning…"}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-elevated">
            <div
              className="h-full rounded-full bg-lime transition-[width]"
              style={{
                width: `${
                  indexRun.total
                    ? Math.min(100, (indexRun.done / indexRun.total) * 100)
                    : 4
                }%`,
              }}
            />
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            {indexRun.current || "Working through your course materials…"}
          </p>
          <p className="mt-1 text-[10px] leading-relaxed text-dim">
            Sequential on purpose: OCR is CPU-heavy, so parallel jobs would slow
            the app and the VM. You can leave this page; indexing continues in the
            background. {indexRun.indexed} indexed · {indexRun.skipped} skipped
            {indexRun.error ? ` · ${indexRun.error}` : ""}.
          </p>
        </Card>
      ) : null}

      {bookmarks.length ? (
        <Card>
          <CardHeader
            title="Continue where you left off"
            subtitle="Recent files you opened"
            icon={<Clock3 className="size-4" />}
          />
          <div className="divide-y divide-line/60">
            {bookmarks.slice(0, 5).map((bookmark) => {
              const progress = bookmark.pages
                ? Math.min(100, (bookmark.page / bookmark.pages) * 100)
                : 0;
              return (
                <div
                  key={bookmark.id}
                  className="flex items-center gap-2 px-4 py-2.5"
                >
                  <FileText className="size-4 shrink-0 text-sky" />
                  <Link
                    to={viewerHref(bookmark, bookmark.page || undefined)}
                    className="min-w-0 flex-1 rounded text-xs text-ink transition hover:text-sky"
                  >
                    <span className="block truncate">{bookmark.label}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[10px] text-dim">
                      {bookmark.pages ? (
                        <>
                          <span className="h-1 w-16 overflow-hidden rounded-full bg-line">
                            <span
                              className="block h-full bg-lime"
                              style={{ width: `${progress}%` }}
                            />
                          </span>
                          Page {Math.max(1, bookmark.page)} of {bookmark.pages}
                          {bookmark.page > 1 ? " · resume" : ""}
                        </>
                      ) : (
                        <>
                          {bookmark.class_no ? `Class ${bookmark.class_no}` : "File"}
                          {" · open"}
                        </>
                      )}
                      {bookmark.annotation_count ? (
                        <span className="shrink-0 text-sky">
                          · {bookmark.annotation_count} annotation
                          {bookmark.annotation_count === 1 ? "" : "s"}
                        </span>
                      ) : null}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => void removeBookmark(bookmark.id)}
                    className="rounded p-1 text-dim hover:text-danger"
                    aria-label={`Remove ${bookmark.label}`}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </Card>
      ) : null}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-dim" />
        <input
          aria-label="Search course titles, codes, or text inside PDFs"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search courses or inside PDFs…"
          className="w-full rounded-xl border border-line bg-elevated py-2 pl-9 pr-3 text-sm text-ink placeholder:text-dim outline-none focus:border-lime/60"
        />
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
                    {[hit.subject_code || hit.subject_title, hit.class_no ? `Class ${hit.class_no}` : ""]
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
              below.
            </div>
          )}
        </Card>
      ) : null}

      <Card>
        <CardHeader
          title="My courses"
          subtitle="Pick a subject, then a unit, then a class"
          icon={<FolderOpen className="size-4" />}
        />
        {loading && !data ? (
          <div className="space-y-2 p-4">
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
            <EmptyState title="No courses found" body="Sync once, then try again." />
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
              Choose your semester in Settings. Then Jago can index the PDFs and
              let you search inside notes, slides and question banks.
            </JagoCoach>
          </div>
        ) : (
          <div className="divide-y divide-line/60">
            {subjects
              .filter((subject) => {
                const needle = search.trim().toLowerCase();
                if (!needle) return true;
                return `${subject.title} ${subject.code}`
                  .toLowerCase()
                  .includes(needle);
              })
              .map((subject) => (
              <div key={subject.subject_id}>
                <div className="flex items-center gap-2 px-5 py-3">
                  <button
                    type="button"
                    onClick={() => void toggleSubject(subject)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left transition hover:text-ink"
                  >
                    {openSubject === subject.subject_id ? (
                      <ChevronDown className="size-4 shrink-0 text-lime" />
                    ) : (
                      <ChevronRight className="size-4 shrink-0 text-dim" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">
                        {subject.title}
                      </p>
                      <p className="text-[11px] text-dim">
                        {subject.code} {subject.type ? `· ${subject.type}` : ""}
                      </p>
                      {subjectRunActive &&
                      subjectRun?.subject_id === subject.subject_id ? (
                        <p className="mt-0.5 truncate text-[10px] text-sky">
                          {subjectRun.current || "Reading PDF links…"}
                        </p>
                      ) : null}
                    </div>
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
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line/60 px-2.5 py-1 text-[10px] text-dim transition hover:bg-elevated hover:text-ink disabled:cursor-default disabled:opacity-60"
                    title={`Index every PDF in ${subject.code || subject.title}, one at a time`}
                  >
                    <Search className="size-2.5" />
                    {subjectRunActive &&
                    subjectRun?.subject_id === subject.subject_id
                      ? subjectRun.total
                        ? `Indexing ${subjectRun.done}/${subjectRun.total}`
                        : "Starting…"
                      : startingSubject === subject.subject_id
                        ? "Starting…"
                        : "Index PDFs"}
                  </button>
                </div>

                {openSubject === subject.subject_id ? (
                  <div className="space-y-1 bg-elevated/30 px-5 pb-3 pt-1">
                    {busy === `subject-${subject.subject_id}` ? (
                      <Skeleton className="h-8 w-full" />
                    ) : (
                      (units[subject.subject_id] ?? []).map((unit) => {
                        const key = `${subject.subject_id}:${unit.coursecontent_id}`;
                        const info = unitInfo[key];
                        const activeHere =
                          unitRun?.subject_id === subject.subject_id &&
                          unitRun.coursecontent_id === unit.coursecontent_id &&
                          ["queued", "running"].includes(unitRun.state);
                        const anotherUnitActive =
                          ["queued", "running"].includes(unitRun?.state ?? "") &&
                          !activeHere;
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
                                  <ChevronDown className="size-3.5 text-lime" />
                                ) : (
                                  <ChevronRight className="size-3.5 text-dim" />
                                )}
                                <span className="truncate">{unit.title}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void indexUnit(subject, unit)}
                                disabled={disabled}
                                title={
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
                                        arr.findIndex((x) => x.class_no === c.class_no) ===
                                        i,
                                    )
                                    .map((item) => {
                                      const ckey = `${key}:${item.class_no}`;
                                      const kind = activeKind[ckey] ?? "slides";
                                      const cacheKey = `${ckey}:${kind}`;
                                      const loadingTab = busy === cacheKey;
                                      return (
                                        <div key={ckey}>
                                          <button
                                            type="button"
                                            onClick={() => void toggleClass(subject, unit, item)}
                                            className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-[11px] text-muted transition hover:bg-elevated"
                                          >
                                            {openClass === ckey ? (
                                              <ChevronDown className="size-3 text-lime" />
                                            ) : (
                                              <ChevronRight className="size-3 text-dim" />
                                            )}
                                            <span className="truncate">{item.title}</span>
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
                                                    const info = indexInfo[key];
                                                    const running =
                                                      info?.state === "queued" ||
                                                      info?.state === "running";
                                                    const checked =
                                                      info?.state === "done" ||
                                                      info?.state === "partial";
                                                    const finishedEmpty =
                                                      checked &&
                                                      (info?.indexed_total ?? 0) === 0;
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
                                                        title={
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
                                                            ? (info?.indexed_total ?? 0) > 0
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
                                                  questions={questions[cacheKey] ?? []}
                                                  showAnswers={
                                                    showAnswers[cacheKey] ?? false
                                                  }
                                                  onToggleAnswers={() =>
                                                    setShowAnswers((prev) => ({
                                                      ...prev,
                                                      [cacheKey]: !prev[cacheKey],
                                                    }))
                                                  }
                                                />
                                              ) : (files[cacheKey] ?? []).length === 0 ? (
                                                <p className="text-[11px] text-dim">
                                                  No {labelFor(kind).toLowerCase()} for
                                                  this class.
                                                </p>
                                              ) : (
                                                (files[cacheKey] ?? []).map((file) => (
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
                                                      <span className="truncate">{file.title}</span>
                                                    </button>
                                                    <a
                                                      href={fileHref(
                                                        file,
                                                        { subject, unit, item, kind },
                                                        true,
                                                      )}
                                                      aria-label={`Download ${file.title} for offline use`}
                                                      className="tap-target flex shrink-0 items-center justify-center rounded text-dim hover:text-sky"
                                                      title="Download for offline"
                                                    >
                                                      <Download
                                                        aria-hidden="true"
                                                        className="size-3"
                                                      />
                                                    </a>
                                                  </div>
                                                ))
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
      </Card>

      <p className="text-[11px] leading-relaxed text-dim">
        Files are fetched with your own PESU session and streamed to the browser on
        demand. PESU Pulse keeps only short-lived metadata in memory — no PDFs are
        written to disk. Opening a PDF indexes its text for search. Create decks
        with AnkiDroid/ChatGPT and import them in Study.
      </p>
    </div>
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
