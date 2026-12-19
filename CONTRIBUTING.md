# Contributing to PESU Pulse Web

Thanks for your interest in contributing to the PESU Pulse frontend. This repository is the public frontend source of truth; accepted changes are synced into the private PESU Pulse platform repository after review and then go through its full staging/production gates.

## Ground rules

- **Frontend only.** Do not add backend services, databases, credential vaults, infrastructure/deployment config, secrets, production environment variables, real PESU endpoints requiring auth, or private platform code.
- **No real data.** Use fictional fixtures only. Never include real student names, SRNs, emails, passwords, session tokens, API keys, OTPs, screenshots with personal information, or production data.
- **Privacy-by-default.** Do not add third-party analytics, trackers, advertising, session replay or unreviewed external origins/scripts. New dependencies or external services need maintainer privacy/security review.
- **Keep changes scoped.** Explain the user-facing change and include tests for behaviour changes.
- **Licensing.** By submitting a contribution you agree it is licensed under `LICENSE.md`; keep attribution, license and disclaimer notices.

## Pull requests

Open PRs against `main`. Protected branch rules require:

- all CI checks passing (`policy`, `frontend`, `required`),
- maintainer / Code Owner approval,
- resolved review conversations and a linear history,
- the required privacy & security checklist in the PR template — keep and check all four items.

CI runs typecheck, Vitest tests with coverage thresholds, production build, production dependency audit, privacy guardrails, repo policy checks and gitleaks secret scanning. Do not bypass or weaken these checks in a feature PR; policy/CI changes require explicit maintainer review.

## Local checks

Requires Node.js 20+.

```bash
npm ci
npm run check
node scripts/ci/check-frontend-guardrails.mjs
```

Useful commands:

- `npm test` — Vitest tests
- `npm run test:ci` — tests with coverage thresholds
- `npm run typecheck` — TypeScript check
- `npm run build` — production build
- `npm run dev` — Vite dev server (authenticated keys need the private backend; UI/tests work without it)

## Sensitive areas

Extra maintainer review is required for changes touching authentication/session UX, admin/staff UI, credential/API-key UI, AI/email/push/GIF flows, offline cache/IndexedDB, HTML rendering, `Trust`/`Settings` copy, dependencies, scripts/CI or `.github/`.

## Reporting security issues

Do not open public issues for vulnerabilities. Follow [`SECURITY.md`](SECURITY.md) and report privately through GitHub Security Advisories for this repository.

## Review and sync

Maintainers merge accepted PRs to public `main`. A sync workflow in the private platform repo imports the exact accepted commit into the private frontend tree for full integration testing. Production deployment happens only from the private repository after staging verification.
