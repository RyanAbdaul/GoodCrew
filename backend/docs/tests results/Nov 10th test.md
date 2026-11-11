# Nov 10th Backend Test Results

## Scope and method

- Ran the complete Maven test suite.
- Started the real Spring Boot application against an isolated PostgreSQL database and Redis instance.
- Ran 38 live HTTP requests covering registration, workspace creation, and every application endpoint.
- Verified database rows and CV bytes directly after important requests.
- Used two registered users: a workspace owner and an applicant.
- Because first-time application creation failed, a pending application was inserted directly into the isolated database to test listing, update, and delete behavior.
- No application source code was changed. The temporary application process and isolated containers were removed after testing.

Environment: Spring Boot 4.1.2, Java 27 runtime, PostgreSQL 18.4, Redis, Maven wrapper.

## Overall result

**The existing automated suite is green, but the application workflow is not working correctly end to end.**

- `./mvnw test`: **PASS — 144 tests, 0 failures, 0 errors, 0 skipped**.
- Clean database migrations and JPA schema validation: **PASS**.
- Registration and workspace creation smoke tests: **PASS — both returned 201**.
- OpenAPI document endpoint: **PASS — 200**.
- Application endpoints: **FAIL — 7 product issues and 1 automated-test coverage gap found**.

The highest-priority problems are:

1. A user cannot create their first application.
2. A non-applicant can overwrite another user's CV.
3. Workspace application listing does not return matching applications.

## Findings summary

| ID | Severity | Finding |
|---|---|---|
| APP-01 | Critical | First-time application creation always fails with 500; duplicate and 31-day re-application paths also fail |
| APP-02 | High | A non-applicant can replace another user's CV |
| APP-03 | High | Workspace application listing returns an empty list even when matching rows exist |
| APP-04 | Medium | Omitting the optional `status` parameter incorrectly excludes pending applications |
| APP-05 | Medium | Application-specific errors are returned as generic 500 responses instead of appropriate client errors |
| APP-06 | Medium | CV update accepts non-PDF and empty files |
| APP-07 | Low | Updating a CV does not change `updatedAt` |
| TEST-01 | Test gap | Application controller tests mock the service, so the green suite does not exercise these real service failures |

## Detailed findings

### APP-01 — Critical: first-time application creation always fails

**Endpoint**

`POST /api/v1/applications/workspaces/{workspaceId}`

**Reproduction**

1. Register a user and create a workspace through the real APIs.
2. Send a multipart request as another authenticated user with a valid `cv` file.
3. Query `application.applications` in PostgreSQL.

**Expected**

- HTTP 201.
- One pending application is persisted.

**Actual**

- HTTP 500 with:

```json
{
  "status": 500,
  "error": "Internal Server Error",
  "message": "An unexpected error occurred"
}
```

- Database application count remains `0`.
- Server log shows `java.util.NoSuchElementException: No value present` at `ApplicationServiceImpl.canApply` line 133.

**Cause observed during inspection**

`canApply` returns `false` when an existing application is present, but then calls `application.get()` when the `Optional` is empty. Therefore a first-time applicant always reaches `Optional.get()` on an empty value.

**Related paths verified**

| Scenario | Actual result |
|---|---|
| First application for an existing workspace | 500, no row created |
| Application to a missing workspace with no previous application | Same 500/`NoSuchElementException` before workspace lookup |
| Duplicate application with an existing row | 500 from `NotAllowedToApplyForThisWorkspace` |
| Re-application with `last_applied` set 31 days earlier | Same 500 from `NotAllowedToApplyForThisWorkspace` |
| New application after deleting the previous row | 500/`NoSuchElementException`, no row created |

This blocks the main application creation flow and prevents meaningful end-to-end testing of PDF validation on the create endpoint.

---

### APP-02 — High: a non-applicant can replace another user's CV

**Endpoint**

`PATCH /api/v1/applications`

**Reproduction**

1. Seed a pending application owned by the applicant.
2. Authenticate as the workspace owner, who is not the applicant.
3. Send that user's bearer token with the applicant's `applicationId` and a replacement `cv` file.
4. Read `applicant_cv` directly from PostgreSQL.

**Expected**

- HTTP 403, and the stored CV remains unchanged.

**Actual**

- HTTP 204.
- The stored CV bytes changed to the non-applicant's uploaded content.

**Cause observed during inspection**

`updateApplication` receives no current user and performs no ownership check before saving. The controller also does not provide an `@AuthenticationPrincipal` to this operation.

The applicant's own update also returned 204 and changed the bytes as expected, confirming that the update itself persists successfully; the missing authorization is the defect.

---

### APP-03 — High: workspace application listing misses valid applications

**Endpoint**

`GET /api/v1/applications/workspaces/{workspaceId}?status=Pending`

**Reproduction**

1. Insert a pending application whose `workspace_id` exactly matches the requested workspace.
2. Request the endpoint as both the applicant and workspace owner.

**Expected**

- A JSON array containing that application.

**Actual**

- Both requests returned HTTP 200 with `[]`.

