import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExamModePage } from "./ExamMode";
import { NextExamContent } from "../components/NextExamPeek";
import type { Dashboard, Exam } from "../lib/types";

const mock = vi.hoisted(() => ({
  dashboard: null as unknown,
  cards: { due: 5, decks: 2 },
  refetch: vi.fn(),
  setData: vi.fn(),
}));

vi.mock("../context/Auth", () => ({
  useAuth: () => ({ user: { id: 1 } }),
}));

vi.mock("../context/Toast", () => ({
  useToast: () => ({ push: vi.fn() }),
}));

vi.mock("../lib/useApi", () => ({
  useApi: (path: string | null) => ({
    data: path === "/dashboard" ? mock.dashboard : mock.cards,
    loading: false,
    error: null,
    refetch: mock.refetch,
    setData: mock.setData,
  }),
}));

const seatingExam: Exam = {
  subject_code: "UQ26CA651A",
  subject_name: "Programming with Python",
  assessment: "ISA 1 Dec 2026",
  terminal: "11",
  room: "GJB AC N13",
  starts_at: new Date(Date.now() + 60 * 60_000).toISOString(),
  ends_at: new Date(Date.now() + 2 * 60 * 60_000).toISOString(),
  is_today: false,
  source: "seating",
};

const pendingExam: Exam = {
  subject_code: "UQ26CA652A",
  subject_name: "Data Structures",
  assessment: "ISA-1",
  terminal: "",
  room: "",
  starts_at: new Date(Date.now() + 26 * 60 * 60_000).toISOString(),
  ends_at: new Date(Date.now() + 27 * 60 * 60_000).toISOString(),
  is_today: false,
  source: "timetable",
};

beforeEach(() => {
  mock.refetch.mockReset();
  mock.setData.mockReset();
  mock.dashboard = {
    exams: [seatingExam, pendingExam],
    subjects: [],
    link: { linked: true },
  } as unknown as Dashboard;
});

describe("ExamMode seating labels", () => {
  it("labels the portal Block and Terminal values explicitly and notes sync + verification", () => {
    render(
      <MemoryRouter>
        <ExamModePage />
      </MemoryRouter>,
    );

    expect(screen.getAllByText(/Block - GJB AC N13/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Terminal 11/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Room GJB AC N13/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/update on every sync/i).length).toBeGreaterThan(0);
    expect(
      screen.getAllByText(
        /confirm your block and terminal on the official portal or hall ticket/i,
      ).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(/Block TBA/).length).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/Seating notice pending/).length,
    ).toBeGreaterThan(0);
  });

  it("labels Block and Terminal in the Today next-exam peek", () => {
    render(
      <MemoryRouter>
        <NextExamContent exam={seatingExam} />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Block - GJB AC N13/)).toBeInTheDocument();
    expect(screen.getByText(/Terminal 11/)).toBeInTheDocument();
  });
});
