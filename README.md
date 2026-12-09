# cockpit-keylime-webtool

A [Cockpit](https://cockpit-project.org/) plugin that provides the Keylime Webtool monitoring dashboard inside the Cockpit web console.

## Overview

This plugin integrates the [Keylime Monitoring Dashboard](https://github.com/keylime-webtool) into Cockpit, providing a native system administration experience for monitoring Keylime remote attestation infrastructure. It communicates with `keylime-webtool-backend` (Rust/Axum) for all data.

## Architecture

```
Browser → Cockpit (:9090) → cockpit-bridge
    → cockpit.http() → keylime-webtool-backend (:8080)
    → websocket-stream1 → backend WebSocket (/ws/events)
```

## Prerequisites

- Cockpit >= 300
- `keylime-webtool-backend` running on localhost:8080
- Keylime installed (`/etc/keylime` must exist for the plugin to appear)

## Installation

### RPM (Fedora/RHEL)

```bash
sudo dnf install cockpit-keylime-webtool
```

### Development

```bash
npm install
npm run build
sudo ln -sfn $(pwd)/dist /usr/share/cockpit/keylime
```

Then open Cockpit at `https://localhost:9090` and look for "Keylime Webtool" in the sidebar.

## Development

```bash
npm run watch    # rebuild on file changes
npm run lint     # ESLint (zero warnings allowed)
npm run typecheck # TypeScript check
```

## Project Structure

Aligned with the standalone `keylime-webtool-frontend` wherever the Cockpit
environment allows:

```
src/
├── api/          # one module per domain (agents, alerts, ...), cockpit.http() transport
├── components/
│   ├── common/   # shared presentational widgets (DataTable, KpiCard, charts)
│   ├── Layout/   # navigation/shell components
│   └── notifications/ # notification bell, toasts, real-time provider (FR-096/FR-100)
├── hooks/        # usePageLocation, useWebSocket, useMarkNotificationRead
├── pages/        # one PascalCase directory per module (Agents/, Dashboard/, ...)
├── store/        # Zustand stores (cockpitAuth, visualizationStore)
├── test/         # test setup, cockpit mock, app-level tests
├── types/        # domain types mirroring the backend contract
└── utils/        # envMode, notificationDisplay, format helpers
```

Imports use the `@/` alias for cross-directory references, and API modules
use the same method names as the frontend (`agentsApi.list()`,
`attestationsApi.summary()`, ...). Where the frontend's contract drifts from
what `keylime-webtool-backend` actually serves, this plugin follows the
backend.

## Features

- Fleet dashboard with KPI overview
- Agent list with filtering, search, and detail views
- Agent failure-event context: verifier severity level, last event id,
  and per-agent notification history (FR-099)
- Attestation analytics (timeline, failures, incidents)
- Policy management (CRUD, versioning, impact analysis)
- Certificate monitoring (expiry tracking, chain validation)
- Alert management with the full lifecycle (acknowledge, investigate,
  resolve, dismiss, escalate — FR-047) and URL-driven filters; actions
  are Operator+ only (SR-003)
- Notification bell with unread badge, filterable panel, and critical
  toasts that auto-dismiss after 8 s and deep-link into the Alert
  Center (FR-009, FR-096, FR-100); real-time updates arrive on the
  backend `notifications` WebSocket channel
- Performance monitoring
- Audit log with hash chain verification, severity filtering, and
  CSV/JSON export (FR-042, FR-061)
- Integration status monitoring with list and topology views; the
  topology SSH Connect action renders only in Production environment
  mode for Operator+ users (FR-086)
- Settings: Keylime connection URLs with Mock/Production environment
  mode switching and auto-detection (FR-074)

## Roles

The Cockpit PAM session provides the user; roles map from Unix groups
(SR-003, SR-030):

- `keylime-admin` → Admin
- `keylime-operator` → Operator
- anything else → Viewer (read-only)

Role-denied controls (alert lifecycle actions, notification mark-as-read,
topology SSH Connect, policy management buttons) are not rendered for
viewers.

## Tech Stack

- React 19 + TypeScript (strict)
- PatternFly 6 (Cockpit-native UI)
- esbuild (Cockpit standard bundler)
- Zustand (client state) + TanStack React Query (server state)
- cockpit.http() + websocket-stream1 (Cockpit-native transport)

## License

Apache-2.0
