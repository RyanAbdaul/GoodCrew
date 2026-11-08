# Security package guide

This guide explains every class in:

```text
src/main/java/com/codecrew/app/security/
├── JwtAuthenticationFilter.java
├── RestAuthenticationEntryPoint.java
├── StompAuthenticationInterceptor.java
└── oauth/
    ├── GitHubEmailClient.java
    ├── GitHubOAuth2UserService.java
    ├── OAuth2LoginFailureHandler.java
    ├── OAuth2LoginSuccessHandler.java
    └── OAuthCodeStore.java
```

The package handles three related but separate jobs:

1. **HTTP authentication:** validate the application's JWT access token and identify the user
   making an API request.
2. **Chat authentication and authorization:** validate STOMP connections and prevent users from
   subscribing to chats in workspaces they do not belong to.
3. **GitHub sign-in:** resolve a GitHub identity to a local Code Crew user, then hand the frontend
   the application's normal JWT pair through a short-lived, single-use code.

## File summary

| File | Main responsibility |
|---|---|
| `JwtAuthenticationFilter` | Reads `Authorization: Bearer ...`, validates an application access token, and populates Spring Security's authentication context. |
| `RestAuthenticationEntryPoint` | Produces the JSON `401 Unauthorized` response when a protected HTTP endpoint requires authentication. |
| `StompAuthenticationInterceptor` | Authenticates STOMP `CONNECT` frames and membership-checks workspace chat `SUBSCRIBE` frames. |
| `GitHubOAuth2UserService` | Loads the GitHub profile, resolves its email and display name, links or creates a local user, and attaches the local user ID to the OAuth principal. |
| `GitHubEmailClient` | Calls GitHub's email API when the normal profile response does not contain a usable public email. |
| `OAuth2LoginSuccessHandler` | Issues the application's JWT pair after GitHub login and redirects to the SPA with a temporary exchange code. |
| `OAuth2LoginFailureHandler` | Redirects OAuth login failures to the SPA instead of displaying a backend error page. |
| `OAuthCodeStore` | Stores an issued `AuthResponse` in Redis under a short-lived code and deletes that code when it is exchanged. |

## Terms used in this guide

- **Authentication** establishes *who the caller is*.
- **Authorization** establishes *what that caller may do*.
- **Principal** is the authenticated identity attached to a request or messaging session.
- **`SecurityContextHolder`** stores the authentication associated with the current HTTP request
  thread. Controllers and services can then obtain the current user from Spring Security.
- **Application access token** is the short-lived Code Crew JWT sent in API and STOMP bearer
  headers. It is different from the **GitHub OAuth access token**, which is used only to call
  GitHub APIs during sign-in.
- **Refresh token** obtains a new application token pair through `/api/v1/auth/refresh`; it is not
  accepted as an API access token.

---

# HTTP security

## `JwtAuthenticationFilter.java`

### Purpose

`JwtAuthenticationFilter` is the bridge between a bearer JWT and Spring Security. It runs before
Spring's username/password authentication filter and attempts to authenticate each HTTP request
from its `Authorization` header.

It does **not** decide which endpoints are public, which roles may call an endpoint, or whether a
user belongs to a workspace. Those are separate authorization decisions. Its job is only to
establish the caller's identity.

### Class declaration and dependencies

```java
@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtService jwtService;
    private final UserDetailsService userDetailsService;
}
```

- `@Component` lets Spring discover and manage the filter.
- `@RequiredArgsConstructor` is Lombok shorthand for a constructor accepting all `final` fields.
  Spring uses that generated constructor for dependency injection.
- `OncePerRequestFilter` is a Spring base class that normally prevents the filter from running
  multiple times for the same request dispatch.
- `BEARER_PREFIX` defines the exact scheme prefix expected in the header.
- `JwtService` extracts token claims and verifies that the token is a valid **access** token.
- `UserDetailsService` loads the current local user and authorities. In this application, the
  username used by Spring Security is the user's email.

`SecurityConfig` installs this filter with:

```java
.addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
```

### Requests without a bearer header

The first part of `doFilterInternal` is:

```java
String authorization = request.getHeader("Authorization");

if (authorization == null || !authorization.startsWith(BEARER_PREFIX)) {
    filterChain.doFilter(request, response);
    return;
}
```

The filter reads the HTTP `Authorization` header. If the header is absent or does not start with
`Bearer `, the filter does not reject the request itself. It passes the request to the rest of the
filter chain and returns.

