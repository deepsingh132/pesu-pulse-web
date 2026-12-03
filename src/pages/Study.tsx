import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BarChart3,
  CalendarClock,
  Check,
  Clock3,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  Gift,
  GraduationCap,
  Highlighter,
  Layers,
  Medal,
  Sparkles,
  Pencil,
  Plus,
  Share2,
  Swords,
  Trash2,
  Trophy,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  Skeleton,
  cx,
} from "../components/ui";
import {
  annotationKindLabel,
  annotationViewerHref,
} from "../components/PdfAnnotations";
import { JagoCoach } from "../components/JagoCoach";
import { PortalAvailabilityNote } from "../components/PortalAvailabilityNote";
import { SyllabusCard } from "../components/SyllabusCard";
import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { pct } from "../lib/format";
import type {
  ChatThread,
  DeckInspection,
  Flashcard,
  FlashcardDeck,
  FlashcardImportResult,
  FlashcardRating,
  FlashcardSummary,
  MaterialSubject,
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
  if (html) {
    return (
      <div
        className={`card-html ${className ?? ""}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }
  return (
    <p className={`whitespace-pre-wrap break-words ${className ?? ""}`}>
      {text}
    </p>
  );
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
    <Card id="downloads">
      <CardHeader
        title="Download resources"
        subtitle="Every slide, note, QB, Q&A and MCQ set for a subject, zipped by ISA and unit, with the unit-wise syllabus."
        icon={<Download className="size-4" />}
        action={<Badge tone="lime">Includes SYLLABUS.md</Badge>}
      />
      <div className="px-5 pt-4">
        <PortalAvailabilityNote />
      </div>
      {loading && !data ? (
        <div className="space-y-2 p-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : subjects.length === 0 ? (
        <EmptyState
          title="No subjects yet"
          body={data?.reason ?? "Pick your semester in Settings to load course materials."}
          action={
            <Link to="/settings">
              <Button variant="secondary">Open settings</Button>
            </Link>
          }
        />
      ) : (
        <div className="divide-y divide-line/60">
          {subjects.map((subject) => {
            const subjectUnits = units[subject.subject_id] ?? [];
            const isOpen = openSubject === subject.subject_id;
            const ready = Boolean(units[subject.subject_id]);
            const busyUnits = unitsBusy === subject.subject_id;
            return (
              <div key={subject.subject_id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => void toggleSubject(subject)}
                  className="flex w-full items-center gap-3 px-5 py-3 text-left transition hover:bg-elevated/60"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                      <span className="truncate">{subject.title || subject.code}</span>
                      {subject.code ? <Badge tone="muted">{subject.code}</Badge> : null}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-dim">
                      {ready
                        ? `${subjectUnits.length} unit${subjectUnits.length === 1 ? "" : "s"} · ISA 1, ISA 2 and ESA bundles`
                        : "Choose ISA 1, ISA 2 or ESA for the full subject"}
                    </span>
                  </span>
                  {busyUnits ? (
                    <span className="text-[10px] text-dim">Loading…</span>
                  ) : isOpen ? (
                    <ChevronDown className="size-4 shrink-0 text-dim" aria-hidden />
                  ) : (
                    <ChevronRight className="size-4 shrink-0 text-dim" aria-hidden />
                  )}
                </button>
                {isOpen ? (
                  <div className="space-y-2 px-4 pb-4 sm:px-5">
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
                                <span className="font-normal text-dim">· {scope.range}</span>
                              </p>
                              <p
                                className="mt-0.5 truncate text-[10px] text-dim"
                                title={included.map((unit) => unit.title).join(" · ")}
                              >
                                {included.length > 0
                                  ? included
                                      .map(
                                        (unit, index) =>
                                          `Unit ${scope.start + index + 1}: ${unit.title}`,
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
                              <Download className="size-3.5" />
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
                            {subjectUnits.map((unit, index) => {
                              const key = `${subject.subject_id}:unit:${unit.coursecontent_id}`;
                              const isDownloading = downloading === key;
                              return (
                                <div
                                  key={unit.coursecontent_id}
                                  className="flex items-center justify-between gap-3"
                                >
                                  <p
                                    className="min-w-0 truncate text-[11px] text-muted"
                                    title={unit.title}
                                  >
                                    <span className="font-semibold text-ink">
                                      Unit {index + 1}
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
                                        index + 1,
                                      )
                                    }
                                  >
                                    <Download className="size-3.5" />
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
                      Zipped on demand from PESU Academy, so a large subject can take up
                      to a minute to start. Folders follow Subject → Scope → Unit →
                      Class, and SYLLABUS.md at the subject root lists the unit-wise
                      topics for the deck prompt.
                    </p>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

const STUDY_CARD_TONES = {
  lime: {
    card: "border-lime/25 bg-lime/[0.04]",
    icon: "border-lime/30 bg-lime/10 text-lime",
  },
  sky: {
    card: "border-sky/25 bg-sky/[0.04]",
    icon: "border-sky/30 bg-sky/10 text-sky",
  },
  amber: {
    card: "border-amber/25 bg-amber/[0.04]",
    icon: "border-amber/30 bg-amber/10 text-amber",
  },
} as const;

function StudyFeatureCard({
  to,
  title,
  badge,
  description,
  cta,
  icon,
  tone,
  variant = "secondary",
}: {
  to: string;
  title: string;
  badge?: string;
  description: string;
  cta: string;
  icon: ReactNode;
  tone: keyof typeof STUDY_CARD_TONES;
  variant?: "primary" | "secondary";
}) {
  const styles = STUDY_CARD_TONES[tone];
  return (
    <Card
      className={cx(
        "flex h-full flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5",
        styles.card,
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span
          className={cx(
            "flex size-10 shrink-0 items-center justify-center rounded-xl border",
            styles.icon,
          )}
        >
          {icon}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="text-sm font-semibold leading-tight text-ink">{title}</p>
            {badge ? (
              <span className="rounded-full border border-line bg-elevated/70 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">
                {badge}
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">{description}</p>
        </div>
      </div>
      <Link to={to} className="block shrink-0 sm:self-center">
        <Button size="sm" variant={variant} className="w-full sm:w-auto">
          {cta} <ArrowRight className="size-3.5" />
        </Button>
      </Link>
    </Card>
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
  const sharedDeckCount = decks.filter((deck) => deck.is_shared).length;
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
  const importInput = useRef<HTMLInputElement | null>(null);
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

  async function prefillFromDeck() {
    if (!importFile) return;
    setInspectBusy(true);
    try {
      const form = new FormData();
      form.append("file", importFile);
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
      toast.push(
        err instanceof ApiError
          ? err.message
          : "Could not read this deck file.",
        "error",
      );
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
    if (!window.confirm(`Delete “${deck.title}” and all its cards?`)) return;
    try {
      await api.del(`/flashcards/decks/${deck.id}`);
      toast.push("Deck deleted.", "success");
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not delete deck.", "error");
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Study</h1>
          <p className="mt-1 text-sm text-muted">
            Import Anki decks or create a manual deck. Review with Again, Hard,
            Good and Easy — private by default.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => setImportOpen(true)}>
            <Upload className="size-3.5" /> Import deck
          </Button>
          <Link to="/study/anki-prompt">
            <Button size="sm" variant="secondary">
              <Sparkles className="size-3.5" /> Create with AI
            </Button>
          </Link>
          <Link to="/study/analytics">
            <Button size="sm" variant="ghost">
              <BarChart3 className="size-3.5" /> Analytics
            </Button>
          </Link>
          {showAchievements ? (
            <Link to="/achievements">
              <Button size="sm" variant="ghost">
                <Trophy className="size-3.5" /> Achievements
              </Button>
            </Link>
          ) : null}
          {showRewards ? (
            <Link to="/rewards">
              <Button size="sm" variant="ghost">
                <Gift className="size-3.5" /> Rewards
              </Button>
            </Link>
          ) : null}
          {showLeaderboards ? (
            <Link to="/leaderboards">
              <Button size="sm" variant="ghost">
                <Medal className="size-3.5" /> Leaderboards
              </Button>
            </Link>
          ) : null}
          {showDuels ? (
            <Link to="/duels">
              <Button size="sm" variant="ghost">
                <Swords className="size-3.5" /> Duels
              </Button>
            </Link>
          ) : null}
          <button
            type="button"
            onClick={() => setNewDeckOpen(true)}
            className="inline-flex items-center gap-1 text-xs text-sky hover:underline"
          >
            <Plus className="size-3.5" /> New manual deck
          </button>
        </div>
      </header>

      <SyllabusCard />

      <div className="grid gap-3 sm:grid-cols-2">
        <StudyFeatureCard
          to="/study-buddy"
          title="Study Buddy"
          badge="ISA simulator"
          description="40-mark ISA with 24 MCQ marks and 16 long-answer marks — take it as a timed mock or practice mode."
          cta="Start an ISA"
          icon={<GraduationCap className="size-5" aria-hidden="true" />}
          tone="lime"
          variant="primary"
        />
        <StudyFeatureCard
          to="/study/esa-papers"
          title="ESA Paper Vault"
          description="Previous end-semester papers by subject and year, from PES-ESA."
          cta="Browse papers"
          icon={<FileText className="size-5" aria-hidden="true" />}
          tone="amber"
        />
        <StudyFeatureCard
          to="/duels"
          title="Pulse Duel"
          description="Invite a classmate to 10 quick MCQs. No ranks, no scheduling impact."
          cta="Challenge"
          icon={<Swords className="size-5" aria-hidden="true" />}
          tone="lime"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Due now" value={stats.due} tone="lime" icon={<CalendarClock className="size-4" />} />
        <Stat
          label="Reviewed today"
          value={stats.reviewed_today}
          tone="amber"
          icon={<Check className="size-4" />}
        />
        <Stat label="Decks" value={stats.decks} tone="sky" icon={<Layers className="size-4" />} />
      </div>

      <Card>
        <CardHeader
          title="PDF annotations"
          subtitle="Highlights and notes from your course files"
          icon={<Highlighter className="size-4" />}
          action={
            <Link
              to="/study/annotations"
              className="inline-flex items-center gap-1 text-[11px] text-lime hover:underline"
            >
              Review all <ArrowRight className="size-3.5" />
            </Link>
          }
        />
        {annotationsLoading && !annotationsData ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : (annotationsData?.annotations.length ?? 0) === 0 ? (
          <div className="p-4">
            <EmptyState
              title="No annotations yet"
              body="Open a PDF in Course materials and use Highlight, Note or Draw. Your marks appear here for quick revision."
              action={
                <Link to="/materials">
                  <Button size="sm" variant="secondary">
                    Open materials
                  </Button>
                </Link>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-line/60">
            {annotationsData?.annotations.slice(0, 5).map((annotation) => (
              <Link
                key={annotation.id}
                to={annotationViewerHref(annotation)}
                className="flex items-start gap-3 px-5 py-2.5 transition hover:bg-elevated/50"
              >
                <span
                  aria-hidden="true"
                  className="mt-1 size-2.5 shrink-0 rounded-full border border-black/10"
                  style={{ backgroundColor: annotation.color }}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-ink">
                    {annotation.title || "Course file"}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-dim">
                    Page {annotation.page} · {annotationKindLabel(annotation.kind)}
                    {annotation.body ? ` · ${annotation.body}` : ""}
                  </span>
                </span>
                <span className="shrink-0 text-[9px] text-dim">
                  {annotation.updated_at
                    ? new Date(annotation.updated_at).toLocaleDateString()
                    : ""}
                </span>
              </Link>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-ink">Today’s loop</p>
            <p className="text-[11px] text-dim">
              {stats.reviewed_today} of {goal} cards reviewed ·{" "}
              {stats.active_days} active day{stats.active_days === 1 ? "" : "s"} this
              week
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[10px] text-dim" htmlFor="card-goal">
              Daily goal
            </label>
            <input
              id="card-goal"
              type="number"
              min={1}
              max={200}
              value={goal}
              onChange={(event) => updateGoal(Number(event.target.value))}
              className="w-16 rounded-lg border border-line bg-elevated px-2 py-1 text-xs text-ink outline-none focus:border-lime/60"
            />
          </div>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-elevated">
          <div
            className="h-full rounded-full bg-lime transition-[width]"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] text-dim">
          <span className="rounded-full border border-line px-2 py-0.5">
            {stats.reviewed_week} reviewed this week
          </span>
          {progress >= 1 ? (
            <Badge tone="lime">Daily goal complete</Badge>
          ) : (
            <span className="text-muted">
              {Math.max(0, goal - stats.reviewed_today)} cards to hit today’s goal
            </span>
          )}
        </div>
      </Card>

      {(weakSubjects.length > 0 || weakIsa.size > 0 || focusDecks.length > 0) ? (
        <Card>
          <CardHeader
            title="Focus next"
            subtitle="Weak spots from attendance, ISA marks and review lapses"
            icon={<BookOpen className="size-4" />}
          />
          <div className="grid gap-2 p-4 sm:grid-cols-2">
            {weakSubjects.map((subject) => (
              <Link
                key={`attendance-${subject.subject_code}`}
                to={`/attendance?subject=${subject.subject_code}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-line/60 px-3 py-2 text-xs transition hover:bg-elevated"
              >
                <span className="min-w-0 truncate text-ink">
                  {subject.subject_name}
                </span>
                <span className="shrink-0 text-danger">
                  attendance {pct(subject.percentage)}
                </span>
              </Link>
            ))}
            {[...weakIsa].slice(0, 3).map((code) => (
              <Link
                key={`isa-${code}`}
                to="/results"
                className="flex items-center justify-between gap-2 rounded-lg border border-line/60 px-3 py-2 text-xs transition hover:bg-elevated"
              >
                <span className="min-w-0 truncate text-ink">{code}</span>
                <span className="shrink-0 text-amber">ISA below 40%</span>
              </Link>
            ))}
            {focusDecks.map((deck) => (
              <Link
                key={`deck-${deck.id}`}
                to={`/study/${deck.id}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-line/60 px-3 py-2 text-xs transition hover:bg-elevated"
              >
                <span className="min-w-0 truncate text-ink">{deck.title}</span>
                <span className="shrink-0 text-dim">
                  {deck.due} due · ease {deck.ease}
                </span>
              </Link>
            ))}
          </div>
        </Card>
      ) : null}

      {stats.due > 0 ? (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="text-sm font-medium text-ink">
              {stats.due} card{stats.due === 1 ? "" : "s"} ready for review
            </p>
            <p className="text-xs text-muted">
              A short session now keeps the deck warm for the week.
            </p>
          </div>
          <Link to="/study/review">
            <Button size="sm">
              Study due <ArrowRight className="size-3.5" />
            </Button>
          </Link>
        </Card>
      ) : null}

      <Card>
        <CardHeader
          title="Your decks"
          subtitle={
            decks.length === 0
              ? "Import a deck or mock ISA papers, or create a manual deck"
              : `${decks.length} deck${decks.length === 1 ? "" : "s"}${
                  sharedDeckCount
                    ? ` · ${sharedDeckCount} shared`
                    : " · private to you"
                }`
          }
          icon={<BookOpen className="size-4" />}
        />
        {loading && !data ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : error ? (
          <ErrorState
            title="Could not load your decks"
            body={error}
            onRetry={() => void refetch()}
          />
        ) : decks.length === 0 ? (
          <div className="space-y-3 p-4">
            <EmptyState
              title="No decks yet"
              body="Import an Anki .apkg, a CSV/TSV deck, a combined AI bundle ZIP, or a standalone isa_papers.json with mock ISA papers."
              action={
                <Button onClick={() => setImportOpen(true)}>
                  <Upload className="size-3.5" /> Import a deck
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
              Generate cards with your favourite AI or make them in Anki, then
              import the file here. Pulse keeps the schedule, tags and review
              history for the cards you study.
            </JagoCoach>
          </div>
        ) : (
          <div className="divide-y divide-line/60">
            {decks.map((deck) => (
              <div key={deck.id} className="flex flex-wrap items-start gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                    <span className="truncate">{deck.title}</span>
                    <Badge tone="muted">{KIND_LABEL[deck.kind] ?? deck.kind}</Badge>
                    {deck.is_shared ? (
                      <Badge tone="sky">
                        {SHARE_LABEL[deck.share_scope || "section"] ||
                          "Shared"}
                      </Badge>
                    ) : null}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-dim">
                    <span>{deck.card_count} cards</span>
                    {deck.due_count ? (
                      <span className="text-lime">{deck.due_count} due</span>
                    ) : null}
                    {deck.draft_count ? (
                      <span className="text-amber">{deck.draft_count} drafts</span>
                    ) : null}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {deck.due_count > 0 ? (
                    <Link to={`/study/${deck.id}/review`}>
                      <Button size="sm">
                        {deck.kind === "mcqs" ? "Quiz" : "Study"}
                      </Button>
                    </Link>
                  ) : (
                    <Link to={`/study/${deck.id}`}>
                      <Button size="sm" variant="secondary">
                        Open
                      </Button>
                    </Link>
                  )}
                  <a
                    href={`/api/flashcards/decks/${deck.id}/export.apkg`}
                    className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-[11px] text-sky transition hover:bg-elevated"
                    title="Export a text-first Anki package"
                  >
                    <Download className="size-3" /> Anki
                  </a>
                  <a
                    href={`/api/flashcards/decks/${deck.id}/export.csv?include_drafts=true`}
                    className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-[11px] text-dim transition hover:bg-elevated"
                    title="Export CSV"
                  >
                    CSV
                  </a>
                  <button
                    type="button"
                    aria-label={`Delete ${deck.title}`}
                    onClick={() => void removeDeck(deck)}
                    className="rounded-md p-1.5 text-dim transition hover:bg-surface hover:text-danger"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <ResourceDownloads />

      <p className="text-[11px] leading-relaxed text-dim">
        Decks stay private in your account. Imported Anki text, tags, review
        history and referenced images/audio are stored privately. Export any
        deck back to AnkiDroid as an .apkg or CSV.
      </p>

      <Modal
        open={importOpen}
        onClose={() => {
          if (!importBusy) setImportOpen(false);
        }}
        title="Import a deck or mock ISA papers"
        subtitle="Anki .apkg, CSV/TSV, combined AI bundle ZIP (cards + isa_papers.json), standalone isa_papers.json, or a shared deck."
      >
        <div className="space-y-3">
          {sharedImportLoading || sharedDecks.length ? (
            <>
              <div className="space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-ink">
                      From your section or course
                    </p>
                    <p className="text-[10px] leading-relaxed text-dim">
                      Import a private copy of a deck shared by your classmates.
                    </p>
                  </div>
                  <Link
                    to="/section"
                    onClick={() => setImportOpen(false)}
                    className="text-[10px] text-sky hover:underline"
                  >
                    View all
                  </Link>
                </div>
                {sharedImportLoading ? (
                  <Skeleton className="h-16 w-full" />
                ) : (
                  <div className="max-h-56 divide-y divide-line/60 overflow-y-auto rounded-xl border border-line bg-elevated/30">
                    {sharedDecks.map((deck) => (
                      <div
                        key={deck.id}
                        className="flex flex-wrap items-center gap-2.5 px-3 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-ink">
                            <span className="min-w-0 truncate">{deck.title}</span>
                            <Badge
                              tone={deck.share_scope === "course" ? "sky" : "muted"}
                            >
                              {deck.share_scope === "course" ? "Course" : "Section"}
                            </Badge>
                            {deck.is_mine ? <Badge tone="lime">Yours</Badge> : null}
                          </p>
                          <p className="mt-0.5 truncate text-[10px] text-dim">
                            {deck.author_name} · {deck.card_count} cards
                            {deck.subject_title ? ` · ${deck.subject_title}` : ""}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={sharedImportBusy === deck.id}
                          disabled={sharedImportBusy !== null}
                          onClick={() => void importSharedDeck(deck)}
                        >
                          {deck.is_mine ? "Copy" : "Import"}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="border-t border-line/70 pt-3">
                <p className="text-[10px] uppercase tracking-[0.16em] text-dim">
                  Or import a file
                </p>
              </div>
            </>
          ) : null}
          <Field label="Deck file">
            <input
              ref={importInput}
              type="file"
              accept=".apkg,.zip,.csv,.tsv,.txt,.json,application/zip,application/json,text/csv,text/tab-separated-values"
              onChange={(event) => {
                setImportFile(event.target.files?.[0] ?? null);
                setInspection(null);
              }}
              className="block w-full cursor-pointer rounded-lg border border-line bg-elevated px-3 py-2 text-xs text-muted file:mr-3 file:rounded-md file:border-0 file:bg-sky/15 file:px-2.5 file:py-1.5 file:text-[11px] file:font-medium file:text-sky"
            />
          </Field>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              loading={inspectBusy}
              disabled={!importFile || importBusy}
              onClick={() => void prefillFromDeck()}
            >
              <Wand2 className="size-3.5" /> Prefill from deck
            </Button>
            <span className="text-[10px] leading-relaxed text-dim">
              Reads the filename, package title and tags. Nothing is saved
              until you press Import.
            </span>
          </div>
          {inspection ? (
            <div
              role="status"
              className="rounded-xl border border-sky/25 bg-sky/[0.04] p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="sky">{DECK_FORMAT_LABEL[inspection.format]}</Badge>
                {inspection.card_count ? (
                  <span className="text-[11px] font-medium text-ink">
                    {inspection.card_count} card
                    {inspection.card_count === 1 ? "" : "s"}
                  </span>
                ) : null}
                {inspection.paper_count ? (
                  <span className="text-[11px] font-medium text-lime">
                    {inspection.paper_count} mock ISA paper
                    {inspection.paper_count === 1 ? "" : "s"}
                  </span>
                ) : null}
                {inspection.media_count ? (
                  <span className="text-[10px] text-dim">
                    {inspection.media_count} media file
                    {inspection.media_count === 1 ? "" : "s"}
                  </span>
                ) : inspection.card_count ? (
                  <span className="text-[10px] text-dim">Text only</span>
                ) : null}
                {inspection.subject_code ? (
                  <Badge tone="muted">
                    {inspection.subject_code}
                    {inspection.isa ? ` · ISA ${inspection.isa}` : ""}
                  </Badge>
                ) : null}
              </div>
              {inspection.decks.length ? (
                <p className="mt-2 text-[10px] leading-relaxed text-dim">
                  {inspection.decks.length === 1
                    ? `Deck: ${inspection.decks[0].title}`
                    : `${inspection.decks.length} decks: ${inspection.decks
                        .slice(0, 4)
                        .map((deck) => `${deck.title} (${deck.cards})`)
                        .join(", ")}`}
                </p>
              ) : null}
              {inspection.papers.length ? (
                <div className="mt-2 space-y-1">
                  {inspection.papers.map((paper) => (
                    <p
                      key={`${paper.set}-${paper.title}-${paper.isa}`}
                      className="text-[10px] leading-relaxed text-dim"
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
                <p className="mt-2 text-[10px] leading-relaxed text-amber">
                  Anki packages keep their internal deck names. The Deck title
                  field is ignored for .apkg files.
                </p>
              ) : null}
              {inspection.warnings.map((warning) => (
                <p
                  key={warning}
                  className="mt-2 text-[10px] leading-relaxed text-amber"
                >
                  {warning}
                </p>
              ))}
            </div>
          ) : null}
          <p className="text-[10px] leading-relaxed text-dim">
            Anki packages keep their own deck name. CSV/TSV files should have{" "}
            <span className="font-mono">Front, Back, Tags, Media</span> columns.
            A combined AI bundle ZIP can contain{" "}
            <span className="font-mono">cards.csv</span>, a{" "}
            <span className="font-mono">media/</span> folder and{" "}
            <span className="font-mono">isa_papers.json</span> with mock ISA
            papers. You can also import a standalone{" "}
            <span className="font-mono">isa_papers.json</span>; imported papers
            appear in Study Buddy. Re-importing updates papers instead of
            duplicating them.
          </p>
          <Link
            to="/study/anki-prompt"
            className="inline-flex items-center gap-1 text-[11px] text-sky hover:underline"
          >
            <Sparkles className="size-3" /> Don’t have a deck? Create a deck +
            mock ISA papers with ChatGPT
          </Link>
          <div className="grid gap-2 sm:grid-cols-2">
            <Field label="Deck title (CSV/TSV/ZIP)">
              <Input
                value={importTitle}
                onChange={(event) => setImportTitle(event.target.value)}
                placeholder="DBMS quick revision"
                maxLength={200}
              />
            </Field>
            <Field label="Subject code (optional)">
              <Input
                value={importSubjectCode}
                onChange={(event) => setImportSubjectCode(event.target.value)}
                placeholder="UQ26CA653A"
                maxLength={32}
              />
            </Field>
          </div>
          <Field label="Subject name (optional)">
            <Input
              value={importSubjectTitle}
              onChange={(event) => setImportSubjectTitle(event.target.value)}
              placeholder="Database Systems"
              maxLength={200}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <Button
              variant="ghost"
              onClick={() => setImportOpen(false)}
              disabled={importBusy}
            >
              Cancel
            </Button>
            <Button
              onClick={() => void importDeck()}
              loading={importBusy}
              disabled={!importFile}
            >
              Import
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={newDeckOpen}
        onClose={() => setNewDeckOpen(false)}
        title="New deck"
        subtitle="Create a user-authored deck you can share with your section."
      >
        <div className="space-y-3">
          <Field label="Deck title">
            <Input
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              placeholder="DBMS quick revision"
              maxLength={200}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Subject code">
              <Input
                value={newSubjectCode}
                onChange={(event) => setNewSubjectCode(event.target.value)}
                placeholder="UQ26CA653A"
                maxLength={32}
              />
            </Field>
            <Field label="Subject name">
              <Input
                value={newSubjectTitle}
                onChange={(event) => setNewSubjectTitle(event.target.value)}
                placeholder="Databases"
                maxLength={200}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={() => setNewDeckOpen(false)} disabled={newDeckBusy}>
              Cancel
            </Button>
            <Button
              onClick={() => void createManualDeck()}
              loading={newDeckBusy}
              disabled={newTitle.trim().length < 2}
            >
              Create deck
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: number;
  tone: "lime" | "amber" | "sky";
  icon: ReactNode;
}) {
  const color = { lime: "text-lime", amber: "text-amber", sky: "text-sky" }[tone];
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
      <span className={`flex size-8 items-center justify-center rounded-lg bg-elevated ${color}`}>
        {icon}
      </span>
      <div>
        <p className={`text-lg font-semibold leading-tight ${color}`}>{value}</p>
        <p className="text-[11px] text-dim">{label}</p>
      </div>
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
    if (!window.confirm("Delete this card?")) return;
    try {
      await api.del(`/flashcards/cards/${card.id}`);
      toast.push("Card deleted.", "success");
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not delete card.", "error");
    }
  }

  async function removeDeck() {
    if (!window.confirm(`Delete “${deck.title}” and all its cards?`)) return;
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

  return (
    <div className="space-y-5">
      <div>
        <Link
          to="/study"
          className="inline-flex items-center gap-1 text-xs text-dim transition hover:text-ink"
        >
          <ArrowLeft className="size-3.5" /> All decks
        </Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight">
              <span>{deck.title}</span>
              <Badge tone="muted">{KIND_LABEL[deck.kind] ?? deck.kind}</Badge>
              {deck.is_shared ? (
                <Badge tone="sky">
                  {SHARE_LABEL[deck.share_scope || "section"] || "Shared"}
                </Badge>
              ) : null}
            </h1>
            <p className="mt-1 text-sm text-muted">
              {deck.card_count} cards · {deck.due_count} due · {deck.draft_count} drafts
            </p>
            {deckTags.length ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {deckTags.slice(0, 14).map((tag) => (
                  <Badge key={tag} tone="muted">
                    {tag}
                  </Badge>
                ))}
                {deckTags.length > 14 ? (
                  <Badge tone="muted">+{deckTags.length - 14}</Badge>
                ) : null}
              </div>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {deck.due_count > 0 ? (
              <Link to={`/study/${deck.id}/review`}>
                <Button size="sm">
                  {deck.kind === "mcqs" ? "Quiz due" : "Study due"}
                </Button>
              </Link>
            ) : null}
            {deck.draft_count > 0 ? (
              <Button size="sm" variant="secondary" onClick={() => void acceptAll()}>
                Accept legacy drafts
              </Button>
            ) : null}
            {deck.can_share ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void openShare()}
              >
                <Share2 className="size-3.5" /> Share deck
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void shareFile()}
              loading={shareFileBusy}
            >
              <Share2 className="size-3.5" /> Share .apkg
            </Button>
            <a
              href={`/api/flashcards/decks/${deck.id}/export.apkg`}
              className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs text-sky transition hover:bg-elevated"
              title="Export a text-first Anki package"
            >
              <Download className="size-3.5" /> Anki
            </a>
            <a
              href={`/api/flashcards/decks/${deck.id}/export.csv?include_drafts=true`}
              className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs text-dim transition hover:bg-elevated"
            >
              CSV
            </a>
            <button
              type="button"
              onClick={() => void removeDeck()}
              className="rounded-md p-1.5 text-dim transition hover:bg-surface hover:text-danger"
              aria-label="Delete deck"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        </div>
      </div>

      <PortalAvailabilityNote />

      {deck.is_shared ? (
        <p className="rounded-xl border border-sky/25 bg-sky/[0.04] px-3 py-2 text-[11px] leading-relaxed text-sky">
          {deck.share_scope === "course"
            ? "Shared to your whole course. Students in your branch/program can import their own copy from Classmates → Shared decks."
            : deck.share_scope === "link"
              ? "Anyone with the unlisted link can view this deck after signing in. It is not listed publicly."
              : "Shared to your section. Section-mates can import their own copy from Classmates → Shared decks."}
        </p>
      ) : null}

      {deck.can_share ? (
        <Card className="p-4">
          <p className="text-sm font-semibold text-ink">Add a card</p>
          <p className="text-[11px] text-dim">
            Add a card by hand. Imported Anki cards can also be edited here;
            re-importing updates their text without resetting review history.
            Sharing is opt-in — only share decks you have permission to distribute.
          </p>
          <div className="mt-3 grid gap-2 md:grid-cols-[1fr_1fr_1fr_auto]">
            <Input
              value={newFront}
              onChange={(event) => setNewFront(event.target.value)}
              placeholder="Front / question"
              maxLength={4000}
            />
            <Input
              value={newBack}
              onChange={(event) => setNewBack(event.target.value)}
              placeholder="Back / answer"
              maxLength={8000}
            />
            <Input
              value={newTags}
              onChange={(event) => setNewTags(event.target.value)}
              placeholder="Tags (optional)"
              maxLength={400}
            />
            <Button
              onClick={() => void addCard()}
              loading={addBusy}
              disabled={!newFront.trim() || !newBack.trim()}
            >
              Add
            </Button>
          </div>
        </Card>
      ) : null}

      {ordered.length === 0 ? (
        <Card>
          <EmptyState
            title="No cards in this deck"
            body="Import a deck from Anki/CSV, or add a manual card."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {ordered.map((card, index) => {
            const isEditing = editing === card.id;
            return (
              <Card key={card.id} className="p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-dim">Card {index + 1}</span>
                    <Badge tone={card.status === "active" ? "lime" : "amber"}>
                      {card.status === "draft"
                        ? "Legacy draft"
                        : card.status === "suspended"
                          ? "Suspended"
                          : "Active"}
                    </Badge>
                    <span className="text-[10px] text-dim">{card.source_ref}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {card.status === "draft" ? (
                      <button
                        type="button"
                        onClick={() => void acceptCard(card)}
                        className="rounded-md p-1.5 text-lime transition hover:bg-elevated"
                        aria-label="Accept card"
                      >
                        <Check className="size-4" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => (isEditing ? setEditing(null) : startEdit(card))}
                      className="rounded-md p-1.5 text-dim transition hover:bg-elevated hover:text-ink"
                      aria-label="Edit card"
                    >
                      {isEditing ? <X className="size-4" /> : <Pencil className="size-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeCard(card)}
                      className="rounded-md p-1.5 text-dim transition hover:bg-elevated hover:text-danger"
                      aria-label="Delete card"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
                {isEditing ? (
                  <div className="space-y-2">
                    <textarea
                      value={front}
                      onChange={(event) => setFront(event.target.value)}
                      rows={2}
                      className="w-full rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink outline-none focus:border-lime/60"
                      aria-label="Card front"
                    />
                    <textarea
                      value={back}
                      onChange={(event) => setBack(event.target.value)}
                      rows={4}
                      className="w-full rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-ink outline-none focus:border-lime/60"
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
                      <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <CardFace
                      html={card.front_html}
                      text={card.front}
                      className="text-sm font-medium text-ink"
                    />
                    <CardFace
                      html={card.back_html}
                      text={card.back}
                      className="mt-1 text-xs leading-relaxed text-muted"
                    />
                  </>
                )}
              </Card>
            );
          })}
        </div>
      )}
      <Modal
        open={shareOpen}
        onClose={() => {
          if (!shareBusy && !chatBusy) setShareOpen(false);
        }}
        title="Share deck"
        subtitle="Only signed-in PESU Pulse students can open a shared link."
      >
        <div className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2">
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
            ).map(([value, label, description]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={shareScope === value}
                onClick={() => setShareScope(value)}
                className={`rounded-xl border px-3 py-2.5 text-left transition ${
                  shareScope === value
                    ? "border-sky/50 bg-sky/10 text-ink"
                    : "border-line/70 text-muted hover:bg-elevated"
                }`}
              >
                <span className="block text-xs font-semibold">{label}</span>
                <span className="mt-0.5 block text-[10px] leading-relaxed text-dim">
                  {description}
                </span>
              </button>
            ))}
          </div>

          {shareScope === "link" ? (
            <div className="space-y-2">
              <Field label="Unlisted link">
                <div className="flex gap-2">
                  <Input
                    readOnly
                    value={shareUrl}
                    placeholder="Save sharing to generate a link"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void copyShareUrl()}
                    disabled={!shareUrl}
                  >
                    Copy
                  </Button>
                </div>
              </Field>
              <p className="text-[10px] leading-relaxed text-dim">
                Anyone with this link can view the deck only after signing in
                with an approved Pulse account. The link does not appear in
                search or the shared library.
              </p>
            </div>
          ) : null}

          {shareScope === "course" ? (
            <p className="rounded-lg border border-amber/25 bg-amber/[0.05] px-3 py-2 text-[10px] leading-relaxed text-amber">
              Course sharing is for every division in your branch/program. Only
              share material you have permission to distribute.
            </p>
          ) : null}

          <div className="border-t border-line/70 pt-3">
            <p className="text-sm font-semibold text-ink">Send in chat</p>
            <p className="mt-0.5 text-[10px] leading-relaxed text-dim">
              Sends a private chat message with an unlisted link. Recipients must
              be signed in to view it.
            </p>
            {chatThreads.length ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <select
                  value={chatThreadId}
                  onChange={(event) => setChatThreadId(Number(event.target.value))}
                  className="min-w-0 flex-1 rounded-lg border border-line bg-elevated px-3 py-2 text-xs text-ink outline-none focus:border-sky/60"
                  aria-label="Chat conversation"
                >
                  {chatThreads.map((thread) => (
                    <option key={thread.id} value={thread.id}>
                      {thread.title}
                    </option>
                  ))}
                </select>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void sendShareToChat()}
                  loading={chatBusy}
                  disabled={!chatThreadId}
                >
                  Send link
                </Button>
              </div>
            ) : (
              <p className="mt-2 text-[10px] text-dim">
                No available conversations yet. Open Chat first, then try again.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => setShareOpen(false)}
              disabled={shareBusy || chatBusy}
            >
              Cancel
            </Button>
            <Button
              onClick={() => void saveShare()}
              loading={shareBusy}
              disabled={chatBusy}
            >
              Save sharing
            </Button>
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

export function ReviewPage() {
  const { deckId } = useParams();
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
        const suffix = deckId ? `&deck_id=${deckId}` : "";
        const result = await api.get<{
          cards: Flashcard[];
          learning?: { card: Flashcard; due_at: string | null }[];
        }>(`/flashcards/due?limit=50&include_ahead=1${suffix}`);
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
  }, [deckId]);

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

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="sr-only">Flashcard review</h1>
      <div className="flex items-center justify-between gap-3">
        <Link
          to={deckId ? `/study/${deckId}` : "/study"}
          className="inline-flex items-center gap-1 text-xs text-dim transition hover:text-ink"
        >
          <ArrowLeft className="size-3.5" /> Exit review
        </Link>
        <span className="text-[11px] text-dim">
          {reviewed + 1} · {mainQueue.length + learningQueue.length} left
          {current.deck_title ? ` · ${current.deck_title}` : ""}
        </span>
      </div>
      <p aria-live="polite" role="status" className="sr-only">
        Card {reviewed + 1}; {mainQueue.length + learningQueue.length} remaining.{" "}
        {revealed ? "Answer revealed. Press 1 to 4 to rate." : "Press Space or Enter to reveal the answer."}
      </p>

      <Card className="min-h-[300px] p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-dim">
          <span>{current.source_ref || "Flashcard"}</span>
          {current.status === "suspended" ? (
            <Badge tone="amber">Suspended</Badge>
          ) : null}
        </div>
        {current.tags ? (
          <p className="mt-2 text-[10px] text-dim">
            {current.tags.split(" ").filter(Boolean).map((tag) => (
              <span
                key={tag}
                className="mr-1 inline-block rounded-full border border-line px-1.5 py-0.5"
              >
                {tag}
              </span>
            ))}
          </p>
        ) : null}
        <CardFace
          html={current.front_html}
          text={current.front}
          className="mt-3 text-lg font-medium leading-relaxed text-ink sm:text-xl"
        />
        {revealed ? (
          <div className="mt-5 border-t border-line/70 pt-5">
            <p className="text-[10px] uppercase tracking-[0.18em] text-dim">Answer</p>
            <CardFace
              html={current.back_html}
              text={current.back}
              className="mt-2 text-sm leading-relaxed text-muted"
            />
          </div>
        ) : null}
      </Card>

      {!revealed ? (
        <Button
          className="w-full"
          aria-keyshortcuts="Space Enter"
          onClick={() => setRevealed(true)}
        >
          Show answer
        </Button>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <RatingButton label="Again" hint="Reset / sooner · 1" tone="danger" disabled={busy} shortcut="1" onClick={() => void rate("again")} />
          <RatingButton label="Hard" hint="Shorter · 2" tone="amber" disabled={busy} shortcut="2" onClick={() => void rate("hard")} />
          <RatingButton label="Good" hint="On track · 3" tone="lime" disabled={busy} shortcut="3" onClick={() => void rate("good")} />
          <RatingButton label="Easy" hint="Longer · 4" tone="sky" disabled={busy} shortcut="4" onClick={() => void rate("easy")} />
        </div>
      )}
      <p className="text-center text-[10px] text-dim">
        Space to reveal · 1 Again · 2 Hard · 3 Good · 4 Easy · FSRS scheduling
      </p>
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
      className={`min-h-11 rounded-xl border px-3 py-3 text-left transition hover:opacity-90 disabled:opacity-50 ${styles}`}
    >
      <span className="block text-sm font-semibold">{label}</span>
      <span className="block text-[10px] opacity-70">{hint}</span>
    </button>
  );
}
