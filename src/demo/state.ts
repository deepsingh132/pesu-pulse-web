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
    ai_note: "",
    ai_checked_at: null,
    deck_title: "Data Structures · Trees and Heaps",
  },
  {
    id: 1004,
    deck_id: 101,
    front: "When is a binary heap a max-heap?",
    back: "When every parent is greater than or equal to both children.",
    front_html: "",
    back_html: "",
    card_type: "basic",
    source_ref: "manual",
    guid: "demo-card-1004",
    anki_ord: 3,
    note_type: "Basic",
    tags: "cs201 isa2 heaps",
    status: "active",
    due_at: iso(todayMs + 4 * DAY_MS),
    interval_days: 6,
    ease_factor: 2.5,
    repetitions: 4,
    lapses: 0,
    last_reviewed_at: iso(todayMs - 2 * DAY_MS) as string | null,
    last_rating: "good" as string | null,
    ai_flag: false,
    ai_note: "",
    ai_checked_at: null,
    deck_title: "Data Structures · Trees and Heaps",
  },
  {
    id: 1005,
    deck_id: 102,
    front: "Which normal form removes partial dependencies?",
    back: "Second normal form (2NF).",
    front_html: "",
    back_html: "",
    card_type: "basic",
    source_ref: "manual",
    guid: "demo-card-1005",
    anki_ord: 0,
    note_type: "Basic",
    tags: "cs202 dbms normalization",
    status: "active",
    due_at: iso(todayMs - 90 * 60 * 1000),
    interval_days: 2,
    ease_factor: 2.5,
    repetitions: 3,
    lapses: 1,
    last_reviewed_at: iso(todayMs - 2 * DAY_MS) as string | null,
    last_rating: "again" as string | null,
    ai_flag: false,
    ai_note: "",
    ai_checked_at: null,
    deck_title: "Database Normalization",
  },
  {
    id: 1006,
    deck_id: 102,
    front: "What does BCNF require for every non-trivial functional dependency?",
    back: "Its determinant must be a superkey.",
    front_html: "",
    back_html: "",
    card_type: "basic",
    source_ref: "manual",
    guid: "demo-card-1006",
    anki_ord: 1,
    note_type: "Basic",
    tags: "cs202 dbms normalization",
    status: "active",
    due_at: iso(todayMs + 3 * DAY_MS),
    interval_days: 3,
    ease_factor: 2.4,
    repetitions: 2,
    lapses: 0,
    last_reviewed_at: iso(todayMs - 1 * DAY_MS) as string | null,
    last_rating: "good" as string | null,
    ai_flag: false,
    ai_note: "",
    ai_checked_at: null,
    deck_title: "Database Normalization",
  },
  {
    id: 1007,
    deck_id: 102,
    front: "Why does a transitive dependency violate 3NF?",
    back: "A non-key attribute depends on another non-key attribute instead of directly on the key.",
    front_html: "",
    back_html: "",
    card_type: "basic",
    source_ref: "manual",
    guid: "demo-card-1007",
    anki_ord: 2,
    note_type: "Basic",
    tags: "cs202 dbms normalization",
    status: "active",
    due_at: iso(todayMs + 5 * DAY_MS),
    interval_days: 5,
    ease_factor: 2.6,
    repetitions: 3,
    lapses: 0,
    last_reviewed_at: iso(todayMs - 1 * DAY_MS) as string | null,
    last_rating: "good" as string | null,
    ai_flag: false,
    ai_note: "",
    ai_checked_at: null,
    deck_title: "Database Normalization",
  },
];

