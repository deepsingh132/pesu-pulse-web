#!/usr/bin/env node
/**
 * Pull-request policy gate for the privacy/data-sensitive PESU Pulse repo.
 *
 * Checks:
 *  - no secrets, environment files, databases, APKs, generated artifacts or
 *    oversized files in the PR diff (secret scanning runs separately in CI);
 *  - required privacy/security checklist items in the PR description;
 *  - useful failure messages so external contributors know what to fix.
 *
 * Runs from the repository root after actions/checkout with fetch-depth: 0.
 */
import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { basename } from "node:path";

const MAX_CHANGED_FILE_BYTES = 2_000_000;
const EVENT = process.env.EVENT_NAME || "";
const PR_AUTHOR = process.env.PR_AUTHOR || "";
const failures = [];

function git(args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
}

function changedFiles() {
  let args;
  if (EVENT === "pull_request") {
    const base = process.env.BASE_SHA;
    const head = process.env.HEAD_SHA;
    if (!base || !head) {
      failures.push("pull_request event is missing BASE_SHA or HEAD_SHA");
      return [];
    }
    args = ["diff", "--name-only", "-z", "--diff-filter=ACMRT", `${base}...${head}`];
  } else if (EVENT === "push") {
    const before = process.env.PUSH_BEFORE || "";
    const after = process.env.PUSH_AFTER || "";
    if (before && !/^0+$/.test(before) && after) {
      args = ["diff", "--name-only", "-z", "--diff-filter=ACMRT", before, after];
    } else {
      // New branch: policy checks still run against the tip commit when possible.
      try {
        args = ["diff-tree", "--no-commit-id", "--name-only", "-r", "-z", "--diff-filter=ACMRT", "HEAD"];
      } catch {
        return [];
      }
    }
  } else {
    return [];
  }
  try {
    const raw = git(args);
    return raw.split("\0").filter(Boolean);
  } catch (error) {
    failures.push(`could not compute changed files: ${String(error.message || error).split("\n")[0]}`);
    return [];
  }
}

const ALLOWED_ENV_FILES = new Set([".env.example", ".env.lab.example"]);

function forbiddenPathReason(path) {
  const lower = path.toLowerCase();
  const name = basename(lower);
  const segments = lower.split("/");

  if (name === ".env" || (name.startsWith(".env.") && !ALLOWED_ENV_FILES.has(name))) {
    return "environment/secret files must never be committed (only .env.example / .env.lab.example)";
  }
  if (
    [
      "node_modules",
      ".venv",
      "venv",
      "dist",
      "coverage",
      ".vercel",
      ".pytest_cache",
      "__pycache__",
      ".wrangler",
      "backups",
    ].includes(name) ||
    segments.some((segment) =>
      ["node_modules", ".venv", "venv", "dist", "coverage", ".vercel", ".pytest_cache", "__pycache__", ".wrangler", "backups"].includes(segment),
    )
  ) {
    return "generated/vendor/backup artifacts must not be committed";
  }
  if (lower === "backend/data" || lower.startsWith("backend/data/")) {
    return "backend/data is runtime data and must not be committed";
  }
  if (
    /\.(db|sqlite|sqlite3|db-wal|db-shm|dump|bak|apk|aab|apks|jks|keystore|p12|pfx|pem|key)$/i.test(
      lower,
    )
  ) {
    return "databases, APKs, keystores and private keys must not be committed";
  }
  if (
    [
      "deploy/cloudflare/.edge-secret",
      "deploy/cloudflare/.tunnel-token",
      "deploy/cloudflare/.dev.vars",
    ].includes(lower) ||
    lower.startsWith("deploy/cloudflare/.wrangler/")
  ) {
    return "deploy secrets/tunnel tokens must never be committed";
  }
  if (name === ".ds_store" || name.endsWith(".log")) {
    return "OS metadata and log files must not be committed";
  }
  return null;
}

const files = changedFiles();
for (const file of files) {
  const reason = forbiddenPathReason(file);
  if (reason) {
    failures.push(`${file}: ${reason}`);
    continue;
  }
  if (existsSync(file)) {
    let size = 0;
    try {
      size = statSync(file).size;
    } catch {
      size = 0;
    }
    if (size > MAX_CHANGED_FILE_BYTES) {
      failures.push(
        `${file}: ${size} bytes exceeds the ${MAX_CHANGED_FILE_BYTES}-byte gate; use reviewed external storage or split binary assets`,
      );
    }
  }
}

// Required privacy & security checklist for human-authored PRs. Dependabot and
// automation PRs skip the body template but still pass the policy/gitleaks gates
// and require maintainer approval.
const REQUIRED_CHECKS = [
  "No secrets, credentials, student data, databases, APKs, or generated artifacts are included.",
  "Privacy and data-minimisation impact has been reviewed.",
  "Tests were added or updated, and the relevant local checks pass.",
  "No unreviewed dependencies, external trackers, or analytics were added.",
];

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

if (EVENT === "pull_request") {
  const isBot = PR_AUTHOR === "dependabot[bot]" || PR_AUTHOR === "github-actions[bot]";
  if (!isBot) {
    const body = process.env.PR_BODY || "";
    for (const item of REQUIRED_CHECKS) {
      const checked = new RegExp(`^\\s*-\\s*\\[[xX]\\]\\s*${escapeRegExp(item)}`, "m");
      if (!checked.test(body)) {
        failures.push(`PR description must include a checked item: "- [x] ${item}"`);
      }
    }
  }
}

if (failures.length) {
  console.error("PR policy gate failed:\n");
  for (const failure of failures) console.error(`  - ${failure}`);
  console.error(
    "\nSee CONTRIBUTING.md and the PR template. Maintainer privacy/security review is required before merge.",
  );
  process.exit(1);
}

console.log(
  `PR policy gate passed${files.length ? ` (${files.length} changed file${files.length === 1 ? "" : "s"} checked)` : ""}.`,
);
