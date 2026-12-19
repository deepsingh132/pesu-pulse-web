import { ArrowRight, BookOpen, ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";

import { Skeleton, cx } from "./ui";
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
    <section
      className={cx(
        "overflow-hidden rounded-[14px] border border-line bg-surface",
        className,
      )}
    >
      <div className="flex min-h-10 items-center gap-2 px-3 py-2 lg:min-h-14 lg:gap-3 lg:px-4">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-lime/10 text-lime lg:size-[30px]">
          <BookOpen className="size-3.5 lg:size-[14px]" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="hidden text-[10px] font-semibold uppercase leading-3 tracking-[0.08em] text-dim lg:block">
            Syllabus
          </p>
          <div className="flex min-w-0 items-center gap-1.5 lg:mt-1">
            <span className="shrink-0 text-[11px] font-semibold leading-4 text-lime lg:hidden">
              Syllabus
            </span>
            <span
              aria-hidden="true"
              className="size-[3px] shrink-0 rounded-full bg-dim lg:hidden"
            />
            {subjectsLoading && !data ? (
              <Skeleton className="h-4 w-40" />
            ) : subjectsError ? (
              <span className="truncate text-[11px] text-danger">
                {subjectsError}
              </span>
            ) : subjects.length === 0 ? (
              <span className="truncate text-[11px] leading-4 text-muted">
                {data?.reason || "Pick a semester in Settings to load the syllabus."}
              </span>
            ) : (
              <>
                <div className="relative min-w-0 flex-1 lg:hidden">
                  <select
                    aria-label="Syllabus subject"
                    value={subjectId ?? ""}
                    onChange={(event) => pickSubject(Number(event.target.value))}
                    className="w-full appearance-none truncate bg-transparent text-[12px] font-medium leading-4 text-ink outline-none focus:text-lime"
                  >
                    {subjects.map((subject) => (
                      <option key={subject.subject_id} value={subject.subject_id}>
                        {subject.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="relative hidden min-w-0 flex-1 lg:block lg:max-w-[345px]">
                  <select
                    aria-label="Syllabus subject"
                    value={subjectId ?? ""}
                    onChange={(event) => pickSubject(Number(event.target.value))}
                    className="w-full appearance-none truncate bg-transparent pr-5 text-[12px] font-medium leading-4 text-ink outline-none focus:text-lime"
                  >
                    {subjects.map((subject) => (
                      <option key={subject.subject_id} value={subject.subject_id}>
                        {subject.code ? `${subject.code} · ` : ""}
                        {subject.title}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute right-0 top-1/2 size-3 -translate-y-1/2 text-dim"
                  />
                </div>
              </>
            )}
          </div>
        </div>
        {subjects.length > 0 ? (
          <button
            type="button"
            aria-label={open ? "Hide syllabus" : "Show syllabus"}
            aria-expanded={open}
            onClick={() => void toggle()}
            className="inline-flex shrink-0 items-center gap-1 rounded-md text-[12px] font-semibold text-lime transition hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
          >
            <span className="hidden lg:inline">
              {open ? "Hide syllabus" : "Show syllabus"}
            </span>
            <ArrowRight className="hidden size-3 lg:block" aria-hidden="true" />
            <ChevronDown
              className={cx(
                "size-4 text-muted transition lg:hidden",
                open && "rotate-180",
              )}
              aria-hidden="true"
            />
          </button>
        ) : null}
      </div>

      {open ? (
        <div className="border-t border-line/60 px-3 py-3 lg:px-4">
          {busy ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : error ? (
            <p className="rounded-lg border border-danger/25 bg-danger/10 px-3 py-2 text-[11px] text-danger">
              {error}
            </p>
          ) : currentSections && currentSections.length > 0 ? (
            <div className="space-y-3">
              {currentSections.map((section, index) => (
                <section
                  key={`${section.title}-${index}`}
                  className="border-t border-line/60 pt-3 first:border-0 first:pt-0"
                >
                  <h3 className="text-[12px] font-semibold text-ink">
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
          ) : selected ? (
            <p className="text-[11px] leading-relaxed text-muted">
              No syllabus is published for this subject on PESU Academy.
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
