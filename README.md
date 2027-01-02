# PESU Pulse Web

Source-available frontend for **PESU Pulse**: a calmer student dashboard for your timetable, results and scholarship planner, attendance, study tools, course materials, exam mode, section chat, flashcards, AI Tutor, E-Clubs and study incentives.

This repository is the **public frontend source of truth** for the private PESU Pulse platform. It contains the web/PWA frontend code, frontend tests and UI components only. It does **not** contain the backend, database, credential vault, secret keys, production environment variables, deployment credentials, infrastructure config, real student data or private platform history.

> **Unofficial project.** Not affiliated with or endorsed by PES University or PESU Academy. See [`disclaimer.md`](disclaimer.md).
>
> **License:** Source-available, not OSI open-source. Reading, local evaluation and frontend contributions are allowed; commercial reuse, hosted clones and public deployments are not. See [`LICENSE.md`](LICENSE.md).

## Demo

![PESU Pulse 57-second product demo poster](public/demo-poster.jpg)

https://github.com/user-attachments/assets/11c0d018-bed3-40c9-b671-2f778bf3b512

Watch the **57-second product demo**: materials and indexed PDF search, flashcards, mock ISA, AI Tutor, Pulse Duels, notifications and assignments. Captions are included in the video; the poster, SRT sidecar and master video are also available in the [media-v1 release](https://github.com/deepsingh132/pesu-pulse-web/releases/tag/media-v1).

The demo uses a fictional demo account and synthetic course fixtures. Production is a separate private platform repository.

## Screenshots

UI of the PESU Pulse web frontend in this repository (fictional demo account, dark theme):

| Today dashboard | Results & scholarship planner |
| --- | --- |
| <img src="docs/screenshots/today-dashboard.png" alt="Today dashboard with next class, schedule, attendance summary, study streak and upcoming exams" width="100%"> | <img src="docs/screenshots/results-planner.png" alt="Results page with grade planner, SGPA projection and scholarship prediction" width="100%"> |
| **Attendance** | **Study** |
| <img src="docs/screenshots/attendance.png" alt="Attendance page with overall percentage, subject-wise breakdown and bunk simulator" width="100%"> | <img src="docs/screenshots/study-dark.png" alt="Study page with decks, review due cards, Study Buddy, AI Tutor and PDF annotations" width="100%"> |
| **Materials** | **Section** |
| <img src="docs/screenshots/materials.png" alt="Course materials page with subjects, PDF search and syllabus access" width="100%"> | <img src="docs/screenshots/section.png" alt="Section page with polls, notices, leaderboards and classmates" width="100%"> |
| **Pulse Duel** | **Exam mode** |
| <img src="docs/screenshots/pulse-duel.png" alt="Pulse Duel page with flashcard duels, challenges and solo-dolo mode" width="100%"> | <img src="docs/screenshots/exam-mode.png" alt="Exam mode with countdown, schedule, seating and syllabus checklist" width="100%"> |

## How contributions reach production

1. Open issues/PRs in this public repository. Frontend contributions are welcome, and issues use the provided issue forms.
2. CI verifies typechecking, tests + coverage thresholds, production build, dependency audit, privacy guardrails, policy checklist and secret scanning.
3. A maintainer reviews and merges accepted changes to public `main` (Code Owner approval is required).
4. A private-repo sync workflow imports the accepted public commit into the private `pesu-pulse` platform repository as a reviewed PR, recording the exact upstream commit.
5. The private platform repo runs the full frontend + backend/integration suite and promotes the change through staging before production deployment. Production deployment credentials exist only in the private repo.

Do not include backend code, deployment configs, secrets, real credentials or real student data in this repository.

## Local development

Requires Node.js 20+ and npm.

```bash
npm ci
npm run check        # typecheck + Vitest coverage + production build
npm run dev          # Vite dev server (UI screens; authenticated API flows need the private backend)
```

Useful commands:

| Command | Purpose |
| --- | --- |
| `npm test` | Vitest unit/component tests |
| `npm run test:ci` | Tests with coverage thresholds enforced |
| `npm run typecheck` | TypeScript project check |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run dev` | Vite dev server with `/api` proxy to `http://127.0.0.1:8000` |

The frontend talks to a private `/api` backend for authenticated data. Screens that require an authenticated session cannot complete real API calls without that backend; automated tests use mocked APIs and fictional fixtures. Never put real credentials, SRNs, tokens or student data into fixtures, issues or screenshots.

## Architecture

- **React 19 + Vite 6 + TypeScript**
- **Tailwind CSS 4** with centralized light/dark semantic tokens in `src/index.css`
- **React Router 7** client routes
- **dnd-kit** for dashboard widget layout, **lucide-react** icons, **pdfjs-dist** for PDF rendering
- **PWA shell** with manifest, icons, service worker and theme bootstrap

```text
public/            PWA manifest, icons, service worker, theme bootstrap
src/
  components/      shared UI, charts, chat widgets, modals, tour overlays
  context/         auth, discovery, platform tour, toasts
  lib/             API client, offline cache, types, theme, formatting
  pages/           web app screens
  test/            Vitest setup
docs/screenshots/  illustrative UI screenshots
```

## Tests and CI

Frontend CI runs:

- `npm ci` from the lockfile
- `npm run typecheck`
- `npm run test:ci` (Vitest + coverage gates)
- `npm run build`
- `npm audit --omit=dev --audit-level=high`
- `node scripts/ci/check-frontend-guardrails.mjs` (no external scripts/analytics, no unsafe storage of secrets, checked `dangerouslySetInnerHTML`, safe external links, no debug logging/eval)
- `node scripts/ci/check-pr-policy.mjs` (required PR privacy checklist, forbidden secret/database/APK/generated files, changed-file size gate)
- gitleaks secret scan across git history

See [`CONTRIBUTING.md`](CONTRIBUTING.md) and the PR template for the required checklist and local commands.

## Security

Report repository security issues privately as described in [`SECURITY.md`](SECURITY.md). Do not probe or test any external production service.

## License

Custom source-available license — see [`LICENSE.md`](LICENSE.md). Not affiliated with PES University; see [`disclaimer.md`](disclaimer.md).
