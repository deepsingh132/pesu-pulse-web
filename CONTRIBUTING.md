# Contributing

Thanks for taking a look at PESU Pulse. This repository is a source-available frontend
demo. Contributions to the frontend are welcome under the terms in `LICENSE.md`.

## Ground rules

- **Frontend only.** Do not add backend services, server configuration,
  deployment scripts, secrets, production URLs, or private infrastructure.
- **Sample data only.** Every name, email, SRN, mark, chat message, and
  screenshot must be clearly fictional. Never add real student data, real
  credentials, screenshots with personal information, or production dumps.
- **Student-facing scope.** Keep the demo focused on student flows and local
  mock mode; avoid adding staff/admin or account-security screens.
- **No API stability promise.** Routes, mock endpoints, types, and fixtures are
  illustrative and may change without notice. There is no public backend API.
- **Keep the demo self-contained.** `npm run dev` and `npm run build` must work
  without any network backend. Add or update mock handlers in `src/demo/` when
  adding a screen that needs data.
- **Respect third-party assets.** Only contribute assets you created or that
  are clearly licensed for this use. Keep the "unofficial, not affiliated with
  PES University" disclaimer in copy and docs.

## Development

Requirements: Node.js 20+ and npm.

```bash
npm ci
npm run dev
npm run typecheck
npm run build
```

The app auto-signs into the demo via the mock `/auth/me` endpoint. All demo
state lives in memory in the browser and resets on reload.

## Project layout

- `src/pages/` — student-facing route screens
- `src/components/` — shared UI and feature components
- `src/context/` — auth, tours, discovery, and toasts
- `src/lib/` — API client, offline cache, types, formatting, theme tokens
- `src/demo/` — sample fixtures and browser-side mock API
- `public/` — PWA manifest, icons, service worker, and metadata

## Pull requests

1. Keep changes focused and explain the user-facing reason in a sentence or two.
2. Run `npm run typecheck` and `npm run build`.
3. Include sample data for any new page state.
4. Do not include screenshots or text with real personal information.
5. By submitting a contribution you agree to license it under `LICENSE.md`.

## Licensing reminder

This is a custom source-available license, not an OSI-approved open-source
license. Contributions may be accepted into the demo and incorporated into
other project versions. Commercial reuse, hosted clones, and public deployments
are not permitted without prior written permission.
