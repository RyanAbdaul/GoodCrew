# AGENTS.md

Read this file before starting any task in this repository.

## Project

GoodCrew is a platform where computer-science students form small crews, work on real
projects, and track their progress.

- **Frontend:** React 19, Vite 8, TypeScript (strict), Tailwind CSS v4, Motion.
  Located in `frontend/`.
- **Backend:** Spring Boot 4.1.2 / Java 25, PostgreSQL, Flyway, Redis, JWT.
  Located in `backend/`. Its conventions live in `backend/AGENTS.md`.
- **Design source of truth:** `frontend reference/DESIGN_SPEC.md`, `logo-icon.svg`,
  `logo-full.svg`. Reference files are inputs, not application code.
- **Base API path:** `/api/v1`.

User-facing vocabulary maps to backend vocabulary:

| UI | Backend |
|---|---|
| Project | Workspace |
| Team / Crew | Workspace members |
| Team Lead | `TEAM_LEAD` |
| Crew score / XP | Derived on the client from real state |

---

## Commands

Run these from `frontend/` unless noted.

```bash
npm install
npm run dev          # http://localhost:5173, proxies /api to :8080
npm run build        # tsc -b && vite build
npm run typecheck    # tsc -b
npm run lint         # oxlint
npm test             # vitest run
npm run test:watch
npm run format       # prettier
```

Backend (from `backend/`):

```bash
./mvnw test
./mvnw spring-boot:run
docker compose up -d   # PostgreSQL + Redis, when needed
```

`vite.config.ts` proxies `/api` to `http://localhost:8080`. The backend CORS defaults
already allow `http://localhost:5173`.

Environment override: `VITE_API_URL` (defaults to `/api/v1`).

---

## Repository layout

```
frontend/src/
  api/           client.ts, types.ts, keys.ts, endpoints/, queries/, chat/socket.ts
  auth/          AuthProvider, tokenStore, RequireAuth
  components/    ui/ (design system), layout/, motion/, feedback/
  features/      landing, auth, dashboard, projects, project-detail, profile, gamification
  lib/           pure helpers (dates, format, gamification, streak, errors)
  stores/        Zustand client state (preferences)
  styles/        globals.css with @theme tokens
  test/          Vitest setup
  router.tsx     lazy route table
```

Rules:

- **Only `api/` may call `fetch`.** Components never touch the network directly.
- **Server state lives in TanStack Query.** Do not copy API data into Zustand.
- **Zustand is for client-only state** (preferences, toggles). Keep it small.
- **Forms use React Hook Form + Zod.** Schemas mirror backend Bean Validation.
- **Pages are route-lazy-loaded.** The app shell must not wait for page chunks.
- Use the `@/` alias instead of long relative paths.
- Import types with `import type` (`verbatimModuleSyntax` is enabled).

---

## API contract

### Authentication

| Method | Path | Access |
|---|---|---|
| POST | `/auth/register` | public |
| POST | `/auth/login` | public |
| POST | `/auth/refresh` | public |
| POST | `/auth/oauth/exchange` | public |
| GET | `/auth/me` | bearer |

- Send `Authorization: Bearer <accessToken>`.
- Access token: 15 minutes. Refresh token: 7 days.
- `AuthResponse` = `{ accessToken, refreshToken, tokenType, expiresIn, refreshExpiresIn, user }`.
- Access token is kept **in memory only**. The refresh token is persisted in
  `localStorage` so a reload can restore the session. Never persist the access token.
- A 401 triggers one single-flight `POST /auth/refresh`; queued requests replay once.
  A failed refresh clears the session and redirects to `/auth?next=…`.
- Proactive refresh runs 60 seconds before expiry and on tab visibility.

### Workspaces

| Method | Path | Access |
|---|---|---|
| POST | `/workspaces` | authenticated |
| GET | `/workspaces?status=&page=&size=` | authenticated, own workspaces only |
| GET | `/workspaces/explore?status=` | authenticated, discover workspaces regardless of membership |
| GET | `/workspaces/{id}` | member |
| PATCH | `/workspaces/{id}` | Team Lead |
| DELETE | `/workspaces/{id}` | Team Lead |
| PUT | `/workspaces/{id}/owner` | owner |
| POST | `/workspaces/{id}/activity` | member |
| GET | `/workspaces/{id}/members` | member |
| POST | `/workspaces/{id}/members` | Team Lead |
| PATCH | `/workspaces/{id}/members/{userId}` | Team Lead |
| DELETE | `/workspaces/{id}/members/{userId}` | Team Lead, or self |

