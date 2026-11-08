# Code Crew — Project Overview & CV Highlights

> **Real Projects. Real Teams. Build Your Future.**

Code Crew is a full-stack collaboration platform for computer-science students who want to gain practical experience by building projects in small teams. Students can create or join project workspaces, take on technical roles, communicate through persistent real-time chat, manage crew membership, and track their progress through data-derived gamification.

The project is more than a CRUD application: its strongest engineering work is in **secure authentication, real-time collaboration, transactional team governance, database integrity, automated integration testing, and a disciplined frontend architecture**.

## What does the product currently do?

- Supports email/password registration and login, plus GitHub OAuth.
- Lets authenticated users create and manage project workspaces of up to five members.
- Supports seven technical crew roles, ownership transfer, and Team Lead permissions.
- Provides workspace overview, team management, settings, and guarded deletion workflows.
- Provides persistent workspace chat with live messages, history, editing, deletion, and reconnection handling.
- Requires approval from multiple Team Leads for applicable member-removal workflows.
- Derives XP, levels, readiness, quests, and achievements from actual workspace data.
- Offers a responsive application shell, keyboard command palette, accessible dialogs and tabs, and reduced-motion support.

In backend terminology, a user-facing **Project** is a **Workspace**, and a **Team/Crew** is the workspace's membership.

## Technology stack

| Area | Technologies |
|---|---|
| Frontend | React 19, strict TypeScript, Vite 8, Tailwind CSS v4, Motion |
| Server state and forms | TanStack Query, Zustand for client preferences, React Hook Form, Zod |
| Backend | Spring Boot 4.1.2, Java 25, Spring MVC, Spring Data JPA, Spring Security |
| Data and infrastructure | PostgreSQL, Flyway, Redis, Docker Compose |
| Real-time communication | STOMP over SockJS, with REST for chat history and moderation |
| API quality | Typed REST contracts, Jakarta Bean Validation, OpenAPI documentation, consistent API errors |
| Testing | JUnit, Mockito, Testcontainers PostgreSQL/Redis, Vitest, Testing Library |

## The strongest CV highlights

### 1. Secure authentication and session management

- Implemented stateless JWT authentication with separate access and refresh token types.
- Used BCrypt strength 12 for password hashing and short-lived access tokens.
- Integrated GitHub OAuth with local account resolution and verified-email fallback.
- Protected OAuth login by exchanging a **60-second, single-use Redis code**, rather than placing JWTs in the redirect URL.
- Built frontend single-flight refresh so concurrent `401` responses share one refresh request before replaying failed requests once.
- Added proactive token renewal, session restoration, and query-cache cleanup on sign-out.

**Why it stands out:** this demonstrates practical knowledge of authentication lifecycle, browser token handling, OAuth security, and concurrent network behavior—not just a login form.

### 2. Secure, persistent real-time collaboration

- Built workspace chat using Spring STOMP/SockJS and PostgreSQL-backed message history.
- Authenticated STOMP `CONNECT` frames and authorized every workspace subscription using membership checks.
- Broadcast create, update, and delete events only **after the database transaction commits**, preventing clients from seeing rolled-back changes.
- Implemented paginated history, message editing and moderation, reconnects, heartbeats, and visible connection states.
- Reconciled socket events with TanStack Query caches, including deduplication and updates across loaded pages.
- Preserved scroll position when loading older messages and retained drafts after failed sends.

**Why it stands out:** it combines WebSocket security, transactional consistency, persistence, cache synchronization, and real user-experience edge cases.

### 3. Transactional business rules and concurrency control

- Enforced five-member workspace capacity and exactly one owner per workspace.
- Implemented ownership transfer, role hierarchy, last-Team-Lead protection, and activity-aware deletion guards.
- Built a multi-lead removal-request workflow with recorded approvals, duplicate-vote prevention, and automatic removal after the required approvals.
- Used pessimistic database locks around capacity and pending-removal checks.
- Backed application rules with relational constraints, including a partial unique index allowing only one pending removal request per target.
- Surfaced rule violations through consistent HTTP `409` responses instead of relying on frontend checks.

**Why it stands out:** the system protects important invariants at the service and database layers, including when requests race or the UI is bypassed.

### 4. Maintainable full-stack architecture

