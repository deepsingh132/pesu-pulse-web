import { LogOut, Monitor, ShieldOff, Smartphone } from "lucide-react";
import { useState } from "react";

import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { relativeTime, shortDate } from "../lib/format";
import type { AuthSession, AuthSessionsPayload } from "../lib/types";
import { useApi } from "../lib/useApi";
import { Badge, Button, Card, CardHeader, EmptyState, Skeleton } from "./ui";
import { confirmDialog } from "./controls";

function deviceLabel(session: AuthSession): string {
  if (session.current) return "This device";
  const ua = session.user_agent;
  if (!ua) return "Unknown device";
  if (/okhttp|pesu pulse android|dalvik/i.test(ua)) return "Android app";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Firefox\//.test(ua)
          ? "Firefox"
          : /Safari\//.test(ua)
            ? "Safari"
            : "Browser";
  const os = /Android/i.test(ua)
    ? "Android"
    : /iPhone|iPad|iPod/i.test(ua)
      ? "iOS"
      : /Windows/i.test(ua)
        ? "Windows"
        : /Mac OS|Macintosh/i.test(ua)
          ? "macOS"
          : /Linux/i.test(ua)
            ? "Linux"
            : "";
  return os ? `${browser} on ${os}` : browser;
}

function DeviceIcon({ session }: { session: AuthSession }) {
  const mobile = /Android|iPhone|iPad|iPod|okhttp|Mobile/i.test(
    session.user_agent,
  );
  const Icon = mobile ? Smartphone : Monitor;
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-elevated text-muted">
      <Icon className="size-4" />
    </span>
  );
}

export function ActiveSessions() {
  const { data, loading, error, refetch } = useApi<AuthSessionsPayload>(
    "/auth/sessions",
  );
  const { logoutEverywhere } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  const sessions = data?.sessions ?? [];
  const others = sessions.filter((session) => !session.current);

  async function revoke(session: AuthSession) {
    const confirmed = await confirmDialog({
      title: `Sign out ${deviceLabel(session)}?`,
      subtitle: "That device will need to sign in again.",
      icon: LogOut,
      tone: "amber",
      confirmLabel: "Sign out device",
    });
    if (!confirmed) return;
    setBusy(session.id);
    try {
      await api.post(`/auth/sessions/${encodeURIComponent(session.id)}/revoke`);
      toast.push("Device signed out", "success");
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not sign out", "error");
    } finally {
      setBusy(null);
    }
  }

  async function revokeOthers() {
    const count = `${others.length} other device${others.length === 1 ? "" : "s"}`;
    const confirmed = await confirmDialog({
      title: `Sign out ${count}?`,
      subtitle: "This device stays signed in.",
      icon: LogOut,
      tone: "amber",
      confirmLabel: "Sign out others",
    });
    if (!confirmed) return;
    setBusy("others");
    try {
      const result = await api.post<{ revoked: number }>(
        "/auth/sessions/revoke-others",
      );
      toast.push(
        `Signed out ${result?.revoked ?? others.length} other device${(result?.revoked ?? others.length) === 1 ? "" : "s"}`,
        "success",
      );
      await refetch(true);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not sign out", "error");
    } finally {
      setBusy(null);
    }
  }

  async function signOutEverywhere() {
    const confirmed = await confirmDialog({
      title: "Sign out every device?",
      subtitle: "Including this one.",
      callout: {
        title: "You will need to sign in again.",
        body: "Every active session is revoked immediately, including this browser and the Android app.",
        tone: "danger",
      },
      icon: ShieldOff,
      tone: "danger",
      confirmVariant: "danger",
      confirmLabel: "Sign out everywhere",
    });
    if (!confirmed) return;
    setBusy("all");
    try {
      await logoutEverywhere();
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not sign out everywhere",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <CardHeader
        title="Active sessions"
        subtitle="Devices signed in to your account"
        icon={<Monitor className="size-4" />}
        action={
          <Badge tone="muted">
            {sessions.length} active
          </Badge>
        }
      />
      {loading && !data ? (
        <div className="space-y-3 p-5">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : error && !data ? (
        <EmptyState
          title="Could not load sessions"
          body={error}
          action={<Button onClick={() => void refetch()}>Retry</Button>}
        />
      ) : (
        <>
          <div className="divide-y divide-line/60">
            {sessions.map((session) => (
              <div
                key={session.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <DeviceIcon session={session} />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                      <span className="truncate">{deviceLabel(session)}</span>
                      {session.current ? (
                        <Badge tone="lime">Current</Badge>
                      ) : null}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-dim">
                      Last active {relativeTime(session.last_seen_at)} ·{" "}
                      expires {shortDate(session.expires_at)}
                    </p>
                  </div>
                </div>
                {session.current ? (
                  <span className="text-[11px] text-dim">You are here</span>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    loading={busy === session.id}
                    onClick={() => void revoke(session)}
                  >
                    Sign out
                  </Button>
                )}
              </div>
            ))}
            {!sessions.length ? (
              <EmptyState
                title="No active sessions"
                body="Sign in on a device to see it here."
              />
            ) : null}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 px-5 py-3.5">
            <Button
              variant="secondary"
              size="sm"
              disabled={!others.length || busy !== null}
              loading={busy === "others"}
              onClick={() => void revokeOthers()}
            >
              <LogOut className="size-3.5" /> Sign out other devices
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={busy !== null}
              loading={busy === "all"}
              onClick={() => void signOutEverywhere()}
            >
              <ShieldOff className="size-3.5" /> Sign out everywhere
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
