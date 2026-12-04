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

