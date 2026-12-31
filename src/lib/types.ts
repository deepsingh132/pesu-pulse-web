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
  is_admin: boolean;
  linked: boolean;
  srn: string | null;
  name: string | null;
  class_name: string | null;
  photo: string | null;
  section?: string | null;
  branch?: string | null;
  program?: string | null;
  needs_relogin: boolean;
  access_status: AccessStatus;
  status_reason: string | null;
  requested_at: string | null;
  approved_at: string | null;
  support_email: string | null;
  gamification_enabled: boolean;
  onboarding_completed: boolean;
  platform_features: Record<string, boolean>;
  profile_frame: string;
  theme_accent: string;
  jago_cosmetic: string;
  profile_title: string;
  is_owner: boolean;
  email_verified: boolean;
  mfa_enabled: boolean;
  mfa_required: boolean;
  mfa_recent: boolean;
  mfa_step_up_minutes: number;
  is_staff?: boolean;
  roles?: string[];
  role_labels?: string[];
  permissions?: string[];
  chat_muted_until?: string | null;
  chat_mute_reason?: string;
}

export interface AuthSession {
  id: string;
  current: boolean;
  created_at: string | null;
  last_seen_at: string | null;
  expires_at: string | null;
  absolute_expires_at: string | null;
  user_agent: string;
}

export interface AuthSessionsPayload {
  current_id: string | null;
  sessions: AuthSession[];
}

export interface PasskeyInfo {
  id: number;
  label: string;
  created_at: string | null;
  last_used_at: string | null;
  backup_eligible: boolean;
  backup_state: boolean;
  synced: boolean;
  transports: string[];
}

export interface PasskeysPayload {
  passkeys: PasskeyInfo[];
}

export interface AdminUser {
  id: number;
  email: string;
  display_name: string;
  access_status: AccessStatus;
  status_reason: string | null;
  is_admin: boolean;
  is_staff?: boolean;
  roles?: string[];
  role_labels?: string[];
  created_at: string | null;
  approved_at: string | null;
  last_sync_at?: string | null;
  srn: string | null;
  class_name?: string | null;
  has_pesu_link: boolean;
  is_self: boolean;
  email_verified: boolean;
  invited_by?: { id: number; name: string; email: string } | null;
  can_moderate?: boolean;
  can_change_roles?: boolean;
}

export interface StaffRoleDefinition {
  key: string;
  label: string;
  description: string;
  permissions: string[];
}

export interface StaffRolesPayload {
  roles: StaffRoleDefinition[];
  permissions: Record<string, string>;
}

export interface StaffNotice {
  id: number;
  section_key: string;
  section_label: string;
  body: string;
  created_at: string | null;
  is_official: boolean;
  pinned: boolean;
  author_id: number;
  author_name: string;
  author_email: string;
}

export interface StaffNoticesPayload {
  sections: { key: string; label: string }[];
  notices: StaffNotice[];
  can_manage_official: boolean;
}

export interface ChatReport {
  id: number;
  reason: string;
  status: string;
  created_at: string | null;
  reviewed_at: string | null;
  resolution_note: string;
  message: {
    id: number;
    body: string;
    kind: string;
    deleted: boolean;
    created_at: string | null;
  };
  thread: { id: number; kind: string };
  author: {
    id: number;
    email: string;
    display_name: string;
    srn: string | null;
    roles: string[];
    role_labels: string[];
    is_staff: boolean;
    chat_muted_until: string | null;
    chat_mute_reason: string;
    can_moderate: boolean;
  };
  reporter: { id: number; display_name: string; email: string };
}

export interface ChatReportsPayload {
  reports: ChatReport[];
  count: number;
}

export interface AdminClubRequest {
  id: number;
  name: string;
  topic: string;
  topic_label: string;
  description: string;
  status: "pending" | "active" | "rejected";
  status_reason: string;
  owner_id: number;
  thread_id: number | null;
  created_at: string | null;
  reviewed_at: string | null;
  owner: {
    id: number;
    name: string;
    email: string;
    srn: string;
  };
}

export interface AdminClubRequestsPayload {
  clubs: AdminClubRequest[];
  count: number;
}

export interface AdminAuditEntry {
  id: number;
  ts: string;
  actor_email: string | null;
  target_email: string | null;
  action: string;
  detail: Record<string, unknown>;
  hash: string;
}

export interface AdminAuditCheck {
  valid: boolean;
  entries: number;
  broken_at?: number;
  message: string;
}

export interface PaginationMeta {
  total: number;
  limit: number;
  offset: number;
  page: number;
  pages: number;
  has_more: boolean;
  has_previous: boolean;
  next_offset: number | null;
  previous_offset: number | null;
}

export interface AdminAuditPage extends PaginationMeta {
  entries: AdminAuditEntry[];
  check: AdminAuditCheck | null;
  own_only: boolean;
}

export interface AdminUsersPage extends PaginationMeta {
  users: AdminUser[];
}

export interface AdminFeatureFlag {
  key: string;
  phase: number | string;
  label: string;
  description: string;
  enabled: boolean;
  source: "database" | "environment";
  updated_at: string | null;
  updated_by: number | null;
}

export interface AdminFeaturesPayload {
  flags: AdminFeatureFlag[];
}

export interface AdminAnalyticsPoint {
  date: string;
  dau: number;
  reviews: number;
  goals_met: number;
}

