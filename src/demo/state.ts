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

const polls = [
  {
    id: 1,
    question: "Which unit should the next peer study session cover?",
    created_at: iso(todayMs - 9 * HOUR_MS),
    closes_at: iso(todayMs + 18 * HOUR_MS),
    closed: false,
    author_id: 104,
    author_name: "Isha Rao",
    is_mine: false,
    can_manage: false,
    total_votes: 14,
    my_vote: 2 as number | null,
    options: [
      { id: 1, text: "Transactions & concurrency", votes: 5 },
      { id: 2, text: "Normalization & ER design", votes: 6 },
      { id: 3, text: "Indexing & query plans", votes: 3 },
    ],
  },
];

const posts = [
  {
    id: 1,
    kind: "lost_found" as const,
    title: "Found: blue water bottle near LH-204",
    body: "Left it at the department desk after the OS lecture.",
    contact: "Diya (CS-A)",
    status: "open" as const,
    created_at: iso(todayMs - 3 * HOUR_MS),
    author_id: 102,
    author_name: "Diya Menon",
    is_mine: false,
    can_edit: false,
  },
  {
    id: 2,
    kind: "study_group" as const,
    title: "DSA mock contest group",
    body: "Two more people for a weekly 45-minute contest practice.",
    contact: "Meet after Friday lab",
    status: "open" as const,
    created_at: iso(todayMs - 26 * HOUR_MS),
    author_id: 101,
    author_name: "Aarav Sharma",
    is_mine: true,
    can_edit: true,
  },
];

const doubts = [
  {
    id: 1,
    body: "In deadlock avoidance, is a safe state enough to guarantee no future deadlock?",
    anonymous: true,
    author_name: "Anonymous",
    is_mine: false,
    can_delete: false,
    created_at: iso(todayMs - 6 * HOUR_MS),
    upvotes: 7,
    upvoted: false,
    answers: [
      {
        id: 1,
        body: "Yes — if every request is granted only when the resulting state stays safe, the system can always complete all processes.",
        anonymous: false,
        author_name: "Meera Kapoor",
        verified: true,
        can_verify: false,
        can_delete: false,
        created_at: iso(todayMs - 5 * HOUR_MS),
      },
    ],
  },
];

const sharedDecks = [
  {
    id: 1,
    title: "DSA · Trees and Heaps",
    subject_code: "CS201",
    subject_title: "Data Structures and Algorithms",
    card_count: 18,
    author_name: "Meera Kapoor",
    is_mine: false,
    share_scope: "section" as const,
    shared_at: iso(todayMs - 28 * HOUR_MS),
  },
  {
    id: 2,
    title: "OS · Scheduling quick recall",
    subject_code: "CS203",
    subject_title: "Operating Systems",
    card_count: 12,
    author_name: "Aarav Sharma",
    is_mine: true,
    share_scope: "section" as const,
    shared_at: iso(todayMs - 50 * HOUR_MS),
  },
];