### Applications

| Method | Path | Access |
|---|---|---|
| GET | `/applications?status=` | authenticated, current user's applications |
| GET | `/applications/{applicationId}` | applicant only, returns the CV file |
| GET | `/applications/workspaces/{workspaceId}?status=` | authenticated |
| POST | `/applications/workspaces/{workspaceId}` | authenticated |
| PATCH | `/applications` | authenticated |
| DELETE | `/applications/{applicationId}` | authenticated |

- Application lists are plain arrays, not `PageResponse`. So is `GET /workspaces/explore`
  (it ignores `page`/`size`); the Explore page filters and pages it locally with `lib/pagination.ts`.
  `ApplicationResponse.status` is a string; do not invent a client-only status enum.
- Apply sends `multipart/form-data` with only `cv` and returns `201` with no body.
- Replacing a CV sends `applicationId` and `cv` as multipart fields to `PATCH /applications` and
  returns `204`. Withdrawal returns `204`.
- The applicant UI accepts PDF/DOC/DOCX files up to 5 MB, following the design reference. The
  backend remains authoritative and its validation errors must be surfaced.
- `ApplicationResponse` contains IDs, status, and timestamps, but no workspace title or CV URL.

### Removal requests

| Method | Path | Access |
|---|---|---|
| POST | `/workspaces/{id}/members/{userId}/removal-requests` | Team Lead |
| GET | `/workspaces/{id}/removal-requests` | Team Lead |
| POST | `/workspaces/{id}/removal-requests/{requestId}/approve` | Team Lead |
| POST | `/workspaces/{id}/removal-requests/{requestId}/reject` | Team Lead |

### Chat

| Method | Path | Access |
|---|---|---|
| GET | `/workspaces/{id}/messages?page=&size=` | member |
| PATCH | `/workspaces/{id}/messages/{messageId}` | sender only |
| DELETE | `/workspaces/{id}/messages/{messageId}` | sender or Team Lead |

- History is newest first (`sent_at DESC, id DESC`); the UI reverses it for display.
  `size` is clamped 1–100; the chat tab loads 50 per page.
- Live messages use STOMP over SockJS at `/chat`:
  - send to `/app/workspaces/{id}/chat` with `{ "message": "..." }`;
  - subscribe to `/topic/workspaces/{id}/chat`;
  - every frame is `{ type: CREATED | UPDATED | DELETED, message: ChatMessageResponse }`.
- The bearer access token is sent in the STOMP `CONNECT` headers, not the WebSocket
  upgrade. The SockJS handshake is opened by default through
  `app.chat.insecure-handshake` in `application.yaml`; set
  `APP_CHAT_INSECURE_HANDSHAKE=false` to require HTTP authentication on `/chat/**`.
  STOMP `CONNECT` and `SUBSCRIBE` are still authenticated either way.
- The Vite dev server proxies `/chat` (HTTP and WebSocket) to `:8080`. Override the
  production URL with `VITE_CHAT_URL`; it defaults to `/chat`.
- The chat tab is client-side only while it is open. History and mutations stay on
  TanStack Query; STOMP events update that cache. Do not create a second source of truth.

### Crew AI

| Method | Path | Access |
|---|---|---|
| POST | `/ai/chat` | authenticated |

- Request body: `{ "workspaceId": "<workspaceId>", "conversationId": "<workspaceId>", "userPrompt": "..." }`.
  `workspaceId` authorizes the caller and selects the linked repository. The first thread uses
  the workspace id, so each project starts with its own conversation.
- There is no backend clear-memory endpoint. **Start new chat** clears the visible transcript
  and rotates the conversation id to `"<workspaceId>:<uuid>"`; the next prompt starts a fresh
  backend memory window while the old one is simply left unused.
- The response is **plain text**, not JSON. Use `apiTextRequest` from `api/client.ts`;
  `apiRequest` would try to parse the reply and fail.
- Beta scope: no history, rename, delete, streaming, or file-context endpoints. The backend
  keeps a short in-memory message window per conversation; the visible transcript is stored
  per user and workspace in `sessionStorage` so switching project tabs keeps the thread.
- The Crew AI side panel opens from the project header — it is **not** a project tab. It is
  lazy-loaded on first open, stays mounted while the project page is open, and is available
  from every tab. The header's expand icon opens the full-page chat at
  `/app/projects/:workspaceId/ai`; the full page can return to the side panel with
  `/app/projects/:workspaceId?ai=1`.
