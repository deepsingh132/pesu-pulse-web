import { Component, type ErrorInfo, type ReactNode } from "react";

/**
 * Last line of defence: a render crash should explain itself and offer a
 * concrete way out instead of leaving a blank dark screen.
 */
export class ErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("PESU Pulse render error", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <main
          role="alert"
          className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 text-center"
        >
          <h1 className="text-lg font-semibold text-ink">
            Something went wrong on this screen
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Your data is safe. Reload the app to try again. If this keeps
            happening, clear the site data or reinstall PESU Pulse.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-11 rounded-lg bg-lime px-4 text-sm font-semibold text-on-primary"
            >
              Reload app
            </button>
            <a
              href="/"
              className="min-h-11 rounded-lg border border-line px-4 py-2.5 text-sm text-ink"
            >
              Go to Today
            </a>
          </div>
          <p className="mt-4 break-words font-mono text-[10px] text-dim">
            {this.state.error.message}
          </p>
        </main>
      </div>
    );
  }
}