This is important because public endpoints, such as login and registration, must remain reachable
without a token. If the request targets a protected endpoint, Spring Security's later authorization
checks reject the still-unauthenticated request.

`@NonNull` on the request, response, and filter-chain parameters documents that Spring must supply
non-null values.

### Token extraction and user loading

For a bearer request, processing continues with:

```java
String token = authorization.substring(BEARER_PREFIX.length()).trim();
String username = jwtService.extractUsername(token);
```

`substring` removes `Bearer `, leaving only the JWT. `trim` removes accidental whitespace around
the token. `extractUsername` parses the token and obtains its username claim, which represents the
local user's email.

The next condition is:

```java
if (username != null && SecurityContextHolder.getContext().getAuthentication() == null) {
    UserDetails userDetails = userDetailsService.loadUserByUsername(username);
    // ...
}
```

Authentication proceeds only when:

1. the token produced a username; and
2. the request does not already have an authentication object.

The second check avoids replacing an identity established earlier in the security chain. Loading
`UserDetails` also connects the token to a real local account and provides that account's current
authorities.

### Token validation and authentication creation

```java
if (jwtService.isValidAccessToken(token, userDetails)) {
    UsernamePasswordAuthenticationToken authentication =
            new UsernamePasswordAuthenticationToken(
                    userDetails,
                    null,
                    userDetails.getAuthorities()
            );
    authentication.setDetails(
            new WebAuthenticationDetailsSource().buildDetails(request)
    );
    SecurityContextHolder.getContext().setAuthentication(authentication);
}
```

`isValidAccessToken` checks the token against the loaded user and distinguishes access tokens from
other token types, such as refresh tokens. If validation succeeds, the filter creates a
`UsernamePasswordAuthenticationToken` containing:

| Constructor argument | Value | Meaning |
|---|---|---|
| Principal | `userDetails` | The authenticated local user. |
| Credentials | `null` | No password is retained; the JWT has already established authentication. |
| Authorities | `userDetails.getAuthorities()` | Roles used by later authorization checks. |

Supplying the authorities also marks this token object as authenticated. The filter then attaches
web-request metadata, such as remote-address information, and stores the authentication in the
`SecurityContextHolder`.

That final step is what later allows protected handlers to use mechanisms such as
`@AuthenticationPrincipal`.

### Invalid tokens and continuation

```java
} catch (JwtException | IllegalArgumentException | UsernameNotFoundException ex) {
    SecurityContextHolder.clearContext();
    logger.debug("Rejected JWT for " + request.getRequestURI() + ": " + ex.getMessage());
}

filterChain.doFilter(request, response);
```

The catch covers malformed or otherwise invalid JWTs, invalid token arguments, and usernames that
no longer resolve to a local account. The filter clears any partially established context and logs
a debug message without logging the token.

The filter still calls the next filter rather than writing an error response. Consequently:

- a public endpoint can still process a request with an unusable token; and
- a protected endpoint is rejected by Spring Security because no valid authentication remains.

The normal protected-endpoint response is then produced by `RestAuthenticationEntryPoint`.

### What this class does not do

- It does not generate or refresh JWTs; `JwtService` and `AuthenticationService` do that.
- It does not check workspace membership or workspace roles.
- It does not directly return `401` for every malformed token; the security chain determines
  whether authentication was required.
- It does not use an HTTP session to authenticate API calls.

---

## `RestAuthenticationEntryPoint.java`

### Purpose

An `AuthenticationEntryPoint` handles requests that require authentication but do not have a valid
authenticated identity. This implementation replaces a redirect or backend-generated error page
with the API's standard JSON error shape.

### Class setup

```java
@Component
@RequiredArgsConstructor
public class RestAuthenticationEntryPoint implements AuthenticationEntryPoint {

    private final ObjectMapper objectMapper;
}
```

Spring Security calls `commence` when it needs to begin authentication or reject an unauthenticated
request. The injected Jackson `ObjectMapper` serializes the response body as JSON.

### Building the response

```java
response.setStatus(HttpStatus.UNAUTHORIZED.value());
response.setContentType(MediaType.APPLICATION_JSON_VALUE);
response.setCharacterEncoding(StandardCharsets.UTF_8.name());
```

These statements set:

- HTTP status `401`;
- content type `application/json`; and
- UTF-8 response encoding.

The body is an `ApiError`:

