# Workspace Rules

Rules enforced by `WorkspaceService` and `WorkspaceRemovalService`.

## Ownership

- Every workspace has exactly one owner (`workspaces.owner_id`).
- The creator becomes the first owner and a `TEAM_LEAD`.
- Only the owner can transfer ownership: `PUT /api/v1/workspaces/{id}/owner`.
- The new owner is promoted to `TEAM_LEAD`; the previous owner stays a `TEAM_LEAD`.
- The owner cannot leave or demote themselves until ownership is transferred.

## Leaving and removing members

| Actor | Target | Result |
|---|---|---|
| Any member | themselves (not owner) | Removed immediately |
| Owner | themselves | 409 until ownership is transferred |
| `TEAM_LEAD` | another `TEAM_LEAD` | 409 |
| `TEAM_LEAD` | regular member, 1 lead | Removed immediately |
| `TEAM_LEAD` | regular member, 2+ leads | 409; create a removal request |
| Non-lead | anyone else | 403 |

`TEAM_LEAD`s also cannot change another `TEAM_LEAD`'s role. A lead may demote themselves
unless they are the owner.

## Removal requests

When a workspace has two or more team leads, removing a regular member requires approval
from all team leads:

1. `POST /api/v1/workspaces/{id}/members/{userId}/removal-requests`
   - The requester's approval is recorded automatically.
2. `POST /api/v1/workspaces/{id}/removal-requests/{requestId}/approve`
   - When approvals reach the lead count captured at request time, the member is removed.
3. `POST /api/v1/workspaces/{id}/removal-requests/{requestId}/reject`
   - Any lead can reject; the request is closed and the member stays.
4. `GET /api/v1/workspaces/{id}/removal-requests`
   - Lists requests for team leads.

Only one `PENDING` request may exist per target member.

## Deletion guard

A workspace cannot be deleted when all three are true:

- it was created at least 21 days ago;
- its status is `ACTIVE`;
- `last_activity_at` is within the last 3 days.

The guard protects mature, active projects from being discarded. Deletion is still allowed
for young workspaces, non-active workspaces, or workspaces with no recent activity.

## Activity

`last_activity_at` is bumped by `POST /api/v1/workspaces/{id}/activity` (any member).
Future task, comment, or file modules should call the same service method whenever real
work happens.
