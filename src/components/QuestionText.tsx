import { useMemo, type ReactNode } from "react";

import {
  extractMediaHtml,
  normalizeQuestionText,
  parseQuestion,
  splitHtmlCodeBlocks,
} from "../lib/questionFormat";
import { cx } from "./ui";

function renderInlineText(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let index = 0;
  let key = 0;
  while (index < text.length) {
    const start = text.indexOf("`", index);
    if (start === -1) {
      nodes.push(text.slice(index));
      break;
    }
    const end = text.indexOf("`", start + 1);
    if (end === -1) {
      nodes.push(text.slice(index));
      break;
    }
    if (start > index) nodes.push(text.slice(index, start));
    const code = text.slice(start + 1, end);
    if (code) {
      nodes.push(
        <code
          key={`inline-code-${key++}`}
          className="mx-0.5 inline-block max-w-full whitespace-pre-wrap break-words rounded-md border border-line bg-elevated px-1.5 py-0.5 align-baseline font-mono text-[0.88em] font-normal leading-normal text-ink"
        >
          {code}
        </code>,
      );
    }
    index = end + 1;
  }
  return nodes;
}

export function CodeBlock({
  code,
  language,
  label,
  className,
}: {
  code: string;
  language?: string;
  label?: string;
  className?: string;
}) {
  const heading = label
    ? `${label}${language ? ` · ${language}` : ""}`
    : language || "code";
  return (
    <div
      data-code-block=""
      className={cx(
        "my-3 overflow-hidden rounded-xl border border-line bg-canvas",
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-line/70 bg-elevated/60 px-3 py-1.5 font-mono text-[9px] font-semibold uppercase leading-3 tracking-[0.12em] text-dim">
        <span>{heading}</span>
      </div>
      <pre className="max-h-[24rem] overflow-auto px-3.5 py-3 font-mono text-[12px] font-normal leading-[1.65] text-ink">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function InlineCodeText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const normalized = useMemo(() => normalizeQuestionText(text), [text]);
  return (
    <span className={cx("whitespace-pre-wrap break-words", className)}>
      {renderInlineText(normalized)}
    </span>
  );
}

export function QuestionText({
  text,
  className,
  codeClassName,
  prefix,
}: {
  text: string;
  className?: string;
  codeClassName?: string;
  prefix?: ReactNode;
}) {
  const parsed = useMemo(() => parseQuestion(text), [text]);
  if (parsed.segments.length === 0) return null;
  let prefixPending = Boolean(prefix);
  return (
    <div className={cx("min-w-0", className)}>
      {parsed.segments.map((segment, index) => {
        if (segment.type === "code") {
          return (
            <CodeBlock
              key={`code-${index}`}
              code={segment.code}
              language={segment.language}
              label={segment.label}
              className={codeClassName}
            />
          );
        }
        const showPrefix = prefixPending ? prefix : null;
        prefixPending = false;
        return (
          <p
            key={`text-${index}`}
            className={cx(
              "whitespace-pre-wrap break-words",
              index > 0 && "mt-3",
            )}
          >
            {showPrefix}
            {renderInlineText(segment.text)}
          </p>
        );
      })}
    </div>
  );
}

export function CardContent({
  html,
  text,
  className,
  codeClassName,
}: {
  html?: string | null;
  text: string;
  className?: string;
  codeClassName?: string;
}) {
  const parsed = useMemo(() => parseQuestion(text), [text]);
  const splitHtml = useMemo(
    () => (html && html.trim() ? splitHtmlCodeBlocks(html) : null),
    [html],
  );
  if (html && html.trim() && splitHtml) {
    const split = splitHtml;
    if (split.blocks.length > 0) {
      return (
        <div className={cx("min-w-0", className)}>
          {split.html.trim() ? (
            <div
              className="card-html"
              dangerouslySetInnerHTML={{ __html: split.html }}
            />
          ) : null}
          {split.blocks.map((block, index) => (
            <CodeBlock
              key={`card-code-${index}`}
              code={block.code}
              language={block.language}
              label={block.label}
              className={codeClassName}
            />
          ))}
        </div>
      );
    }
    const hasMedia = /<(?:img|audio|video|source|svg|iframe|table)\b/i.test(html);
    if (parsed.hasCode || parsed.hasInlineCode) {
      const media = hasMedia ? extractMediaHtml(html) : "";
      if (!hasMedia || media) {
        return (
          <div className={cx("min-w-0", className)}>
            <QuestionText
              text={text}
              className={className ? "contents" : undefined}
              codeClassName={codeClassName}
            />
            {media ? (
              <div
                className="card-html mt-3"
                dangerouslySetInnerHTML={{ __html: media }}
              />
            ) : null}
          </div>
        );
      }
    }
    return (
      <div
        className={cx("card-html", className)}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }
  return (
    <QuestionText text={text} className={className} codeClassName={codeClassName} />
  );
}