```java
ApiError body = ApiError.of(
        HttpStatus.UNAUTHORIZED,
        "Authentication required. Send a valid access token in the "
                + "'Authorization: Bearer <accessToken>' header.",
        request.getRequestURI(),
        null
);

objectMapper.writeValue(response.getOutputStream(), body);
```

`ApiError.of` receives:

1. the `401` status;
2. a client-facing message explaining the required header;
3. the URI that was requested; and
4. `null` field errors, because this is not a form-validation failure.

The mapper writes that object directly to the HTTP response output stream. Clients therefore see
the same general error envelope used elsewhere in the API rather than a special authentication
error format.

This entry point handles authentication failures. It is not the general handler for `403`
authorization failures, validation errors, or application exceptions.

---

# STOMP and chat security

## `StompAuthenticationInterceptor.java`

### Purpose

`StompAuthenticationInterceptor` secures inbound STOMP frames. It performs two distinct checks:

1. **CONNECT authentication:** every STOMP connection must present a valid application access
   token.
2. **SUBSCRIBE authorization:** a user can subscribe to a workspace chat topic only if a workspace
   membership row exists for that user and workspace.

The HTTP SockJS/WebSocket handshake and the STOMP connection are different stages. Even when
`app.chat.insecure-handshake=true` permits the HTTP `/chat/**` handshake, this interceptor still
requires authentication during STOMP `CONNECT`.

`WebSocketConfig` registers the interceptor on the client inbound channel:

```java
registration.interceptors(stompAuthenticationInterceptor);
```

### Dependencies and constants

```java
@Slf4j
@Component
@RequiredArgsConstructor
public class StompAuthenticationInterceptor implements ChannelInterceptor {
```

- `ChannelInterceptor` allows the class to inspect messages before they enter Spring's messaging
  channel.
- `@Slf4j` gives the class a logger named `log`.
- The other annotations provide Spring discovery and constructor injection.

The class uses:

- `JwtService` and `UserDetailsService` for the same access-token and user validation as HTTP;
- `WorkspaceMemberRepository` to test membership; and
- `WORKSPACE_CHAT_TOPIC`, a regular expression matching exactly:

  ```text
  /topic/workspaces/{workspace-uuid}/chat
  ```

The UUID expression accepts uppercase or lowercase hexadecimal characters. Capturing the UUID lets
the authorization check convert it to `java.util.UUID`.

### Dispatching by STOMP command

```java
@Override
public Message<?> preSend(Message<?> message, MessageChannel channel) {
    StompHeaderAccessor accessor =
            MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);

    if (accessor == null) {
        return message;
    }

    if (StompCommand.CONNECT.equals(accessor.getCommand())
            || StompCommand.STOMP.equals(accessor.getCommand())) {
        authenticate(accessor);
    } else if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
        authorizeSubscription(accessor);
    }

    return message;
}
```

`preSend` runs before the inbound message is processed. `StompHeaderAccessor` provides convenient
access to the STOMP command, native headers, destination, and session user.

- If there is no STOMP accessor, the message passes through unchanged.
- `CONNECT` and `STOMP` initiate a STOMP connection, so they trigger authentication.
- `SUBSCRIBE` triggers the destination-specific authorization check.
- Other frame types are not given an additional check by this method.

Returning the message allows processing to continue. Throwing `AccessDeniedException` stops it and
causes the STOMP connection/frame to be rejected.

### Authenticating `CONNECT`

The client sends the token as a STOMP native header:

```text
CONNECT
Authorization: Bearer <application-access-token>
```

The interceptor reads it with:

```java
String authorization = accessor.getFirstNativeHeader(AUTHORIZATION_HEADER);

if (authorization == null || !authorization.startsWith(BEARER_PREFIX)) {
    throw new AccessDeniedException("A bearer access token is required to connect");
}
```

Unlike the HTTP filter, a missing bearer header is rejected immediately: an anonymous STOMP chat
connection is not useful or permitted.

For a supplied token, the interceptor:

```java
String token = authorization.substring(BEARER_PREFIX.length()).trim();
String username = jwtService.extractUsername(token);
UserDetails userDetails = userDetailsService.loadUserByUsername(username);

if (!jwtService.isValidAccessToken(token, userDetails)) {
    throw new AccessDeniedException("The access token is invalid or expired");
}
```

This removes the bearer prefix, resolves the token's username, loads the local user, and validates
the access token against that user.

