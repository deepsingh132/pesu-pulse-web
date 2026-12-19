import { Activity, CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { useAuth } from "../context/Auth";
import { ApiError, api } from "../lib/api";

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get("token") ?? "").trim();
  const { refresh } = useAuth();
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setState("error");
      setMessage("This verification link is missing its token.");
      return;
    }
    let cancelled = false;
    void api
      .post<{ email: string }>("/auth/verify-email", { token })
      .then(async (data) => {
        if (cancelled) return;
        setState("ok");
        setMessage(data.email);
        await refresh();
      })
      .catch((err) => {
        if (cancelled) return;
        setState("error");
        setMessage(
          err instanceof ApiError
            ? err.message
            : "This verification link could not be used.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [token, refresh]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-lime text-on-primary">
            <Activity className="size-5" strokeWidth={2.5} />
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-semibold">PESU Pulse</span>
            <span className="block text-[10px] uppercase tracking-[0.18em] text-dim">
              your class, in sync
            </span>
          </span>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-6">
          {state === "loading" ? (
            <div className="flex items-center gap-3 text-sm text-muted">
              <Loader2 className="size-5 animate-spin text-lime" />
              Verifying your email…
            </div>
          ) : state === "ok" ? (
            <>
              <span className="flex size-11 items-center justify-center rounded-xl border border-lime/25 bg-lime/10 text-lime">
                <CheckCircle2 className="size-5" />
              </span>
              <h1 className="mt-4 text-xl font-semibold tracking-tight">
                Email verified
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {message} is confirmed. Sign in to continue. If you are waiting
                for approval, the admin can now approve your account.
              </p>
            </>
          ) : (
            <>
              <span className="flex size-11 items-center justify-center rounded-xl border border-danger/25 bg-danger/10 text-danger">
                <XCircle className="size-5" />
              </span>
              <h1 className="mt-4 text-xl font-semibold tracking-tight">
                Verification failed
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted">{message}</p>
              <p className="mt-2 text-xs leading-relaxed text-dim">
                Sign in and use “Resend verification email” to get a fresh link.
              </p>
            </>
          )}

          <Link
            to="/login"
            className="mt-6 inline-flex rounded-lg bg-lime px-4 py-2 text-sm font-semibold text-on-primary"
          >
            Go to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
