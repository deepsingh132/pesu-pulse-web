import {
  ArrowUpRight,
  ExternalLink,
  Loader2,
  Share2,
  SlidersHorizontal,
  Target,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { SubjectDrawer, SubjectRow } from "../components/subject";
import { Sparkline, StatRing } from "../components/charts";
import { Badge, Button, Card, CardHeader, EmptyState, Skeleton, cx } from "../components/ui";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { shareSummaryCard } from "../lib/shareCard";
import { RISK_COLOR, RISK_LABEL } from "../lib/format";
import type { Overall, Semester, Subject, TrendPoint } from "../lib/types";
import { useApi } from "../lib/useApi";

interface AttendancePayload {
  overall: Overall;
  subjects: Subject[];
  trend: TrendPoint[];
  semesters: Semester[];
  selected_batch_class_id: number | null;
}

export function AttendancePage() {
  const toast = useToast();
  const [selected, setSelected] = useState<Subject | null>(null);
  const [switching, setSwitching] = useState<number | null>(null);
  const [sharing, setSharing] = useState(false);
  const [overallMiss, setOverallMiss] = useState(0);
  const [params, setParams] = useSearchParams();
  const { data, loading, error, refetch } = useApi<AttendancePayload>("/attendance", {
    pollMs: 60_000,
  });

  // Deep link: /attendance?subject=DBMS opens that subject's drawer.
  useEffect(() => {
    if (!data) return;
    const code = params.get("subject");
    if (!code) return;
    const subject = data.subjects.find(
      (item) => item.subject_code.toLowerCase() === code.toLowerCase(),
    );
    if (subject) setSelected(subject);
    const next = new URLSearchParams(params);
    next.delete("subject");
    setParams(next, { replace: true });
  }, [data, params, setParams]);

  async function shareAttendance() {
    if (!data) return;
    setSharing(true);
    try {
      const semester = data.semesters.find((item) => item.selected);
      const result = await shareSummaryCard({
        title: "Attendance snapshot",
        subtitle: `${semester?.class_name ?? "Semester"} · target ${data.overall.target_pct}% · updated ${new Date().toLocaleDateString("en-IN")}`,
        metrics: [
          {
            label: "Overall attendance",
            value: `${data.overall.percentage.toFixed(1)}%`,
            detail: `${Math.round(data.overall.attended)} of ${data.overall.total} classes`,
          },
          {
            label: "Bunk budget",
            value:
              data.overall.can_bunk != null ? `+${data.overall.can_bunk}` : "—",
            detail: "classes you can still miss",
          },
          {
            label: "Must attend",
            value: `${data.overall.must_attend}`,
            detail: "to reach your target",
          },
          {
            label: "Subjects below target",
            value: `${data.overall.at_risk_subjects}`,
            detail: `of ${data.overall.subjects} subjects`,
          },
        ],
        note: `Room for ${data.overall.can_bunk ?? 0} more absences while staying above ${data.overall.target_pct}%.`,
        filename: "pesu-pulse-attendance.png",
      });
      if (result === "shared") {
        toast.push("Attendance summary shared", "success");
      } else if (result === "downloaded") {
        toast.push("Summary image saved", "success");
      }
    } catch (err) {
      toast.push(
        err instanceof Error ? err.message : "Could not create the summary",
        "error",
      );
    } finally {
      setSharing(false);
    }
  }

  async function switchSemester(batchClassId: number) {
    setSwitching(batchClassId);
    try {
      await api.patch("/settings", { selected_batch_class_id: batchClassId });
      await refetch(true);
      toast.push("Semester switched. Syncing in the background.", "success");
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not switch", "error");
    } finally {
      setSwitching(null);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-56 w-full" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-28" />
          ))}
        </div>
      </div>
    );
  }

