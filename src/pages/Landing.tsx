import { Activity } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";

import {
  LANDING_DEMO_CAPTIONS_URL,
  LANDING_DEMO_VIDEO_URL,
  LANDING_DESCRIPTION,
  LANDING_FAQ,
  LANDING_TITLE,
  LANDING_URL,
} from "../lib/landingContent";

const primaryButton =
  "inline-flex w-full items-center justify-center rounded-[10px] bg-lime px-5 py-[13px] text-[13px] font-semibold leading-5 text-on-primary transition hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime lg:w-auto lg:px-[22px] lg:py-[14px] lg:text-sm";
const secondaryButton =
  "inline-flex w-full items-center justify-center rounded-[10px] border border-line bg-surface px-5 py-[13px] text-[13px] font-semibold leading-5 text-ink transition hover:bg-elevated focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime lg:w-auto lg:px-[22px] lg:py-[14px] lg:text-sm";
const sectionHeading =
  "text-[28px] font-semibold leading-[34px] tracking-[-0.02em] text-ink lg:text-[34px] lg:leading-[42px]";
const sectionBody =
  "text-[13px] leading-[21px] text-muted lg:text-sm lg:leading-[23px]";

const coverageItems = [
  ["Today", "Next class, schedule and deadlines"],
  ["Attendance", "Bunk math and targets"],
  ["Results", "Grade planner and scholarships"],
  ["Study", "PDFs, flashcards and AI Tutor"],
  ["Section", "Chat, notices and clubs"],
] as const;

function Brand() {
  return (
    <Link
      to="/"
      className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
      aria-label="PESU Pulse home"
    >
      <span className="flex size-[30px] items-center justify-center rounded-[9px] bg-lime text-on-primary lg:size-[34px] lg:rounded-[10px]">
        <Activity className="size-[18px] lg:size-5" strokeWidth={2.4} aria-hidden="true" />
      </span>
      <span className="leading-none">
        <span className="block text-sm font-semibold leading-[18px] text-ink lg:text-base lg:leading-5">
          PESU Pulse
        </span>
        <span className="mt-0.5 block text-[8px] font-semibold uppercase leading-[10px] tracking-[0.11em] text-muted lg:mt-0.5 lg:text-[9px] lg:leading-[11px]">
          Your class, in sync
        </span>
      </span>
    </Link>
  );
}