On success it sets the messaging user:

```java
accessor.setUser(new UsernamePasswordAuthenticationToken(
        userDetails,
        null,
        userDetails.getAuthorities()
));
```

The authenticated principal is stored on the **STOMP session accessor**, not only in
`SecurityContextHolder`. This matters because message-handler and broker work can run on different
threads. `@MessageMapping` handlers can receive this identity as a `Principal`.

Malformed JWTs, invalid token arguments, and unknown users are caught, logged at debug level, and
converted into a consistent `AccessDeniedException`:

```java
} catch (JwtException | IllegalArgumentException | UsernameNotFoundException ex) {
    log.debug("Rejected STOMP CONNECT: {}", ex.getMessage());
    throw new AccessDeniedException("The access token is invalid or expired");
}
```

### Authorizing a chat subscription

```java
String destination = accessor.getDestination();

if (destination == null) {
    return;
}

Matcher matcher = WORKSPACE_CHAT_TOPIC.matcher(destination);
if (!matcher.matches()) {
    return;
}
```

This class adds its workspace-membership rule only to the workspace chat destination pattern. A
missing or different destination passes through this particular check; that does not imply that
every other messaging destination is automatically public or safe.

For a workspace chat topic, it extracts both IDs and checks the database:

```java
UUID workspaceId = UUID.fromString(matcher.group(1));
UUID userId = requireUserId(accessor.getUser());

if (!workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(workspaceId, userId)) {
    throw new AccessDeniedException("You are not a member of this workspace");
}
```

The repository query answers whether a composite workspace-member record exists. A valid token is
therefore not enough to read chat events: the authenticated user must also be a current member.

### Resolving the local user ID

```java
private UUID requireUserId(Principal principal) {
    if (principal instanceof Authentication authentication
            && authentication.getPrincipal() instanceof User user) {
        return user.getId();
    }

    throw new AccessDeniedException("Authentication required");
}
```

Java pattern matching checks both that:

1. the STOMP principal is a Spring `Authentication`; and
2. its nested principal is the application's `User` entity.

If either condition fails, there is no trustworthy local user ID, so subscription is denied.

### Boundary of this class

This interceptor authenticates connections and guards chat **subscriptions**. Sending or editing a
message has additional controller/service authorization rules. Those rules must still be enforced
even after a client connects successfully.

---

# GitHub OAuth security

## `GitHubOAuth2UserService.java`

### Purpose

Spring Security calls an `OAuth2UserService` after GitHub has authorized the login and the backend
has obtained a GitHub OAuth access token. This implementation turns GitHub's profile into a local
Code Crew identity.

It is responsible for:

1. loading GitHub's user attributes;
2. obtaining the provider's stable user ID;
3. resolving a usable email and display name;
4. linking or creating the local account; and
5. putting the local UUID into the OAuth attributes for the success handler.

It does **not** issue the application's JWT pair itself.

### Dependencies and constructors

```java
private final GitHubEmailClient emailClient;
private final OAuthAccountService accountService;
private final OAuth2UserService<OAuth2UserRequest, OAuth2User> githubUserLoader;
```

- `GitHubEmailClient` handles the private-email fallback.
- `OAuthAccountService` owns account-linking and account-creation business rules.
- `githubUserLoader` loads the standard GitHub `/user` profile.

The public constructor creates Spring Security's default loader:

```java
@Autowired
public GitHubOAuth2UserService(
        GitHubEmailClient emailClient,
        OAuthAccountService accountService
) {
    this(emailClient, accountService, new DefaultOAuth2UserService());
}
```

A second package-private constructor accepts a custom `githubUserLoader`. That keeps production
behavior unchanged while allowing tests to supply a fake profile loader instead of contacting
GitHub.

Two constants also have specific meanings:

```java
public static final String LOCAL_USER_ID_ATTRIBUTE = "local_user_id";
static final String PROVIDER = "github";
```

`LOCAL_USER_ID_ATTRIBUTE` is the attribute shared with `OAuth2LoginSuccessHandler`. `PROVIDER`
identifies the identity provider when account data is linked or created.

### Loading and resolving the GitHub identity

```java
OAuth2User githubUser = githubUserLoader.loadUser(userRequest);

String providerId = String.valueOf(githubUser.getAttributes().get("id"));
String email = resolveEmail(userRequest, githubUser);
String name = resolveName(githubUser);
```

