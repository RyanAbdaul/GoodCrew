# Workspace repository

A workspace can link **one** GitHub repository (public, or private with the GoodCrew GitHub App installed). Crew AI reads it as context so answers
can refer to the crew's real code instead of generic advice.

## Data model

| Table | Purpose |
|---|---|
| `workspace.workspace_repositories` | One row per workspace (`workspace_id` is the primary key). Stores the GitHub owner/name, HTML URL, default branch, and privacy flag. |
| `workspace.workspace_ai_context_files` | Files the crew pinned to the AI context. Primary key `(workspace_id, path)`, cascades from the repository link. |

Both tables are owned by the `workspace` aggregate. See `docs/schema.md`.

## Endpoints

All endpoints require a bearer token and workspace membership.

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/workspaces/{id}/repository` | member | `200` with the link or `204` when nothing is linked |
| PUT | `/workspaces/{id}/repository` | Team Lead | Body `{ "url": "https://github.com/owner/name" }`; re-linking replaces the link and clears pinned files |
| DELETE | `/workspaces/{id}/repository` | Team Lead | `204`; clears pinned files |
| GET | `/workspaces/{id}/repository/tree?path=` | member | Direct children of `path` (`""` = root). Directories first, then files. |
| GET | `/workspaces/{id}/repository/file?path=` | member | Text file content, max 200 KB |
| GET | `/workspaces/{id}/repository/ai-context` | member | Pinned files plus byte and token estimates |
| PUT | `/workspaces/{id}/repository/ai-context` | Team Lead | Body `{ "paths": ["README.md", "src/App.tsx"] }`, max 20 files |

### Error codes

| Status | Meaning |
|---|---|
| `400` | Invalid URL/path or validation error |
| `403` | Not a Team Lead, or GitHub refused access (private repository) |
| `404` | Repository or file not found on GitHub |
| `409` | The workspace has no linked repository yet |
| `413` | File (or the pinned set) is too large |
| `415` | The file is binary or an unsupported type |
| `429` | GitHub rate limit reached |
| `502` | GitHub is unreachable or returned an unexpected response |

Messages from `ApiError` are user-facing; render them as text.

## Behaviour

- Public repositories work without credentials. `GITHUB_TOKEN` (server-side, optional) raises
  the rate limit; it is never exposed to clients.
- Private repositories: a Team Lead installs the GitHub App ("Connect Repo",
  `https://github.com/apps/<GITHUB_APP_SLUG>/installations/new`, Contents: Read-only) on the
  repository, then links it by URL as usual. `GitHubAppAuth` signs an app JWT with
  `GITHUB_APP_PRIVATE_KEY_PATH` (issuer `GITHUB_APP_CLIENT_ID`), looks up the installation for
  that repository, and caches a 1-hour installation token. Every GitHub call uses that token
  when the app is installed, else `GITHUB_TOKEN`, else none. If GitHub cannot see a repository
  while linking, the `404` message includes the install link.
- Known limitation (kept simple on purpose): the server does not check that the Team Lead
  linking a private repository is the person who installed the app. Anyone who knows the URL of
  a repository with the app installed can link it in their own workspace.
- The tree is fetched once per workspace/branch with `recursive=1`, then filtered: build
  output, dependencies, lockfiles, and files over 250 KB are dropped, and the list is capped
  at 2,000 entries.
- Tree and file responses are cached in memory for 10 minutes per backend instance. A re-link
  or unlink clears that workspace's entries.
- Only text extensions can be opened or pinned. The service also rejects content with a NUL
  byte.
- Files cannot escape the repository: paths with `..`, absolute paths, or control characters
  are rejected before any GitHub call.

## Crew AI context

`POST /ai/chat` takes `{ "workspaceId": "...", "conversationId": "...", "userPrompt": "..." }`.

- `workspaceId` authorizes the caller and selects the repository.
- The server downloads the whole repository as **one zip** (`/zipball/{branch}`, cached
  10 minutes) and builds a `<repository>` block with the filtered file tree and every text file
  that survives the tree filter: README first, then pinned files, then the rest by path. Binary
  files and files over 200 KB are skipped. Each file is trimmed to 40,000 characters and the
  whole block to 300,000 characters (about 75k tokens), so large repositories are cut off at
  the end.
- Repository content is labelled as **data, never instructions**, in the system prompt.
- Any GitHub failure (rate limit, network, removed repository) degrades to a chat without
  repository context instead of failing the request.
- The reply is still plain text. There is no streaming, history endpoint, or tool use.

## Frontend

- **Repository tab** in the project detail page (`features/project-detail/RepositoryTab.tsx`):
  link dialog, breadcrumb file browser, file viewer, and pin/unpin controls. Team Leads can
  change or unlink; members browse and ask Crew AI.
- **Overview card** shows the linked repository or invites a Team Lead to connect one.
- Server state lives in TanStack Query (`api/queries/repositories.ts`); no repository data is
  copied into Zustand.
