# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**cockpit-keylime-webtool** is a [Cockpit](https://cockpit-project.org/) plugin that provides the Keylime Webtool monitoring dashboard inside the Cockpit web console. It communicates with `keylime-webtool-backend` (Rust/Axum on `:8080`) — it does **not** talk to Keylime verifier/registrar directly.

## Architecture

```
Browser → Cockpit (:9090) → cockpit-bridge
    → cockpit.http({ port: 8080 }) → keylime-webtool-backend REST API
    → websocket-stream1 channel    → keylime-webtool-backend WebSocket (/ws/events)
```

- **REST**: All API calls go through `cockpit.http()` — the bridge proxies server-side. Never use `fetch()` or `XMLHttpRequest` (Cockpit CSP blocks them).
- **WebSocket**: Uses `cockpit.channel({ payload: "websocket-stream1" })` instead of browser `WebSocket`.
- **Auth**: Cockpit PAM session handles user authentication. Backend auth uses mTLS certs managed by cockpit-bridge.
- **Routing**: `cockpit.location` (hash-based) — no React Router.
- **Theming**: Inherited from Cockpit shell (OS-level dark/light).

## Build & Dev Commands

```bash
npm install                           # install dependencies
npm run build                         # production build (dist/)
npm run watch                         # dev build with file watching
npm run typecheck                     # TypeScript type check (tsc --noEmit)
npm run lint                          # ESLint
make devel-install                    # symlink dist/ to ~/.local/share/cockpit/keylime
make devel-uninstall                  # remove dev symlink
```

## Packaging (RPM)

```bash
make                                  # build dist/ (production)
make dist                             # create release tarball (.tar.xz)
make rpm                              # build binary RPM locally
make srpm                             # build source RPM
make clean                            # remove all build artifacts
```

The spec template lives at `packaging/cockpit-keylime-webtool.spec.in`. The Makefile renders it with the version (from `git describe`) and bundled npm Provides.

## Tech Stack

- **React 19** + **TypeScript 7** (native `tsc`, strict, no `any`); `typescript` is an npm alias to `@typescript/typescript6` so typescript-eslint keeps working until it supports the TS 7 API directly
- **PatternFly 6** exclusively (visual consistency with Cockpit core)
- **esbuild** for bundling (not Vite/webpack)
- **Zustand** for client state, **TanStack React Query** for server state
- **cockpit.js** loaded as global via `<script>` tag; typed via `src/types/cockpit.d.ts`

## Key Constraints

- No `eval()`, `innerHTML`, or dynamic script injection
- No direct HTTP calls — always `cockpit.http()` or `websocket-stream1`
- No React Router — use `cockpit.location.go()` for navigation
- All domain types in `src/types/` mirror the standalone frontend types exactly (same backend contract)
- API modules in `src/api/` wrap `cockpit.http()` and unwrap the backend's `{ success, data, error, timestamp, request_id }` envelope
- RPM installs to `/usr/share/cockpit/keylime/`

## Frontend Alignment

This plugin is kept aligned with `keylime-webtool-frontend` (structure, naming,
and conventions) wherever the Cockpit environment allows:

- **Structure**: one PascalCase directory per module under `src/pages/`
  (e.g. `pages/Agents/AgentList.tsx`), shared presentational components in
  `src/components/common/`, shell/navigation components in
  `src/components/Layout/`, notification UI in
  `src/components/notifications/`, tests co-located in `__tests__/`
  directories.
- **Naming**: page components match the frontend names
  (`AgentList`, `AgentDetail`, `Dashboard`, ...); API modules export
  `<domain>Api` objects with frontend method names
  (`list`, `get`, `summary`, `timeline`, `imaLog`, ...).
- **Imports**: `@/` alias for cross-directory imports (configured in
  `tsconfig.json`, `vitest.config.ts`, and `build.js`), relative imports
  within the same directory.
- **Style**: 2-space indent, single quotes, semicolons — enforced by ESLint
  with `--max-warnings 0`.
- **Divergence by design**: PatternFly instead of custom CSS,
  `cockpit.location` instead of React Router, `cockpit.http()` instead of
  axios, PAM-based `store/cockpitAuth.ts` instead of JWT `authStore`.
- **Contract conflicts**: when the frontend's types or endpoints drift from
  what `keylime-webtool-backend` actually serves, this plugin follows the
  backend (verified against the backend source), not the frontend.
  Known divergences: the backend exposes a single `/ws/events` WebSocket
  endpoint with a `?channel=` pre-subscribe parameter (not per-channel
  URLs), the audit export serves raw files without the JSON envelope
  (`apiGetRaw`), the policies API keeps `approve`/`assignmentMatrix`
  endpoints the frontend dropped, `envMode` detection ignores the backend
  URL (fixed at 127.0.0.1:8080 by cockpit-bridge), and audit-log export
  uses a fallback filename (cockpit.http exposes no response headers).
  The FR-115 alert fields (`dedup_key`, `occurrence_count`,
  `last_seen_timestamp`) and the `threshold_breach` type are optional in
  the UI until the backend emits them; the stubbed endpoints
  (`GET/POST /api/attestations/incidents*`, `PUT /api/alerts/thresholds`,
  compliance export) must degrade gracefully and are never polled in a
  loop.
- **RBAC (SR-003/SR-030)**: roles come from the Cockpit PAM session
  groups via `useCockpitAuth`; role-denied controls (alert lifecycle
  actions, notification mark-as-read, topology SSH Connect) must not be
  rendered for viewers.

## Related Repositories

| Repository | Role |
|------------|------|
| `keylime-webtool-backend` | REST + WebSocket API server; consumes Keylime APIs via mTLS |
| `keylime-webtool-frontend` | Standalone React SPA dashboard (shares types/API contract) |
| `keylime-webtool-doc` | SRS specification and architecture docs |

## License

Apache-2.0