The default loader uses the OAuth request's GitHub access token to obtain the provider profile.
The GitHub numeric `id` is converted to a string and used as the stable provider identity. The email
and name have dedicated fallback logic because GitHub may return null values for either.

### Linking or creating the local account

```java
try {
    user = accountService.linkOrCreate(PROVIDER, providerId, name, email);
} catch (OAuthAccountLinkException ex) {
    throw new OAuth2AuthenticationException(
            new OAuth2Error("account_conflict", ex.getMessage(), null),
            ex
    );
}
```

The account service receives the provider name, provider user ID, display name, and verified email.
It decides whether to reuse, link, or create an account according to the application's account
rules.

An `OAuthAccountLinkException` means the identity cannot safely be linked—for example, because it
conflicts with a different provider identity. The service converts that application exception into
Spring Security's `OAuth2AuthenticationException` with error code `account_conflict`. Spring's OAuth
failure handling can then redirect the browser appropriately.

### Returning an enriched OAuth principal

```java
Map<String, Object> attributes = new HashMap<>(githubUser.getAttributes());
attributes.put(LOCAL_USER_ID_ATTRIBUTE, user.getId().toString());

return new DefaultOAuth2User(githubUser.getAuthorities(), attributes, "id");
```

The service copies rather than mutates GitHub's original attribute map. It then adds the local UUID
as `local_user_id`.

The returned `DefaultOAuth2User` retains GitHub's authorities and all original attributes, plus the
new local ID. The final `"id"` argument identifies the attribute Spring uses as the OAuth user's
name key.

The success handler later reads `local_user_id`; it does not need to repeat the GitHub-to-local
account resolution.

### Email fallback

```java
Object email = githubUser.getAttribute("email");

if (email instanceof String value && !value.isBlank()) {
    return value;
}

return emailClient.primaryVerifiedEmail(userRequest.getAccessToken().getTokenValue())
        .orElseThrow(() -> new OAuth2AuthenticationException(
                new OAuth2Error(
                        "email_not_found",
                        "The GitHub account has no verified email address",
                        null
                )
        ));
```

A nonblank public profile email is used directly. Otherwise, the service calls
`GitHubEmailClient` with the **GitHub** access token. If no primary verified address can be found,
login fails with `email_not_found`; the backend does not create a local account with an invented or
unverified email.

### Display-name fallback

```java
Object name = githubUser.getAttribute("name");
if (name instanceof String value && !value.isBlank()) {
    return value;
}

Object login = githubUser.getAttribute("login");
if (login instanceof String value && !value.isBlank()) {
    return value;
}

return "GitHub user";
```

The fallback order is:

1. GitHub display name;
2. GitHub login/username;
3. the generic value `GitHub user`.

This guarantees a nonblank local display-name candidate even when GitHub's optional profile name
is absent.

---

## `GitHubEmailClient.java`

### Purpose

GitHub's standard `/user` response includes only a public email. Users who keep their email private
can therefore produce a null `email` attribute even though they have a verified address.

`GitHubEmailClient` performs the additional request to:

```text
GET https://api.github.com/user/emails
```

It returns only an address that is primary, verified, and nonblank.

### HTTP client configuration

```java
private static final Duration TIMEOUT = Duration.ofSeconds(5);

public GitHubEmailClient() {
    SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
    requestFactory.setConnectTimeout(TIMEOUT);
    requestFactory.setReadTimeout(TIMEOUT);
    this.restClient = RestClient.builder().requestFactory(requestFactory).build();
}
```

The class builds a Spring `RestClient` with five-second connection and read timeouts. These limits
prevent a slow GitHub response from waiting indefinitely during login.

### Request and response processing

```java
GitHubEmail[] emails = restClient
        .get()
        .uri(EMAILS_URL)
        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
        .header(HttpHeaders.ACCEPT, "application/vnd.github+json")
        .retrieve()
        .body(GitHubEmail[].class);
```

The request uses:

- the caller's GitHub OAuth access token as a bearer credential; and
- GitHub's JSON media type in the `Accept` header.

The response is deserialized into an array of this record:

```java
public record GitHubEmail(String email, boolean primary, boolean verified) {
}
```

The record is a small data holder whose field names correspond to GitHub's JSON properties.

### Selecting the email

```java
if (emails == null) {
    return Optional.empty();
}

return Arrays.stream(emails)
        .filter(GitHubEmail::primary)
        .filter(GitHubEmail::verified)
        .map(GitHubEmail::email)
        .filter(email -> !email.isBlank())
        .findFirst();
```

