import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DuelRoomPage, DuelsPage } from "./Duels";
import type {
  DuelDecksPayload,
  DuelListPayload,
  DuelRules,
  DuelState,
} from "../lib/types";

const state = vi.hoisted(() => ({
  responses: {} as Record<string, unknown>,
  refetch: vi.fn(),
  setData: vi.fn(),
}));

vi.mock("../context/Toast", () => ({
  useToast: () => ({ push: vi.fn() }),
}));

vi.mock("../lib/useApi", () => ({
  useApi: (path: string | null) => {
    const data = path ? (state.responses[path] ?? null) : null;
    return {
      data,
      loading: false,
      error: null,
      refetch: state.refetch,
      setData: state.setData,
    };
  },
}));

vi.mock("../lib/useRealtime", () => ({
  useRealtime: () => true,
}));

const rules: DuelRules = {
  question_count: 10,
  seconds_per_question: 15,
  question_count_options: [5, 10, 15, 20, 25, 30, 35, 40, 45, 50],
  seconds_per_question_options: [10, 15, 20, 30, 45, 60],
  min_question_count: 5,
  min_players: 2,
  max_players: 8,
  complete_xp: 5,
  win_xp: 5,
  daily_xp_cap: 30,
};

function listPayload(): DuelListPayload {
  return {
    enabled: true,
    record: { played: 2, wins: 1, losses: 1, draws: 0, solo_runs: 3 },
    xp_today: 15,
    invites: [],
    outgoing: [],
    lobbies: [],
    active: [],
    history: [
      {
        id: 7,
        status: "finished",
        mode: "solo",
        max_players: 1,
        total_questions: 5,
        seconds_per_question: 15,
        deck_title: "DBMS",
        opponent: null,
        players: [],
        my_score: 5,
        opponent_score: 0,
        joined_count: 1,
        invited_count: 0,
        ready_count: 1,
        player_count: 1,
        result: null,
        winner_id: null,
        end_reason: "completed",
        rematch_of_id: null,
        can_rematch: true,
        solo_elapsed_ms: 26_000,
        created_at: new Date().toISOString(),
        started_at: new Date().toISOString(),
        finished_at: new Date().toISOString(),
        expires_at: null,
        join_url: "",
        code: "",
      },
    ],
    rules,
  };
}

function decksPayload(): DuelDecksPayload {
  return {
    enabled: true,
    decks: [
      {
        id: 1,
        title: "DBMS",
        subject_code: "",
        subject_title: "",
        active_count: 10,
        is_mine: true,
        author_name: "You",
        share_scope: "private",
        playable: true,
        reason: "",
      },
    ],
    rules,
  };
}

function activeSoloState(): DuelState {
  const now = Date.now();
  return {
    enabled: true,
    id: 7,
    code: "",
    join_url: "",
    status: "active",
    mode: "solo",
    max_players: 1,
    deck_title: "DBMS",
    total_questions: 5,
    seconds_per_question: 15,
    current_index: 1,
    score: { mine: 3, opponent: 0 },
    me: {
      id: 1,
      name: "You",
      photo: null,
      score: 3,
      connected: true,
      ready: true,
      status: "joined",
      role: "host",
      is_host: true,
      is_me: true,
    },
    opponent: null,
    players: [
      {
        id: 1,
        name: "You",
        photo: null,
        score: 3,
        connected: true,
        ready: true,
        status: "joined",
        role: "host",
        is_host: true,
        is_me: true,
      },
    ],
    lobby: {
      joined_count: 1,
      invited_count: 0,
      ready_count: 1,
      min_players: 1,
      max_players: 1,
      is_ready: true,
      can_ready: false,
      can_start: false,
      all_ready: false,
      waiting_for: [],
    },
    is_host: true,
    is_guest: false,
    winner_id: null,
    result: null,
    end_reason: "",
    question: {
      index: 1,
      prompt: "Which normal form removes transitive dependencies?",
      options: ["1NF", "2NF", "3NF", "BCNF"],
      deadline_at: new Date(now + 12_000).toISOString(),
      next_at: new Date(now + 12_000).toISOString(),
      seconds_left: 12,
      my_answer: null,
      opponent_answered: false,
      both_answered: false,
      all_answered: false,
      answered_count: 0,
      player_count: 1,
      correct_index: null,
    },
    pause: {
      state: "none",
      requested_by: null,
      requested_by_me: false,
      seconds: 0,
      requested_at: null,
      request_expires_at: null,
      paused_at: null,
      paused_until: null,
      remaining_seconds: 0,
      total_paused_seconds: 0,
      pauses_left: 2,
      can_request: false,
      can_respond: false,
      options: [60, 180, 300],
      max_total_seconds: 600,
    },
    last: null,
    answered_count: 2,
    xp_earned: 0,
    rematch_of_id: null,
    can_rematch: false,
    solo: {
      elapsed_ms: 42_000,
      previous_best_score: 4,
      previous_best_elapsed_ms: 65_000,
      best_score: 4,
      best_elapsed_ms: 65_000,
      is_personal_best: false,
      completed: false,
    },
    chat: { enabled: false, blocked_until: null, strikes: 0 },
    reactions: null,
    server_now: new Date(now).toISOString(),
    created_at: new Date(now - 42_000).toISOString(),
    started_at: new Date(now - 42_000).toISOString(),
    finished_at: null,
    expires_at: null,
    rules,
  };
}

