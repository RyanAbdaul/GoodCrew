# AGENTS.md

Read this file before starting any task in this repository.

## Project

- Spring Boot 4.1.2 / Java 25, built with the Maven wrapper (`./mvnw`).
- PostgreSQL (see `compose.yaml`), schema managed by Flyway (`src/main/resources/db/migration`).
- JPA with `ddl-auto: validate` — entities must match migrations exactly.
- JWT authentication, Spring Security, Redis.
- Base package: `com.codecrew.app`.

## Workflow

1. Read this file.
2. Read the existing code around the feature before changing anything.
3. Plan the change.
4. Implement it following the conventions below.
5. Write the required tests.
6. Run `./mvnw test` and make sure it passes.

## Entity relationships and schemas

Before adding or changing an entity, study where it belongs:

1. Identify the aggregate that owns the entity's lifecycle.
2. List its relationships: parent, referenced entities, owned children, cardinality, and
   delete/cascade behavior.
3. Place the entity in the PostgreSQL schema of its owning aggregate. Do not default a
   new table to `public` just because it is easier.
4. Keep owned children in the same schema as their parent. A reference to another
   aggregate stays a foreign key into that aggregate's schema.
5. Update the schema diagram (`docs/schema.md`) in the same change. An entity or relation
   that is not on the diagram is not done.
6. Use `@Table(name = "...", schema = "...")` on JPA entities and qualify table names in
   Flyway migrations.
7. If an entity's schema is unclear, stop and ask rather than defaulting to `public`.

Schema map:

| Schema | Owns | Tables |
|---|---|---|
| `identity` | accounts and global roles | `users`, `user_roles` |
| `workspace` | workspace lifecycle, membership, removals, chat, applicants | `workspaces`, `workspace_members`, `workspace_member_removal_requests`, `workspace_member_removal_approvals`, `chat_messages`, `workspace_applicants` (v1.1) |

Never edit an applied migration. Move or restructure tables with a new migration and
update every affected `@Table` annotation in the same change.

## Testing requirements (mandatory)

For each feature added, create:

- **Unit tests** for business logic (Mockito + JUnit).
- **Integration tests** for persistence and/or HTTP behavior (Testcontainers PostgreSQL,
  following `TestcontainersConfiguration`).
- **Additional tests** for edge cases and error paths.

Use very basic syntax: one behavior per test, plain JUnit assertions
(`assertEquals`, `assertThrows`, etc.) or simple AssertJ. Avoid clever abstractions,
deep nesting, and shared mutable test state.

Use the AAA pattern with comment separators:

```java
@Test
void addsMemberWhenWorkspaceHasCapacity() {
    // Arrange
    Workspace workspace = ...;
    AddMemberRequest request = ...;

    // Act
    WorkspaceResponse result = service.addMember(...);

    // Assert
    assertEquals(2, result.members().size());
}
```

Rules:

- Always include all three `// Arrange`, `// Act`, `// Assert` separators, in that order.
- One logical assertion group per test; name the test after the behavior.
- Tests must be independent and must not rely on execution order.
- Every new public service method and endpoint gets at least a happy-path and a failure test.

## Code conventions

- Package layout: `controller`, `service`, `service/impl`, `repository`, `entity`, `dto`, `exception`, `config`, `security`.
- DTOs are grouped per domain area, split into request and response packages:
  `dto/auth/{request,response}`, `dto/user/response`, `dto/workspace/{request,response}`,
  `dto/workspacemember/{request,response}`, `dto/removal/response`,
  `dto/chat/{request,response}`, `dto/application/{request,response}`. Cross-cutting envelopes (`ApiError`, `PageResponse`) live in
  `dto/common`. Only create a request/response package when it actually contains DTOs.
- DTOs are Java records with `jakarta.validation` annotations and static `from(...)` mappers where useful.
- Entities: protected no-args constructor, static factory method, Lombok `@Getter` / `@Setter`.
- Database changes: new `V{n}__description.sql` migration; never edit an applied migration.
- Errors: a dedicated exception per case, mapped in `GlobalExceptionHandler` using the `ApiError` shape.
- OAuth: the GitHub flow lives in `security/oauth` (`GitHubOAuth2UserService`,
  `OAuth2LoginSuccessHandler`, `OAuthCodeStore`). It must end by issuing the normal JWT pair
  through `AuthenticationService.issueTokens`; never authenticate API calls with a session.
  See `docs/oauth.md`.
- Controllers: OpenAPI annotations (`@Tag`, `@Operation`, `@ApiResponses`, `@SecurityRequirement`) matching the existing style.
- Never commit secrets or real credentials.

## Definition of done

- Code compiles.
- Unit and integration tests are added and pass with `./mvnw test`.
- The Flyway migration runs against a clean database.
- API docs and `docs/` are updated when behavior or scope changes.