The stream keeps only entries that satisfy all required conditions:

1. `primary == true`;
2. `verified == true`; and
3. the email string is not blank.

`findFirst` returns an `Optional<String>`, which is empty when no entry qualifies. Using `Optional`
makes the caller explicitly handle the no-email case.

### GitHub request failures

```java
} catch (RestClientException ex) {
    log.warn("Could not read GitHub emails: {}", ex.getMessage());
    return Optional.empty();
}
```

HTTP/client failures are logged and converted to an empty result rather than exposing a low-level
HTTP exception through the login flow. `GitHubOAuth2UserService` then turns that empty result into
its normal `email_not_found` OAuth error.

---

## `OAuth2LoginSuccessHandler.java`

### Purpose

After GitHub authentication and local account resolution succeed, this handler finishes the browser
login flow.

It deliberately does **not** put access or refresh tokens in the redirect URL. Instead, it:

1. finds the local user;
2. issues the same `AuthResponse` token pair used by normal authentication;
3. stores that response in `OAuthCodeStore`;
4. adds only the temporary code to the frontend redirect; and
5. sends an HTTP redirect to the SPA.

### Dependencies

```java
private final UserRepository userRepository;
private final AuthenticationService authenticationService;
private final OAuthCodeStore codeStore;
private final OAuthProperties properties;
```

- `UserRepository` reloads the local user by UUID.
- `AuthenticationService.issueTokens` generates the normal access/refresh pair and user response.
- `OAuthCodeStore` protects the token pair behind a temporary code.
- `OAuthProperties` supplies the configured frontend success and failure URLs.

The base class, `SimpleUrlAuthenticationSuccessHandler`, supplies Spring's redirect strategy.

### Success processing

```java
UUID userId = localUserId(authentication);
User user = userRepository.findById(userId)
        .orElseThrow(() -> new IllegalStateException("OAuth user no longer exists"));

AuthResponse tokens = authenticationService.issueTokens(user);
String code = codeStore.issue(tokens);
```

The handler first obtains the UUID attached by `GitHubOAuth2UserService`. Reloading the user ensures
the account still exists before credentials are issued. `issueTokens` is shared with normal login
and registration, so OAuth clients receive the same `AuthResponse` contract.

The code store serializes and saves that response in Redis, returning only the random code.

### Redirect URL

```java
String target = UriComponentsBuilder
        .fromUriString(properties.frontendSuccessUrl())
        .queryParam("code", code)
        .build()
        .encode()
        .toUriString();

getRedirectStrategy().sendRedirect(request, response, target);
```

`UriComponentsBuilder` adds and URL-encodes the `code` query parameter. The resulting redirect has
this shape:

```text
{APP_OAUTH_SUCCESS_URL}?code=<temporary-single-use-code>
```

The frontend then calls `POST /api/v1/auth/oauth/exchange` to retrieve the actual token response.
No session cookie becomes the credential for subsequent API requests.

### Recovering the local UUID

```java
private UUID localUserId(Authentication authentication) {
    if (authentication.getPrincipal() instanceof OAuth2User oauth2User) {
        Object localUserId = oauth2User.getAttribute(
                GitHubOAuth2UserService.LOCAL_USER_ID_ATTRIBUTE
        );
        if (localUserId != null) {
            return UUID.fromString(localUserId.toString());
        }
    }

    throw new IllegalStateException("OAuth principal does not carry a local user id");
}
```

This method validates that the principal is an `OAuth2User`, reads the shared `local_user_id`
attribute, and converts it to a UUID. A missing attribute or unexpected principal type fails
closed instead of guessing which local account signed in.

### Failures during success processing

```java
} catch (RuntimeException ex) {
    getRedirectStrategy().sendRedirect(
            request,
            response,
            failureUrl("oauth_callback_failed")
    );
}
```

A runtime failure while resolving the user, issuing/storing tokens, or constructing the callback is
converted into a frontend redirect containing:

```text
?error=oauth_callback_failed
```

`failureUrl` uses the configured failure URL and safely adds the encoded query parameter. This is
slightly different from `OAuth2LoginFailureHandler`, which uses `oauth_failed` for failures in the
OAuth login itself.

---

## `OAuth2LoginFailureHandler.java`

### Purpose