const assignments = [
  {
    id: 701,
    title: "DBMS worksheet: normalization practice",
    type: "Assignment",
    subject: "CS202 · Database Systems",
    start: iso(todayMs - 2 * DAY_MS),
    due: iso(todayMs + 1 * DAY_MS),
    status: "Pending",
    evaluation_status: "Not evaluated",
    marks: null,
    max_marks: "10",
    first_seen_at: iso(todayMs - 2 * DAY_MS),
    submission: null,
  },
  {
    id: 702,
    title: "Operating Systems lab record",
    type: "Lab record",
    subject: "CS203 · Operating Systems",
    start: iso(todayMs - 4 * DAY_MS),
    due: iso(todayMs + 3 * DAY_MS),
    status: "Submitted",
    evaluation_status: "Evaluated",
    marks: "9",
    max_marks: "10",
    first_seen_at: iso(todayMs - 4 * DAY_MS),
    submission: null,
  },
  {
    id: 703,
    title: "DSA tutorial sheet 6",
    type: "Tutorial",
    subject: "CS201 · Data Structures and Algorithms",
    start: iso(todayMs - 1 * DAY_MS),
    due: iso(todayMs + 5 * DAY_MS),
    status: "Pending",
    evaluation_status: "Not evaluated",
    marks: null,
    max_marks: "5",
    first_seen_at: iso(todayMs - 1 * DAY_MS),
    submission: null,
  },
];

const examStart = todayMs + ((3 * 24 + 4) * 60 + 15) * 60 * 1000;
const examEnd = examStart + HOUR_MS;
const examStart2 = todayMs + 10 * DAY_MS;
const examEnd2 = examStart2 + HOUR_MS;

const exams = [
  {
    subject_code: "CS201",
    subject_name: "Data Structures and Algorithms",
    assessment: "ISA-2",
    terminal: "T3",
    room: "LH-204",
    starts_at: iso(examStart),
    ends_at: iso(examEnd),
    is_today: false,
    source: "timetable",
    source_title: "Demo ISA timetable",
    source_date: dateKey(examStart),
  },
  {
    subject_code: "CS202",
    subject_name: "Database Systems",
    assessment: "ISA-2",
    terminal: "T3",
    room: "LH-101",
    starts_at: iso(examStart2),
    ends_at: iso(examEnd2),
    is_today: false,
    source: "timetable",
    source_title: "Demo ISA timetable",
    source_date: dateKey(examStart2),
  },
];

const calendar = [
  {
    name: "ISA-2 examinations",
    type: "Exam",
    description: "Second internal assessment window",
    start: dateKey(examStart),
    end: dateKey(examStart2),
    is_holiday: false,
  },
  {
    name: "Reading break",
    type: "Holiday",
    description: "No scheduled classes",
    start: dateKey(todayMs + 17 * DAY_MS),
    end: dateKey(todayMs + 18 * DAY_MS),
    is_holiday: true,
  },
  {
    name: "Semester project review",
    type: "Academic",
    description: "Final project demo and report submission",
    start: dateKey(todayMs + 32 * DAY_MS),
    end: dateKey(todayMs + 32 * DAY_MS),
    is_holiday: false,
  },
];

const alerts = [
  {
    kind: "attendance",
    subject_code: "CS202",
    message: "Database Systems is below your 75% target. Attend the next 3 classes to recover.",
    created_at: iso(todayMs - 5 * HOUR_MS),
  },
  {
    kind: "attendance",
    subject_code: "EC204",
    message: "Digital Logic Design dropped to 62.5%. Plan your next classes carefully.",
    created_at: iso(todayMs - 1 * DAY_MS),
  },
];

const results = {
  isa: [
    {
      assessment: "ISA-1",
      subjects: subjectList.map((subject, index) => ({
        subject_code: subject.subject_code,
        subject_name: subject.subject_name,
        marks: String(16 - (index % 3)),
        max_marks: 20,
        cutoff_marks: 8,
        batch_class_id: 5071,
      })),
    },
    {
      assessment: "ISA-2",
      subjects: subjectList.map((subject, index) => ({
        subject_code: subject.subject_code,
        subject_name: subject.subject_name,
        marks: index === 3 ? null : String(17 - (index % 2)),
        max_marks: 20,
        cutoff_marks: 8,
        batch_class_id: 5071,
      })),
    },
  ],
  esa: [
    {
      subject_code: "CS101",
      subject_name: "Programming Fundamentals",
      grade: "A",
      semester: "Semester 1",
    },
    {
      subject_code: "MA102",
      subject_name: "Discrete Mathematics",
      grade: "A+",
      semester: "Semester 1",
    },
    {
      subject_code: "CS205",
      subject_name: "Computer Networks",
      grade: "A",
      semester: "Semester 4",
    },
  ],
  grades: [
    {
      batch_class_id: 5071,
      semester: 1,
      sgpa: "8.82",
      cgpa: "8.82",
      subjects: [
        { subject_code: "CS101", subject_name: "Programming Fundamentals", grade: "A", credits: 4, earned_credit: 4 },
        { subject_code: "MA102", subject_name: "Discrete Mathematics", grade: "A+", credits: 4, earned_credit: 4 },
        { subject_code: "HS101", subject_name: "Communication Skills", grade: "A", credits: 2, earned_credit: 2 },
      ],
    },
    {
      batch_class_id: 5071,
      semester: 4,
      sgpa: "8.55",
      cgpa: "8.64",
      subjects: [
        { subject_code: "CS205", subject_name: "Computer Networks", grade: "A", credits: 4, earned_credit: 4 },
        { subject_code: "CS206", subject_name: "Software Engineering", grade: "A", credits: 4, earned_credit: 4 },
        { subject_code: "CS207", subject_name: "Theory of Computation", grade: "B+", credits: 3, earned_credit: 3 },
      ],
    },
  ],
};

