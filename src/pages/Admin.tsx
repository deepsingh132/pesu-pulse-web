import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Ban,
  BarChart3,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  KeyRound,
  Megaphone,
  Pin,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  Trash2,
  TriangleAlert,
  UserCog,
  UserX,
  Users,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
  Modal,
  ModalButton,
  Skeleton,
  cx,
} from "../components/ui";
import { AdminMfaGate } from "../components/AdminMfaGate";
import { AuditPager } from "../components/AuditPager";
import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { duelAuditSummary } from "../lib/audit";
import { can } from "../lib/permissions";
import {
  clockTime,
  initials,
  relativeTime,
  shortDate,
} from "../lib/format";
import type {
  AccessStatus,
  AdminAuditPage,
  AdminOverview,
  AdminUser,
  AdminUsersPage,
  InviteCode,
  InvitesPayload,
  StaffNotice,
  StaffNoticesPayload,
  StaffRolesPayload,
} from "../lib/types";
import { useApi } from "../lib/useApi";

const STATUS_TONE: Record<AccessStatus, "lime" | "amber" | "danger" | "muted"> = {
  active: "lime",
  pending: "amber",
  suspended: "danger",
  rejected: "danger",
};

const AUDIT_PAGE_SIZE = 20;
const ACCOUNTS_PAGE_SIZE = 20;
const PENDING_PAGE_SIZE = 5;
const INVITES_PAGE_SIZE = 10;

type AccountSortColumn = "name" | "status" | "role" | "created_at";
type SortOrder = "asc" | "desc";
type PendingSortKey =
  | "oldest"
  | "newest"
  | "name_asc"
  | "name_desc"
  | "verified"
  | "unverified";

const PENDING_SORT_OPTIONS: Array<{
  value: PendingSortKey;
  label: string;
  sort: string;
  order: SortOrder;
}> = [
  {
    value: "oldest",
    label: "Oldest request first",
    sort: "created_at",
    order: "asc",
  },
  {
    value: "newest",
    label: "Newest request first",
    sort: "created_at",
    order: "desc",
  },
  { value: "name_asc", label: "Name A–Z", sort: "name", order: "asc" },
  { value: "name_desc", label: "Name Z–A", sort: "name", order: "desc" },
  {
    value: "verified",
    label: "Verified email first",
    sort: "verified",
    order: "desc",
  },
  {
    value: "unverified",
    label: "Unverified email first",
    sort: "verified",
    order: "asc",
  },
];

function pendingSortQuery(key: PendingSortKey): string {
  const option =
    PENDING_SORT_OPTIONS.find((item) => item.value === key) ??
    PENDING_SORT_OPTIONS[0];
  return `sort=${option.sort}&order=${option.order}`;
}

function SortableHeader({
  column,
  label,
  sort,
  order,
  onSort,
  className,
}: {
  column: AccountSortColumn;
  label: string;
  sort: AccountSortColumn;
  order: SortOrder;
  onSort: (column: AccountSortColumn) => void;
  className: string;
}) {
  const active = sort === column;
  const Icon = active ? (order === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <th
      scope="col"
      aria-sort={
        active ? (order === "asc" ? "ascending" : "descending") : "none"
      }
      className={cx("py-2.5 text-left", className)}
    >
      <button
        type="button"
        onClick={() => onSort(column)}
        title={`Sort by ${label}${
          active ? ` (${order === "asc" ? "ascending" : "descending"})` : ""
        }`}
        className={cx(
          "inline-flex items-center gap-1 whitespace-nowrap rounded text-[10px] font-medium uppercase tracking-wider transition hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime",
          active ? "text-ink" : "text-dim",
        )}
      >
        {label}
        <Icon
          className={cx("size-3 shrink-0", active && "text-lime")}
          aria-hidden="true"
        />
      </button>
    </th>
  );
}

const ACTION_LABEL: Record<string, string> = {
  "access.request": "Requested access",
  "access.approve": "Approved",
  "access.suspend": "Suspended",
  "access.reject": "Declined",
  "access.pending": "Returned to pending",
  "admin.grant": "Granted admin",
  "admin.revoke": "Removed admin",
  "role.change": "Changed staff roles",
  "user.delete": "Deleted account",
  "club.approve": "Approved E-Club",
  "club.reject": "Declined E-Club",
  "club.feedback_sync": "Synced feedback E-Club",
  "notice.create": "Published official notice",
  "notice.update": "Edited official notice",
  "notice.delete": "Deleted notice",
  "chat.report.dismiss": "Dismissed chat report",
  "chat.message.delete": "Removed chat message",
  "chat.mute": "Muted chat access",
  "chat.unmute": "Unmuted chat access",
  "admin.env_grant": "Granted by ADMIN_EMAILS",
  "invite.create": "Generated invite code",
  "invite.revoke": "Revoked invite code",
  "invite.personal": "Created personal QR invite",
  "invite.personal_rotate": "Rotated personal QR invite",
  "pesu.link": "Linked PESU Academy",
  "pesu.relink": "Re-linked PESU Academy",
  "pesu.unlink": "Unlinked PESU Academy",
  "feature.update": "Changed feature flag",
  "catalog.badge.update": "Edited badge catalog",
  "catalog.badge.reset": "Reset badge catalog",
  "catalog.challenge.update": "Edited challenge catalog",
  "catalog.challenge.reset": "Reset challenge catalog",
  "gamification.recalculate": "Recalculated student stats",
  "abuse.scan": "Scanned abuse signals",
  "abuse.dismiss": "Dismissed abuse signal",
  "duel.match.started": "Started Pulse Duel",
  "duel.match.finished": "Finished Pulse Duel",
};

const ACTION_TONE: Record<string, "lime" | "amber" | "danger" | "sky" | "muted"> = {
  "access.approve": "lime",
  "access.suspend": "danger",
  "access.reject": "danger",
  "admin.grant": "sky",
  "admin.revoke": "muted",
  "role.change": "sky",
  "user.delete": "danger",
  "club.approve": "lime",
  "club.reject": "danger",
  "club.feedback_sync": "sky",
  "notice.create": "sky",
  "notice.update": "amber",
  "notice.delete": "danger",
  "chat.report.dismiss": "muted",
  "chat.message.delete": "danger",
  "chat.mute": "amber",
  "chat.unmute": "lime",
  "admin.env_grant": "sky",
  "access.request": "muted",
  "invite.create": "sky",
  "invite.revoke": "amber",
  "invite.personal": "sky",
  "invite.personal_rotate": "amber",
  "pesu.link": "lime",
  "pesu.relink": "sky",
  "pesu.unlink": "amber",
  "feature.update": "sky",
  "catalog.badge.update": "amber",
  "catalog.badge.reset": "muted",
  "catalog.challenge.update": "amber",
  "catalog.challenge.reset": "muted",
  "gamification.recalculate": "sky",
  "abuse.scan": "sky",
  "abuse.dismiss": "muted",
  "duel.match.started": "sky",
  "duel.match.finished": "lime",
};

