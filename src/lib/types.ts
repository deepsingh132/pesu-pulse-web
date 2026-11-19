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

