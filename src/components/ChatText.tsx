import type { ReactNode } from "react";

type FormatTag = "strong" | "em" | "del";

const MARKERS: Record<string, FormatTag> = {
  "*": "strong",
  _: "em",
  "~": "del",
};

function linkify(text: string, mine: boolean, keyPrefix: string): ReactNode[] {
  if (!text) return [];
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return parts.map((part, index) => {
    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={`${keyPrefix}-link-${index}`}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className={mine ? "underline text-on-primary" : "text-sky underline"}
        >
          {part}
        </a>
      );
    }
    return part;
  });
}

function canOpenMarker(text: string, index: number, marker: string): boolean {
  if (text[index] !== marker) return false;
  if (index + 1 >= text.length || /\s/.test(text[index + 1])) return false;
  // Don't turn snake_case words into italic text.
  if (marker === "_" && index > 0 && /[A-Za-z0-9]/.test(text[index - 1])) {
    return false;
  }
  return true;
}

function findClosingMarker(
  text: string,
  marker: string,
  openIndex: number,
): number {
  for (let index = openIndex + 2; index < text.length; index++) {
    if (text[index] !== marker) continue;
    if (/\s/.test(text[index - 1])) continue;
    if (
      marker === "_" &&
      index + 1 < text.length &&
      /[A-Za-z0-9]/.test(text[index + 1])
    ) {
      continue;
    }
    return index;
  }
  return -1;
}

function markerNode(value: string, key: string): ReactNode {
  return (
    <span key={key} className="opacity-45">
      {value}
    </span>
  );
}

function renderFormatted(
  text: string,
  mine: boolean,
  keyPrefix: string,
  showMarkers: boolean,
): ReactNode[] {
  const nodes: ReactNode[] = [];
  let plainStart = 0;
  let index = 0;
  let nodeIndex = 0;

  function pushPlain(end: number) {
    if (end <= plainStart) return;
    const chunk = text.slice(plainStart, end);
    nodes.push(...linkify(chunk, mine, `${keyPrefix}-p-${nodeIndex++}`));
  }

  while (index < text.length) {
    const char = text[index];

    if (char === "`") {
      const triple = text.startsWith("```", index);
      const fence = triple ? "```" : "`";
      const close = text.indexOf(fence, index + fence.length);
      if (close >= index + fence.length + 1) {
        pushPlain(index);
        const code = text.slice(index + fence.length, close);
        if (showMarkers) {
          nodes.push(
            markerNode(fence, `${keyPrefix}-code-open-${nodeIndex++}`),
          );
        }
        nodes.push(
          <code
            key={`${keyPrefix}-code-${nodeIndex++}`}
            className="rounded bg-black/15 px-1 py-0.5 font-mono text-[0.92em]"
          >
            {code}
          </code>,
        );
        if (showMarkers) {
          nodes.push(
            markerNode(fence, `${keyPrefix}-code-close-${nodeIndex++}`),
          );
        }
        index = close + fence.length;
        plainStart = index;
        continue;
      }
    }

    const tag = MARKERS[char];
    if (tag && canOpenMarker(text, index, char)) {
      const close = findClosingMarker(text, char, index);
      if (close !== -1) {
        pushPlain(index);
        const inner = text.slice(index + 1, close);
        const children = renderFormatted(
          inner,
          mine,
          `${keyPrefix}-f-${nodeIndex++}`,
          showMarkers,
        );
        const className =
          tag === "strong"
            ? "font-bold"
            : tag === "em"
              ? "italic"
              : "line-through";
        if (showMarkers) {
          nodes.push(
            markerNode(char, `${keyPrefix}-marker-open-${nodeIndex++}`),
          );
        }
        if (tag === "strong") {
          nodes.push(
            <strong key={`${keyPrefix}-tag-${nodeIndex++}`} className={className}>
              {children}
            </strong>,
          );
        } else if (tag === "em") {
          nodes.push(
            <em key={`${keyPrefix}-tag-${nodeIndex++}`} className={className}>
              {children}
            </em>,
          );
        } else {
          nodes.push(
            <del key={`${keyPrefix}-tag-${nodeIndex++}`} className={className}>
              {children}
            </del>,
          );
        }
        if (showMarkers) {
          nodes.push(
            markerNode(char, `${keyPrefix}-marker-close-${nodeIndex++}`),
          );
        }
        index = close + 1;
        plainStart = index;
        continue;
      }
    }

    index++;
  }

  pushPlain(text.length);
  return nodes;
}

export function ChatText({
  body,
  mine = false,
  showMarkers = false,
  className = "text-sm",
}: {
  body: string;
  mine?: boolean;
  showMarkers?: boolean;
  className?: string;
}) {
  return (
    <span className={`block whitespace-pre-wrap break-words ${className}`}>
      {renderFormatted(body, mine, "chat", showMarkers)}
    </span>
  );
}
