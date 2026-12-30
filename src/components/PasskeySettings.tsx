import { Fingerprint, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";
import { relativeTime, shortDate } from "../lib/format";
import {
  createPasskey,
  isPasskeySupported,
  passkeyErrorMessage,
  removePasskey,
} from "../lib/passkeys";
import type { PasskeyInfo, PasskeysPayload } from "../lib/types";
import { useApi } from "../lib/useApi";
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
} from "./ui";

export function PasskeySettings() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, loading, error, refetch } = useApi<PasskeysPayload>(
    "/auth/passkeys",
  );
  const [label, setLabel] = useState("This device");
  const [password, setPassword] = useState("");
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<PasskeyInfo | null>(null);
  const [removePassword, setRemovePassword] = useState("");
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const supported = isPasskeySupported();
  const passkeys = data?.passkeys ?? [];

  if (!user) return null;

  async function addPasskey(event: React.FormEvent) {
    event.preventDefault();
    if (!password) return;
    setAdding(true);
    setAddError(null);
    try {
      await createPasskey(label.trim(), password);
      setPassword("");
      setLabel("This device");
      await refetch(true);
      toast.push("Passkey added.", "success");
    } catch (err) {
      setAddError(passkeyErrorMessage(err));
    } finally {
      setAdding(false);
    }
  }

  async function confirmRemove(event: React.FormEvent) {
    event.preventDefault();
    if (!removeTarget || !removePassword) return;
    setRemoving(true);
    setRemoveError(null);
    try {
      await removePasskey(removeTarget.id, removePassword);
      setRemoveTarget(null);
      setRemovePassword("");
      await refetch(true);
      toast.push("Passkey removed.", "success");
    } catch (err) {
      setRemoveError(passkeyErrorMessage(err));
    } finally {
      setRemoving(false);
    }
  }

  return (
    <>
      <Card>
        <CardHeader
          title="Passkeys"
          subtitle="Sign in with fingerprint, face or device unlock"
          icon={<Fingerprint className="size-4" />}
          action={
            <Badge tone={passkeys.length ? "lime" : "muted"}>
              {passkeys.length ? `${passkeys.length} saved` : "None yet"}
            </Badge>
          }
        />
        <div className="space-y-4 p-5 text-xs leading-relaxed text-muted">
          <p>
            Passkeys replace your password on this device. Your fingerprint or
            face never leaves your device; PESU Pulse only stores a public key.
            Passkey sign-in skips the authenticator code at login, while staff
            console actions still require TOTP.
          </p>

          {loading && !data ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : error && !data ? (
            <EmptyState
              title="Could not load passkeys"
              body={error}
              action={<Button onClick={() => void refetch()}>Retry</Button>}
            />
          ) : passkeys.length ? (
            <div className="divide-y divide-line/60 rounded-xl border border-line bg-elevated/30">
              {passkeys.map((passkey) => (
                <div
                  key={passkey.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-[12px] font-medium text-ink">
                      <span className="truncate">{passkey.label}</span>
                      <Badge tone={passkey.synced ? "lime" : "muted"}>
                        {passkey.synced ? "Synced" : "This device"}
                      </Badge>
                    </p>
                    <p className="mt-0.5 text-[10px] text-dim">
                      Added {shortDate(passkey.created_at)} · Last used{" "}
                      {relativeTime(passkey.last_used_at)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setRemoveTarget(passkey);
                      setRemovePassword("");
                      setRemoveError(null);
                    }}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" /> Remove
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-line bg-elevated/30 px-3 py-3 text-[11px] text-dim">
              No passkeys yet. Add one below after your next sign-in.
            </p>
          )}

          {supported ? (
            <form
              onSubmit={addPasskey}
              className="space-y-3 rounded-xl border border-line bg-elevated/30 p-3"
            >
              <p className="text-[11px] font-medium text-ink">Add a passkey</p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <Field label="Passkey name">
                  <Input
                    value={label}
                    onChange={(event) => setLabel(event.target.value)}
                    placeholder="This device"
                    maxLength={80}
                  />
                </Field>
                <Field
                  label="Current password"
                  hint={
                    user.is_staff
                      ? "Staff also need a recent authenticator step-up."
                      : undefined
                  }
                >
                  <Input
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    required
                  />
                </Field>
              </div>
              {addError ? (
                <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[11px] text-danger">
                  {addError}
                </p>
              ) : null}
              <Button
                type="submit"
                size="sm"
                loading={adding}
                disabled={!password || !label.trim()}
              >
                <Plus className="size-3.5" aria-hidden="true" /> Add passkey
              </Button>
              <p className="text-[10px] leading-4 text-dim">
                After clicking, your browser or device will ask for fingerprint,
                face or screen unlock.
              </p>
            </form>
          ) : (
            <p className="rounded-xl border border-line bg-elevated/30 px-3 py-3 text-[11px] text-dim">
              Passkeys are not available in this browser. Open PESU Pulse in a
              modern browser over HTTPS to add one.
            </p>
          )}
        </div>
      </Card>

      <Modal
        open={Boolean(removeTarget)}
        onClose={() => {
          setRemoveTarget(null);
          setRemovePassword("");
          setRemoveError(null);
        }}
        title="Remove passkey?"
        subtitle={
          removeTarget
            ? `“${removeTarget.label}” will no longer be able to sign in.`
            : undefined
        }
        icon={Fingerprint}
        tone="danger"
        footer={
          <>
            <ModalButton
              type="button"
              variant="secondary"
              onClick={() => {
                setRemoveTarget(null);
                setRemovePassword("");
                setRemoveError(null);
              }}
            >
              Cancel
            </ModalButton>
            <ModalButton
              type="submit"
              form="passkey-remove-form"
              variant="danger"
              loading={removing}
              disabled={!removePassword}
            >
              Remove passkey
            </ModalButton>
          </>
        }
      >
        <form
          id="passkey-remove-form"
          onSubmit={confirmRemove}
          className="space-y-3"
        >
          <Field
            label="Current password"
            hint={
              user.is_staff
                ? "Staff also need a recent authenticator step-up."
                : undefined
            }
          >
            <Input
              type="password"
              value={removePassword}
              onChange={(event) => setRemovePassword(event.target.value)}
              autoComplete="current-password"
              placeholder="••••••••"
              required
            />
          </Field>
          {removeError ? (
            <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[11px] text-danger">
              {removeError}
            </p>
          ) : null}
        </form>
      </Modal>
    </>
  );
}