export interface AdminAnalytics {
  generated_at: string;
  timezone: string;
  days: number;
  active_users: number;
  dau: number;
  dau_pct: number;
  mau: number;
  mau_pct: number;
  stickiness_pct: number;
  dau_avg_7: number;
  dau_avg_30: number;
  dau_series: AdminAnalyticsPoint[];
  streak_distribution: { label: string; count: number }[];
  goals: {
    daily: { active: number; met: number; pct: number };
    weekly: { active: number; met: number; pct: number; target_reviews: number };
  };
  challenges: {
    participants: number;
    completed: number;
    claimed: number;
    participation_pct: number;
  };
  leaderboards: {
    eligible: number;
    opted_in: number;
    pct: number;
    alias_count: number;
  };
  rewards: { chests_this_week: number; freeze_tokens_outstanding: number };
  duels: { matches_this_week: number };
  abuse: { open_flags: number };
  features: Record<string, boolean>;
  privacy: string;
}

export interface AdminCatalogBadge {
  key: string;
  title: string;
  description: string;
  tier: "common" | "uncommon" | "rare" | "epic";
  xp: number;
  metric: string;
  target: number;
  title_reward: string | null;
  active: boolean;
  is_default: boolean;
}

export interface AdminCatalogChallenge {
  key: string;
  title: string;
  description: string;
  period: "daily" | "weekly" | "one_off";
  metric: string;
  target: number;
  xp: number;
  active: boolean;
  is_default: boolean;
}

export interface AdminCatalogPayload {
  badges: AdminCatalogBadge[];
  challenges: AdminCatalogChallenge[];
  metrics: {
    badges: string[];
    challenges: string[];
    tiers: string[];
    periods: string[];
  };
}

export interface AdminAbuseFlag {
  id: number;
  user_id: number;
  user_email: string | null;
  user_name: string | null;
  kind: string;
  severity: "high" | "medium" | "low";
  detail: Record<string, unknown>;
  status: string;
  created_at: string;
}

export interface AdminAbusePayload {
  flags: AdminAbuseFlag[];
  count: number;
}

export interface AdminRecalculate {
  ok: boolean;
  dry_run: boolean;
  user: { id: number; email: string };
  streaks: {
    before: Record<string, number | string | null>;
    after: Record<string, number | string | null>;
  } | null;
  points: {
    activity_rows: number;
    awards: number;
    old_points: number;
    new_points: number;
    total_before: number;
    total_after: number;
  } | null;
}

export interface AdminOverview {
  me: number;
  stats: {
    total: number;
    active: number;
    pending: number;
    suspended: number;
    rejected: number;
    admins: number;
    staff?: number;
  };
  pending_ids: number[];
  users: AdminUser[];
  audit: AdminAuditEntry[];
  audit_check: {
    valid: boolean;
    entries: number;
    broken_at?: number;
    message: string;
  } | null;
  mail_configured: boolean;
  mail_provider: string;
  support_email: string | null;
  me_roles?: string[];
  me_permissions?: string[];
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

export interface ExamPeriod {
  assessment: string;
  start_date: string;
  end_date: string;
}

export interface Today {
  date: string;
  day: number;
  is_holiday: boolean;
  holiday: { name: string; type: string } | null;
  exam_day: boolean;
  exam_period: ExamPeriod | null;
  exams_today: Exam[];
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
  exam_day: boolean;
  exam_period: ExamPeriod | null;
  exams_today: Exam[];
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
  study_streak: boolean;
  study_goal: boolean;
  study_hard_cards: boolean;
  study_timetable_gaps: boolean;
  study_exam: boolean;
  study_social: boolean;
  weekly_recap: boolean;
  card_preview: boolean;
  notices: boolean;
  chat: boolean;
  duels: boolean;
  stories: boolean;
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
  duel_reaction_names: boolean;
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
  email_provider?: "resend" | "sendgrid";
  last_email_date?: string | null;
  last_absence_email_date?: string | null;
  last_email_kind?: string;
  semesters: Semester[];
  last_sync_at: string | null;
  last_sync_ok: boolean | null;
  last_sync_error: string | null;
}

export interface HomeDiscoverySuggestion {
  feature_key: string;
  reason_code: "never_used" | "stale";
  days_since_used: number | null;
}

export interface HomeDiscoveryPayload {
  card: HomeDiscoverySuggestion | null;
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
    needs_relogin: boolean;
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
    graph_available?: boolean;
  }[];
}

export interface IsaGraphBucket {
  label: string;
  count: number;
}

export interface IsaGraphPayload {
  available: boolean;
  reason?: string;
  subject_code?: string;
  subject_name?: string;
  assessment?: string;
  max_marks?: number | null;
  your_score?: number | null;
  class_size?: number;
  average?: number;
  median?: number;
  highest?: number;
  difference?: number | null;
  percentile?: number;
  rank?: number | null;
  same_score?: number;
  buckets?: IsaGraphBucket[];
  your_bucket?: number | null;
  stale?: boolean;
  fetched_at?: string | null;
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
  kind: "admin" | "personal";
  created_by?: number | null;
  created_at: string | null;
  expires_at: string | null;
  max_uses: number;
  used_count: number;
  last_used_at: string | null;
  revoked_at: string | null;
  status: InviteStatus;
}

export interface InvitesPayload extends PaginationMeta {
  codes: InviteCode[];
  /** The shared code from INVITE_CODE in .env, if configured. */
  legacy_code: string | null;
  registration_open: boolean;
}

export interface PersonalInvitePayload {
  invite: InviteCode;
  share_url: string;
  approval_required: boolean;
}