function finishedSoloState(): DuelState {
  const now = Date.now();
  return {
    ...activeSoloState(),
    status: "finished",
    current_index: 5,
    score: { mine: 5, opponent: 0 },
    question: null,
    answered_count: 5,
    xp_earned: 5,
    can_rematch: true,
    end_reason: "completed",
    finished_at: new Date(now).toISOString(),
    solo: {
      elapsed_ms: 26_000,
      previous_best_score: 4,
      previous_best_elapsed_ms: 65_000,
      best_score: 5,
      best_elapsed_ms: 26_000,
      is_personal_best: true,
      completed: true,
    },
    last: {
      index: 4,
      prompt: "Which key uniquely identifies a row?",
      options: ["Primary key", "Foreign key", "Candidate key", "Composite key"],
      correct_index: 0,
      my_answer: 0,
      opponent_answer: null,
      my_correct: true,
      opponent_correct: false,
      answers: [{ user_id: 1, choice: 0, is_correct: true, is_me: true }],
    },
  };
}

beforeEach(() => {
  state.responses = {};
  state.refetch.mockReset();
  state.setData.mockReset();
});

describe("Pulse Duel Solo-dolo UI", () => {
  it("offers solo-dolo creation and labels solo history separately", async () => {
    state.responses = {
      "/duels": listPayload(),
      "/duels/decks": decksPayload(),
      "/section": { section: null, members: [] },
    };
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <DuelsPage />
      </MemoryRouter>,
    );

    expect(screen.getByText("Flashcard duels & Solo-dolo")).toBeInTheDocument();
    expect(screen.getByText("Solo run")).toBeInTheDocument();
    expect(screen.getByText(/5\/5 correct/)).toBeInTheDocument();
    expect(screen.getByText(/0:26/)).toBeInTheDocument();
    expect(screen.getByText("Run again")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Solo-dolo/i }));
    expect(
      screen.getByRole("button", { name: /Start Solo-dolo/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/No lobby, no waiting/i),
    ).toBeInTheDocument();
    expect(screen.queryByText("Direct invites (optional)")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Opponent")).not.toBeInTheDocument();
  });

  it("offers single-unit selection for combined ISA decks", async () => {
    const baseDeck = decksPayload().decks[0];
    state.responses = {
      "/duels": listPayload(),
      "/duels/decks": {
        ...decksPayload(),
        decks: [
          {
            ...baseDeck,
            title: "Combined ISA deck",
            active_count: 20,
            unit_options: [
              {
                unit: 1,
                label: "Unit 1",
                isa: 1,
                active_count: 8,
                playable: true,
              },
              {
                unit: 2,
                label: "Unit 2",
                isa: 1,
                active_count: 12,
                playable: true,
              },
              {
                unit: 3,
                label: "Unit 3",
                isa: 2,
                active_count: 3,
                playable: false,
              },
            ],
          },
        ],
      },
      "/section": { section: null, members: [] },
    };
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <DuelsPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("button", { name: /Full deck · 20 cards/ }),
    ).toHaveAttribute("aria-pressed", "true");
    const unitOne = screen.getByRole("button", { name: /Unit 1 · 8 cards/ });
    expect(unitOne).toHaveAttribute("aria-pressed", "false");
    expect(
      screen.getByRole("button", { name: /Unit 3 · 3 cards/ }),
    ).toBeDisabled();
    const questions = screen.getByRole("combobox", { name: "Questions" });
    await user.click(questions);
    expect(
      screen.getByRole("option", { name: "10 questions" }),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");

    await user.click(unitOne);
    expect(unitOne).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Unit 1 has 8 active cards.")).toBeInTheDocument();
    await user.click(questions);
    expect(
      screen.queryByRole("option", { name: "10 questions" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "5 questions" }),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");

    await user.click(
      screen.getByRole("button", { name: /Full deck · 20 cards/ }),
    );
    expect(unitOne).toHaveAttribute("aria-pressed", "false");
    await user.click(questions);
    expect(
      screen.getByRole("option", { name: "10 questions" }),
    ).toBeInTheDocument();
  });

  it("renders an active solo run against personal best without opponent or pause UI", () => {
    state.responses = { "/duels/7": activeSoloState() };
    render(
      <MemoryRouter initialEntries={["/duels/7"]}>
        <Routes>
          <Route path="/duels/:id" element={<DuelRoomPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Solo-dolo")).toBeInTheDocument();
    expect(screen.getByText("Racing")).toBeInTheDocument();
    expect(screen.getByText("Race the clock")).toBeInTheDocument();
    expect(screen.getByText(/Best 4\/5/)).toBeInTheDocument();
    expect(screen.getByText("Racing the clock")).toBeInTheDocument();
    expect(screen.queryByText(/Request pause/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Opponent thinking/i)).not.toBeInTheDocument();
    expect(
      screen.getByText(/Solo-dolo uses the same questions/i),
    ).toBeInTheDocument();
  });

  it("renders a solo result with personal-best feedback and no social celebration", () => {
    state.responses = { "/duels/7": finishedSoloState() };
    render(
      <MemoryRouter initialEntries={["/duels/7"]}>
        <Routes>
          <Route path="/duels/:id" element={<DuelRoomPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("New personal best!")).toBeInTheDocument();
    expect(screen.getByText(/You beat your previous best of 4\/5/)).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("Play again")).toBeInTheDocument();
    expect(screen.queryByText("Post-match reactions")).not.toBeInTheDocument();
    expect(screen.queryByText("Final podium")).not.toBeInTheDocument();
    expect(screen.getByText(/Last question/i)).toBeInTheDocument();
  });
});