const members = [
  {
    id: 101,
    name: "Aarav Sharma",
    display_name: "Aarav Sharma",
    srn: "DEMO24CS001",
    photo: null as string | null,
    is_self: true,
    linked: true,
    last_sync_at: iso(todayMs - 12 * 60 * 1000),
    last_seen_at: iso(todayMs - 2 * 60 * 1000),
    online: true,
    can_message: true,
    attendance: { percentage: 75.4, attended: totalAttended, total: totalClasses },
  },
  {
    id: 102,
    name: "Diya Menon",
    display_name: "Diya Menon",
    srn: "DEMO24CS002",
    photo: null as string | null,
    is_self: false,
    linked: true,
    last_sync_at: iso(todayMs - 25 * 60 * 1000),
    last_seen_at: iso(todayMs - 5 * 60 * 1000),
    online: true,
    can_message: true,
    attendance: { percentage: 86.7, attended: 26, total: 30 },
  },
  {
    id: 103,
    name: "Kabir Nair",
    display_name: "Kabir Nair",
    srn: "DEMO24CS003",
    photo: null as string | null,
    is_self: false,
    linked: true,
    last_sync_at: iso(todayMs - 40 * 60 * 1000),
    last_seen_at: iso(todayMs - 40 * 60 * 1000),
    online: false,
    can_message: true,
    attendance: { percentage: 81.5, attended: 22, total: 27 },
  },
  {
    id: 104,
    name: "Isha Rao",
    display_name: "Isha Rao",
    srn: "DEMO24CS004",
    photo: null as string | null,
    is_self: false,
    linked: true,
    last_sync_at: iso(todayMs - 15 * 60 * 1000),
    last_seen_at: iso(todayMs - 2 * HOUR_MS),
    online: false,
    can_message: true,
    attendance: { percentage: 92.3, attended: 24, total: 26 },
  },
  {
    id: 105,
    name: "Rohan Iyer",
    display_name: "Rohan Iyer",
    srn: "DEMO24CS005",
    photo: null as string | null,
    is_self: false,
    linked: true,
    last_sync_at: iso(todayMs - 30 * 60 * 1000),
    last_seen_at: iso(todayMs - 3 * HOUR_MS),
    online: false,
    can_message: true,
    attendance: { percentage: 73.1, attended: 19, total: 26 },
  },
  {
    id: 106,
    name: "Meera Kapoor",
    display_name: "Meera Kapoor",
    srn: "DEMO24CS006",
    photo: null as string | null,
    is_self: false,
    linked: true,
    last_sync_at: iso(todayMs - 18 * 60 * 1000),
    last_seen_at: iso(todayMs - 10 * 60 * 1000),
    online: true,
    can_message: true,
    attendance: { percentage: 88.9, attended: 24, total: 27 },
  },
  {
    id: 107,
    name: "Vivaan Shah",
    display_name: "Vivaan Shah",
    srn: "DEMO24CS007",
    photo: null as string | null,
    is_self: false,
    linked: true,
    last_sync_at: iso(todayMs - 55 * 60 * 1000),
    last_seen_at: iso(todayMs - 1 * DAY_MS),
    online: false,
    can_message: true,
    attendance: { percentage: 78.3, attended: 18, total: 23 },
  },
  {
    id: 108,
    name: "Ananya Das",
    display_name: "Ananya Das",
    srn: "DEMO24CS008",
    photo: null as string | null,
    is_self: false,
    linked: true,
    last_sync_at: iso(todayMs - 20 * 60 * 1000),
    last_seen_at: iso(todayMs - 20 * 60 * 1000),
    online: true,
    can_message: true,
    attendance: { percentage: 90.5, attended: 19, total: 21 },
  },
];

const sectionLeaderboard = {
  entries: members
    .filter((member) => member.attendance)
    .map((member) => ({
      rank: 0,
      id: member.id,
      name: member.name,
      is_self: member.is_self,
      percentage: member.attendance?.percentage ?? 0,
      attended: member.attendance?.attended ?? 0,
      total: member.attendance?.total ?? 0,
    }))
    .sort((a, b) => b.percentage - a.percentage)
    .map((entry, index) => ({ ...entry, rank: index + 1 })),
  sharing: 7,
  you_share: true,
};

const sectionPayload = {
  section: {
    branch: "Computer Science and Engineering",
    program: "B.Tech CSE",
    section: "A",
    class_name: "Semester 5 · CSE-A",
    label: "CS-A",
  },
  members,
  leaderboard: sectionLeaderboard,
  total: members.length,
  reason: null,
};

const clubList = [
  {
    id: 1,
    name: "Code & Coffee",
    topic: "tech",
    topic_label: "Technology",
    description: "Weekly problem-solving circles, project demos and far too much filter coffee.",
    owner_id: 103,
    thread_id: 301 as number | null,
    member_count: 34,
    joined: true,
    unread: 2,
    created_at: iso(todayMs - 40 * DAY_MS),
    last_activity_at: iso(todayMs - 35 * 60 * 1000),
  },
  {
    id: 2,
    name: "Campus Lens",
    topic: "arts",
    topic_label: "Arts & Media",
    description: "Photowalks, campus stories and a shared pool of creative prompts.",
    owner_id: 102,
    thread_id: 302 as number | null,
    member_count: 19,
    joined: false,
    unread: 0,
    created_at: iso(todayMs - 28 * DAY_MS),
    last_activity_at: iso(todayMs - 4 * HOUR_MS),
  },
  {
    id: 3,
    name: "Robotics Circle",
    topic: "tech",
    topic_label: "Technology",
    description: "Build, break and rebuild small robots together.",
    owner_id: 106,
    thread_id: 303 as number | null,
    member_count: 22,
    joined: true,
    unread: 0,
    created_at: iso(todayMs - 33 * DAY_MS),
    last_activity_at: iso(todayMs - 9 * HOUR_MS),
  },
];

export const CLUB_TOPICS = [
  { key: "tech", label: "Technology" },
  { key: "sports", label: "Sports" },
  { key: "music", label: "Music" },
  { key: "arts", label: "Arts & Media" },
  { key: "academics", label: "Academics" },
];

