import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import {
  HomeDiscoveryCard,
  HomeExamsCard,
  HomeHero,
  HomeScheduleCard,
} from "./home";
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

  it("ignores past non-attended classes when no upcoming class remains", () => {
    const past: TodayClass = {
      subject_code: "UQ26CA655A",
      subject_name: "Data Science and Advanced Visualization",
      room: "GJB C M505",
      start_time: "08:00",
      end_time: "09:00",
      slot_order: 1,
      status: "not_marked",
    };
    renderHome(makeDashboard({ classes: [past] }));

    expect(screen.queryByText(/NEXT CLASS/i)).not.toBeInTheDocument();
    expect(screen.getAllByText("No classes left today").length).toBeGreaterThan(0);
  });

  it("selects only upcoming classes for the fallback next-class banner", () => {
    const missed: TodayClass = {
      subject_code: "UQ26CA655A",
      subject_name: "Data Science and Advanced Visualization",
      room: "GJB C M505",
      start_time: "08:00",
      end_time: "09:00",
      slot_order: 1,
      status: "bunked",
    };
    const next: TodayClass = {
      subject_code: "UQ26CA656A",
      subject_name: "Software Architecture and Engineering",
      room: "GJB C M505",
      start_time: "10:30",
      end_time: "11:30",
      slot_order: 2,
      status: "upcoming",
    };
    renderHome(makeDashboard({ classes: [missed, next] }));

    expect(screen.getByText(/NEXT CLASS · 10:30–11:30 AM/)).toBeInTheDocument();
    expect(screen.queryByText(/NEXT CLASS · 8:00/)).not.toBeInTheDocument();
  });

  it("shows an ongoing class as in class now when brief data is unavailable", () => {
    const current: TodayClass = {
      subject_code: "UQ26CA657A",
      subject_name: "Programming with Python",
      room: "GJB C M505",
      start_time: "13:15",
      end_time: "14:15",
      slot_order: 3,
      status: "ongoing",
    };
    renderHome(makeDashboard({ classes: [current] }));

    expect(screen.getByText(/IN CLASS NOW · 1:15–2:15 PM/)).toBeInTheDocument();
    expect(screen.queryByText(/NEXT CLASS/i)).not.toBeInTheDocument();
  });
});

describe("HomeExamsCard", () => {
  it("only renders when an upcoming exam schedule is available", () => {
    const { rerender } = render(
      <MemoryRouter>
        <HomeExamsCard exams={[]} />
      </MemoryRouter>,
    );

    expect(screen.queryByText("Upcoming exams")).not.toBeInTheDocument();
    expect(screen.queryByText("No upcoming exams yet.")).not.toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <HomeExamsCard exams={[makeExam()]} />
      </MemoryRouter>,
    );

    expect(screen.getByText("Upcoming exams")).toBeInTheDocument();
    expect(screen.getByText("Data Structures Using C")).toBeInTheDocument();
  });
});

describe("HomeDiscoveryCard", () => {
  it("renders nothing without a suggestion or for an unknown feature", () => {
    const { container } = render(
      <MemoryRouter>
        <HomeDiscoveryCard card={null} />
        <HomeDiscoveryCard
          card={{ feature_key: "unknown", reason_code: "never_used", days_since_used: null }}
        />
      </MemoryRouter>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("renders a never-used suggestion with a working link", () => {
    render(
      <MemoryRouter>
        <HomeDiscoveryCard
          card={{
            feature_key: "study_buddy",
            reason_code: "never_used",
            days_since_used: null,
          }}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText("Suggested for you")).toBeInTheDocument();
    expect(screen.getByText("Sit a full ISA before the real one")).toBeInTheDocument();
    expect(screen.getByText("You haven't tried this yet")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Open Study Buddy/i }),
    ).toHaveAttribute("href", "/study-buddy");
  });

  it("shows staleness for features not opened in a long time", () => {
    render(
      <MemoryRouter>
        <HomeDiscoveryCard
          card={{
            feature_key: "esa_papers",
            reason_code: "stale",
            days_since_used: 23,
          }}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText("Practise with real ESA papers")).toBeInTheDocument();
    expect(screen.getByText("Last opened 23 days ago")).toBeInTheDocument();
  });
});
