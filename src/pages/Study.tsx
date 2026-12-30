import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BarChart3,
  Briefcase,
  CalendarClock,
  Check,
  Clock3,
  ChevronDown,
  Copy,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Gift,
  GraduationCap,
  Info,
  Layers,
  Link2,
  Loader2,
  LockKeyhole,
  Medal,
  MoreHorizontal,
  Play,
  Sparkles,
  Pencil,
  Plus,
  Send,
  Share2,
  Swords,
  Trash2,
  Trophy,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";

import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  ModalButton,
  ProgressBar,
  Skeleton,
  cx,
} from "../components/ui";
import {
  annotationKindLabel,
  annotationViewerHref,
} from "../components/PdfAnnotations";
import { CardContent } from "../components/QuestionText";
import {
  FileDropzone,
  FileErrorCallout,
  FileInspectCard,
  FileReadyLine,
  NumberStepper,
  Select,
  confirmDialog,
} from "../components/controls";
import { JagoCoach } from "../components/JagoCoach";
import { PortalAvailabilityNote } from "../components/PortalAvailabilityNote";
import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { pct, shortDate } from "../lib/format";
import { parseReviewLaunch } from "../lib/studyReview";
import type {
  ChatThread,
  DeckInspection,
  Flashcard,
  FlashcardDeck,
  FlashcardImportResult,
  FlashcardRating,
  FlashcardSummary,
  MaterialSubject,
  MaterialSyllabusSection,
  MaterialUnit,
  PdfAnnotationsPayload,
  ResultsPayload,
  SharedDeck,
  Subject,
} from "../lib/types";
import { useApi } from "../lib/useApi";

const SHARE_LABEL: Record<string, string> = {
  section: "Shared to section",
  course: "Shared to course",
  link: "Unlisted link",
};

const KIND_LABEL: Record<string, string> = {
  slides: "Slides",
  notes: "Notes",
  qa: "Q&A",
  qb: "QB",
  mcqs: "MCQs",
  manual: "Manual",
  anki: "Anki",
  imported: "CSV",
};

function CardFace({
  html,
  text,
  className,
}: {
  html?: string;
  text: string;
  className?: string;
}) {
  return <CardContent html={html} text={text} className={className} />;
}

function deckStats(decks: FlashcardDeck[]): FlashcardSummary {
  return decks.reduce(
    (total, deck) => ({
      ...total,
      decks: total.decks + 1,
      due: total.due + deck.due_count,
      drafts: total.drafts + deck.draft_count,
    }),
    {
      decks: 0,
      due: 0,
      drafts: 0,
      reviewed_today: 0,
      reviewed_week: 0,
      active_days: 0,
      weak_decks: [],
    },
  );
}

const DECK_FORMAT_LABEL: Record<DeckInspection["format"], string> = {
  anki: "Anki package",
  zip: "Media ZIP",
  csv: "CSV/TSV",
  isa: "ISA mock papers",
};

const DOWNLOAD_SCOPES = [
  { key: "isa1", label: "ISA 1", range: "Units 1–2", start: 0, end: 2 },
  { key: "isa2", label: "ISA 2", range: "Units 3–4", start: 2, end: 4 },
  { key: "esa", label: "ESA", range: "All units", start: 0, end: undefined },
] as const;