const timetableDays = [
  {
    day: 1,
    classes: [
      { subject_code: "CS201", subject_name: "Data Structures and Algorithms", room: "LH-204", start_time: "09:00", end_time: "09:50", slot_order: 1 },
      { subject_code: "CS203", subject_name: "Operating Systems", room: "LH-204", start_time: "10:00", end_time: "10:50", slot_order: 2 },
      { subject_code: "CS202", subject_name: "Database Systems", room: "LH-204", start_time: "11:00", end_time: "11:50", slot_order: 3 },
    ],
  },
  {
    day: 2,
    classes: [
      { subject_code: "EC204", subject_name: "Digital Logic Design", room: "EC-Lab-2", start_time: "09:00", end_time: "10:30", slot_order: 1 },
      { subject_code: "HS205", subject_name: "Technical Communication", room: "LH-101", start_time: "11:00", end_time: "11:50", slot_order: 2 },
      { subject_code: "CS201", subject_name: "Data Structures and Algorithms", room: "LH-204", start_time: "14:00", end_time: "14:50", slot_order: 3 },
    ],
  },
  {
    day: 3,
    classes: [
      { subject_code: "CS202", subject_name: "Database Systems", room: "LH-204", start_time: "09:00", end_time: "09:50", slot_order: 1 },
      { subject_code: "CS203", subject_name: "Operating Systems", room: "OS-Lab", start_time: "10:00", end_time: "11:30", slot_order: 2 },
    ],
  },
  {
    day: 4,
    classes: [
      { subject_code: "CS201", subject_name: "Data Structures and Algorithms", room: "LH-204", start_time: "09:00", end_time: "09:50", slot_order: 1 },
      { subject_code: "EC204", subject_name: "Digital Logic Design", room: "LH-204", start_time: "10:00", end_time: "10:50", slot_order: 2 },
      { subject_code: "HS205", subject_name: "Technical Communication", room: "LH-101", start_time: "11:00", end_time: "11:50", slot_order: 3 },
    ],
  },
  {
    day: 5,
    classes: [
      { subject_code: "CS202", subject_name: "Database Systems", room: "DB-Lab", start_time: "09:00", end_time: "10:30", slot_order: 1 },
      { subject_code: "CS203", subject_name: "Operating Systems", room: "LH-204", start_time: "11:00", end_time: "11:50", slot_order: 2 },
    ],
  },
  {
    day: 6,
    classes: [
      { subject_code: "CS201", subject_name: "Data Structures and Algorithms", room: "LH-204", start_time: "09:00", end_time: "10:30", slot_order: 1 },
    ],
  },
];

const todayDay = new Date(todayMs).getDay();
const classesToday =
  timetableDays.find((day) => day.day === todayDay)?.classes ??
  timetableDays[0].classes;

const nextClassDate = new Date(todayMs + 45 * 60 * 1000);

