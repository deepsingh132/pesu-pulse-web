import { Moon, Sun } from "lucide-react";

import { useTheme } from "../lib/theme";

export function ThemeToggleButton({ className = "" }: { className?: string }) {
  const { resolved, mode, toggle } = useTheme();
  const next = resolved === "light" ? "dark" : "light";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${next} mode`}
      data-tooltip={`${resolved === "light" ? "Light" : "Dark"} mode${
        mode === "system" ? " (system)" : ""
      } — switch to ${next}`}
      className={
        "tap-target flex items-center justify-center rounded-full border border-line text-muted transition hover:bg-elevated hover:text-ink " +
        className
      }
    >
      {resolved === "light" ? (
        <Sun className="size-4" aria-hidden="true" />
      ) : (
        <Moon className="size-4" aria-hidden="true" />
      )}
    </button>
  );
}