function Pill({
  children,
  tone = "muted",
}: {
  children: ReactNode;
  tone?: "lime" | "amber" | "sky" | "muted";
}) {
  const toneClass = {
    lime: "text-lime",
    amber: "text-amber",
    sky: "text-sky",
    muted: "text-muted",
  }[tone];
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border border-line bg-elevated px-2 py-1 text-[9px] font-semibold leading-[13px] lg:px-2.5 lg:text-[10px] lg:leading-[14px] ${toneClass}`}
    >
      {children}
    </span>
  );
}

function BulletList({ items }: { items: readonly string[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5">
          <span
            aria-hidden="true"
            className="mt-[7px] size-1 shrink-0 rounded-full bg-lime lg:mt-[8px]"
          />
          <span className="text-xs leading-[19px] text-muted lg:text-[13px] lg:leading-[21px]">
            {item}
          </span>
        </li>
      ))}
    </ul>
  );
}

function InfoCard({
  title,
  lines,
  className = "",
}: {
  title: string;
  lines: readonly string[];
  className?: string;
}) {
  return (
    <div
      className={`rounded-[14px] border border-line bg-elevated p-3.5 lg:p-4 ${className}`}
    >
      <p className="text-[11px] font-semibold leading-4 text-ink lg:text-xs lg:leading-[17px]">
        {title}
      </p>
      <ul className="mt-2 space-y-2 lg:mt-2.5">
        {lines.map((line) => (
          <li key={line} className="flex items-start gap-2 text-[10px] leading-4 text-muted lg:text-[11px]">
            <span
              aria-hidden="true"
              className="mt-[6px] size-1 shrink-0 rounded-full bg-lime"
            />
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function LandingPage() {
  useEffect(() => {
    document.title = LANDING_TITLE;
    const setAttr = (selector: string, attr: string, value: string) => {
      const node = document.head.querySelector(selector);
      if (node) node.setAttribute(attr, value);
    };
    setAttr('meta[name="description"]', "content", LANDING_DESCRIPTION);
    setAttr('link[rel="canonical"]', "href", LANDING_URL);
    setAttr('meta[property="og:title"]', "content", LANDING_TITLE);
    setAttr('meta[property="og:description"]', "content", LANDING_DESCRIPTION);
    setAttr('meta[property="og:url"]', "content", LANDING_URL);
    setAttr('meta[name="twitter:title"]', "content", LANDING_TITLE);
    setAttr('meta[name="twitter:description"]', "content", LANDING_DESCRIPTION);
  }, []);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto w-full max-w-[1180px] px-5 sm:px-8 lg:px-0">
        <header className="flex items-center justify-between gap-4 border-b border-line/80 py-4 lg:py-[22px]">
          <Brand />
          <nav aria-label="Landing page sections" className="hidden items-center gap-6 lg:flex">
            {[
              ["Features", "#features"],
              ["Demo", "#demo"],
              ["Planner", "#planner"],
              ["Study", "#study"],
              ["Privacy", "#privacy"],
              ["FAQ", "#faq"],
            ].map(([label, href]) => (
              <a
                key={href}
                href={href}
                className="text-xs font-medium leading-[18px] text-muted transition hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
              >
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2.5 lg:gap-4">
            <Link
              to="/login"
              className="inline-flex rounded-lg text-[11px] font-medium leading-4 text-ink transition hover:text-lime focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime lg:text-xs"
            >
              Sign in
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center justify-center rounded-[10px] bg-lime px-3 py-2 text-[11px] font-semibold leading-4 text-on-primary transition hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime lg:px-4 lg:py-[9px] lg:text-xs"
            >
              Open app
            </Link>
          </div>
        </header>

        <main>
          <section
            aria-labelledby="hero-heading"
            className="flex flex-col gap-6 pb-10 pt-9 lg:flex-row lg:items-center lg:justify-between lg:gap-10 lg:pb-[76px] lg:pt-[72px]"
          >
            <div className="max-w-[620px]">
              <p className="text-xs font-semibold leading-[17px] text-lime lg:text-[13px] lg:leading-[18px]">
                For PES University students
              </p>
              <h1
                id="hero-heading"
                className="mt-4 text-[38px] font-semibold leading-[42px] tracking-[-0.032em] text-ink lg:mt-[18px] lg:text-[60px] lg:leading-[64px] lg:tracking-[-0.037em]"
              >
                Your whole semester, on one pulse.
              </h1>
              <p className="mt-4 max-w-[550px] text-sm leading-[23px] text-muted lg:mt-[22px] lg:text-[17px] lg:leading-[27px]">
                PESU Pulse brings your timetable, results and scholarship
                planner, attendance, study tools and section into one calm
                daily brief.
              </p>
              <div className="mt-5 flex flex-col gap-2.5 lg:mt-6 lg:flex-row lg:items-center lg:gap-3">
                <Link to="/login" className={primaryButton}>
                  Open PESU Pulse
                </Link>
                <a href="#features" className={secondaryButton}>
                  See what&apos;s inside
                </a>
              </div>
              <p className="mt-4 text-[10px] leading-[14px] text-dim lg:mt-[18px] lg:text-[11px] lg:leading-4">
                Unofficial student project · No ads or tracker SDKs
              </p>
            </div>

            <div
              aria-label="Today at a glance preview"
              className="w-full rounded-[20px] border border-line bg-surface p-5 lg:w-[520px] lg:shrink-0 lg:p-[26px]"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] font-medium leading-4 text-muted lg:text-xs lg:leading-[17px]">
                  Today at a glance
                </p>
                <Pill tone="lime">Synced just now</Pill>
              </div>
              <p className="mt-3 text-[40px] font-semibold leading-[44px] tracking-[-0.025em] text-lime lg:mt-4 lg:text-[52px] lg:leading-[56px]">
                12:00 PM
              </p>
              <p className="mt-1.5 text-xs font-medium leading-[18px] text-ink lg:mt-2 lg:text-[13px] lg:leading-[19px]">
                Next: Programming with Python · Room PR-210
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2.5 lg:mt-[18px]">
                {[
                  ["Attendance", "89.5%", "Can miss 44 classes", "lime"],
                  ["Projected SGPA", "8.72", "CNR Rao range", "sky"],
                  ["Flashcards due", "380", "3-day study streak", "lime"],
                  ["Section", "3 notices", "1 room change today", "lime"],
                ].map(([label, value, note, tone]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-line bg-elevated px-3 py-2.5 lg:px-3.5 lg:py-3"
                  >
                    <p className="text-[9px] font-semibold uppercase leading-3 tracking-[0.05em] text-dim lg:text-[10px]">
                      {label}
                    </p>
                    <p
                      className={`mt-1 text-lg font-semibold leading-6 lg:text-[22px] lg:leading-7 ${
                        tone === "sky" ? "text-sky" : "text-lime"
                      }`}
                    >
                      {value}
                    </p>
                    <p className="mt-0.5 text-[9px] leading-[13px] text-muted lg:text-[10px] lg:leading-[14px]">
                      {note}
                    </p>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[9px] leading-[13px] text-dim lg:mt-3.5 lg:text-[10px] lg:leading-[14px]">
                One brief for classes, marks, cards and your section.
              </p>
            </div>
          </section>

          <section aria-label="Coverage" className="grid gap-2.5 border-y border-line/70 py-[18px] lg:grid-cols-5 lg:gap-6 lg:py-[22px]">
            {coverageItems.map(([title, detail]) => (
              <div key={title} className="flex items-center justify-between gap-3 lg:block">
                <p className="text-xs font-semibold leading-[17px] text-ink lg:text-[13px] lg:leading-[18px]">
                  {title}
                </p>
                <p className="text-right text-[10px] leading-[14px] text-muted lg:mt-[3px] lg:text-left">
                  {detail}
                </p>
              </div>
            ))}
          </section>

          <section
            id="features"
            aria-labelledby="today-heading"
            className="scroll-mt-6 py-9 lg:py-[72px]"
          >
            <div className="max-w-[680px]">
              <h2 id="today-heading" className={sectionHeading}>
                One calm start to the day.
              </h2>
              <p className={`mt-2.5 ${sectionBody}`}>
                Next class, today&apos;s schedule, due assignments, unread
                notices and cards due — already sorted before you open the
                portal.
              </p>
            </div>

            <div className="mt-6 flex flex-col gap-3.5 lg:mt-[30px] lg:flex-row lg:gap-6 lg:rounded-[20px] lg:border lg:border-line lg:bg-surface lg:p-6">
              <div className="min-w-0 flex-1 rounded-[18px] border border-line bg-surface p-[18px] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[10px] font-medium leading-[14px] text-muted lg:text-[11px] lg:leading-4">
                    Today · Wednesday, 16 Dec
                  </p>
                  <p className="text-[9px] leading-[13px] text-dim lg:text-[10px] lg:leading-[14px]">
                    Synced just now
                  </p>
                </div>

                <div className="mt-3 rounded-xl border border-line bg-elevated p-3.5 lg:mt-3.5 lg:p-5">
                  <p className="flex items-center gap-1.5 text-[9px] font-semibold leading-[13px] tracking-[0.04em] text-lime lg:text-[10px] lg:leading-[14px]">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-lime" />
                    NEXT CLASS · 12:00–12:50 PM
                  </p>
                  <div className="mt-2 flex items-start justify-between gap-3 lg:items-center">
                    <h3 className="text-xl font-semibold leading-[25px] tracking-[-0.015em] text-ink lg:text-2xl lg:leading-[30px]">
                      Programming with Python
                    </h3>
                    <span className="hidden shrink-0 text-[11px] font-medium leading-4 text-muted lg:block">
                      Starts in 2h 45m
                    </span>
                  </div>
                  <p className="mt-1.5 text-[10px] leading-[14px] text-muted lg:text-[11px] lg:leading-4">
                    Room PR-210 · Starts in 2h 45m
                  </p>
                  <div className="mt-3 flex gap-5 lg:mt-4 lg:gap-9">
                    {[
                      ["0", "Due"],
                      ["380", "Cards"],
                      ["4", "Unread"],
                      ["2", "Notices"],
                    ].map(([value, label]) => (
                      <div key={label}>
                        <p
                          className={`text-base font-semibold leading-5 lg:text-xl lg:leading-6 ${
                            value === "380" ? "text-lime" : "text-ink"
                          }`}
                        >
                          {value}
                        </p>
                        <p className="text-[8px] leading-[11px] text-dim lg:text-[9px] lg:leading-3">
                          {label}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-3 divide-y divide-line/60 lg:mt-3.5">
                  {[
                    ["12:00", "Programming with Python", "Room PR-210", "Can skip", "lime"],
                    ["13:00", "Software Architecture and Engineering", "Room SA-104", "Can skip", "lime"],
                    ["14:00", "Data Science and Advanced Visualization", "Room DS-302", "Must attend", "amber"],
                  ].map(([time, subject, room, badge, tone]) => (
                    <div key={time} className="flex items-center gap-2 py-3 lg:gap-3">
                      <div className="w-9 shrink-0 lg:w-11">
                        <p className="text-[11px] font-semibold leading-[15px] text-ink lg:text-xs">
                          {time}
                        </p>
                        <p className="text-[9px] leading-3 text-dim lg:text-[10px]">50 min</p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-medium leading-[15px] text-ink lg:text-xs lg:leading-[17px]">
                          {subject}
                        </p>
                        <p className="text-[9px] leading-3 text-dim lg:text-[10px]">{room}</p>
                      </div>
                      <Pill tone={tone as "lime" | "amber"}>{badge}</Pill>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3.5 lg:w-[344px] lg:shrink-0">
                <InfoCard
                  title="Since your last visit"
                  lines={[
                    "2 new notices from your section",
                    "1 room change on today's timetable",
                    "3 assignments due this week",
                  ]}
                />
                <div className="rounded-[14px] border border-line bg-surface p-3.5 lg:bg-elevated lg:p-4">
                  <p className="text-[11px] font-semibold leading-4 text-ink lg:text-xs lg:leading-[17px]">
                    Study
                  </p>
                  <div className="mt-2 flex items-center gap-7 lg:mt-2.5 lg:gap-7">
                    <div>
                      <p className="text-[8px] font-semibold uppercase leading-[11px] tracking-[0.05em] text-dim lg:text-[9px] lg:leading-3">
                        Study streak
                      </p>
                      <p className="mt-1 text-lg font-semibold leading-[22px] text-lime lg:text-[26px] lg:leading-[30px]">
                        3 days
                      </p>
                    </div>
                    <div>
                      <p className="text-[8px] font-semibold uppercase leading-[11px] tracking-[0.05em] text-dim lg:text-[9px] lg:leading-3">
                        Flashcards due
                      </p>
                      <p className="mt-1 text-lg font-semibold leading-[22px] text-ink lg:text-lg lg:leading-6">
                        380 cards
                      </p>
                      <p className="text-[9px] font-semibold leading-[13px] text-lime lg:text-[10px] lg:leading-[14px]">
                        Review due
                      </p>
                    </div>
                  </div>
                </div>
                <InfoCard
                  className="hidden lg:block"
                  title="Next up"
                  lines={[
                    "Programming with Python · 12:00",
                    "Data Structures · 15:00",
                    "ISA 1 · Dec 21, 09:30",
                  ]}
                />
              </div>
            </div>
          </section>

          <section
            id="demo"
            aria-labelledby="demo-heading"
            className="scroll-mt-6 pb-9 lg:pb-[76px]"
          >
            <div className="max-w-[680px]">
              <h2 id="demo-heading" className={sectionHeading}>
                See it in motion.
              </h2>
              <p className={`mt-2.5 ${sectionBody}`}>
                A 57-second tour of PESU Pulse: materials and indexed PDF
                search, flashcards, mock ISA, AI Tutor, Pulse Duels,
                notifications and assignments.
              </p>
            </div>
            <div className="mt-5 rounded-[20px] border border-line bg-surface p-1.5 lg:mt-6 lg:rounded-[24px] lg:p-2">
              <video
                className="aspect-video w-full rounded-[14px] bg-black object-contain lg:rounded-[18px]"
                controls
                playsInline
                preload="metadata"
                poster="/demo-poster.jpg"
                aria-label="PESU Pulse 57-second product demo"
              >
                <source src={LANDING_DEMO_VIDEO_URL} type="video/mp4" />
                Your browser cannot play this video.{" "}
                <a href={LANDING_DEMO_VIDEO_URL}>Download the MP4</a>.
              </video>
            </div>
            <p className="mt-3 text-[10px] leading-[15px] text-dim lg:text-[11px] lg:leading-4">
              57-second product demo · Fictional demo account and synthetic
              course data ·{" "}
              <a
                href={LANDING_DEMO_CAPTIONS_URL}
                target="_blank"
                rel="noreferrer"
                className="text-muted underline decoration-line underline-offset-2 transition hover:text-ink"
              >
                Download captions (.srt)
              </a>
            </p>
          </section>

          <section aria-labelledby="attendance-heading" className="flex flex-col gap-6 pb-9 lg:flex-row lg:items-center lg:gap-20 lg:pb-[76px]">
            <div className="w-full lg:w-[440px] lg:shrink-0">
              <h2 id="attendance-heading" className={sectionHeading}>
                Test the bunk before you take it.
              </h2>
              <p className={`mt-2.5 lg:mt-5 ${sectionBody}`}>
                Set your target, see every subject&apos;s margin and know
                exactly how many classes you can miss before a percentage slips
                below where you want it. Your timetable, room changes and
                exam-day status sit alongside it.
              </p>
              <div className="mt-4 lg:mt-5">
                <BulletList
                  items={[
                    "Overall and per-subject percentages against a target you set",
                    "Bunk simulator, weekly timetable and room changes",
                    "Exam-mode countdown, seating and blocks when published",
                  ]}
                />
              </div>
            </div>

            <div className="min-w-0 flex-1 rounded-[18px] border border-line bg-surface p-[18px] lg:rounded-[20px] lg:p-6">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold leading-[19px] text-ink lg:text-base lg:leading-[22px]">
                  Today&apos;s schedule
                </h3>
                <Pill tone="lime">Target 85%</Pill>
              </div>
              <div className="mt-3 divide-y divide-line/50 border-t border-line/70 lg:mt-3.5">
                {[
                  ["09:00", "Data Science and Advanced Visualization", "83.3% · below target", "Below target", "amber"],
                  ["10:30", "Software Architecture and Engineering", "93.6% · can miss 17", "Can skip", "lime"],
                  ["13:15", "Programming with Python", "86.7% · can miss 4", "Can skip", "lime"],
                  ["14:15", "Programming with Python", "86.7% · can miss 4", "Can skip", "lime"],
                ].map(([time, subject, detail, badge, tone]) => (
                  <div key={`${time}-${subject}`} className="flex items-center gap-2 py-3 lg:gap-3 lg:py-3.5">
                    <div className="w-9 shrink-0 lg:w-11">
                      <p className="text-[11px] font-semibold leading-[15px] text-ink lg:text-xs">
                        {time}
                      </p>
                      <p className="text-[9px] leading-3 text-dim lg:text-[10px]">50 min</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-medium leading-[15px] text-ink lg:text-xs lg:leading-[17px]">
                        {subject}
                      </p>
                      <p className="text-[9px] leading-3 text-dim lg:text-[10px] lg:leading-[14px]">
                        {detail}
                      </p>
                    </div>
                    <Pill tone={tone as "lime" | "amber"}>{badge}</Pill>
                  </div>
                ))}
              </div>
              <p className="mt-1 text-[10px] font-medium leading-[14px] text-muted lg:text-[11px] lg:leading-4">
                4 of 5 classes today are safe to skip.
              </p>
            </div>
          </section>

          <section
            id="planner"
            aria-labelledby="planner-heading"
            className="flex scroll-mt-6 flex-col gap-6 pb-9 lg:flex-row lg:items-center lg:gap-20 lg:pb-[76px]"
          >
            <div className="min-w-0 flex-1 rounded-[18px] border border-line bg-surface p-[18px] lg:order-1 lg:rounded-[20px] lg:p-6">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold leading-[19px] text-ink lg:text-base lg:leading-[22px]">
                  Grade planner
                </h3>
                <Pill>20 + 20 + 50 + 10</Pill>
              </div>
              <div className="mt-3 lg:mt-4">
                <p className="text-[9px] font-semibold uppercase leading-3 tracking-[0.05em] text-dim lg:text-[10px] lg:leading-[14px]">
                  Projected SGPA
                </p>
                <div className="mt-0.5 flex flex-wrap items-end justify-between gap-2 lg:items-center">
                  <p className="text-[40px] font-semibold leading-[46px] tracking-[-0.025em] text-lime lg:text-[46px] lg:leading-[52px]">
                    8.72
                  </p>
                  <p className="pb-1 text-[10px] leading-[14px] text-dim lg:text-right">
                    Weighted by credits · ISA 1 + ISA 2 estimate
                  </p>
                </div>
              </div>
              <div className="mt-3 rounded-xl border border-line bg-elevated p-3.5 lg:mt-4 lg:p-4">
                <p className="text-[8px] font-semibold uppercase leading-[11px] tracking-[0.07em] text-sky lg:text-[9px] lg:leading-3">
                  Scholarship projection
                </p>
                <p className="mt-1.5 text-lg font-semibold leading-6 tracking-[-0.01em] text-ink lg:text-[22px] lg:leading-7">
                  Prof. CNR Rao Scholarship
                </p>
                <p className="mt-1 text-[10px] leading-[15px] text-muted lg:text-[11px] lg:leading-4">
                  Next 20% range · 40% tuition fee refund + merit certificate
                </p>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-[9px] leading-[13px] text-dim">Projected SGPA 8.72</p>
                  <p className="text-right text-[9px] font-medium leading-[13px] text-sky">
                    0.28 more SGPA reaches MRD 9.00
                  </p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {[
                  ["MRD", "9.00+ · Top 5%"],
                  ["CNR Rao", "8.50+ · Next 20%"],
                  ["Distinction", "7.75+ · ₹3,000"],
                ].map(([title, detail]) => (
                  <div key={title} className="rounded-[8px] border border-line bg-elevated px-2.5 py-2 lg:rounded-[10px] lg:py-2.5">
                    <p className="text-[10px] font-semibold leading-[13px] text-ink lg:text-[11px] lg:leading-[15px]">
                      {title}
                    </p>
                    <p className="mt-0.5 text-[8px] leading-[10px] text-dim lg:text-[9px] lg:leading-3">
                      {detail}
                    </p>
                  </div>
                ))}
              </div>
              <p className="mt-2.5 text-[8px] leading-[11px] text-dim lg:mt-3 lg:text-[9px] lg:leading-[13px]">
                MRD uses final CGPA; official awards depend on batch rank and
                committee cutoffs.
              </p>
            </div>

            <div className="w-full lg:order-2 lg:w-[440px] lg:shrink-0">
              <h2 id="planner-heading" className={sectionHeading}>
                Plan the marks before they&apos;re final.
              </h2>
              <p className={`mt-2.5 lg:mt-5 ${sectionBody}`}>
                Move ISA 2 estimates, ESA targets and internals to see the
                grade and SGPA you&apos;re heading for. Scholarship projection
                syncs with the same planner — MRD, CNR Rao and the ₹3,000
                Distinction Award — with course-aware batch math.
              </p>
              <div className="mt-4 lg:mt-5">
                <BulletList
                  items={[
                    "Published ISA marks plus ISA 2 estimate sliders",
                    "Grade cutoffs for every subject and credit-weighted SGPA",
                    "Class ISA graphs, averages and comparison where available",
                  ]}
                />
              </div>
            </div>
          </section>

          <section
            id="study"
            aria-labelledby="study-heading"
            className="flex scroll-mt-6 flex-col gap-6 pb-9 lg:flex-row lg:items-center lg:gap-20 lg:pb-[76px]"
          >
            <div className="w-full lg:w-[440px] lg:shrink-0">
              <h2 id="study-heading" className={sectionHeading}>
                Bring your own material. We&apos;ll organise the rest.
              </h2>
              <p className={`mt-2.5 lg:mt-5 ${sectionBody}`}>
                Search inside your slides and notes, import your Anki decks,
                practise with real ESA papers and ask optional AI questions
                cited to your own pages.
              </p>
              <div className="mt-4 divide-y divide-line/55 lg:mt-5">
                {[
                  ["PDF search & annotations", "Find text inside notes and slides; highlight, pin notes and draw."],
                  ["Flashcards & Anki import", "Bring .apkg or CSV decks and review with spaced repetition."],
                  ["Study Buddy", "Timed 40-mark ISA mocks built from your decks."],
                  ["AI Tutor", "Optional answers cited to your pages or cards."],
                  ["ESA Paper Vault", "Past papers by subject and year."],
                ].map(([title, detail]) => (
                  <div key={title} className="py-2.5 lg:py-[11px]">
                    <p className="text-xs font-semibold leading-[17px] text-ink lg:text-[13px] lg:leading-[18px]">
                      {title}
                    </p>
                    <p className="mt-0.5 text-[10px] leading-[15px] text-muted lg:text-[11px] lg:leading-4">
                      {detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-4">
              <div className="rounded-2xl border border-line bg-surface p-4 lg:p-5">
                <h3 className="text-sm font-semibold leading-[19px] text-ink lg:text-[15px] lg:leading-5">
                  Search inside PDFs
                </h3>
                <div className="mt-3 flex items-center justify-between gap-3 rounded-[10px] border border-line bg-elevated px-2.5 py-2.5 lg:px-3">
                  <span className="text-[11px] leading-4 text-ink lg:text-xs lg:leading-[17px]">
                    operating system scheduling
                  </span>
                  <span className="shrink-0 text-[9px] leading-[13px] text-dim lg:text-[10px] lg:leading-[14px]">
                    12 results
                  </span>
                </div>
                <p className="mt-3 text-[9px] font-medium leading-[13px] text-sky lg:text-[10px] lg:leading-[14px]">
                  Unit 3 — CPU scheduling.pdf · page 14
                </p>
                <p className="mt-2 text-[11px] leading-[17px] text-ink lg:text-xs lg:leading-[19px]">
                  Round robin gives each process a fixed time slice. When the
                  slice expires, the process moves to the back of the ready
                  queue...
                </p>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {[
                  ["Flashcards", "380 cards due across 4 decks", "Anki .apkg import · spaced review"],
                  ["AI Tutor", "Answers cited to your pages", "Optional · your key stays private"],
                ].map(([title, line, detail]) => (
                  <div key={title} className="rounded-2xl border border-line bg-surface p-4 lg:p-[18px]">
                    <h3 className="text-sm font-semibold leading-[19px] text-ink lg:text-[15px] lg:leading-5">
                      {title}
                    </h3>
                    <p className="mt-1.5 text-[10px] leading-[15px] text-muted lg:text-[11px] lg:leading-4">
                      {line}
                    </p>
                    <p className="mt-1 text-[9px] leading-[13px] text-dim lg:text-[10px] lg:leading-[14px]">
                      {detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section aria-labelledby="section-heading" className="flex flex-col gap-6 pb-9 lg:flex-row lg:items-center lg:gap-20 lg:pb-[76px]">
            <div className="min-w-0 flex-1 rounded-[18px] border border-line bg-surface p-[18px] lg:order-1 lg:rounded-[20px] lg:p-6">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold leading-[19px] text-ink lg:text-base lg:leading-[22px]">
                  CSE 5A · Section
                </h3>
                <span className="text-[9px] leading-[13px] text-dim lg:text-[10px] lg:leading-[14px]">
                  42 members · 3 notices today
                </span>
              </div>
              <div className="mt-3 border-t border-line/70 pt-3.5">
                <div className="max-w-[250px] rounded-xl border border-line bg-elevated px-3.5 py-2.5 lg:max-w-[420px] lg:px-3.5">
                  <p className="text-[8px] font-medium leading-[11px] text-dim lg:text-[9px] lg:leading-3">
                    Ananya · 10:42
                  </p>
                  <p className="mt-1 text-[11px] leading-4 text-ink lg:text-xs lg:leading-[18px]">
                    DBMS lab moved to GJB C M505 for today.
                  </p>
                </div>
                <div className="mt-2.5 flex justify-end">
                  <div className="rounded-xl border border-lime/45 bg-elevated px-3.5 py-2.5">
                    <p className="text-[11px] leading-4 text-ink lg:text-xs lg:leading-[18px]">
                      Thanks — checking the timetable now.
                    </p>
                  </div>
                </div>
                <p className="mt-3 flex items-center gap-2 text-[10px] leading-[14px] text-muted lg:text-[11px] lg:leading-4">
                  <span aria-hidden="true" className="size-1 rounded-full bg-lime" />
                  Notice: ISA 2 timetable published · 5 min ago
                </p>
              </div>
            </div>

            <div className="w-full lg:order-2 lg:w-[450px] lg:shrink-0">
              <h2 id="section-heading" className={sectionHeading}>
                Your section, in the loop.
              </h2>
              <p className={`mt-2.5 lg:mt-5 ${sectionBody}`}>
                Class notices, section chat, direct messages, E-Clubs and
                placement stories live together, so you don&apos;t need to
                chase five group chats for one room change.
              </p>
              <div className="mt-4 lg:mt-5">
                <BulletList
                  items={[
                    "Section chat, DMs and classmate proof",
                    "Notices and room changes from classmates",
                    "E-Clubs, Pulse Duel and leaderboards",
                    "Placement Tales from PESU seniors",
                  ]}
                />
              </div>
            </div>
          </section>

          <section
            id="privacy"
            aria-labelledby="privacy-heading"
            className="scroll-mt-6 pb-9 lg:pb-[76px]"
          >
            <div className="rounded-[20px] border border-line bg-surface p-5 lg:rounded-[24px] lg:p-10">
              <div className="grid gap-6 lg:grid-cols-[440px_minmax(0,1fr)] lg:gap-12">
                <div>
                  <h2 id="privacy-heading" className={sectionHeading}>
                    Built to be trusted with your semester.
                  </h2>
                  <p className={`mt-2.5 lg:mt-4 ${sectionBody}`}>
                    PESU Pulse is an unofficial student project, not a PESU
                    product. Your PESU credentials are encrypted at rest in a
                    dedicated keyring, used only to sync your own academic
                    data, and never sold or exposed to ad trackers.
                  </p>
                  <Link
                    to="/trust"
                    className="mt-4 inline-flex w-full items-center justify-center rounded-[10px] border border-line bg-surface px-4 py-2.5 text-xs font-semibold leading-[18px] text-ink transition hover:bg-elevated focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime lg:mt-5 lg:w-auto lg:py-3"
                  >
                    Read Trust &amp; Privacy
                  </Link>
                  <p className="mt-3 text-[9px] leading-[13px] text-dim lg:mt-4 lg:text-[10px] lg:leading-[14px]">
                    Unofficial student project · Not affiliated with PESU
                  </p>
                </div>
                <div className="divide-y divide-line/55">
                  {[
                    ["Encrypted PESU credentials", "Stored in a versioned keyring; decrypted only in backend memory for sync."],
                    ["No ads or tracker SDKs", "No third-party analytics, no data selling and no ad profiles."],
                    ["A public data map", "See who receives what and why, including email, AI and push providers."],
                    ["Account controls", "Unlink PESU or delete your account and cached data from Settings."],
                  ].map(([title, detail]) => (
                    <div key={title} className="py-3 lg:py-3.5">
                      <p className="text-xs font-semibold leading-[17px] text-ink lg:text-sm lg:leading-5">
                        {title}
                      </p>
                      <p className="mt-1 text-[10px] leading-4 text-muted lg:text-xs lg:leading-[18px]">
                        {detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section
            id="faq"
            aria-labelledby="faq-heading"
            className="mx-auto max-w-[920px] scroll-mt-6 pb-9 lg:pb-[76px]"
          >
            <h2 id="faq-heading" className={sectionHeading}>
              Questions, answered.
            </h2>
            <div className="mt-4 divide-y divide-line/55 lg:mt-[18px]">
              {LANDING_FAQ.map((item) => (
                <div key={item.question} className="py-3.5 lg:py-4">
                  <h3 className="text-[13px] font-semibold leading-[18px] text-ink lg:text-[15px] lg:leading-[21px]">
                    {item.question}
                  </h3>
                  <p className="mt-1.5 text-[11px] leading-[17px] text-muted lg:mt-1.5 lg:text-xs lg:leading-[19px]">
                    {item.answer}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section aria-labelledby="cta-heading" className="pb-7 lg:pb-9">
            <div className="rounded-[20px] border border-line bg-surface px-5 py-7 text-center lg:rounded-[24px] lg:px-12 lg:py-14">
              <h2
                id="cta-heading"
                className="mx-auto max-w-[306px] text-[30px] font-semibold leading-9 tracking-[-0.025em] text-ink lg:max-w-[900px] lg:text-[44px] lg:leading-[50px] lg:tracking-[-0.032em]"
              >
                Your class, in sync.
              </h2>
              <p className="mx-auto mt-3 max-w-[306px] text-xs leading-5 text-muted lg:max-w-[560px] lg:text-sm lg:leading-[23px]">
                One calm brief for attendance, results, study and your section.
                Open PESU Pulse on the web or install it on your phone.
              </p>
              <div className="mt-4 flex flex-col items-center gap-2.5 lg:mt-5 lg:flex-row lg:justify-center lg:gap-3">
                <Link to="/login" className={primaryButton}>
                  Open PESU Pulse
                </Link>
                <Link to="/trust" className={secondaryButton}>
                  Read trust page
                </Link>
              </div>
              <p className="mx-auto mt-4 max-w-[306px] text-[9px] leading-[13px] text-dim lg:max-w-none lg:text-[10px] lg:leading-[14px]">
                Unofficial student project. Not affiliated with PES University
                or PESU Academy.
              </p>
            </div>
          </section>
        </main>

        <footer className="flex flex-col items-center gap-3 pb-7 pt-5 lg:flex-row lg:justify-between lg:pb-9 lg:pt-6">
          <Brand />
          <div className="flex flex-wrap items-center justify-center gap-[18px] lg:gap-[22px]">
            <Link to="/privacy" className="text-[10px] font-medium leading-[14px] text-muted hover:text-ink lg:text-[11px] lg:leading-4">
              Privacy
            </Link>
            <Link to="/trust" className="text-[10px] font-medium leading-[14px] text-muted hover:text-ink lg:text-[11px] lg:leading-4">
              Trust
            </Link>
            <a
              href="https://github.com/deepsingh132/pesu-pulse-web"
              target="_blank"
              rel="noreferrer"
              className="text-[10px] font-medium leading-[14px] text-muted hover:text-ink lg:text-[11px] lg:leading-4"
            >
              GitHub
            </a>
            <a
              href="https://github.com/deepsingh132/pesu-pulse-web/blob/main/disclaimer.md"
              target="_blank"
              rel="noreferrer"
              className="text-[10px] font-medium leading-[14px] text-muted hover:text-ink lg:text-[11px] lg:leading-4"
            >
              Disclaimer
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}