const dmMessages = new Map<number, Array<Record<string, unknown>>>();
const message = (
  id: number,
  author_id: number,
  author_name: string,
  body: string,
  minutesAgo: number,
  is_mine = false,
) => ({
  id,
  body,
  kind: "text",
  deleted: false,
  author_id,
  author_name,
  author_photo: null,
  created_at: iso(todayMs - minutesAgo * 60 * 1000),
  is_mine,
  reply_to: null,
  receipt: is_mine ? "read" : null,
  read_count: is_mine ? 12 : 0,
  delivered_count: is_mine ? 14 : 0,
});

const sectionMessages = [
  message(1001, 102, "Diya Menon", "Did everyone find the new Operating Systems notes?", 180),
  message(1002, 103, "Kabir Nair", "Yes — Unit 3 is under Materials now.", 170),
  message(1003, 101, "Aarav Sharma", "Perfect. Mock test on Saturday morning?", 160, true),
  message(1004, 102, "Diya Menon", "Works for me — see you in LH-204.", 8),
];
const diyaMessages = [
  message(1101, 102, "Diya Menon", "Hey! Are the DBMS slides uploaded yet?", 95),
  message(1102, 101, "Aarav Sharma", "Yes, Unit 3 is in Materials. I just downloaded the normalization notes.", 90, true),
  message(1103, 102, "Diya Menon", "Perfect. ISA mock tomorrow after the 11:30 class?", 12),
];
const kabirMessages = [
  message(1201, 103, "Kabir Nair", "Sending the DSA tree questions in a minute.", 240),
  message(1202, 101, "Aarav Sharma", "Great, I'll add them to the study plan.", 232, true),
];
const rohanMessages = [
  message(1301, 105, "Rohan Iyer", "Hi! Could you share the OS lab template?", 45),
];
const club301Messages = [
  message(1401, 103, "Kabir Nair", "This week's contest sheet is pinned in the club notes.", 70),
  message(1402, 101, "Aarav Sharma", "I am in for Friday evening.", 65, true),
];
const club302Messages = [
  message(1501, 102, "Diya Menon", "Golden hour photowalk near the library steps?", 260),
];
const club303Messages = [
  message(1601, 106, "Meera Kapoor", "Line follower demo moved to the lab annex.", 540),
];
dmMessages.set(201, sectionMessages);
dmMessages.set(202, diyaMessages);
dmMessages.set(203, kabirMessages);
dmMessages.set(204, rohanMessages);
dmMessages.set(301, club301Messages);
dmMessages.set(302, club302Messages);
dmMessages.set(303, club303Messages);

const threads = [
  {
    id: 201,
    kind: "section",
    title: "CS-A room",
    subtitle: "Everyone in your division",
    photo: null,
    unread: 2,
    last_message: "Works for me — see you in LH-204.",
    last_message_at: iso(todayMs - 8 * 60 * 1000),
    last_id: 1004,
    online: null,
    last_seen_at: null,
    peer_id: null,
    club_id: null,
    request_status: "active",
    requested_by_me: false,
    can_accept: false,
    can_send: true,
    blocked_by_me: false,
    blocked: false,
  },
  {
    id: 202,
    kind: "dm",
    title: "Diya Menon",
    subtitle: "DEMO24CS002",
    photo: null,
    unread: 1,
    last_message: "Perfect. ISA mock tomorrow after the 11:30 class?",
    last_message_at: iso(todayMs - 12 * 60 * 1000),
    last_id: 1103,
    online: true,
    last_seen_at: iso(todayMs - 3 * 60 * 1000),
    peer_id: 102,
    club_id: null,
    request_status: "active",
    requested_by_me: false,
    can_accept: false,
    can_send: true,
    blocked_by_me: false,
    blocked: false,
  },
  {
    id: 203,
    kind: "dm",
    title: "Kabir Nair",
    subtitle: "DEMO24CS003",
    photo: null,
    unread: 0,
    last_message: "Great, I'll add them to the study plan.",
    last_message_at: iso(todayMs - 232 * 60 * 1000),
    last_id: 1202,
    online: false,
    last_seen_at: iso(todayMs - 40 * 60 * 1000),
    peer_id: 103,
    club_id: null,
    request_status: "active",
    requested_by_me: false,
    can_accept: false,
    can_send: true,
    blocked_by_me: false,
    blocked: false,
  },
  {
    id: 204,
    kind: "dm",
    title: "Rohan Iyer",
    subtitle: "DEMO24CS005",
    photo: null,
    unread: 1,
    last_message: "Hi! Could you share the OS lab template?",
    last_message_at: iso(todayMs - 45 * 60 * 1000),
    last_id: 1301,
    online: false,
    last_seen_at: iso(todayMs - 3 * HOUR_MS),
    peer_id: 105,
    club_id: null,
    request_status: "pending",
    requested_by_me: false,
    can_accept: true,
    can_send: false,
    blocked_by_me: false,
    blocked: false,
  },
  {
    id: 301,
    kind: "club",
    title: "Code & Coffee",
    subtitle: "18 members · Technology",
    photo: null,
    unread: 2,
    last_message: "I am in for Friday evening.",
    last_message_at: iso(todayMs - 35 * 60 * 1000),
    last_id: 1402,
    online: null,
    last_seen_at: null,
    peer_id: null,
    club_id: 1,
    request_status: "active",
    requested_by_me: false,
    can_accept: false,
    can_send: true,
    blocked_by_me: false,
    blocked: false,
  },
];

