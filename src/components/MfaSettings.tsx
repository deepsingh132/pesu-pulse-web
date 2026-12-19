import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";

import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";
import { ApiError, api } from "../lib/api";
import { Badge, Button, Card, CardHeader, Field, Input, Modal, ModalButton } from "./ui";

interface MfaSetup {
  secret: string;
  otpauth_uri: string;
  qr_svg: string;
  issuer: string;
  account: string;
}

export function MfaSettings() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [setup, setSetup] = useState<MfaSetup | null>(null);
  const [recovery, setRecovery] = useState<string[] | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [regenOpen, setRegenOpen] = useState(false);
  const [regenCode, setRegenCode] = useState("");
  const [regenBusy, setRegenBusy] = useState(false);

  if (!user) return null;

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.push(`${label} copied.`, "success");
    } catch {
      toast.push("Could not copy. Select it manually.", "error");
    }
  }

  function downloadRecovery() {
    if (!recovery) return;
    const text = [
      "PESU Pulse recovery codes",
      `Account: ${user?.email ?? ""}`,
      "Each code works once. Keep this file private.",
      "",
      ...recovery,
      "",
    ].join("\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "pesu-pulse-recovery-codes.txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function startSetup() {
    setBusy("setup");
    try {
      const data = await api.post<MfaSetup>("/auth/mfa/setup");
      setSetup(data);
      setRecovery(null);
      setCode("");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not start MFA setup.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function enable(event: React.FormEvent) {
    event.preventDefault();
    setBusy("enable");
    try {
      const data = await api.post<{ recovery_codes: string[] }>(
        "/auth/mfa/enable",
        { code: code.trim() },
      );
      setSetup(null);
      setRecovery(data.recovery_codes);
      setRegenOpen(false);
      setCode("");
      await refresh();
      toast.push("Two-factor authentication enabled.", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "That code was not accepted.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  async function regenerate(event: React.FormEvent) {
    event.preventDefault();
    setRegenBusy(true);
    try {
      const data = await api.post<{ recovery_codes: string[] }>(
        "/auth/mfa/recovery-codes",
        { code: regenCode.trim() },
      );
      setRecovery(data.recovery_codes);
      setRegenOpen(false);
      setRegenCode("");
      toast.push("New recovery codes generated.", "success");
    } catch (err) {
      toast.push(
        err instanceof ApiError
          ? err.message
          : "Could not generate new recovery codes.",
        "error",
      );
    } finally {
      setRegenBusy(false);
    }
  }

  async function disable(event: React.FormEvent) {
    event.preventDefault();
    setBusy("disable");
    try {
      await api.post("/auth/mfa/disable", {
        password,
        code: code.trim(),
      });
      setPassword("");
      setCode("");
      await refresh();
      toast.push("Two-factor authentication disabled.", "info");
    } catch (err) {
      toast.push(
        err instanceof ApiError ? err.message : "Could not disable MFA.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <Card>
        <CardHeader
          title="Two-factor authentication"
          subtitle="Protect your account with an authenticator app"
          icon={<ShieldCheck className="size-4" />}
          action={
            <Badge tone={user.mfa_enabled ? "lime" : "muted"}>
              {user.mfa_enabled ? "Enabled" : "Off"}
            </Badge>
          }
        />
        <div className="space-y-4 p-5 text-xs leading-relaxed text-muted">
          {user.mfa_enabled ? (
            <>
              <p className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-lime" />
                <span>
                  Sign-in requires a 6-digit authenticator code. Sensitive admin
                  actions also ask for a fresh code.
                </span>
              </p>

              <div className="rounded-xl border border-line bg-elevated/30 p-3">
                <p className="text-[11px] font-medium text-ink">
                  Recovery codes
                </p>
                <p className="mt-1 text-[11px] text-dim">
                  If you lose your authenticator, a recovery code gets you back
                  in. Generating a new set invalidates every old code.
                </p>
                {regenOpen ? (
                  <form onSubmit={regenerate} className="mt-3 space-y-2">
                    <Field label="Authenticator or recovery code">
                      <Input
                        value={regenCode}
                        onChange={(event) => setRegenCode(event.target.value)}
                        autoComplete="one-time-code"
                        inputMode="numeric"
                        placeholder="123456"
                        autoFocus
                        required
                      />
                    </Field>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="submit"
                        size="sm"
                        loading={regenBusy}
                      >
                        Generate new codes
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setRegenOpen(false);
                          setRegenCode("");
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="mt-2"
                    onClick={() => setRegenOpen(true)}
                  >
                    <RefreshCw className="size-3.5" /> Regenerate recovery codes
                  </Button>
                )}
              </div>

              <form
                onSubmit={disable}
                className="space-y-3 rounded-xl border border-line bg-elevated/30 p-3"
              >
                <p className="text-[11px] font-medium text-ink">
                  Turn off two-factor authentication
                </p>
                <Field label="Current password">
                  <Input
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    required
                  />
                </Field>
                <Field label="Authenticator or recovery code">
                  <Input
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    placeholder="123456"
                    required
                  />
                </Field>
                <Button
                  type="submit"
                  size="sm"
                  variant="danger"
                  loading={busy === "disable"}
                >
                  Disable MFA
                </Button>
              </form>
            </>
          ) : setup ? (
            <>
              <p>
                Scan this QR code with Google Authenticator, Authy, 1Password or
                another TOTP app, then enter the 6-digit code.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <img
                  src={setup.qr_svg}
                  alt="Authenticator setup QR code"
                  className="size-40 rounded-xl bg-white p-2"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-dim">
                    Manual setup key
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate rounded-lg border border-line bg-elevated px-2.5 py-2 font-mono text-[11px] text-ink">
                      {setup.secret}
                    </code>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => void copy(setup.secret, "Setup key")}
                    >
                      <Copy className="size-3.5" />
                    </Button>
                  </div>
                  <p className="break-all text-[10px] text-dim">
                    {setup.issuer} · {setup.account}
                  </p>
                </div>
              </div>
              <form onSubmit={enable} className="space-y-3">
                <Field label="6-digit code">
                  <Input
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    placeholder="123456"
                    autoFocus
                    required
                  />
                </Field>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" size="sm" loading={busy === "enable"}>
                    <KeyRound className="size-3.5" /> Enable MFA
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setSetup(null);
                      setCode("");
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </>
          ) : (
            <>
              <p className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-lime" />
                <span>
                  Add a second factor so a stolen password is not enough to sign
                  in. Admins must enable MFA before using the admin console.
                </span>
              </p>
              <Button
                size="sm"
                onClick={() => void startSetup()}
                loading={busy === "setup"}
              >
                <KeyRound className="size-3.5" /> Set up authenticator
              </Button>
            </>
          )}
        </div>
      </Card>

      <Modal
        open={Boolean(recovery)}
        onClose={() =>
          toast.push(
            "Download or copy the codes, then click “I saved them”.",
            "info",
          )
        }
        title="Save your recovery codes"
        subtitle="These codes are shown once. Each one works once."
        icon={ShieldCheck}
        tone="amber"
        footer={
          <>
            <ModalButton
              type="button"
              variant="secondary"
              onClick={downloadRecovery}
              className="sm:mr-auto"
            >
              <Download className="size-3.5" aria-hidden="true" /> Download .txt
            </ModalButton>
            <ModalButton
              type="button"
              variant="secondary"
              onClick={() =>
                void copy((recovery ?? []).join("\n"), "Recovery codes")
              }
            >
              <Copy className="size-3.5" aria-hidden="true" /> Copy all
            </ModalButton>
            <ModalButton
              type="button"
              variant="primary"
              onClick={() => setRecovery(null)}
            >
              <Check className="size-3.5" aria-hidden="true" /> I saved them
            </ModalButton>
          </>
        }
      >
        <div className="flex flex-col gap-2.5">
          <div className="flex items-start gap-2 rounded-[10px] border border-warning-border bg-warning-bg px-3 py-2.5">
            <AlertTriangle
              className="mt-px size-3.5 shrink-0 text-amber"
              aria-hidden="true"
            />
            <p className="text-[11px] leading-[1.45] text-muted">
              Store these somewhere safe. If you lose your authenticator, a
              recovery code is the only way back in.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 rounded-[10px] border border-line bg-elevated/40 p-2.5">
            {recovery?.map((item) => (
              <span
                key={item}
                className="flex h-[30px] items-center justify-center rounded-[8px] border border-line bg-elevated px-2 font-mono text-[11px] text-ink"
              >
                {item}
              </span>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 text-[10px] leading-[14px] text-dim">
            <span>{recovery?.length ?? 0} codes remaining</span>
            <span>Each code works once</span>
          </div>
        </div>
      </Modal>
    </>
  );
}
