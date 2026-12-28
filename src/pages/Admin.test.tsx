import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AdminPage } from "./Admin";
import type {
  AdminOverview,
  AdminUser,
  AdminUsersPage,
} from "../lib/types";

const mock = vi.hoisted(() => ({
  paths: [] as Array<string | null>,
  refetch: vi.fn(),
  setData: vi.fn(),
}));

vi.mock("../context/Auth", () => ({
  useAuth: () => ({
    user: {
      id: 1,
      email: "admin@example.com",
      display_name: "Admin",
      mfa_enabled: true,
      mfa_recent: true,
      roles: ["super_admin"],
      role_labels: ["Super Admin"],
      permissions: ["staff.access", "users.read", "users.moderate"],
    },
    refresh: vi.fn(),
  }),
}));

vi.mock("../context/Toast", () => ({
  useToast: () => ({ push: vi.fn() }),
}));

function makeUser(
  id: number,
  name: string,
  status: AdminUser["access_status"],
): AdminUser {
  return {
    id,
    email: `${name.toLowerCase()}@example.com`,
    display_name: name,
    access_status: status,
    status_reason: null,
    is_admin: false,
    is_staff: false,
    roles: [],
    role_labels: [],
    created_at: "2026-12-21T10:00:00+00:00",
    approved_at: null,
    last_sync_at: null,
    srn: null,
    class_name: null,
    has_pesu_link: false,
    is_self: false,
    email_verified: true,
    invited_by: null,
    can_moderate: true,
    can_change_roles: false,
  };
}

function usersPage(users: AdminUser[]): AdminUsersPage {
  return {
    users,
    total: users.length,
    limit: 20,
    offset: 0,
    page: 1,
    pages: 1,
    has_more: false,
    has_previous: false,
    next_offset: null,
    previous_offset: null,
  };
}

const overview: AdminOverview = {
  me: 1,
  stats: {
    total: 5,
    active: 2,
    pending: 2,
    suspended: 1,
    rejected: 0,
    admins: 1,
    staff: 1,
  },
  pending_ids: [2, 3],
  users: [],
  audit: [],
  audit_check: null,
  mail_configured: true,
  mail_provider: "sendgrid",
  support_email: null,
};

const accounts = usersPage([
  makeUser(1, "Admin", "active"),
  makeUser(2, "Alpha", "pending"),
  makeUser(4, "Beta", "suspended"),
]);

const pending = usersPage([
  makeUser(2, "Alpha", "pending"),
  makeUser(3, "Zara", "pending"),
]);

vi.mock("../lib/useApi", () => ({
  useApi: (path: string | null) => {
    mock.paths.push(path);
    let data: unknown = null;
    if (path === "/admin/overview") data = overview;
    else if (path?.startsWith("/admin/users?status=pending")) data = pending;
    else if (path?.startsWith("/admin/users?")) data = accounts;
    return {
      data,
      loading: false,
      error: null,
      refetch: mock.refetch,
      setData: mock.setData,
    };
  },
}));

beforeEach(() => {
  mock.paths = [];
  mock.refetch.mockReset();
  mock.setData.mockReset();
});

describe("AdminPage account sorting", () => {
  it("sorts the Waiting for you panel with the server-side sort query", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    );

    expect(screen.getByText("Waiting for you (2)")).toBeInTheDocument();
    expect(
      mock.paths.some(
        (path) =>
          path ===
          "/admin/users?status=pending&limit=5&page=1&sort=created_at&order=asc",
      ),
    ).toBe(true);

    const select = screen.getByLabelText("Sort pending approvals");
    await user.click(select);
    await user.click(
      screen.getByRole("option", { name: "Verified email first" }),
    );
    await waitFor(() => {
      expect(mock.paths).toContain(
        "/admin/users?status=pending&limit=5&page=1&sort=verified&order=desc",
      );
    });

    await user.click(select);
    await user.click(screen.getByRole("option", { name: "Name Z–A" }));
    await waitFor(() => {
      expect(mock.paths).toContain(
        "/admin/users?status=pending&limit=5&page=1&sort=name&order=desc",
      );
    });
  });

  it("sorts All accounts by clicking column headers and toggles direction", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("columnheader", { name: /Access/i }),
    ).toHaveAttribute("aria-sort", "ascending");
    expect(mock.paths).toContain(
      "/admin/users?limit=20&page=1&sort=status&order=asc",
    );

    await user.click(screen.getByRole("button", { name: /Student/i }));
    await waitFor(() => {
      expect(mock.paths).toContain(
        "/admin/users?limit=20&page=1&sort=name&order=asc",
      );
    });
    expect(
      screen.getByRole("columnheader", { name: /Student/i }),
    ).toHaveAttribute("aria-sort", "ascending");

    await user.click(screen.getByRole("button", { name: /Student/i }));
    await waitFor(() => {
      expect(mock.paths).toContain(
        "/admin/users?limit=20&page=1&sort=name&order=desc",
      );
    });
    expect(
      screen.getByRole("columnheader", { name: /Student/i }),
    ).toHaveAttribute("aria-sort", "descending");

    await user.click(screen.getByRole("button", { name: /Role/i }));
    await waitFor(() => {
      expect(mock.paths).toContain(
        "/admin/users?limit=20&page=1&sort=role&order=asc",
      );
    });
    await user.click(screen.getByRole("button", { name: /Requested/i }));
    await waitFor(() => {
      expect(mock.paths).toContain(
        "/admin/users?limit=20&page=1&sort=created_at&order=asc",
      );
    });
  });
});
