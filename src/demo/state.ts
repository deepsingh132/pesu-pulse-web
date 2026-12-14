const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

export const iso = (ms: number = Date.now()) => new Date(ms).toISOString();

function dateKey(ms: number) {
  const date = new Date(ms);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function riskStatus(percentage: number, target: number) {
  if (percentage >= target) return "safe";
  if (percentage >= target - 10) return "watch";
  if (percentage >= target - 20) return "at_risk";
  return "critical";
}

function makeSubject(
  subject_id: number,
  subject_code: string,
  subject_name: string,
  attended: number,
  total: number,
  target_pct = 75,
  remaining_classes = 12,
) {
  const percentage = Math.round((attended / total) * 1000) / 10;
  const canBunkRaw = Math.floor((attended * 100) / target_pct - total);
  const can_bunk = Math.max(0, canBunkRaw);
  const mustRaw = Math.ceil(
    (target_pct * total - 100 * attended) / (100 - target_pct),
  );
  const must_attend = Math.max(0, mustRaw);
  const projected_if_perfect =
    remaining_classes > 0
      ? Math.round(((attended + remaining_classes) / (total + remaining_classes)) * 1000) / 10
      : null;
  return {
    subject_code,
    subject_name,
    subject_id,
    attended,
    total,
    target_pct,
    percentage,
    can_bunk,
    must_attend,
    remaining_classes,
    projected_if_perfect,
    can_recover: projected_if_perfect === null ? null : projected_if_perfect >= target_pct,
    status: riskStatus(percentage, target_pct),
  };
}

const subjectList = [
  makeSubject(101, "CS201", "Data Structures and Algorithms", 24, 30),
  makeSubject(102, "CS202", "Database Systems", 18, 26),
  makeSubject(103, "CS203", "Operating Systems", 22, 28),
  makeSubject(104, "EC204", "Digital Logic Design", 15, 24),
  makeSubject(105, "HS205", "Technical Communication", 19, 22),
];

const totalAttended = subjectList.reduce((sum, subject) => sum + subject.attended, 0);
const totalClasses = subjectList.reduce((sum, subject) => sum + subject.total, 0);
const overallPercentage = Math.round((totalAttended / totalClasses) * 1000) / 10;
const atRiskCount = subjectList.filter((subject) => subject.percentage < 75).length;

const overall = {
  attended: totalAttended,
  total: totalClasses,
  percentage: overallPercentage,
  target_pct: 75,
  can_bunk: Math.max(0, Math.floor((totalAttended * 100) / 75 - totalClasses)),
  must_attend: Math.max(
    0,
    Math.ceil((75 * totalClasses - 100 * totalAttended) / 25),
  ),
  status: riskStatus(overallPercentage, 75),
  subjects: subjectList.length,
  at_risk_subjects: atRiskCount,
};

const todayMs = Date.now();
const todayKey = dateKey(todayMs);
const semester = {
  batch_class_id: 5071,
  class_name: "Semester 5 · CSE-A",
  order: 1,
  selected: true,
};

const demoUser = {
  id: 101,
  email: "aarav.sharma@example.edu",
  display_name: "Aarav Sharma",
  linked: true,
  srn: "DEMO24CS001",
  name: "Aarav Sharma",
  class_name: "Semester 5 · CSE-A",
  photo: null as string | null,
  section: "A",
  branch: "Computer Science and Engineering",
  program: "B.Tech CSE",
  access_status: "active",
  status_reason: null,
  requested_at: iso(todayMs - 90 * DAY_MS),
  approved_at: iso(todayMs - 89 * DAY_MS),
  gamification_enabled: true,
  onboarding_completed: true,
  platform_features: {
    duels: true,
    leaderboards: true,
    rewards: true,
    streak_xp: true,
    achievements: true,
  },
  profile_frame: "none",
  theme_accent: "lime",
  jago_cosmetic: "none",
  profile_title: "Rising Scholar",
  is_owner: false,
  chat_muted_until: null as string | null,
  chat_mute_reason: "",
};

const settings = {
  target_pct: 75,
  alert_threshold: 75,
  features: {
    attendance_overview: true,
    bunk_calculator: true,
    attendance_table: true,
    today_classes: true,
    low_attendance_banner: true,
    isa_marks: true,
    esa_results: true,
    semester_grades: true,
    seating: true,
    calendar: true,
  },
  dashboard_order: [
    "overview",
    "today",
    "bunk",
    "seating",
    "table",
    "isa",
    "esa",
    "grades",
    "calendar",
    "assignments",
    "flashcards",
    "alerts",
    "level",
    "daily_goal",
    "weekly_goal",
  ],
  notification_prefs: {
    push_enabled: false,
    attendance: true,
    assignments: true,
    marks: true,
    results: true,
    seating: true,
    materials: false,
    class_reminders: true,
    flashcards: true,
    notices: true,
    chat: true,
    quiet_start: "22:00",
    quiet_end: "07:00",
    daily_cap: 25,
    exam_week: false,
  },
  digest_enabled: true,
  digest_time: "08:00",
  instant_alerts: true,
  notify_absent: true,
  notify_present: true,
  notify_assignments: true,
  share_directory: true,
  share_attendance: true,
  chat_enabled: true,
  chat_privacy: "section",
  photo_privacy: "section",
  profile_bio: "Semester 5 CSE student who learns best with flashcards and coffee.",
  profile_visibility: "section",
  profile_show_achievements: true,
  profile_show_stats: true,
  gamification_enabled: true,
  profile_frame: "none",
  theme_accent: "lime",
  jago_cosmetic: "none",
  profile_title: "Rising Scholar",
  leaderboard_opt_in: true,
  leaderboard_display: "name",
  leaderboard_alias: "night_owl_42",
  ai_tutor_enabled: false,
  onboarding_completed: true,
  sync_interval_minutes: 15,
  timezone: "Asia/Kolkata",
  sem_end_date: dateKey(todayMs + 52 * DAY_MS),
  selected_batch_class_id: 5071,
  email: demoUser.email,
  email_configured: false,
  last_email_date: null,
  last_absence_email_date: null,
  last_email_kind: null,
  semesters: [semester],
  last_sync_at: iso(todayMs - 12 * 60 * 1000),
  last_sync_ok: true,
  last_sync_error: null,
};

const trend = Array.from({ length: 14 }, (_, index) => {
  const d = 13 - index;
  const attended = Math.round(totalAttended - d * 0.6);
  const total = Math.round(totalClasses - d * 0.7);
  return {
    date: dateKey(todayMs - d * DAY_MS),
    attended,
    total,
    percentage: Math.round((attended / total) * 1000) / 10,
  };
});

const periodStart = dateKey(todayMs - ((new Date(todayMs).getDay() + 6) % 7) * DAY_MS);
const weekEnd = dateKey(todayMs + (6 - ((new Date(todayMs).getDay() + 6) % 7)) * DAY_MS);

const notices = [
  {
    id: 1,
    body: "ISA-2 timetable is out. Check Exam mode for room and reporting time.",
    created_at: iso(todayMs - 4 * HOUR_MS),
    author_id: 101,
    author_name: "Aarav Sharma",
    is_mine: true,
    is_official: false,
    pinned: true,
    can_delete: true,
  },
  {
    id: 2,
    body: "Study group for Database Systems meets in the library at 4 PM on Thursday.",
    created_at: iso(todayMs - 22 * HOUR_MS),
    author_id: 103,
    author_name: "Kabir Nair",
    is_mine: false,
    is_official: false,
    pinned: false,
    can_delete: false,
  },
];