- Panel and full page share `useCrewAiConversation` and the same session-scoped transcript /
  conversation id. The full page is a route chunk and uses a centered conversation column with
  a project rail; do not duplicate the send/reset logic.
- The header's **Start new chat** icon clears the transcript and rotates the conversation id.
  It is the only reset control; do not add a confirmation dialog.
- The panel is resizable: drag the left edge, use the keyboard arrows on the resize handle,
  or use the header toggle. Width is clamped to 360–748px (70% wider than the 440px default)
  and persisted in `codecrew.prefs` through `stores/prefs.ts`.
- The Models and Reasoning controls are **demo-only**. They change labels locally and are
  never sent to `/ai/chat`; the custom model form (API key, base URL, model/deployment id,
  organization id, API version) does not contact a provider or store credentials. Selected
  model/reasoning metadata is persisted in `codecrew.prefs` so the panel and full page agree.
- The delayed hover hint is intentionally scoped to the project-header Crew AI button only.
  Do not add it to other controls.

### Workspace repository

| Method | Path | Access |
|---|---|---|
| GET | `/workspaces/{id}/repository` | member |
| PUT | `/workspaces/{id}/repository` | Team Lead |
| DELETE | `/workspaces/{id}/repository` | Team Lead |
| GET | `/workspaces/{id}/repository/tree?path=` | member |
| GET | `/workspaces/{id}/repository/file?path=` | member |
| GET | `/workspaces/{id}/repository/ai-context` | member |
| PUT | `/workspaces/{id}/repository/ai-context` | Team Lead |

- One GitHub repository per workspace (public, or private with the GitHub App installed). `GET` returns `204` when nothing is linked.
- `PUT` body is `{ "url": "https://github.com/owner/name" }`. Re-linking clears the pinned
  AI files. `DELETE` clears the link and the pins.
- `tree` returns direct children of `path` (`""` = root): directories first, then files.
- `file` returns one text file (max 200 KB). Binary files are `415`, oversized files `413`.
- `ai-context` body is `{ "paths": [...] }`, max 20 files. Paths must exist in the tree.
- Private repositories need the GoodCrew GitHub App (Contents: Read-only) installed on them;
  config is `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_SLUG`, `GITHUB_APP_PRIVATE_KEY_PATH` in
  `backend/.env`. The optional `GITHUB_TOKEN` only raises the public rate limit.
- Crew AI reads the whole repository (one zip download), pinned files first, capped at about
  75k tokens. Pinning now only sets priority.
- GitHub failures surface as `429` (rate limit), `502` (unreachable), or `404` (missing).
  Crew AI degrades gracefully: a GitHub failure means the prompt is sent without repo context.
- Repository state is TanStack Query state (`api/queries/repositories.ts`). The Repository tab
  is the only editor; the Overview card is read-only.
- Backend design, caching, and AI context budgeting: `backend/docs/repository.md`.

### Payload conventions

- IDs are UUID strings.
- Dates are ISO-8601 instants (`2026-10-29T10:00:00Z`). Convert
  `<input type="datetime-local">` with `fromDateTimeLocalValue` / `toDateTimeLocalValue`.
- Paged list: `{ content, page, size, totalElements, totalPages }`. Page is 0-based,
  size is clamped 1–100 server-side (frontend uses 9 for the card grid and 50 for chat).
- Errors always use `ApiError`:
  `{ timestamp, status, error, message, path, fieldErrors? }`.
  Surface `message` to users verbatim, and map `fieldErrors` onto form fields.
- `204 No Content` responses have no body.

### Enums — copy exactly

- `WorkspaceStatus`: `PENDING | ACTIVE | COMPLETED | CLOSED`
- `WorkspaceRole`: `TEAM_LEAD | FRONTEND_DEVELOPER | BACKEND_DEVELOPER |
  DATABASE_MANAGER | DEVOPS_ENGINEER | QA_ENGINEER | OTHER`
- `RemovalRequestStatus`: `PENDING | APPROVED | REJECTED | CANCELLED`
- `RemovalDecision`: `APPROVED | REJECTED`
- `AppRole`: `ROLE_USER | ROLE_ADMIN`

`src/api/types.ts` mirrors the backend DTO records. When a DTO changes, update the
TypeScript type in the same change.

### Business rules the UI must respect (backend is authoritative)

