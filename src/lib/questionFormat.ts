export interface QuestionCodeBlock {
  code: string;
  language?: string;
  label?: string;
}

export type QuestionSegment =
  | { type: "text"; text: string }
  | ({ type: "code" } & QuestionCodeBlock);

export interface ParsedQuestion {
  segments: QuestionSegment[];
  hasCode: boolean;
  hasInlineCode: boolean;
}

const CONTROL_BLOCK =
  /^(?:for|while|if|elif|else|try|except|finally|with)\b/;
const SIMPLE_CODE_KEYWORD =
  /^(?:async\s+)?(?:def|class|import|from|return|yield|await|raise|assert|pass|break|continue|lambda|global|nonlocal|del)\b/;
const DECLARATION_LINE =
  /^(?:(?:public|private|protected|static|final|abstract|synchronized|const|let|var|function|fun|fn|func|struct|enum|interface|using|namespace|package)\b|#(?:include|define|ifdef|ifndef|endif|pragma)\b|(?:SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|MERGE)\b)/i;
const FULL_CALL_LINE =
  /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*\s*\(.*\)\s*;?$/;
const ASSIGNMENT = /(^|[^=!<>])=(?!=)/;
const VARIABLE_ASSIGNMENT =
  /^[A-Za-z_$][\w$.[\]'"]*\s*(?:[+\-*/%]?=)/;
const OPERATOR_LINE =
  /(?:\+\+|--|===|!==|==|!=|<=|>=|&&|\|\||->|=>|\+=|-=|\*=|\/=|%=|\*\*|\/\/)/;

export function normalizeQuestionText(input: string | null | undefined): string {
  let text = (input ?? "").replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ");
  text = text.replace(/<\s*br\s*\/?\s*>/gi, "\n");
  const lines = text.split("\n").map((line) => line.replace(/[ \t]+$/g, ""));
  while (lines.length > 0 && !lines[0].trim()) lines.shift();
  while (lines.length > 0 && !lines[lines.length - 1].trim()) lines.pop();
  const output: string[] = [];
  let blankLines = 0;
  for (const line of lines) {
    if (!line.trim()) {
      blankLines += 1;
      if (blankLines <= 1) output.push("");
    } else {
      blankLines = 0;
      output.push(line);
    }
  }
  return output.join("\n");
}

export function detectLanguage(code: string): string | undefined {
  const value = code.trim();
  if (!value) return undefined;
  if (/^\s*#\s*include\b|\bint\s+main\s*\(/m.test(value)) return "c";
  if (
    /\b(?:SELECT|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|CREATE\s+TABLE|ALTER\s+TABLE)\b/i.test(
      value,
    )
  ) {
    return "sql";
  }
  if (
    /\b(?:public|private)\s+(?:static\s+)?(?:class|void)\b|\bSystem\.out\b/.test(
      value,
    )
  ) {
    return "java";
  }
  if (
    /\b(?:function|console\.log)\b|^\s*(?:const|let|var)\s+\w+\s*=/m.test(
      value,
    )
  ) {
    return "javascript";
  }
  if (
    /^\s*(?:async\s+)?def\s+\w+\s*\(|\b(?:import|from)\s+\w+|\bprint\s*\(|\brange\s*\(|\blambda\b|:\s*$/m.test(
      value,
    )
  ) {
    return "python";
  }
  return undefined;
}

function stripInlineCode(line: string): string {
  return line.replace(/`[^`\n]+`/g, " ");
}

function looksLikeCodeLine(rawLine: string, insideCode: boolean): boolean {
  const line = stripInlineCode(rawLine);
  const trimmed = line.trim();
  if (!trimmed) return false;
  const indented = /^(?: {2,}|\t)/.test(rawLine);
  const endsProsePunctuation =
    (/(?:[?!.]|\.\s*["')\]]?)$/.test(trimmed) && !/[;});]$/.test(trimmed)) ||
    /\?\s*$/.test(trimmed);
  const hasAssignment = ASSIGNMENT.test(trimmed);
  const hasBraces = /[{}]/.test(trimmed);
  const hasSemicolon = /;\s*$/.test(trimmed);
  const hasFullCall = FULL_CALL_LINE.test(trimmed);
  const hasPrintCall =
    /\b(?:print|printf|println|console\.log|System\.out\.print(?:ln)?)\s*\(/.test(
      trimmed,
    );
  const startsControl = CONTROL_BLOCK.test(trimmed);
  const startsSimpleKeyword = SIMPLE_CODE_KEYWORD.test(trimmed);
  const startsDeclaration = DECLARATION_LINE.test(trimmed);
  const hasOperator = OPERATOR_LINE.test(trimmed);

  if (insideCode) {
    if (indented) return true;
    if (/^[)\]}]/.test(trimmed) || /^[{}]$/.test(trimmed)) return true;
    if (/^(?:#|\/\/|\/\*|\*)/.test(trimmed)) return true;
    if (/^["']/.test(trimmed) && /["']$/.test(trimmed)) return true;
    if (startsControl || startsSimpleKeyword || startsDeclaration) return true;
    if (hasAssignment || hasSemicolon || hasFullCall || hasPrintCall) return true;
    if (/^(?:else|elif|except|finally|break|continue|pass)\b/.test(trimmed)) {
      return true;
    }
    if (hasOperator && !endsProsePunctuation) return true;
    if (hasBraces && !endsProsePunctuation) return true;
    return false;
  }

  if (endsProsePunctuation && !hasAssignment) return false;
  if (startsSimpleKeyword) return true;
  if (startsDeclaration) return true;
  if (startsControl) {
    if (
      /:\s*$/.test(trimmed) ||
      /[({]\s*$/.test(trimmed) ||
      /^[a-z]+\s*\(/.test(trimmed)
    ) {
      return true;
    }
    return (
      /:\s*[A-Za-z_$][\w$]*\s*\(/.test(trimmed) ||
      /:\s*[A-Za-z_$][\w$.[\]]*\s*(?:[+\-*/%]?=)/.test(trimmed) ||
      /;\s*$/.test(trimmed)
    );
  }
  if (indented && (hasAssignment || hasBraces || hasSemicolon || hasFullCall || hasPrintCall)) {
    return true;
  }
  if (VARIABLE_ASSIGNMENT.test(trimmed)) return true;
  if ((hasFullCall || hasPrintCall) && !endsProsePunctuation) return true;
  if (hasSemicolon && (hasBraces || /^[A-Za-z_$]/.test(trimmed))) return true;
  if (/^[{}]\s*$/.test(trimmed)) return true;
  if (hasBraces && !endsProsePunctuation && /^[A-Za-z_$]/.test(trimmed)) {
    return true;
  }
  return false;
}

function extractFencedBlocks(text: string): {
  text: string;
  blocks: Map<string, QuestionCodeBlock>;
} {
  const blocks = new Map<string, QuestionCodeBlock>();
  let output = "";
  let cursor = 0;
  let index = 0;
  const fence =
    /(^|\n)[ \t]*(`{3,}|~{3,})([^\n`]*)\n([\s\S]*?)\n?[ \t]*\2[ \t]*(?=\n|$)/g;
  let match: RegExpExecArray | null;
  while ((match = fence.exec(text)) !== null) {
    const start = match.index + match[1].length;
    output += text.slice(cursor, start);
    const info = (match[3] || "").trim();
    const language = info
      .split(/\s+/)[0]
      ?.replace(/[^a-zA-Z0-9_+#.-]/g, "")
      .toLowerCase();
    const token = `\u0000CODE${index++}\u0000`;
    const code = match[4].replace(/\n+$/g, "");
    blocks.set(token, {
      code,
      ...(language ? { language } : {}),
    });
    output += token;
    cursor = fence.lastIndex;
  }
  output += text.slice(cursor);
  return { text: output, blocks };
}

function trimBlankLines(value: string): string {
  return value.replace(/^\n+|\n+$/g, "");
}

function splitRawCodeBlocks(
  text: string,
  blocks: Map<string, QuestionCodeBlock>,
): QuestionSegment[] {
  const lines = text.split("\n");
  const segments: QuestionSegment[] = [];
  let proseLines: string[] = [];
  const flushProse = () => {
    const joined = trimBlankLines(proseLines.join("\n"));
    if (joined.trim()) segments.push({ type: "text", text: joined });
    proseLines = [];
  };
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    const token = line.trim();
    if (blocks.has(token)) {
      flushProse();
      const block = blocks.get(token)!;
      segments.push({ type: "code", code: block.code, ...(block.language ? { language: block.language } : {}) });
      index += 1;
      continue;
    }
    if (looksLikeCodeLine(line, false)) {
      const codeLines: string[] = [];
      let probe = index;
      let pendingBlanks: string[] = [];
      while (probe < lines.length) {
        const candidate = lines[probe];
        if (blocks.has(candidate.trim())) break;
        if (!candidate.trim()) {
          pendingBlanks.push("");
          probe += 1;
          continue;
        }
        const inside = codeLines.length > 0;
        if (looksLikeCodeLine(candidate, inside)) {
          if (inside && pendingBlanks.length > 0) {
            codeLines.push(...pendingBlanks);
          }
          pendingBlanks = [];
          codeLines.push(candidate);
          probe += 1;
        } else {
          break;
        }
      }
      if (codeLines.length > 0) {
        flushProse();
        const code = trimBlankLines(codeLines.join("\n")).replace(/^\n+|\n+$/g, "");
        const language = detectLanguage(code);
        segments.push({
          type: "code",
          code,
          ...(language ? { language } : {}),
        });
        index = probe;
        continue;
      }
    }
    proseLines.push(line);
    index += 1;
  }
  flushProse();
  return segments;
}

function findMatchingBracket(
  text: string,
  start: number,
  open: string,
  close: string,
): number {
  let depth = 0;
  let quote: string | null = null;
  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (quote) {
      if (char === "\\") {
        index += 1;
        continue;
      }
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === open) depth += 1;
    else if (char === close) {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return -1;
}

function looksLikeInlineExpression(expression: string): boolean {
  const value = expression.trim();
  if (value.length < 4 || value.length > 800) return false;
  const inner = value.slice(1, -1);
  if (!inner.trim()) return false;
  const hasComprehension =
    /\b(?:for|while|if|else|in|lambda|range|print|len|map|filter|sum|sorted|return|def)\b/.test(
      inner,
    );
  const hasAssignment = ASSIGNMENT.test(inner);
  const hasCall = /\b[A-Za-z_$][\w$]*\s*\(/.test(inner);
  const hasComparison = /(?:==|!=|<=|>=|\+=|-=|\*=|\/=|%=|->|=>|\*\*|\/\/)/.test(
    inner,
  );
  const hasArithmetic =
    /[A-Za-z0-9_\]\)]\s*[+\-*/%]\s*[A-Za-z0-9_\[(]/.test(inner);
  return (
    hasComprehension ||
    hasAssignment ||
    hasCall ||
    hasComparison ||
    hasArithmetic
  );
}

function isBlockCodeSpan(value: string): boolean {
  const span = value.trim();
  if (span.length < 3 || span.length > 1200) return false;
  if (span.includes("\n")) return true;
  if (/[{};]/.test(span)) return true;
  if (
    /\b(?:def|class|import|from|for|while|if|elif|else|try|except|finally|with|return|yield|print|range|lambda|SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|#include|public|private|protected|static|void|int|float|double|char|const|let|var|function|console\.log|System\.out)\b/.test(
      span,
    )
  ) {
    return true;
  }
  if (
    /(^|[^=!<>])=(?!=)|==|!=|<=|>=|\+=|-=|\*=|\/=|%=|->|=>|\*\*|\/\//.test(
      span,
    )
  ) {
    return true;
  }
  if (/(?:\w|\)|\])\s*[+\-*/%]\s*(?:\w|\(|\[)/.test(span)) return true;
  if (/^[A-Z]\w*\([A-Z]\w*\)$/.test(span)) return false;
  if (
    /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*\s*\(.+\)\s*;?$/.test(
      span,
    )
  ) {
    const open = span.indexOf("(");
    const close = span.lastIndexOf(")");
    return Boolean(span.slice(open + 1, close).trim());
  }
  return false;
}

function looksLikeBareCodeExpression(expression: string): boolean {
  const value = expression.trim();
  if (value.length < 3 || value.length > 400) return false;
  if (!/^[\w\s.,:;'"`()[\]{}<>+\-*/%!=&|~^]+$/.test(value)) return false;
  const hasSymbol = /[()[\]{}<>+\-*/%!=&|;]/.test(value);
  const hasKeyword =
    /\b(?:for|while|if|elif|else|def|return|print|range|lambda|in|not|and|or|import)\b/.test(
      value,
    );
  if (!hasSymbol && !hasKeyword) return false;
  if (
    /\b(?:the|following|which|what|when|where|why|how|is|are|was|were|does|do|can|could|should|would|of|from|with|that|this|these|those|an|a)\b/i.test(
      value,
    ) &&
    !hasKeyword
  ) {
    return false;
  }
  return true;
}

function attachTrailingPunctuation(before: string, punctuation: string): string {
  const trimmed = before.trimEnd();
  if (/:\s*$/.test(trimmed)) {
    return `${trimmed.slice(0, -1).trimEnd()}${punctuation}`;
  }
  return `${trimmed}${punctuation}`;
}

function cleanInlineProse(text: string): string {
  return text
    .replace(/:\s*([.,?!;])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+([.,?!;])/g, "$1")
    .replace(/[ \t]+$/gm, "")
    .replace(/^\s+|\s+$/g, "");
}

interface InlineSpan {
  start: number;
  end: number;
  value: string;
}

interface ExtractionResult {
  text: string;
  blocks: QuestionCodeBlock[];
}

function findBacktickSpans(text: string): InlineSpan[] {
  const spans: InlineSpan[] = [];
  let index = 0;
  while (index < text.length) {
    const start = text.indexOf("`", index);
    if (start === -1) break;
    if (text[start + 1] === "`") {
      const next = text.indexOf("`", start + 2);
      if (next === -1) break;
      index = next + 1;
      continue;
    }
    const end = text.indexOf("`", start + 1);
    if (end === -1) break;
    const value = text.slice(start + 1, end);
    if (value.trim()) spans.push({ start, end, value });
    index = end + 1;
  }
  return spans;
}

function extractBacktickBlocks(text: string): ExtractionResult {
  const spans = findBacktickSpans(text);
  const blockSpans = spans.filter((item) => isBlockCodeSpan(item.value));
  if (blockSpans.length === 0) return { text, blocks: [] };
  let output = "";
  let cursor = 0;
  const blocks: QuestionCodeBlock[] = [];
  blockSpans.forEach((item, index) => {
    output += text.slice(cursor, item.start);
    const before = output.trimEnd();
    const label = blockSpans.length > 1 ? `code ${index + 1}` : undefined;
    if (label) {
      output += label;
    } else if (!before.endsWith(":")) {
      output += "the code below";
    }
    const code = item.value.trim();
    const language = detectLanguage(code);
    blocks.push({
      code,
      ...(language ? { language } : {}),
      ...(label ? { label } : {}),
    });
    cursor = item.end + 1;
  });
  output += text.slice(cursor);
  return { text: cleanInlineProse(output), blocks };
}

function extractBracketBlocks(text: string): ExtractionResult {
  const spans: InlineSpan[] = [];
  let index = 0;
  while (index < text.length) {
    const char = text[index];
    if (char === "`") {
      const end = text.indexOf("`", index + 1);
      index = end === -1 ? index + 1 : end + 1;
      continue;
    }
    if (char === "{" || char === "[") {
      const close = char === "{" ? "}" : "]";
      const end = findMatchingBracket(text, index, char, close);
      if (end !== -1) {
        const value = text.slice(index, end + 1);
        if (looksLikeInlineExpression(value)) {
          spans.push({ start: index, end, value });
          index = end + 1;
          continue;
        }
      }
    }
    index += 1;
  }
  if (spans.length === 0) return { text, blocks: [] };
  let output = "";
  let cursor = 0;
  const blocks: QuestionCodeBlock[] = [];
  spans.forEach((item, index) => {
    output += text.slice(cursor, item.start);
    const before = output.trimEnd();
    const label = spans.length > 1 ? `code ${index + 1}` : undefined;
    if (label) {
      output += label;
    } else if (!before.endsWith(":")) {
      output += "the code below";
    }
    const code = item.value.trim();
    const language = detectLanguage(code);
    blocks.push({
      code,
      ...(language ? { language } : {}),
      ...(label ? { label } : {}),
    });
    cursor = item.end + 1;
  });
  output += text.slice(cursor);
  return { text: cleanInlineProse(output), blocks };
}

function extractTrailingBareBlock(text: string): ExtractionResult | null {
  const colon = text.lastIndexOf(":");
  if (colon === -1) return null;
  const tail = text.slice(colon + 1);
  if (tail.includes("\n")) return null;
  const punctMatch = tail.match(/([?!.])?\s*$/);
  const punctuation = punctMatch?.[1] ?? "";
  let expression = tail
    .slice(0, tail.length - (punctMatch?.[0].length ?? 0))
    .trim();
  if (/^`[^`]+`$/.test(expression)) {
    expression = expression.slice(1, -1).trim();
  }
  if (!looksLikeBareCodeExpression(expression)) return null;
  let before = text.slice(0, colon + 1).trimEnd();
  if (punctuation) before = attachTrailingPunctuation(before, punctuation);
  const language = detectLanguage(expression);
  return {
    text: cleanInlineProse(before),
    blocks: [{ code: expression, ...(language ? { language } : {}) }],
  };
}

function mergeTextSegments(segments: QuestionSegment[]): QuestionSegment[] {
  const merged: QuestionSegment[] = [];
  for (const segment of segments) {
    if (segment.type === "text") {
      const cleaned = trimBlankLines(segment.text);
      if (!cleaned.trim()) continue;
      const previous = merged[merged.length - 1];
      if (previous?.type === "text") {
        previous.text = `${previous.text}\n${cleaned}`;
      } else {
        merged.push({ type: "text", text: cleaned });
      }
    } else {
      merged.push(segment);
    }
  }
  return merged;
}

function splitProseSegment(text: string): QuestionSegment[] {
  const backtick = extractBacktickBlocks(text);
  const bracket = extractBracketBlocks(backtick.text);
  let prose = bracket.text;
  const blocks: QuestionCodeBlock[] = [...backtick.blocks, ...bracket.blocks];
  if (blocks.length === 0) {
    const trailing = extractTrailingBareBlock(prose);
    if (trailing) {
      prose = trailing.text;
      blocks.push(...trailing.blocks);
    }
  }
  if (blocks.length === 0) return [{ type: "text", text: prose }];
  const segments: QuestionSegment[] = [];
  if (prose.trim()) segments.push({ type: "text", text: prose.trim() });
  segments.push(
    ...blocks.map((block) => ({ type: "code" as const, ...block })),
  );
  return segments;
}

export function parseQuestion(input: string | null | undefined): ParsedQuestion {
  const normalized = normalizeQuestionText(input);
  if (!normalized) {
    return { segments: [], hasCode: false, hasInlineCode: false };
  }
  const fenced = extractFencedBlocks(normalized);
  const rawSegments = splitRawCodeBlocks(fenced.text, fenced.blocks);
  const segments: QuestionSegment[] = [];
  for (const segment of rawSegments) {
    if (segment.type === "code") {
      segments.push(segment);
    } else {
      segments.push(...splitProseSegment(segment.text));
    }
  }
  const merged = mergeTextSegments(segments);
  return {
    segments: merged,
    hasCode: merged.some((segment) => segment.type === "code"),
    hasInlineCode: /`[^`\n]+`/.test(normalized),
  };
}

export function splitHtmlCodeBlocks(html: string): {
  html: string;
  blocks: QuestionCodeBlock[];
} {
  if (!html || typeof DOMParser === "undefined") {
    return { html, blocks: [] };
  }
  try {
    const doc = new DOMParser().parseFromString(
      `<!doctype html><html><body><div data-question-root>${html}</div></body></html>`,
      "text/html",
    );
    const root = doc.querySelector("[data-question-root]");
    if (!root) return { html, blocks: [] };
    const blocks: QuestionCodeBlock[] = [];
    root.querySelectorAll("pre").forEach((node) => {
      const code = (node.textContent ?? "")
        .replace(/\r\n?/g, "\n")
        .replace(/^\n+|\n+$/g, "");
      if (code.trim()) {
        const languageClass = `${node.className} ${
          node.querySelector("code")?.className ?? ""
        }`;
        const languageMatch = languageClass.match(/(?:language|lang)-([\w+-]+)/i);
        blocks.push({
          code,
          ...(languageMatch ? { language: languageMatch[1].toLowerCase() } : {}),
        });
      }
      node.remove();
    });
    root.querySelectorAll("code").forEach((node) => {
      if (node.closest("pre")) return;
      const raw = node.textContent ?? "";
      if (!raw.includes("\n") || !raw.trim()) return;
      const code = raw.replace(/\r\n?/g, "\n").replace(/^\n+|\n+$/g, "");
      if (code.trim()) blocks.push({ code });
      node.remove();
    });
    if (blocks.length === 0) return { html, blocks: [] };
    const hasVisibleText = Boolean(root.textContent?.trim());
    const hasMedia = /<(?:img|audio|video|source|svg|iframe|table)\b/i.test(
      root.innerHTML,
    );
    return {
      html: hasVisibleText || hasMedia ? root.innerHTML : "",
      blocks,
    };
  } catch {
    return { html, blocks: [] };
  }
}


export function extractMediaHtml(html: string): string {
  if (!html || typeof DOMParser === "undefined") return "";
  try {
    const doc = new DOMParser().parseFromString(
      `<!doctype html><html><body><div data-media-root>${html}</div></body></html>`,
      "text/html",
    );
    const root = doc.querySelector("[data-media-root]");
    if (!root) return "";
    const parts: string[] = [];
    root.querySelectorAll("img, audio, video").forEach((node) => {
      parts.push(node.outerHTML);
    });
    return parts.join("");
  } catch {
    return "";
  }
}
