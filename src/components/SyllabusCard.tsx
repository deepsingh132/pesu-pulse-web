import { BookOpen, ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";

import { Card, CardHeader, Skeleton } from "./ui";
import { ApiError, api } from "../lib/api";
import type {
  MaterialSubject,
  MaterialSyllabusSection,
} from "../lib/types";
import { useApi } from "../lib/useApi";

export function SyllabusCard({ className = "" }: { className?: string }) {
  const {
    data,
    loading: subjectsLoading,
    error: subjectsError,
  } = useApi<{
    subjects: MaterialSubject[];
    reason?: string;
  }>("/materials");
  const subjects = data?.subjects ?? [];
  const [subjectId, setSubjectId] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [sections, setSections] = useState<
    Record<number, MaterialSyllabusSection[]>
  >({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (subjectId === null && subjects.length > 0) {
      setSubjectId(subjects[0].subject_id);
    }
  }, [subjectId, subjects]);

  const currentSections = subjectId ? sections[subjectId] : undefined;

  async function loadSyllabus(id: number) {
    if (sections[id]) return;
    setBusy(true);
    setError(null);
    try {
      const result = await api.get<{
        sections: MaterialSyllabusSection[];
      }>(`/materials/syllabus?subject_id=${id}`);
      setSections((previous) => ({ ...previous, [id]: result.sections }));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not load the syllabus from PESU Academy.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function toggle() {
    if (!subjectId) return;
    const next = !open;
    setOpen(next);
    if (next) await loadSyllabus(subjectId);
  }

  function pickSubject(id: number) {
    setSubjectId(id);
    setError(null);
    if (open) void loadSyllabus(id);
  }

  const selected = subjects.find((subject) => subject.subject_id === subjectId);

  return (
    <Card className={className}>
      <CardHeader
        title="Syllabus"
        subtitle="Unit-wise syllabus published on PESU Academy. It is also saved as SYLLABUS.md inside downloaded resource bundles."
        icon={<BookOpen className="size-4" />}
      />
      <div className="space-y-3 p-4 pt-3">
        {subjectsLoading && !data ? (
          <Skeleton className="h-9 w-full" />
        ) : subjectsError ? (
          <p className="rounded-lg border border-danger/25 bg-danger/10 px-3 py-2 text-[11px] text-danger">
            {subjectsError}
          </p>
        ) : subjects.length === 0 ? (
          <p className="text-[11px] leading-relaxed text-muted">
            {data?.reason || "Pick a semester in Settings to load the syllabus."}
          </p>
        ) : (
          <>
            <label className="block">
              <span className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-dim">
                Subject
              </span>
              <select
                value={subjectId ?? ""}
                onChange={(event) => pickSubject(Number(event.target.value))}
                className="w-full rounded-lg border border-line bg-elevated px-3 py-2 text-xs text-ink outline-none focus:border-sky/60"
              >
                {subjects.map((subject) => (
                  <option key={subject.subject_id} value={subject.subject_id}>
                    {subject.code ? `${subject.code} · ` : ""}
                    {subject.title}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              aria-expanded={open}
              onClick={() => void toggle()}
              className="flex w-full items-center justify-between rounded-lg border border-line/70 bg-elevated/40 px-3 py-2 text-left text-xs text-ink transition hover:bg-elevated"
            >
              <span className="flex min-w-0 items-center gap-2">
                <BookOpen className="size-3.5 shrink-0 text-sky" />
                <span className="truncate">
                  {open ? "Hide syllabus" : "Show syllabus"}
                  {selected ? ` · ${selected.title}` : ""}
                </span>
              </span>
              <ChevronDown
                className={`size-3.5 shrink-0 text-dim transition ${
                  open ? "rotate-180" : ""
                }`}
              />
            </button>

            {open ? (
              busy ? (
                <div className="space-y-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-16 w-full" />
                </div>
              ) : error ? (
                <p className="rounded-lg border border-danger/25 bg-danger/10 px-3 py-2 text-[11px] text-danger">
                  {error}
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
                        <p className="mt-1 whitespace-pre-line text-[11px] leading-relaxed text-muted">
                          {section.body}
                        </p>
                      ) : null}
                    </section>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] leading-relaxed text-muted">
                  No syllabus is published for this subject on PESU Academy.
                </p>
              )
            ) : null}
          </>
        )}
      </div>
    </Card>
  );
}
