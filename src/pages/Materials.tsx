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

