import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Check,
  ClipboardCheck,
  Clock3,
  GraduationCap,
  Layers,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Skeleton,
  Toggle,
  cx,
} from "../components/ui";
import { ApiError, api } from "../lib/api";
import type {
  StudyBuddyMcq,
  StudyBuddyOverview,
  StudyBuddyPaper,
  StudyBuddySubject,
  StudyBuddyTheory,
} from "../lib/types";
import { useApi } from "../lib/useApi";

const ATTEMPT_KEY = "pesu-pulse-study-buddy-attempts";

type Mode = "mock" | "practice";

interface Attempt {
  at: string;
  subject: string;
  isa: number;
  score: number;
  total: number;
  mcq: number;
  theory: number;
  mode: Mode;
}

function loadAttempts(): Attempt[] {
  try {
    const value = JSON.parse(localStorage.getItem(ATTEMPT_KEY) || "[]");
    return Array.isArray(value) ? value.slice(0, 6) : [];
  } catch {
    return [];
  }
}

function formatTime(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const minutes = Math.floor(clamped / 60);
  return `${minutes}:${String(clamped % 60).padStart(2, "0")}`;
}

function suggestedTheoryScore(question: StudyBuddyTheory, answer: string): number {
  const text = answer.trim().toLowerCase();
  if (!text) return 0;
  const keywords = question.keywords.filter(Boolean);
  if (!keywords.length) return text.length >= 40 ? 2 : 0;
  const matched = keywords.filter((word) => text.includes(word)).length;
  const coverage = matched / Math.min(keywords.length, 6);
  let score = Math.round(coverage * question.marks);
  if (text.length >= 120 && score < question.marks) score += 1;
  return Math.max(0, Math.min(question.marks, score));
}

function ScoreBox({
  label,
  value,
  total,
  tone,
}: {
  label: string;
  value: number;
  total: number;
  tone: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-elevated/40 px-3 py-2.5">
      <p className="text-[10px] uppercase tracking-wider text-dim">{label}</p>
      <p className={`mt-0.5 font-mono text-xl font-semibold ${tone}`}>
        {value}
        <span className="text-xs font-normal text-dim"> / {total}</span>
      </p>
    </div>
  );
}

function McqCard({
  question,
  index,
  selected,
  reveal,
  onSelect,
}: {
  question: StudyBuddyMcq;
  index: number;
  selected: number | undefined;
  reveal: boolean;
  onSelect: (index: number) => void;
}) {
  const correct = selected === question.correct_index;
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 flex-1 text-sm font-medium leading-relaxed text-ink">
          <span className="mr-1.5 font-mono text-[11px] text-dim">Q{index}.</span>
          {question.question}
        </p>
        <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-[10px] text-dim">
          {question.marks} marks
        </span>
      </div>
      <div className="mt-3 grid gap-1.5">
        {question.options.map((option, optionIndex) => {
          const chosen = selected === optionIndex;
          const isCorrect = question.correct_index === optionIndex;
          const showCorrect = reveal && isCorrect;
          const showWrong = reveal && chosen && !isCorrect;
          return (
            <button
              key={`${question.id}-${optionIndex}`}
              type="button"
              disabled={reveal}
              onClick={() => onSelect(optionIndex)}
              className={cx(
                "flex items-start gap-2 rounded-lg border px-3 py-2 text-left text-xs transition",
                showCorrect
                  ? "border-lime/50 bg-lime/10 text-ink"
                  : showWrong
                    ? "border-danger/40 bg-danger/10 text-ink"
                    : chosen
                      ? "border-sky/50 bg-sky/10 text-ink"
                      : "border-line/70 bg-surface text-muted hover:bg-elevated",
              )}
              aria-pressed={chosen}
            >
              <span
                className={cx(
                  "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border text-[9px] font-semibold",
                  showCorrect
                    ? "border-lime/60 text-lime"
                    : showWrong
                      ? "border-danger/60 text-danger"
                      : chosen
                        ? "border-sky/60 text-sky"
                        : "border-line text-dim",
                )}
              >
                {showCorrect ? (
                  <Check className="size-2.5" />
                ) : showWrong ? (
                  <X className="size-2.5" />
                ) : (
                  String.fromCharCode(65 + optionIndex)
                )}
              </span>
              <span className="min-w-0">{option}</span>
            </button>
          );
        })}
      </div>
      {reveal ? (
        <p className={cx("mt-2 text-[11px]", correct ? "text-lime" : "text-danger")}>
          {correct
            ? "Correct."
            : selected === undefined
              ? `Unanswered. Correct answer: ${question.options[question.correct_index]}`
              : `Correct answer: ${question.options[question.correct_index]}`}
        </p>
      ) : null}
      {reveal && question.explanation ? (
        <div className="mt-2 rounded-lg border border-line/70 bg-elevated/40 px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-dim">
            Explanation
          </p>
          <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-muted">
            {question.explanation}
          </p>
        </div>
      ) : null}
    </Card>
  );
}