const todayBrief = {
  generated_at: iso(todayMs),
  date: todayKey,
  greeting: "Good evening",
  name: "Aarav",
  linked: true,
  is_holiday: false,
  holiday: null,
  current_class: null,
  next_class: {
    subject_code: classesToday[0]?.subject_code ?? "CS201",
    subject_name: classesToday[0]?.subject_name ?? "Data Structures and Algorithms",
    room: classesToday[0]?.room ?? "LH-204",
    start_time: classesToday[0]?.start_time ?? "09:00",
    end_time: classesToday[0]?.end_time ?? "09:50",
    status: "upcoming",
    starts_at: iso(nextClassDate.getTime()),
    ends_at: iso(nextClassDate.getTime() + 50 * 60 * 1000),
    minutes_until: 45,
  },
  attendance: {
    overall,
    risk_subjects: subjectList
      .filter((subject) => subject.percentage < 75)
      .map((subject) => ({
        subject_code: subject.subject_code,
        subject_name: subject.subject_name,
        percentage: subject.percentage,
        must_attend: subject.must_attend,
      })),
    message: `You are at ${overall.percentage.toFixed(1)}% overall. ${atRiskCount} subjects are below your 75% target.`,
  },
  counts: {
    assignments_today: 1,
    assignments_week: 2,
    assignments_overdue: 0,
    flashcards_due: 3,
    flashcard_drafts: 0,
    flashcard_decks: decks.length,
    unread_chat: 4,
    notices_today: 2,
    exams_today: 0,
  },
  agenda: [
    {
      kind: "class",
      title: classesToday[0]?.subject_name ?? "Data Structures and Algorithms",
      subtitle: `Next class · ${classesToday[0]?.room ?? "LH-204"} · ${classesToday[0]?.start_time ?? "09:00"}`,
      when: iso(nextClassDate.getTime()),
      href: "/timetable",
      tone: "lime",
    },
    {
      kind: "assignment",
      title: "DBMS worksheet: normalization practice",
      subtitle: "Due tomorrow · Database Systems",
      when: iso(todayMs + DAY_MS),
      href: "/assignments",
      tone: "amber",
    },
    {
      kind: "exam",
      title: "ISA-2 · Data Structures and Algorithms",
      subtitle: "Room LH-204 · 3 days to go",
      when: iso(examStart),
      href: "/exam",
      tone: "amber",
    },
  ],
  pulse: [
    {
      kind: "notice",
      title: "ISA-2 timetable is out",
      subtitle: "Check Exam mode for room and reporting time.",
      when: iso(todayMs - 4 * HOUR_MS),
      href: "/section",
      tone: "sky",
    },
    {
      kind: "flashcards",
      title: "3 cards are due today",
      subtitle: "Clear your review goal in about five minutes.",
      when: iso(todayMs),
      href: "/study",
      tone: "lime",
    },
  ],
  nothing_urgent: false,
  attendance_marked: {
    lecture_id: 9001,
    subject_code: "CS203",
    subject_name: "Operating Systems",
    room: "LH-204",
    start_time: "11:00",
    end_time: "11:50",
    status: "present",
    marked_at: iso(todayMs - 6 * HOUR_MS),
    href: "/attendance?subject=CS203",
  },
  bunk_plan: subjectList.map((subject) => ({
    subject_code: subject.subject_code,
    subject_name: subject.subject_name,
    room: "LH-204",
    start_time: "11:00",
    end_time: "11:50",
    standard: subject.subject_code,
    safe_to_miss: subject.percentage >= subject.target_pct,
    projected_if_missed: Math.round(((subject.attended / (subject.total + 1)) * 100) * 10) / 10,
    projected_if_attended: Math.round(((subject.attended + 1) / (subject.total + 1)) * 1000) / 10,
    target_pct: subject.target_pct,
    message:
      subject.percentage >= subject.target_pct
        ? "You are above target in this subject."
        : "Attend this class to move back toward your target.",
  })),
  bunk_headline: "Attend the next few classes to rebuild a safety margin.",
  attendance_check: [],
  updates: {
    count: 3,
    unread: 3,
    items: [],
    since: iso(todayMs - 1 * DAY_MS),
    seen_at: iso(todayMs - 12 * HOUR_MS),
  },
};

