# GoodCrew — Frontend

React + TypeScript frontend for GoodCrew, where student developers form small crews and
ship real projects. The app is backed entirely by the Spring Boot API in `../backend`.

## Stack

- React 19 + Vite 8 + TypeScript (strict)
- Tailwind CSS v4 with design tokens in `src/styles/globals.css`
- TanStack Query for server state, Zustand for local preferences
- React Hook Form + Zod for forms
- Motion for animation, Radix for accessible dialogs/menus, Lucide icons
- Vitest + Testing Library

## Run it

The backend must be running on `http://localhost:8080` (PostgreSQL + Redis included).

```bash
npm install
npm run dev        # http://localhost:5173
```

`vite.config.ts` proxies `/api` and `/chat` (HTTP + WebSocket) to the backend, so no CORS
setup is needed in development.

Project chat works with a normal backend start. The SockJS handshake is enabled by default
through `app.chat.insecure-handshake` in the backend's `application.yaml`. STOMP `CONNECT`
and `SUBSCRIBE` frames still authenticate with the access token. Set
`APP_CHAT_INSECURE_HANDSHAKE=false` only if the handshake is authenticated another way.

To point at another API:

```bash
VITE_API_URL=https://api.example.com/api/v1 npm run dev
```

If chat is hosted separately, also set `VITE_CHAT_URL=https://api.example.com/chat`.
Copy `.env.example` to `.env.local` for local overrides. The backend must allow the
frontend origin through `APP_CORS_ALLOWED_ORIGINS`.

## Scripts

| Script              | Purpose                      |
| ------------------- | ---------------------------- |
| `npm run dev`       | Vite dev server              |
| `npm run build`     | Typecheck + production build |
| `npm run typecheck` | TypeScript only              |
| `npm run lint`      | oxlint                       |
| `npm test`          | Vitest suite                 |
| `npm run preview`   | Preview the production build |
| `npm run format`    | Prettier                     |

## Features

- Landing page with live product mock, feature walkthrough, and animated hero
- Register / log in (JWT access + refresh, silent session restore)
- Dashboard with crew score, levels, streaks, quests, and achievements derived from real
  project data
- Projects list with status filters and pagination
- Project detail with overview, live crew chat, team management, ownership transfer,
  removal approvals, settings, and guarded deletion
- Workspace applications with multipart CV upload, status tracking, CV replacement, and withdrawal
- Profile with member ID sharing, achievements, and local preferences
- Responsive app shell: sidebar → drawer → bottom navigation
- Command palette (`⌘K` / `Ctrl+K`)
- Reduced-motion and celebration-effect preferences

## API

All calls go through `src/api/client.ts`, which handles bearer tokens, single-flight
refresh on 401, and the backend `ApiError` shape. Types mirror the backend DTOs in
`src/api/types.ts`. Chat history and moderation use the same client; live messages use
STOMP over SockJS and update the TanStack Query cache in place. Application CVs use
`multipart/form-data`; the client leaves the browser-generated multipart boundary intact.

Read `../AGENTS.md` for the full API contract, business rules, design tokens, motion
language, testing requirements, and known backend gaps.
