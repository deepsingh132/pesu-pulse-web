import { CLUB_TOPICS, createDemoState, demoConstants, iso } from "./state";

type DemoState = ReturnType<typeof createDemoState>;

const DAY_MS = demoConstants.DAY_MS;
const HOUR_MS = demoConstants.HOUR_MS;

function json(data: unknown, status = 200): Response {
  if (status === 204) return new Response(null, { status });
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function errorResponse(status: number, detail: string): Response {
  return json({ detail }, status);
}

function parseBody(body: BodyInit | null | undefined): unknown {
  if (typeof body !== "string") return {};
  try {
    return JSON.parse(body);
  } catch {
    return {};
  }
}

function textBody(body: unknown): Record<string, unknown> {
  return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
}

function buildSummary(state: DemoState) {
  const due = state.cards.filter(
    (card) => card.status === "active" && card.due_at && Date.parse(card.due_at) <= Date.now(),
  ).length;
  return {
    decks: state.decks.length,
    due,
    drafts: state.cards.filter((card) => card.status === "draft").length,
    reviewed_today: 12,
    reviewed_week: 48,
    active_days: 6,
    weak_decks: state.decks
      .filter((deck) => deck.subject_code === "CS202")
      .map((deck) => ({
        id: deck.id,
        title: deck.title,
        subject_code: deck.subject_code,
        subject_title: deck.subject_title,
        due: 1,
        cards: deck.card_count,
        lapses: 3,
        ease: 2.2,
      })),
  };
}

function buildDashboard(state: DemoState) {
  const todayClasses = (() => {
    const day = new Date().getDay();
    const found = state.timetableDays.find((entry) => entry.day === day);
    return (found ?? state.timetableDays[0]).classes;
  })();
  return {
    generated_at: iso(),
    profile: {
      name: state.user.name,
      srn: state.user.srn,
      class_name: state.user.class_name,
      branch: state.user.branch,
      program: state.user.program,
      section: state.user.section,
      photo: state.user.photo,
      email: state.user.email,
    },
    link: {
      linked: true,
      last_login_at: iso(Date.now() - 2 * DAY_MS),
      last_sync_at: iso(Date.now() - 12 * 60 * 1000),
      last_sync_ok: true,
      last_sync_error: null,
      syncing: false,
    },
    settings: {
      target_pct: state.settings.target_pct,
      alert_threshold: state.settings.alert_threshold,
      digest_enabled: state.settings.digest_enabled,
      digest_time: state.settings.digest_time,
      instant_alerts: state.settings.instant_alerts,
      notify_absent: state.settings.notify_absent,
      notify_present: state.settings.notify_present,
      sync_interval_minutes: state.settings.sync_interval_minutes,
      timezone: state.settings.timezone,
      features: state.settings.features,
      dashboard_order: state.settings.dashboard_order,
      sem_end_date: state.settings.sem_end_date,
      selected_batch_class_id: state.settings.selected_batch_class_id,
    },
    semesters: state.settings.semesters,
    overall: state.overall,
    subjects: state.subjects,
    today: {
      date: demoConstants.todayKey,
      day: new Date().getDay(),
      is_holiday: false,
      holiday: null,
      classes: todayClasses.map((entry) => ({
        ...entry,
        status: "upcoming",
      })),
    },
    trend: state.trend,
    exams: state.exams,
    alerts: state.alerts,
    calendar: state.calendar,
  };
}