const INVITE_TONE: Record<string, "lime" | "amber" | "danger" | "muted"> = {
  active: "lime",
  used: "muted",
  expired: "amber",
  revoked: "danger",
};

function InvitePanel() {
  const toast = useToast();
  const [invitePage, setInvitePage] = useState(1);
  const { data, error, loading, refetch } = useApi<InvitesPayload>(
    `/admin/invites?limit=${INVITES_PAGE_SIZE}&page=${invitePage}`,
  );
  useEffect(() => {
    const onChanged = () => void refetch(true);
    window.addEventListener("pesu:invites-changed", onChanged);
    return () => window.removeEventListener("pesu:invites-changed", onChanged);
  }, [refetch]);
  useEffect(() => {
    const pages = data?.pages;
    if (pages && invitePage > pages) setInvitePage(pages);
  }, [data?.pages, invitePage]);
  const [label, setLabel] = useState("");
  const [uses, setUses] = useState(1);
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<InviteCode | null>(null);

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      toast.push(`Copied ${code}`, "success");
    } catch {
      toast.push("Could not copy — select the code manually.", "error");
    }
  }

  async function generate() {
    setBusy(true);
    try {
      const created = await api.post<InviteCode>("/admin/invites", {
        label: label.trim(),
        max_uses: Math.max(1, Math.min(500, uses || 1)),
        expires_in_days: days > 0 ? days : null,
      });
      setFresh(created);
      setLabel("");
      if (invitePage === 1) {
        await refetch(true);
      } else {
        setInvitePage(1);
      }
      toast.push("Invite code generated.", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not generate a code.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  async function revoke(invite: InviteCode) {
    setBusy(true);
    try {
      await api.post(`/admin/invites/${invite.id}/revoke`);
      if (fresh?.id === invite.id) setFresh(null);
      await refetch(true);
      toast.push(`Revoked ${invite.code}`, "success");
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not revoke.", "error");
    } finally {
      setBusy(false);
    }
  }

  const codes = data?.codes ?? [];
  const nothingConfigured = !data?.legacy_code && codes.length === 0;

  return (
    <Card>
      <CardHeader
        title="Invite codes"
        subtitle="Each code is single-use unless you raise the limit. Codes are only checked at sign-up; admin approval still gates the app."
        icon={<Ticket className="size-4" />}
      />

      <div className="space-y-4 px-4 pb-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_110px_130px_auto]">
          <Field label="Label (optional)">
            <Input
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="e.g. CSE 5th sem"
              maxLength={80}
            />
          </Field>
          <Field label="Uses">
            <Input
              type="number"
              min={1}
              max={500}
              value={uses}
              onChange={(event) => setUses(Number(event.target.value))}
            />
          </Field>
          <Field label="Expires in (days)">
            <Input
              type="number"
              min={0}
              max={365}
              value={days}
              onChange={(event) => setDays(Number(event.target.value))}
              placeholder="0 = never"
            />
          </Field>
          <div className="flex items-end">
            <Button onClick={() => void generate()} loading={busy} size="sm">
              <Plus className="size-3.5" />
              Generate
            </Button>
          </div>
        </div>

        {fresh ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-lime/30 bg-lime/5 px-4 py-3">
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-dim">
                New code
              </p>
              <p className="font-mono text-lg tracking-[0.2em] text-lime">
                {fresh.code}
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => void copy(fresh.code)}>
              <Copy className="size-3.5" />
              Copy
            </Button>
          </div>
        ) : null}

        {nothingConfigured ? (
          <div className="rounded-xl border border-line bg-elevated px-4 py-3 text-xs text-muted">
            No codes exist and <code className="text-ink">INVITE_CODE</code> is
            unset, so registration is currently <span className="text-ink">open</span> —
            anyone with the URL can request access, and every new account waits for
            your approval. Generate a code to close it.
          </div>
        ) : null}

        {data?.legacy_code ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-elevated px-4 py-3">
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-dim">
                Master code from .env
              </p>
              <p className="font-mono text-sm tracking-[0.16em] text-ink">
                {data.legacy_code}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void copy(data.legacy_code as string)}
            >
              <Copy className="size-3.5" />
              Copy
            </Button>
          </div>
        ) : null}

        {error && data ? (
          <div className="rounded-xl border border-amber/30 bg-amber/10 px-4 py-3 text-xs text-amber">
            Could not refresh invite codes: {error}
          </div>
        ) : null}
        {loading && !data ? (
          <Skeleton className="h-24 w-full" />
        ) : error && !data ? (
          <EmptyState
            icon={<ShieldAlert className="size-4" />}
            title="Could not load invite codes"
            body={error}
            action={
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void refetch()}
              >
                Retry
              </Button>
            }
          />
        ) : codes.length ? (
          <div className="overflow-hidden rounded-xl border border-line">
            <table className="w-full text-left text-xs">
              <thead className="bg-elevated text-[10px] uppercase tracking-[0.14em] text-dim">
                <tr>
                  <th className="px-3 py-2 font-medium">Code</th>
                  <th className="px-3 py-2 font-medium">Label</th>
                  <th className="px-3 py-2 font-medium">Used</th>
                  <th className="px-3 py-2 font-medium">Expires</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {codes.map((invite) => (
                  <tr key={invite.id} className="text-muted">
                    <td className="px-3 py-2 font-mono text-[13px] tracking-[0.12em] text-ink">
                      {invite.code}
                    </td>
                    <td className="px-3 py-2">
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        {invite.label || "—"}
                        {invite.kind === "personal" ? (
                          <Badge tone="sky">personal</Badge>
                        ) : null}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      {invite.used_count}/{invite.max_uses}
                    </td>
                    <td className="px-3 py-2">
                      {invite.expires_at ? shortDate(invite.expires_at) : "never"}
                    </td>
                    <td className="px-3 py-2">
                      <Badge tone={INVITE_TONE[invite.status]}>{invite.status}</Badge>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          className="rounded-lg p-1.5 text-muted transition hover:bg-elevated hover:text-ink"
                          onClick={() => void copy(invite.code)}
                          aria-label={`Copy ${invite.code}`}
                        >
                          <Copy className="size-3.5" />
                        </button>
                        {invite.status === "active" ? (
                          <button
                            type="button"
                            className="rounded-lg p-1.5 text-muted transition hover:bg-danger/10 hover:text-danger"
                            onClick={() => void revoke(invite)}
                            aria-label={`Revoke ${invite.code}`}
                          >
                            <XCircle className="size-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-muted">No codes generated yet.</p>
        )}
      </div>
      {data && data.total > 0 ? (
        <AuditPager
          total={data.total}
          offset={data.offset}
          limit={data.limit}
          page={data.page}
          pages={data.pages}
          hasPrevious={data.has_previous}
          hasMore={data.has_more}
          loading={loading}
          itemLabel="invite codes"
          emptyLabel="No invite codes"
          onPrevious={() =>
            setInvitePage((current) => Math.max(1, current - 1))
          }
          onNext={() => setInvitePage((current) => current + 1)}
        />
      ) : null}
    </Card>
  );
}

function OfficialNoticesPanel({
  canManageOfficial,
}: {
  canManageOfficial: boolean;
}) {
  const toast = useToast();
  const { data, loading, refetch } = useApi<StaffNoticesPayload>(
    "/admin/notices",
    { pollMs: 60_000 },
  );
  const [sectionKey, setSectionKey] = useState("");
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!sectionKey && data?.sections?.length) {
      setSectionKey(data.sections[0].key);
    }
  }, [data, sectionKey]);

  async function publish() {
    const text = body.trim();
    if (!text || !sectionKey) return;
    setBusy("create");
    try {
      await api.post("/admin/notices", {
        section_key: sectionKey,
        body: text,
        pinned,
      });
      setBody("");
      await refetch(true);
      toast.push("Official notice published.", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not publish notice.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function remove(id: number) {
    if (!window.confirm("Delete this notice?")) return;
    setBusy(`delete:${id}`);
    try {
      await api.del(`/admin/notices/${id}`);
      await refetch(true);
      toast.push("Notice deleted.", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not delete notice.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function togglePin(notice: StaffNotice) {
    if (!canManageOfficial || !notice.is_official) return;
    setBusy(`pin:${notice.id}`);
    try {
      await api.patch(`/admin/notices/${notice.id}`, {
        pinned: !notice.pinned,
      });
      await refetch(true);
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not update notice.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function edit(notice: StaffNotice) {
    if (!canManageOfficial || !notice.is_official) return;
    const next = window.prompt("Edit official notice", notice.body);
    if (next === null) return;
    if (!next.trim()) return;
    setBusy(`edit:${notice.id}`);
    try {
      await api.patch(`/admin/notices/${notice.id}`, { body: next.trim() });
      await refetch(true);
      toast.push("Official notice updated.", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not edit notice.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  const notices = data?.notices ?? [];
  const sections = data?.sections ?? [];

  return (
    <Card>
      <CardHeader
        title="Notices & pinned content"
        subtitle="Official notices appear first on a section board. Editors can publish, edit and pin; moderators can remove any notice."
        icon={<Megaphone className="size-4" />}
        action={
          <Badge tone="muted">
            {notices.filter((item) => item.is_official).length} official
          </Badge>
        }
      />
      <div className="space-y-4 p-4">
        {canManageOfficial ? (
          <form
            className="space-y-3 rounded-xl border border-line/70 bg-elevated/30 p-3.5"
            onSubmit={(event) => {
              event.preventDefault();
              void publish();
            }}
          >
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <Field label="Section">
                <select
                  value={sectionKey}
                  onChange={(event) => setSectionKey(event.target.value)}
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
                >
                  {sections.length === 0 ? (
                    <option value="">No sections with linked accounts</option>
                  ) : null}
                  {sections.map((section) => (
                    <option key={section.key} value={section.key}>
                      {section.label}
                    </option>
                  ))}
                </select>
              </Field>
              <label className="flex items-end gap-2 pb-2 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={pinned}
                  onChange={(event) => setPinned(event.target.checked)}
                  className="size-4 accent-[var(--color-lime)]"
                />
                Pin to top
              </label>
            </div>
            <Field label="Notice">
              <textarea
                value={body}
                onChange={(event) => setBody(event.target.value)}
                rows={2}
                maxLength={1000}
                placeholder="Official announcement for this section…"
                className="w-full resize-y rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-dim focus:border-lime/60"
              />
            </Field>
            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                loading={busy === "create"}
                disabled={!body.trim() || !sectionKey}
              >
                <Megaphone className="size-3.5" /> Publish official notice
              </Button>
            </div>
          </form>
        ) : null}

        {loading && !data ? (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : notices.length === 0 ? (
          <EmptyState
            title="No notices yet"
            body="Official and student notices will appear here for staff review."
          />
        ) : (
          <div className="max-h-[420px] divide-y divide-line/60 overflow-y-auto rounded-xl border border-line/60">
            {notices.map((notice) => (
              <div key={notice.id} className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  {notice.is_official ? (
                    <Badge tone="lime">
                      <ShieldCheck className="size-3" /> Official
                    </Badge>
                  ) : null}
                  {notice.pinned ? (
                    <Badge tone="sky">
                      <Pin className="size-3" /> Pinned
                    </Badge>
                  ) : null}
                  <span className="text-[10px] text-dim">
                    {notice.section_label}
                  </span>
                  <span className="ml-auto text-[10px] text-dim">
                    {relativeTime(notice.created_at)}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-relaxed text-muted">
                  {notice.body}
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] text-dim">
                    {notice.author_name} · {notice.author_email}
                  </span>
                  <div className="flex gap-1.5">
                    {canManageOfficial && notice.is_official ? (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          loading={busy === `edit:${notice.id}`}
                          onClick={() => void edit(notice)}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          loading={busy === `pin:${notice.id}`}
                          onClick={() => void togglePin(notice)}
                        >
                          <Pin className="size-3" />
                          {notice.pinned ? "Unpin" : "Pin"}
                        </Button>
                      </>
                    ) : null}
                    <Button
                      size="sm"
                      variant="ghost"
                      loading={busy === `delete:${notice.id}`}
                      onClick={() => void remove(notice.id)}
                    >
                      <Trash2 className="size-3.5" /> Delete
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

export function AdminPage() {
  const { user, refresh: refreshUser } = useAuth();
  const toast = useToast();
  const securityReady = Boolean(user?.mfa_enabled && user?.mfa_recent);
  const canReadUsers = can(user, "users.read");
  const canModerate = can(user, "users.moderate");
  const canDelete = can(user, "users.delete");
  const canInvite = can(user, "invites.manage");
  const canAuditFull = can(user, "audit.read");
  const canAuditSelf = can(user, "audit.self");
  const canContentModerate = can(user, "content.moderate");
  const canManageOfficial = can(user, "content.notices.manage");
  const canManageRoles = can(user, "roles.manage");
  const canOps =
    can(user, "admin.analytics") ||
    can(user, "features.manage") ||
    can(user, "content.catalog.manage") ||
    can(user, "moderation.abuse") ||
    can(user, "moderation.chat") ||
    can(user, "users.recalculate");
  const { data, error, loading, refetch } = useApi<AdminOverview>(
    securityReady ? "/admin/overview" : null,
    { pollMs: 30_000 },
  );
  const rolesApi = useApi<StaffRolesPayload>(
    securityReady && canManageRoles ? "/admin/roles" : null,
  );

  const [filter, setFilter] = useState<"all" | AccessStatus>("all");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [dialog, setDialog] = useState<{ user: AdminUser; status: AccessStatus } | null>(
    null,
  );
  const [reason, setReason] = useState("");
  const [revokeSessions, setRevokeSessions] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [roleDialog, setRoleDialog] = useState<AdminUser | null>(null);
  const [roleSelection, setRoleSelection] = useState<string[]>([]);
  const [roleReason, setRoleReason] = useState("");
  const [deleteDialog, setDeleteDialog] = useState<AdminUser | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [auditPage, setAuditPage] = useState(1);
  const [accountsPage, setAccountsPage] = useState(1);
  const [pendingPage, setPendingPage] = useState(1);
  const [accountsSort, setAccountsSort] =
    useState<AccountSortColumn>("status");
  const [accountsOrder, setAccountsOrder] = useState<SortOrder>("asc");
  const [pendingSort, setPendingSort] = useState<PendingSortKey>("oldest");
  const auditApi = useApi<AdminAuditPage>(
    securityReady && (canAuditFull || canAuditSelf)
      ? `/admin/audit?limit=${AUDIT_PAGE_SIZE}&page=${auditPage}`
      : null,
    { pollMs: 30_000 },
  );
  const accountsApi = useApi<AdminUsersPage>(
    securityReady && canReadUsers
      ? `/admin/users?limit=${ACCOUNTS_PAGE_SIZE}&page=${accountsPage}&sort=${accountsSort}&order=${accountsOrder}${
          filter !== "all" ? `&status=${filter}` : ""
        }${debouncedQuery ? `&q=${encodeURIComponent(debouncedQuery)}` : ""}`
      : null,
    { pollMs: 30_000 },
  );
  const pendingApi = useApi<AdminUsersPage>(
    securityReady && canReadUsers
      ? `/admin/users?status=pending&limit=${PENDING_PAGE_SIZE}&page=${pendingPage}&${pendingSortQuery(pendingSort)}`
      : null,
    { pollMs: 30_000 },
  );

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setAccountsPage(1);
  }, [filter, debouncedQuery]);

  useEffect(() => {
    const pages = auditApi.data?.pages;
    if (pages && auditPage > pages) setAuditPage(pages);
  }, [auditPage, auditApi.data?.pages]);

  useEffect(() => {
    const pages = accountsApi.data?.pages;
    if (pages && accountsPage > pages) setAccountsPage(pages);
  }, [accountsPage, accountsApi.data?.pages]);

  useEffect(() => {
    const pages = pendingApi.data?.pages;
    if (pages && pendingPage > pages) setPendingPage(pages);
  }, [pendingPage, pendingApi.data?.pages]);

  const pending = pendingApi.data?.users ?? [];
  const pendingTotal = pendingApi.data?.total ?? data?.stats.pending ?? 0;
  const accounts = accountsApi.data?.users ?? [];

  if (!user || !can(user, "staff.access")) return <Navigate to="/" replace />;
  if (!securityReady) {
    return <AdminMfaGate user={user} refresh={refreshUser} />;
  }

  function selectFilter(next: "all" | AccessStatus) {
    setFilter(next);
    setAccountsPage(1);
  }

  function toggleAccountSort(column: AccountSortColumn) {
    setAccountsPage(1);
    if (accountsSort === column) {
      setAccountsOrder((current) => (current === "asc" ? "desc" : "asc"));
    } else {
      setAccountsSort(column);
      setAccountsOrder("asc");
    }
  }

  function openDialog(target: AdminUser, status: AccessStatus) {
    setDialog({ user: target, status });
    setReason("");
    setRevokeSessions(status === "suspended" || status === "rejected");
  }

  async function setAccess(target: AdminUser, status: AccessStatus, note: string) {
    setBusy(`${target.id}:${status}`);
    try {
      await api.post(`/admin/users/${target.id}/access`, {
        status,
        reason: note,
        revoke_sessions: revokeSessions,
      });
      toast.push(
        status === "active"
          ? `${target.email} can now use PESU Pulse`
          : `${target.email} is now ${status}`,
        status === "active" ? "success" : "info",
      );
      setDialog(null);
      setReason("");
      await Promise.all([
        refetch(true),
        auditApi.refetch(true),
        accountsApi.refetch(true),
        pendingApi.refetch(true),
      ]);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Action failed", "error");
    } finally {
      setBusy(null);
    }
  }

  function openDeleteDialog(target: AdminUser) {
    setDeleteDialog(target);
    setDeleteReason("");
  }

  async function deleteAccount() {
    if (!deleteDialog) return;
    const reason = deleteReason.trim();
    if (!reason) {
      toast.push("Add a short reason for the audit log.", "error");
      return;
    }
    const target = deleteDialog;
    setBusy(`${target.id}:delete`);
    try {
      await api.del<{ ok: boolean; deleted: string }>(
        `/admin/users/${target.id}?reason=${encodeURIComponent(reason)}`,
      );
      toast.push(`${target.email} was permanently deleted.`, "success");
      setDeleteDialog(null);
      setDeleteReason("");
      await Promise.all([
        refetch(true),
        auditApi.refetch(true),
        accountsApi.refetch(true),
        pendingApi.refetch(true),
      ]);
      window.dispatchEvent(new Event("pesu:invites-changed"));
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not delete account.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  function openRoleDialog(target: AdminUser) {
    setRoleDialog(target);
    setRoleSelection(target.roles ?? []);
    setRoleReason("");
  }

  function toggleRole(role: string) {
    setRoleSelection((current) =>
      current.includes(role)
        ? current.filter((item) => item !== role)
        : [...current, role],
    );
  }

  async function saveRoles() {
    if (!roleDialog) return;
    if (!roleReason.trim()) {
      toast.push("Add a short reason for the audit log.", "error");
      return;
    }
    setBusy(`${roleDialog.id}:roles`);
    try {
      const result = await api.post<{ revoked_sessions: number }>(
        `/admin/users/${roleDialog.id}/roles`,
        { roles: roleSelection, reason: roleReason.trim() },
      );
      toast.push(
        result.revoked_sessions
          ? `Roles updated. ${roleDialog.email} was signed out to apply the change.`
          : "Roles updated.",
        "success",
      );
      setRoleDialog(null);
      setRoleReason("");
      await Promise.all([
        refetch(true),
        auditApi.refetch(true),
        accountsApi.refetch(true),
        pendingApi.refetch(true),
      ]);
      await refreshUser();
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not update roles.", "error");
    } finally {
      setBusy(null);
    }
  }

  async function verifyChain() {
    setVerifying(true);
    try {
      const check = await api.get<{ valid: boolean; entries: number }>(
        "/admin/audit/verify",
      );
      toast.push(
        check.valid
          ? `Audit chain intact across ${check.entries} entries`
          : "Audit chain is broken — investigate immediately",
        check.valid ? "success" : "error",
      );
      await Promise.all([refetch(true), auditApi.refetch(true)]);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Verify failed", "error");
    } finally {
      setVerifying(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-56" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <Card>
        <EmptyState
          icon={<ShieldAlert className="size-4" />}
          title="Staff console unavailable"
          body={error}
          action={<Button onClick={() => void refetch()}>Retry</Button>}
        />
      </Card>
    );
  }

  if (!data) return null;

  const stats = data.stats;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Staff console</h1>
          <p className="mt-1 text-sm text-muted">
            Signed in as {user.role_labels?.join(" + ") || "Staff"}. You only
            see the tools your roles allow.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canOps ? (
            <Link to="/admin/ops">
              <Button size="sm" variant="secondary">
                <BarChart3 className="size-3.5" /> Staff operations
              </Button>
            </Link>
          ) : null}
          {canAuditFull && data.audit_check ? (
            <>
              <Badge tone={data.audit_check.valid ? "lime" : "danger"}>
                {data.audit_check.valid ? (
                  <ShieldCheck className="size-3" />
                ) : (
                  <ShieldAlert className="size-3" />
                )}
                {data.audit_check.valid
                  ? "Audit chain intact"
                  : "Audit chain broken"}
              </Badge>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void verifyChain()}
                loading={verifying}
              >
                Verify
              </Button>
            </>
          ) : null}
        </div>
      </header>

      {!data.mail_configured ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber/30 bg-amber/10 px-4 py-3 text-xs text-amber">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber" />
          SendGrid is not configured, so staff will not be emailed when someone
          requests access.
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          label="Pending"
          value={stats.pending}
          icon={<Clock3 className="size-4" />}
          tone="amber"
          active={filter === "pending"}
          onClick={() => selectFilter(filter === "pending" ? "all" : "pending")}
        />
        <StatCard
          label="Active"
          value={stats.active}
          icon={<CheckCircle2 className="size-4" />}
          tone="lime"
          active={filter === "active"}
          onClick={() => selectFilter(filter === "active" ? "all" : "active")}
        />
        <StatCard
          label="Suspended"
          value={stats.suspended + stats.rejected}
          icon={<Ban className="size-4" />}
          tone="danger"
          active={filter === "suspended"}
          onClick={() => selectFilter(filter === "suspended" ? "all" : "suspended")}
        />
        <StatCard
          label="Staff"
          value={stats.staff ?? stats.admins}
          icon={<KeyRound className="size-4" />}
          tone="sky"
          active={false}
          onClick={() => selectFilter("all")}
        />
      </div>

      {canInvite ? <InvitePanel /> : null}

      {canContentModerate ? (
        <OfficialNoticesPanel canManageOfficial={canManageOfficial} />
      ) : null}

      {canReadUsers && pendingTotal > 0 ? (
        <Card>
          <CardHeader
            title={`Waiting for you (${pendingTotal})`}
            subtitle="These students can sign in, but every feature API is blocked until you approve."
            icon={<Users className="size-4" />}
            action={
              <label className="flex items-center gap-2 text-[11px] text-dim">
                <span>Sort</span>
                <select
                  aria-label="Sort pending approvals"
                  value={pendingSort}
                  onChange={(event) => {
                    setPendingSort(event.target.value as PendingSortKey);
                    setPendingPage(1);
                  }}
                  className="rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-xs text-ink outline-none focus:border-lime/60"
                >
                  {PENDING_SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            }
          />
          {pendingApi.error && pendingApi.data ? (
            <div className="border-b border-amber/30 bg-amber/10 px-5 py-2.5 text-xs text-amber">
              Could not refresh pending approvals: {pendingApi.error}
            </div>
          ) : null}
          {pendingApi.loading && !pendingApi.data ? (
            <div className="space-y-2 p-5">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-14 w-full" />
              ))}
            </div>
          ) : pendingApi.error && !pendingApi.data ? (
            <EmptyState
              icon={<ShieldAlert className="size-4" />}
              title="Could not load pending approvals"
              body={pendingApi.error}
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void pendingApi.refetch()}
                >
                  Retry
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-line/60">
            {pending.map((candidate) => (
              <div
                key={candidate.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-elevated text-xs font-semibold">
                    {initials(candidate.display_name || candidate.email)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">
                      {candidate.display_name || "Unnamed student"}
                    </p>
                    <p className="truncate text-[11px] text-dim">
                      {candidate.email} · requested{" "}
                      {relativeTime(candidate.created_at)}
                      {candidate.invited_by
                        ? ` · invited by ${candidate.invited_by.name}`
                        : ""}
                    </p>
                    {!candidate.email_verified ? (
                      <Badge tone="amber" className="mt-1">
                        Email unverified
                      </Badge>
                    ) : null}
                  </div>
                </div>
                <div className="flex gap-2">
                  {candidate.can_moderate === false ? (
                    <span className="text-[11px] text-dim">View only</span>
                  ) : null}
                  <Button
                    size="sm"
                    hidden={candidate.can_moderate === false}
                    loading={busy === `${candidate.id}:active`}
                    disabled={!candidate.email_verified}
                    title={
                      !candidate.email_verified
                        ? "Wait for the student to verify their email"
                        : undefined
                    }
                    onClick={() => {
                      openDialog(candidate, "active");
                    }}
                  >
                    <CheckCircle2 className="size-3.5" /> Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    hidden={candidate.can_moderate === false}
                    loading={busy === `${candidate.id}:rejected`}
                    onClick={() => {
                      openDialog(candidate, "rejected");
                    }}
                  >
                    <XCircle className="size-3.5" /> Decline
                  </Button>
                </div>
              </div>
            ))}
            </div>
          )}
          {pendingApi.data ? (
            <AuditPager
              total={pendingApi.data.total}
              offset={pendingApi.data.offset}
              limit={pendingApi.data.limit}
              page={pendingApi.data.page}
              pages={pendingApi.data.pages}
              hasPrevious={pendingApi.data.has_previous}
              hasMore={pendingApi.data.has_more}
              loading={pendingApi.loading}
              itemLabel="pending approvals"
              emptyLabel="No pending approvals"
              onPrevious={() =>
                setPendingPage((current) => Math.max(1, current - 1))
              }
              onNext={() => setPendingPage((current) => current + 1)}
            />
          ) : null}
        </Card>
      ) : null}

      {canReadUsers ? (
      <Card>
        <CardHeader
          title="All accounts"
          subtitle="Click a column header to sort. Changes take effect on the next request; suspensions can also revoke every session."
          icon={<Users className="size-4" />}
          action={
            <div className="relative w-full sm:w-auto">
              <Search className="pointer-events-none absolute left-2.5 top-2 size-3.5 text-dim" />
              <Input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setAccountsPage(1);
                }}
                placeholder="Search email or SRN"
                className="w-full pl-8 sm:w-52"
              />
            </div>
          }
        />
        {accountsApi.error && accountsApi.data ? (
          <div className="border-b border-amber/30 bg-amber/10 px-5 py-2.5 text-xs text-amber">
            Could not refresh accounts: {accountsApi.error}
          </div>
        ) : null}
        <div className="overflow-x-auto">
          {accountsApi.loading && !accountsApi.data ? (
            <div className="p-5">
              <Skeleton className="h-32 w-full" />
            </div>
          ) : accountsApi.error && !accountsApi.data ? (
            <EmptyState
              icon={<ShieldAlert className="size-4" />}
              title="Could not load accounts"
              body={accountsApi.error}
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void accountsApi.refetch()}
                >
                  Retry
                </Button>
              }
            />
          ) : (
            <>
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-line/70 text-left text-[10px] uppercase tracking-wider text-dim">
                <SortableHeader
                  column="name"
                  label="Student"
                  sort={accountsSort}
                  order={accountsOrder}
                  onSort={toggleAccountSort}
                  className="px-5"
                />
                <SortableHeader
                  column="status"
                  label="Access"
                  sort={accountsSort}
                  order={accountsOrder}
                  onSort={toggleAccountSort}
                  className="px-3"
                />
                <SortableHeader
                  column="role"
                  label="Role"
                  sort={accountsSort}
                  order={accountsOrder}
                  onSort={toggleAccountSort}
                  className="px-3"
                />
                <SortableHeader
                  column="created_at"
                  label="Requested"
                  sort={accountsSort}
                  order={accountsOrder}
                  onSort={toggleAccountSort}
                  className="px-3"
                />
                <th scope="col" className="px-5 py-2.5 text-right font-medium">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => {
                const self = account.is_self;
                return (
                  <tr
                    key={account.id}
                    className="border-b border-line/40 last:border-0 hover:bg-elevated/40"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-elevated text-[10px] font-semibold">
                          {initials(account.display_name || account.email)}
                        </span>
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 truncate text-[13px] font-medium text-ink">
                            {account.display_name || "—"}
                            {self ? (
                              <span className="rounded bg-elevated px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-dim">
                                you
                              </span>
                            ) : null}
                          </p>
                          <p className="truncate text-[11px] text-dim">
                            {account.email}
                            {account.last_sync_at
                              ? ` · synced ${relativeTime(account.last_sync_at)}`
                              : ""}
                          </p>
                          {!account.email_verified ? (
                            <Badge tone="amber" className="mt-1">
                              Email unverified
                            </Badge>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={STATUS_TONE[account.access_status]}>
                        {account.access_status}
                      </Badge>
                      {account.status_reason ? (
                        <p
                          className="mt-1 max-w-[180px] truncate text-[10px] text-dim"
                          title={account.status_reason}
                        >
                          {account.status_reason}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {account.role_labels?.length ? (
                        <div className="flex flex-wrap gap-1">
                          {account.role_labels.map((label) => (
                            <Badge
                              key={label}
                              tone={
                                label === "Super Admin"
                                  ? "sky"
                                  : label === "Admin"
                                    ? "lime"
                                    : label === "Moderator"
                                      ? "amber"
                                      : "muted"
                              }
                            >
                              {label}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-dim">student</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs text-muted">
                      {account.created_at ? shortDate(account.created_at) : "—"}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {self ? (
                          <span className="text-[11px] text-dim">
                            Your account
                          </span>
                        ) : (
                          <>
                            {canModerate && account.can_moderate ? (
                              account.access_status === "active" ? (
                                <Button
                                  size="sm"
                                  variant="danger"
                                  onClick={() => {
                                    openDialog(account, "suspended");
                                  }}
                                >
                                  Suspend
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  loading={busy === `${account.id}:active`}
                                  disabled={!account.email_verified}
                                  title={
                                    !account.email_verified
                                      ? "Wait for the student to verify their email"
                                      : undefined
                                  }
                                  onClick={() => {
                                    openDialog(account, "active");
                                  }}
                                >
                                  {account.access_status === "pending"
                                    ? "Approve"
                                    : "Restore"}
                                </Button>
                              )
                            ) : null}
                            {canManageRoles && account.can_change_roles ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => openRoleDialog(account)}
                              >
                                <UserCog className="size-3.5" /> Manage roles
                              </Button>
                            ) : null}
                            {canDelete && account.can_moderate ? (
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => openDeleteDialog(account)}
                              >
                                <Trash2 className="size-3.5" /> Delete
                              </Button>
                            ) : null}
                            {!(
                              (canModerate && account.can_moderate) ||
                              (canManageRoles && account.can_change_roles) ||
                              canDelete
                            ) ? (
                              <span className="text-[11px] text-dim">
                                View only
                              </span>
                            ) : null}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
              {!accounts.length ? (
                <EmptyState
                  title="No accounts match"
                  body="Clear the search or pick a different status filter."
                />
              ) : null}
            </>
          )}
        </div>
        {accountsApi.data && accountsApi.data.total > 0 ? (
          <AuditPager
            total={accountsApi.data.total}
            offset={accountsApi.data.offset}
            limit={accountsApi.data.limit}
            page={accountsApi.data.page}
            pages={accountsApi.data.pages}
            hasPrevious={accountsApi.data.has_previous}
            hasMore={accountsApi.data.has_more}
            loading={accountsApi.loading}
            itemLabel="accounts"
            emptyLabel="No accounts"
            onPrevious={() =>
              setAccountsPage((current) => Math.max(1, current - 1))
            }
            onNext={() => setAccountsPage((current) => current + 1)}
          />
        ) : null}
      </Card>
      ) : null}

      <Card>
        <CardHeader
          title={canAuditFull ? "Tamper-evident audit log" : "Your staff activity"}
          subtitle={
            canAuditFull
              ? "Each entry is HMAC-chained to the previous one with your SECRET_KEY."
              : "Only your own staff actions are shown."
          }
          icon={<ShieldCheck className="size-4" />}
          action={
            canAuditFull && data.audit_check ? (
              <Badge tone={data.audit_check.valid ? "lime" : "danger"}>
                {data.audit_check.valid ? "verified" : "modified"}
              </Badge>
            ) : null
          }
        />
        {canAuditFull && data.audit_check && !data.audit_check.valid ? (
          <div className="border-b border-danger/30 bg-danger/10 px-5 py-3 text-xs text-danger">
            Chain broken at entry #{data.audit_check.broken_at}. The audit table was
            modified outside the app.
          </div>
        ) : null}
        {auditApi.error && auditApi.data ? (
          <div className="border-b border-amber/30 bg-amber/10 px-5 py-2.5 text-xs text-amber">
            Could not refresh the audit trail: {auditApi.error}
          </div>
        ) : null}
        {auditApi.loading && !auditApi.data ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-9 w-full" />
            ))}
          </div>
        ) : auditApi.error && !auditApi.data ? (
          <EmptyState
            icon={<ShieldAlert className="size-4" />}
            title="Could not load the audit trail"
            body={auditApi.error}
            action={
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void auditApi.refetch()}
              >
                Retry
              </Button>
            }
          />
        ) : (
          <>
            <div className="divide-y divide-line/60">
              {(auditApi.data?.entries ?? []).map((entry) => {
                const duelSummary = duelAuditSummary(entry);
                return (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Badge tone={ACTION_TONE[entry.action] ?? "muted"}>
                        {ACTION_LABEL[entry.action] ?? entry.action}
                      </Badge>
                      {duelSummary ? (
                        <p
                          className="min-w-0 truncate text-xs text-muted"
                          title={duelSummary}
                        >
                          {duelSummary}
                        </p>
                      ) : (
                        <>
                          <p className="min-w-0 truncate text-xs text-muted">
                            {entry.actor_email ?? "system"} →{" "}
                            {entry.target_email ?? "—"}
                          </p>
                          {entry.detail.reason ? (
                            <span className="hidden truncate text-[11px] text-dim sm:inline">
                              “{String(entry.detail.reason)}”
                            </span>
                          ) : null}
                          {entry.detail.key ? (
                            <span className="hidden truncate text-[11px] text-dim sm:inline">
                              · {String(entry.detail.key)}
                              {entry.action === "feature.update"
                                ? `: ${String(entry.detail.from)} → ${String(entry.detail.to)}`
                                : ""}
                            </span>
                          ) : null}
                          {entry.detail.flag_id ? (
                            <span className="hidden truncate text-[11px] text-dim sm:inline">
                              · signal #{String(entry.detail.flag_id)}
                            </span>
                          ) : null}
                          {entry.detail.srn ? (
                            <span className="hidden truncate text-[11px] text-dim sm:inline">
                              · SRN {String(entry.detail.srn)}
                              {entry.action === "pesu.relink" &&
                              entry.detail.srn_changed &&
                              entry.detail.previous_srn
                                ? ` (was ${String(entry.detail.previous_srn)})`
                                : ""}
                            </span>
                          ) : null}
                        </>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-[10px] text-dim">
                      <span className="font-mono">#{entry.id}</span>
                      <span className="font-mono">
                        {entry.hash.slice(0, 10)}…
                      </span>
                      <span>
                        {shortDate(entry.ts)}, {clockTime(entry.ts)}
                      </span>
                    </div>
                  </div>
                );
              })}
              {!(auditApi.data?.entries ?? []).length ? (
                <EmptyState title="No audit entries yet" />
              ) : null}
            </div>
            {auditApi.data ? (
              <AuditPager
                total={auditApi.data.total}
                offset={auditApi.data.offset}
                limit={auditApi.data.limit}
                page={auditApi.data.page}
                pages={auditApi.data.pages}
                hasPrevious={auditApi.data.has_previous}
                hasMore={auditApi.data.has_more}
                loading={auditApi.loading}
                onPrevious={() =>
                  setAuditPage((current) => Math.max(1, current - 1))
                }
                onNext={() => setAuditPage((current) => current + 1)}
              />
            ) : null}
          </>
        )}
      </Card>

      <Modal
        open={Boolean(dialog)}
        onClose={() => setDialog(null)}
        title={
          dialog?.status === "active"
            ? "Approve access"
            : dialog?.status === "suspended"
              ? "Suspend access"
              : "Decline request"
        }
        subtitle={dialog?.user.email}
        icon={
          dialog?.status === "active"
            ? ShieldCheck
            : dialog?.status === "suspended"
              ? UserX
              : XCircle
        }
        tone={dialog?.status === "active" ? "lime" : "danger"}
        footer={
          dialog ? (
            <>
              <ModalButton
                variant="ghost"
                onClick={() => setDialog(null)}
                disabled={busy?.startsWith(`${dialog.user.id}:`) ?? false}
              >
                Cancel
              </ModalButton>
              <ModalButton
                variant={dialog.status === "active" ? "primary" : "danger"}
                loading={busy?.startsWith(`${dialog.user.id}:`) ?? false}
                disabled={
                  dialog.status === "active" && !dialog.user.email_verified
                }
                onClick={() =>
                  void setAccess(dialog.user, dialog.status, reason.trim())
                }
              >
                {dialog.status === "active" ? (
                  <Check className="size-3.5" aria-hidden="true" />
                ) : dialog.status === "suspended" ? (
                  <UserX className="size-3.5" aria-hidden="true" />
                ) : (
                  <XCircle className="size-3.5" aria-hidden="true" />
                )}
                {dialog.status === "active"
                  ? "Approve"
                  : dialog.status === "suspended"
                    ? "Suspend"
                    : "Decline"}
              </ModalButton>
            </>
          ) : null
        }
      >
        {dialog ? (
          <div className="flex flex-col gap-2.5">
            <p className="text-[11px] leading-[1.55] text-muted">
              {dialog.status === "active"
                ? "The student will immediately be able to link PESU Academy, sync attendance and receive emails."
                : dialog.status === "suspended"
                  ? revokeSessions
                    ? "Access is cut off immediately and every current session is revoked. They can sign in again to see the reason."
                    : "Access is cut off on their next request. Their cached data stays intact."
                  : revokeSessions
                    ? "The request will be declined and every current session is revoked. They can sign in again to see the decision."
                    : "The request will be declined. They can still sign in to see the decision."}
            </p>
            {dialog.status === "active" && !dialog.user.email_verified ? (
              <div className="rounded-[10px] border border-warning-border bg-warning-bg px-3 py-2.5 text-[11px] leading-[1.45] text-amber">
                This student has not verified their email. Approval is blocked
                until they open the verification link.
              </div>
            ) : null}
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-medium leading-[14px] text-muted">
                {dialog.status === "active"
                  ? "Welcome message (optional, shown to the user)"
                  : "Reason (optional, shown to the user)"}
              </span>
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={2}
                maxLength={500}
                placeholder={
                  dialog.status === "active"
                    ? "e.g. Welcome to PESU Pulse! Ping me if you need help linking your PESU account."
                    : "e.g. verified with class advisor"
                }
                className="min-h-[54px] w-full resize-none rounded-[8px] border border-line bg-elevated px-3 py-2 text-[12px] leading-5 text-ink outline-none placeholder:text-dim focus:border-lime/60"
              />
              <span className="text-[10px] leading-[14px] text-dim">
                {dialog.status === "active"
                  ? "Shown as a toast after approval and included in the approval email. Recorded in the audit log either way."
                  : "Recorded in the audit log either way."}
              </span>
            </label>
            {dialog.status !== "active" ? (
              <label className="flex items-start gap-2.5 rounded-[10px] border border-line bg-elevated px-3 py-2.5">
                <input
                  type="checkbox"
                  checked={revokeSessions}
                  onChange={(event) => setRevokeSessions(event.target.checked)}
                  className="peer sr-only"
                />
                <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-transparent transition peer-checked:border-lime peer-checked:bg-lime peer-checked:text-on-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-lime">
                  <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold leading-4 text-ink">
                    Sign out all devices now
                  </span>
                  <span className="mt-0.5 block text-[10px] leading-[14px] text-dim">
                    Recommended when suspending or declining an account. They
                    can sign in again to see this decision.
                  </span>
                </span>
              </label>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(deleteDialog)}
        onClose={() => setDeleteDialog(null)}
        title="Delete account"
        subtitle={deleteDialog?.email}
        icon={UserX}
        tone="danger"
        footer={
          deleteDialog ? (
            <>
              <ModalButton
                variant="ghost"
                onClick={() => setDeleteDialog(null)}
                disabled={busy === `${deleteDialog.id}:delete`}
              >
                Cancel
              </ModalButton>
              <ModalButton
                variant="danger"
                loading={busy === `${deleteDialog.id}:delete`}
                disabled={!deleteReason.trim()}
                onClick={() => void deleteAccount()}
              >
                <Trash2 className="size-3.5" aria-hidden="true" /> Delete
                account
              </ModalButton>
            </>
          ) : null
        }
      >
        {deleteDialog ? (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-start gap-2 rounded-[10px] border border-danger/30 bg-danger/[0.05] px-3 py-2.5">
              <TriangleAlert
                className="mt-px size-3.5 shrink-0 text-danger"
                aria-hidden="true"
              />
              <p className="text-[11px] leading-[1.45] text-muted">
                This permanently deletes{" "}
                <span className="font-medium text-ink">
                  {deleteDialog.display_name || deleteDialog.email}
                </span>
                , including linked PESU credentials, sessions, approval status,
                email verification records and saved student data. This cannot
                be undone. The email can register again later as a new pending,
                unverified account.
              </p>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-medium leading-[14px] text-muted">
                Reason (required)
              </span>
              <textarea
                value={deleteReason}
                onChange={(event) => setDeleteReason(event.target.value)}
                rows={2}
                maxLength={500}
                placeholder="e.g. duplicate account requested by student"
                className="min-h-[54px] w-full resize-none rounded-[8px] border border-line bg-elevated px-3 py-2 text-[12px] leading-5 text-ink outline-none placeholder:text-dim focus:border-lime/60"
              />
              <span className="text-[10px] leading-[14px] text-dim">
                Recorded in the tamper-evident audit log.
              </span>
            </label>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(roleDialog)}
        onClose={() => setRoleDialog(null)}
        title="Manage staff roles"
        subtitle={roleDialog?.email}
        icon={UserCog}
        tone="sky"
        footer={
          roleDialog ? (
            <>
              <ModalButton
                variant="ghost"
                onClick={() => setRoleDialog(null)}
                disabled={busy === `${roleDialog.id}:roles`}
              >
                Cancel
              </ModalButton>
              <ModalButton
                variant="primary"
                loading={busy === `${roleDialog.id}:roles`}
                disabled={!roleReason.trim()}
                onClick={() => void saveRoles()}
              >
                <Check className="size-3.5" aria-hidden="true" /> Save roles
              </ModalButton>
            </>
          ) : null
        }
      >
        {roleDialog ? (
          <div className="flex flex-col gap-2.5">
            <p className="text-[11px] leading-[1.55] text-muted">
              Pick any combination of roles. Permissions are the union of all
              selected roles. Saving revokes this account&apos;s sessions so the
              new permissions apply immediately.
            </p>
            <div className="flex flex-col gap-1.5">
              {(rolesApi.data?.roles ?? []).map((role) => {
                const selected = roleSelection.includes(role.key);
                return (
                  <label
                    key={role.key}
                    className={cx(
                      "flex items-start gap-2.5 rounded-[10px] border px-3 py-2.5 transition",
                      selected
                        ? "border-lime/35 bg-lime/[0.04]"
                        : "border-line bg-elevated/40 hover:bg-elevated",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleRole(role.key)}
                      className="peer sr-only"
                    />
                    <span
                      className={cx(
                        "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border transition peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-lime",
                        selected
                          ? "border-lime bg-lime text-on-primary"
                          : "border-line bg-surface text-transparent",
                      )}
                    >
                      <Check
                        className="size-3"
                        strokeWidth={3}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[11px] font-semibold leading-4 text-ink">
                        {role.label}
                      </span>
                      <span className="mt-0.5 block text-[10px] leading-[14px] text-dim">
                        {role.description}
                      </span>
                    </span>
                  </label>
                );
              })}
              {rolesApi.loading && !rolesApi.data ? (
                <Skeleton className="h-12 w-full" />
              ) : null}
            </div>
            {roleSelection.length === 0 ? (
              <p className="rounded-[10px] border border-warning-border bg-warning-bg px-3 py-2 text-[11px] leading-[1.45] text-amber">
                With no roles selected this account becomes a normal student.
              </p>
            ) : null}
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-medium leading-[14px] text-muted">
                Reason (required)
              </span>
              <textarea
                value={roleReason}
                onChange={(event) => setRoleReason(event.target.value)}
                rows={2}
                maxLength={500}
                placeholder="e.g. elected club editor for this semester"
                className="min-h-[54px] w-full resize-none rounded-[8px] border border-line bg-elevated px-3 py-2 text-[12px] leading-5 text-ink outline-none placeholder:text-dim focus:border-lime/60"
              />
              <span className="text-[10px] leading-[14px] text-dim">
                Recorded in the tamper-evident audit log.
              </span>
            </label>
          </div>
        ) : null}
      </Modal>

      <p className="text-[11px] text-dim">
        Signed in as {user.email} ({user.role_labels?.join(" + ") || "Staff"}).
        Staff actions cannot target your own account, and the audit log cannot
        be edited from the app.
      </p>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  tone,
  active,
  onClick,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  tone: "amber" | "lime" | "danger" | "sky";
  active: boolean;
  onClick: () => void;
}) {
  const colours = {
    amber: "text-amber border-amber/25 bg-amber/5",
    lime: "text-lime border-lime/25 bg-lime/5",
    danger: "text-danger border-danger/25 bg-danger/5",
    sky: "text-sky border-sky/25 bg-sky/5",
  }[tone];

  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "rounded-xl border px-4 py-3 text-left transition hover:brightness-110",
        active ? "border-ink/30 ring-1 ring-ink/20" : "border-line",
        "bg-surface",
      )}
    >
      <span className={cx("inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider", colours.split(" ")[0])}>
        {icon}
        {label}
      </span>
      <p className="mt-1 font-mono text-2xl font-semibold text-ink">{value}</p>
    </button>
  );
}
