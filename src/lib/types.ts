export type FeatureKey =
  | "attendance_overview"
  | "bunk_calculator"
  | "attendance_table"
  | "today_classes"
  | "low_attendance_banner"
  | "isa_marks"
  | "esa_results"
  | "semester_grades"
  | "seating"
  | "calendar";

export type RiskStatus = "safe" | "watch" | "at_risk" | "critical";
export type ClassStatus =
  | "attended"
  | "bunked"
  | "ongoing"
  | "upcoming"
  | "not_marked"
  | "unmarked"
  | "completed";

export type AccessStatus = "pending" | "active" | "suspended" | "rejected";

export interface User {
  id: number;
  email: string;
  display_name: string;
  linked: boolean;
  srn: string | null;
  name: string | null;
  class_name: string | null;
  photo: string | null;
  section?: string | null;
  branch?: string | null;
  program?: string | null;
  access_status: AccessStatus;
  status_reason: string | null;
  requested_at: string | null;
  approved_at: string | null;
  gamification_enabled: boolean;
  onboarding_completed: boolean;
  platform_features: Record<string, boolean>;
  profile_frame: string;
  theme_accent: string;
  jago_cosmetic: string;
  profile_title: string;
  is_owner: boolean;
  chat_muted_until?: string | null;
  chat_mute_reason?: string;
}

export interface Subject {
  subject_code: string;
  subject_name: string;
  subject_id: number;
  attended: number;
  total: number;
  target_pct: number;
  percentage: number;
  can_bunk: number | null;
  must_attend: number;
  remaining_classes: number | null;
  projected_if_perfect: number | null;
  can_recover: boolean | null;
  status: RiskStatus;
}

export interface Overall {
  attended: number;
  total: number;
  percentage: number;
  target_pct: number;
  can_bunk: number | null;
  must_attend: number;
  status: RiskStatus;
  subjects: number;
  at_risk_subjects: number;
}

export interface TodayClass {
  subject_code: string;
  subject_name: string;
  room: string;
  start_time: string;
  end_time: string;
  slot_order: number;
  status: ClassStatus;
}

export interface Today {
  date: string;
  day: number;
  is_holiday: boolean;
  holiday: { name: string; type: string } | null;
  classes: TodayClass[];
}

export interface TodayClassBrief {
  subject_code: string;
  subject_name: string;
  room: string;
  start_time: string;
  end_time: string;
  status: ClassStatus;
  starts_at: string | null;
  ends_at: string | null;
  minutes_until: number | null;
}

export type TodayTone = "lime" | "amber" | "danger" | "sky" | "muted";

export interface TodayItem {
  kind: string;
  title: string;
  subtitle: string;
  when: string | null;
  href: string;
  tone: TodayTone;
  meta?: Record<string, unknown>;
}

export interface AttendanceMarked {
  lecture_id: number;
  subject_code: string;
  subject_name: string;
  room: string;
  start_time: string;
  end_time: string;
  status: "present" | "absent";
  marked_at: string | null;
  href: string;
}

export interface BunkPlanItem {
  subject_code: string;
  subject_name: string;
  room: string;
  start_time: string;
  end_time: string;
  standard: string;
  safe_to_miss: boolean;
  projected_if_missed: number;
  projected_if_attended: number;
  target_pct: number;
  message: string;
}

export interface AttendanceCheck {
  kind: "attendance_check";
  subject_code: string;
  subject_name: string;
  room: string;
  start_time: string;
  end_time: string;
  minutes_since_end: number;
  title: string;
  subtitle: string;
  href: string;
  tone: TodayTone;
}

export interface UpdateItem {
  id: string;
  kind: string;
  title: string;
  subtitle: string;
  href: string;
  tone: TodayTone;
  when: string | null;
}

export interface PushDeviceStatus {
  id: number | string;
  label: string;
  service: string;
  transport?: "web" | "fcm";
  current: boolean;
  created_at: string | null;
  last_success_at: string | null;
  last_error: string | null;
  last_error_at: string | null;
}

export interface PushStatus {
  web_push: boolean;
  fcm?: boolean;
  devices: number;
  web_devices?: number;
  android_devices?: number;
  last_subscribed_at: string | null;
  items: PushDeviceStatus[];
}

export interface UpdatesPayload {
  count: number;
  unread?: number;
  items: UpdateItem[];
  since: string | null;
  seen_at: string | null;
}