export function StudyBuddyPage() {
  const { data, loading, error, refetch } = useApi<StudyBuddyOverview>(
    "/study-buddy/overview",
  );
  const subjects = data?.subjects ?? [];
  const pattern = data?.pattern;
  const [subject, setSubject] = useState<StudyBuddySubject | null>(null);
  const [isa, setIsa] = useState<1 | 2>(1);
  const [selectedPaperId, setSelectedPaperId] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>("mock");
  const [includePortal, setIncludePortal] = useState(true);
  const [paper, setPaper] = useState<StudyBuddyPaper | null>(null);
  const [generating, setGenerating] = useState(false);
  const [paperError, setPaperError] = useState<string | null>(null);
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, number>>({});
  const [theoryAnswers, setTheoryAnswers] = useState<Record<string, string>>({});
  const [theoryScores, setTheoryScores] = useState<Record<string, number>>({});
  const [revealedTheory, setRevealedTheory] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [startedAt, setStartedAt] = useState(0);
  const [remaining, setRemaining] = useState(60 * 60);
  const [attempts, setAttempts] = useState<Attempt[]>(loadAttempts);
  const savedRef = useRef(false);

  const subjectPapers = useMemo(
    () => (subject?.papers ?? []).filter((item) => item.isa === isa),
    [subject, isa],
  );

  useEffect(() => {
    if (
      selectedPaperId !== null &&
      !subjectPapers.some((item) => item.id === selectedPaperId)
    ) {
      setSelectedPaperId(null);
    }
  }, [selectedPaperId, subjectPapers]);

  const duration = (pattern?.duration_minutes ?? 60) * 60;

  const mcqScore = useMemo(
    () =>
      (paper?.mcq ?? []).reduce(
        (sum, question) =>
          sum +
          (mcqAnswers[question.id] === question.correct_index
            ? question.marks
            : 0),
        0,
      ),
    [paper, mcqAnswers],
  );
  const theoryScore = useMemo(
    () =>
      (paper?.theory ?? []).reduce(
        (sum, question) => sum + (theoryScores[question.id] ?? 0),
        0,
      ),
    [paper, theoryScores],
  );
  const totalScore = mcqScore + theoryScore;
  const totalMarks = paper?.pattern.total_marks ?? 40;
  const answered = Object.keys(mcqAnswers).length + Object.values(theoryAnswers).filter(Boolean).length;

  const submit = useCallback(() => {
    if (!paper || submitted) return;
    const suggested: Record<string, number> = {};
    for (const question of paper.theory) {
      suggested[question.id] = suggestedTheoryScore(
        question,
        theoryAnswers[question.id] ?? "",
      );
    }
    setTheoryScores((previous) => ({ ...suggested, ...previous }));
    setSubmitted(true);
  }, [paper, submitted, theoryAnswers]);

  useEffect(() => {
    if (!paper || submitted || mode === "practice") return;
    const tick = () => {
      const left = duration - Math.floor((Date.now() - startedAt) / 1000);
      setRemaining(left);
      if (left <= 0) submit();
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [paper, submitted, mode, duration, startedAt, submit]);

  useEffect(() => {
    if (!submitted || !paper || savedRef.current) return;
    savedRef.current = true;
    const attempt: Attempt = {
      at: new Date().toISOString(),
      subject: paper.subject.subject_code || paper.subject.subject_title,
      isa: paper.isa,
      score: totalScore,
      total: totalMarks,
      mcq: mcqScore,
      theory: theoryScore,
      mode,
    };
    setAttempts((previous) => {
      const next = [attempt, ...previous].slice(0, 6);
      try {
        localStorage.setItem(ATTEMPT_KEY, JSON.stringify(next));
      } catch {
        /* private mode */
      }
      return next;
    });
    if (mode === "mock") {
      const clientId =
        globalThis.crypto?.randomUUID?.() ??
        `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      void api
        .post("/study-buddy/attempts", {
          client_id: clientId,
          subject_id: paper.subject.subject_id,
          subject_code: paper.subject.subject_code,
          subject_title: paper.subject.subject_title,
          isa: paper.isa,
          mode,
          score: totalScore,
          total_marks: totalMarks,
          mcq_score: mcqScore,
          theory_score: theoryScore,
          question_count: paper.mcq.length + paper.theory.length,
          duration_seconds: startedAt
            ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000))
            : 0,
        })
        .catch(() => undefined);
    }
  }, [
    submitted,
    paper,
    totalScore,
    totalMarks,
    mcqScore,
    theoryScore,
    mode,
    startedAt,
  ]);

  async function generate() {
    if (!subject) return;
    setGenerating(true);
    setPaperError(null);
    try {
      const endpoint = selectedPaperId
        ? `/study-buddy/paper?paper_id=${selectedPaperId}`
        : `/study-buddy/paper?subject_id=${subject.subject_id}&subject_code=${encodeURIComponent(subject.subject_code)}&isa=${isa}&include_portal_mcqs=${includePortal}`;
      const result = await api.get<StudyBuddyPaper>(endpoint);
      if (!result.ready) {
        const shortage = result.shortage;
        setPaperError(
          shortage?.reason ??
            "Not enough cards for a full paper. Generate more decks from materials.",
        );
        setPaper(null);
        return;
      }
      setPaper(result);
      setMcqAnswers({});
      setTheoryAnswers({});
      setTheoryScores({});
      setRevealedTheory({});
      setSubmitted(false);
      setStartedAt(Date.now());
      setRemaining((result.pattern.duration_minutes ?? 60) * 60);
      savedRef.current = false;
    } catch (err) {
      setPaperError(
        err instanceof ApiError ? err.message : "Could not build the ISA paper.",
      );
    } finally {
      setGenerating(false);
    }
  }

  function reset() {
    setPaper(null);
    setPaperError(null);
    setMcqAnswers({});
    setTheoryAnswers({});
    setTheoryScores({});
    setRevealedTheory({});
    setSubmitted(false);
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-52" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <Card>
        <ErrorState
          title="Could not load Study Buddy"
          body={error}
          onRetry={() => void refetch()}
        />
      </Card>
    );
  }

  if (paper) {
    const oneMarkMcqs = paper.mcq.filter((question) => question.marks === 1);
    const twoMarkMcqs = paper.mcq.filter((question) => question.marks === 2);
    return (
      <div className="space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <Link
              to="/study"
              className="inline-flex items-center gap-1 text-[11px] text-dim hover:text-ink"
            >
              <ArrowLeft className="size-3" /> Study
            </Link>
            <h1 className="mt-0.5 flex flex-wrap items-center gap-2 truncate text-xl font-semibold tracking-tight">
              {paper.subject.subject_title}
              {paper.paper_id ? (
                <Badge tone="sky">
                  AI mock · Set {paper.paper_set ?? "A"}
                </Badge>
              ) : null}
            </h1>
            <p className="text-xs text-muted">
              {paper.paper_title
                ? `${paper.paper_title}${
                    paper.unit_titles.length
                      ? ` · ${paper.unit_titles.join(" · ")}`
                      : ""
                  }`
                : `ISA ${paper.isa} · ${
                    paper.unit_titles.length
                      ? paper.unit_titles.join(" · ")
                      : "Your decks"
                  }`}
              {paper.source_counts.portal_mcqs
                ? ` · ${paper.source_counts.portal_mcqs} portal MCQs`
                : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {mode === "mock" && !submitted ? (
              <span
                className={cx(
                  "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 font-mono text-sm",
                  remaining <= 300
                    ? "border-danger/40 bg-danger/10 text-danger"
                    : "border-line bg-surface text-ink",
                )}
                role="timer"
                aria-live="off"
              >
                <Clock3 className="size-3.5" /> {formatTime(remaining)}
              </span>
            ) : null}
            <Button variant="secondary" size="sm" onClick={reset}>
              <RotateCcw className="size-3.5" /> New paper
            </Button>
          </div>
        </header>

        {paper.warning ? (
          <p className="rounded-xl border border-amber/30 bg-amber/10 px-3 py-2 text-[11px] text-amber">
            {paper.warning}
          </p>
        ) : null}

        {!submitted ? (
          <Card className="sticky top-[calc(3.75rem+env(safe-area-inset-top))] z-20 flex flex-wrap items-center justify-between gap-2 p-3 lg:top-2">
            <div className="text-[11px] text-muted">
              {answered} of {paper.mcq.length + paper.theory.length} answered ·{" "}
              {mcqScore} marks from MCQs
            </div>
            <Button size="sm" onClick={submit}>
              {mode === "practice" ? "Finish practice" : "Submit ISA"}
            </Button>
          </Card>
        ) : (
          <Card className="p-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-lime">
                  <ClipboardCheck className="size-3.5" /> ISA result
                </p>
                <p className="mt-1 font-mono text-3xl font-semibold text-ink">
                  {totalScore}
                  <span className="text-sm text-dim"> / {totalMarks}</span>
                </p>
                <p className="text-xs text-muted">
                  {Math.round((totalScore / totalMarks) * 100)}% ·{" "}
                  {totalScore >= totalMarks * 0.4 ? "Above the 40% pass line" : "Below the 40% pass line"}
                </p>
              </div>
              <div className="grid w-full grid-cols-2 gap-2 sm:w-auto">
                <ScoreBox
                  label="MCQ"
                  value={mcqScore}
                  total={paper.pattern.mcq.total}
                  tone="text-lime"
                />
                <ScoreBox
                  label="Theory"
                  value={theoryScore}
                  total={paper.pattern.theory.total}
                  tone="text-sky"
                />
              </div>
            </div>
            <p className="mt-3 text-[10px] leading-relaxed text-dim">
              MCQs are graded automatically. Theory is self-assessed against the
              model answer, with a keyword-based suggestion — adjust it if your
              answer covered the idea in different words.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={reset}>
                Take another paper
              </Button>
              <Link to="/study">
                <Button size="sm" variant="ghost">
                  Back to Study
                </Button>
              </Link>
            </div>
          </Card>
        )}

        <section aria-labelledby="mcq-one-heading" className="space-y-3">
          <div className="flex items-end justify-between gap-2">
            <div>
              <h2 id="mcq-one-heading" className="text-sm font-semibold text-ink">
                Section A · 1-mark MCQs
              </h2>
              <p className="text-[11px] text-dim">
                {paper.pattern.mcq.one_mark.count} questions × 1 mark ={" "}
                {paper.pattern.mcq.one_mark.total} marks
              </p>
            </div>
            <Badge tone="lime">40%</Badge>
          </div>
          {oneMarkMcqs.map((question, index) => (
            <McqCard
              key={question.id}
              question={question}
              index={index + 1}
              selected={mcqAnswers[question.id]}
              reveal={
                submitted ||
                (mode === "practice" && mcqAnswers[question.id] !== undefined)
              }
              onSelect={(option) => {
                if (submitted) return;
                setMcqAnswers((previous) => ({
                  ...previous,
                  [question.id]: option,
                }));
              }}
            />
          ))}
        </section>

        <section aria-labelledby="mcq-two-heading" className="space-y-3">
          <div className="flex items-end justify-between gap-2">
            <div>
              <h2 id="mcq-two-heading" className="text-sm font-semibold text-ink">
                Section B · 2-mark MCQs
              </h2>
              <p className="text-[11px] text-dim">
                {paper.pattern.mcq.two_mark.count} questions × 2 marks ={" "}
                {paper.pattern.mcq.two_mark.total} marks
              </p>
            </div>
            <Badge tone="lime">20%</Badge>
          </div>
          {twoMarkMcqs.map((question, index) => (
            <McqCard
              key={question.id}
              question={question}
              index={oneMarkMcqs.length + index + 1}
              selected={mcqAnswers[question.id]}
              reveal={
                submitted ||
                (mode === "practice" && mcqAnswers[question.id] !== undefined)
              }
              onSelect={(option) => {
                if (submitted) return;
                setMcqAnswers((previous) => ({
                  ...previous,
                  [question.id]: option,
                }));
              }}
            />
          ))}
        </section>

        <section aria-labelledby="theory-heading" className="space-y-3">
          <div className="flex items-end justify-between gap-2">
            <div>
              <h2 id="theory-heading" className="text-sm font-semibold text-ink">
                Section C · Long answers
              </h2>
              <p className="text-[11px] text-dim">
                {paper.pattern.theory.count} questions × {paper.pattern.theory.marks}{" "}
                marks = {paper.pattern.theory.total} marks
              </p>
            </div>
            <Badge tone="sky">40%</Badge>
          </div>
          {paper.theory.map((question, index) => {
            const reveal = submitted || Boolean(revealedTheory[question.id]);
            return (
              <TheoryCard
                key={question.id}
                question={question}
                index={paper.mcq.length + index + 1}
                value={theoryAnswers[question.id] ?? ""}
                reveal={Boolean(reveal)}
                allowReveal={mode === "practice" || submitted}
                score={theoryScores[question.id]}
                disabled={submitted}
                onChange={(value) =>
                  setTheoryAnswers((previous) => ({
                    ...previous,
                    [question.id]: value,
                  }))
                }
                onReveal={() =>
                  setRevealedTheory((previous) => ({
                    ...previous,
                    [question.id]: true,
                  }))
                }
                onScore={(score) =>
                  setTheoryScores((previous) => ({
                    ...previous,
                    [question.id]: score,
                  }))
                }
              />
            );
          })}
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header>
        <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-dim">
          <GraduationCap className="size-3.5" /> Study Buddy
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          ISA-style mock tests
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          A 40-mark ISA built from the Anki/CSV decks you imported into Study,
          optionally mixed with the portal's structured MCQ sets, or an
          AI-authored mock paper imported from an isa_papers.json bundle.
          Sixteen 1-mark MCQs, four 2-mark MCQs and four 4-mark long answers,
          with a timer, automatic MCQ grading and model answers for the long
          answers.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-[10px] uppercase tracking-wider text-dim">Total</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">
            {pattern?.total_marks ?? 40}{" "}
            <span className="text-xs text-dim">marks</span>
          </p>
          <p className="mt-1 text-[11px] text-muted">
            {pattern?.duration_minutes ?? 60} minutes, ISA pattern
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] uppercase tracking-wider text-dim">MCQs</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-lime">
            {pattern?.mcq.total ?? 24}
          </p>
          <p className="mt-1 text-[11px] text-muted">
            {pattern?.mcq.one_mark.count ?? 16} × 1 mark +{" "}
            {pattern?.mcq.two_mark.count ?? 4} × 2 marks · 60%
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] uppercase tracking-wider text-dim">
            Long answers
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-sky">
            {pattern?.theory.total ?? 16}
          </p>
          <p className="mt-1 text-[11px] text-muted">
            {pattern?.theory.count ?? 4} × {pattern?.theory.marks ?? 4} marks · 40%
          </p>
        </Card>
      </div>

      {paperError ? (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
          {paperError}
        </div>
      ) : null}

      <Card>
        <CardHeader
          title="Build a paper"
          subtitle="Pick a subject and ISA, then build from your decks or choose an imported AI mock paper."
          icon={<BookOpenCheck className="size-4" />}
        />
        {subjects.length === 0 ? (
          <EmptyState
            title="No cards or mock papers yet"
            body="Import Anki/CSV decks or an AI ISA bundle in Study first — deck cards and AI-authored mock papers both feed Study Buddy."
            action={
              <Link to="/study">
                <Button>Open Study</Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-4 p-4">
            <div>
              <p className="mb-2 text-[11px] uppercase tracking-wider text-dim">
                Subject
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {subjects.map((item) => {
                  const active =
                    subject?.subject_id === item.subject_id &&
                    subject?.subject_code === item.subject_code;
                  return (
                    <button
                      key={`${item.subject_id}-${item.subject_code}`}
                      type="button"
                      onClick={() => {
                        setSubject(item);
                        setSelectedPaperId(null);
                      }}
                      className={cx(
                        "rounded-xl border px-3 py-2.5 text-left transition",
                        active
                          ? "border-lime/50 bg-lime/10"
                          : "border-line/70 bg-surface hover:bg-elevated",
                      )}
                      aria-pressed={active}
                    >
                      <p className="truncate text-sm font-medium text-ink">
                        {item.subject_title || item.subject_code || "Untitled subject"}
                      </p>
                      <p className="mt-0.5 text-[10px] text-dim">
                        {item.decks
                          ? `${item.subject_code || "Manual"} · ${
                              item.mcq_cards
                            } MCQs · ${item.theory_cards} theory cards${
                              item.paper_count
                                ? ` · ${item.paper_count} AI paper${
                                    item.paper_count === 1 ? "" : "s"
                                  }`
                                : ""
                            }`
                          : item.paper_count
                            ? `${
                                item.subject_code || "Manual"
                              } · ${item.paper_count} AI mock paper${
                                item.paper_count === 1 ? "" : "s"
                              }`
                            : `${item.subject_code || "Manual"} · 0 cards`}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-[11px] uppercase tracking-wider text-dim">
                  ISA
                </p>
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="ISA">
                  {([1, 2] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={isa === value}
                      onClick={() => {
                        setIsa(value);
                        setSelectedPaperId(null);
                      }}
                      className={cx(
                        "rounded-xl border px-3 py-2 text-left text-xs transition",
                        isa === value
                          ? "border-sky/50 bg-sky/10 text-ink"
                          : "border-line/70 text-muted hover:bg-elevated",
                      )}
                    >
                      <span className="font-semibold">ISA {value}</span>
                      <span className="ml-1 text-dim">
                        {value === 1 ? "Units 1–2" : "Units 3–4"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-[11px] uppercase tracking-wider text-dim">
                  Mode
                </p>
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Mode">
                  {(
                    [
                      ["mock", "Mock ISA", "60-minute timer"],
                      ["practice", "Practice", "Instant feedback"],
                    ] as const
                  ).map(([value, label, hint]) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={mode === value}
                      onClick={() => setMode(value)}
                      className={cx(
                        "rounded-xl border px-3 py-2 text-left text-xs transition",
                        mode === value
                          ? "border-lime/50 bg-lime/10 text-ink"
                          : "border-line/70 text-muted hover:bg-elevated",
                      )}
                    >
                      <span className="font-semibold">{label}</span>
                      <span className="ml-1 text-dim">{hint}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {subject && subjectPapers.length ? (
              <div>
                <p className="mb-2 text-[11px] uppercase tracking-wider text-dim">
                  Paper source
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPaperId(null)}
                    aria-pressed={selectedPaperId === null}
                    className={cx(
                      "rounded-xl border px-3 py-2.5 text-left transition",
                      selectedPaperId === null
                        ? "border-lime/50 bg-lime/10"
                        : "border-line/70 bg-surface hover:bg-elevated",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                      <Layers className="size-3.5 text-lime" /> Build from my
                      decks
                    </span>
                    <span className="mt-0.5 block text-[10px] leading-relaxed text-dim">
                      {subject.mcq_cards} MCQs · {subject.theory_cards} theory
                      cards
                      {includePortal ? " · portal MCQs optional" : ""}
                    </span>
                  </button>
                  {subjectPapers.map((item) => {
                    const selected = selectedPaperId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedPaperId(item.id)}
                        aria-pressed={selected}
                        className={cx(
                          "rounded-xl border px-3 py-2.5 text-left transition",
                          selected
                            ? "border-sky/50 bg-sky/10"
                            : "border-line/70 bg-surface hover:bg-elevated",
                        )}
                      >
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                          <Sparkles className="size-3.5 shrink-0 text-sky" />
                          <span className="min-w-0 truncate">{item.title}</span>
                        </span>
                        <span className="mt-0.5 block text-[10px] leading-relaxed text-dim">
                          Set {item.set} · ISA {item.isa} · {item.question_count}{" "}
                          questions · {item.total_marks} marks ·{" "}
                          {item.duration_minutes} min
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[10px] leading-relaxed text-dim">
                  Imported AI mock papers sit beside the deck-generated paper.
                  They include explanations for MCQs and model answers for long
                  questions.
                </p>
              </div>
            ) : null}

            {subject ? (
              <p className="text-[11px] leading-relaxed text-dim">
                {selectedPaperId !== null
                  ? "This AI mock paper is complete: 16 × 1-mark MCQs, 4 × 2-mark MCQs and 4 × 4-mark long answers, for 40 marks in 60 minutes. Portal MCQs are not mixed into imported papers."
                  : subject.ready
                    ? "Enough deck material is available. Portal MCQs can add more Section A/B questions if available."
                    : `Your decks have ${subject.mcq_cards} MCQ and ${subject.theory_cards} theory cards. Add a deck or keep portal MCQs enabled if a paper is short.${
                        subjectPapers.length
                          ? " You can also pick an imported AI mock paper above."
                          : ""
                      }`}
              </p>
            ) : null}

            {selectedPaperId === null ? (
              <Toggle
                checked={includePortal}
                onChange={setIncludePortal}
                label="Add portal MCQ sets"
                description="Fetch the structured MCQ sets for the selected ISA units and mix them with your imported decks. Your decks still supply the long answers."
              />
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <Link to="/study">
                <Button variant="secondary">
                  <Layers className="size-3.5" /> Import or manage decks
                </Button>
              </Link>
              <Button onClick={() => void generate()} loading={generating} disabled={!subject}>
                {selectedPaperId !== null ? "Start mock paper" : "Generate paper"}{" "}
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
            <p className="text-[10px] leading-relaxed text-dim">
              Import an Anki .apkg, CSV/TSV deck or a combined AI bundle ZIP
              (cards.csv + media/ + isa_papers.json) in Study. A standalone
              isa_papers.json also imports; mock papers are then selectable here.
            </p>
          </div>
        )}
      </Card>

      {attempts.length ? (
        <Card>
          <CardHeader
            title="Recent attempts"
            subtitle="Saved on this device"
            icon={<Layers className="size-4" />}
          />
          <div className="divide-y divide-line/60">
            {attempts.map((attempt) => (
              <div
                key={`${attempt.at}-${attempt.isa}`}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate text-ink">
                    {attempt.subject} · ISA {attempt.isa}
                  </p>
                  <p className="text-[10px] text-dim">
                    {new Date(attempt.at).toLocaleDateString("en-IN")} ·{" "}
                    {attempt.mode === "mock" ? "Mock" : "Practice"}
                  </p>
                </div>
                <span className="font-mono font-semibold text-ink">
                  {attempt.score}/{attempt.total}
                </span>
              </div>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  );
}

function TheoryCard({
  question,
  index,
  value,
  reveal,
  allowReveal,
  score,
  disabled,
  onChange,
  onReveal,
  onScore,
}: {
  question: StudyBuddyTheory;
  index: number;
  value: string;
  reveal: boolean;
  allowReveal: boolean;
  score: number | undefined;
  disabled: boolean;
  onChange: (value: string) => void;
  onReveal: () => void;
  onScore: (score: number) => void;
}) {
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 flex-1 text-sm font-medium leading-relaxed text-ink">
          <span className="mr-1.5 font-mono text-[11px] text-dim">Q{index}.</span>
          {question.question}
        </p>
        <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-[10px] text-dim">
          {question.marks} marks
        </span>
      </div>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        rows={4}
        placeholder="Write your answer…"
        aria-label={`Answer for question ${index}`}
        className="mt-3 w-full resize-y rounded-xl border border-line bg-elevated px-3 py-2 text-xs leading-relaxed text-ink outline-none placeholder:text-dim focus:border-lime/50 disabled:opacity-70"
      />
      {!reveal ? (
        allowReveal ? (
          <button
            type="button"
            onClick={onReveal}
            className="mt-2 text-[11px] text-sky hover:underline"
          >
            Reveal model answer and self-assess
          </button>
        ) : (
          <p className="mt-2 text-[10px] text-dim">
            Model answer unlocks after you submit the paper.
          </p>
        )
      ) : (
        <div className="mt-3 rounded-xl border border-line/70 bg-surface p-3">
          <p className="text-[10px] uppercase tracking-wider text-dim">
            Model answer
          </p>
          <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-muted">
            {question.answer}
          </p>
          {question.keywords.length ? (
            <p className="mt-2 text-[10px] text-dim">
              Key ideas: {question.keywords.join(" · ")}
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] text-dim">Self-score</span>
            {Array.from({ length: question.marks + 1 }, (_, value) => (
              <button
                key={value}
                type="button"
                onClick={() => onScore(value)}
                aria-pressed={score === value}
                className={cx(
                  "size-7 rounded-lg border font-mono text-xs transition",
                  score === value
                    ? "border-lime/50 bg-lime/10 text-lime"
                    : "border-line text-dim hover:bg-elevated hover:text-ink",
                )}
              >
                {value}
              </button>
            ))}
            {score === undefined ? (
              <span className="ml-1 text-[10px] text-amber">
                Pick a score to include this answer
              </span>
            ) : null}
          </div>
        </div>
      )}
    </Card>
  );
}