- Maximum **5 members** per workspace.
- A workspace has exactly one **owner**. The creator becomes owner and first Team Lead.
- Only the owner can transfer ownership. The new owner is promoted to Team Lead.
- A lead cannot remove or re-role another lead.
- The last Team Lead cannot be demoted.
- With **2+ Team Leads**, removing a regular member creates a removal request that
  requires every lead's approval. The requester's approval is recorded automatically.
- An owner cannot leave or demote themselves before transferring ownership.
- Deletion is blocked when the workspace is **21+ days old**, **ACTIVE**, and had
  **activity within the last 3 days**.
- New workspaces start as `PENDING` ("Forming").

The frontend may use these rules to enable/disable controls and explain why, but it must
never assume its own check is final. Always surface the API's `409` message.

---

## Design system

Tokens are declared in `src/styles/globals.css` under `@theme`. **Use token utilities in
component classes** instead of arbitrary hex values. The only exceptions are the avatar
gradient palette and SVG gradient props, which need concrete color strings.

| Token | Value | Use |
|---|---|---|
| `primary` | `#6D3CF0` | CTAs, active nav, links |
| `primary-hover` | `#5B2DD6` | hover/press |
| `primary-soft` | `#EEEAFD` | active nav, chips, icon tiles |
| `primary-softer` | `#F6F3FF` | panels, focus backgrounds |
| `canvas` | `#F8F7FF` | app background |
| `surface` | `#FFFFFF` | cards, bars |
| `line` | `#E6E3F5` | borders |
| `ink` | `#1E1B3A` | headings/body |
| `muted` | `#6B6880` | secondary text |
| `badge` | `#E11D74` | unread/notification accents |
| `success` / `warning` / `danger` | green / amber / red | status |

- Font: self-hosted **Plus Jakarta Sans Variable** (`@fontsource-variable`).
- Radii: buttons/inputs 8px (`rounded-btn`), cards 12px (`rounded-card`), tiles 10px.
- Shadow: `shadow-soft` default, `shadow-lift` hover, `shadow-pop` overlays.
- Spacing scale: 4 / 8 / 12 / 16 / 24 / 32 / 48.
- Max one primary filled CTA per card/section.
- Use the shared primitives in `components/ui` — do not rebuild Button, Card, Dialog,
  Input, Select, Tabs, Avatar, Badge, Skeleton, EmptyState, Pagination, or ProgressRing.
- Icons: Lucide outline, 16–20px.
- Cards may lift 2px on hover; controls press to `scale(0.985)`.
- Focus rings: `outline-primary` at ~55% with 2px offset. Never remove focus styles.

### Layout

- Sidebar `lg` (≥1024px) and up: 248px fixed. Below `lg`: drawer + bottom tab bar.
- Top bar: 64px, sticky, glass blur; command palette on `⌘K` / `Ctrl+K`.
- Content: max width 1240px, gutters 16/24/32.
- Breakpoints: `<640` mobile, `640–1023` tablet, `1024–1279` desktop, `≥1280` wide.
- Touch targets at least 44px on mobile. Respect `env(safe-area-inset-bottom)`.
- Prefer fluid type (`clamp()`) and stacked layouts over fixed widths.

---

## Motion language

Motion is part of the product personality but must never block work.

- Library: `motion` (`motion/react`). Respect `useReducedMotion` and the in-app
  preference (`stores/prefs.ts`). CSS falls back via `html.cc-reduce-motion`.
- Durations: micro 120–180ms, standard 200–260ms, entrance 380–500ms.
- Easing: `cubic-bezier(0.22, 1, 0.36, 1)`; springs `{ stiffness: 380–420, damping: 32–34 }`.
- Animate **transform and opacity only**. Never animate width/height/top/left in loops.
- Allowed patterns: page fade/rise, tab + nav `layoutId` indicators, 40ms stagger on
  first mount, card lift, skeleton→content crossfade, dialog scale/slide, drawer spring,
  XP/progress draw, achievement toast + confetti.
- Do not re-run entrance animations on refetch. Do not animate long lists item-by-item
  beyond the first viewport.
- Confetti is lazy-loaded and gated by the user's preference and reduced motion.

---

## Gamification rules

- Everything is **derived from real API data**. No fake counters.
- `src/lib/gamification.ts` is pure and unit-tested. Keep it that way.
- XP: projects 120 each, lead roles 180, completed 250, active 60, pending 20,
  unique teammates 40, full crews 100, owned projects 80, plus a 3/7/30-day
  activity bonus (80/40/15).