- Organized the backend into controllers, services, repositories, entities, DTOs, security, and centralized exception handling.
- Used versioned Flyway migrations with Hibernate schema validation and aggregate-oriented PostgreSQL schemas.
- Mirrored backend DTOs in strict TypeScript and restricted all frontend `fetch` calls to a dedicated API layer.
- Kept server state in TanStack Query and limited Zustand to client-only preferences.
- Used React Hook Form and Zod validation aligned with backend validation and field-level API errors.

**Why it stands out:** the architecture makes contracts, ownership, validation, and state management explicit and maintainable.

### 5. Tested engineering behavior with real infrastructure

- Added unit tests for business logic and security behavior using JUnit and Mockito.
- Added integration tests using Testcontainers-managed PostgreSQL and Redis.
- Tested schema migrations, workspace governance, OAuth single-use exchange, HTTP behavior, and secured STOMP communication.
- Covered failure cases such as unauthenticated socket connections and non-member chat sends or subscriptions.
- Added frontend tests for token refresh, chat cache behavior, failed sends, gamification, dates, streaks, formatting, and reusable UI behavior.

**Why it stands out:** the test strategy verifies important behavior against real infrastructure rather than relying entirely on mocks.

### 6. Polished, accessible, performance-conscious frontend

- Added route-level lazy loading, a separately loaded chat surface, and dynamically imported celebration effects.
- Built responsive desktop, tablet, and mobile navigation with mobile safe-area support.
- Used accessible Radix primitives, keyboard-navigable tabs and command palette, labelled controls, visible focus states, and live chat semantics.
- Supported both operating-system and in-app reduced-motion preferences.
- Derived gamification from real API data through pure, tested functions instead of hardcoded dashboard counters.

**Why it stands out:** technical functionality is paired with usability, accessibility, and frontend performance discipline.

## Copy-ready CV project entry

### Code Crew — Full-Stack Student Collaboration Platform

**Technologies:** React, TypeScript, Spring Boot, Java, PostgreSQL, Redis, Flyway, STOMP/SockJS, TanStack Query, Docker, JUnit, Testcontainers, Vitest

Built a full-stack platform where computer-science students form five-person project crews, collaborate through persistent real-time chat, manage technical roles and ownership, and track progress through data-driven gamification.

- **Developed a secure full-stack platform** using React, strict TypeScript, Spring Boot, PostgreSQL, and Redis, with typed REST contracts, Flyway migrations, centralized validation, and consistent API error handling.
- **Engineered JWT and GitHub OAuth authentication** with BCrypt password hashing, single-use Redis authorization-code exchange, single-flight token refresh, proactive session renewal, and safe request replay.
- **Built secure real-time workspace chat** with STOMP/SockJS, membership-authorized subscriptions, after-commit event delivery, infinite history, reconnection handling, and deduplicated client-cache updates.
- **Implemented transactional crew-governance workflows** for ownership transfer, role hierarchy, capacity enforcement, and multi-lead member-removal approvals, using database constraints and pessimistic locking to protect concurrent operations.
- **Created a responsive, accessible interface** with route-level code splitting, keyboard navigation, reduced-motion support, and gamification calculated from real workspace data.
- **Established automated unit and integration testing** with JUnit, Mockito, Testcontainers, Vitest, and Testing Library, including tests against real PostgreSQL, Redis, HTTP, and secured STOMP infrastructure.

### Compact CV version

**Code Crew — React, TypeScript, Spring Boot, PostgreSQL, Redis**  
Full-stack student collaboration platform with secure workspace management, real-time chat, and data-driven progress tracking.

- Built secured STOMP/SockJS chat with membership authorization, persistent history, transactional after-commit broadcasts, reconnection, and synchronized client caches.
- Implemented JWT/GitHub OAuth authentication and transactional team workflows using Redis-backed single-use OAuth codes, database constraints, and pessimistic locking.
- Delivered a responsive, accessible React frontend and automated backend/frontend tests, including Testcontainers integration tests against PostgreSQL and Redis.

## Interview talking points

1. **Why are chat broadcasts sent after commit?**  
   Publishing before commit could expose a message that later rolls back. Registering broadcasts after commit keeps subscriber state consistent with PostgreSQL.

2. **How does the frontend handle several expired requests at once?**  
   Concurrent `401` responses share one refresh promise. Each original request is replayed at most once, preventing a refresh storm and avoiding authentication loops.