const updateItems = [
  {
    id: "attendance-cs203-present",
    kind: "attendance",
    title: "Marked present · Operating Systems",
    subtitle: "11:00–11:50 · LH-204",
    href: "/attendance?subject=CS203",
    tone: "lime",
    when: iso(todayMs - 6 * HOUR_MS),
  },
  {
    id: "assignment-dbms-due",
    kind: "assignment_due",
    title: "DBMS worksheet due tomorrow",
    subtitle: "Database Systems · 10 marks",
    href: "/assignments",
    tone: "amber",
    when: iso(todayMs - 2 * HOUR_MS),
  },
  {
    id: "notice-isa2",
    kind: "notice",
    title: "ISA-2 timetable published",
    subtitle: "Check the exam schedule and seating",
    href: "/exam",
    tone: "sky",
    when: iso(todayMs - 4 * HOUR_MS),
  },
  {
    id: "chat-diya",
    kind: "chat",
    title: "New message from Diya Menon",
    subtitle: "Perfect. ISA mock tomorrow after the 11:30 class?",
    href: "/chat",
    tone: "lime",
    when: iso(todayMs - 12 * 60 * 1000),
  },
];

const updatesPayload = {
  count: 3,
  unread: 3,
  items: updateItems,
  since: iso(todayMs - 1 * DAY_MS),
  seen_at: iso(todayMs - 12 * HOUR_MS),
};

const badges = [
  {
    key: "first_steps",
    title: "First Steps",
    description: "Import or create your first flashcard deck.",
    tier: "common",
    xp: 50,
    metric: "imported_decks",
    target: 1,
    title_reward: null,
    earned: true,
    awarded_at: iso(todayMs - 12 * DAY_MS),
    progress: { current: 1, target: 1, raw: 2 },
  },
  {
    key: "review_rookie",
    title: "Review Rookie",
    description: "Complete 50 flashcard reviews.",
    tier: "common",
    xp: 80,
    metric: "total_reviews",
    target: 50,
    title_reward: null,
    earned: true,
    awarded_at: iso(todayMs - 4 * DAY_MS),
    progress: { current: 50, target: 50, raw: 62 },
  },
  {
    key: "week_warrior",
    title: "Week Warrior",
    description: "Study for 7 days in a row.",
    tier: "rare",
    xp: 200,
    metric: "best_streak",
    target: 7,
    title_reward: "Consistent Learner",
    earned: false,
    awarded_at: null,
    progress: { current: 5, target: 7, raw: 5 },
  },
  {
    key: "deck_builder",
    title: "Deck Builder",
    description: "Create 5 decks of your own.",
    tier: "uncommon",
    xp: 120,
    metric: "imported_decks",
    target: 5,
    title_reward: "Deck Builder",
    earned: false,
    awarded_at: null,
    progress: { current: 2, target: 5, raw: 2 },
  },
];

const challenges = [
  {
    id: 1,
    key: "daily_ten",
    title: "Ten-card warm-up",
    description: "Review 10 cards today.",
    period: "daily",
    progress: 6,
    target: 10,
    xp: 30,
    completed: false,
    claimed: false,
    claimable: false,
    expired: false,
    period_start: iso(todayMs),
    period_end: iso(todayMs + DAY_MS),
    expires_at: iso(todayMs + DAY_MS),
    claim_by: iso(todayMs + 2 * DAY_MS),
    completed_at: null,
    claimed_at: null as string | null,
  },
  {
    id: 2,
    key: "weekly_fifty",
    title: "Fifty reviews this week",
    description: "Keep the spaced-review loop going.",
    period: "weekly",
    progress: 48,
    target: 50,
    xp: 120,
    completed: true,
    claimed: false,
    claimable: true,
    expired: false,
    period_start: iso(todayMs - 4 * DAY_MS),
    period_end: iso(todayMs + 3 * DAY_MS),
    expires_at: iso(todayMs + 3 * DAY_MS),
    claim_by: iso(todayMs + 4 * DAY_MS),
    completed_at: iso(todayMs - 3 * HOUR_MS),
    claimed_at: null as string | null,
  },
];

const profileBadges = badges
  .filter((badge) => badge.earned)
  .map(({ key, title, description, tier, xp, title_reward, awarded_at }) => ({
    key,
    title,
    description,
    tier,
    xp,
    title_reward,
    awarded_at,
  }));