**Cause observed during inspection**

`findWorkspaceApplications` first calls `findByWorkspaceIdAndStatus(workspaceId, status)`, but does not use that result. It instead returns `findByApplicantIdAndStatus(workspaceId, status)`, comparing the workspace UUID to applicant IDs.

Related authorization risk: the controller/service path has no current-user, workspace-member, or team-lead check. That access-control issue should be reviewed when the query is corrected; the current incorrect query prevented a meaningful data-exposure test.

---

### APP-04 — Medium: omitted status filters out pending applications

**Endpoint**

`GET /api/v1/applications`

**Reproduction**

With one seeded pending application belonging to the authenticated applicant:

| Request | Actual response |
|---|---|
| `GET /api/v1/applications?status=Pending` | 200 with the expected application |
| `GET /api/v1/applications` | 200 with `[]` |

**Expected**

Because `status` is optional, omitting it should return all of the user's applications rather than only applications whose status is null.

**Cause observed during inspection**

The nullable controller parameter is passed directly to the derived repository query `findByApplicantIdAndStatus`, which applies a status condition even when the value is null.

The positive isolation check passed: another user's request with `status=Pending` did not return the applicant's row.

---

### APP-05 — Medium: application errors become generic 500 responses

The following live results were verified:

| Scenario | Actual | Appropriate behavior |
|---|---|---|
| Update a missing application | 500 generic error | 404 with the application-not-found message |
| Delete a missing application | 500 generic error | 404 with the application-not-found message |
| Repeat deletion after successful withdrawal | 500 generic error | 404 |
| Non-applicant attempts deletion | 500 generic error | 403; the row was correctly preserved |
| Duplicate application | 500 generic error | Client conflict, normally 409 |
| Apply without the required `cv` multipart part | 500 generic error | 400 validation error |

Server logs confirmed `ApplicationNotExistException`, `NotAuthorizedToDeleteApplicationException`, `NotAllowedToApplyForThisWorkspace`, and `MissingServletRequestPartException` respectively. These exceptions fall through to the generic handler in `GlobalExceptionHandler`.

The generic response hides the useful exception messages already defined by the application exceptions and contradicts the controller's documented 404 responses.

---

### APP-06 — Medium: CV update accepts invalid file content

Using a real pending application and the applicant's token:

| Uploaded content | Actual result | Database result |
|---|---|---|
| Plain-text file named `not-a-pdf.txt`, sent as `text/plain` | 204 | Stored the 10 text bytes as the CV |
| Empty file sent as `application/pdf` | 204 | Stored a zero-byte CV |

The v1.1 requirements describe PDF-only uploads. The update request currently validates only that the multipart object is non-null; it does not enforce non-empty content, PDF media type/content, or a size limit.

These cases were verified on `PATCH`. The equivalent create-endpoint checks could not proceed past APP-01.

---

### APP-07 — Low: CV update leaves `updatedAt` unchanged

**Reproduction**

1. Record an application's `updated_at` value.
2. Replace its CV through `PATCH /api/v1/applications`.
3. Read the row again.

**Expected**

`updated_at` advances to reflect the modification.

**Actual**

The CV bytes changed, but `updated_at` remained exactly `2026-11-10 03:54:46.901534` after every update.

`updateApplication` changes only `applicantCv` before saving; it does not update the timestamp.

## Passing application checks

| Check | Result |
|---|---|
| Missing bearer token on each of the five application routes | 401 as expected |
| Invalid bearer token | 401 as expected |
| Invalid workspace UUID | 400 as expected |
| Invalid application UUID in path or update form | 400 as expected |
| Update without `applicationId` | 400 with `applicationId must not be null` |
| Update without `cv` | 400 with `cv must not be null` |
| Current-user list with `status=Pending` and a matching row | 200 with the expected `ApplicationResponse` fields |
| Current-user list does not expose another user's application | Pass |
| Applicant updates their own CV | 204 and database bytes changed |
| Non-applicant delete protection | Row remained in the database, although the response was incorrectly 500 |
| Applicant withdraws their own application | 204 and database row removed |

## Automated-test coverage gap — TEST-01

The 10 application controller tests pass because `ApplicationControllerTest` replaces `ApplicationService` with `@MockitoBean`. They verify HTTP mapping and delegation, but not the real repository/service behavior.

No `ApplicationServiceImpl` unit or persistence integration tests were found. This explains why the full suite remains green despite first-time creation, workspace listing, authorization, and exception-mapping failures.

Recommended coverage to add when fixes are authorized:

- First application creation with real repositories.
- Duplicate and re-application timing rules.
- Workspace listing using the workspace ID.
- Optional status behavior.
- Applicant-only CV update and delete authorization.
- Missing-application and malformed-multipart HTTP responses.
- PDF content, empty-file, and size validation.

## Final assessment

The application's existing modules pass their current automated tests, and basic authentication/workspace operations work in the live smoke test. However, the application feature should not be considered functional yet: application creation is blocked, workspace listing is incorrect, and CV update has an authorization vulnerability.

No fixes were applied during this test run.