export interface SectionPreview {
  names: string[];
  total: number;
  section_label: string | null;
}

export interface SectionMember {
  id: number;
  name: string;
  display_name: string;
  srn: string | null;
  photo: string | null;
  is_admin: boolean;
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

export interface SectionDoubt {
  id: number;
  body: string;
  anonymous: boolean;
  author_name: string;
  is_mine: boolean;
  can_delete: boolean;
  created_at: string | null;
  upvotes: number;
  upvoted: boolean;
  answers: SectionDoubtAnswer[];
}

export interface SharedDeck {
  id: number;
  title: string;
  subject_code: string;
  subject_title: string;
  card_count: number;
  author_name: string;
  is_mine: boolean;
  share_scope?: "section" | "course" | "link";
  shared_at: string | null;
}

export interface SectionPulse {
  week_start: string | null;
  counts: {
    notices: number;
    polls: number;
    lost_found: number;
    study_groups: number;
    doubts: number;
    shared_decks: number;
  };
  deadlines: {
    title: string;
    subject: string;
    due: string;
    count: number;
  }[];
  leaders: SectionLeaderEntry[];
  active_discussions: number;
  shared_decks: number;
}

export interface SectionPayload {
  section: {
    branch: string | null;
    program: string | null;
    section: string | null;
    class_name: string | null;
    label: string;
  } | null;
  members: SectionMember[];
  leaderboard: SectionLeaderboard;
  total?: number;
  reason: string | null;
}

export interface ChatThread {
  id: number;
  kind: "dm" | "section" | "club";
  title: string;
  subtitle: string;
  photo: string | null;
  unread: number;
  last_message: string;
  last_message_at: string | null;
  last_id: number;
  online: boolean | null;
  last_seen_at: string | null;
  peer_id: number | null;
  club_id: number | null;
  request_status: "active" | "pending" | "declined";
  requested_by_me: boolean;
  can_accept: boolean;
  can_send: boolean;
  blocked_by_me: boolean;
  blocked: boolean;
}

export interface BlockedUser {
  id: number;
  name: string;
  srn: string;
  photo: string | null;
  blocked_at: string | null;
}

export interface ClubTopic {
  key: string;
  label: string;
}

export interface Club {
  id: number;
  name: string;
  topic: string;
  topic_label: string;
  description: string;
  icon: string;
  owner_id: number;
  thread_id: number | null;
  status: "pending" | "active" | "rejected";
  status_reason: string;
  is_feedback: boolean;
  muted: boolean;
  member_count: number;
  joined: boolean;
  unread: number;
  created_at: string | null;
  last_activity_at: string | null;
}

export interface ClubMember {
  id: number;
  name: string;
  srn: string;
  photo: string | null;
  role: "owner" | "member";
  online: boolean;
  last_seen_at: string | null;
}

export interface ClubDetail {
  club: Club;
  members: ClubMember[];
  members_visible: boolean;
  joined: boolean;
  can_manage: boolean;
  can_edit: boolean;
}

export interface ClubListPayload {
  clubs: Club[];
  topics: ClubTopic[];
  joined_count: number;
}

export type ChatReceiptState = "sending" | "sent" | "delivered" | "read";

export interface ChatReceipt {
  message_id: number;
  state: Exclude<ChatReceiptState, "sending">;
  read_count: number;
  delivered_count: number;
}

export interface ChatWallpaper {
  style: "theme" | "solid" | "gradient";
  color: string;
  color2: string;
  doodle: "class" | "jago" | "study" | "none";
  doodle_color: string;
}

export interface ChatReplyPreview {
  id: number;
  body: string;
  kind: "text" | "gif";
  deleted: boolean;
  author_id: number;
  author_name: string;
  is_mine: boolean;
}

export interface ChatMessage {
  id: number;
  body: string;
  kind: "text" | "gif";
  deleted: boolean;
  author_id: number;
  author_name: string;
  author_photo?: string | null;
  created_at: string | null;
  is_mine: boolean;
  reply_to?: ChatReplyPreview | null;
  receipt?: ChatReceiptState | null;
  read_count?: number;
  delivered_count?: number;
  pinned?: boolean;
  pinned_at?: string | null;
}

export interface SearchItem {
  title: string;
  subtitle: string;
  href: string;
  kind: string;
  external?: boolean;
}

export interface SearchGroup {
  key: string;
  label: string;
  items: SearchItem[];
}

export interface SearchPayload {
  query: string;
  groups: SearchGroup[];
}

export interface AssignmentFile {
  name: string;
  file_id: string;
  url: string;
}

export interface AssignmentSubmission {
  assignment_id: number;
  status: "submitted" | "not_submitted" | "resubmission" | "unknown";
  raw_status: string;
  status_value?: number | null;
  files: AssignmentFile[];
  fetched_at: string | null;
  cached: boolean;
  stale: boolean;
  throttled?: boolean;
  error?: string | null;
}

export interface AssignmentItem {
  id: number;
  title: string;
  type: string;
  subject: string;
  start: string | null;
  due: string | null;
  status: string;
  evaluation_status: string;
  marks: string | null;
  max_marks: string | null;
  first_seen_at: string | null;
  submission: AssignmentSubmission | null;
}

export interface MaterialSubject {
  subject_id: number;
  code: string;
  title: string;
  type: string;
  status: string;
}

export interface MaterialBookmark {
  id: number;
  label: string;
  href: string;
  kind: string;
  subject_id: number;
  coursecontent_id: number;
  class_no: string;
  doc_id: string;
  source: string;
  page: number;
  pages: number;
  annotation_count: number;
  updated_at: string | null;
}

export interface MaterialDocumentContext {
  doc_id: string;
  source: string;
  title: string;
  subject_id: number;
  subject_code: string;
  subject_title: string;
  annotation_count: number;
}

export interface PdfAnnotation {
  id: number;
  doc_id: string;
  source: string;
  title: string;
  page: number;
  kind: "highlight" | "note" | "draw";
  color: string;
  rects: number[][];
  points: number[][];
  body: string;
  created_at: string | null;
  updated_at: string | null;
}

export interface PdfAnnotationsPayload {
  annotations: PdfAnnotation[];
  total: number;
}

export interface MaterialSearchHit {
  id: number;
  doc_id: string;
  source: string;
  title: string;
  subject_code: string;
  subject_title: string;
  class_no: string;
  kind: string;
  page: number;
  page_count: number;
  snippet: string;
  href: string;
}

export interface MaterialUnit {
  coursecontent_id: number;
  title: string;
}

export interface MaterialSyllabusSection {
  title: string;
  body: string;
}

export interface MaterialClass {
  unit_id: string;
  subject_id: number;
  coursecontent_id: number;
  class_no: string;
  type: number;
  title: string;
  meta: string[];
}

export type MaterialKind = "slides" | "notes" | "qb" | "qa" | "mcqs";

export interface MaterialFile {
  doc_id: string;
  title: string;
  source: "slide" | "course";
}

export interface MaterialQuestion {
  question: string;
  options: { text: string; correct: boolean }[];
}

export type FlashcardKind =
  | "slides"
  | "notes"
  | "qa"
  | "qb"
  | "mcqs"
  | "manual"
  | "anki"
  | "imported";
export type FlashcardStatus = "draft" | "active" | "suspended";
export type FlashcardRating = "again" | "hard" | "good" | "easy";

export interface FlashcardDeck {
  id: number;
  title: string;
  subject_id: number;
  subject_code: string;
  subject_title: string;
  coursecontent_id: number;
  class_no: string;
  class_title: string;
  kind: FlashcardKind;
  source_doc_id: string;
  source: "slide" | "course" | "manual" | "anki" | "csv" | "shared";
  description: string;
  anki_deck_id: string;
  source_filename: string;
  imported_at: string | null;
  card_count: number;
  draft_count: number;
  due_count: number;
  created_at: string | null;
  updated_at: string | null;
  is_shared?: boolean;
  share_scope?: "private" | "section" | "course" | "link";
  shared_course_key?: string;
  share_token?: string;
  share_url?: string;
  shared_at?: string | null;
  can_share?: boolean;
}

export interface FlashcardSourceMaterial {
  doc_id: string;
  source: "slide" | "course";
  page: number;
  subject_id: number;
  subject_code: string;
  subject_title: string;
  coursecontent_id: number;
  class_no: string;
  kind: string;
  title: string;
}

export interface Flashcard {
  id: number;
  deck_id: number;
  front: string;
  back: string;
  front_html?: string;
  back_html?: string;
  card_type: string;
  source_ref: string;
  guid: string;
  anki_ord: number;
  note_type: string;
  tags: string;
  status: FlashcardStatus;
  due_at: string | null;
  interval_days: number;
  ease_factor: number;
  repetitions: number;
  lapses: number;
  last_reviewed_at: string | null;
  last_rating: FlashcardRating | null;
  fsrs_state?: number | null;
  fsrs_step?: number | null;
  ai_flag: boolean;
  ai_note: string;
  ai_checked_at: string | null;
  deck_title?: string;
  source_material?: FlashcardSourceMaterial | null;
}

export interface StreakDay {
  date: string;
  reviews: number;
  goal_met: boolean;
  logged_in: boolean;
  repaired: boolean;
  frozen: boolean;
  has_activity: boolean;
}

export interface StreakPayload {
  enabled: boolean;
  timezone: string;
  joined: string;
  today: string;
  next_rollover: string;
  study: {
    current: number;
    best: number;
    last_date: string | null;
    today_secured: boolean;
  };
  login: {
    current: number;
    best: number;
    last_date: string | null;
    today_secured: boolean;
  };
  goal: {
    cards: number;
    reviewed_today: number;
    met: boolean;
  };
  repairs: {
    available: number;
    max: number;
    progress: number;
    per_streak: number;
    repaired_dates: string[];
  };
  freezes: {
    available: number;
    max: number;
    used: number;
    frozen_dates: string[];
  };
  days: StreakDay[];
}

export interface GamificationProgress {
  enabled: boolean;
  timezone: string;
  today: string;
  xp: {
    total: number;
    level: number;
    level_start: number;
    next_level: number;
    next_level_xp: number;
    into_level: number;
    level_span: number;
    remaining: number;
    progress: number;
    today: number;
    week: number;
    rules: {
      daily_login: number;
      first_review: number;
      card_review: number;
      card_review_daily_cap: number;
      daily_goal: number;
    };
    milestones: {
      days: number;
      xp: number;
      awarded: boolean;
    }[];
    curve: {
      level: number;
      xp: number;
    }[];
  };
  goals: {
    daily: {
      cards: number;
      reviewed: number;
      met: boolean;
      xp: number;
    };
    weekly: {
      cards: number;
      reviewed: number;
      met: boolean;
      week_start: string;
      week_end: string;
      days_active: number;
      days_goal_met: number;
    };
  };
  streak: {
    current: number;
    best: number;
  };
}

export interface FlashcardWeakDeck {
  id: number;
  title: string;
  subject_code: string;
  subject_title: string;
  due: number;
  cards: number;
  lapses: number;
  ease: number;
}

export interface FlashcardAnalytics {
  totals: {
    cards: number;
    active: number;
    due: number;
    new: number;
    learning: number;
    review: number;
    suspended: number;
  };
  forecast: { date: string; due: number }[];
  reviews_14d: { date: string; count: number }[];
  retention_30d: {
    reviews: number;
    again: number;
    rate: number | null;
  };
  leeches: {
    id: number;
    deck_id: number;
    deck_title: string;
    front: string;
    lapses: number;
    ease: number;
  }[];
}

export interface FlashcardSummary {
  decks: number;
  due: number;
  drafts: number;
  reviewed_today: number;
  reviewed_week: number;
  active_days: number;
  weak_decks: FlashcardWeakDeck[];
}

export interface ISAMockPaperSummary {
  id?: number;
  title: string;
  set: string;
  isa: number;
  subject_code?: string;
  subject_title?: string;
  question_count: number;
  total_marks: number;
  duration_minutes: number;
  unit_titles?: string[];
  created_at?: string | null;
  updated_at?: string | null;
}

export interface DeckInspection {
  format: "anki" | "zip" | "csv" | "isa";
  filename: string;
  card_count: number;
  media_count: number;
  media_cards: number;
  paper_count: number;
  papers: ISAMockPaperSummary[];
  suggested_title: string;
  subject_code: string;
  subject_title: string;
  isa: number | null;
  decks: { title: string; cards: number }[];
  warnings: string[];
}

export interface FlashcardImportResult {
  decks: { id: number; title: string; cards: number }[];
  created: number;
  updated: number;
  media_cards: number;
  media_saved: number;
  media_skipped: number;
  format: "anki" | "zip" | "csv" | "isa";
  paper_count?: number;
  papers_imported?: number;
  papers_updated?: number;
  papers?: ISAMockPaperSummary[];
  warnings?: string[];
}

export interface StudyBuddyPattern {
  total_marks: number;
  duration_minutes: number;
  mcq: {
    count: number;
    total: number;
    one_mark: { count: number; marks: number; total: number };
    two_mark: { count: number; marks: number; total: number };
  };
  theory: { count: number; marks: number; total: number };
}

export interface StudyBuddyPaperSummary extends ISAMockPaperSummary {
  id: number;
  subject_id: number;
  subject_code: string;
  subject_title: string;
  unit_titles: string[];
  created_at: string | null;
  updated_at: string | null;
}

export interface StudyBuddySubject {
  subject_id: number;
  subject_code: string;
  subject_title: string;
  decks: number;
  cards: number;
  mcq_cards: number;
  theory_cards: number;
  ready: boolean;
  papers?: StudyBuddyPaperSummary[];
  paper_count?: number;
}

export interface StudyBuddyOverview {
  pattern: StudyBuddyPattern;
  subjects: StudyBuddySubject[];
}

export interface StudyBuddySource {
  deck_id: number;
  deck_title: string;
  kind: string;
  source_ref: string;
  origin?: string;
  portal?: boolean;
}

export interface StudyBuddyMcq {
  id: string;
  card_id: number;
  question: string;
  answer: string;
  marks: number;
  options: string[];
  correct_index: number;
  explanation?: string;
  source: StudyBuddySource;
}

export interface StudyBuddyTheory {
  id: string;
  card_id: number;
  question: string;
  answer: string;
  marks: number;
  keywords: string[];
  source: StudyBuddySource;
}

export interface StudyBuddyPaper {
  ready: boolean;
  subject: {
    subject_id: number;
    subject_code: string;
    subject_title: string;
  };
  isa: number;
  unit_titles: string[];
  warning?: string | null;
  pattern: StudyBuddyPattern;
  mcq: StudyBuddyMcq[];
  theory: StudyBuddyTheory[];
  source_counts: {
    decks: number;
    mcq_cards: number;
    theory_cards: number;
    portal_mcqs?: number;
    portal_mcqs_available?: number;
    free_mcq_marks?: number;
    ai_paper?: number;
  };
  paper_id?: number;
  paper_title?: string;
  paper_set?: string;
  shortage?: {
    mcq?: number;
    theory?: number;
    available_mcq?: number;
    available_theory?: number;
    reason: string;
  };
}


export interface StudyBuddyGradingStatus {
  configured: boolean;
  server_configured: boolean;
  byok: boolean;
  daily_limit: number;
  used_today: number;
  remaining: number | null;
  unlimited: boolean;
  cache_days: number;
}

export interface StudyBuddyGradeRequest {
  paper_id?: number;
  card_ids?: number[];
  answers: Array<{ question_id: string; answer: string }>;
}

export interface StudyBuddyTheoryAiResult {
  id: string;
  score: number;
  max_marks: number;
  feedback: string;
  graded: boolean;
  skipped: boolean;
}

export interface StudyBuddyGradeResponse {
  results: StudyBuddyTheoryAiResult[];
  total_score: number;
  max_marks: number;
  graded_count: number;
  skipped_empty: number;
  cached: boolean;
  byok: boolean;
  unlimited: boolean;
  provider: string;
  model: string;
  remaining: number | null;
  daily_limit: number;
  message: string;
}

export interface AiByokKey {
  provider: "gemini" | "groq" | "openrouter";
  hint: string;
  model: string;
}

export interface AiTutorStatus {
  configured: boolean;
  server_configured: boolean;
  providers: string[];
  byok: boolean;
  byok_keys: AiByokKey[];
  unlimited: boolean;
  opted_in: boolean;
  daily_limit: number;
  used_today: number;
  remaining: number;
  cache_days: number;
}

export interface AiTutorCitation {
  title: string;
  page: number;
  doc_id: string;
  source: string;
  subject_code: string;
  subject_title: string;
  kind?: "material" | "deck";
  deck_id?: number;
  card_id?: number;
}

export interface AiChatThread {
  id: number;
  title: string;
  message_count: number;
  created_at: string | null;
  updated_at: string | null;
}

export interface AiChatMessage {
  id: number;
  thread_id: number;
  role: "user" | "assistant";
  content: string;
  citations: AiTutorCitation[];
  provider: string;
  model: string;
  cached: boolean;
  created_at: string | null;
}

export interface AiTutorAnswer {
  thread_id?: number;
  user_message_id?: number;
  assistant_message_id?: number;
  answer: string;
  citations: AiTutorCitation[];
  provider: string;
  model: string;
  cached: boolean;
  byok?: boolean;
  unlimited?: boolean;
  remaining: number | null;
}


export interface MaterialRunStatus {
  id?: number;
  scope?: string;
  subject_id?: number;
  coursecontent_id?: number;
  subject_code?: string;
  isa?: number;
  indexed_total?: number;
  state: "idle" | "queued" | "running" | "done" | "partial" | "failed";
  total: number;
  done: number;
  indexed: number;
  skipped: number;
  current: string;
  error: string;
  started_at?: string | null;
  finished_at?: string | null;
}

export interface SharedItem {
  id: number;
  kind: "link" | "file";
  title: string;
  url: string;
  text: string;
  filename: string;
  mime: string;
  size: number;
  created_at: string | null;
}

export interface AchievementBadge {
  key: string;
  title: string;
  description: string;
  tier: "common" | "uncommon" | "rare" | "epic";
  xp: number;
  metric: string;
  target: number;
  title_reward: string | null;
  earned: boolean;
  awarded_at: string | null;
  progress: {
    current: number;
    target: number;
    raw: number;
  };
}

export interface AchievementChallenge {
  id: number;
  key: string;
  title: string;
  description: string;
  period: "daily" | "weekly" | "one_off";
  progress: number;
  target: number;
  xp: number;
  completed: boolean;
  claimed: boolean;
  claimable: boolean;
  expired: boolean;
  period_start: string;
  period_end: string;
  expires_at: string;
  claim_by: string;
  completed_at: string | null;
  claimed_at: string | null;
}

export interface AchievementsPayload {
  enabled: boolean;
  timezone: string;
  profile_frame: string;
  active_title: string | null;
  privileged: boolean;
  is_owner: boolean;
  summary: {
    level: number;
    total_xp: number;
    badges_earned: number;
    badges_total: number;
    current_streak: number;
    best_streak: number;
    claimable_challenges: number;
    total_reviews: number;
    imported_decks: number;
    media_decks: number;
    mock_attempts: number;
    finished_decks: number;
    tagged_decks: number;
  };
  badges: AchievementBadge[];
  challenges: AchievementChallenge[];
  titles: string[];
  exclusive_titles: string[];
}


export interface PulseProfileBadge {
  key: string;
  title: string;
  description: string;
  tier: "common" | "uncommon" | "rare" | "epic";
  xp: number;
  title_reward: string | null;
  awarded_at: string | null;
}

export interface PulseProfile {
  id: number;
  name: string;
  display_name: string;
  photo: string | null;
  frame: string;
  bio: string;
  class_name: string | null;
  branch: string | null;
  program: string | null;
  section: string | null;
  joined_at: string | null;
  is_self: boolean;
  is_owner: boolean;
  frame_glow: boolean;
  visibility: "everyone" | "course" | "section" | "nobody";
  stats: {
    level: number;
    total_xp: number;
    badges_earned: number;
    current_streak: number;
    best_streak: number;
    total_reviews: number;
    imported_decks: number;
    media_decks: number;
    mock_attempts: number;
  } | null;
  badges: PulseProfileBadge[] | null;
  titles: string[] | null;
  active_title: string | null;
  exclusive_titles: string[];
}

export type DuelStatus =
  | "pending"
  | "active"
  | "finished"
  | "declined"
  | "cancelled"
  | "expired";

export type DuelResult = "win" | "loss" | "draw" | null;
export type DuelMode = "duel" | "multi" | "solo";
export type DuelParticipantStatus =
  | "invited"
  | "joined"
  | "declined"
  | "forfeited";

export interface DuelPlayer {
  id: number;
  name: string;
  photo: string | null;
  score: number;
  connected?: boolean;
  ready?: boolean;
  status?: DuelParticipantStatus;
  role?: "host" | "player";
  is_host?: boolean;
  is_me?: boolean;
}

export interface DuelQuestionState {
  index: number;
  prompt: string;
  options: string[];
  deadline_at: string;
  next_at: string;
  seconds_left: number;
  my_answer: number | null;
  opponent_answered: boolean;
  both_answered: boolean;
  all_answered?: boolean;
  answered_count?: number;
  player_count?: number;
  correct_index: number | null;
}

export interface DuelLastAnswer {
  user_id: number;
  choice: number;
  is_correct: boolean;
  is_me: boolean;
}

export interface DuelLastQuestion {
  index: number;
  prompt: string;
  options: string[];
  correct_index: number;
  my_answer: number | null;
  opponent_answer: number | null;
  my_correct: boolean;
  opponent_correct: boolean;
  answers?: DuelLastAnswer[];
}

export interface DuelRules {
  question_count: number;
  seconds_per_question: number;
  question_count_options: number[];
  seconds_per_question_options: number[];
  min_question_count: number;
  min_players: number;
  max_players: number;
  complete_xp: number;
  win_xp: number;
  daily_xp_cap: number;
}

export interface DuelLobbyState {
  joined_count: number;
  invited_count: number;
  ready_count: number;
  min_players: number;
  max_players: number;
  is_ready: boolean;
  can_ready: boolean;
  can_start?: boolean;
  all_ready: boolean;
  waiting_for: string[];
}

export interface DuelPauseState {
  state: "none" | "requested" | "paused";
  requested_by: number | null;
  requested_by_me: boolean;
  seconds: number;
  requested_at: string | null;
  request_expires_at: string | null;
  paused_at: string | null;
  paused_until: string | null;
  remaining_seconds: number;
  total_paused_seconds: number;
  pauses_left: number;
  can_request: boolean;
  can_respond: boolean;
  options: number[];
  max_total_seconds: number;
}

export interface DuelChatState {
  enabled: boolean;
  blocked_until: string | null;
  strikes: number;
}

export interface DuelChatMessage {
  id: string;
  match_id: number;
  user_id: number;
  name: string;
  text: string;
  created_at: string;
}

export interface DuelContextLine {
  id: string;
  category: "win" | "lose" | "draw" | "any";
  text: string;
}

export interface DuelReactionsState {
  context: DuelContextLine[];
}

export interface DuelReactionEvent {
  event_id: string;
  match_id: number;
  reaction_id: string;
  kind: "quick" | "emote" | "context";
  category: "win" | "lose" | "draw" | "any" | "";
  text: string;
  emoji: string;
  animated: boolean;
  sender_id: number;
  sender_name: string;
  created_at: string;
}

export interface DuelSoloState {
  elapsed_ms: number;
  previous_best_score: number | null;
  previous_best_elapsed_ms: number | null;
  best_score: number | null;
  best_elapsed_ms: number | null;
  is_personal_best: boolean;
  completed: boolean;
}

export interface DuelState {
  enabled: boolean;
  id: number;
  code: string;
  join_url: string;
  status: DuelStatus;
  mode: DuelMode;
  max_players: number;
  deck_title: string;
  unit?: number | null;
  total_questions: number;
  seconds_per_question: number;
  current_index: number;
  score: { mine: number; opponent: number };
  me: DuelPlayer;
  opponent: DuelPlayer | null;
  players: DuelPlayer[];
  lobby: DuelLobbyState;
  is_host: boolean;
  is_guest: boolean;
  winner_id: number | null;
  result: DuelResult;
  end_reason: string;
  question: DuelQuestionState | null;
  pause: DuelPauseState;
  last: DuelLastQuestion | null;
  answered_count: number;
  xp_earned: number;
  rematch_of_id: number | null;
  can_rematch: boolean;
  solo?: DuelSoloState | null;
  created_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  expires_at: string | null;
  chat?: DuelChatState;
  reactions?: DuelReactionsState | null;
  server_now?: string | null;
  rules: DuelRules;
}

export interface DuelSummary {
  id: number;
  status: DuelStatus;
  mode: DuelMode;
  max_players: number;
  total_questions: number;
  seconds_per_question: number;
  deck_title: string;
  unit?: number | null;
  opponent: DuelPlayer | null;
  players: DuelPlayer[];
  my_score: number;
  opponent_score: number;
  joined_count: number;
  invited_count: number;
  ready_count: number;
  player_count: number;
  result: DuelResult;
  winner_id: number | null;
  end_reason: string;
  rematch_of_id: number | null;
  can_rematch: boolean;
  solo_elapsed_ms?: number | null;
  created_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  expires_at: string | null;
  join_url: string;
  code: string;
}

export interface DuelListPayload {
  enabled: boolean;
  record: {
    played: number;
    wins: number;
    losses: number;
    draws: number;
    solo_runs?: number;
  };
  xp_today: number;
  invites: DuelSummary[];
  outgoing: DuelSummary[];
  lobbies: DuelSummary[];
  active: DuelSummary[];
  history: DuelSummary[];
  rules: DuelRules;
}

export interface DuelUnitOption {
  unit: number;
  label: string;
  isa: number;
  active_count: number;
  playable: boolean;
}

export interface DuelDeck {
  id: number;
  title: string;
  subject_id?: number;
  subject_code: string;
  subject_title: string;
  source?: string;
  is_portal?: boolean;
  active_count: number;
  unit_options?: DuelUnitOption[];
  is_mine: boolean;
  author_name: string;
  share_scope: string;
  playable: boolean;
  reason: string;
}

export interface PortalMcqDeckResult {
  deck: {
    id: number;
    title: string;
    subject_id: number;
    subject_code: string;
    subject_title: string;
    active_count: number;
    source: string;
    is_portal: boolean;
  } | null;
  questions: number;
  created: number;
  updated: number;
  removed: number;
  warning: string;
}

export interface DuelDecksPayload {
  enabled: boolean;
  decks: DuelDeck[];
  rules: DuelRules;
}

export interface DuelPreview {
  code: string;
  host: {
    id: number;
    name: string;
    photo: string | null;
  };
  deck_title: string;
  unit?: number | null;
  mode: DuelMode;
  max_players: number;
  player_count: number;
  total_questions: number;
  seconds_per_question: number;
  is_host: boolean;
  is_guest: boolean;
  expires_at: string | null;
  rules: DuelRules;
}

export type LeaderboardScope = "section" | "course" | "global";
export type LeaderboardWindow = "weekly" | "all_time";

export interface LeaderboardScopeOption {
  key: LeaderboardScope;
  label: string;
  detail: string;
}

export interface LeaderboardEntry {
  rank: number;
  display: string;
  anonymous: boolean;
  points: number;
  active_days: number;
  reviews: number;
  earliest_achievement: string | null;
  is_me: boolean;
  in_top?: boolean;
}

export interface LeaderboardPayload {
  enabled: boolean;
  scope: LeaderboardScope;
  scope_label: string;
  available_scopes: LeaderboardScopeOption[];
  window: LeaderboardWindow;
  period: { start: string; end: string; label: string };
  entries: LeaderboardEntry[];
  me: LeaderboardEntry | null;
  total: number;
  updated_at: string | null;
  next_refresh_at: string | null;
  cached: boolean;
  opted_in: boolean;
  display_mode: "name" | "alias";
  alias: string;
  is_staff: boolean;
  rules: {
    public_limit: number;
    snapshot_ttl_seconds: number;
    tie_breakers: string[];
  };
}

export type RewardKind = "frame" | "theme" | "jago" | "title";

export interface RewardCosmetic {
  kind: RewardKind;
  key: string;
  label: string;
  description: string;
  source: string;
}

export interface RewardFrame {
  key: string;
  label: string;
  description: string;
  source: string;
  owned: boolean;
}

export interface RewardTheme {
  key: string;
  label: string;
  description: string;
  source: string;
  owned: boolean;
}

export interface RewardJago {
  key: string;
  label: string;
  description: string;
  source: string;
  owned: boolean;
}

export interface RewardTitle {
  key: string;
  label: string;
  description: string;
  source: string;
  badge_key?: string;
  exclusive?: boolean;
  owned: boolean;
}

export interface RewardChestReward {
  chest_number: number;
  week_start?: string;
  week_end?: string;
  xp: number;
  goal_bonus_xp?: number;
  freeze_tokens: number;
  token_overflow_xp?: number;
  cosmetics: RewardCosmetic[];
}

export interface RewardUpcoming {
  chest_number: number;
  cosmetics: RewardCosmetic[];
}

export interface RewardsPayload {
  enabled: boolean;
  timezone: string;
  wallet: {
    streak_freezes: number;
    max_streak_freezes: number;
    freezes_used: number;
    chests_claimed: number;
  };
  weekly: {
    week_start: string;
    week_end: string;
    reviews: number;
    active_days: number;
    reviews_target: number;
    active_days_target: number;
    goal_met: boolean;
    goal_bonus_xp: number;
    eligible: boolean;
    claimed: boolean;
    claimed_at: string | null;
    chest_number: number;
    reward: RewardChestReward;
    next_reward: RewardChestReward;
  };
  next_chest_number: number;
  upcoming: RewardUpcoming[];
  frames: RewardFrame[];
  themes: RewardTheme[];
  jago: RewardJago[];
  titles: RewardTitle[];
  equipped: {
    frame: string;
    theme: string;
    jago: string;
    title: string;
  };
  active_title: string | null;
  disclosure: string;
}

export interface RewardsClaimPayload extends RewardsPayload {
  already_claimed: boolean;
  chest_number: number;
  reward: RewardChestReward;
}

export type StoryReactionKey =
  | "heart"
  | "laugh"
  | "fire"
  | "clap"
  | "wow"
  | "party";

export interface StoryMediaItem {
  id: number;
  position: number;
  width: number;
  height: number;
  thumb_url: string;
  display_url: string;
}

export interface StoryAuthor {
  id: number;
  name: string;
  class_label: string;
  /** Viewer-scoped photo URL; empty when the author's photo privacy hides it. */
  photo_url?: string;
  email?: string;
  srn?: string;
}

export interface StoryReportItem {
  id: number;
  reason: string;
  note: string;
  status: string;
  created_at: string | null;
  reporter: { id: number; name: string };
}

export interface StoryItem {
  /** Unguessable random URL token exposed to students. */
  public_id: string;
  /** Internal numeric id; only present in staff moderation payloads. */
  id?: number;
  caption: string;
  author: StoryAuthor;
  created_at: string | null;
  published_at: string | null;
  expires_at: string | null;
  reaction_counts: Record<string, number>;
  my_reaction: StoryReactionKey | string | null;
  media: StoryMediaItem[];
  status: string;
  review_reason?: string;
  reviewed_at?: string | null;
  reviewed_by?: number | null;
  deleted_at?: string | null;
  reports?: StoryReportItem[];
}

export interface StoriesFeed {
  enabled: boolean;
  stories: StoryItem[];
  mine: StoryItem[];
  can_post: boolean;
  has_linked_pesu: boolean;
  limits: {
    daily_submissions: number;
    ttl_hours: number;
    max_upload_bytes: number;
  };
  reaction_keys: string[];
  report_reasons: string[];
  server_time?: string;
}

export interface AdminStoryItem extends StoryItem {
  id: number;
}

export interface AdminStoriesPayload {
  stories: AdminStoryItem[];
  counts: { pending: number; reported: number; live: number };
  filter: string;
  server_time?: string;
}