export interface TodayBrief {
  generated_at: string;
  date: string;
  greeting: string;
  name: string;
  linked: boolean;
  is_holiday: boolean;
  holiday: { name: string; type: string } | null;
  current_class: TodayClassBrief | null;
  next_class: TodayClassBrief | null;
  attendance: {
    overall: Overall;
    risk_subjects: {
      subject_code: string;
      subject_name: string;
      percentage: number;
      must_attend: number;
    }[];
    message: string;
  };
  counts: {
    assignments_today: number;
    assignments_week: number;
    assignments_overdue: number;
    flashcards_due: number;
    flashcard_drafts: number;
    flashcard_decks: number;
    unread_chat: number;
    notices_today: number;
    exams_today: number;
  };
  agenda: TodayItem[];
  pulse: TodayItem[];
  nothing_urgent: boolean;
  attendance_marked: AttendanceMarked | null;
  bunk_plan: BunkPlanItem[];
  bunk_headline: string | null;
  attendance_check: AttendanceCheck[];
  updates: UpdatesPayload;
}

export interface TrendPoint {
  date: string;
  attended: number;
  total: number;
  percentage: number;
}

export interface Exam {
  subject_code: string;
  subject_name: string;
  assessment: string;
  terminal: string;
  room: string;
  starts_at: string | null;
  ends_at: string | null;
  is_today: boolean;
  source?: "timetable" | "seating";
  source_title?: string | null;
  source_date?: string | null;
}

export interface Alert {
  kind: string;
  subject_code: string | null;
  message: string;
  created_at: string | null;
}

export interface CalendarItem {
  name: string;
  type: string;
  description: string | null;
  start: string | null;
  end: string | null;
  is_holiday: boolean;
}

export interface Semester {
  batch_class_id: number;
  class_name: string;
  order: number;
  selected: boolean;
}

export interface NotificationPrefs {
  push_enabled: boolean;
  attendance: boolean;
  assignments: boolean;
  marks: boolean;
  results: boolean;
  seating: boolean;
  materials: boolean;
  class_reminders: boolean;
  flashcards: boolean;
  notices: boolean;
  chat: boolean;
  quiet_start: string;
  quiet_end: string;
  daily_cap: number;
  exam_week: boolean;
}

export interface SettingsPayload {
  target_pct: number;
  alert_threshold: number;
  features: Record<FeatureKey, boolean>;
  dashboard_order: string[];
  notification_prefs: NotificationPrefs;
  digest_enabled: boolean;
  digest_time: string;
  instant_alerts: boolean;
  notify_absent: boolean;
  notify_present: boolean;
  notify_assignments: boolean;
  share_directory: boolean;
  share_attendance: boolean;
  chat_enabled: boolean;
  chat_privacy: "everyone" | "course" | "section" | "nobody";
  photo_privacy: "everyone" | "course" | "section" | "nobody";
  profile_bio: string;
  profile_visibility: "everyone" | "course" | "section" | "nobody";
  profile_show_achievements: boolean;
  profile_show_stats: boolean;
  gamification_enabled: boolean;
  profile_frame: string;
  theme_accent: string;
  jago_cosmetic: string;
  profile_title: string;
  leaderboard_opt_in: boolean;
  leaderboard_display: "name" | "alias";
  leaderboard_alias: string;
  ai_tutor_enabled: boolean;
  onboarding_completed: boolean;
  sync_interval_minutes: number;
  timezone: string;
  sem_end_date: string | null;
  selected_batch_class_id: number | null;
  email: string;
  email_configured: boolean;
  last_email_date?: string | null;
  last_absence_email_date?: string | null;
  last_email_kind?: string;
  semesters: Semester[];
  last_sync_at: string | null;
  last_sync_ok: boolean | null;
  last_sync_error: string | null;
}

export interface Dashboard {
  generated_at: string;
  profile: {
    name: string;
    srn: string | null;
    class_name: string | null;
    branch: string | null;
    program: string | null;
    section: string | null;
    photo: string | null;
    email: string;
  };
  link: {
    linked: boolean;
      last_login_at: string | null;
    last_sync_at: string | null;
    last_sync_ok: boolean | null;
    last_sync_error: string | null;
    syncing: boolean;
  };
  settings: {
    target_pct: number;
    alert_threshold: number;
    digest_enabled: boolean;
    digest_time: string;
    instant_alerts: boolean;
    notify_absent?: boolean;
    notify_present?: boolean;
    sync_interval_minutes: number;
    timezone: string;
    features: Record<FeatureKey, boolean>;
    dashboard_order: string[];
    sem_end_date: string | null;
    selected_batch_class_id: number | null;
  };
  semesters: Semester[];
  overall: Overall;
  subjects: Subject[];
  today: Today;
  trend: TrendPoint[];
  exams: Exam[];
  alerts: Alert[];
  calendar: CalendarItem[];
}

