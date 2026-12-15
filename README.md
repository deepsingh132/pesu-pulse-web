# PESU Pulse — Frontend Demo

An unofficial, source-available frontend showcase of **PESU Pulse**: a calmer
student dashboard for attendance, timetables, results, exam countdowns,
section chat, flashcards, and study incentives.

This repository contains the **student-facing frontend** and runs fully in a
browser using a client-side mock API and sample data. It does **not** include
the backend, real accounts, credentials, production configuration, or
staff/admin screens.

> **Unofficial project.** Not affiliated with or endorsed by PES University or
> PESU Academy. All names, marks, chats, and attendance records in the demo are
> fictional. See [`disclaimer.md`](disclaimer.md).
>
> **License:** Source-available, not OSI open-source. Reading, local
> evaluation, and frontend contributions are allowed; commercial reuse,
> hosted clones, and public deployments are not. See [`LICENSE.md`](LICENSE.md).

## Demo highlights

![Today dashboard](docs/screenshots/today-dashboard.png)

| Attendance | Exam mode |
| --- | --- |
| ![Attendance](docs/screenshots/attendance.png) | ![Exam mode](docs/screenshots/exam-mode.png) |

| Study · dark |
| --- |
| ![Study](docs/screenshots/study-dark.png) |

The screenshots use the same sample profile (`Aarav Sharma`) and fictional
classmates shown in the app.

## What is inside

- **Today & attendance** — sample attendance percentages, bunk budgets,
  trend chart, subject drill-down, and low-attendance alerts.
- **Timetable, results & exam mode** — weekly schedule, ISA/ESA/semester grades,
  grade planner, exam countdown with ticking seconds, and a study plan.
- **Section & E-Clubs** — notices, polls, lost & found, study groups, doubts,
  shared decks, and club chat.
- **Chat** — section room, direct messages, requests, wallpaper, reply/delete,
  and prefetched top conversations.
- **Study** — flashcard decks and review flow, study analytics, Study Buddy
  shell, ESA paper vault metadata, and a clipboard prompt builder.
- **Pulse Duel, leaderboards, achievements & rewards** — playful study
  incentives built on the sample profile.
- **Notifications, profile, invite, share inbox & settings** — appearance,
  accessibility, privacy preferences, and demo mock interactions.

### Not included

- Backend services, database, scheduler, OCR/AI pipelines, and deployment config.
- Staff/admin screens and moderation/operations tooling.
- Authentication, account-security and credential-linking screens.
- Real student data, credentials, production URLs, and production assets.

## Run the demo locally

Requires Node.js 20+ and npm.

```bash
npm ci
npm run dev
```

Open the local Vite URL (usually <http://localhost:5173>). The demo
auto-authenticates as the sample profile `Aarav Sharma` and intercepts every
`/api/*` request with the in-browser mock API.

```bash
npm run typecheck   # TypeScript project check
npm run build       # Production build into dist/
npm run preview     # Preview the built demo locally
```

There is no backend to configure. Demo state is kept in memory and resets on
page reload. Service-worker registration is disabled in development; the built
app includes the static app-shell service worker and PWA manifest.

## How the mock API works

- `src/demo/mockApi.ts` installs a `window.fetch` interceptor for same-origin
  `/api/*` requests and routes them to in-memory handlers. Mutations such as
  sending a chat message, voting in a poll, reviewing a card, or toggling a
  setting update local demo state for the current session.
- `src/demo/state.ts` holds the sample fixtures (profile, subjects, exams,
  decks, members, messages, clubs, rewards, etc.).
- `src/lib/api.ts` keeps the same small typed client used by the UI; because
  the mock intercepts at the browser `fetch` layer, no production host or proxy
  is needed.
- Realtime WebSocket connections are disabled in demo mode; chat and duel
  screens use their existing polling fallbacks.

To add a new demo screen, add a fixture in `src/demo/state.ts` and handle its
endpoint in `src/demo/mockApi.ts`.

## Architecture

- **React 19 + Vite 6 + TypeScript**
- **Tailwind CSS 4** with centralized light/dark semantic tokens in
  `src/index.css`
- **React Router 7** for the client-side routes
- **dnd-kit** for dashboard widget layout, **lucide-react** for icons,
  **pdfjs-dist** for the PDF viewer shell
- **PWA shell** with manifest, icons, and a minimal service worker

```text
public/            PWA manifest, icons, service worker, theme bootstrap
src/
  components/      reusable UI, charts, chat widgets, tour overlays
  context/         auth, discovery, onboarding tour, toasts
  demo/            sample fixtures + browser-side mock API
  lib/             API client, offline cache, types, theme, formatting
  pages/           student-facing screens
docs/screenshots/  demo screenshots
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite with the browser mock API |
| `npm run build` | Typecheck and build the static demo |
| `npm run preview` | Preview the production build locally |
| `npm run typecheck` | Run TypeScript without emitting |

## Contributing

Frontend contributions are welcome under the repository license. Please read
[`CONTRIBUTING.md`](CONTRIBUTING.md) first. Use sample data only, keep the demo self-contained, and do not add
backend or account-security code.

## Security

This repository has no backend or real user data. Please report repository-only
issues privately as described in [`SECURITY.md`](SECURITY.md). Do not probe any
external service.

## Project status

PESU Pulse is maintained with day-to-day resilience in mind: the client handles normal variations in portal responses and layout so routine changes do not break the experience. Because it is an unofficial project that depends on an external service, there is no guarantee it will keep working indefinitely; larger upstream changes may require a follow-up update.

## License

Custom source-available license — see [`LICENSE.md`](LICENSE.md). Not affiliated
with PES University; see [`disclaimer.md`](disclaimer.md).
