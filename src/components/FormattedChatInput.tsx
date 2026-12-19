import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type RefObject,
} from "react";

import { ChatText } from "./ChatText";

const MAX_COMPOSER_HEIGHT = 112;

export function FormattedChatInput({
  value,
  onValueChange,
  onKeyDown,
  textareaRef,
  placeholder,
  ariaLabel,
  maxLength = 2000,
}: {
  value: string;
  onValueChange: (value: string) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  placeholder: string;
  ariaLabel: string;
  maxLength?: number;
}) {
  const mirrorRef = useRef<HTMLDivElement | null>(null);
  const lastWidthRef = useRef(0);

  const fitTextarea = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    if (!textarea.value) {
      // Let rows={1}/min-height size an empty composer. Measuring scrollHeight
      // here would count wrapped placeholder text and leave the box oversized.
      textarea.style.height = "";
    } else {
      textarea.style.height = "auto";
      const next = Math.min(textarea.scrollHeight, MAX_COMPOSER_HEIGHT);
      textarea.style.height = `${next}px`;
    }
    if (mirrorRef.current) {
      mirrorRef.current.scrollTop = textarea.scrollTop;
    }
  }, [textareaRef]);

  useLayoutEffect(() => {
    fitTextarea();
  }, [fitTextarea, value]);

  // Re-wrap the composer when the viewport/devtools/scrollbar changes its width.
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        fitTextarea();
      });
    };
    lastWidthRef.current = textarea.clientWidth;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? textarea.clientWidth;
      if (Math.abs(width - lastWidthRef.current) < 0.5) return;
      lastWidthRef.current = width;
      schedule();
    });
    observer.observe(textarea);
    window.addEventListener("resize", schedule);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [fitTextarea, textareaRef]);

  return (
    <div className="relative min-h-10 min-w-0 flex-1 rounded-xl border border-line bg-elevated focus-within:ring-2 focus-within:ring-lime/50">
      <div
        ref={mirrorRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl px-3 py-2.5 text-sm text-ink"
      >
        {value ? (
          <ChatText
            body={value}
            showMarkers
            className="text-sm leading-5"
          />
        ) : null}
      </div>
      <textarea
        ref={textareaRef}
        aria-label={ariaLabel}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={onKeyDown}
        onScroll={(event) => {
          if (mirrorRef.current) {
            mirrorRef.current.scrollTop = event.currentTarget.scrollTop;
          }
        }}
        rows={1}
        maxLength={maxLength}
        placeholder={placeholder}
        style={{ caretColor: "var(--color-ink)" }}
        className="chat-input-scroll relative z-10 block min-h-10 w-full resize-none bg-transparent px-3 py-2.5 text-sm leading-5 text-transparent placeholder:text-dim focus:outline-none focus-visible:outline-none"
      />
    </div>
  );
}
