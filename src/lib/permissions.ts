import type { User } from "./types";

export function can(
  user: User | null | undefined,
  permission: string,
): boolean {
  return Boolean(user?.permissions?.includes(permission));
}

export function isStaff(user: User | null | undefined): boolean {
  return Boolean(user?.roles?.length || user?.is_staff || user?.is_admin);
}

export function primaryRoleLabel(user: User | null | undefined): string {
  const labels = user?.role_labels ?? [];
  if (labels.length) return labels.join(" + ");
  return "Student";
}
