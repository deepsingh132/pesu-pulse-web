import { Copy, QrCode, RefreshCw, Share2 } from "lucide-react";
import { useState } from "react";
import QRCode from "react-qr-code";

import { Badge, Button, Card, CardHeader, Skeleton } from "./ui";
import { confirmDialog } from "./controls";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import type { PersonalInvitePayload } from "../lib/types";
import { useApi } from "../lib/useApi";

export function InviteCard() {
  const toast = useToast();
  const inviteApi = useApi<PersonalInvitePayload>("/invites/me");
  const [busy, setBusy] = useState(false);

  async function copyText(value: string, message: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.push(message, "success");
    } catch {
      toast.push("Could not copy — select it manually.", "error");
    }
  }

  async function shareInvite() {
    const data = inviteApi.data;
    if (!data) return;
    // Keep the URL in exactly one place. Passing both `text` (which already
    // contains the link) and `url` makes Chrome surface both to WhatsApp, so
    // WhatsApp inserts the link twice.
    const text = `Join me on PESU Pulse: ${data.share_url}`;
    const bridge = (
      window as unknown as {
        PulseAndroid?: { share?: (value: string) => void };
      }
    ).PulseAndroid;
    if (bridge?.share) {
      bridge.share(text);
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({
          title: "PESU Pulse invite",
          text,
        });
        return;
      } catch (err) {
        // A cancelled share is not a failure; do not silently copy instead.
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    await copyText(data.share_url, "Invite link copied.");
  }

  async function regenerate() {
    const confirmed = await confirmDialog({
      title: "Generate a new QR?",
      subtitle: "Your current invite QR and link will stop working.",
      callout: {
        title: "The old invite link will stop working.",
        body: "Anyone who has not joined yet will need the new code or link.",
        tone: "amber",
      },
      icon: RefreshCw,
      tone: "amber",
      confirmLabel: "Generate new QR",
    });
    if (!confirmed) return;
    setBusy(true);
    try {
      await api.post("/invites/me/regenerate");
      await inviteApi.refetch(true);
      toast.push("New invite QR generated.", "success");
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : "Could not regenerate.", "error");
    } finally {
      setBusy(false);
    }
  }

  const data = inviteApi.data;
  const status = data?.invite.status;

  return (
    <Card>
      <CardHeader
        title="Invite classmates"
        subtitle="Share your personal QR. They still need admin approval before using the app."
        icon={<QrCode className="size-4" />}
        action={
          data ? (
            <Badge
              tone={
                status === "active" ? "lime" : status === "revoked" ? "danger" : "amber"
              }
            >
              {status}
            </Badge>
          ) : null
        }
      />
      <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-[220px_1fr] md:items-start">
        <div className="flex justify-center md:justify-start">
          {inviteApi.loading && !data ? (
            <Skeleton className="size-[196px]" />
          ) : data && status !== "revoked" ? (
            <div className="inline-block rounded-2xl bg-white p-3 shadow-sm">
              <QRCode
                value={data.share_url}
                size={176}
                bgColor="#ffffff"
                fgColor="#07080a"
              />
            </div>
          ) : data ? (
            <div className="flex size-[196px] items-center justify-center rounded-2xl border border-danger/30 bg-danger/5 text-center text-xs text-danger">
              This QR was revoked.
            </div>
          ) : (
            <p className="text-xs text-danger">
              {inviteApi.error ?? "Could not load your invite."}
            </p>
          )}
        </div>

        <div className="min-w-0 space-y-3">
          {data ? (
            <>
              {status !== "revoked" ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-lg tracking-[0.2em] text-lime">
                      {data.invite.code}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        void copyText(data.invite.code, "Invite code copied.")
                      }
                    >
                      <Copy className="size-3.5" /> Copy code
                    </Button>
                  </div>

                  <div className="rounded-xl border border-line bg-elevated/40 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-dim">
                      Invite link
                    </p>
                    <p className="mt-1 truncate font-mono text-[11px] text-muted">
                      {data.share_url}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => void shareInvite()}>
                      <Share2 className="size-3.5" /> Share invite
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        void copyText(data.share_url, "Invite link copied.")
                      }
                    >
                      <Copy className="size-3.5" /> Copy link
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={busy}
                      onClick={() => void regenerate()}
                    >
                      <RefreshCw className="size-3.5" /> New QR
                    </Button>
                  </div>
                </>
              ) : null}

              <p className="text-[11px] leading-relaxed text-dim">
                {status === "revoked"
                  ? "This QR was revoked by an admin. Ask them to generate a new code if you need one."
                  : `${data.invite.used_count} of ${data.invite.max_uses} invites used. New accounts are created as pending until an admin approves them.`}
              </p>
            </>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