const titles = ["Rising Scholar", "Consistent Learner", "Night Owl"];
const frames = [
  { key: "none", label: "No frame", description: "The clean default avatar.", source: "Default", owned: true },
  { key: "bronze", label: "Bronze Wings", description: "Warm bronze feathers for your first steps.", source: "Starter", owned: true },
  { key: "laurel", label: "Laurel", description: "A green laurel for a well-rounded shelf.", source: "Achievements", owned: true },
  { key: "starlight", label: "Starlight", description: "A glowing frame earned from a weekly chest.", source: "Weekly chest", owned: false },
];
const themes = [
  { key: "lime", label: "Pulse Lime", description: "The classic PESU Pulse accent.", source: "Default", owned: true },
  { key: "ocean", label: "Ocean", description: "A cool blue accent for long study sessions.", source: "Rewards", owned: true },
  { key: "sunset", label: "Sunset", description: "A warm amber accent for evening revision.", source: "Weekly chest", owned: false },
];
const jagoCosmetics = [
  { key: "none", label: "Classic Jago", description: "No extra accessories.", source: "Default", owned: true },
  { key: "scarf", label: "Study Scarf", description: "A cosy scarf for late-night revision.", source: "Rewards", owned: true },
  { key: "cap", label: "Graduation Cap", description: "For the week before exams.", source: "Weekly chest", owned: false },
];
const titleOptions = titles.map((title, index) => ({
  key: title.toLowerCase().replace(/\s+/g, "_"),
  label: title,
  description: index === 0 ? "A title for starting the study loop." : "Collected through achievements.",
  source: "Achievements",
  owned: index !== 2,
}));

export function createDemoState() {
  return {
    user: { ...demoUser },
    settings: structuredClone(settings),
    subjects: subjectList,
    overall,
    trend,
    results,
    exams,
    calendar,
    alerts,
    timetableDays,
    todayBrief,
    assignments,
    notices: structuredClone(notices),
    polls: structuredClone(polls),
    posts: structuredClone(posts),
    doubts: structuredClone(doubts),
    sharedDecks: structuredClone(sharedDecks),
    section: structuredClone(sectionPayload),
    clubs: structuredClone(clubList),
    threads: structuredClone(threads),
    messagesByThread: new Map(
      [...dmMessages.entries()].map(([key, value]) => [key, structuredClone(value)]),
    ),
    nextMessageId: 2000,
    nextNoticeId: 3,
    nextPostId: 3,
    nextPollId: 2,
    nextDoubtId: 2,
    nextDoubtAnswerId: 2,
    decks: structuredClone(decks),
    cards: structuredClone(cards),
    nextDeckId: 103,
    nextCardId: 1008,
    updates: structuredClone(updatesPayload),
    enemies: [] as unknown[],
    discoveryStates: {} as Record<
      string,
      {
        feature_key: string;
        seen_at: string | null;
        dismissed_at: string | null;
        completed_at: string | null;
      }
    >,
    blocks: [] as Array<{ id: number; name: string; srn: string; photo: null; blocked_at: string }>,
    wallpaper: {
      style: "theme",
      color: "#182116",
      color2: "#0d130d",
      doodle: "class",
      doodle_color: "#9bbf6a",
    },
    claimedRewards: {
      weeklyClaimed: false,
      claimedAt: null as string | null,
      equipped: { frame: "none", theme: "lime", jago: "none", title: "rising_scholar" },
      wallet: { streak_freezes: 2, max_streak_freezes: 3, freezes_used: 1, chests_claimed: 4 },
    },
    inviteCode: "DEMO-CS24",
    shareItems: [] as Array<Record<string, unknown>>,
    duelStates: new Map<number, Record<string, unknown>>(),
    nextDuelId: 503,
  };
}

export const demoConstants = {
  DAY_MS,
  HOUR_MS,
  todayKey,
  periodStart,
  weekEnd,
  badges,
  challenges,
  profileBadges,
  titles,
  frames,
  themes,
  jagoCosmetics,
  titleOptions,
  clubList,
  members,
  totalAttended,
  totalClasses,
  overallPercentage,
  atRiskCount,
};
