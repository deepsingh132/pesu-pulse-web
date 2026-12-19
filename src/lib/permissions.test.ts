import { describe, expect, it } from "vitest";

import { can, isStaff, primaryRoleLabel } from "./permissions";
import type { User } from "./types";

const student = {
  permissions: [],
  roles: [],
  role_labels: [],
  is_staff: false,
  is_admin: false,
} as unknown as User;

const moderator = {
  permissions: ["staff.access", "users.moderate"],
  roles: ["moderator"],
  role_labels: ["Moderator"],
  is_staff: true,
  is_admin: false,
} as unknown as User;

describe("permission helpers", () => {
  it("checks explicit permission grants instead of role names", () => {
    expect(can(student, "staff.access")).toBe(false);
    expect(can(student, "users.moderate")).toBe(false);
    expect(can(moderator, "users.moderate")).toBe(true);
    expect(can(moderator, "roles.manage")).toBe(false);
    expect(can(null, "admin.overview")).toBe(false);
    expect(can(undefined, "admin.overview")).toBe(false);
  });

  it("detects staff accounts and role labels", () => {
    expect(isStaff(student)).toBe(false);
    expect(isStaff(moderator)).toBe(true);
    expect(isStaff({ ...student, is_admin: true })).toBe(true);
    expect(primaryRoleLabel(student)).toBe("Student");
    expect(primaryRoleLabel(moderator)).toBe("Moderator");
    expect(primaryRoleLabel({ ...moderator, role_labels: ["Admin", "Moderator"] })).toBe("Admin + Moderator");
  });
});