# Chat Lab

A throwaway harness for the `ChatController` STOMP experiment in `../backend`.

**This is not part of the product.** It has its own `package.json`, its own dependencies and
its own dev server, and nothing under `frontend/` references it. Never port this UI into the
real app — when the chat feature is ready, build it properly in `frontend/`.

## What it talks to

| Piece | Value |
|---|---|
| SockJS handshake | `/chat` — proxied by this dev server to the backend |
| Client sends to | `/app/sendMessage` |
| Client subscribes to | `/topic/messages` |
| Payload | `{ uuid, sender, message }`, echoed back verbatim |

The backend config lives in `WebSocketConfig` (`/app` prefix, `/topic` broker) and
`ChatController`. See `../backend/docs/chat.md` for the full contract.

## Run it

```bash
# terminal 1 — backend
cd backend
docker compose up -d
./mvnw spring-boot:run

# terminal 2 — the lab
cd chat-lab
npm install
npm run dev          # http://localhost:5181
```

Then click **Connect**, and **Subscribe** to `/topic/messages`.

Open `http://localhost:5181` in a second tab, subscribe to the same topic, and send from
either tab. Both tabs receive the same message — that is the `@SendTo` broadcast.

If the backend is not on port 8080:

```bash
CHAT_LAB_BACKEND=http://localhost:8099 npm run dev
```

## Why `/chat` and not `http://localhost:8080/chat`

The dev server proxies `/chat` (HTTP and WebSocket) to the backend, so the browser sees the
request as same-origin. `sockjs-client` always sends its XHR with credentials, and the
backend's `CorsConfig` sets `allowCredentials(false)`, so a direct cross-origin call is
blocked by CORS even when the origin is allowlisted. Keep the field on `/chat` unless you
change the backend CORS policy.

## Why the backend flag exists

Browsers cannot attach an `Authorization` header to a WebSocket upgrade, and
`SecurityConfig` protects everything with `anyRequest().authenticated()`. Without opening
the handshake, the SockJS handshake (`GET /chat/info`) returns `401` and no client can
connect.

`app.chat.insecure-handshake` defaults to **`true`** in `application.yaml`, so a normal
`./mvnw spring-boot:run` opens the handshake. STOMP CONNECT and SUBSCRIBE still require a
valid access token. Set `APP_CHAT_INSECURE_HANDSHAKE=false` to keep the handshake
authenticated as well.

Origins allowed to open the handshake and to make the CORS handshake request:

```
app.cors.allowed-origins       # includes http://localhost:5181
app.chat.allowed-origins       # includes http://localhost:5181
```

Both are configurable with `APP_CORS_ALLOWED_ORIGINS` and `APP_CHAT_ALLOWED_ORIGINS`.
## What the screen gives you

- **Connection** — endpoint URL, connect/disconnect, live status, auto-reconnect, heartbeats.
- **Send a chat message** — set `sender`, pick a random v4 `uuid` or an explicit `null`, so you
  can see how the server handles missing fields.
- **Send a raw frame** — any destination with any JSON body. Use this to probe future
  `@MessageMapping` methods without touching the code.
- **Subscriptions** — subscribe/unsubscribe to any topic, restored automatically on reconnect.
- **Transcript** — rendered bubbles, plus a **JSON** toggle for the raw payload.
- **Frame log** — every OUT/IN/SYS frame with destination, body and timestamp; filterable.

## Things the lab deliberately exposes

- `sender` is supplied by the client. There is no `Principal` yet, so anyone can claim any name.
- `@SendTo("/topic/messages")` is one global room. Every connected client hears every message.
- `uuid` is not generated server-side. Send `null` and it comes back `null`.

## Checks

```bash
npm run typecheck
npm run build
```
