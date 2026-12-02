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

