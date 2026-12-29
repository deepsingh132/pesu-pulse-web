import { CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type ToastKind = "success" | "error" | "info";
interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

interface ToastValue {
  push: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastValue | null>(null);
const MAX_TOASTS = 3;
let counter = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const push = useCallback((message: string, kind: ToastKind = "info") => {
    const id = ++counter;
    setItems((current) => {
      const next = [...current, { id, message, kind }];
      return next.length > MAX_TOASTS ? next.slice(-MAX_TOASTS) : next;
    });
    window.setTimeout(() => {
      setItems((current) => current.filter((item) => item.id !== id));
    }, 5200);
  }, []);

  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-relevant="additions"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-[120] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:left-auto sm:right-6 sm:items-end"
      >
        {items.map((item) => (
          <div
            key={item.id}
            role={item.kind === "error" ? "alert" : "status"}
            className="rise pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-line bg-elevated/95 px-4 py-3 shadow-2xl backdrop-blur"
          >
            {item.kind === "success" ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-lime" />
            ) : item.kind === "error" ? (
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-danger" />
            ) : (
              <Info className="mt-0.5 size-4 shrink-0 text-sky" />
            )}
            <p className="flex-1 text-sm leading-snug text-ink">{item.message}</p>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() =>
                setItems((current) => current.filter((i) => i.id !== item.id))
              }
              className="tap-target -m-2 flex items-center justify-center rounded-md text-dim transition hover:text-ink"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}
