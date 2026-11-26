import { BookOpen, Calculator, GraduationCap, Layers } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { Badge, Button, Card, CardHeader, EmptyState, ProgressBar, Skeleton, cx } from "../components/ui";
import type { ResultsPayload } from "../lib/types";
import { useApi } from "../lib/useApi";

type Tab = "isa" | "esa" | "grades" | "planner";

export function ResultsPage() {
  const [tab, setTab] = useState<Tab>("isa");
  const { data, loading } = useApi<ResultsPayload>("/results");

  const counts = {
    isa: data?.isa.length ?? 0,
    esa: data?.esa.length ?? 0,
    grades: data?.grades.length ?? 0,
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Results</h1>
          <p className="mt-1 text-sm text-muted">
            Internal assessment marks and semester-end grades from PESU Academy.
          </p>
        </div>
        <Link to="/exam">
          <Button variant="secondary" size="sm">
            <GraduationCap className="size-3.5" />
            Exam mode
          </Button>
        </Link>
      </header>

      <div className="inline-flex rounded-xl border border-line bg-surface p-1">
        {(
          [
            ["isa", "ISA marks", counts.isa],
            ["esa", "ESA grades", counts.esa],
            ["grades", "Semesters", counts.grades],
            ["planner", "Grade planner", 0],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cx(
              "flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition",
              tab === key
                ? "bg-elevated text-ink shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)]"
                : "text-muted hover:text-ink",
            )}
          >
            {label}
            {count ? (
              <span className="rounded-full bg-elevated px-1.5 py-0.5 text-[10px] text-dim">
                {count}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <div className="space-y-3">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : tab === "isa" ? (
        <IsaView data={data} />
      ) : tab === "esa" ? (
        <EsaView data={data} />
      ) : tab === "grades" ? (
        <GradesView data={data} />
      ) : (
        <PlannerView data={data} />
      )}
    </div>
  );
}

