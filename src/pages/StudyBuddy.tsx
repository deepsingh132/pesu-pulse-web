import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Check,
  ClipboardCheck,
  Clock3,
  FileText,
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
  EmptyState,
  ErrorState,
  Skeleton,
  Toggle,
  cx,
} from "../components/ui";
import { InlineCodeText, QuestionText } from "../components/QuestionText";
import { ApiError, api } from "../lib/api";
import {
  answeredTheoryCount,
  applyTheoryGradeResults,
  buildTheoryGradeRequest,
  theoryFeedbackMap,
} from "../lib/theoryGrading";
import type {
  StudyBuddyGradeResponse,
  StudyBuddyGradingStatus,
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

function formatAttemptDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function StepHeading({ step, label }: { step: number; label: string }) {
  return (
    <p className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-dim">
      <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-lime/15 font-mono text-[9px] text-lime">
        {step}
      </span>
      {label}
    </p>
  );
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
        <QuestionText
          text={question.question}
          prefix={
            <span className="mr-1.5 font-mono text-[11px] text-dim">
              Q{index}.
            </span>
          }
          className="min-w-0 flex-1 text-sm font-medium leading-relaxed text-ink"
        />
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
              <InlineCodeText text={option} className="min-w-0" />
            </button>
          );
        })}
      </div>
      {reveal ? (
        <p className={cx("mt-2 text-[11px]", correct ? "text-lime" : "text-danger")}>
          {correct ? (
            "Correct."
          ) : (
            <>
              {selected === undefined
                ? "Unanswered. Correct answer: "
                : "Correct answer: "}
              <InlineCodeText
                text={question.options[question.correct_index]}
              />
            </>
          )}
        </p>
      ) : null}
      {reveal && question.explanation ? (
        <div className="mt-2 rounded-lg border border-line/70 bg-elevated/40 px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-dim">
            Explanation
          </p>
          <QuestionText
            text={question.explanation}
            className="mt-1 text-[11px] leading-relaxed text-muted"
          />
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
  const [aiGrading, setAiGrading] = useState(false);
  const [aiGrade, setAiGrade] = useState<StudyBuddyGradeResponse | null>(null);
  const [aiGradeError, setAiGradeError] = useState<string | null>(null);
  const [theoryFeedback, setTheoryFeedback] = useState<Record<string, string>>({});
  const savedRef = useRef(false);
  const gradingStatus = useApi<StudyBuddyGradingStatus>(
    paper && submitted ? "/study-buddy/grading/status" : null,
  );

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
  const theoryAnswered = useMemo(
    () => (paper ? answeredTheoryCount(paper.theory, theoryAnswers) : 0),
    [paper, theoryAnswers],
  );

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
    setAiGrade(null);
    setAiGradeError(null);
    setTheoryFeedback({});
    setSubmitted(true);
  }, [paper, submitted, theoryAnswers]);

  async function gradeTheory() {
    if (!paper || !submitted || aiGrading) return;
    if (answeredTheoryCount(paper.theory, theoryAnswers) === 0) return;
    setAiGrading(true);
    setAiGradeError(null);
    try {
      const result = await api.post<StudyBuddyGradeResponse>(
        "/study-buddy/theory/grade",
        buildTheoryGradeRequest(paper, theoryAnswers),
      );
      setAiGrade(result);
      setTheoryScores((previous) =>
        applyTheoryGradeResults(result.results, previous),
      );
      setTheoryFeedback(theoryFeedbackMap(result.results));
    } catch (err) {
      setAiGradeError(
        err instanceof ApiError
          ? err.message
          : "AI grading busy — self-assess or use your own key.",
      );
    } finally {
      setAiGrading(false);
    }
  }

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
      setAiGrade(null);
      setAiGradeError(null);
      setTheoryFeedback({});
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
    setAiGrade(null);
    setAiGradeError(null);
    setTheoryFeedback({});
  }

  if (loading && !data) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-4 w-14" />
          <Skeleton className="h-9 w-64 max-w-full" />
          <Skeleton className="h-4 w-full max-w-md" />
        </div>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]">
          <Skeleton className="h-[520px] w-full" />
          <div className="space-y-4">
            <Skeleton className="h-56 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        </div>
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
    const grading = gradingStatus.data;
    const aiConfigured =
      Boolean(aiGrade) || (grading ? grading.configured : true);
    const aiByok = aiGrade ? aiGrade.byok : Boolean(grading?.byok);
    const aiUnlimited = aiGrade
      ? aiGrade.unlimited
      : Boolean(grading?.unlimited);
    const aiRemaining = aiGrade
      ? aiGrade.remaining
      : grading?.remaining ?? null;
    const aiDailyLimit = aiGrade?.daily_limit ?? grading?.daily_limit ?? 4;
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
                ? ` · ${paper.source_counts.portal_mcqs} course MCQs`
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
              MCQs are graded automatically. Theory starts with a self-assessment
              keyword suggestion; optional AI grading adds per-question marks and
              feedback that you can still adjust.
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky/25 bg-sky/5 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-ink">
                  <Sparkles className="size-3.5 text-sky" aria-hidden="true" />
                  AI theory grading
                  {aiGrade?.cached ? (
                    <Badge tone="muted">Cached · no quota used</Badge>
                  ) : null}
                  {aiByok ? <Badge tone="lime">Your key · unlimited</Badge> : null}
                </p>
                <p className="mt-1 text-[10px] leading-[14px] text-dim">
                  {aiGrade
                    ? `Graded ${aiGrade.graded_count} answered question${
                        aiGrade.graded_count === 1 ? "" : "s"
                      }${
                        aiGrade.skipped_empty
                          ? ` · ${aiGrade.skipped_empty} empty left for self-assessment`
                          : ""
                      }. Feedback appears under each model answer; adjust any self-score if needed.`
                    : !aiConfigured
                      ? "AI grading is not configured on this server. Self-assess, or add your own key in Settings → AI Tutor."
                      : theoryAnswered === 0
                        ? "Write at least one long answer before submitting to use AI grading. Empty answers stay for self-assessment."
                        : `Optional: grade ${theoryAnswered} answered question${
                            theoryAnswered === 1 ? "" : "s"
                          } against the model answer${
                            aiUnlimited
                              ? " using your own key."
                              : aiRemaining !== null
                                ? ` · ${aiRemaining} of ${aiDailyLimit} AI-graded papers left today.`
                                : ". Repeated identical answers reuse the cache."
                          }`}
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                loading={aiGrading}
                disabled={aiGrading || theoryAnswered === 0 || !aiConfigured}
                onClick={() => void gradeTheory()}
              >
                <Sparkles className="size-3.5" aria-hidden="true" />
                {aiGrade ? "Grade again with AI" : "Grade theory with AI"}
              </Button>
            </div>
            {aiGradeError ? (
              <p
                role="alert"
                className="mt-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[11px] text-danger"
              >
                {aiGradeError}
              </p>
            ) : null}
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
                feedback={theoryFeedback[question.id]}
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
        <Link
          to="/study"
          className="inline-flex items-center gap-1 text-[11px] text-dim hover:text-ink"
        >
          <ArrowLeft className="size-3" aria-hidden="true" /> Study
        </Link>
        <div className="mt-1 flex flex-wrap items-start justify-between gap-3 sm:items-center">
          <div className="min-w-0">
            <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[30px]">
              ISA-style mock tests
            </h1>
            <p className="mt-1 max-w-2xl text-[13px] leading-5 text-muted">
              A 40-mark ISA built from your decks or AI papers — timed or
              practice.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center rounded-full border border-lime/30 bg-lime/10 px-3 py-1 text-[11px] font-medium text-lime">
            {pattern?.total_marks ?? 40} marks ·{" "}
            {pattern?.duration_minutes ?? 60} min
          </span>
        </div>
      </header>

      <div className="grid grid-cols-3 divide-x divide-line/70 overflow-hidden rounded-2xl border border-line bg-surface lg:hidden">
        <div className="min-w-0 px-3 py-3">
          <p className="text-[10px] font-medium uppercase tracking-wider text-dim">
            Total
          </p>
          <p className="mt-1 flex items-baseline gap-1 font-mono text-xl font-semibold text-ink">
            {pattern?.total_marks ?? 40}
            <span className="text-[10px] font-normal text-dim">marks</span>
          </p>
        </div>
        <div className="min-w-0 px-3 py-3">
          <p className="text-[10px] font-medium uppercase tracking-wider text-dim">
            MCQs
          </p>
          <p className="mt-1 flex items-baseline gap-1.5 font-mono text-xl font-semibold text-lime">
            {pattern?.mcq.total ?? 24}
            <span className="text-[10px] font-normal text-dim">60%</span>
          </p>
        </div>
        <div className="min-w-0 px-3 py-3">
          <p className="text-[10px] font-medium uppercase tracking-wider text-dim">
            Long answers
          </p>
          <p className="mt-1 flex items-baseline gap-1.5 font-mono text-xl font-semibold text-sky">
            {pattern?.theory.count ?? 4}
            <span className="text-[10px] font-normal text-dim">40%</span>
          </p>
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          {paperError ? (
            <div
              role="alert"
              className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger"
            >
              {paperError}
            </div>
          ) : null}

          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line/70 px-4 py-4 sm:px-5">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-lime/20 bg-lime/10 text-lime">
                  <BookOpenCheck className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-[15px] font-semibold leading-tight text-ink">
                    Build a paper
                  </h2>
                  <p className="mt-1 break-words text-xs leading-relaxed text-muted">
                    Pick a subject and ISA, then build from your decks or choose
                    an AI mock paper.
                  </p>
                </div>
              </div>
              <span className="shrink-0 pt-1 text-[11px] text-dim">
                3 quick steps
              </span>
            </div>

            {subjects.length === 0 ? (
              <EmptyState
                title="No cards or mock papers yet"
                body="Import Anki/CSV decks or an AI bundle in Study first — or generate mock ISA papers only as isa_papers.json and import that."
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Link to="/study">
                      <Button>Open Study</Button>
                    </Link>
                    <Link to="/study/anki-prompt?mode=papers">
                      <Button variant="secondary">
                        <Sparkles className="size-3.5" aria-hidden="true" /> Mock
                        ISA papers only
                      </Button>
                    </Link>
                  </div>
                }
              />
            ) : (
              <div className="space-y-5 p-4 sm:p-5">
                <div>
                  <StepHeading step={1} label="Subject" />
                  <div className="grid gap-2 sm:grid-cols-2">
                    {subjects.map((item, index) => {
                      const active =
                        subject?.subject_id === item.subject_id &&
                        subject?.subject_code === item.subject_code;
                      const spanLast =
                        subjects.length % 2 === 1 &&
                        index === subjects.length - 1
                          ? "sm:col-span-2"
                          : "";
                      return (
                        <button
                          key={`${item.subject_id}-${item.subject_code}`}
                          type="button"
                          onClick={() => {
                            setSubject(item);
                            setSelectedPaperId(null);
                          }}
                          className={cx(
                            "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition",
                            spanLast,
                            active
                              ? "border-lime/50 bg-lime/10"
                              : "border-line/70 bg-surface hover:bg-elevated",
                          )}
                          aria-pressed={active}
                        >
                          <span
                            className={cx(
                              "flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated",
                              active ? "text-lime" : "text-muted",
                            )}
                          >
                            <Layers className="size-4" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-medium text-ink">
                              {item.subject_title ||
                                item.subject_code ||
                                "Untitled subject"}
                            </span>
                            <span className="mt-0.5 block truncate text-[11px] text-dim">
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
                            </span>
                          </span>
                          {active ? (
                            <Check
                              className="size-4 shrink-0 text-lime"
                              aria-hidden="true"
                            />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <StepHeading step={2} label="ISA & Mode" />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="mb-1.5 text-[10px] font-medium text-dim">
                        ISA
                      </p>
                      <div
                        className="grid grid-cols-2 gap-2"
                        role="radiogroup"
                        aria-label="ISA"
                      >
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
                              "rounded-xl border px-3 py-2.5 text-left text-xs transition",
                              isa === value
                                ? "border-sky/50 bg-sky/10 text-ink"
                                : "border-line/70 text-muted hover:bg-elevated",
                            )}
                          >
                            <span className="block font-semibold">
                              ISA {value}
                            </span>
                            <span className="mt-0.5 block text-[10px] text-dim">
                              {value === 1 ? "Units 1–2" : "Units 3–4"}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="mb-1.5 text-[10px] font-medium text-dim">
                        Mode
                      </p>
                      <div
                        className="grid grid-cols-2 gap-2"
                        role="radiogroup"
                        aria-label="Mode"
                      >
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
                              "rounded-xl border px-3 py-2.5 text-left text-xs transition",
                              mode === value
                                ? "border-lime/50 bg-lime/10 text-ink"
                                : "border-line/70 text-muted hover:bg-elevated",
                            )}
                          >
                            <span className="block font-semibold">
                              {label}
                            </span>
                            <span className="mt-0.5 block text-[10px] text-dim">
                              {hint}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <StepHeading step={3} label="Paper source" />
                  {!subject ? (
                    <p className="rounded-xl border border-dashed border-line px-3 py-3 text-[11px] text-dim">
                      Pick a subject above to choose a paper source.
                    </p>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setSelectedPaperId(null)}
                        aria-pressed={selectedPaperId === null}
                        className={cx(
                          "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition",
                          selectedPaperId === null
                            ? "border-lime/50 bg-lime/10"
                            : "border-line/70 bg-surface hover:bg-elevated",
                        )}
                      >
                        <span
                          className={cx(
                            "flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated",
                            selectedPaperId === null ? "text-lime" : "text-muted",
                          )}
                        >
                          <Layers className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-semibold text-ink">
                            Build from my decks
                          </span>
                          <span className="mt-0.5 block text-[10px] leading-relaxed text-dim">
                            {subject.mcq_cards} MCQs · {subject.theory_cards}{" "}
                            theory cards
                            {includePortal ? " · portal MCQs optional" : ""}
                          </span>
                        </span>
                        {selectedPaperId === null ? (
                          <Check
                            className="size-4 shrink-0 text-lime"
                            aria-hidden="true"
                          />
                        ) : null}
                      </button>

                      {subjectPapers.length ? (
                        subjectPapers.map((item) => {
                          const selected = selectedPaperId === item.id;
                          const baseTitle = item.title || "AI mock paper";
                          const title = /(^|\s)set\s/i.test(baseTitle)
                            ? baseTitle
                            : `${baseTitle} · Set ${item.set}`;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setSelectedPaperId(item.id)}
                              aria-pressed={selected}
                              className={cx(
                                "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition",
                                selected
                                  ? "border-sky/50 bg-sky/10"
                                  : "border-line/70 bg-surface hover:bg-elevated",
                              )}
                            >
                              <span
                                className={cx(
                                  "flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated",
                                  selected ? "text-sky" : "text-muted",
                                )}
                              >
                                <Sparkles
                                  className="size-4"
                                  aria-hidden="true"
                                />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-xs font-semibold text-ink">
                                  {title}
                                </span>
                                <span className="mt-0.5 block text-[10px] leading-relaxed text-dim">
                                  Set {item.set} · ISA {item.isa} ·{" "}
                                  {item.question_count} questions ·{" "}
                                  {item.total_marks} marks ·{" "}
                                  {item.duration_minutes} min
                                </span>
                              </span>
                              {selected ? (
                                <Check
                                  className="size-4 shrink-0 text-sky"
                                  aria-hidden="true"
                                />
                              ) : null}
                            </button>
                          );
                        })
                      ) : (
                        <div className="flex items-center gap-3 rounded-xl border border-dashed border-line bg-surface px-3 py-2.5 text-left">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-sky">
                            <Sparkles className="size-4" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs font-semibold text-ink">
                              AI mock paper
                            </span>
                            <span className="mt-0.5 block text-[10px] leading-relaxed text-dim">
                              None imported for this subject yet — add an
                              isa_papers.json bundle in Study.
                            </span>
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                  {subject && subjectPapers.length ? (
                    <p className="mt-1.5 text-[10px] leading-relaxed text-dim">
                      Imported AI mock papers sit beside the deck-generated
                      paper. They include explanations for MCQs and model
                      answers for long questions.
                    </p>
                  ) : null}
                </div>

                {subject ? (
                  <p className="text-[11px] leading-relaxed text-dim">
                    {selectedPaperId !== null
                      ? "This AI mock paper is complete: 16 × 1-mark MCQs, 4 × 2-mark MCQs and 4 × 4-mark long answers, for 40 marks in 60 minutes. Portal MCQs are not mixed into imported papers."
                      : subject.ready
                        ? "Enough deck material is available. Course MCQs can add more Section A/B questions if available."
                        : `Your decks have ${subject.mcq_cards} MCQ and ${subject.theory_cards} theory cards. Add a deck or keep portal MCQs enabled if a paper is short.${
                            subjectPapers.length
                              ? " You can also pick an imported AI mock paper above."
                              : ""
                          }`}
                  </p>
                ) : null}

                {selectedPaperId === null ? (
                  <div className="rounded-xl border border-line/60 bg-surface px-1">
                    <Toggle
                      checked={includePortal}
                      onChange={setIncludePortal}
                      label="Include course MCQs"
                      description="Sync the structured PESU Academy MCQ sets for the selected ISA units, mix them into the paper and save them as a playable deck in Pulse Duel. Your decks still supply the long answers."
                    />
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-2">
                  <Link to="/study">
                    <Button variant="secondary">
                      <Layers className="size-3.5" aria-hidden="true" /> Import
                      or manage decks
                    </Button>
                  </Link>
                  <Button
                    onClick={() => void generate()}
                    loading={generating}
                    disabled={!subject}
                  >
                    {selectedPaperId !== null
                      ? "Start mock paper"
                      : "Generate paper"}{" "}
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Button>
                </div>
                <p className="text-[10px] leading-relaxed text-dim">
                  Import an Anki .apkg, CSV/TSV deck or a combined AI bundle ZIP
                  (cards.csv + media/ + isa_papers.json) in Study. A standalone
                  isa_papers.json also imports; mock papers are then selectable
                  here.{" "}
                  <Link
                    to="/study/anki-prompt?mode=papers"
                    className="text-sky hover:underline"
                  >
                    Create mock ISA papers only
                  </Link>
                </p>
              </div>
            )}
          </Card>
        </div>

        <aside className="min-w-0 space-y-4">
          <Card className="overflow-hidden">
            <div className="flex items-start gap-3 border-b border-line/70 px-4 py-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-sky/20 bg-sky/10 text-sky">
                <FileText className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold leading-tight text-ink">
                  ISA blueprint
                </h2>
                <p className="mt-0.5 text-[11px] text-muted">
                  {pattern?.total_marks ?? 40} marks ·{" "}
                  {pattern?.duration_minutes ?? 60} minutes
                </p>
              </div>
            </div>
            <div className="space-y-4 p-4">
              <div
                className="flex h-1.5 gap-1 overflow-hidden rounded-full"
                aria-hidden="true"
              >
                <span
                  className="h-full rounded-full bg-lime"
                  style={{
                    flexGrow: pattern?.mcq.one_mark.total ?? 16,
                    flexBasis: 0,
                  }}
                />
                <span
                  className="h-full rounded-full bg-sky"
                  style={{
                    flexGrow: pattern?.mcq.two_mark.total ?? 8,
                    flexBasis: 0,
                  }}
                />
                <span
                  className="h-full rounded-full bg-amber"
                  style={{
                    flexGrow: pattern?.theory.total ?? 16,
                    flexBasis: 0,
                  }}
                />
              </div>
              <ul className="space-y-3">
                <li className="flex items-start gap-2.5">
                  <span
                    className="mt-1 size-1.5 shrink-0 rounded-full bg-lime"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-ink">
                      <span className="sm:hidden">A · 1-mark MCQs</span>
                      <span className="hidden sm:inline">
                        Section A · 1-mark MCQs
                      </span>
                    </p>
                    <p className="mt-0.5 text-[10px] text-dim">
                      {pattern?.mcq.one_mark.count ?? 16} questions × 1 mark
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-lime">
                    {pattern?.mcq.one_mark.total ?? 16} marks
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span
                    className="mt-1 size-1.5 shrink-0 rounded-full bg-sky"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-ink">
                      <span className="sm:hidden">B · 2-mark MCQs</span>
                      <span className="hidden sm:inline">
                        Section B · 2-mark MCQs
                      </span>
                    </p>
                    <p className="mt-0.5 text-[10px] text-dim">
                      {pattern?.mcq.two_mark.count ?? 4} questions × 2 marks
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-sky">
                    {pattern?.mcq.two_mark.total ?? 8} marks
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span
                    className="mt-1 size-1.5 shrink-0 rounded-full bg-amber"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-ink">
                      <span className="sm:hidden">C · Long answers</span>
                      <span className="hidden sm:inline">
                        Section C · Long answers
                      </span>
                    </p>
                    <p className="mt-0.5 text-[10px] text-dim">
                      {pattern?.theory.count ?? 4} questions ×{" "}
                      {pattern?.theory.marks ?? 4} marks
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-amber">
                    {pattern?.theory.total ?? 16} marks
                  </span>
                </li>
              </ul>
              <p className="border-t border-line/60 pt-3 text-[11px] leading-relaxed text-dim">
                MCQs auto-grade; long answers use a model-answer keyword check
                with self-scoring. Pass line is 40%.
              </p>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line/70 px-4 py-4">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-muted">
                  <Layers className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-[15px] font-semibold leading-tight text-ink">
                    Recent attempts
                  </h2>
                  <p className="mt-0.5 text-[11px] text-muted">
                    Saved on this device
                  </p>
                </div>
              </div>
              <Badge tone="muted" className="shrink-0">
                {attempts.length} saved
              </Badge>
            </div>
            {attempts.length ? (
              <div className="divide-y divide-line/60">
                {attempts.map((attempt) => {
                  const ratio =
                    attempt.total > 0 ? attempt.score / attempt.total : 0;
                  return (
                    <div
                      key={`${attempt.at}-${attempt.isa}`}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">
                          {attempt.subject} · ISA {attempt.isa}
                        </p>
                        <p className="mt-0.5 text-[10px] text-dim">
                          {formatAttemptDate(attempt.at)} ·{" "}
                          {attempt.mode === "mock"
                            ? `Mock ISA · ${pattern?.duration_minutes ?? 60} min`
                            : "Practice"}
                        </p>
                      </div>
                      <span
                        className={cx(
                          "shrink-0 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold",
                          ratio >= 0.75
                            ? "border-lime/30 bg-lime/10 text-lime"
                            : ratio >= 0.5
                              ? "border-amber/30 bg-amber/10 text-amber"
                              : "border-danger/30 bg-danger/10 text-danger",
                        )}
                      >
                        {attempt.score}/{attempt.total}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="px-4 py-5 text-xs leading-relaxed text-muted">
                No attempts yet. Generate a paper to see your scores here.
              </p>
            )}
          </Card>
        </aside>
      </div>

      <p className="text-[11px] leading-relaxed text-dim">
        Your imported decks and AI mock papers stay private to your account.
      </p>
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
  feedback,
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
  feedback?: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onReveal: () => void;
  onScore: (score: number) => void;
}) {
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <QuestionText
          text={question.question}
          prefix={
            <span className="mr-1.5 font-mono text-[11px] text-dim">
              Q{index}.
            </span>
          }
          className="min-w-0 flex-1 text-sm font-medium leading-relaxed text-ink"
        />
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
          <QuestionText
            text={question.answer}
            className="mt-1 text-[11px] leading-relaxed text-muted"
          />
          {question.keywords.length ? (
            <p className="mt-2 text-[10px] text-dim">
              Key ideas: {question.keywords.join(" · ")}
            </p>
          ) : null}
          {feedback ? (
            <div className="mt-3 rounded-lg border border-sky/30 bg-sky/10 px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-sky">
                AI feedback
              </p>
              <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-ink">
                {feedback}
              </p>
            </div>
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
