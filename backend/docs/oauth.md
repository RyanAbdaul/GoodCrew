# GitHub OAuth sign-in

GitHub is the only OAuth provider. The backend finishes the OAuth handshake, links or creates a
local `identity.users` account, and hands the SPA a normal JWT pair through a short-lived,
single-use code. The API stays stateless: no session is used to authenticate API calls.

## Flow

```
SPA "Continue with GitHub"
      │  browser → /oauth2/authorization/github
      ▼
Backend → GitHub authorize (redirect_uri = {backend}/login/oauth2/code/github)
      ▼
GitHub callback → OAuth2LoginSuccessHandler
      │  1. GitHubOAuth2UserService resolves the verified email
      │  2. OAuthAccountService links/creates the local user
      │  3. authenticationService.issueTokens(user) → access + refresh JWT
      │  4. OAuthCodeStore stores the pair in Redis for 60s under a random code
      ▼
302 → {APP_OAUTH_SUCCESS_URL}?code=…
      ▼
SPA /auth/callback → POST /api/v1/auth/oauth/exchange { "code": "…" }
      ▼
200 AuthResponse (same shape as /auth/login)
```

Errors (denied consent, no verified email, account conflict) redirect to
`{APP_OAUTH_FAILURE_URL}?error=oauth_failed`, and the auth page shows a banner.

## GitHub OAuth App setup

| Field | Value |
|---|---|
| Homepage URL | `http://localhost:5175` (dev) |
| Authorization callback URL | `http://localhost:8081/login/oauth2/code/github` (dev) |

`redirect_uri_mismatch` means the callback URL does not match the backend port the browser
actually reaches. A classic OAuth App supports a single callback URL.

## Configuration

```yaml
spring:
  security:
    oauth2:
      client:
        registration:
          github:
            client-id: ${GITHUB_CLIENT_ID:Ov23lidqG4cY4gQ42QuW}
            client-secret: ${GITHUB_CLIENT_SECRET}
            scope: read:user,user:email

app:
  oauth:
    frontend-success-url: ${APP_OAUTH_SUCCESS_URL:http://localhost:5175/auth/callback}
    frontend-failure-url: ${APP_OAUTH_FAILURE_URL:http://localhost:5175/auth}
    code-ttl: ${APP_OAUTH_CODE_TTL:PT1M}
```

- The client **secret must be supplied through the environment** and rotated if it was ever
  committed or shared. The client id is public.
- Tests set a dummy client id/secret in `src/test/resources/application.properties`.
- The single-use code lives in Redis (`auth:oauth:code:*`), so Redis must be running.

## Accounts

- A GitHub identity is matched by the **primary, verified email**. If the email belongs to an
  existing password account, the provider is linked to it and the password still works.
- If no account exists, one is created with no password hash, so it cannot use
  `/api/v1/auth/login`.
- If the email is already linked to a **different** provider identity, the login is rejected
  (`OAuthAccountLinkException` → failure redirect).
- GitHub only exposes a public email on `/user`; private emails are read from
  `/user/emails` through `GitHubEmailClient` (5s timeouts).

## Security notes

- The OAuth2 `state` is stored server-side in an HTTP session created only for the handshake.
  API calls still require `Authorization: Bearer <accessToken>` and
  `SessionCreationPolicy.STATELESS` is unchanged.
- Access/refresh tokens never appear in the redirect URL; only the one-time code does.
- The code is deleted on first use (`getAndDelete`) and expires after `app.oauth.code-ttl`.

## Frontend

- `VITE_OAUTH_START_URL` defaults to `/oauth2/authorization/github`. Vite proxies `/oauth2` and
  `/login` to the backend in development.
- `/auth/callback` exchanges the code through `authApi.exchangeOAuth` and reuses the normal
  `AuthProvider` session handling.
- `?error=` on `/auth` renders an OAuth failure banner.

## Tests

- `OAuthAccountServiceImplTest` — create/link/conflict rules.
- `GitHubOAuth2UserServiceTest` — public email, private-email fallback, missing email.
- `OAuth2LoginSuccessHandlerTest` — redirect with code, failure redirect.
- `OAuthCodeStoreTest` — single-use codes against Redis.
- `OAuthControllerTest` — GitHub start redirect, exchange, reused code, blank code.
