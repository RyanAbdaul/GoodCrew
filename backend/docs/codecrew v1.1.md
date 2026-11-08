# Code Crew v1.1 — Workspace Applicants

Status: planned, not implemented. Nothing in this document exists in code yet.

## Goal

Let users apply to a workspace, and let a workspace team lead accept an applicant.
An accepted applicant becomes an official member of the workspace.

## Data model

```sql
CREATE TABLE workspace.workspace_applicants (
    applicant_id  UUID PRIMARY KEY,
    workspace_id  UUID        NOT NULL,
    user_id       UUID        NOT NULL,
    application   TEXT        NOT NULL,   -- storage key for the uploaded PDF
    status        VARCHAR(32) NOT NULL,   -- PENDING | ACCEPTED | REJECTED
    applied_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    reviewed_at   TIMESTAMPTZ,
    CONSTRAINT fk_workspace_applicants_workspace FOREIGN KEY (workspace_id)
        REFERENCES workspace.workspaces (workspace_id) ON DELETE CASCADE,
    CONSTRAINT fk_workspace_applicants_user FOREIGN KEY (user_id)
        REFERENCES identity.users (user_id) ON DELETE CASCADE,
    CONSTRAINT uq_workspace_applicants_workspace_user UNIQUE (workspace_id, user_id),
    CONSTRAINT ck_workspace_applicants_status
        CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED'))
);
```

Notes:

- `applicant_id` uses UUID v7, like the other entities.
- One application per user per workspace, enforced by the unique constraint.
- `application` stores the PDF reference only. The file itself is not stored in Postgres.

## PDF storage

Not decided yet. Options:

1. Object storage (S3-compatible): store `workspace-applicants/{workspaceId}/{userId}.pdf`,
   keep the key in `application`. Recommended.
2. Local filesystem under a configured directory. Simple for development, not durable.

Requirements for either option:

- Only PDF content type accepted.
- Maximum size enforced (suggest 10 MB).
- Upload must be authenticated and tied to the applicant's own user id.
- Download is restricted to the applicant and workspace team leads.

## Flow

1. `POST /api/v1/workspaces/{id}/applications` (multipart) — authenticated user uploads a PDF.
2. A `workspace_applicants` row is created with status `PENDING`.
3. Team lead lists applications: `GET /api/v1/workspaces/{id}/applications`.
4. Team lead accepts or rejects: `PATCH /api/v1/workspaces/{id}/applications/{applicantId}`.
5. On accept, in one transaction:
   - verify the workspace still has fewer than 5 members;
   - insert a `workspace_members` row with the role chosen by the team lead;
   - set applicant status to `ACCEPTED` and record `reviewed_at`.
6. On reject, only the status and `reviewed_at` change.

## Business rules

- A user cannot apply twice to the same workspace.
- A user who is already a member cannot apply.
- A workspace with 5 members cannot accept an application (409).
- Only a `TEAM_LEAD` of the workspace can accept or reject.
- Rejected applicants may re-apply only if the application row is deleted first (open question).
- Applications to `COMPLETED` or `CLOSED` workspaces are rejected.

## Endpoints (planned)

| Method | Path | Access |
|---|---|---|
| POST | `/api/v1/workspaces/{id}/applications` | authenticated, non-member |
| GET | `/api/v1/workspaces/{id}/applications` | team lead |
| GET | `/api/v1/workspaces/{id}/applications/{applicantId}` | team lead or applicant |
| PATCH | `/api/v1/workspaces/{id}/applications/{applicantId}` | team lead |
| DELETE | `/api/v1/workspaces/{id}/applications/{applicantId}` | applicant, while pending |

## Open questions

- Which storage backend, and who owns file cleanup when an application is deleted?
- Should applicants see each other's applications? Current assumption: no.
- Should rejection include a reason visible to the applicant?
- Can a rejected applicant apply again, or is the decision final?
- Should accepting an applicant notify them (email / in-app)?
