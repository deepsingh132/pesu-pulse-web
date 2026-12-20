#!/usr/bin/env node
/**
 * Static privacy/data-safety guardrails for the web client.
 *
 * These checks are intentionally deterministic and fast so every pull request
 * can run them. They complement the unit tests, gitleaks secret scan and the
 * backend privacy tests. They are not a substitute for human privacy review.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const FRONTEND = ROOT;
const SRC = join(FRONTEND, "src");
const failures = [];

function rel(path) {
  return relative(ROOT, path).split(sep).join("/");
}

function record(file, message) {
  failures.push(`${rel(file)}: ${message}`);
}

function walk(dir, extensions) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(full, extensions));
    } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

function lineOf(text, index) {
  return text.slice(0, index).split("\n").length;
}

// 1. index.html must only load local scripts (no third-party scripts/analytics).
const indexHtmlPath = join(FRONTEND, "index.html");
const indexHtml = readFileSync(indexHtmlPath, "utf8");
if (/<script[^>]+\bsrc\s*=\s*["'](?:https?:)?\/\//i.test(indexHtml)) {
  record(indexHtmlPath, "external <script src> is not allowed without privacy/security review");
}
if (/<script(?![^>]*\bsrc\s*=)[^>]*>/i.test(indexHtml)) {
  record(indexHtmlPath, "inline <script> is not allowed; use a local file reviewed by the pipeline");
}

// 2. Files that may render stored HTML through dangerouslySetInnerHTML.
// The backend sanitizes card HTML with an allowlist before it reaches the client;
// any new sink must be explicitly reviewed and added here.
const HTML_SINK_ALLOWLIST = new Set([
  "src/pages/Study.tsx",
  "src/pages/SharedDeck.tsx",
  // Shared renderer for backend-sanitized card HTML and card media; also
  // strips <pre>/<code> blocks so they render in the shared code block UI.
  "src/components/QuestionText.tsx",
]);

const ANALYTICS_RE =
  /posthog|google-analytics|googletagmanager|gtag\s*\(|mixpanel|segment\.io|amplitude|hotjar|sentry\.io|datadog/gi;
const SENSITIVE_STORAGE_RE =
  /localStorage\.(?:setItem|getItem)\([^\n]*(?:password|token|secret|credential|api[_-]?key|mfa)/i;

const sourceFiles = walk(SRC, [".ts", ".tsx", ".js", ".jsx"]).filter(
  (file) => !/\.(test|spec)\.(ts|tsx|js|jsx)$/.test(file) && !rel(file).includes("/src/test/"),
);

for (const file of sourceFiles) {
  const text = readFileSync(file, "utf8");
  const path = rel(file);

  const checks = [
    [/\beval\s*\(/, "eval() is forbidden in frontend code"],
    [/\bnew Function\s*\(/, "new Function() is forbidden in frontend code"],
    [/\bdocument\.write\s*\(/, "document.write() is forbidden in frontend code"],
    [/\bconsole\.(?:log|debug)\s*\(/, "debug console logging is not allowed in committed frontend code"],
    [SENSITIVE_STORAGE_RE, "do not persist credentials/tokens/secrets in browser localStorage"],
    [/\bsessionStorage\.(?:setItem|getItem)\([^\n]*(?:password|token|secret|credential|api[_-]?key|mfa)/i, "do not persist credentials/tokens/secrets in sessionStorage"],
    [/\bfetch\s*\(\s*["'`]https?:\/\//, "direct cross-origin fetch() requires privacy/egress review"],
    [/\bnew WebSocket\s*\(\s*["'`]wss?:\/\//, "direct cross-origin WebSocket requires privacy/egress review"],
    [/\bsendBeacon\s*\(/, "navigator.sendBeacon() requires privacy/egress review"],
  ];
  for (const [regex, message] of checks) {
    const match = regex.exec(text);
    if (match) record(file, `line ${lineOf(text, match.index)}: ${message}`);
  }

  const analytics = ANALYTICS_RE.exec(text);
  if (analytics) {
    record(file, `line ${lineOf(text, analytics.index)}: third-party analytics/tracker reference is not allowed (${analytics[0]})`);
  }
  ANALYTICS_RE.lastIndex = 0;

  if (text.includes("dangerouslySetInnerHTML") && !HTML_SINK_ALLOWLIST.has(path)) {
    record(file, "dangerouslySetInnerHTML is not allowlisted; sanitized HTML sinks need security review");
  }

  // Every new-tab link must be protected against reverse tabnabbing.
  const tagRe = /<a\b[^>]*\btarget\s*=\s*["']_blank["'][^>]*>/g;
  let tag;
  while ((tag = tagRe.exec(text))) {
    const snippet = tag[0];
    const relMatch = /\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*["'`]([^"'`]*)["'`]\s*\})/.exec(snippet);
    const relValue = (relMatch?.[1] ?? relMatch?.[2] ?? relMatch?.[3] ?? "").toLowerCase();
    if (!relValue.includes("noopener") && !relValue.includes("noreferrer")) {
      record(file, `line ${lineOf(text, tag.index)}: target="_blank" link must include rel="noopener" or rel="noreferrer"`);
    }
  }
}

// 3. Local public scripts must not load third-party analytics either.
for (const file of walk(join(FRONTEND, "public"), [".js"])) {
  const text = readFileSync(file, "utf8");
  const analytics = ANALYTICS_RE.exec(text);
  if (analytics) {
    record(file, `third-party analytics/tracker reference is not allowed (${analytics[0]})`);
  }
  ANALYTICS_RE.lastIndex = 0;
}

if (failures.length) {
  console.error("Frontend privacy/data-safety guardrails failed:\n");
  for (const failure of failures) console.error(`  - ${failure}`);
  console.error(
    "\nIf a change is intentional, request maintainer security/privacy review and document it in the PR before updating the guardrail allowlist.",
  );
  process.exit(1);
}

console.log(
  `Frontend privacy/data-safety guardrails passed (${sourceFiles.length} source files checked).`,
);
