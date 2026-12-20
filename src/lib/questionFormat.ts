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

const FMT_TWO_OPS = [
  "==", "!=", "<=", ">=", "+=", "-=", "*=", "/=", "%=", "//", "**",
  "->", ":=", "<<", ">>", "&&", "||", "&=", "|=", "^=",
];
const FMT_ASSIGN_OPS = new Set([
  "=", "+=", "-=", "*=", "/=", "%=", "//=", "**=", "&=", "|=", "^=",
  "<<=", ">>=",
]);
const FMT_INCOMPLETE_WORDS = new Set([
  "and", "or", "not", "in", "is", "if", "else", "elif", "for", "while",
  "lambda", "return", "yield", "from", "import", "as", "global",
  "nonlocal", "del", "raise", "assert", "with", "try", "except", "finally",
  "def", "class", "async",
]);
const FMT_HEADER_WORDS = new Set([
  "def", "class", "for", "while", "if", "elif", "else", "try", "except",
  "finally", "with",
]);
const FMT_SIMPLE_KEYWORDS = new Set([
  "return", "yield", "raise", "assert", "pass", "break", "continue",
  "global", "nonlocal", "del", "from", "import",
]);

interface FmtToken {
  type: "string" | "word" | "number" | "op" | "open" | "close" | "colon";
  value: string;
  start: number;
  end: number;
  depth: number;
}

interface ClauseInfo {
  kind: string;
  header?: boolean;
  name?: string;
  first?: string;
}

interface FmtPrev {
  info: ClauseInfo;
  text: string;
  indent: number;
  wasHeader: boolean;
}

function fmtTokenize(code: string): FmtToken[] {
  const tokens: FmtToken[] = [];
  let i = 0;
  let depth = 0;
  while (i < code.length) {
    const ch = code[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    const start = i;
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const triple = code.startsWith(quote.repeat(3), i);
      let j = i + (triple ? 3 : 1);
      if (triple) {
        while (j < code.length && !code.startsWith(quote.repeat(3), j)) {
          j += code[j] === "\\" ? 2 : 1;
        }
        if (j < code.length) j += 3;
      } else {
        while (j < code.length && code[j] !== quote) {
          j += code[j] === "\\" ? 2 : 1;
        }
        if (j < code.length) j += 1;
      }
      tokens.push({
        type: "string",
        value: code.slice(start, j),
        start,
        end: j,
        depth,
      });
      i = j;
      continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (j < code.length && /[\w$]/.test(code[j])) j += 1;
      tokens.push({
        type: "word",
        value: code.slice(start, j),
        start,
        end: j,
        depth,
      });
      i = j;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < code.length && /[\w.]/.test(code[j])) j += 1;
      tokens.push({
        type: "number",
        value: code.slice(start, j),
        start,
        end: j,
        depth,
      });
      i = j;
      continue;
    }
    const two = code.slice(i, i + 2);
    if (FMT_TWO_OPS.includes(two)) {
      tokens.push({ type: "op", value: two, start, end: i + 2, depth });
      i += 2;
      continue;
    }
    if (ch === "(" || ch === "[" || ch === "{") {
      tokens.push({ type: "open", value: ch, start, end: i + 1, depth });
      depth += 1;
      i += 1;
      continue;
    }
    if (ch === ")" || ch === "]" || ch === "}") {
      depth = Math.max(0, depth - 1);
      tokens.push({ type: "close", value: ch, start, end: i + 1, depth });
      i += 1;
      continue;
    }
    if (ch === ":") {
      tokens.push({ type: "colon", value: ch, start, end: i + 1, depth });
      i += 1;
      continue;
    }
    tokens.push({ type: "op", value: ch, start, end: i + 1, depth });
    i += 1;
  }
  return tokens;
}

function fmtHasColonAhead(tokens: FmtToken[], index: number): boolean {
  let lambdaPending = 0;
  for (let j = index; j < tokens.length; j += 1) {
    const token = tokens[j];
    if (token.depth !== 0) continue;
    if (token.type === "word" && token.value === "lambda") {
      lambdaPending += 1;
      continue;
    }
    if (token.type === "colon") {
      if (lambdaPending > 0) {
        lambdaPending -= 1;
        continue;
      }
      return true;
    }
    if (token.type === "word" && token.value === "else") {
      if (lambdaPending > 0) continue;
      return false;
    }
  }
  return false;
}