3. **Why are database locks and constraints necessary if the UI disables invalid actions?**  
   Users can bypass the UI, and multiple valid-looking requests can arrive concurrently. Transactions, locks, and constraints enforce invariants at the authoritative layer.

4. **Why use TanStack Query instead of copying API data into global client state?**  
   TanStack Query owns caching, invalidation, pagination, and request lifecycle. Socket events update that same cache, so chat does not develop a second source of truth.

5. **Why exchange an OAuth code instead of redirecting with JWTs?**  
   The short-lived, single-use Redis code keeps the actual token pair out of the redirect URL and is consumed atomically during exchange.

6. **How is correctness verified?**  
   Unit tests isolate business rules, while Testcontainers and random-port STOMP tests exercise real persistence, Redis behavior, authentication, authorization, and message delivery.

## Future direction — planned, not implemented

### Explicit v1.1 roadmap: workspace applicants

The backend roadmap defines a future application workflow in which:

- A non-member applies to a workspace by uploading a PDF/CV.
- Each user can have only one application per workspace.
- Team Leads can list applications and accept or reject them.
- Acceptance transactionally rechecks crew capacity, adds the member with a selected role, and updates the application status.
- Only the applicant and workspace Team Leads can download the application.
- S3-compatible object storage is the recommended option; local filesystem storage is the simpler development alternative. The final storage decision remains open.

This is a documented plan only. The applicant entity, migration, endpoints, file storage, and frontend application flow have not been implemented.

### Broader design vision

The design reference also explores project discovery, shared files, meetings, an AI assistant, richer editable profiles, notifications, additional OAuth providers, and enhanced chat features such as unread counts, reactions, attachments, search, and presence.

These are **design ideas or known gaps**, not completed features or a committed release schedule. They are useful for discussing product direction, but should not appear on a CV as work already delivered.

## Current technical boundaries

- Workspace discovery and user search are not implemented; members are currently added by UUID.
- Gamification is calculated on the client. Achievement-seen state and daily check-in streaks are browser-local rather than synchronized across devices.
- The current in-memory STOMP broker does not relay messages across multiple backend instances.
- The SockJS handshake is open by default, but STOMP connection authentication and workspace subscription authorization remain enforced.
- Recording workspace activity is available through the API, but normal chat activity is not yet automatically connected to it.

These boundaries are useful interview material: they show an awareness of what remains necessary for production scaling and future product development.

## Repository evidence map

| Area | Main evidence |
|---|---|
| Authentication | `backend/src/main/java/com/codecrew/app/security/`, `backend/src/main/java/com/codecrew/app/service/impl/JwtServiceImpl.java`, `frontend/src/api/client.ts`, `frontend/src/auth/` |
| Real-time chat | `backend/src/main/java/com/codecrew/app/service/impl/ChatServiceImpl.java`, `backend/src/main/java/com/codecrew/app/security/StompAuthenticationInterceptor.java`, `frontend/src/api/chat/socket.ts`, `frontend/src/features/project-detail/chat/` |
| Workspace rules | `backend/src/main/java/com/codecrew/app/service/impl/WorkspaceServiceImpl.java`, `backend/src/main/java/com/codecrew/app/service/impl/WorkspaceRemovalServiceImpl.java`, `backend/docs/workspace-rules.md` |
| Persistence | `backend/src/main/resources/db/migration/`, `backend/docs/schema.md` |
| Frontend architecture | `frontend/src/api/`, `frontend/src/router.tsx`, `frontend/src/components/`, `frontend/src/stores/prefs.ts` |
| Gamification | `frontend/src/lib/gamification.ts`, `frontend/src/features/gamification/` |
| Testing | `backend/src/test/`, `frontend/src/**/*.test.ts`, `frontend/src/**/*.test.tsx` |
| Future applicants | `backend/docs/codecrew v1.1.md` |
| Product vision | `frontend reference/DESIGN_SPEC.md` |

## Verification note

This document is based on a source-code and documentation scan, not a fresh build or test run. Existing backend Surefire reports dated **5 November 2026** record **130 tests across 21 suites with zero failures, errors, or skips**. A source scan also found **47 frontend test cases across eight test files**; their current passing status was not independently verified during the scan. Performance budgets and accessibility scores in project documentation are targets, not measured claims used in the CV bullets above.