export interface LectureRecord {
  date: string;
  start_time: string;
  end_time: string;
  status: "present" | "absent";
}

export interface SubjectHistory {
  subject_code: string;
  records: LectureRecord[];
  daily: TrendPoint[];
}

export interface IsaGroup {
  assessment: string;
  subjects: {
    subject_code: string;
    subject_name: string;
    marks: string | null;
    max_marks: number | null;
    cutoff_marks: number | null;
    batch_class_id: number;
  }[];
}

export interface ResultsPayload {
  isa: IsaGroup[];
  esa: {
    subject_code: string;
    subject_name: string | null;
    grade: string | null;
    semester: string | null;
  }[];
  grades: {
    batch_class_id: number;
    semester: number;
    sgpa: string | null;
    cgpa: string | null;
    subjects: {
      subject_code: string;
      subject_name: string;
      grade: string;
      credits: number;
      earned_credit: number;
    }[];
  }[];
}

export interface TimetableDay {
  day: number;
  classes: {
    subject_code: string;
    subject_name: string;
    room: string;
    start_time: string;
    end_time: string;
    slot_order: number;
  }[];
}

export interface SyncResult {
  ok: boolean;
  subjects: number;
  lectures: number;
  new_absences: number;
}

export type InviteStatus = "active" | "used" | "expired" | "revoked";

export interface InviteCode {
  id: number;
  code: string;
  label: string;
  kind: "personal";
  created_by?: number | null;
  created_at: string | null;
  expires_at: string | null;
  max_uses: number;
  used_count: number;
  last_used_at: string | null;
  revoked_at: string | null;
  status: InviteStatus;
}

export interface PersonalInvitePayload {
  invite: InviteCode;
  share_url: string;
}

export interface SectionMember {
  id: number;
  name: string;
  display_name: string;
  srn: string | null;
  photo: string | null;
  is_self: boolean;
  linked: boolean;
  last_sync_at: string | null;
  last_seen_at: string | null;
  online: boolean;
  blocked_by_me?: boolean;
  blocked?: boolean;
  can_message?: boolean;
  attendance: {
    percentage: number;
    attended: number;
    total: number;
  } | null;
}

export interface CoursePerson {
  id: number;
  name: string;
  display_name: string;
  srn: string;
  section: string;
  photo: string | null;
  online: boolean;
  last_seen_at: string | null;
  thread_id: number | null;
  can_message: boolean;
  blocked: boolean;
  privacy: "course" | "everyone";
}

export interface CourseDirectoryPayload {
  eligible: boolean;
  course: string;
  people: CoursePerson[];
  reason: string | null;
}

export interface SectionLeaderEntry {
  rank: number;
  id: number;
  name: string;
  is_self: boolean;
  percentage: number;
  attended: number;
  total: number;
}

export interface SectionLeaderboard {
  entries: SectionLeaderEntry[];
  sharing: number;
  you_share: boolean;
}

export interface SectionNotice {
  id: number;
  body: string;
  created_at: string | null;
  author_id: number;
  author_name: string;
  is_mine: boolean;
  is_official?: boolean;
  pinned?: boolean;
  can_delete: boolean;
}

export interface SectionPollOption {
  id: number;
  text: string;
  votes: number;
}

export interface SectionPoll {
  id: number;
  question: string;
  created_at: string | null;
  closes_at: string | null;
  closed: boolean;
  author_id: number;
  author_name: string;
  is_mine: boolean;
  can_manage: boolean;
  total_votes: number;
  my_vote: number | null;
  options: SectionPollOption[];
}

export interface SectionPost {
  id: number;
  kind: "lost_found" | "study_group";
  title: string;
  body: string;
  contact: string;
  status: "open" | "resolved";
  created_at: string | null;
  author_id: number;
  author_name: string;
  is_mine: boolean;
  can_edit: boolean;
}

export interface SectionDoubtAnswer {
  id: number;
  body: string;
  anonymous: boolean;
  author_name: string;
  verified: boolean;
  can_verify: boolean;
  can_delete: boolean;
  created_at: string | null;
}