This small class handles failures in Spring Security's OAuth login flow, such as denied consent or
an OAuth authentication error.

```java
@Component
public class OAuth2LoginFailureHandler extends SimpleUrlAuthenticationFailureHandler {

    public OAuth2LoginFailureHandler(OAuthProperties properties) {
        super(properties.frontendFailureUrl() + "?error=oauth_failed");
    }
}
```

It has no fields or custom methods because the base class already implements the needed behavior.
The constructor passes a default failure URL to `SimpleUrlAuthenticationFailureHandler`. When
authentication fails, the base handler redirects the browser to:

```text
{APP_OAUTH_FAILURE_URL}?error=oauth_failed
```

The frontend can read that query parameter and display its sign-in error state. Users do not see a
Spring Whitelabel error page, and OAuth failures do not become API authentication sessions.

---

## `OAuthCodeStore.java`

### Purpose

`OAuthCodeStore` is the final security boundary between the backend OAuth callback and the SPA.
It prevents the application's access and refresh tokens from appearing in a browser redirect URL,
browser history, or URL-based logs.

Each temporary code represents one already-issued `AuthResponse`, is stored in Redis for a limited
time, and is removed on its first exchange attempt.

### Dependencies and key format

```java
private static final String KEY_PREFIX = "auth:oauth:code:";

private final StringRedisTemplate redisTemplate;
private final ObjectMapper objectMapper;
private final OAuthProperties properties;
```

- `StringRedisTemplate` reads and writes string values in Redis.
- `ObjectMapper` converts `AuthResponse` to and from JSON.
- `OAuthProperties.codeTtl()` controls how long a code remains available.

For a code `abc123`, the Redis key is:

```text
auth:oauth:code:abc123
```

### Issuing a code

```java
public String issue(AuthResponse tokens) {
    String code = UUID.randomUUID().toString().replace("-", "");
    redisTemplate.opsForValue().set(
            KEY_PREFIX + code,
            objectMapper.writeValueAsString(tokens),
            properties.codeTtl()
    );
    return code;
}
```

The code is a random UUID with its hyphens removed. The method serializes the entire `AuthResponse`
and stores it with the configured expiration time. Redis therefore removes an unused code
automatically after the TTL.

Only the code is returned to the success handler and browser. The token pair remains in the Redis
value until exchange or expiry.

### Consuming a code

```java
public AuthResponse consume(String code) {
    String payload = redisTemplate.opsForValue().getAndDelete(KEY_PREFIX + code);

    if (payload == null) {
        throw new InvalidTokenException("OAuth sign-in code is invalid or expired");
    }
    // ...
}
```

`getAndDelete` retrieves and removes the value as one Redis operation. Deleting on retrieval is what
makes the code single-use:

- the first valid exchange receives the payload;
- a replay finds no payload and fails; and
- an expired or unknown code also finds no payload and fails.

A null result uses the same `InvalidTokenException` message for invalid, expired, and already-used
codes.

### Deserialization and malformed values

```java
try {
    return objectMapper.readValue(payload, AuthResponse.class);
} catch (JacksonException ex) {
    throw new InvalidTokenException("OAuth sign-in code is invalid or expired");
}
```

A present value is converted back to the normal authentication response. Corrupt or incompatible
JSON is treated as an invalid code. Because deletion happened before parsing, a malformed value
cannot be retried indefinitely.

`AuthenticationService.exchangeOAuthCode` trims the submitted code and delegates here. The public
`POST /api/v1/auth/oauth/exchange` endpoint returns the resulting `AuthResponse` to the SPA.

---

# End-to-end flows

## Protected HTTP request

```text
Client
  │ Authorization: Bearer <application-access-token>
  ▼
JwtAuthenticationFilter
  │ 1. Check the bearer prefix
  │ 2. Extract the username from the JWT
  │ 3. Load UserDetails for the local user
  │ 4. Validate that this is a valid access token
  │ 5. Store an authenticated token in SecurityContextHolder
  ▼
Spring Security authorization rules
  │
  ├── Public request: may proceed without authentication
  ├── Valid identity: proceeds if endpoint/role rules allow it
  └── Protected request without valid identity
          ▼
      RestAuthenticationEntryPoint
          ▼
      401 application/json ApiError
```

The important separation is that the filter **authenticates**, while `SecurityConfig`, endpoint
rules, and service checks **authorize**.

## STOMP chat connection and subscription