const decks = [
  {
    id: 101,
    title: "Data Structures · Trees and Heaps",
    subject_id: 101,
    subject_code: "CS201",
    subject_title: "Data Structures and Algorithms",
    coursecontent_id: 701,
    class_no: "12",
    class_title: "Trees, heaps and priority queues",
    kind: "manual",
    source_doc_id: "",
    source: "manual",
    description: "Quick recall cards for the ISA-2 tree and heap unit.",
    anki_deck_id: "",
    source_filename: "",
    imported_at: null,
    card_count: 4,
    draft_count: 0,
    due_count: 2,
    created_at: iso(todayMs - 12 * DAY_MS),
    updated_at: iso(todayMs - 2 * DAY_MS),
    share_scope: "section" as string,
    share_token: "",
    share_url: "",
    can_share: true,
  },
  {
    id: 102,
    title: "Database Normalization",
    subject_id: 102,
    subject_code: "CS202",
    subject_title: "Database Systems",
    coursecontent_id: 702,
    class_no: "8",
    class_title: "Functional dependencies and normal forms",
    kind: "notes",
    source_doc_id: "",
    source: "manual",
    description: "1NF to BCNF with worked examples.",
    anki_deck_id: "",
    source_filename: "",
    imported_at: null,
    card_count: 3,
    draft_count: 0,
    due_count: 1,
    created_at: iso(todayMs - 8 * DAY_MS),
    updated_at: iso(todayMs - 1 * DAY_MS),
    share_scope: "private" as string,
    share_token: "",
    share_url: "",
    can_share: true,
  },
];

const cards = [
  {
    id: 1001,
    deck_id: 101,
    front: "What is the time complexity of building a binary heap from n elements?",
    back: "O(n) using bottom-up heapify, not O(n log n).",
    front_html: "",
    back_html: "",
    card_type: "basic",
    source_ref: "manual",
    guid: "demo-card-1001",
    anki_ord: 0,
    note_type: "Basic",
    tags: "cs201 isa2 trees",
    status: "active",
    due_at: iso(todayMs - 2 * HOUR_MS),
    interval_days: 2,
    ease_factor: 2.5,
    repetitions: 3,
    lapses: 0,
    last_reviewed_at: iso(todayMs - 2 * DAY_MS) as string | null,
    last_rating: "good" as string | null,
    ai_flag: false,
    ai_note: "",
    ai_checked_at: null,
    deck_title: "Data Structures · Trees and Heaps",
  },
  {
    id: 1002,
    deck_id: 101,
    front: "Which traversal of a binary search tree yields sorted order?",
    back: "In-order traversal.",
    front_html: "",
    back_html: "",
    card_type: "basic",
    source_ref: "manual",
    guid: "demo-card-1002",
    anki_ord: 1,
    note_type: "Basic",
    tags: "cs201 isa2 trees",
    status: "active",
    due_at: iso(todayMs - 30 * 60 * 1000),
    interval_days: 1,
    ease_factor: 2.4,
    repetitions: 2,
    lapses: 0,
    last_reviewed_at: iso(todayMs - 1 * DAY_MS) as string | null,
    last_rating: "good" as string | null,
    ai_flag: false,
    ai_note: "",
    ai_checked_at: null,
    deck_title: "Data Structures · Trees and Heaps",
  },
  {
    id: 1003,
    deck_id: 101,
    front: "What is the height of a complete binary tree with n nodes?",
    back: "O(log n), specifically floor(log2 n).",
    front_html: "",
    back_html: "",
    card_type: "basic",
    source_ref: "manual",
    guid: "demo-card-1003",
    anki_ord: 2,
    note_type: "Basic",
    tags: "cs201 isa2 trees",
    status: "active",
    due_at: iso(todayMs + 2 * DAY_MS),
    interval_days: 4,
    ease_factor: 2.6,
    repetitions: 4,
    lapses: 0,
    last_reviewed_at: iso(todayMs - 1 * DAY_MS) as string | null,
    last_rating: "easy" as string | null,
    ai_flag: false,