- Levels: 500 XP to level 2, then +175 XP per level. Names: Scout, Builder, Operator,
  Lead, Architect, Principal, Legend.
- Readiness: `(members / 5) * 55 + status weight` capped at 100.
- Achievements unlock from real metrics and are cached in `localStorage`
  (`codecrew.achievements`) so confetti fires once per browser.
- Streak is a local daily check-in (`codecrew.streak`), clearly presented as such.
- Never let gamification block a workflow or require extra API calls beyond the
  workspace details already needed.

---

## Performance

Budgets for the app shell:

- Initial JS ≤ ~220KB gzip; route chunks lazy.
- LCP < 2.0s, CLS < 0.05, INP < 200ms on a mid-tier laptop.
- Lighthouse accessibility ≥ 95.

Techniques already in place:

- Route-level `React.lazy` behind a `<Suspense>` inside the app shell.
- TanStack Query caching (`staleTime` 20–30s, `keepPreviousData` for paged lists).
- Single-flight token refresh; no request waterfalls on nav.
- `canvas-confetti` is dynamically imported.
- Fonts are self-hosted; brand art is SVG.
- Use `loading="lazy"` for non-critical images, explicit width/height, no layout shift.

Do not add a chart library, a second animation library, or a global state library for
server data.

---

## Accessibility

- Every icon-only button needs `aria-label`.
- Dialogs/menus come from Radix; keep their `Title`/`Description` (use `sr-only` when
  visually hidden).
- Tabs use `role="tablist"`, arrow-key navigation, and `aria-controls`/`aria-labelledby`.
- Forms: label + `aria-invalid` + `aria-describedby` pointing at the error.
- Live feedback uses Sonner toasts; key async changes also update visible text.
- Contrast: body text on canvas ≥ 4.5:1. Never encode status by color alone — pair with
  text or an icon.
- Respect reduced motion and keyboard-only navigation.

---

## Testing

- Framework: Vitest + Testing Library (jsdom). Setup: `src/test/setup.ts`.
- Test pure logic thoroughly: gamification, dates, formatting, streaks, error parsing.
- Test behavior, not implementation: render, click, assert visible output.
- Mock the network at the `fetch` boundary if a hook needs testing. Never depend on a
  running backend in unit tests.
- Every bug fix gets a regression test. Every new pure function in `lib/` gets a test.
- `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` must pass before
  considering work done.

---

## Known API gaps (by design)

Do not invent endpoints or fake data to hide these:

- No user search — members are added by UUID. Profile shows the member ID with copy.
- No profile editing — name/email/roles are read-only from `/auth/me`.
- Workspace discovery uses `GET /workspaces/explore` on the Explore page. `GET /workspaces`
  still returns only workspaces you belong to.
- No candidate acceptance/rejection endpoint is exposed, so team leads cannot review applicants
  yet. `GET /applications/{applicationId}` returns the CV to the applicant only. Do not fake
  review actions.
- No OAuth providers other than GitHub, no notifications, shared workspace files, or meetings.
- Crew AI is a beta text assistant. It has no history endpoint, clear-memory endpoint,
  streaming, citations, or real model routing. The model/reasoning pickers are demo UI only,
  and the custom model form does not connect to a provider or persist credentials. The
  transcript is client-side and the backend only remembers a short in-memory window per
  workspace; do not fake persistence or tool use. Repository context is the linked GitHub
  repository's text files (whole repo, size-capped) — there is no code search or write-back.
- Chat has no unread counts, read receipts, typing indicators, reactions, attachments,
  search, or cross-workspace inbox. Do not fake those in the UI.
- Gamification is client-derived and does not sync across devices.

When the backend adds a feature, add a typed endpoint in `api/endpoints`, a query key, a
query/mutation hook, then the UI. Keep the API layer boring.

---

## Security

- Never commit secrets or real credentials.
- Never use `dangerouslySetInnerHTML` with user data.
- Do not log tokens or full auth payloads.
- Treat backend `message` values as user-facing but render them as text only.
- Clear the query cache on sign-out (`queryClient.clear()`).

---

## Definition of done

- UI matches the reference tokens, spacing, and radii.
- Works on 375px, 768px, 1024px, and 1440px widths.
- Keyboard navigable; focus visible; reduced motion respected.
- Server state is cached/invalidated correctly; no stale member or role data after a
  mutation.
- Loading, empty, error, and offline states exist for every network surface.
- Tests added and green, typecheck clean, lint clean, production build succeeds.
- `AGENTS.md` and backend docs updated when behavior or scope changes.