```text
Browser opens SockJS/WebSocket handshake at /chat
  ▼
STOMP CONNECT with Authorization: Bearer <application-access-token>
  ▼
StompAuthenticationInterceptor.authenticate
  │ Valid token → local User becomes the STOMP session principal
  ▼
STOMP SUBSCRIBE /topic/workspaces/{workspaceId}/chat
  ▼
StompAuthenticationInterceptor.authorizeSubscription
  │ Extract workspace ID and authenticated user ID
  │ Check WorkspaceMemberRepository
  ▼
Member → subscription proceeds
Non-member/missing identity → AccessDeniedException
```

Opening the HTTP handshake alone does not grant chat access. The STOMP checks remain mandatory.

## Successful GitHub login

```text
SPA → /oauth2/authorization/github
  ▼
GitHub authorization and callback
  ▼
GitHubOAuth2UserService
  │ Load GitHub profile
  │ Use public email or GitHubEmailClient fallback
  │ OAuthAccountService.linkOrCreate(...)
  │ Add local_user_id to OAuth attributes
  ▼
OAuth2LoginSuccessHandler
  │ Reload local User
  │ AuthenticationService.issueTokens(user)
  │ OAuthCodeStore.issue(authResponse)
  ▼
302 redirect to SPA with ?code=<single-use-code>
  ▼
SPA POST /api/v1/auth/oauth/exchange { "code": "..." }
  ▼
OAuthCodeStore.consume(code)
  │ Redis get-and-delete
  ▼
Normal AuthResponse with application access and refresh tokens
```

After exchange, the SPA uses the access token exactly as it does after password login. The OAuth
handshake does not create a different API authentication mechanism.

## Failed GitHub login

| Failure stage | Handler/result |
|---|---|
| GitHub denies login, consent, or OAuth authentication fails | `OAuth2LoginFailureHandler` redirects with `?error=oauth_failed`. |
| No public or primary verified email can be resolved | `GitHubOAuth2UserService` raises `email_not_found`; OAuth failure handling redirects to the SPA. |
| Account linking conflicts with another provider identity | `GitHubOAuth2UserService` raises `account_conflict`; OAuth failure handling redirects to the SPA. |
| Local user/token/code processing fails after OAuth authentication | `OAuth2LoginSuccessHandler` redirects with `?error=oauth_callback_failed`. |
| Exchange code is unknown, expired, already used, or malformed | `OAuthCodeStore.consume` throws `InvalidTokenException`. |

---

# How the package is wired into the application

These classes live outside `security/` but are essential to understanding its behavior:

| Collaborator | Relationship to this package |
|---|---|
| `config/SecurityConfig.java` | Registers the JWT filter and authentication entry point, declares public/protected HTTP routes, and configures the GitHub user service plus success/failure handlers. API authentication remains stateless. |
| `config/WebSocketConfig.java` | Registers `StompAuthenticationInterceptor` on the inbound STOMP channel and exposes `/chat` with SockJS. |
| `config/OAuthProperties.java` | Binds `app.oauth.frontend-success-url`, `frontend-failure-url`, and `code-ttl`. |
| `service/JwtService.java` | Generates application tokens, parses claims, and validates access/refresh token types. |
| `service/AuthenticationService.java` | Issues normal token responses and exposes OAuth code exchange to the authentication controller. |
| `service/OAuthAccountService.java` | Owns the business rules for linking a GitHub identity to an existing account or creating a new one. |
| `UserDetailsService` | Resolves the token username to the application's `User` and authorities. |
| `WorkspaceMemberRepository` | Supplies the membership decision for chat topic subscriptions. |
| Redis | Stores temporary OAuth codes and their serialized token responses until exchange or expiry. |

## Security properties to preserve

When changing this package, preserve these behaviors:

- API calls use application **access tokens**, not refresh tokens or OAuth session cookies.
- HTTP JWT authentication does not bypass endpoint or business-level authorization.
- STOMP authentication remains mandatory even if the HTTP chat handshake is intentionally opened
  for development.
- Workspace chat subscriptions require current workspace membership.
- GitHub sign-in requires a usable verified email and a safely linked local account.
- OAuth access and refresh tokens are never placed in frontend redirect URLs.
- OAuth exchange codes expire and are deleted on first use.
- Token values and full authentication payloads are not logged.

For broader contracts and configuration, see [`oauth.md`](oauth.md) and [`chat.md`](chat.md).
