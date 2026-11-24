import { ArrowRight, CalendarClock, GraduationCap } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { getReduceMotion } from "../lib/a11y";
import { clockTime, shortDate } from "../lib/format";
import type { Exam } from "../lib/types";
import { useDocumentVisible } from "../lib/useDocumentVisible";
import { cx } from "./ui";

const TODAY_PEEK_MS = 12_000;
const EXAM_PEEK_MS = 8_000;
const EXAM_SELECT_TICK_MS = 15_000;

function examEndMs(exam: Exam): number | null {
  if (!exam.starts_at) return null;
  const start = new Date(exam.starts_at).getTime();
  if (Number.isNaN(start)) return null;
  if (!exam.ends_at) return start;
  const end = new Date(exam.ends_at).getTime();
  return Number.isNaN(end) ? start : end;
}

export function nextExamFor(
  exams: Exam[] | undefined,
  now: number,
): Exam | null {
  const sorted = (exams ?? [])
    .filter((exam) => exam.starts_at)
    .slice()
    .sort(
      (left, right) =>
        new Date(left.starts_at ?? 0).getTime() -
        new Date(right.starts_at ?? 0).getTime(),
    );
  return (
    sorted.find((exam) => {
      const end = examEndMs(exam);
      return end !== null && end >= now;
    }) ?? null
  );
}

export function countdownParts(
  target: string | null,
  now: number,
): { text: string; seconds: number | null; caption: string } {
  if (!target) return { text: "—", seconds: null, caption: "" };
  const diff = new Date(target).getTime() - now;
  if (Number.isNaN(diff)) return { text: "—", seconds: null, caption: "" };
  if (diff <= 0) return { text: "Now", seconds: null, caption: "in progress" };
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (days > 0) {
    return {
      text: `${days}d ${hours}h ${minutes}m`,
      seconds,
      caption: "to start",
    };
  }
  if (hours > 0) {
    return {
      text: `${hours}h ${minutes}m`,
      seconds,
      caption: "to start",
    };
  }
  return { text: `${minutes}m`, seconds, caption: "to start" };
}

export function ExamCountdownValue({
  startsAt,
  now,
  className,
  secondsClassName,
}: {
  startsAt: string | null;
  now: number;
  className?: string;
  secondsClassName?: string;
}) {
  const { text, seconds } = countdownParts(startsAt, now);
  return (
    <span
      className={cx(
        "inline-flex items-baseline gap-1 font-mono tabular-nums",
        className,
      )}
    >
      <span>{text}</span>
      {seconds !== null ? (
        <span className={cx("font-medium", secondsClassName)}>
          {String(seconds).padStart(2, "0")}s
        </span>
      ) : null}
    </span>
  );
}

export function examWhen(startsAt: string | null): string {
  if (!startsAt) return "Time TBA";
  return `${shortDate(startsAt)} · ${clockTime(startsAt)}`;
}

function reducedMotionSetting(): boolean {
  if (typeof window === "undefined") return false;
  if (getReduceMotion()) return true;
  if (document.documentElement.dataset.reduceMotion === "true") return true;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

export function useNextExamPeek(exams: Exam[] | undefined) {
  const visible = useDocumentVisible();
  const [now, setNow] = useState(() => Date.now());
  const [phase, setPhase] = useState<"today" | "exam">("today");
  const [manual, setManual] = useState<"today" | "exam" | null>(null);
  const [held, setHeld] = useState(false);
  const [reduced, setReduced] = useState(reducedMotionSetting);

  useEffect(() => {
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!media) return;
    const update = () => setReduced(reducedMotionSetting());
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);

  const nextExam = useMemo(
    () => nextExamFor(exams, now),
    [exams, now],
  );
  const hasExam = Boolean(nextExam);

  useEffect(() => {
    if (!hasExam || !visible) return;
    const timer = window.setInterval(
      () => setNow(Date.now()),
      EXAM_SELECT_TICK_MS,
    );
    return () => window.clearInterval(timer);
  }, [hasExam, visible]);

  useEffect(() => {
    if (hasExam) return;
    setPhase("today");
    setManual(null);
  }, [hasExam]);

  useEffect(() => {
    if (!nextExam || manual || held || reduced || !visible) return;
    const delay = phase === "today" ? TODAY_PEEK_MS : EXAM_PEEK_MS;
    const timer = window.setTimeout(() => {
      setPhase((current) => (current === "today" ? "exam" : "today"));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [nextExam, phase, manual, held, reduced, visible]);

  const select = useCallback((view: "today" | "exam") => {
    setManual(view);
  }, []);

  const holdHandlers = useMemo(
    () => ({
      onPointerEnter: () => setHeld(true),
      onPointerLeave: () => setHeld(false),
      onFocusCapture: () => setHeld(true),
      onBlurCapture: (event: React.FocusEvent<HTMLElement>) => {
        const next = event.relatedTarget as Node | null;
        if (!next || !event.currentTarget.contains(next)) setHeld(false);
      },
    }),
    [],
  );

  const showExam = hasExam && (manual ?? phase) === "exam";
  return { nextExam, showExam, select, holdHandlers, reduced };
}

export function NextExamCountdown({ startsAt }: { startsAt: string | null }) {
  const visible = useDocumentVisible();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!visible) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [startsAt, visible]);

  const { caption } = countdownParts(startsAt, now);
  return (
    <>
      <ExamCountdownValue
        startsAt={startsAt}
        now={now}
        className="text-lg font-semibold normal-case leading-none tracking-normal text-amber"
        secondsClassName="hidden text-xs normal-case tracking-normal text-amber sm:inline"
      />
      <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-dim">
        {caption}
      </span>
    </>
  );
}