function ResourceDownloads() {
  const toast = useToast();
  const { data, loading } = useApi<{ subjects: MaterialSubject[]; reason?: string }>(
    "/materials",
  );
  const [openSubject, setOpenSubject] = useState<number | null>(null);
  const [units, setUnits] = useState<Record<number, MaterialUnit[]>>({});
  const [unitsBusy, setUnitsBusy] = useState<number | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);

  const subjects = data?.subjects ?? [];

  async function toggleSubject(subject: MaterialSubject) {
    const id = subject.subject_id;
    if (openSubject === id) {
      setOpenSubject(null);
      return;
    }
    setOpenSubject(id);
    if (units[id]) return;
    setUnitsBusy(id);
    try {
      const res = await api.get<{ units: MaterialUnit[] }>(
        `/materials/units?subject_id=${id}`,
      );
      setUnits((prev) => ({ ...prev, [id]: res.units }));
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not load the syllabus units.",
        "error",
      );
    } finally {
      setUnitsBusy((current) => (current === id ? null : current));
    }
  }

  async function startDownload(
    subject: MaterialSubject,
    scope: string,
    unitId?: number,
    unitNumber?: number,
  ) {
    const key = `${subject.subject_id}:${scope}:${unitId ?? ""}`;
    setDownloading(key);
    try {
      const label =
        unitNumber !== undefined
          ? `Unit ${unitNumber}`
          : DOWNLOAD_SCOPES.find((item) => item.key === scope)?.label ?? "Resources";
      const params = new URLSearchParams({
        subject_id: String(subject.subject_id),
        scope,
        include_mcqs: "true",
        subject_code: subject.code,
        subject_title: subject.title,
        name: `${subject.code || "Subject"} - ${label}.zip`,
      });
      if (unitId !== undefined) params.set("unit_id", String(unitId));
      const res = await api.post<{ url: string; expires_in: number }>(
        `/materials/bundle/ticket?${params.toString()}`,
      );
      const bridge = (
        window as unknown as { PulseAndroid?: { download?: (url: string) => void } }
      ).PulseAndroid;
      if (bridge?.download) {
        // Native shell hands the ZIP to Android's DownloadManager, which keeps
        // the transfer alive in the background and shows progress.
        bridge.download(res.url);
      } else {
        const link = document.createElement("a");
        link.href = res.url;
        link.rel = "noopener";
        link.download = "";
        document.body.appendChild(link);
        link.click();
        link.remove();
        toast.push(
          "Preparing the ZIP — your browser will show the download progress.",
          "success",
        );
      }
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not start the download.",
        "error",
      );
    } finally {
      setDownloading(null);
    }
  }

  return (
    <section id="downloads" className="flex scroll-mt-24 flex-col gap-3">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[16px] font-semibold leading-[22px] tracking-[-0.01em] text-ink">
            Download resources
          </h2>
          <span className={PILL_LIME}>Includes SYLLABUS.md</span>
        </div>
        <p className="text-xs sm:text-[11px] font-normal leading-4 text-dim">
          Every slide, note, QB, Q&amp;A and MCQ set for a subject, zipped by
          ISA and unit. Choose ISA 1, ISA 2 or ESA for the full subject.
        </p>
      </div>
      <div className="flex flex-col gap-3 rounded-[14px] border border-line bg-surface p-3">
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-[10px] border border-amber/[0.24] bg-amber/10 px-3 py-2.5 sm:items-center"
        >
          <Info
            className="mt-0.5 size-4 shrink-0 text-amber sm:mt-0"
            aria-hidden="true"
          />
          <p className="text-xs sm:text-[11px] font-normal leading-4 text-muted">
            PESU Pulse mirrors PESU Academy. Bundles only include material
            currently available on the portal — if a unit&apos;s slides, notes
            or question bank are missing there, they&apos;ll be missing here
            too. Treat downloads and decks as a rolling snapshot.
          </p>
        </div>
        {loading && !data ? (
          <div className="space-y-2 px-2 pb-1">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : subjects.length === 0 ? (
          <EmptyState
            title="No subjects yet"
            body={
              data?.reason ??
              "Pick your semester in Settings to load course materials."
            }
            action={
              <Link to="/settings" className={BTN_SECONDARY}>
                Open settings
              </Link>
            }
          />
        ) : (
          <div className="flex flex-col">
            {subjects.map((subject, index) => {
              const subjectUnits = units[subject.subject_id] ?? [];
              const isOpen = openSubject === subject.subject_id;
              const ready = Boolean(units[subject.subject_id]);
              const busyUnits = unitsBusy === subject.subject_id;
              return (
                <div
                  key={subject.subject_id}
                  className={cx(index > 0 && "border-t border-line")}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => void toggleSubject(subject)}
                    className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left transition hover:bg-elevated/60"
                  >
                    <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-[13px] font-medium leading-5 text-ink">
                        {subject.title || subject.code}
                      </span>
                      {subject.code ? (
                        <span className="text-xs sm:text-[11px] font-normal leading-4 text-dim">
                          {subject.code}
                        </span>
                      ) : null}
                    </span>
                    {busyUnits ? (
                      <span className="shrink-0 text-[10px] text-dim">
                        Loading…
                      </span>
                    ) : (
                      <ChevronRight
                        className={cx(
                          "size-4 shrink-0 text-dim transition-transform",
                          isOpen && "rotate-90",
                        )}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                  {isOpen ? (
                    <div className="space-y-2 px-2 pb-4 pt-1">
                      {busyUnits && !ready ? (
                        <Skeleton className="h-14 w-full" />
                      ) : (
                        <>
                          {DOWNLOAD_SCOPES.map((scope) => {
                            const included = subjectUnits.slice(
                              scope.start,
                              scope.end ?? subjectUnits.length,
                            );
                            const key = `${subject.subject_id}:${scope.key}:`;
                            const isDownloading = downloading === key;
                            return (
                              <div
                                key={scope.key}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line/60 bg-elevated/40 px-3 py-2.5"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-ink">
                                    {scope.label}{" "}
                                    <span className="font-normal text-dim">
                                      · {scope.range}
                                    </span>
                                  </p>
                                  <p
                                    className="mt-0.5 truncate text-[10px] text-dim"
                                    data-tooltip={included
                                      .map((unit) => unit.title)
                                      .join(" · ")} data-tooltip-variant="overflow"
                                  >
                                    {included.length > 0
                                      ? included
                                          .map(
                                            (unit, itemIndex) =>
                                              `Unit ${scope.start + itemIndex + 1}: ${unit.title}`,
                                          )
                                          .join(" · ")
                                      : "No units in this part yet"}
                                  </p>
                                </div>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  loading={isDownloading}
                                  disabled={
                                    !ready || included.length === 0 || isDownloading
                                  }
                                  onClick={() => startDownload(subject, scope.key)}
                                >
                                  <Download className="size-3.5" aria-hidden="true" />
                                  ZIP
                                </Button>
                              </div>
                            );
                          })}
                          {subjectUnits.length > 0 ? (
                            <div className="rounded-lg border border-line/60 bg-elevated/40 p-3">
                              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-dim">
                                Single units
                              </p>
                              <div className="mt-2 space-y-2">
                                {subjectUnits.map((unit, unitIndex) => {
                                  const key = `${subject.subject_id}:unit:${unit.coursecontent_id}`;
                                  const isDownloading = downloading === key;
                                  return (
                                    <div
                                      key={unit.coursecontent_id}
                                      className="flex items-center justify-between gap-3"
                                    >
                                      <p
                                        className="min-w-0 truncate text-xs sm:text-[11px] text-muted"
                                        data-tooltip={unit.title} data-tooltip-variant="overflow"
                                      >
                                        <span className="font-semibold text-ink">
                                          Unit {unitIndex + 1}
                                        </span>
                                        {unit.title ? ` · ${unit.title}` : ""}
                                      </p>
                                      <Button
                                        size="sm"
                                        variant="secondary"
                                        loading={isDownloading}
                                        disabled={isDownloading}
                                        onClick={() =>
                                          startDownload(
                                            subject,
                                            "unit",
                                            unit.coursecontent_id,
                                            unitIndex + 1,
                                          )
                                        }
                                      >
                                        <Download
                                          className="size-3.5"
                                          aria-hidden="true"
                                        />
                                        Unit ZIP
                                      </Button>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ) : null}
                        </>
                      )}
                      <p className="text-[10px] leading-relaxed text-dim">
                        Zipped on demand from PESU Academy, so a large subject
                        can take up to a minute to start. Folders follow Subject
                        → Scope → Unit → Class, and SYLLABUS.md at the subject
                        root lists the unit-wise topics for the deck prompt.
                      </p>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

const BTN_BASE =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-[10px] text-[13px] leading-[18px] transition disabled:cursor-not-allowed disabled:opacity-50";
const BTN_PRIMARY = `${BTN_BASE} border border-transparent bg-lime px-4 font-semibold text-on-primary hover:bg-primary-hover`;
const BTN_SECONDARY = `${BTN_BASE} border border-line bg-elevated px-3.5 font-medium text-ink hover:bg-hover`;
const PILL_LIME =
  "inline-flex items-center rounded-full bg-lime/[0.12] px-2 py-[3px] text-xs sm:text-[11px] font-semibold leading-4 text-success";
const PILL_SKY =
  "inline-flex items-center rounded-full bg-sky/10 px-1.5 py-0.5 text-xs sm:text-[11px] font-semibold leading-4 text-sky";

interface StudyMenuItem {
  key: string;
  label: string;
  icon: ReactNode;
  to?: string;
  href?: string;
  onSelect?: () => void;
}

function StudyMenu({
  trigger,
  items,
  label,
  align = "right",
  iconOnly = false,
  triggerClassName,
}: {
  trigger: ReactNode;
  items: StudyMenuItem[];
  label: string;
  align?: "left" | "right";
  iconOnly?: boolean;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={iconOnly ? label : undefined}
        data-tooltip={iconOnly ? label : undefined}
        onClick={() => setOpen((value) => !value)}
        className={cx(
          triggerClassName ?? BTN_SECONDARY,
          open && "bg-hover text-ink",
        )}
      >
        {trigger}
      </button>
      {open ? (
        <div
          id={menuId}
          className={cx(
            "absolute top-full z-50 mt-2 min-w-[196px] rounded-xl border border-line bg-surface p-1.5 shadow-xl",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {items.map((item) => {
            const content = (
              <>
                <span className="shrink-0 text-dim" aria-hidden="true">
                  {item.icon}
                </span>
                {item.label}
              </>
            );
            const itemClass =
              "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-muted transition hover:bg-elevated hover:text-ink";
            return item.to ? (
              <Link
                key={item.key}
                to={item.to}
                className={itemClass}
                onClick={() => setOpen(false)}
              >
                {content}
              </Link>
            ) : item.href ? (
              <a
                key={item.key}
                href={item.href}
                className={itemClass}
                onClick={() => setOpen(false)}
              >
                {content}
              </a>
            ) : (
              <button
                key={item.key}
                type="button"
                className={itemClass}
                onClick={() => {
                  setOpen(false);
                  item.onSelect?.();
                }}
              >
                {content}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

const TOOL_TONES = {
  lime: { icon: "bg-lime/10 text-lime", cta: "text-lime" },
  sky: { icon: "bg-sky/10 text-sky", cta: "text-sky" },
  amber: { icon: "bg-amber/10 text-amber", cta: "text-amber" },
} as const;

function ToolCard({
  to,
  title,
  description,
  cta,
  icon,
  tone,
}: {
  to: string;
  title: string;
  description: string;
  cta: string;
  icon: ReactNode;
  tone: keyof typeof TOOL_TONES;
}) {
  const styles = TOOL_TONES[tone];
  return (
    <Link
      to={to}
      className="group flex min-h-[146px] flex-col justify-between rounded-[14px] border border-line bg-surface p-3.5 transition hover:bg-elevated/50"
    >
      <div className="flex flex-col gap-1.5">
        <span
          className={cx(
            "flex size-8 shrink-0 items-center justify-center rounded-lg",
            styles.icon,
          )}
        >
          {icon}
        </span>
        <p className="text-[13px] font-semibold leading-5 text-ink">{title}</p>
        <p className="text-xs sm:text-[11px] font-normal leading-4 text-muted">
          {description}
        </p>
      </div>
      <span
        className={cx(
          "inline-flex items-center gap-1 text-xs sm:text-[11px] font-semibold leading-4",
          styles.cta,
        )}
      >
        {cta}
        <ArrowRight
          className="size-3 transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </span>
    </Link>
  );
}

function CurrentSubjectCard() {
  const { data, loading, error: subjectsError } = useApi<{
    subjects: MaterialSubject[];
    reason?: string;
  }>("/materials");
  const subjects = data?.subjects ?? [];
  const [subjectId, setSubjectId] = useState<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [sections, setSections] = useState<
    Record<number, MaterialSyllabusSection[]>
  >({});
  const [busy, setBusy] = useState(false);
  const [syllabusError, setSyllabusError] = useState<string | null>(null);
  const menuWrapRef = useRef<HTMLDivElement | null>(null);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const menuId = useId();

  useEffect(() => {
    if (subjectId === null && subjects.length > 0) {
      setSubjectId(subjects[0].subject_id);
    }
  }, [subjectId, subjects]);

  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(event: PointerEvent) {
      if (
        menuWrapRef.current &&
        !menuWrapRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuTriggerRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const selected =
    subjects.find((subject) => subject.subject_id === subjectId) ?? subjects[0];
  const currentSections = selected ? sections[selected.subject_id] : undefined;

  async function loadSyllabus(id: number) {
    if (sections[id]) return;
    setBusy(true);
    setSyllabusError(null);
    try {
      const result = await api.get<{
        sections: MaterialSyllabusSection[];
      }>(`/materials/syllabus?subject_id=${id}`);
      setSections((previous) => ({ ...previous, [id]: result.sections }));
    } catch (err) {
      setSyllabusError(
        err instanceof ApiError
          ? err.message
          : "Could not load the syllabus from PESU Academy.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function toggleSyllabus() {
    if (!selected) return;
    const next = !open;
    setOpen(next);
    if (next) await loadSyllabus(selected.subject_id);
  }

  function pickSubject(id: number) {
    setSubjectId(id);
    setSyllabusError(null);
    setMenuOpen(false);
    menuTriggerRef.current?.focus();
    if (open) void loadSyllabus(id);
  }

  return (
    <section className="rounded-[14px] border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-[18px] py-3.5 sm:min-h-[66px]">
        <span className="flex size-[34px] shrink-0 items-center justify-center rounded-[10px] bg-lime/10 text-lime">
          <BookOpen className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p
            id="current-subject-label"
            className="text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim"
          >
            Current subject
          </p>
          {loading && !data ? (
            <Skeleton className="mt-1 h-5 w-56 max-w-full" />
          ) : subjectsError ? (
            <p role="alert" className="mt-1 text-xs text-danger">
              {subjectsError}
            </p>
          ) : selected ? (
            <div ref={menuWrapRef} className="relative mt-0.5">
              <button
                ref={menuTriggerRef}
                type="button"
                aria-haspopup="true"
                aria-expanded={menuOpen}
                aria-controls={menuOpen ? menuId : undefined}
                onClick={() => setMenuOpen((value) => !value)}
                className="group flex max-w-full items-center gap-2 rounded-md text-left text-[13px] font-medium leading-5 text-ink transition hover:text-lime"
              >
                <span className="min-w-0 whitespace-normal text-left leading-4 sm:leading-5">
                  {selected.title}
                </span>
                <ChevronDown
                  className={cx(
                    "size-3.5 shrink-0 text-muted transition-transform",
                    menuOpen && "rotate-180",
                  )}
                  aria-hidden="true"
                />
              </button>
              {menuOpen ? (
                <div
                  id={menuId}
                  className="absolute left-0 top-full z-50 mt-2 max-h-80 w-[min(24rem,calc(100vw-5rem))] overflow-y-auto rounded-[14px] border border-line bg-surface p-1.5 shadow-xl"
                >
                  <div className="flex items-center justify-between gap-2 px-2.5 pb-1.5 pt-1">
                    <p className="text-[9px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
                      Switch subject
                    </p>
                    <p className="text-[9px] leading-3 text-dim">
                      {subjects.length} subject{subjects.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="border-t border-line/70 pt-1">
                    {subjects.map((subject) => {
                      const active = subject.subject_id === selected.subject_id;
                      return (
                        <button
                          key={subject.subject_id}
                          type="button"
                          aria-current={active ? "true" : undefined}
                          onClick={() => pickSubject(subject.subject_id)}
                          className={cx(
                            "flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition",
                            active
                              ? "bg-lime/[0.06] text-ink"
                              : "text-muted hover:bg-elevated hover:text-ink",
                          )}
                          data-tooltip={`${subject.title}${subject.code ? ` · ${subject.code}` : ""}`} data-tooltip-variant="overflow"
                        >
                          <span className="min-w-0 flex-1">
                            <span
                              className={cx(
                                "block truncate text-[12px] leading-4",
                                active ? "font-semibold text-ink" : "font-medium",
                              )}
                            >
                              {subject.title}
                            </span>
                            {subject.code ? (
                              <span className="mt-0.5 block truncate font-mono text-[9px] leading-3 text-dim">
                                {subject.code}
                              </span>
                            ) : null}
                          </span>
                          {active ? (
                            <Check
                              className="size-3.5 shrink-0 text-lime"
                              aria-hidden="true"
                            />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="mt-1 text-[13px] leading-5 text-muted">
              {data?.reason ||
                "Pick a semester in Settings to load the syllabus."}
            </p>
          )}
        </div>
        {selected ? (
          <>
            <span
              aria-hidden="true"
              className="hidden h-6 w-px shrink-0 bg-line sm:block"
            />
            <button
              type="button"
              aria-expanded={open}
              aria-controls="current-syllabus"
              onClick={() => void toggleSyllabus()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md text-xs font-medium leading-4 text-ink transition hover:text-lime"
            >
              <span className="hidden sm:inline">
                {open ? "Hide syllabus" : "View syllabus"}
              </span>
              <span className="sm:hidden">Syllabus</span>
              <ChevronRight
                className={cx(
                  "size-3.5 text-muted transition-transform",
                  open && "rotate-90",
                )}
                aria-hidden="true"
              />
            </button>
          </>
        ) : null}
      </div>
      {open && selected ? (
        <div
          id="current-syllabus"
          className="border-t border-line px-[18px] py-4"
        >
          {busy ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : syllabusError ? (
            <p
              role="alert"
              className="rounded-lg border border-danger/25 bg-danger/10 px-3 py-2 text-xs sm:text-[11px] text-danger"
            >
              {syllabusError}
            </p>
          ) : currentSections && currentSections.length > 0 ? (
            <div className="space-y-4">
              {currentSections.map((section, index) => (
                <section
                  key={`${section.title}-${index}`}
                  className="border-t border-line/60 pt-3 first:border-0 first:pt-0"
                >
                  <h3 className="text-xs font-semibold text-ink">
                    {section.title}
                  </h3>
                  {section.body ? (
                    <p className="mt-1 whitespace-pre-line text-xs sm:text-[11px] leading-relaxed text-muted">
                      {section.body}
                    </p>
                  ) : null}
                </section>
              ))}
            </div>
          ) : (
            <p className="text-xs sm:text-[11px] leading-4 text-muted">
              No syllabus is published for this subject on PESU Academy.
            </p>
          )}
        </div>
      ) : null}
    </section>
  );
}

export function StudyPage() {
  const { user } = useAuth();
  const toast = useToast();
  const platform = user?.platform_features ?? {};
  const gamificationOn = user?.gamification_enabled ?? true;
  const showAchievements = gamificationOn && (platform.achievements ?? true);
  const showRewards = gamificationOn && (platform.rewards ?? false);
  const showLeaderboards = gamificationOn && (platform.leaderboards ?? false);
  const showDuels = gamificationOn && (platform.duels ?? true);
  const navigate = useNavigate();
  const { data, loading, error, refetch } = useApi<{ decks: FlashcardDeck[] }>(
    "/flashcards/decks",
  );
  const decks = data?.decks ?? [];
  const { data: summary } = useApi<FlashcardSummary>("/flashcards/summary", {
    pollMs: 60_000,
  });
  const { data: attendance } = useApi<{ subjects: Subject[] }>("/attendance", {
    pollMs: 120_000,
  });
  const { data: results } = useApi<ResultsPayload>("/results");
  const { data: annotationsData, loading: annotationsLoading } =
    useApi<PdfAnnotationsPayload>("/materials/annotations/recent?limit=6");
  const stats = summary ?? deckStats(decks);
  const [newDeckOpen, setNewDeckOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newSubjectCode, setNewSubjectCode] = useState("");
  const [newSubjectTitle, setNewSubjectTitle] = useState("");
  const [newDeckBusy, setNewDeckBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importTitle, setImportTitle] = useState("");
  const [importSubjectCode, setImportSubjectCode] = useState("");
  const [importSubjectTitle, setImportSubjectTitle] = useState("");
  const [importBusy, setImportBusy] = useState(false);
  const [inspectBusy, setInspectBusy] = useState(false);
  const [inspectProgress, setInspectProgress] = useState(0);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [inspection, setInspection] = useState<DeckInspection | null>(null);
  const [prefillSource, setPrefillSource] = useState<{
    title: string;
    code: string;
    name: string;
  } | null>(null);
  const [sharedImportBusy, setSharedImportBusy] = useState<number | null>(null);
  const { data: sharedImportData, loading: sharedImportLoading } = useApi<{
    decks: SharedDeck[];
  }>(importOpen ? "/section/decks" : null);
  const sharedDecks = sharedImportData?.decks ?? [];
  const [goal, setGoal] = useState(() => {
    try {
      return Math.max(1, Number(localStorage.getItem("pesu-pulse-card-goal")) || 20);
    } catch {
      return 20;
    }
  });

  function updateGoal(value: number) {
    const next = Math.max(1, Math.min(200, value || 20));
    setGoal(next);
    try {
      localStorage.setItem("pesu-pulse-card-goal", String(next));
    } catch {
      /* private mode */
    }
  }

  useEffect(() => {
    if (!inspectBusy) {
      setInspectProgress(0);
      return;
    }
    setInspectProgress(12);
    const timer = window.setInterval(() => {
      setInspectProgress((current) =>
        current >= 92
          ? current
          : Math.min(92, current + Math.max(2, Math.round((92 - current) * 0.16))),
      );
    }, 180);
    return () => window.clearInterval(timer);
  }, [inspectBusy]);

  const progress = Math.min(1, stats.reviewed_today / goal);
  const weakSubjects = (attendance?.subjects ?? [])
    .filter((subject) => subject.percentage < subject.target_pct)
    .sort((a, b) => a.percentage - b.percentage)
    .slice(0, 3);
  const weakIsa = new Set<string>();
  for (const group of results?.isa ?? []) {
    for (const row of group.subjects) {
      const marks = Number(row.marks);
      if (row.max_marks && Number.isFinite(marks) && marks / row.max_marks < 0.4) {
        weakIsa.add(row.subject_code);
      }
    }
  }
  const focusDecks = (stats.weak_decks ?? []).slice(0, 3);
  const nextDeckId = decks.find((deck) => deck.due_count > 0)?.id ?? null;
  const focusItems = [
    ...weakSubjects.map((subject) => ({
      key: `attendance-${subject.subject_code}`,
      to: `/attendance?subject=${encodeURIComponent(subject.subject_code)}`,
      title: subject.subject_name,
      meta: `attendance ${pct(subject.percentage)} · target ${subject.target_pct}%`,
    })),
    ...[...weakIsa].slice(0, 3).map((code) => {
      const subject = attendance?.subjects.find(
        (item) => item.subject_code.toUpperCase() === code.toUpperCase(),
      );
      return {
        key: `isa-${code}`,
        to: "/results",
        title: subject?.subject_name ?? code,
        meta: subject ? `${code} · ISA below 40%` : "ISA below 40%",
      };
    }),
    ...focusDecks.map((deck) => ({
      key: `deck-${deck.id}`,
      to: `/study/${deck.id}`,
      title: deck.title,
      meta: `${deck.due} due · ease ${deck.ease}`,
    })),
  ];
  const moreMenuItems: StudyMenuItem[] = [
    {
      key: "analytics",
      label: "Analytics",
      icon: <BarChart3 className="size-3.5" aria-hidden="true" />,
      to: "/study/analytics",
    },
  ];
  if (showAchievements) {
    moreMenuItems.push({
      key: "achievements",
      label: "Achievements",
      icon: <Trophy className="size-3.5" aria-hidden="true" />,
      to: "/achievements",
    });
  }
  if (showRewards) {
    moreMenuItems.push({
      key: "rewards",
      label: "Rewards",
      icon: <Gift className="size-3.5" aria-hidden="true" />,
      to: "/rewards",
    });
  }
  if (showLeaderboards) {
    moreMenuItems.push({
      key: "leaderboards",
      label: "Leaderboards",
      icon: <Medal className="size-3.5" aria-hidden="true" />,
      to: "/leaderboards",
    });
  }
  if (showDuels) {
    moreMenuItems.push({
      key: "duels",
      label: "Pulse Duels",
      icon: <Swords className="size-3.5" aria-hidden="true" />,
      to: "/duels",
    });
  }

  async function createManualDeck() {
    if (newTitle.trim().length < 2) return;
    setNewDeckBusy(true);
    try {
      const result = await api.post<{ deck: FlashcardDeck }>("/flashcards/decks", {
        title: newTitle.trim(),
        subject_code: newSubjectCode.trim(),
        subject_title: newSubjectTitle.trim(),
      });
      setNewDeckOpen(false);
      setNewTitle("");
      setNewSubjectCode("");
      setNewSubjectTitle("");
      navigate(`/study/${result.deck.id}`);
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not create deck",
        "error",
      );
    } finally {
      setNewDeckBusy(false);
    }
  }

  async function importDeck() {
    if (!importFile) return;
    setImportBusy(true);
    try {
      const form = new FormData();
      form.append("file", importFile);
      if (importTitle.trim()) form.append("title", importTitle.trim());
      if (importSubjectCode.trim()) form.append("subject_code", importSubjectCode.trim());
      if (importSubjectTitle.trim()) form.append("subject_title", importSubjectTitle.trim());
      const result = await api.postForm<FlashcardImportResult>(
        "/flashcards/import",
        form,
      );
      const label =
        result.format === "anki"
          ? "Anki deck"
          : result.format === "zip"
            ? "Media deck"
            : result.format === "isa"
              ? "ISA papers"
              : "CSV deck";
      const papersCreated = result.papers_imported ?? 0;
      const papersUpdated = result.papers_updated ?? 0;
      const messages: string[] = [];
      if (result.created || result.updated) {
        messages.push(
          `${label} imported: ${result.created} new card${
            result.created === 1 ? "" : "s"
          }${result.updated ? `, ${result.updated} updated` : ""}.`,
        );
      }
      if (papersCreated || papersUpdated) {
        const paperParts: string[] = [];
        if (papersCreated) paperParts.push(`${papersCreated} imported`);
        if (papersUpdated) paperParts.push(`${papersUpdated} updated`);
        messages.push(`Mock ISA papers: ${paperParts.join(", ")}.`);
      }
      toast.push(messages.join(" ") || "Import finished.", "success");
      if (papersCreated || papersUpdated) {
        toast.push(
          "Open Study Buddy to take the imported mock paper.",
          "info",
        );
      }
      if (result.media_saved) {
        toast.push(
          `${result.media_saved} media file${
            result.media_saved === 1 ? "" : "s"
          } saved with the deck.`,
          "info",
        );
      }
      if (result.media_skipped) {
        toast.push(
          `${result.media_skipped} media file${
            result.media_skipped === 1 ? " was" : "s were"
          } skipped because of the size limit.`,
          "info",
        );
      }
      for (const warning of result.warnings ?? []) {
        toast.push(warning, "info");
      }
      setImportOpen(false);
      setImportFile(null);
      setImportTitle("");
      setImportSubjectCode("");
      setImportSubjectTitle("");
      setInspection(null);
      setPrefillSource(null);
      await refetch(true);
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not import this deck.",
        "error",
      );
    } finally {
      setImportBusy(false);
    }
  }

  async function prefillFromDeck(fileOverride?: File | null) {
    const targetFile = fileOverride ?? importFile;
    if (!targetFile) return;
    setInspectBusy(true);
    setInspectError(null);
    try {
      const form = new FormData();
      form.append("file", targetFile);
      const meta = await api.postForm<DeckInspection>(
        "/flashcards/inspect",
        form,
      );
      setInspection(meta);
      const attendanceName = meta.subject_code
        ? attendance?.subjects.find(
            (subject) =>
              subject.subject_code.trim().toUpperCase() ===
              meta.subject_code.toUpperCase(),
          )?.subject_name ?? ""
        : "";
      const suggestedSubjectName = meta.subject_title || attendanceName;
      const previous = prefillSource;
      if (meta.suggested_title) {
        setImportTitle((current) =>
          !current.trim() || current === previous?.title
            ? meta.suggested_title
            : current,
        );
      }
      if (meta.subject_code) {
        setImportSubjectCode((current) =>
          !current.trim() || current === previous?.code
            ? meta.subject_code
            : current,
        );
      }
      if (suggestedSubjectName) {
        setImportSubjectTitle((current) =>
          !current.trim() || current === previous?.name
            ? suggestedSubjectName
            : current,
        );
      }
      setPrefillSource({
        title: meta.suggested_title || previous?.title || "",
        code: meta.subject_code || previous?.code || "",
        name: suggestedSubjectName || previous?.name || "",
      });
      const detectedParts: string[] = [];
      if (meta.card_count) {
        detectedParts.push(
          `${meta.card_count} card${meta.card_count === 1 ? "" : "s"}`,
        );
      }
      if (meta.paper_count) {
        detectedParts.push(
          `${meta.paper_count} mock ISA paper${
            meta.paper_count === 1 ? "" : "s"
          }`,
        );
      }
      toast.push(
        `Detected ${
          detectedParts.join(" + ") || "no cards"
        } · ${DECK_FORMAT_LABEL[meta.format]}.`,
        "success",
      );
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Could not read this deck file.";
      setInspectError(message);
      toast.push(message, "error");
    } finally {
      setInspectBusy(false);
    }
  }

  async function importSharedDeck(deck: SharedDeck) {
    setSharedImportBusy(deck.id);
    try {
      const result = await api.post<{
        id: number;
        cards: number;
        already_imported: boolean;
      }>(`/section/decks/${deck.id}/copy`);
      toast.push(
        result.already_imported
          ? `“${deck.title}” is already in your study decks.`
          : `Imported ${result.cards} card${result.cards === 1 ? "" : "s"} from “${deck.title}”.`,
        "success",
      );
      setImportOpen(false);
      await refetch(true);
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not import that deck.",
        "error",
      );
    } finally {
      setSharedImportBusy(null);
    }
  }

  async function removeDeck(deck: FlashcardDeck) {
    const confirmed = await confirmDialog({
      title: "Delete this deck?",
      subtitle: deck.title,
      callout: {
        title: "This cannot be undone.",
        body: `Deleting removes the deck and all its cards from your account.`,
        tone: "danger",
      },
      icon: Trash2,
      tone: "danger",
      confirmVariant: "danger",
      confirmLabel: "Delete deck",
    });
    if (!confirmed) return;
    try {
      await api.del(`/flashcards/decks/${deck.id}`);
      toast.push("Deck deleted.", "success");
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not delete deck.", "error");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[30px] font-semibold leading-9 tracking-[-0.02em] text-ink">
            Study
          </h1>
          <p className="mt-1 text-[13px] leading-5 text-muted">
            <span className="sm:hidden">
              Review cards, practice papers and your course — private.
            </span>
            <span className="hidden sm:inline">
              Review due cards, practice papers, and stay on top of your course —
              private by default.
            </span>
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Link to="/study/review" className={BTN_PRIMARY}>
            <Play className="size-3.5" aria-hidden="true" />
            {stats.due > 0 ? `Review ${stats.due} due` : "Review cards"}
          </Link>
          <StudyMenu
            label="Add deck"
            trigger={
              <>
                <Plus className="size-3.5" aria-hidden="true" />
                Add deck
                <ChevronDown
                  className="size-3.5 text-muted"
                  aria-hidden="true"
                />
              </>
            }
            items={[
              {
                key: "import",
                label: "Import deck",
                icon: <Upload className="size-3.5" aria-hidden="true" />,
                onSelect: () => setImportOpen(true),
              },
              {
                key: "new",
                label: "New manual deck",
                icon: <Plus className="size-3.5" aria-hidden="true" />,
                onSelect: () => setNewDeckOpen(true),
              },
              {
                key: "ai",
                label: "Create with AI",
                icon: <Sparkles className="size-3.5" aria-hidden="true" />,
                to: "/study/anki-prompt",
              },
              {
                key: "ai-papers",
                label: "Mock ISA papers only",
                icon: <FileText className="size-3.5" aria-hidden="true" />,
                to: "/study/anki-prompt?mode=papers",
              },
            ]}
          />
          <StudyMenu
            label="More study actions"
            iconOnly
            trigger={<MoreHorizontal className="size-4" aria-hidden="true" />}
            triggerClassName="inline-flex size-10 items-center justify-center rounded-[10px] border border-line bg-elevated text-muted transition hover:bg-hover hover:text-ink"
            items={moreMenuItems}
          />
        </div>
      </header>

      <div className="flex flex-col gap-4">
        <CurrentSubjectCard />
        <section
          aria-label="Study overview"
          className="overflow-hidden rounded-[14px] border border-line bg-surface"
        >
          <div className="grid grid-cols-3 divide-x divide-line">
            <div className="flex min-w-0 items-center gap-3 px-3 py-3 sm:min-h-[86px] sm:px-5 sm:py-4">
              <span className="hidden size-9 shrink-0 items-center justify-center rounded-[10px] bg-lime/10 text-lime sm:flex">
                <CalendarClock className="size-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-medium uppercase leading-4 tracking-[0.06em] text-dim sm:text-[11px] sm:normal-case sm:tracking-normal">
                  Due now
                </p>
                <div className="flex flex-wrap items-baseline gap-x-1">
                  <p className="text-[21px] font-bold leading-7 tracking-[-0.01em] text-lime sm:text-2xl sm:leading-[30px]">
                    {stats.due}
                  </p>
                  <p className="text-[10px] font-medium leading-4 text-muted sm:text-[11px]">
                    <span className="sm:hidden">cards</span>
                    <span className="hidden sm:inline">cards to review</span>
                  </p>
                </div>
              </div>
            </div>
            <div className="flex min-w-0 items-center gap-3 px-3 py-3 sm:min-h-[86px] sm:px-5 sm:py-4">
              <span className="hidden size-9 shrink-0 items-center justify-center rounded-[10px] bg-amber/10 text-amber sm:flex">
                <Check className="size-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-medium uppercase leading-4 tracking-[0.06em] text-dim sm:text-[11px] sm:normal-case sm:tracking-normal">
                  Reviewed today
                </p>
                <div className="flex flex-wrap items-baseline gap-x-1">
                  <p className="text-[21px] font-bold leading-7 tracking-[-0.01em] text-ink sm:text-2xl sm:leading-[30px]">
                    {stats.reviewed_today}
                    <span className="text-[11px] font-medium text-muted">
                      {" "}
                      / {goal}
                    </span>
                  </p>
                </div>
                <NumberStepper
                  value={goal}
                  onChange={updateGoal}
                  min={1}
                  max={200}
                  dense
                  ariaLabel="Daily goal (cards)"
                  className="mt-1 w-full max-w-[148px]"
                />
                <p className="mt-0.5 text-[9px] leading-3 text-dim sm:text-[10px] sm:leading-[14px]">
                  {progress >= 1 ? (
                    <span className="text-lime sm:hidden">Goal met · </span>
                  ) : null}
                  {progress >= 1 ? (
                    <span className="hidden text-lime sm:inline">
                      Daily goal complete ·{" "}
                    </span>
                  ) : null}
                  {stats.reviewed_week} this week
                  <span className="hidden sm:inline">
                    {" "}
                    · {stats.active_days} active day
                    {stats.active_days === 1 ? "" : "s"}
                  </span>
                </p>
              </div>
            </div>
            <div className="flex min-w-0 items-center gap-3 px-3 py-3 sm:min-h-[86px] sm:px-5 sm:py-4">
              <span className="hidden size-9 shrink-0 items-center justify-center rounded-[10px] bg-sky/10 text-sky sm:flex">
                <Layers className="size-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-medium uppercase leading-4 tracking-[0.06em] text-dim sm:text-[11px] sm:normal-case sm:tracking-normal">
                  Decks
                </p>
                <div className="flex flex-wrap items-baseline gap-x-1">
                  <p className="text-[21px] font-bold leading-7 tracking-[-0.01em] text-ink sm:text-2xl sm:leading-[30px]">
                    {stats.decks}
                  </p>
                  <p className="text-[10px] font-medium leading-4 text-muted sm:text-[11px]">
                    <span className="sm:hidden">in library</span>
                    <span className="hidden sm:inline">in your library</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_384px]">
        <div className="flex min-w-0 flex-col gap-6">
          <section
            aria-labelledby="your-decks-heading"
            className="flex flex-col gap-3"
          >
            <div className="flex min-h-6 items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <h2
                  id="your-decks-heading"
                  className="text-[16px] font-semibold leading-[22px] tracking-[-0.01em] text-ink"
                >
                  Your decks
                </h2>
                <span className={PILL_LIME}>{stats.due} due</span>
              </div>
              <p className="shrink-0 text-xs sm:text-[11px] font-medium leading-4 text-dim">
                {decks.length} deck{decks.length === 1 ? "" : "s"}
              </p>
            </div>
            {loading && !data ? (
              <div className="space-y-2 rounded-[14px] border border-line bg-surface p-1.5">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : error ? (
              <div className="rounded-[14px] border border-line bg-surface">
                <ErrorState
                  title="Could not load your decks"
                  body={error}
                  onRetry={() => void refetch()}
                />
              </div>
            ) : decks.length === 0 ? (
              <div className="space-y-3 rounded-[14px] border border-line bg-surface p-4">
                <EmptyState
                  title="No decks yet"
                  body="Import an Anki .apkg, a CSV/TSV deck, a combined AI bundle ZIP, or a standalone isa_papers.json with mock ISA papers."
                  action={
                    <Button onClick={() => setImportOpen(true)}>
                      <Upload className="size-3.5" aria-hidden="true" /> Import
                      a deck
                    </Button>
                  }
                />
                <JagoCoach
                  title="Bring your own deck"
                  action={
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setImportOpen(true)}
                    >
                      Import
                    </Button>
                  }
                >
                  Generate cards with your favourite AI or make them in Anki,
                  then import the file here. Pulse keeps the schedule, tags and
                  review history for the cards you study.
                </JagoCoach>
              </div>
            ) : (
              <div className="rounded-[14px] border border-line bg-surface p-1.5">
                <ul className="flex flex-col gap-0.5">
                  {decks.map((deck) => {
                    const isNext = deck.id === nextDeckId;
                    const sharedLabel = deck.is_shared
                      ? SHARE_LABEL[deck.share_scope || "section"] || "Shared"
                      : null;
                    return (
                      <li
                        key={deck.id}
                        className={cx(
                          "flex min-h-16 flex-wrap items-center gap-x-3 gap-y-2 rounded-[10px] border px-3 py-2.5 transition",
                          isNext
                            ? "border-lime/[0.28] bg-elevated"
                            : "border-transparent hover:bg-elevated/50",
                        )}
                      >
                        <span
                          className={cx(
                            "flex size-8 shrink-0 items-center justify-center rounded-[10px]",
                            isNext
                              ? "bg-lime/10 text-lime"
                              : "bg-sky/10 text-sky",
                          )}
                        >
                          <Layers
                            className="size-[15px]"
                            aria-hidden="true"
                          />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p
                              className="min-w-0 truncate text-[13px] font-semibold leading-5 text-ink"
                              data-tooltip={deck.title} data-tooltip-variant="overflow"
                            >
                              {deck.title}
                            </p>
                            {isNext ? (
                              <span className="hidden items-center rounded-full bg-lime/[0.12] px-1.5 py-0.5 text-[10px] font-medium uppercase leading-3 text-success sm:inline-flex">
                                Up next
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <p className="text-xs sm:text-[11px] font-normal leading-4 text-dim">
                              {deck.card_count} card
                              {deck.card_count === 1 ? "" : "s"}
                              {deck.due_count > 0
                                ? ` · ${deck.due_count} due`
                                : ""}
                              {deck.draft_count > 0
                                ? ` · ${deck.draft_count} draft${
                                    deck.draft_count === 1 ? "" : "s"
                                  }`
                                : ""}
                            </p>
                            {sharedLabel ? (
                              <span className={PILL_SKY}>{sharedLabel}</span>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {deck.due_count > 0 ? (
                            <Link
                              to={`/study/${deck.id}/review`}
                              className={cx(
                                "inline-flex min-h-7 items-center justify-center rounded-lg px-2.5 py-1 text-xs font-semibold leading-4 transition",
                                isNext
                                  ? "bg-lime text-on-primary hover:bg-primary-hover"
                                  : "bg-lime/[0.12] text-success hover:bg-lime/15",
                              )}
                            >
                              {deck.kind === "mcqs" ? "Quiz" : "Study"}
                              <span className="sr-only"> {deck.title}</span>
                            </Link>
                          ) : (
                            <Link
                              to={`/study/${deck.id}`}
                              className="inline-flex min-h-7 items-center justify-center rounded-lg border border-line bg-elevated px-2.5 py-1 text-xs font-semibold leading-4 text-muted transition hover:bg-hover hover:text-ink"
                            >
                              Open
                              <span className="sr-only"> {deck.title}</span>
                            </Link>
                          )}
                          <StudyMenu
                            label={`More actions for ${deck.title}`}
                            iconOnly
                            align="right"
                            trigger={
                              <MoreHorizontal
                                className="size-4"
                                aria-hidden="true"
                              />
                            }
                            triggerClassName="inline-flex size-7 items-center justify-center rounded-lg text-dim transition hover:bg-elevated hover:text-ink"
                            items={[
                              {
                                key: "anki",
                                label: "Export Anki package",
                                icon: (
                                  <Download
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                ),
                                href: `/api/flashcards/decks/${deck.id}/export.apkg`,
                              },
                              {
                                key: "csv",
                                label: "Export CSV",
                                icon: (
                                  <Download
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                ),
                                href: `/api/flashcards/decks/${deck.id}/export.csv?include_drafts=true`,
                              },
                              {
                                key: "delete",
                                label: "Delete deck",
                                icon: (
                                  <Trash2
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                ),
                                onSelect: () => void removeDeck(deck),
                              },
                            ]}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>

          <section
            aria-labelledby="recent-annotations-heading"
            className="flex flex-col gap-3"
          >
            <div className="flex min-h-6 items-center justify-between gap-3">
              <h2
                id="recent-annotations-heading"
                className="text-[16px] font-semibold leading-[22px] tracking-[-0.01em] text-ink"
              >
                Recent annotations
              </h2>
              <Link
                to="/study/annotations"
                className="inline-flex items-center gap-1.5 rounded-md text-xs font-medium leading-4 text-lime transition hover:underline"
              >
                Review all
                <ArrowRight className="size-3" aria-hidden="true" />
              </Link>
            </div>
            <div className="overflow-hidden rounded-[14px] border border-line bg-surface">
              {annotationsLoading && !annotationsData ? (
                <div className="space-y-2 p-4">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : (annotationsData?.annotations.length ?? 0) === 0 ? (
                <EmptyState
                  title="No annotations yet"
                  body="Open a PDF in Course materials and use Highlight, Note or Draw. Your marks appear here for quick revision."
                  action={
                    <Link to="/materials" className={BTN_SECONDARY}>
                      Open materials
                    </Link>
                  }
                />
              ) : (
                <ul className="divide-y divide-line">
                  {annotationsData?.annotations.slice(0, 4).map((annotation) => (
                    <li key={annotation.id}>
                      <Link
                        to={annotationViewerHref(annotation)}
                        className="flex min-h-12 items-center gap-2.5 px-4 py-2.5 transition hover:bg-elevated/50"
                      >
                        <span
                          aria-hidden="true"
                          className="size-2 shrink-0 rounded-full border border-black/10"
                          style={{ backgroundColor: annotation.color }}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-medium leading-4 text-ink">
                            {annotation.title || "Course file"}
                          </span>
                          <span className="mt-0.5 block truncate text-xs sm:text-[11px] font-normal leading-4 text-dim">
                            Page {annotation.page} ·{" "}
                            {annotationKindLabel(annotation.kind)}
                            {annotation.body ? ` · ${annotation.body}` : ""}
                          </span>
                        </span>
                        {annotation.updated_at ? (
                          <span className="shrink-0 text-xs sm:text-[11px] font-normal leading-4 text-dim">
                            {shortDate(annotation.updated_at)}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <section
            aria-labelledby="study-tools-heading"
            className="flex flex-col gap-3"
          >
            <h2
              id="study-tools-heading"
              className="flex min-h-6 items-center text-[16px] font-semibold leading-[22px] tracking-[-0.01em] text-ink"
            >
              Study tools
            </h2>
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              <ToolCard
                to="/study-buddy"
                title="Study Buddy"
                description="Timed 40-mark ISA mocks with instant scoring."
                cta="Start an ISA"
                icon={<GraduationCap className="size-4" aria-hidden="true" />}
                tone="lime"
              />
              <ToolCard
                to="/ai-tutor"
                title="AI Tutor"
                description="Ask questions with cited PDF pages."
                cta="Ask AI"
                icon={<Sparkles className="size-4" aria-hidden="true" />}
                tone="sky"
              />
              <ToolCard
                to="/study/esa-papers"
                title="ESA Paper Vault"
                description="Previous end-sem papers by course and year."
                cta="Browse papers"
                icon={<FileText className="size-4" aria-hidden="true" />}
                tone="amber"
              />
              <ToolCard
                to="/placements"
                title="Placement Tales"
                description="Interview experiences, rounds and tips from PESU seniors."
                cta="Read stories"
                icon={<Briefcase className="size-4" aria-hidden="true" />}
                tone="sky"
              />
              <ToolCard
                to="/duels"
                title="Pulse Duel"
                description="Timed MCQs with a classmate or Solo-dolo practice."
                cta="Open"
                icon={<Swords className="size-4" aria-hidden="true" />}
                tone="lime"
              />
            </div>
          </section>

          <section
            aria-labelledby="focus-next-heading"
            className="flex flex-col gap-3"
          >
            <h2
              id="focus-next-heading"
              className="flex min-h-6 items-center text-[16px] font-semibold leading-[22px] tracking-[-0.01em] text-ink"
            >
              Focus next
            </h2>
            <div className="flex flex-col gap-2 rounded-[14px] border border-line bg-surface p-3.5">
              <p className="text-xs sm:text-[11px] font-normal leading-4 text-dim">
                Weak spots from attendance, ISA marks and review lapses
              </p>
              {focusItems.length > 0 ? (
                <ul className="flex flex-col gap-2">
                  {focusItems.map((item) => (
                    <li key={item.key}>
                      <Link
                        to={item.to}
                        className="flex min-h-[50px] flex-col justify-center gap-px rounded-lg bg-elevated px-2.5 py-[7px] transition hover:ring-1 hover:ring-line"
                      >
                        <span
                          className="truncate text-xs font-medium leading-4 text-ink"
                          data-tooltip={item.title} data-tooltip-variant="overflow"
                        >
                          {item.title}
                        </span>
                        <span className="truncate text-xs sm:text-[11px] font-normal leading-4 text-dim">
                          {item.meta}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-lg bg-elevated px-2.5 py-3 text-xs sm:text-[11px] leading-4 text-dim">
                  No weak spots flagged right now. Attendance, ISA marks and
                  review lapses will show up here.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>

      <ResourceDownloads />

      <p className="mx-auto max-w-[1040px] text-center text-[10px] font-normal leading-[14px] text-dim">
        <span className="sm:hidden">
          Decks stay private in your account. Re-export any deck to Anki/CSV
          anytime.
        </span>
        <span className="hidden sm:inline">
          Decks stay private in your account. Imported Anki text, tags, review
          history and referenced images/audio are stored privately. Export any
          deck back to Anki/CSV or as an .apkg or CSV.
        </span>
      </p>

      <Modal
        open={importOpen}
        onClose={() => {
          if (!importBusy) setImportOpen(false);
        }}
        title="Import a deck or mock ISA papers"
        subtitle="Anki .apkg, CSV/TSV, combined AI bundle ZIP, standalone isa_papers.json or a shared deck."
        icon={Upload}
        tone="sky"
        footer={
          <>
            <ModalButton
              variant="ghost"
              onClick={() => setImportOpen(false)}
              disabled={importBusy}
            >
              Cancel
            </ModalButton>
            <ModalButton
              variant="primary"
              onClick={() => void importDeck()}
              loading={importBusy}
              disabled={!importFile}
            >
              <Check className="size-3.5" aria-hidden="true" /> Import
            </ModalButton>
          </>
        }
      >
        <div className="flex flex-col gap-2.5">
          {sharedImportLoading || sharedDecks.length ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
                  From your section or course
                </p>
                <Link
                  to="/section"
                  onClick={() => setImportOpen(false)}
                  className="text-[10px] leading-3 text-sky hover:underline"
                >
                  View all
                </Link>
              </div>
              {sharedImportLoading ? (
                <Skeleton className="h-[52px] w-full" />
              ) : (
                <div className="flex max-h-[136px] flex-col gap-1.5 overflow-y-auto pr-0.5">
                  {sharedDecks.map((deck) => (
                    <div
                      key={deck.id}
                      className="flex items-center gap-2.5 rounded-[10px] border border-line bg-elevated/40 px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-1.5 text-[12px] font-medium leading-4 text-ink">
                          <span className="min-w-0 truncate">{deck.title}</span>
                          <span
                            className={cx(
                              "shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-medium leading-3",
                              deck.share_scope === "course"
                                ? "border-sky/30 bg-sky/10 text-sky"
                                : "border-line bg-elevated text-dim",
                            )}
                          >
                            {deck.share_scope === "course" ? "Course" : "Section"}
                          </span>
                        </p>
                        <p className="mt-0.5 truncate text-[10px] leading-[14px] text-dim">
                          {deck.author_name} · {deck.card_count} cards
                          {deck.subject_title ? ` · ${deck.subject_title}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={sharedImportBusy !== null}
                        onClick={() => void importSharedDeck(deck)}
                        className="inline-flex h-7 shrink-0 items-center justify-center rounded-[8px] border border-line bg-surface px-2.5 text-[11px] font-semibold leading-4 text-ink transition hover:bg-hover disabled:opacity-50"
                      >
                        {sharedImportBusy === deck.id
                          ? "…"
                          : deck.is_mine
                            ? "Copy"
                            : "Import"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          <div className="flex items-center gap-2 text-[10px] font-medium uppercase leading-3 tracking-[0.06em] text-dim">
            <span className="h-px flex-1 bg-line" />
            {sharedImportLoading || sharedDecks.length
              ? "Or import a file"
              : "Import a file"}
            <span className="h-px flex-1 bg-line" />
          </div>

          <FileDropzone
            inputId="study-import-file"
            inputLabel="Import deck file"
            accept=".apkg,.zip,.csv,.tsv,.txt,.json,application/zip,application/json,text/csv,text/tab-separated-values"
            title={
              importFile
                ? `Drop a replacement deck here or browse`
                : "Drop a deck here or browse"
            }
            formats=".apkg · .zip · .csv · .tsv · .txt · .json"
            hint="Up to 25 MB · checked before import"
            disabled={inspectBusy || importBusy}
            onFile={(nextFile) => {
              setImportFile(nextFile);
              setInspection(null);
              setInspectError(null);
              void prefillFromDeck(nextFile);
            }}
          />

          {importFile ? (
            <p className="flex items-center justify-between gap-2 text-[10px] leading-[14px] text-dim">
              <span className="truncate">
                Selected: <span className="font-medium text-ink">{importFile.name}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setImportFile(null);
                  setInspection(null);
                  setInspectError(null);
                }}
                disabled={importBusy}
                className="shrink-0 font-medium text-sky hover:underline disabled:opacity-50"
              >
                Remove
              </button>
            </p>
          ) : null}

          {inspectBusy && importFile ? (
            <FileInspectCard
              name={importFile.name}
              meta={`${
                importFile.size >= 1024 * 1024
                  ? `${(importFile.size / (1024 * 1024)).toFixed(1)} MB`
                  : `${Math.max(1, Math.round(importFile.size / 1024))} KB`
              } · inspecting deck…`}
              progress={inspectProgress || 12}
              onCancel={() => {
                setImportFile(null);
                setInspection(null);
                setInspectError(null);
              }}
            />
          ) : null}

          {inspectError ? (
            <FileErrorCallout
              title="That file isn't a supported deck."
              body={`${inspectError} Use .apkg, .zip, .csv, .tsv, .txt or .json.`}
            />
          ) : null}

          {inspection ? (
            <div
              role="status"
              className="rounded-[10px] border border-sky/25 bg-sky/[0.04] px-3 py-2.5"
            >
              <div className="flex flex-wrap items-center gap-2 text-[10px]">
                <span className="rounded-full border border-sky/35 bg-sky/[0.08] px-2 py-0.5 text-[10px] font-semibold leading-[14px] text-sky">
                  {DECK_FORMAT_LABEL[inspection.format]}
                </span>
                {inspection.card_count ? (
                  <span className="font-semibold text-ink">
                    {inspection.card_count} card
                    {inspection.card_count === 1 ? "" : "s"}
                  </span>
                ) : null}
                {inspection.paper_count ? (
                  <span className="font-semibold text-lime">
                    {inspection.paper_count} mock ISA paper
                    {inspection.paper_count === 1 ? "" : "s"}
                  </span>
                ) : null}
                {inspection.media_count ? (
                  <span className="text-dim">
                    {inspection.media_count} media file
                    {inspection.media_count === 1 ? "" : "s"}
                  </span>
                ) : null}
                {inspection.subject_code ? (
                  <span className="rounded-full border border-line bg-elevated px-1.5 py-0.5 text-[9px] text-dim">
                    {inspection.subject_code}
                    {inspection.isa ? ` · ISA ${inspection.isa}` : ""}
                  </span>
                ) : null}
              </div>
              {inspection.decks.length ? (
                <p className="mt-1.5 text-[10px] leading-[14px] text-dim">
                  {inspection.decks.length === 1
                    ? `Deck: ${inspection.decks[0].title}`
                    : `${inspection.decks.length} decks: ${inspection.decks
                        .slice(0, 4)
                        .map((deck) => `${deck.title} (${deck.cards})`)
                        .join(", ")}`}
                </p>
              ) : null}
              {inspection.papers.length ? (
                <div className="mt-1.5 space-y-0.5">
                  {inspection.papers.map((paper) => (
                    <p
                      key={`${paper.set}-${paper.title}-${paper.isa}`}
                      className="text-[10px] leading-[14px] text-dim"
                    >
                      <span className="font-medium text-ink">
                        {paper.title}
                      </span>{" "}
                      · Set {paper.set} · {paper.question_count} questions ·{" "}
                      {paper.total_marks} marks · {paper.duration_minutes} min
                    </p>
                  ))}
                </div>
              ) : null}
              {inspection.format === "anki" ? (
                <p className="mt-1.5 text-[10px] leading-[14px] text-amber">
                  Anki packages keep their internal deck names. The Deck title
                  field is ignored for .apkg files.
                </p>
              ) : null}
              {inspection.warnings.map((warning) => (
                <p
                  key={warning}
                  className="mt-1.5 text-[10px] leading-[14px] text-amber"
                >
                  {warning}
                </p>
              ))}
              <div className="mt-2">
                <FileReadyLine>
                  Ready to import · {inspection.card_count ?? 0} card
                  {(inspection.card_count ?? 0) === 1 ? "" : "s"}
                  {inspection.paper_count
                    ? ` · ${inspection.paper_count} mock ISA paper${
                        inspection.paper_count === 1 ? "" : "s"
                      }`
                    : ""}
                  {inspection.warnings.length
                    ? ` · ${inspection.warnings.length} warning${
                        inspection.warnings.length === 1 ? "" : "s"
                      }`
                    : " · 0 warnings"}
                </FileReadyLine>
              </div>
              <p className="mt-1.5 text-[10px] leading-[14px] text-dim">
                Reads package title, tags and mock ISA papers. Nothing is saved
                until you press Import.
              </p>
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <label className="block">
              <span className="text-[10px] font-medium leading-[14px] text-muted">
                Deck title
              </span>
              <input
                value={importTitle}
                onChange={(event) => setImportTitle(event.target.value)}
                placeholder="DBMS quick revision"
                maxLength={200}
                className="mt-1 h-[34px] w-full rounded-[8px] border border-line bg-elevated px-3 text-[12px] text-ink outline-none placeholder:text-dim focus:border-lime/50"
              />
            </label>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block">
              <span className="text-[10px] font-medium leading-[14px] text-muted">
                Subject code (optional)
              </span>
              <input
                value={importSubjectCode}
                onChange={(event) => setImportSubjectCode(event.target.value)}
                placeholder="UQ26CA653A"
                maxLength={32}
                className="mt-1 h-[34px] w-full rounded-[8px] border border-line bg-elevated px-3 text-[12px] text-ink outline-none placeholder:text-dim focus:border-lime/50"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-medium leading-[14px] text-muted">
                Subject name (optional)
              </span>
              <input
                value={importSubjectTitle}
                onChange={(event) => setImportSubjectTitle(event.target.value)}
                placeholder="Databases and Applications"
                maxLength={200}
                className="mt-1 h-[34px] w-full rounded-[8px] border border-line bg-elevated px-3 text-[12px] text-ink outline-none placeholder:text-dim focus:border-lime/50"
              />
            </label>
          </div>
          <div className="flex flex-col gap-1.5 text-[10px] leading-4 sm:flex-row sm:items-center sm:gap-4">
            <Link
              to="/study/anki-prompt"
              onClick={() => setImportOpen(false)}
              className="inline-flex items-center gap-1 text-sky hover:underline"
            >
              <Sparkles className="size-3" aria-hidden="true" /> Create a deck +
              mock ISA papers
            </Link>
            <Link
              to="/study/anki-prompt?mode=papers"
              onClick={() => setImportOpen(false)}
              className="inline-flex items-center gap-1 text-sky hover:underline"
            >
              <FileText className="size-3" aria-hidden="true" /> Create mock ISA
              papers only
            </Link>
          </div>
        </div>
      </Modal>

      <Modal
        open={newDeckOpen}
        onClose={() => setNewDeckOpen(false)}
        title="New deck"
        subtitle="Create a user-authored deck you can share with your section."
        icon={Layers}
        tone="lime"
        footer={
          <>
            <ModalButton
              variant="ghost"
              onClick={() => setNewDeckOpen(false)}
              disabled={newDeckBusy}
            >
              Cancel
            </ModalButton>
            <ModalButton
              variant="primary"
              onClick={() => void createManualDeck()}
              loading={newDeckBusy}
              disabled={newTitle.trim().length < 2}
            >
              <Plus className="size-3.5" aria-hidden="true" /> Create deck
            </ModalButton>
          </>
        }
      >
        <div className="flex flex-col gap-2.5">
          <label className="block">
            <span className="text-[10px] font-medium leading-[14px] text-muted">
              Deck title
            </span>
            <input
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              placeholder="DBMS quick revision"
              maxLength={200}
              className="mt-1 h-[34px] w-full rounded-[8px] border border-line bg-elevated px-3 text-[12px] text-ink outline-none placeholder:text-dim focus:border-lime/50"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[10px] font-medium leading-[14px] text-muted">
                Subject code
              </span>
              <input
                value={newSubjectCode}
                onChange={(event) => setNewSubjectCode(event.target.value)}
                placeholder="UQ26CA653A"
                maxLength={32}
                className="mt-1 h-[34px] w-full rounded-[8px] border border-line bg-elevated px-3 text-[12px] text-ink outline-none placeholder:text-dim focus:border-lime/50"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-medium leading-[14px] text-muted">
                Subject name
              </span>
              <input
                value={newSubjectTitle}
                onChange={(event) => setNewSubjectTitle(event.target.value)}
                placeholder="Databases"
                maxLength={200}
                className="mt-1 h-[34px] w-full rounded-[8px] border border-line bg-elevated px-3 text-[12px] text-ink outline-none placeholder:text-dim focus:border-lime/50"
              />
            </label>
          </div>
          <div className="flex items-start gap-2 rounded-[10px] border border-line bg-elevated px-3 py-2.5">
            <LockKeyhole
              className="mt-px size-3.5 shrink-0 text-dim"
              aria-hidden="true"
            />
            <p className="text-[10px] leading-[1.45] text-dim">
              Decks start private. You can share with your section or course
              later from the deck page.
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function DeckPage() {
  const { deckId } = useParams();
  const id = Number(deckId);
  const toast = useToast();
  const navigate = useNavigate();
  const { data, loading, error, refetch } = useApi<{
    deck: FlashcardDeck;
    cards: Flashcard[];
  }>(Number.isFinite(id) ? `/flashcards/decks/${id}` : null);
  const [editing, setEditing] = useState<number | null>(null);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [shareBusy, setShareBusy] = useState(false);
  const [shareFileBusy, setShareFileBusy] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareScope, setShareScope] = useState<
    "private" | "section" | "course" | "link"
  >("private");
  const [shareUrl, setShareUrl] = useState("");
  const [chatThreads, setChatThreads] = useState<ChatThread[]>([]);
  const [chatThreadId, setChatThreadId] = useState(0);
  const [chatBusy, setChatBusy] = useState(false);
  const [newFront, setNewFront] = useState("");
  const [newBack, setNewBack] = useState("");
  const [newTags, setNewTags] = useState("");
  const [editTags, setEditTags] = useState("");
  const [cardQuery, setCardQuery] = useState("");
  const [addBusy, setAddBusy] = useState(false);

  if (loading && !data) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <Card className="p-6">
        <ErrorState
          title={error ? "Could not load this deck" : "Deck not found"}
          body={error ?? "It may have been deleted from another device."}
          onRetry={error ? () => void refetch() : undefined}
        />
      </Card>
    );
  }

  const { deck, cards } = data;
  const deckTags = [
    ...new Set(
      cards.flatMap((card) => (card.tags || "").split(" ").filter(Boolean)),
    ),
  ];
  const ordered = [...cards].sort((a, b) =>
    a.status === b.status ? a.id - b.id : a.status === "draft" ? -1 : 1,
  );
  const query = cardQuery.trim().toLowerCase();
  const visibleCards = query
    ? ordered.filter((card) =>
        [card.front, card.back, card.tags, card.source_ref]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query)),
      )
    : ordered;

  function startEdit(card: Flashcard) {
    setEditing(card.id);
    setFront(card.front);
    setBack(card.back);
    setEditTags(card.tags || "");
  }

  async function saveEdit(card: Flashcard) {
    if (!front.trim() || !back.trim()) {
      toast.push("Front and back cannot be empty.", "error");
      return;
    }
    try {
      await api.patch(`/flashcards/cards/${card.id}`, {
        front: front.trim(),
        back: back.trim(),
        tags: editTags.trim(),
      });
      setEditing(null);
      toast.push("Card updated.", "success");
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not update card.", "error");
    }
  }

  async function acceptCard(card: Flashcard) {
    try {
      await api.patch(`/flashcards/cards/${card.id}`, { status: "active" });
      toast.push("Card accepted.", "success");
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not accept card.", "error");
    }
  }

  async function acceptAll() {
    try {
      const result = await api.post<{ accepted: number }>(
        `/flashcards/decks/${deck.id}/accept`,
      );
      toast.push(`Accepted ${result.accepted} card${result.accepted === 1 ? "" : "s"}.`, "success");
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not accept drafts.", "error");
    }
  }

  async function removeCard(card: Flashcard) {
    const confirmed = await confirmDialog({
      title: "Delete this card?",
      subtitle: deck.title,
      callout: {
        title: "This cannot be undone.",
        body: "The card will be removed from this deck and future reviews.",
        tone: "danger",
      },
      icon: Trash2,
      tone: "danger",
      confirmVariant: "danger",
      confirmLabel: "Delete card",
    });
    if (!confirmed) return;
    try {
      await api.del(`/flashcards/cards/${card.id}`);
      toast.push("Card deleted.", "success");
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not delete card.", "error");
    }
  }

  async function removeDeck() {
    const confirmed = await confirmDialog({
      title: "Delete this deck?",
      subtitle: deck.title,
      callout: {
        title: "This cannot be undone.",
        body: "Deleting removes the deck and all its cards from your account.",
        tone: "danger",
      },
      icon: Trash2,
      tone: "danger",
      confirmVariant: "danger",
      confirmLabel: "Delete deck",
    });
    if (!confirmed) return;
    try {
      await api.del(`/flashcards/decks/${deck.id}`);
      toast.push("Deck deleted.", "success");
      navigate("/study");
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not delete deck.", "error");
    }
  }

  async function shareFile() {
    setShareFileBusy(true);
    try {
      const response = await fetch(
        `/api/flashcards/decks/${deck.id}/export.apkg`,
        { credentials: "include" },
      );
      if (!response.ok) throw new Error("Could not prepare the .apkg file.");
      const blob = await response.blob();
      const filename = `${
        deck.title.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") ||
        "pesu-pulse-deck"
      }.apkg`;
      const file = new File([blob], filename, {
        type: "application/octet-stream",
      });
      const canShare =
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] });
      if (canShare && typeof navigator.share === "function") {
        await navigator.share({
          title: deck.title,
          text: "PESU Pulse Anki deck",
          files: [file],
        });
        toast.push("Shared. Choose AnkiDroid to import it.", "success");
      } else {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = filename;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        toast.push("Downloaded the .apkg. Open it with AnkiDroid.", "success");
      }
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not share this deck.",
        "error",
      );
    } finally {
      setShareFileBusy(false);
    }
  }

  async function openShare() {
    const scope = (deck.share_scope || (deck.is_shared ? "section" : "private")) as
      | "private"
      | "section"
      | "course"
      | "link";
    setShareScope(scope);
    setShareUrl(deck.share_url || "");
    setShareOpen(true);
    try {
      const result = await api.get<{ threads: ChatThread[] }>("/chat/threads");
      const sendable = result.threads.filter((thread) => thread.can_send);
      setChatThreads(sendable);
      setChatThreadId((current) => current || sendable[0]?.id || 0);
    } catch {
      setChatThreads([]);
    }
  }

  async function saveShare(
    scope: "private" | "section" | "course" | "link" = shareScope,
  ): Promise<FlashcardDeck | null> {
    setShareBusy(true);
    try {
      const result = await api.post<{ deck: FlashcardDeck }>(
        `/flashcards/decks/${deck.id}/share`,
        { scope },
      );
      setShareScope(scope);
      setShareUrl(result.deck.share_url || "");
      await refetch(true);
      toast.push(
        scope === "private"
          ? "Deck is private again."
          : scope === "section"
            ? "Deck shared with your section."
            : scope === "course"
              ? "Deck shared with your whole course."
              : "Unlisted link created for signed-in students.",
        "success",
      );
      return result.deck;
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not update sharing.",
        "error",
      );
      return null;
    } finally {
      setShareBusy(false);
    }
  }

  async function copyShareUrl() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.push("Link copied.", "success");
    } catch {
      toast.push("Could not copy the link.", "error");
    }
  }

  async function sendShareToChat() {
    if (!chatThreadId) return;
    setChatBusy(true);
    try {
      let url = shareUrl || deck.share_url || "";
      if (!url || shareScope !== "link") {
        const saved = await saveShare("link");
        url = saved?.share_url || "";
      }
      if (!url) throw new Error("Could not create a share link.");
      await api.post(`/chat/threads/${chatThreadId}/messages`, {
        body: `📚 Shared deck: ${deck.title}\n${url}`,
        kind: "text",
      });
      toast.push("Deck link sent in chat.", "success");
      setShareOpen(false);
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not send the deck in chat.",
        "error",
      );
    } finally {
      setChatBusy(false);
    }
  }

  async function addCard() {
    if (!newFront.trim() || !newBack.trim()) return;
    setAddBusy(true);
    try {
      await api.post(`/flashcards/decks/${deck.id}/cards`, {
        front: newFront.trim(),
        back: newBack.trim(),
        tags: newTags.trim(),
      });
      setNewFront("");
      setNewBack("");
      setNewTags("");
      toast.push("Card added.", "success");
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not add card.", "error");
    } finally {
      setAddBusy(false);
    }
  }

  const totalCards = ordered.length;
  const duePct = totalCards ? (deck.due_count / totalCards) * 100 : 0;

  return (
    <div className="space-y-5">
      <div>
        <Link
          to="/study"
          className="inline-flex items-center gap-1 text-[11px] leading-4 text-dim transition hover:text-ink"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" /> Study
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="flex flex-wrap items-center gap-2 text-[24px] font-semibold leading-8 tracking-[-0.01em] text-ink sm:text-[30px] sm:leading-9">
              <span className="min-w-0">{deck.title}</span>
              <span className="rounded-full border border-line bg-elevated px-2 py-0.5 text-[10px] font-medium leading-[14px] text-muted">
                {KIND_LABEL[deck.kind] ?? deck.kind}
              </span>
              {deck.is_shared ? (
                <span className="rounded-full bg-sky/10 px-2 py-0.5 text-[10px] font-medium leading-[14px] text-sky">
                  {SHARE_LABEL[deck.share_scope || "section"] || "Shared"}
                </span>
              ) : null}
            </h1>
            <p className="mt-1 text-[12px] leading-4 text-muted">
              {deck.card_count} cards · {deck.due_count} due · {deck.draft_count}{" "}
              drafts
            </p>
            {deckTags.length ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {deckTags.slice(0, 14).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-line bg-elevated/50 px-2 py-0.5 font-mono text-[9px] leading-3 text-muted"
                  >
                    {tag}
                  </span>
                ))}
                {deckTags.length > 14 ? (
                  <span className="rounded-full border border-line bg-elevated/50 px-2 py-0.5 text-[9px] leading-3 text-dim">
                    +{deckTags.length - 14}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {deck.due_count > 0 ? (
              <Link
                to={`/study/${deck.id}/review`}
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-lime px-3 text-[11px] font-semibold leading-4 text-on-primary transition hover:bg-primary-hover"
              >
                <Play className="size-3.5" aria-hidden="true" />
                {deck.kind === "mcqs" ? "Quiz" : "Study"} {deck.due_count} due
              </Link>
            ) : null}
            {deck.draft_count > 0 ? (
              <Button size="sm" variant="secondary" onClick={() => void acceptAll()}>
                Accept legacy drafts
              </Button>
            ) : null}
            <Link
              to={`/ai-tutor?deck_id=${deck.id}&title=${encodeURIComponent(deck.title)}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-elevated px-3 text-[11px] font-semibold leading-4 text-ink transition hover:bg-hover"
            >
              <Sparkles className="size-3.5 text-sky" aria-hidden="true" /> Ask AI
            </Link>
            {deck.can_share ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void openShare()}
                className="h-9 min-h-0 px-3 text-[11px]"
              >
                <Share2 className="size-3.5" aria-hidden="true" /> Share
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      <PortalAvailabilityNote />

      {deck.is_shared ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-sky/25 bg-sky/[0.05] px-3 py-2 text-[11px] leading-4 text-sky">
          <span className="inline-flex min-w-0 items-start gap-2">
            <span
              aria-hidden="true"
              className="mt-0.5 flex size-3.5 shrink-0 items-center justify-center rounded-full border border-sky/50 text-[9px]"
            >
              i
            </span>
            <span>
              {deck.share_scope === "course"
                ? "Shared to your course. Students in your branch/program can import their own copy from Classmates → Shared decks."
                : deck.share_scope === "link"
                  ? "Anyone with the unlisted link can view this deck after signing in. It is not listed publicly."
                  : "Shared to your section. Section-mates can import their own copy from Classmates → Shared decks."}
            </span>
          </span>
          {deck.can_share ? (
            <button
              type="button"
              onClick={() => void openShare()}
              className="shrink-0 font-semibold text-sky hover:underline"
            >
              Manage sharing →
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className="overflow-hidden rounded-[14px] border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-4 sm:px-5">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-semibold leading-5 text-ink">
                  Cards
                </h2>
                <span className="rounded-full bg-elevated px-2 py-0.5 text-[10px] font-medium leading-[14px] text-muted">
                  {ordered.length} active
                </span>
              </div>
              <p className="mt-0.5 text-[10px] leading-[14px] text-dim">
                Sorted by due · active cards first
              </p>
            </div>
            <label className="relative w-full sm:w-56">
              <span className="sr-only">Search cards</span>
              <input
                value={cardQuery}
                onChange={(event) => setCardQuery(event.target.value)}
                placeholder="Search cards"
                className="h-9 w-full rounded-[10px] border border-line bg-elevated px-3 text-[11px] text-ink outline-none placeholder:text-dim focus:border-lime/60"
              />
            </label>
          </div>
          {ordered.length === 0 ? (
            <EmptyState
              title="No cards in this deck"
              body="Import a deck from Anki/CSV, or add a manual card."
            />
          ) : visibleCards.length === 0 ? (
            <p className="border-t border-line px-4 py-6 text-center text-[11px] text-dim">
              No cards match “{cardQuery}”.
            </p>
          ) : (
            <>
              <div className="divide-y divide-line/60 border-t border-line">
                {visibleCards.map((card, index) => {
                  const isEditing = editing === card.id;
                  const cardTag = (card.tags || "")
                    .split(" ")
                    .filter(Boolean)
                    .slice(0, 2)
                    .join(" · ");
                  return (
                    <article key={card.id} className="px-4 py-3 sm:px-5">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <span className="text-[10px] font-medium leading-[14px] text-dim">
                            Card {index + 1}
                          </span>
                          <span
                            className={cx(
                              "rounded-full px-1.5 py-0.5 text-[9px] font-medium leading-3",
                              card.status === "active"
                                ? "bg-lime/10 text-lime"
                                : "bg-amber/10 text-amber",
                            )}
                          >
                            {card.status === "draft"
                              ? "Legacy draft"
                              : card.status === "suspended"
                                ? "Suspended"
                                : "Active"}
                          </span>
                          <span className="min-w-0 truncate font-mono text-[9px] leading-3 text-dim">
                            {cardTag || card.source_ref}
                          </span>
                        </div>
                        <div className="flex items-center gap-0.5">
                          <Link
                            to={`/ai-tutor?deck_id=${deck.id}&card_id=${card.id}&title=${encodeURIComponent(deck.title)}`}
                            className="rounded-md p-1.5 text-sky transition hover:bg-elevated"
                            aria-label={`Ask AI about card ${index + 1}`}
                            data-tooltip="Ask AI about this card"
                          >
                            <Sparkles className="size-3.5" aria-hidden="true" />
                          </Link>
                          {card.status === "draft" ? (
                            <button
                              type="button"
                              onClick={() => void acceptCard(card)}
                              className="rounded-md p-1.5 text-lime transition hover:bg-elevated"
                              aria-label="Accept card"
                            >
                              <Check className="size-3.5" aria-hidden="true" />
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() =>
                              isEditing ? setEditing(null) : startEdit(card)
                            }
                            className="rounded-md p-1.5 text-dim transition hover:bg-elevated hover:text-ink"
                            aria-label="Edit card"
                          >
                            {isEditing ? (
                              <X className="size-3.5" aria-hidden="true" />
                            ) : (
                              <Pencil className="size-3.5" aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void removeCard(card)}
                            className="rounded-md p-1.5 text-dim transition hover:bg-elevated hover:text-danger"
                            aria-label="Delete card"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      {isEditing ? (
                        <div className="space-y-2">
                          <textarea
                            value={front}
                            onChange={(event) => setFront(event.target.value)}
                            rows={2}
                            className="w-full rounded-[10px] border border-line bg-elevated px-3 py-2 text-[12px] text-ink outline-none focus:border-lime/60"
                            aria-label="Card front"
                          />
                          <textarea
                            value={back}
                            onChange={(event) => setBack(event.target.value)}
                            rows={4}
                            className="w-full rounded-[10px] border border-line bg-elevated px-3 py-2 text-[12px] text-ink outline-none focus:border-lime/60"
                            aria-label="Card back"
                          />
                          <Input
                            value={editTags}
                            onChange={(event) => setEditTags(event.target.value)}
                            placeholder="Tags: unit::1 topic::arrays subject::dbms"
                            maxLength={400}
                          />
                          <div className="flex gap-2">
                            <Button size="sm" onClick={() => void saveEdit(card)}>
                              Save
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditing(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <CardFace
                            html={card.front_html}
                            text={card.front}
                            className="text-[13px] font-medium leading-5 text-ink"
                          />
                          <CardFace
                            html={card.back_html}
                            text={card.back}
                            className="mt-1 text-[11px] leading-4 text-muted"
                          />
                        </>
                      )}
                    </article>
                  );
                })}
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-[10px] leading-[14px] text-dim sm:px-5">
                <span>
                  Showing {visibleCards.length} of {ordered.length} cards
                </span>
                <Link
                  to={`/study/${deck.id}/review`}
                  className="inline-flex items-center gap-1 font-semibold text-lime hover:underline"
                >
                  Study all due cards <ArrowRight className="size-3" aria-hidden="true" />
                </Link>
              </div>
            </>
          )}
        </section>

        <aside className="flex min-w-0 flex-col gap-4">
          <section className="rounded-[14px] border border-line bg-surface p-4">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-lime/10 text-lime">
                <Layers className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-[13px] font-semibold leading-5 text-ink">
                  Deck overview
                </h2>
                <p className="truncate text-[9px] leading-3 text-dim">
                  {KIND_LABEL[deck.kind] ?? deck.kind}
                  {deck.source_filename ? ` · ${deck.source_filename}` : " import"}
                </p>
              </div>
            </div>
            <div className="mt-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[9px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
                  Due today
                </p>
                <span className="rounded-full bg-lime/10 px-2 py-0.5 text-[9px] font-medium leading-3 text-lime">
                  {deck.due_count > 0 ? "Ready to review" : "All caught up"}
                </span>
              </div>
              <p className="mt-1 flex items-baseline gap-1">
                <span className="text-[20px] font-semibold leading-6 text-lime">
                  {deck.due_count}
                </span>
                <span className="text-[10px] leading-[14px] text-muted">
                  of {deck.card_count} cards
                </span>
              </p>
              <ProgressBar
                value={duePct}
                color="var(--color-lime)"
                label="Due cards"
                className="mt-2 h-1.5"
              />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line/60 pt-3">
              <div>
                <p className="text-[9px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
                  Cards
                </p>
                <p className="mt-0.5 text-[16px] font-semibold leading-6 text-ink">
                  {deck.card_count}
                </p>
              </div>
              <div>
                <p className="text-[9px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
                  Due
                </p>
                <p className="mt-0.5 text-[16px] font-semibold leading-6 text-ink">
                  {deck.due_count}
                </p>
              </div>
              <div>
                <p className="text-[9px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
                  Drafts
                </p>
                <p className="mt-0.5 text-[16px] font-semibold leading-6 text-ink">
                  {deck.draft_count}
                </p>
              </div>
            </div>
            {deckTags.length ? (
              <div className="mt-3 border-t border-line/60 pt-3">
                <p className="text-[9px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
                  Tags
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {deckTags.slice(0, 5).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-line px-1.5 py-0.5 font-mono text-[8px] leading-3 text-muted"
                    >
                      {tag}
                    </span>
                  ))}
                  {deckTags.length > 5 ? (
                    <span className="rounded-full border border-line px-1.5 py-0.5 text-[8px] leading-3 text-dim">
                      +{deckTags.length - 5}
                    </span>
                  ) : null}
                </div>
              </div>
            ) : null}
            <p className="mt-3 text-[9px] leading-[14px] text-dim">
              Imported cards can be edited in the list; re-importing keeps review
              history.
            </p>
          </section>

          {deck.can_share ? (
            <section className="rounded-[14px] border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[13px] font-semibold leading-5 text-ink">
                  Add a card
                </h2>
                <span className="flex size-6 items-center justify-center rounded-md bg-lime/10 text-lime">
                  <Plus className="size-3.5" aria-hidden="true" />
                </span>
              </div>
              <div className="mt-3 space-y-2">
                <Input
                  value={newFront}
                  onChange={(event) => setNewFront(event.target.value)}
                  placeholder="Front / question"
                  maxLength={4000}
                  aria-label="New card front"
                />
                <Input
                  value={newBack}
                  onChange={(event) => setNewBack(event.target.value)}
                  placeholder="Back / answer"
                  maxLength={8000}
                  aria-label="New card back"
                />
                <div className="flex gap-2">
                  <Input
                    value={newTags}
                    onChange={(event) => setNewTags(event.target.value)}
                    placeholder="Tags (optional)"
                    maxLength={400}
                    aria-label="New card tags"
                  />
                  <Button
                    onClick={() => void addCard()}
                    loading={addBusy}
                    disabled={!newFront.trim() || !newBack.trim()}
                    className="shrink-0"
                  >
                    Add
                  </Button>
                </div>
              </div>
              <p className="mt-2 text-[9px] leading-[14px] text-dim">
                Imported Anki cards can be edited above the list. Sharing is
                opt-in.
              </p>
            </section>
          ) : null}

          <section className="overflow-hidden rounded-[14px] border border-line bg-surface">
            <a
              href={`/api/flashcards/decks/${deck.id}/export.apkg`}
              className="flex items-center gap-2.5 px-4 py-3 transition hover:bg-elevated/50"
              data-tooltip="Export a text-first Anki package"
            >
              <Download className="size-4 shrink-0 text-muted" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold leading-4 text-ink">
                  Export Anki .apkg
                </span>
                <span className="block text-[9px] leading-3 text-dim">
                  Text-first, re-importable
                </span>
              </span>
              <ChevronRight className="size-3.5 shrink-0 text-dim" aria-hidden="true" />
            </a>
            <a
              href={`/api/flashcards/decks/${deck.id}/export.csv?include_drafts=true`}
              className="flex items-center gap-2.5 border-t border-line/60 px-4 py-3 transition hover:bg-elevated/50"
            >
              <Download className="size-4 shrink-0 text-muted" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold leading-4 text-ink">
                  Export CSV
                </span>
                <span className="block text-[9px] leading-3 text-dim">
                  Includes drafts &amp; tags
                </span>
              </span>
              <ChevronRight className="size-3.5 shrink-0 text-dim" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => void shareFile()}
              disabled={shareFileBusy}
              className="flex w-full items-center gap-2.5 border-t border-line/60 px-4 py-3 text-left transition hover:bg-elevated/50 disabled:opacity-50"
            >
              <Share2 className="size-4 shrink-0 text-muted" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold leading-4 text-ink">
                  Share .apkg file
                </span>
                <span className="block text-[9px] leading-3 text-dim">
                  {shareFileBusy ? "Preparing…" : "Send a portable deck file"}
                </span>
              </span>
              <ChevronRight className="size-3.5 shrink-0 text-dim" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => void removeDeck()}
              className="flex w-full items-center gap-2.5 border-t border-line/60 px-4 py-3 text-left transition hover:bg-danger/5"
            >
              <Trash2 className="size-4 shrink-0 text-danger" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold leading-4 text-danger">
                  Delete deck
                </span>
                <span className="block text-[9px] leading-3 text-dim">
                  Remove deck and all cards
                </span>
              </span>
            </button>
          </section>
        </aside>
      </div>

      <p className="text-[10px] leading-4 text-dim">
        Deck content is private unless shared. Review history stays with your
        account.
      </p>

      <Modal
        open={shareOpen}
        onClose={() => {
          if (!shareBusy && !chatBusy) setShareOpen(false);
        }}
        title="Share deck"
        subtitle="Only signed-in PESU Pulse students can open a shared link."
        icon={Share2}
        tone="sky"
        footer={
          <>
            <ModalButton
              variant="ghost"
              onClick={() => setShareOpen(false)}
              disabled={shareBusy || chatBusy}
            >
              Cancel
            </ModalButton>
            <ModalButton
              variant="primary"
              onClick={() => void saveShare()}
              loading={shareBusy}
              disabled={chatBusy}
            >
              <Check className="size-3.5" aria-hidden="true" /> Save sharing
            </ModalButton>
          </>
        }
      >
        <div className="flex flex-col gap-2.5">
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                [
                  "private",
                  "Private",
                  "Only you can see and study this deck.",
                ],
                [
                  "section",
                  "My section",
                  "Students in your division can import a copy.",
                ],
                [
                  "course",
                  "Whole course",
                  "All sections in your branch/program can import a copy.",
                ],
                [
                  "link",
                  "Anyone with link",
                  "Unlisted link for signed-in students. Not listed publicly.",
                ],
              ] as const
            ).map(([value, label, description]) => {
              const selected = shareScope === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setShareScope(value)}
                  className={cx(
                    "relative rounded-[10px] border px-3 py-2.5 text-left transition",
                    selected
                      ? "border-sky/45 bg-sky/[0.08]"
                      : "border-line bg-elevated/40 hover:border-line hover:bg-elevated",
                  )}
                >
                  <span className="flex items-center justify-between gap-1.5">
                    <span
                      className={cx(
                        "text-[12px] font-semibold leading-4",
                        selected ? "text-sky" : "text-ink",
                      )}
                    >
                      {label}
                    </span>
                    {selected ? (
                      <Check className="size-3.5 shrink-0 text-sky" aria-hidden="true" />
                    ) : null}
                  </span>
                  <span className="mt-1 block text-[10px] leading-[1.45] text-dim">
                    {description}
                  </span>
                </button>
              );
            })}
          </div>

          {shareScope === "link" ? (
            <div className="flex flex-col gap-1">
              <p className="text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim">
                Unlisted link
              </p>
              <div className="flex gap-2">
                <span className="relative block min-w-0 flex-1">
                  <Link2
                    className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-dim"
                    aria-hidden="true"
                  />
                  <input
                    readOnly
                    value={shareUrl}
                    placeholder="Save sharing to generate a link"
                    aria-label="Unlisted link"
                    className="h-[34px] w-full rounded-[8px] border border-line bg-elevated pl-8 pr-3 font-mono text-[11px] text-ink outline-none placeholder:font-sans placeholder:text-dim"
                  />
                </span>
                <button
                  type="button"
                  onClick={() => void copyShareUrl()}
                  disabled={!shareUrl}
                  className="inline-flex h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-[8px] border border-line bg-elevated px-2.5 text-[11px] font-semibold leading-4 text-ink transition hover:bg-hover disabled:opacity-50"
                >
                  <Copy className="size-3.5" aria-hidden="true" /> Copy
                </button>
              </div>
              <p className="text-[10px] leading-[1.45] text-dim">
                Anyone with this link can view the deck after signing in with
                an approved Pulse account.
              </p>
            </div>
          ) : null}

          {shareScope === "course" ? (
            <p className="rounded-[10px] border border-warning-border bg-warning-bg px-3 py-2.5 text-[10px] leading-[1.45] text-amber">
              Course sharing is for every division in your branch/program. Only
              share material you have permission to distribute.
            </p>
          ) : null}

          <div className="border-t border-line/70 pt-2.5">
            <p className="text-[12px] font-semibold leading-4 text-ink">
              Send in chat
            </p>
            <p className="mt-0.5 text-[10px] leading-[1.45] text-dim">
              Sends a private chat message with an unlisted link. Recipients
              must be signed in to view it.
            </p>
            {chatThreads.length ? (
              <div className="mt-2 flex items-center gap-2">
                <Select
                  ariaLabel="Chat conversation"
                  hideLabel
                  dense
                  value={chatThreadId}
                  onChange={(event) =>
                    setChatThreadId(Number(event.target.value))
                  }
                  sheetTitle="Chat conversation"
                  sheetSubtitle="Send the deck link in a private chat"
                  className="min-w-0 flex-1"
                >
                  {chatThreads.map((thread) => (
                    <option key={thread.id} value={thread.id}>
                      {thread.title}
                    </option>
                  ))}
                </Select>
                <button
                  type="button"
                  onClick={() => void sendShareToChat()}
                  disabled={!chatThreadId || chatBusy}
                  className="inline-flex h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-[8px] border border-line bg-elevated px-2.5 text-[11px] font-semibold leading-4 text-ink transition hover:bg-hover disabled:opacity-50"
                >
                  {chatBusy ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="size-3.5" aria-hidden="true" />
                  )}
                  Send link
                </button>
              </div>
            ) : (
              <p className="mt-1.5 text-[10px] leading-[14px] text-dim">
                No available conversations yet. Open Chat first, then try again.
              </p>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}

// Anki's learning queue: a card answered Again/Hard/Good stays in the
// intraday queue and returns when its learning step is due. Due learning
// cards are served before the remaining new/review queue.
type LearningEntry = {
  card: Flashcard;
  dueAt: number;
  allowAhead?: boolean;
};

const LEARN_AHEAD_MS = 20 * 60 * 1000;

function takeNextCard(
  main: Flashcard[],
  learning: LearningEntry[],
  now: number,
): { card: Flashcard; main: Flashcard[]; learning: LearningEntry[] } | null {
  const mainQueue = [...main];
  const learningQueue = [...learning];
  const dueIndex = learningQueue.findIndex((entry) => entry.dueAt <= now);
  if (dueIndex >= 0) {
    const [entry] = learningQueue.splice(dueIndex, 1);
    return { card: entry.card, main: mainQueue, learning: learningQueue };
  }
  if (mainQueue.length > 0) {
    const [card, ...rest] = mainQueue;
    return { card, main: rest, learning: learningQueue };
  }
  const aheadIndex = learningQueue.findIndex(
    (entry) => entry.allowAhead && entry.dueAt <= now + LEARN_AHEAD_MS,
  );
  if (aheadIndex >= 0) {
    const [entry] = learningQueue.splice(aheadIndex, 1);
    return { card: entry.card, main: mainQueue, learning: learningQueue };
  }
  return null;
}

function cardSourceHref(card: Flashcard | null): string | null {
  const source = card?.source_material;
  if (!source?.doc_id || !source.page) return null;
  const title = source.title || "Course file";
  const file = new URLSearchParams();
  file.set("source", source.source);
  file.set("title", title);
  if (source.subject_id) file.set("subject_id", String(source.subject_id));
  if (source.subject_code) file.set("subject_code", source.subject_code);
  if (source.subject_title) file.set("subject_title", source.subject_title);
  if (source.coursecontent_id) {
    file.set("coursecontent_id", String(source.coursecontent_id));
  }
  if (source.class_no) file.set("class_no", source.class_no);
  if (source.kind) file.set("kind", source.kind);
  const params = new URLSearchParams({
    href: `/api/materials/file/${encodeURIComponent(source.doc_id)}?${file.toString()}`,
    title,
    page: String(source.page),
  });
  return `/materials/view?${params.toString()}`;
}

export function ReviewPage() {
  const { deckId } = useParams();
  const [searchParams] = useSearchParams();
  const { limit, hard, cardId } = parseReviewLaunch(searchParams);
  const toast = useToast();
  const [mainQueue, setMainQueue] = useState<Flashcard[]>([]);
  const [learningQueue, setLearningQueue] = useState<LearningEntry[]>([]);
  const [current, setCurrent] = useState<Flashcard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reviewed, setReviewed] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const query = new URLSearchParams({
          limit: String(limit),
          // Hard-card and single-card nudge sessions stay focused on the
          // chosen cards instead of mixing in unrelated learning cards.
          include_ahead: hard || cardId ? "0" : "1",
        });
        if (deckId) query.set("deck_id", deckId);
        if (hard) query.set("hard", "1");
        if (cardId) query.set("card_id", String(cardId));
        const result = await api.get<{
          cards: Flashcard[];
          learning?: { card: Flashcard; due_at: string | null }[];
        }>(`/flashcards/due?${query.toString()}`);
        if (cancelled) return;
        const [first, ...rest] = result.cards;
        const ahead: LearningEntry[] = [];
        for (const item of result.learning ?? []) {
          const parsed = item.due_at ? Date.parse(item.due_at) : Number.NaN;
          if (!Number.isFinite(parsed)) continue;
          ahead.push({ card: item.card, dueAt: parsed, allowAhead: true });
        }
        ahead.sort((a, b) => a.dueAt - b.dueAt);
        if (first) {
          setMainQueue(rest);
          setLearningQueue(ahead);
          setCurrent(first);
        } else if (ahead.length > 0) {
          const [next, ...remaining] = ahead;
          setMainQueue([]);
          setLearningQueue(remaining);
          setCurrent(next.card);
        } else {
          setMainQueue([]);
          setLearningQueue([]);
          setCurrent(null);
        }
        setRevealed(false);
        setReviewed(0);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Could not load due cards.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [deckId, limit, hard, cardId]);

  async function rate(rating: FlashcardRating) {
    if (!current || busy) return;
    setBusy(true);
    try {
      const client_id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const result = await api.post<{
        card: Flashcard;
        next: { due_at: string | null; interval_days: number };
      }>(`/flashcards/cards/${current.id}/review`, {
        rating,
        client_id,
      });
      const parsedDue = result.next?.due_at
        ? Date.parse(result.next.due_at)
        : Number.NaN;
      const dueAt = Number.isFinite(parsedDue)
        ? parsedDue
        : Date.now() + 60_000;
      let nextLearning = learningQueue.filter(
        (entry) => entry.card.id !== current.id,
      );
      if ((result.next?.interval_days ?? 0) < 1) {
        nextLearning = [
          ...nextLearning,
          { card: result.card, dueAt, allowAhead: false },
        ].sort((a, b) => a.dueAt - b.dueAt);
      }
      const picked = takeNextCard(mainQueue, nextLearning, Date.now());
      if (picked) {
        setMainQueue(picked.main);
        setLearningQueue(picked.learning);
        setCurrent(picked.card);
      } else {
        setMainQueue(mainQueue);
        setLearningQueue(nextLearning);
        setCurrent(null);
      }
      setReviewed((value) => value + 1);
      setRevealed(false);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not save review.", "error");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (current || learningQueue.length === 0) return;
    const timer = window.setInterval(() => {
      const picked = takeNextCard([], learningQueue, Date.now());
      if (!picked) return;
      setLearningQueue(picked.learning);
      setCurrent(picked.card);
      setRevealed(false);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [current, learningQueue]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!current) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.isContentEditable ||
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT"
      ) {
        return;
      }
      if (event.key === " " || event.key === "Enter") {
        if (!revealed) {
          event.preventDefault();
          setRevealed(true);
        }
        return;
      }
      if (!revealed) return;
      const map: Record<string, FlashcardRating> = {
        "1": "again",
        "2": "hard",
        "3": "good",
        "4": "easy",
      };
      if (map[event.key]) {
        event.preventDefault();
        void rate(map[event.key]);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, revealed, busy]);

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (error) {
    return (
      <Card className="p-6">
        <ErrorState
          title="Could not start review"
          body={error}
          onRetry={() => window.location.reload()}
        />
      </Card>
    );
  }

  const sourceHref = cardSourceHref(current);

  if (!current) {
    const nextLearning = learningQueue[0];
    if (nextLearning) {
      return (
        <div className="space-y-5">
          <Link
            to={deckId ? `/study/${deckId}` : "/study"}
            className="inline-flex items-center gap-1 text-xs text-dim transition hover:text-ink"
          >
            <ArrowLeft className="size-3.5" /> Back
          </Link>
          <Card className="p-8 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-amber/10 text-amber">
              <Clock3 className="size-6" />
            </div>
            <h2 className="mt-3 text-lg font-semibold text-ink">
              Waiting for the next learning card
            </h2>
            <p className="mt-1 text-sm text-muted">
              It is scheduled for{" "}
              {new Date(nextLearning.dueAt).toLocaleTimeString([], {
                hour: "numeric",
                minute: "2-digit",
              })}
              . This page resumes automatically.
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  const next = learningQueue[0];
                  if (!next) return;
                  setLearningQueue(learningQueue.slice(1));
                  setCurrent(next.card);
                  setRevealed(false);
                }}
              >
                Study ahead
              </Button>
              <Link to="/study">
                <Button variant="ghost">All decks</Button>
              </Link>
            </div>
          </Card>
        </div>
      );
    }
    return (
      <div className="space-y-5">
        <Link
          to={deckId ? `/study/${deckId}` : "/study"}
          className="inline-flex items-center gap-1 text-xs text-dim transition hover:text-ink"
        >
          <ArrowLeft className="size-3.5" /> Back
        </Link>
        <Card className="p-8 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-lime/10 text-lime">
            <Check className="size-6" />
          </div>
          <h2 className="mt-3 text-lg font-semibold text-ink">
            {reviewed > 0 ? "Session complete" : "Nothing due right now"}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {reviewed > 0
              ? `You reviewed ${reviewed} card${reviewed === 1 ? "" : "s"}.`
              : "New cards and reviews will appear here when they are due."}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Link to="/study">
              <Button variant="secondary">All decks</Button>
            </Link>
            {deckId ? (
              <Link to={`/study/${deckId}`}>
                <Button variant="ghost">Open deck</Button>
              </Link>
            ) : null}
          </div>
        </Card>
      </div>
    );
  }

  const remaining = mainQueue.length + learningQueue.length;
  const total = reviewed + 1 + remaining;
  const progressValue = total > 0 ? (reviewed / total) * 100 : 0;
  const deckTitle = current.deck_title || "Flashcard review";

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Flashcard review</h1>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            to={deckId ? `/study/${deckId}` : "/study"}
            className="inline-flex items-center gap-1 text-[11px] leading-4 text-dim transition hover:text-ink"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" /> Exit review
          </Link>
          <h1 className="mt-1.5 truncate text-[24px] font-semibold leading-8 tracking-[-0.01em] text-ink sm:text-[30px] sm:leading-9">
            {deckTitle}
          </h1>
        </div>
        <div className="flex items-center gap-2 pt-5 text-[10px] leading-[14px]">
          <span className="rounded-full bg-lime/10 px-2 py-0.5 font-medium text-lime">
            {reviewed} reviewed
          </span>
          <span className="rounded-full bg-elevated px-2 py-0.5 font-medium text-muted">
            {remaining} left
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <ProgressBar
          value={Math.min(100, Math.max(2, progressValue))}
          color="var(--color-lime)"
          label="Review progress"
          className="h-1.5 flex-1"
        />
        <span className="shrink-0 font-mono text-[10px] leading-4 text-dim">
          {reviewed + 1} / {total}
        </span>
      </div>

      <p aria-live="polite" role="status" className="sr-only">
        Card {reviewed + 1}; {remaining} remaining.{" "}
        {revealed
          ? "Answer revealed. Press 1 to 4 to rate."
          : "Press Space or Enter to reveal the answer."}
      </p>

      <div className="mx-auto w-full max-w-[760px] space-y-4">
        <section className="rounded-[14px] border border-line bg-surface px-4 py-4 sm:px-6 sm:py-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="text-[10px] font-semibold leading-[14px] text-muted">
                Card {reviewed + 1}
              </span>
              {current.tags
                ? current.tags
                    .split(" ")
                    .filter(Boolean)
                    .slice(0, 3)
                    .map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-line px-1.5 py-0.5 font-mono text-[9px] leading-3 text-dim"
                      >
                        {tag}
                      </span>
                    ))
                : null}
              {current.status === "suspended" ? (
                <span className="rounded-full bg-amber/10 px-2 py-0.5 text-[9px] font-medium leading-3 text-amber">
                  Suspended
                </span>
              ) : null}
            </div>
            {sourceHref && current.source_material ? (
              <a
                href={sourceHref}
                target="_blank"
                rel="noopener noreferrer"
                data-tooltip={`Open ${current.source_material.title || "source"} at page ${current.source_material.page}`}
                className="inline-flex items-center gap-1 rounded-full border border-sky/30 bg-sky/10 px-2.5 py-1 text-[10px] font-medium leading-[14px] text-sky transition hover:bg-sky/15"
              >
                <ExternalLink className="size-3" aria-hidden="true" />
                Open source · p.{current.source_material.page}
              </a>
            ) : (
              <span className="text-[9px] leading-3 text-dim">
                {current.source_ref || "Flashcard"}
              </span>
            )}
          </div>

          <CardFace
            html={current.front_html}
            text={current.front}
            className="mt-4 text-[19px] font-semibold leading-7 tracking-[-0.01em] text-ink sm:text-[23px] sm:leading-8"
          />

          <div className="mt-4 border-t border-line/70 pt-4">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase leading-[14px] tracking-[0.08em] text-lime">
              <Check className="size-3.5" aria-hidden="true" /> Answer
            </p>
            {revealed ? (
              <CardFace
                html={current.back_html}
                text={current.back}
                className="mt-2 text-[13px] leading-6 text-muted sm:text-[14px]"
              />
            ) : (
              <p className="mt-2 text-[11px] leading-4 text-dim">
                Press Space or Enter to reveal the answer.
              </p>
            )}
          </div>
        </section>

        {!revealed ? (
          <Button
            className="w-full"
            aria-keyshortcuts="Space Enter"
            onClick={() => setRevealed(true)}
          >
            Show answer
          </Button>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <RatingButton
              label="Again"
              hint="Reset · sooner"
              tone="danger"
              disabled={busy}
              shortcut="1"
              onClick={() => void rate("again")}
            />
            <RatingButton
              label="Hard"
              hint="Shorter · 2d"
              tone="amber"
              disabled={busy}
              shortcut="2"
              onClick={() => void rate("hard")}
            />
            <RatingButton
              label="Good"
              hint="On track · 6d"
              tone="lime"
              disabled={busy}
              shortcut="3"
              onClick={() => void rate("good")}
            />
            <RatingButton
              label="Easy"
              hint="Longer · 12d"
              tone="sky"
              disabled={busy}
              shortcut="4"
              onClick={() => void rate("easy")}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <a
            href={`/ai-tutor?deck_id=${current.deck_id}&card_id=${current.id}&title=${encodeURIComponent(current.deck_title || "Deck")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1 rounded-[10px] border border-line bg-elevated px-2.5 text-[11px] font-medium leading-4 text-sky transition hover:border-sky/40"
          >
            <Sparkles className="size-3" aria-hidden="true" /> Ask AI about this
            card
          </a>
          <span className="text-[10px] leading-[14px] text-dim">
            1 Again · 2 Hard · 3 Good · 4 Easy · FSRS scheduling
          </span>
        </div>

        <p className="text-center text-[10px] leading-[14px] text-dim">
          {revealed
            ? "Answer revealed. Rate honestly — intervals adjust to your recall."
            : "Space reveals answer · 1–4 to rate · FSRS scheduling"}
        </p>
      </div>
    </div>
  );
}

function RatingButton({
  label,
  hint,
  tone,
  disabled,
  shortcut,
  onClick,
}: {
  label: string;
  hint: string;
  tone: "danger" | "amber" | "lime" | "sky";
  disabled: boolean;
  shortcut: string;
  onClick: () => void;
}) {
  const styles = {
    danger: "border-danger/30 bg-danger/10 text-danger",
    amber: "border-amber/30 bg-amber/10 text-amber",
    lime: "border-lime/30 bg-lime/10 text-lime",
    sky: "border-sky/30 bg-sky/10 text-sky",
  }[tone];
  return (
    <button
      type="button"
      disabled={disabled}
      aria-keyshortcuts={shortcut}
      onClick={onClick}
      className={`relative flex min-h-[64px] flex-col justify-center rounded-[10px] border px-3 py-2.5 text-left transition hover:opacity-90 disabled:opacity-50 ${styles}`}
    >
      <span className="block text-[12px] font-semibold leading-4">{label}</span>
      <span className="mt-0.5 block text-[9px] leading-3 opacity-80">
        {hint}
      </span>
      <kbd className="absolute right-2.5 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded-md border border-current/20 bg-canvas/30 font-mono text-[9px] font-medium">
        {shortcut}
      </kbd>
    </button>
  );
}
