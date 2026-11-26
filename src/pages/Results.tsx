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

function IsaView({ data }: { data: ResultsPayload | null }) {
  if (!data?.isa.length) {
    return (
      <Card>
        <EmptyState
          icon={<BookOpen className="size-4" />}
          title="No ISA marks yet"
          body="They show up after faculty publish the first assessment."
        />
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {data.isa.map((group) => {
        const total = group.subjects.reduce(
          (sum, subject) => sum + (Number(subject.marks) || 0),
          0,
        );
        const max = group.subjects.reduce(
          (sum, subject) => sum + (subject.max_marks ?? 0),
          0,
        );
        return (
          <Card key={group.assessment}>
            <CardHeader
              title={group.assessment}
              subtitle={`${group.subjects.length} subjects`}
              icon={<Layers className="size-4" />}
              action={
                <Badge tone="lime">
                  {total.toFixed(0)} / {max.toFixed(0)}
                </Badge>
              }
            />
            <div className="divide-y divide-line/60">
              {group.subjects.map((subject) => {
                const marks = Number(subject.marks);
                const localMax = subject.max_marks ?? 0;
                const ratio = localMax ? (marks / localMax) * 100 : 0;
                return (
                  <div key={subject.subject_code} className="px-5 py-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <p className="min-w-0 truncate text-[13px] text-ink">
                        {subject.subject_name}
                      </p>
                      <span className="shrink-0 font-mono text-xs">
                        <span className="text-ink">{subject.marks ?? "—"}</span>
                        <span className="text-dim">/{localMax || "—"}</span>
                      </span>
                    </div>
                    <ProgressBar
                      className="mt-1.5"
                      value={Number.isFinite(ratio) ? ratio : 0}
                      color={
                        ratio >= 70
                          ? "var(--color-lime)"
                          : ratio >= 40
                            ? "var(--color-amber)"
                            : "var(--color-danger)"
                      }
                    />
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

function EsaView({ data }: { data: ResultsPayload | null }) {
  if (!data?.esa.length) {
    return (
      <Card>
        <EmptyState
          icon={<GraduationCap className="size-4" />}
          title="No ESA grades yet"
          body="Final grades appear once the semester result is declared."
        />
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader title="End-semester grades" subtitle={`${data.esa.length} results`} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-sm">
          <thead>
            <tr className="border-b border-line/70 text-left text-[10px] uppercase tracking-wider text-dim">
              <th className="px-5 py-2.5 font-medium">Subject</th>
              <th className="px-3 py-2.5 font-medium">Semester</th>
              <th className="px-5 py-2.5 text-right font-medium">Grade</th>
            </tr>
          </thead>
          <tbody>
            {data.esa.map((row) => (
              <tr key={`${row.subject_code}-${row.semester}`} className="border-b border-line/40 last:border-0">
                <td className="px-5 py-3">
                  <p className="text-[13px] text-ink">{row.subject_name ?? row.subject_code}</p>
                  <p className="text-[11px] text-dim">{row.subject_code}</p>
                </td>
                <td className="px-3 py-3 text-xs text-muted">{row.semester ?? "—"}</td>
                <td className="px-5 py-3 text-right">
                  <span className="inline-flex min-w-9 justify-center rounded-md border border-line bg-elevated px-2 py-1 font-mono text-xs font-semibold text-lime">
                    {row.grade ?? "—"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

