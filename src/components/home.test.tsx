import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { HomeHero, HomeScheduleCard } from "./home";
import type { Dashboard, Exam, TodayClass } from "../lib/types";

function makeExam(overrides: Partial<Exam> = {}): Exam {
  const now = Date.now();
  return {
    subject_code: "UQ26CA652A",
    subject_name: "Data Structures Using C",
    assessment: "ISA 1 Dec 2026",
    terminal: "11",
    room: "GJB AC N13",
    starts_at: new Date(now + 60 * 60_000).toISOString(),
    ends_at: new Date(now + 2 * 60 * 60_000).toISOString(),
    is_today: true,
    source: "seating",
    ...overrides,
  };
}

function makeDashboard({
  examDay = false,
  examsToday = [],
  exams = [],
  classes = [],
}: {
  examDay?: boolean;
  examsToday?: Exam[];
  exams?: Exam[];
  classes?: TodayClass[];
}): Dashboard {
  const day = new Date().toISOString().slice(0, 10);
  return {
    today: {
      date: day,
      day: 1,
      is_holiday: false,
      holiday: null,
      exam_day: examDay,
      exam_period: examDay
        ? {
            assessment: "ISA-1",
            start_date: day,
            end_date: day,
          }
        : null,
      exams_today: examsToday,
      classes,
    },
    exams,
  } as unknown as Dashboard;
}

function renderHome(dashboard: Dashboard) {
  return render(
    <MemoryRouter>
      <HomeHero
        data={dashboard}
        brief={null}
        cardsDue={0}
        assignmentsDue={0}
        unreadChat={0}
        noticesToday={0}
      />
      <HomeScheduleCard data={dashboard} brief={null} />
    </MemoryRouter>,
  );
}

describe("exam-day home cards", () => {
  it("shows today's exam instead of a class in both cards", () => {
    const exam = makeExam();
    renderHome(
      makeDashboard({ examDay: true, examsToday: [exam], exams: [exam] }),
    );

    expect(screen.getByText(/EXAM TODAY/i)).toBeInTheDocument();
    expect(screen.getAllByText("Data Structures Using C").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/Block - GJB AC N13/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Terminal 11/).length).toBeGreaterThan(0);
    expect(
      screen.getByText(/No classes today — ISA-1 exams are on/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Exam mode/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/NEXT CLASS/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Classes & bunk plan/i)).not.toBeInTheDocument();
  });

  it("after today's exam ends, keeps the exam-day state and next exam", () => {
    const now = Date.now();
    const ended = makeExam({
      subject_code: "UQ26CA651A",
      subject_name: "Programming with Python",
      starts_at: new Date(now - 2 * 60 * 60_000).toISOString(),
      ends_at: new Date(now - 60 * 60_000).toISOString(),
    });
    const next = makeExam({
      subject_code: "UQ26CA653A",
      subject_name: "Databases and Applications",
      starts_at: new Date(now + 24 * 60 * 60_000).toISOString(),
      ends_at: new Date(now + 25 * 60 * 60_000).toISOString(),
      is_today: false,
    });
    renderHome(
      makeDashboard({
        examDay: true,
        examsToday: [ended],
        exams: [next],
      }),
    );

    expect(screen.getAllByText(/ISA-1 EXAM DAY/i).length).toBeGreaterThan(0);
    expect(screen.getByText("Done")).toBeInTheDocument();
    expect(screen.getByText("Programming with Python")).toBeInTheDocument();
    expect(
      screen.getByText(/Next: Databases and Applications/),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/No classes today/i).length).toBeGreaterThanOrEqual(2);
  });

  it("shows a gap day inside the exam window with no classes", () => {
    const next = makeExam({
      subject_code: "UQ26CA653A",
      subject_name: "Databases and Applications",
      starts_at: new Date(Date.now() + 24 * 60 * 60_000).toISOString(),
      ends_at: new Date(Date.now() + 25 * 60 * 60_000).toISOString(),
      is_today: false,
    });
    renderHome(
      makeDashboard({
        examDay: true,
        examsToday: [],
        exams: [next],
      }),
    );

    expect(screen.getAllByText(/ISA-1 EXAM DAY/i).length).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/Classes are suspended for ISA-1 exams/i).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText(/NEXT CLASS/i)).not.toBeInTheDocument();
  });

  it("keeps the normal next-class and timetable cards on non-exam days", () => {
    const classEntry: TodayClass = {
      subject_code: "UQ26CA654A",
      subject_name: "Software Architecture and Engineering",
      room: "A-101",
      start_time: "08:00",
      end_time: "09:00",
      slot_order: 1,
      status: "upcoming",
    };
    renderHome(makeDashboard({ classes: [classEntry] }));

    expect(screen.getByText(/NEXT CLASS/i)).toBeInTheDocument();
    expect(
      screen.getAllByText("Software Architecture and Engineering").length,
    ).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Classes & bunk plan")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Timetable/i }),
    ).toBeInTheDocument();
  });
});