function fmtChunkComplete(
  tokens: FmtToken[],
  start: number,
  endIndex: number,
): boolean {
  if (endIndex < start) return false;
  const last = tokens[endIndex];
  if (last.type === "colon" || last.type === "open" || last.type === "op") {
    return false;
  }
  if (last.type === "word" && FMT_INCOMPLETE_WORDS.has(last.value)) {
    return false;
  }
  return true;
}

function fmtSkipBracket(tokens: FmtToken[], index: number): number {
  const open = tokens[index];
  const closeFor = open.value === "(" ? ")" : open.value === "[" ? "]" : "}";
  let j = index + 1;
  while (j < tokens.length) {
    const token = tokens[j];
    if (
      token.type === "close" &&
      token.value === closeFor &&
      token.depth === open.depth
    ) {
      return j + 1;
    }
    j += 1;
  }
  return j;
}

function fmtLookaheadChain(
  tokens: FmtToken[],
  index: number,
): FmtToken | undefined {
  let j = index + 1;
  while (j < tokens.length) {
    const token = tokens[j];
    if (token.depth !== 0) {
      j += 1;
      continue;
    }
    if (token.type === "op" && token.value === ".") {
      j += 2;
      continue;
    }
    if (token.type === "open" && token.value === "[") {
      j = fmtSkipBracket(tokens, j);
      continue;
    }
    break;
  }
  return tokens[j];
}

function fmtAssignmentAfterIdentifier(
  tokens: FmtToken[],
  index: number,
): boolean {
  const next = fmtLookaheadChain(tokens, index);
  return Boolean(
    next &&
      next.depth === 0 &&
      next.type === "op" &&
      FMT_ASSIGN_OPS.has(next.value),
  );
}

function fmtCallAfterIdentifier(
  tokens: FmtToken[],
  index: number,
): boolean {
  const next = fmtLookaheadChain(tokens, index);
  return Boolean(
    next && next.depth === 0 && next.type === "open" && next.value === "(",
  );
}

function splitFlattenedPythonStatements(code: string): string[] {
  const tokens = fmtTokenize(code);
  if (tokens.length === 0) return [];
  const statements: string[] = [];
  let start = 0;
  let lambdaPending = 0;
  const firstWord = () =>
    tokens[start]?.type === "word" ? tokens[start].value : "";
  const push = (endIndex: number) => {
    if (endIndex < start) return;
    const text = code.slice(tokens[start].start, tokens[endIndex].end).trim();
    if (text) statements.push(text);
  };
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (i > start && token.depth === 0) {
      let boundary = false;
      if (token.type === "word") {
        const word = token.value;
        if (FMT_HEADER_WORDS.has(word)) {
          if (word === "else" || word === "finally") {
            boundary = tokens[i + 1]?.type === "colon";
          } else {
            boundary = fmtHasColonAhead(tokens, i + 1);
          }
        } else if (word === "async") {
          const next = tokens[i + 1];
          if (
            next &&
            next.type === "word" &&
            ["def", "for", "with"].includes(next.value)
          ) {
            boundary = fmtHasColonAhead(tokens, i + 2);
          }
        } else if (FMT_SIMPLE_KEYWORDS.has(word)) {
          boundary = !(word === "import" && firstWord() === "from");
        } else if (
          word !== "lambda" &&
          !["True", "False", "None"].includes(word) &&
          !FMT_INCOMPLETE_WORDS.has(word)
        ) {
          if (
            lambdaPending === 0 &&
            fmtChunkComplete(tokens, start, i - 1) &&
            (fmtAssignmentAfterIdentifier(tokens, i) ||
              fmtCallAfterIdentifier(tokens, i))
          ) {
            boundary = true;
          }
        }
      } else if (token.type === "op" && token.value === "@") {
        boundary = true;
      }
      if (boundary) {
        push(i - 1);
        start = i;
        lambdaPending = 0;
      }
    }
    if (token.type === "colon" && token.depth === 0) {
      if (lambdaPending > 0) {
        lambdaPending -= 1;
      } else {
        const first = firstWord();
        const isHeader =
          FMT_HEADER_WORDS.has(first) ||
          (first === "async" &&
            tokens[start + 1]?.type === "word" &&
            ["def", "for", "with"].includes(tokens[start + 1].value));
        if (isHeader) {
          push(i);
          start = i + 1;
          lambdaPending = 0;
          continue;
        }
      }
    }
    if (token.type === "word" && token.value === "lambda" && token.depth === 0) {
      lambdaPending += 1;
    }
  }
  if (start < tokens.length) push(tokens.length - 1);
  return statements;
}

