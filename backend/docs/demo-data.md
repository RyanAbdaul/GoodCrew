# Demo data (local development only)

`DemoDataSeeder` creates a ready-to-use crew so the frontend has real accounts to sign in
with. It is **off by default** and gated by a property, so it never runs in production.

## Enable it

```bash
# one-off seed (start, seed, stop the server yourself)
APP_DEMO_DATA_ENABLED=true ./mvnw spring-boot:run

# or as a JVM/property override
./mvnw spring-boot:run -Dspring-boot.run.arguments=--app.demo-data.enabled=true
```

The seeder runs after the application context starts, is idempotent (if `test1@gmail.com`
already exists it does nothing), and logs what it created.

## Accounts

Every account uses the password **`test12345`**.

| Email | Name | Workspace role |
|---|---|---|
| `test1@gmail.com` | Test One | `TEAM_LEAD` (workspace owner) |
| `test2@gmail.com` | Test Two | `FRONTEND_DEVELOPER` |
| `test3@gmail.com` | Test Three | `BACKEND_DEVELOPER` |
| `test4@gmail.com` | Test Four | `DATABASE_MANAGER` |
| `test5@gmail.com` | Test Five | `DEVOPS_ENGINEER` |

All five are global `ROLE_USER` accounts; the different roles above are the per-workspace
roles the UI displays.

## What is created

- Five users in `identity.users` (BCrypt-hashed passwords, same encoder as registration).
- One workspace **Demo Crew** in `workspace.workspaces`, status `PENDING` ("Forming"),
  due 30 days after seeding, owned by `test1@gmail.com`.
- Five `workspace.workspace_members` rows, one per role listed above.
- No chat messages, removal requests, or applicants.

Because the whole crew is seeded directly, the "one owner must also be a team lead" rule is
respected: `test1@gmail.com` is both the owner and the only `TEAM_LEAD`.

## Resetting

To re-seed, delete the demo users and workspace from the local database (or recreate the
volume) and start with `APP_DEMO_DATA_ENABLED=true` again.

```bash
docker compose down -v
docker compose up -d
APP_DEMO_DATA_ENABLED=true ./mvnw spring-boot:run
```
