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