function fmtClauseInfo(statement: string): ClauseInfo {
  if (/^@/.test(statement)) return { kind: "decorator" };
  const match = statement.match(
    /^(async\s+)?(def|class|for|while|if|elif|else|try|except|finally|with)\b/,
  );
  if (!match) {
    const first = statement.match(/^([A-Za-z_]\w*)/)?.[1] ?? "";
    return { kind: "normal", first };
  }
  const word = match[2];
  const nameMatch = statement.match(
    /^(?:async\s+)?(?:def|class)\s+([A-Za-z_]\w*)/,
  );
  return {
    kind: word === "elif" ? "if" : word,
    header: true,
    name: nameMatch?.[1] ?? "",
    first: word,
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function formatFlattenedPython(code: string): string {
  const statements = splitFlattenedPythonStatements(code);
  if (statements.length <= 1) return code;
  const infos = statements.map(fmtClauseInfo);
  const lines: string[] = [];
  const stack: Array<{
    kind: string;
    indent: number;
    name: string;
    hasBreak: boolean;
  }> = [];
  let indent = 0;
  let prev: FmtPrev | null = null;

  const top = () => stack[stack.length - 1];
  const nearestClassIndex = () => {
    for (let j = stack.length - 1; j >= 0; j -= 1) {
      if (stack[j].kind === "class") return j;
    }
    return -1;
  };
  const findContinuation = (word: string) => {
    if (word === "elif" || word === "else") {
      for (let j = stack.length - 1; j >= 0; j -= 1) {
        const block = stack[j];
        if (word === "elif") {
          if (block.kind === "if") return { index: j, block };
          if (["for", "while", "def", "class", "try"].includes(block.kind)) {
            return null;
          }
        } else {
          if (block.kind === "if") {
            if (block.hasBreak) {
              for (let k = j - 1; k >= 0; k -= 1) {
                if (["for", "while"].includes(stack[k].kind)) {
                  return { index: k, block: stack[k] };
                }
                if (["def", "class"].includes(stack[k].kind)) break;
              }
            }
            return { index: j, block };
          }
          if (["for", "while", "try"].includes(block.kind)) {
            return { index: j, block };
          }
          if (["def", "class"].includes(block.kind)) return null;
        }
      }
    }
    if (word === "except" || word === "finally") {
      for (let j = stack.length - 1; j >= 0; j -= 1) {
        if (stack[j].kind === "try") return { index: j, block: stack[j] };
        if (["def", "class"].includes(stack[j].kind)) return null;
      }
    }
    return null;
  };

  for (let s = 0; s < statements.length; s += 1) {
    const statement = statements[s];
    const info = infos[s];
    const word = info.header ? (info.first ?? "") : info.kind;

    if (["elif", "else", "except", "finally"].includes(word)) {
      const match = findContinuation(word);
      if (match) {
        stack.splice(match.index);
        indent = match.block.indent;
        lines.push(" ".repeat(indent * 4) + statement);
        const pushKind = word === "elif" ? "if" : word;
        stack.push({ kind: pushKind, indent, name: "", hasBreak: false });
        indent = match.block.indent + 1;
        prev = {
          info,
          text: statement,
          indent: match.block.indent,
          wasHeader: true,
        };
        continue;
      }
    }

    if (prev && !prev.wasHeader && prev.info.kind !== "decorator") {
      const prevFirst = prev.info.first;
      const currentFirst = info.first ?? "";

      if (prevFirst === "return" || prevFirst === "yield") {
        while (
          stack.length &&
          top().kind !== "def" &&
          top().kind !== "class"
        ) {
          stack.pop();
        }
        if (!stack.length) {
          indent = 0;
        } else if (top().kind === "def") {
          const defIndex = stack.length - 1;
          const hasParentDefOrClass = stack
            .slice(0, defIndex)
            .some((block) => block.kind === "def" || block.kind === "class");
          if (hasParentDefOrClass) {
            stack.pop();
            indent = stack.length ? stack[stack.length - 1].indent + 1 : 0;
          } else if (currentFirst === "return" || currentFirst === "yield") {
            indent = top().indent + 1;
          } else {
            stack.pop();
            indent = stack.length ? stack[stack.length - 1].indent + 1 : 0;
          }
        } else if (top().kind === "class") {
          indent = top().indent + 1;
        }
      } else if (prevFirst === "break" || prevFirst === "continue") {
        while (
          stack.length &&
          !["def", "class", "for", "while"].includes(top().kind)
        ) {
          stack.pop();
        }
        indent = stack.length ? top().indent + 1 : 0;
      } else if (prevFirst === "pass") {
        if (stack.length) {
          const popped = stack.pop()!;
          indent = popped.indent;
        } else {
          indent = 0;
        }
      } else {
        indent = prev.indent;
      }

      for (let guard = 0; guard < 8 && stack.length; guard += 1) {
        const block = top();
        if (block.kind === "def") {
          const classIndex = nearestClassIndex();
          const isClassMember =
            classIndex >= 0 && classIndex === stack.length - 2;
          if (isClassMember) {
            const cls = stack[classIndex];
            const classRef = new RegExp(
              `\\b${escapeRegExp(cls.name)}\\b`,
            ).test(statement);
            const capAssign =
              /^[A-Za-z_]\w*\s*=\s*[A-Z]\w*\s*\(/.test(statement);
            const startsDef =
              /^(?:async\s+)?def\b/.test(statement) || /^@/.test(statement);
            const startsClass = /^class\b/.test(statement);
            if (startsClass) {
              stack.pop();
              stack.pop();
              indent = stack.length
                ? stack[stack.length - 1].indent + 1
                : 0;
              continue;
            }
            if (startsDef) {
              stack.pop();
              indent = cls.indent + 1;
              break;
            }
            if (classRef || capAssign) {
              stack.pop();
              stack.pop();
              indent = stack.length
                ? stack[stack.length - 1].indent + 1
                : 0;
              continue;
            }
          } else {
            const insideOuter = stack
              .slice(0, stack.length - 1)
              .some(
                (entry) => entry.kind === "def" || entry.kind === "class",
              );
            const defNameRe = block.name
              ? new RegExp(
                  `(^|[^.\\w])${escapeRegExp(block.name)}\\s*\\(`,
                )
              : null;
            const returnsOwnName = block.name
              ? new RegExp(
                  `^return\\s+${escapeRegExp(block.name)}\\s*$`,
                ).test(statement)
              : false;
            if (insideOuter) {
              if (returnsOwnName || (defNameRe && defNameRe.test(statement))) {
                stack.pop();
                indent = stack.length
                  ? stack[stack.length - 1].indent + 1
                  : 0;
                continue;
              }
            } else {
              if (defNameRe && defNameRe.test(statement)) {
                stack.pop();
                indent = stack.length
                  ? stack[stack.length - 1].indent + 1
                  : 0;
                continue;
              }
              const startsTopClass =
                /^class\b/.test(statement) && stack.length === 0;
              if (startsTopClass) {
                stack.pop();
                indent = stack.length
                  ? stack[stack.length - 1].indent + 1
                  : 0;
                continue;
              }
              const assignVar = statement.match(
                /^([A-Za-z_]\w*)\s*=\s*/,
              )?.[1];
              if (assignVar && block.name) {
                const callRe = new RegExp(
                  `(^|[^.\\w])${escapeRegExp(block.name)}\\s*\\(([^)]*)\\)`,
                );
                let helpsLaterCall = false;
                for (let k = s + 1; k < statements.length; k += 1) {
                  const match = statements[k].match(callRe);
                  if (
                    match &&
                    new RegExp(`\\b${escapeRegExp(assignVar)}\\b`).test(
                      match[2],
                    )
                  ) {
                    helpsLaterCall = true;
                    break;
                  }
                }
                if (helpsLaterCall) {
                  stack.pop();
                  indent = stack.length
                    ? stack[stack.length - 1].indent + 1
                    : 0;
                  continue;
                }
              }
            }
          }
        } else if (block.kind === "class") {
          const startsClass = /^class\b/.test(statement);
          const startsDef =
            /^(?:async\s+)?def\b/.test(statement) || /^@/.test(statement);
          const classRef = block.name
            ? new RegExp(`\\b${escapeRegExp(block.name)}\\b`).test(statement)
            : false;
          const capAssign =
            /^[A-Za-z_]\w*\s*=\s*[A-Z]\w*\s*\(/.test(statement);
          if (startsClass) {
            stack.pop();
            indent = block.indent;
            continue;
          }
          if (startsDef) {
            const isDeco = /^@/.test(statement);
            const defMatch = statement.match(
              /^(?:async\s+)?def\s+(\w+)\s*\(\s*([A-Za-z_]\w*)?/,
            );
            const isMethod =
              isDeco ||
              Boolean(
                defMatch &&
                  (/^__\w+__$/.test(defMatch[1]) ||
                    ["self", "cls"].includes(defMatch[2] || "")),
              );
            if (isMethod) {
              indent = block.indent + 1;
              break;
            }
            stack.pop();
            indent = block.indent;
            continue;
          }
          if (classRef || capAssign) {
            stack.pop();
            indent = stack.length
              ? stack[stack.length - 1].indent + 1
              : 0;
            continue;
          }
        } else if (["for", "while"].includes(block.kind)) {
          const aug: RegExpMatchArray | null = prev.text.match(/^([A-Za-z_]\w*)\s*[+\-*/%]=/);
          if (
            aug &&
            /^print\s*\(/.test(statement) &&
            new RegExp(`\\b${escapeRegExp(aug[1])}\\b`).test(statement)
          ) {
            stack.pop();
            indent = block.indent;
            continue;
          }
          if (
            info.header &&
            ["if", "for", "while", "try", "with", "class"].includes(word)
          ) {
            stack.pop();
            indent = block.indent;
            continue;
          }
        } else if (
          ["if", "try", "with", "else", "except", "finally"].includes(
            block.kind,
          )
        ) {
          if (
            info.header &&
            ["if", "for", "while", "try", "with", "class"].includes(word)
          ) {
            stack.pop();
            indent = block.indent;
            continue;
          }
        }
        break;
      }
    }

    lines.push(" ".repeat(indent * 4) + statement);

    if (info.header) {
      stack.push({
        kind: info.kind,
        indent,
        name: info.name || "",
        hasBreak: false,
      });
      indent += 1;
      prev = { info, text: statement, indent: indent - 1, wasHeader: true };
    } else if (info.kind === "decorator") {
      prev = { info, text: statement, indent, wasHeader: false };
    } else {
      if (info.first === "break") {
        for (const entry of stack) entry.hasBreak = true;
      }
      prev = { info, text: statement, indent, wasHeader: false };
    }
  }
  return lines.join("\n");
}

export function formatFlattenedCode(code: string): string {
  if (!code || code.includes("\n")) return code;
  const formatted = formatFlattenedPython(code);
  return formatted.trim() || code;
}


interface FlattenedProseSplit {
  prose: string;
  code: string;
}

function looksLikeFlattenedCodeTail(tail: string): boolean {
  const value = tail.trim();
  if (value.length < 2 || /^[`~]/.test(value)) return false;
  if (
    /(?:^|[\s(])(?:def|class|for|while|if|import|from|return|print|pass|break|continue)\b/.test(
      value,
    )
  ) {
    return true;
  }
  if (
    /[A-Za-z_$][\w$.[\]'"]*\s*(?:\+=|-=|\*=|\/=|%=|=(?!=))/.test(value)
  ) {
    return true;
  }
  return /\b[A-Za-z_$][\w$]*\s*\(/.test(value);
}

function looksLikeProsePrefix(prefix: string): boolean {
  const value = prefix.trim();
  return value.split(/\s+/).length >= 2 && /[A-Za-z]{2,}\s+[A-Za-z]/.test(value);
}

function findQuestionProseCodeSplit(line: string): FlattenedProseSplit | null {
  if (!line.includes("?")) return null;
  let inBacktick = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === "`") {
      inBacktick = !inBacktick;
      continue;
    }
    if (inBacktick || char !== "?") continue;
    const prose = line.slice(0, index + 1).trim();
    const code = line.slice(index + 1).trim();
    if (!code || !looksLikeProsePrefix(prose)) continue;
    if (looksLikeFlattenedCodeTail(code)) return { prose, code };
  }
  return null;
}

function findColonProseCodeSplit(line: string): FlattenedProseSplit | null {
  if (!line.includes(":")) return null;
  let inBacktick = false;
  const cue =
    /\b(?:following(?:\s+(?:code|function|functions|program|expression|snippet|loop))?|code|program|function|functions|expression|expressions|snippet|loop|output|result)\s*:$/i;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === "`") {
      inBacktick = !inBacktick;
      continue;
    }
    if (inBacktick || char !== ":") continue;
    const prose = line.slice(0, index + 1).trim();
    const code = line.slice(index + 1).trim();
    if (!code || !cue.test(prose)) continue;
    if (looksLikeFlattenedCodeTail(code)) return { prose, code };
  }
  return null;
}

function findProseCodeSplit(line: string): FlattenedProseSplit | null {
  return findQuestionProseCodeSplit(line) ?? findColonProseCodeSplit(line);
}

function stripInlineCode(line: string): string {
  return line.replace(/`[^`\n]+`/g, " ");
}

function looksLikeCodeLine(rawLine: string, insideCode: boolean): boolean {
  const line = stripInlineCode(rawLine);
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (!insideCode && findProseCodeSplit(rawLine)) return false;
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
      const code = formatFlattenedCode(block.code);
      const language = block.language || detectLanguage(code);
      segments.push({
        type: "code",
        code,
        ...(language ? { language } : {}),
      });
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
        const rawCode = trimBlankLines(codeLines.join("\n")).replace(
          /^\n+|\n+$/g,
          "",
        );
        const code = formatFlattenedCode(rawCode);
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
  const hasSymbol =
    /[()[\]{}<>=+*/%!&|;]/.test(value) || /\s-\s/.test(value);
  const hasKeyword =
    /\b(?:for|while|if|elif|else|def|return|print|range|lambda)\b/.test(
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
    const code = formatFlattenedCode(item.value.trim());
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
    const code = formatFlattenedCode(item.value.trim());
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

function looksLikeInlineCall(callee: string, args: string): boolean {
  if (!args.trim() || args.includes("\n")) return false;
  if (/^[A-Z]\w*$/.test(callee) && /^[A-Z]\w*$/.test(args.trim())) return false;
  return (
    /[\[\]{}='"]/.test(args) ||
    /\b[A-Za-z_$][\w$]*\s*\(/.test(args) ||
    /,\s*[A-Za-z_$][\w$]*\s*=/.test(args) ||
    /\s-\s|[+*/%]/.test(args)
  );
}

function extractCallBlocks(text: string): ExtractionResult {
  const spans: InlineSpan[] = [];
  let index = 0;
  let inBacktick = false;
  while (index < text.length) {
    const char = text[index];
    if (char === "`") {
      inBacktick = !inBacktick;
      index += 1;
      continue;
    }
    if (inBacktick || char !== "(") {
      index += 1;
      continue;
    }
    const prefix = text.slice(0, index);
    const calleeMatch = prefix.match(/([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)$/);
    if (!calleeMatch) {
      index += 1;
      continue;
    }
    const calleeStart = index - calleeMatch[1].length;
    if (calleeStart > 0 && /[\w$]/.test(text[calleeStart - 1])) {
      index += 1;
      continue;
    }
    const close = findMatchingBracket(text, index, "(", ")");
    if (close === -1) {
      index += 1;
      continue;
    }
    const expression = text.slice(calleeStart, close + 1);
    const args = text.slice(index + 1, close);
    if (!looksLikeInlineCall(calleeMatch[1], args)) {
      index += 1;
      continue;
    }
    spans.push({
      start: calleeStart,
      end: close,
      value: expression,
    });
    index = close + 1;
  }
  if (spans.length === 0) return { text, blocks: [] };
  let output = "";
  let cursor = 0;
  const blocks: QuestionCodeBlock[] = [];
  spans.forEach((item, blockIndex) => {
    output += text.slice(cursor, item.start);
    const before = output.trimEnd();
    const label = spans.length > 1 ? `code ${blockIndex + 1}` : undefined;
    if (label) {
      output += label;
    } else if (!before.endsWith(":")) {
      output += "the code below";
    }
    const code = formatFlattenedCode(item.value.trim());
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

function extractAssignmentBlocks(text: string): ExtractionResult {
  const spans: InlineSpan[] = [];
  const re = /([A-Za-z_$][\w$.[\]'"]*)\s*=(?!=)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const lhsStart = match.index;
    if (lhsStart > 0 && /[\w$.$]/.test(text[lhsStart - 1])) continue;
    const prefix = text.slice(0, lhsStart);
    if ((prefix.match(/`/g)?.length ?? 0) % 2 === 1) continue;
    const opIndex = match.index + match[0].length - 1;
    let rhsStart = opIndex + 1;
    while (rhsStart < text.length && /\s/.test(text[rhsStart])) rhsStart += 1;
    if (rhsStart >= text.length) continue;
    let end = -1;
    const first = text[rhsStart];
    if (first === "[" || first === "{" || first === "(") {
      const close = first === "[" ? "]" : first === "{" ? "}" : ")";
      end = findMatchingBracket(text, rhsStart, first, close);
    } else if (first === "'" || first === '"') {
      let j = rhsStart + 1;
      while (j < text.length && text[j] !== first) {
        j += text[j] === "\\" ? 2 : 1;
      }
      if (j < text.length) end = j;
    } else {
      const call = text.slice(rhsStart).match(/^[A-Za-z_$][\w$.]*\s*\(/);
      if (call) {
        const open = rhsStart + call[0].indexOf("(");
        const close = findMatchingBracket(text, open, "(", ")");
        if (close !== -1) end = close;
      }
    }
    if (end < rhsStart) continue;
    const beforeWord = lhsStart > 0 ? text[lhsStart - 1] : "";
    if (beforeWord && /[A-Za-z0-9_$]/.test(beforeWord)) continue;
    spans.push({ start: lhsStart, end, value: text.slice(lhsStart, end + 1) });
    re.lastIndex = end + 1;
  }
  if (spans.length === 0) return { text, blocks: [] };
  let output = "";
  let cursor = 0;
  const blocks: QuestionCodeBlock[] = [];
  spans.forEach((item, blockIndex) => {
    output += text.slice(cursor, item.start);
    const before = output.trimEnd();
    const label = spans.length > 1 ? `code ${blockIndex + 1}` : undefined;
    if (label) {
      output += label;
    } else if (!before.endsWith(":")) {
      output += "the code below";
    }
    const code = formatFlattenedCode(item.value.trim());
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
  const code = formatFlattenedCode(expression);
  const language = detectLanguage(code);
  return {
    text: cleanInlineProse(before),
    blocks: [{ code, ...(language ? { language } : {}) }],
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

function splitInlineProseChunk(text: string): QuestionSegment[] {
  const backtick = extractBacktickBlocks(text);
  const bracket = extractBracketBlocks(backtick.text);
  const call = extractCallBlocks(bracket.text);
  const assignment = extractAssignmentBlocks(call.text);
  let prose = assignment.text;
  const blocks: QuestionCodeBlock[] = [
    ...backtick.blocks,
    ...bracket.blocks,
    ...call.blocks,
    ...assignment.blocks,
  ];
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

function splitProseSegment(text: string): QuestionSegment[] {
  const lines = text.split("\n");
  const segments: QuestionSegment[] = [];
  let proseLines: string[] = [];
  const flushProse = () => {
    if (proseLines.length === 0) return;
    const chunk = proseLines.join("\n");
    proseLines = [];
    if (!chunk.trim()) return;
    segments.push(...splitInlineProseChunk(chunk));
  };
  for (const line of lines) {
    const split = findProseCodeSplit(line);
    if (!split) {
      proseLines.push(line);
      continue;
    }
    proseLines.push(split.prose);
    flushProse();
    const code = formatFlattenedCode(split.code);
    const language = detectLanguage(code);
    segments.push({
      type: "code",
      code,
      ...(language ? { language } : {}),
    });
  }
  flushProse();
  return segments.length > 0 ? segments : [{ type: "text", text }];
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
      const raw = (node.textContent ?? "")
        .replace(/\r\n?/g, "\n")
        .replace(/^\n+|\n+$/g, "");
      if (raw.trim()) {
        const code = formatFlattenedCode(raw);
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
      const code = formatFlattenedCode(
        raw.replace(/\r\n?/g, "\n").replace(/^\n+|\n+$/g, ""),
      );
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
