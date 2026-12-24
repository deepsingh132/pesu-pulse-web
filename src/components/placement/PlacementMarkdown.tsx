import { Fragment, type ReactNode } from "react";

import { cx } from "../ui";

interface RawListItem {
  indent: number;
  ordered: boolean;
  text: string;
}

type Block =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; items: RawListItem[] };

function parseBlocks(markdown: string): Block[] {
  const text = (markdown || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = text.split("\n");
  const blocks: Block[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();
    if (!trimmed) {
      index += 1;
      continue;
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(trimmed);
    if (heading) {
      blocks.push({
        type: "heading",
        level: Math.min(3, heading[1].length),
        text: heading[2].trim(),
      });
      index += 1;
      continue;
    }
    if (/^([-*+]|\d+\.)\s+/.test(line)) {
      const items: RawListItem[] = [];
      while (index < lines.length) {
        const current = lines[index];
        const currentTrimmed = current.trim();
        if (!currentTrimmed) break;
        const match = /^(\s*)([-*+]|\d+\.)\s+(.*)$/.exec(current);
        if (match) {
          const indent = Math.min(10, Math.floor(match[1].length / 2));
          items.push({
            indent,
            ordered: /^\d+\.$/.test(match[2]),
            text: match[3].trim(),
          });
          index += 1;
          continue;
        }
        if (/^(#{1,4})\s+/.test(currentTrimmed)) break;
        if (items.length > 0) {
          items[items.length - 1] = {
            ...items[items.length - 1],
            text: `${items[items.length - 1].text}\n${currentTrimmed}`,
          };
          index += 1;
          continue;
        }
        break;
      }
      if (items.length > 0) blocks.push({ type: "list", items });
      continue;
    }
    const paragraph = [trimmed];
    index += 1;
    while (index < lines.length) {
      const next = lines[index];
      const nextTrimmed = next.trim();
      if (
        !nextTrimmed ||
        /^(#{1,4})\s+/.test(nextTrimmed) ||
        /^\s*([-*+]|\d+\.)\s+/.test(next)
      ) {
        break;
      }
      paragraph.push(nextTrimmed);
      index += 1;
    }
    blocks.push({ type: "paragraph", text: paragraph.join("\n") });
  }
  return blocks;
}

const INLINE_RE =
  /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|\n)/g;

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let tokenIndex = 0;
  for (const match of text.matchAll(INLINE_RE)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      nodes.push(text.slice(lastIndex, start));
    }
    const token = match[0];
    const key = `${keyPrefix}-${tokenIndex}`;
    tokenIndex += 1;
    if (token === "\n") {
      nodes.push(<br key={key} />);
    } else if (token.startsWith("**")) {
      nodes.push(
        <strong key={key} className="font-semibold text-ink">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("`")) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-elevated px-1 py-0.5 font-mono text-[12px] text-ink"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else {
      const link = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(token);
      if (link) {
        nodes.push(
          <a
            key={key}
            href={link[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-lime underline underline-offset-2"
          >
            {link[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    }
    lastIndex = start + token.length;
  }
  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function renderListItems(
  items: RawListItem[],
  start: number,
  baseIndent: number,
  keyPrefix: string,
): { node: ReactNode; next: number } {
  const ordered = items[start]?.ordered ?? false;
  const rows: ReactNode[] = [];
  let index = start;
  while (index < items.length) {
    const item = items[index];
    if (item.indent < baseIndent) break;
    if (item.indent > baseIndent) {
      // Malformed extra indentation: treat it as part of the previous item.
      const previous = rows.pop();
      rows.push(
        <Fragment key={`${keyPrefix}-orphan-${index}`}>
          {previous}
          <li className="list-none">{renderInline(item.text, `${keyPrefix}-${index}`)}</li>
        </Fragment>,
      );
      index += 1;
      continue;
    }
    if (item.ordered !== ordered) break;
    const itemKey = `${keyPrefix}-${index}`;
    index += 1;
    const nested: ReactNode[] = [];
    while (index < items.length && items[index].indent > baseIndent) {
      const child = renderListItems(
        items,
        index,
        items[index].indent,
        `${itemKey}-nested`,
      );
      nested.push(child.node);
      index = child.next;
    }
    rows.push(
      <li key={itemKey} className="pl-0.5">
        <span className="leading-5">{renderInline(item.text, itemKey)}</span>
        {nested.length > 0 ? (
          <div className="mt-1.5 space-y-1.5">{nested}</div>
        ) : null}
      </li>,
    );
  }
  const Tag = ordered ? "ol" : "ul";
  return {
    node: (
      <Tag
        className={cx(
          "my-2 space-y-1.5 pl-5 text-[13px] leading-5 text-muted marker:text-dim",
          ordered ? "list-decimal" : "list-disc",
          baseIndent > 0 && "my-0 pl-4 marker:text-dim/80",
        )}
      >
        {rows}
      </Tag>
    ),
    next: index,
  };
}

function renderListBlock(items: RawListItem[], keyPrefix: string): ReactNode {
  const nodes: ReactNode[] = [];
  let index = 0;
  let group = 0;
  while (index < items.length) {
    const result = renderListItems(items, index, items[index].indent, `${keyPrefix}-${group}`);
    nodes.push(<Fragment key={`${keyPrefix}-${group}`}>{result.node}</Fragment>);
    if (result.next <= index) break;
    index = result.next;
    group += 1;
  }
  return <>{nodes}</>;
}

/**
 * Safe renderer for the structured markdown used by Placement Tales.
 * Renders React text nodes only — raw HTML is displayed as text, never parsed.
 */
export function PlacementMarkdown({
  markdown,
  className,
}: {
  markdown: string;
  className?: string;
}) {
  const blocks = parseBlocks(markdown);
  if (blocks.length === 0) return null;
  return (
    <div className={cx("min-w-0 break-words text-[13px] leading-6 text-muted", className)}>
      {blocks.map((block, index) => {
        const key = `block-${index}`;
        if (block.type === "heading") {
          if (block.level === 1) {
            return (
              <h2
                key={key}
                className="mb-3 text-[15px] font-semibold leading-snug text-ink"
              >
                {renderInline(block.text, key)}
              </h2>
            );
          }
          if (block.level === 2) {
            return (
              <h3
                key={key}
                className="mb-2 mt-5 border-t border-line/60 pt-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-lime first:mt-0 first:border-t-0 first:pt-0"
              >
                {renderInline(block.text, key)}
              </h3>
            );
          }
          return (
            <h4 key={key} className="mb-1.5 mt-4 text-[13px] font-semibold text-ink">
              {renderInline(block.text, key)}
            </h4>
          );
        }
        if (block.type === "list") {
          return (
            <div key={key}>{renderListBlock(block.items, key)}</div>
          );
        }
        return (
          <p key={key} className="my-2 leading-6">
            {renderInline(block.text, key)}
          </p>
        );
      })}
    </div>
  );
}
