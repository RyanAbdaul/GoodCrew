# Schema Diagram

Source of truth for table placement and relationships. Update this file in the same change
as any entity, migration, or relationship change.

Schemas group tables by the aggregate that owns their lifecycle:

| Schema | Owns | Tables |
|---|---|---|
| `identity` | accounts and global roles | `users`, `user_roles` |
| `workspace` | workspace lifecycle, membership, removals, chat, applicants | `workspaces`, `workspace_members`, `workspace_member_removal_requests`, `workspace_member_removal_approvals`, `chat_messages`, `workspace_applicants` (v1.1) |

## Current model

```mermaid
erDiagram
    users {
        uuid user_id PK
        string name
        string email UK
        string password_hash
        string oauth_provider
        string oauth_provider_id
        timestamptz created_at
        timestamptz updated_at
    }

    user_roles {
        uuid user_id PK, FK
        string role PK
    }

    workspaces {
        uuid workspace_id PK
        string title
        string description
        timestamptz due_date
        uuid owner_id FK
        timestamptz last_activity_at
        string status
        timestamptz created_at
        timestamptz updated_at
    }

    workspace_members {
        uuid workspace_id PK, FK
        uuid user_id PK, FK
        string workspace_role
        timestamptz joined_at
    }

    workspace_member_removal_requests {
        uuid request_id PK
        uuid workspace_id FK
        uuid target_user_id FK
        uuid requested_by FK
        string status
        int required_approvals
        timestamptz created_at
        timestamptz resolved_at
    }

    workspace_member_removal_approvals {
        uuid request_id PK, FK
        uuid user_id PK, FK
        string decision
        timestamptz decided_at
    }

    chat_messages {
        uuid id PK
        uuid workspace_id FK
        string message
        uuid sender_id FK
        timestamptz sent_at
        timestamptz updated_at
    }

    users ||--o{ user_roles : "has"
    users ||--o{ workspaces : "owns"
    users ||--o{ workspace_members : "joins"
    workspaces ||--o{ workspace_members : "has"
    workspaces ||--o{ workspace_member_removal_requests : "has"
    users ||--o{ workspace_member_removal_requests : "is target of"
    users ||--o{ workspace_member_removal_requests : "requests"
    workspace_member_removal_requests ||--o{ workspace_member_removal_approvals : "receives"
    users ||--o{ workspace_member_removal_approvals : "votes"
    workspaces ||--o{ chat_messages : "has"
    users ||--o{ chat_messages : "sends"
```

## Relationship rules

- `users` is the identity root. Tables in other schemas reference it by `user_id`.
- `users.password_hash` is null for OAuth-only accounts (currently GitHub). `oauth_provider` /
  `oauth_provider_id` are unique together and let a provider identity be linked to one
  account; both are null for password accounts.
- `workspaces.owner_id` must reference a `workspace_members` row with role `TEAM_LEAD`.
  The database enforces the FK to `identity.users`; the service enforces the role rule.
- `workspace_members` is the join between a workspace and a user, with the per-workspace
  role. Deleting a workspace or a user cascades to these rows.
- `workspace_member_removal_requests` are owned by a workspace. Deleting the workspace
  cascades. Only one `PENDING` request per target is allowed.
- `workspace_member_removal_approvals` are owned by a request. Deleting the request
  cascades.
- `chat_messages` are owned by a workspace. Deleting the workspace or the sending user
  cascades. `sender_id` references `identity.users`; membership is enforced by the service,
  not by the database.
- All workspace-owned children stay in the `workspace` schema.

## Planned for v1.1

`workspace.workspace_applicants` will be owned by a workspace and reference
`identity.users`. See `docs/codecrew v1.1.md`.
