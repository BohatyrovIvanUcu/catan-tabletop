# Catan Tabletop — Online Multiplayer Design Specification

**Date:** 2026-12-22  
**Status:** Ready for Approval (Builder Check Completed)  
**Target Branch:** `feat/multiplayer` (keep offline `v0.3.x` work cleanly separated)

---

## 1. Intent & Why

Friends want to play **Catan Tabletop** together online ("co-op / private room") with zero router configuration or port forwarding, minimal friction for friends on any operating system (Linux, Windows, macOS), and full preservation of the existing offline single-player experience against AI bots.

The existing codebase gives us a major head start:
- `src/engine/` (`rules.ts`, `boardGen.ts`, `ai.ts`, `longestRoad.ts`, `rng.ts`, `publicView.ts`, `types.ts`) is **100% pure TypeScript** with zero DOM, React, Three.js, Node, or Tauri dependencies.
- `src/engine/publicView.ts` already implements strict per-player event redaction (`CARD_STOLEN.resource`, `DEV_CARD_BOUGHT.cardType`) and opponent hand hiding.
- The frontend is a standard Vite + React 19 SPA wrapped by Tauri v2, so the exact same compiled frontend (`dist/`) runs in both Tauri desktop and modern desktop browsers.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
1. **Zero-port-forwarding online rooms** that work behind any NAT/CGNAT, mobile 4G/5G hotspot, dorm/university Wi-Fi, or VPN (via standard HTTPS / WSS on port 443).
2. **Cross-platform play via Tauri + Browser**: host or join from the Linux Tauri desktop app **or** from any desktop browser using a shareable invite link (`https://<app>.workers.dev/?room=CODE`) served from the same Cloudflare Worker.
3. **Hybrid 3–4 player rooms**: 2–4 humans (or 1 human + bots for testing) with empty seats filled by server-executed AI bots (`src/engine/ai.ts`) with configurable bot difficulty and speed.
4. **Server-authoritative rules & hidden information integrity**: the server owns the authoritative `GameState`, validates every action against `src/engine/rules.ts`, and never transmits opponents' hidden resource hands, unrevealed development cards, deck order, or RNG seed over the wire (except revealing VP cards at `GAME_OVER`).
5. **Open-table trading (v1)**: active human posts an offer (`give` / `want`) visible to everyone at the table; other humans respond `Accept` / `Reject` in real time, AI bots respond alongside them, and the active player chooses which accepting partner to execute with.
6. **Resilient reconnect & graceful drop handling**: no turn timers in v1; reconnect tokens in `localStorage` restore players straight to their seat after refresh/disconnect; host can toggle a disconnected human's seat to AI bot takeover (and the player can reclaim their seat upon return).
7. **Zero regression to offline mode**: single-player offline play in Tauri works completely without internet, keeping autosave and existing tests intact.

### Non-Goals (Explicitly Deferred Beyond v1)
- User accounts, passwords, OAuth login, friend lists, or persistent ELO/leaderboards.
- Public matchmaking / global room browser (invite code & invite link only).
- In-game text chat or quick emotes (the Island Chronicle + online/offline indicators are sufficient for v1).
- Human-to-human counter-offers in the trade modal (can be added cleanly in v1.1 on top of the same trade protocol).
- Turn timers / auto-kick AFK timers.
- Mobile touch-screen layout overhaul or 5–6 player Catan expansion.
- Spectators / replay viewer.

### Anti-Goals (Failure Conditions Even If "Technically Working")
- **Silent NAT failures**: any approach where friends on mobile hotspots or symmetric NAT hang on "Connecting..." (this explicitly ruled out pure WebRTC without TURN).
- **Information leaks**: leaking opponent hand contents, whether an opponent can afford a trade offer, unrevealed VP cards, or `rngState` in WebSocket payloads.
- **Divergent rule engines**: duplicating Catan rules for client vs. server. Both MUST import the exact same `src/engine/` modules.
- **Breaking offline Tauri**: requiring a server connection at app startup or breaking offline single-player saves.

---

## 3. Constraints

- **Hosting budget:** \$0/month using **Cloudflare Workers Free Plan** with **SQLite-backed Durable Objects** (`100,000 requests/day`, `13,000 GB-s/day` compute, `5M SQLite rows read/day`, `100,000 SQLite rows written/day`) deployed to `*.workers.dev`.
- **Hibernation requirement:** Durable Object rooms MUST use the **WebSocket Hibernation API** (`ctx.acceptWebSocket`, `webSocketMessage`, `webSocketClose`, `serializeAttachment`) and Durable Object **`alarm()`** (never in-memory `setInterval`/`setTimeout` for long-lived room state) so idle connections incur near-zero compute duration and survive hibernation cleanly.
- **No paid services or native Rust networking crates:** `src-tauri/Cargo.toml` requires no new Rust dependencies; Tauri connects via standard WebView `WebSocket` (`src-tauri/tauri.conf.json` already has `"csp": null`).
- **Bilingual UI (`ua` default / `en`) & Cozy Artisan design system:** all new Lobby, Online Menu, Incoming Trade, and Reconnect UI must use existing `ArtisanPrimitives.tsx`, Cozy Artisan tokens, and full `ua`/`en` translations.

---

## 4. Approaches Considered & Selected

| Approach | Summary | Trade-Offs | Verdict |
| :--- | :--- | :--- | :--- |
| **1. Cloudflare Workers + SQLite Durable Objects (Server-Authoritative)** | Single Worker serves `dist/` static SPA + WebSocket room Durable Objects executing `src/engine/` directly. | 100% NAT traversal (WSS 443), \$0 free tier, survives host disconnects, true hidden-hand enforcement, instant browser play for Windows/macOS friends. Requires free Cloudflare account + `wrangler deploy`. | **Selected** |
| **2. Host-Authoritative via Cloud Relay (Supabase Realtime / thin WS)** | Host runs game engine locally; cloud relays JSON messages. | 100% NAT traversal, minimal backend code. Still requires external cloud service, yet loses host-disconnect resilience and true hidden-hand security. | Rejected (same infra dependency as #1 with strictly worse reliability/integrity) |
| **3. Native Rust P2P in Tauri (`iroh` QUIC + DERP relay)** | Host runs `iroh::Endpoint` inside `src-tauri`; automatic hole-punching + public relay fallback. | Zero cloud deploy/accounts, ~99% NAT traversal. Desktop Tauri only (no browser play for Windows/macOS friends without multi-OS CI builds), heavier Rust compile & binary (+6–10 MB). | Rejected (user wants browser-accessible links too) |
| **4. Frontend WebRTC DataChannel (PeerJS / Trystero)** | JS P2P with free public signaling. | Fails on ~15–25% of connections (CGNAT/mobile/dorm Symmetric NAT) without a TURN server; WebKitGTK Linux WebRTC quirks. | Rejected (unacceptable reliability) |
| **5. Local WS Server + LAN / Tailscale** | Local Rust WS server; VPN or tunnel for internet. | Simplest networking, but forces friends to install Tailscale/ZeroTier or bundle fragile tunnel binaries. | Rejected (high friend friction) |

---

## 5. System Architecture

### 5.1 Repository Layout (Monorepo, Shared Engine)

```text
catan/
├── src/
│   ├── engine/               # Shared 100% pure TS rules, AI, boardGen, publicView
│   │   ├── rules.ts          # + getPlayerResourceCount / getPlayerDevCardCount helpers
│   │   ├── sanitize.ts       # NEW: sanitizeGameStateForViewer + sanitizeEvent export
│   │   └── ...
│   ├── multiplayer/          # NEW: Shared protocol types + client WebSocket transport
│   │   ├── protocol.ts       # Zod-free strict TS message schemas & validators
│   │   ├── client.ts         # Reconnecting WS client + session storage + server URL resolver
│   │   └── config.ts         # Server URL resolution (same-origin web vs VITE_MP_SERVER_URL in Tauri)
│   ├── store/
│   │   ├── gameStore.ts      # Refactored: offline/online modes, localPlayerId, shared transition effects
│   │   └── mpSlice.ts        # NEW (or modular helpers): lobby, connection, activeTrade, seat status
│   └── ui/
│       ├── MainMenu.tsx      # Offline / Online mode switch (Create Room / Join by Code)
│       ├── OnlineLobby.tsx   # NEW: Cozy Artisan lobby screen (seats, colors, bots, invite link, start)
│       ├── IncomingTradeBar.tsx # NEW: Unified live incoming trade overlay (human or bot proposer)
│       └── ...               # Existing HUD refactored from `isHuman` -> `localPlayerId`
├── worker/                   # NEW: Cloudflare Worker + Durable Object backend
│   ├── index.ts              # HTTP router: `/api/rooms` (POST create), `/api/rooms/:code/ws` (upgrade), static assets fallback
│   ├── roomDO.ts             # CatanRoom Durable Object (WebSocket Hibernation + SQLite + Alarm bot loop)
│   └── tsconfig.json         # Worker TypeScript config (`@cloudflare/workers-types`)
└── wrangler.toml             # Cloudflare Workers config (SQLite DO migration + static `assets` dir `./dist`)
```

**Why raw Durable Objects (no `partyserver` dependency):** Our room protocol is a single class (`CatanRoom`) with ~10 message types, SQLite persistence, and DO alarms. Using Cloudflare's standard `DurableObject` class directly avoids extra third-party framework magic, keeps bundle size tiny, and gives exact control over WebSocket Hibernation `serializeAttachment()` and SQLite `WITHOUT ROWID` writes. *(Builder call: may switch to `partyserver` only if it clearly simplifies without obscuring hibernation or SQLite row counts, though native `DurableObject` is strongly preferred.)*

### 5.2 Endpoint & Static Asset Routing (`worker/index.ts`)

1. `POST /api/rooms`:
   - Generates a random 6-character room code from unambiguous alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no `0/O/1/I`).
   - Checks DO existence (or lets the new DO initialize on create) and returns `{ roomCode }`.
   - Includes permissive CORS headers for Tauri origins (`tauri://localhost`, `http://tauri.localhost`, `http://localhost:*`, `https://tauri.localhost`).
2. `GET /api/rooms/:code/ws`:
   - Validates `code` format (`^[A-Z2-9]{6}$`) and `Upgrade: websocket` header.
   - Forwards directly to `env.CATAN_ROOMS.get(env.CATAN_ROOMS.idFromName(code))`.
3. `GET /api/health`:
   - Returns `200 OK { ok: true, version }`.
4. All other `GET` requests:
   - Served automatically by Cloudflare Workers Static Assets (`assets = { directory = "./dist", binding = "ASSETS", not_found_handling = "single-page-application" }`).
   - Opening `https://<app>.workers.dev/?room=K7M4XP` loads the React app, which detects `?room=K7M4XP` in `window.location.search` and opens the Online Join flow pre-filled with that code.

### 5.3 Server URL Resolution (`src/multiplayer/config.ts`)

- **Browser runtime (`!isTauriRuntime()`):**
  - Default HTTP base = `import.meta.env.VITE_MP_SERVER_URL || window.location.origin` (when served from `*.workers.dev`, same-origin works automatically with zero config; in local `vite dev`, defaults to `http://localhost:8787` when `import.meta.env.DEV` and env var is unset).
- **Tauri desktop runtime (`isTauriRuntime()`):**
  - Uses `import.meta.env.VITE_MP_SERVER_URL` baked at build time (the deployed `https://<app>.workers.dev` URL; in `tauri dev`, falls back to `http://localhost:8787`).
  - Also allows an optional "Custom server URL" override in dev/advanced config only if needed (not cluttered into primary UI).
- WebSocket URL is derived automatically (`https://` → `wss://`, `http://` → `ws://`).

---

## 6. Durable Object Room Lifecycle & Persistence (`worker/roomDO.ts`)

### 6.1 Room Data Model (Persisted in SQLite)

Single SQLite table initialized in `constructor` inside `ctx.blockConcurrencyWhile`:
```sql
CREATE TABLE IF NOT EXISTS room_state (
  id INTEGER PRIMARY KEY,
  json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
) WITHOUT ROWID;
```
Every state mutation writes 1 row (`INSERT OR REPLACE INTO room_state (id, json, updated_at) VALUES (1, ?, ?)`). On 100k writes/day free tier, a full 4-player Catan match (~200–350 actions) uses ~0.3% of the daily quota.

```ts
export type RoomStatus = 'lobby' | 'playing' | 'finished';

export interface RoomSeat {
  seatIndex: number;                // 0..playerCount-1
  kind: 'human' | 'bot' | 'empty';
  nickname: string;                 // e.g. "Іван", or "" when empty/bot
  color: PlayerColor;               // Unique across seats ('red'|'blue'|'orange'|'white')
  playerToken: string | null;       // Secret UUID for human seats (NEVER broadcast to clients)
  connected: boolean;               // Live connection status (derived/synced on WS open/close)
  botTakeover: boolean;             // Host toggled disconnected human to AI control mid-match
  ready: boolean;                   // Optional lobby readiness indicator
}

export interface ActiveOnlineTrade {
  offerId: string;
  proposerId: number;               // seatIndex (human or bot)
  give: ResourceBundle;             // From proposer's perspective
  want: ResourceBundle;             // From proposer's perspective
  /** Per-seat status. Server NEVER sends 'CANNOT_AFFORD' to avoid leaking hidden hands. */
  responses: Record<number,
    | { kind: 'PENDING' }
    | { kind: 'ACCEPT' }
    | { kind: 'REJECT' }
    | { kind: 'COUNTER'; give: ResourceBundle; want: ResourceBundle } // AI bots only in v1
  >;
  expiresAt: number | null;         // Non-null (now + 15_000ms) when proposer is an AI bot
}

export interface PersistedRoomState {
  roomCode: string;
  status: RoomStatus;
  createdAt: number;
  lastActivityAt: number;
  hostSeatIndex: number;
  settings: {
    playerCount: 3 | 4;
    mapPreset: MapPreset;
    botDifficulty: Difficulty;
    botSpeed: 1 | 2;
  };
  seats: RoomSeat[];
  gameState: GameState | null;      // Authoritative full GameState (null in lobby)
  activeTrade: ActiveOnlineTrade | null;
  botTurnContext: {
    lastTurnKey: string | null;
    tradesExecuted: number;
    acquiredResources: ResourceType[];
    humanPrompted: boolean;
    attemptedOfferKeys: string[];
  };
}
```

### 6.2 Authentication, Seat Binding & Hibernation Attachments

- Client connects to `/api/rooms/:code/ws` and sends `{ type: 'HELLO', nickname, playerToken?: string }` as its first message (tokens are sent in the message body, never in URL query strings).
- Server behavior on `HELLO`:
  1. **Reconnect path (`playerToken` matches an existing seat):**
     - Rebinds the socket to that `seatIndex` (closes any stale prior socket for the same `playerToken` with code `4001` "Replaced by newer connection").
     - Marks `seat.connected = true`.
     - If `seat.botTakeover === true`, automatically clears `seat.botTakeover = false` so the returning human immediately reclaims control of their seat!
     - Saves `ws.serializeAttachment({ seatIndex, playerToken })`.
     - Sends `WELCOME` + current sanitized `ROOM_STATE`.
  2. **New join path (no matching `playerToken`):**
     - Only allowed when `status === 'lobby'`. (If `status !== 'lobby'`, rejects with `ERROR { code: 'MATCH_ALREADY_STARTED' }` and closes socket.)
     - Finds first seat with `kind === 'empty'` (or if none, falls back to replacing a `kind === 'bot'` seat while in lobby if `seats` has a bot slot, else rejects with `ERROR { code: 'ROOM_FULL' }`).
     - Assigns new `playerToken = crypto.randomUUID()`, sets `kind = 'human'`, sanitized `nickname` (trimmed, 1–20 chars, fallback `"Player N"`), `connected = true`, assigns first unused `PlayerColor`.
     - If this is the very first human in a fresh room, assigns `hostSeatIndex = seatIndex`.
     - Saves `ws.serializeAttachment({ seatIndex, playerToken })`.
     - Sends `WELCOME { roomCode, seatIndex, playerToken }` to joiner and broadcasts `ROOM_STATE` to all connected clients.
- On `webSocketClose(ws)` / `webSocketError(ws)`:
  - Reads `ws.deserializeAttachment()`.
  - Checks if another newer socket is already attached to that `seatIndex`; if not, marks `seat.connected = false`.
  - **Host migration (all room statuses — `lobby`, `playing`, and `finished`):** whenever the current `hostSeatIndex` disconnects OR sends `LEAVE_ROOM`, immediately and permanently transfer `hostSeatIndex` to the lowest `seatIndex` among remaining connected human seats (if any). This guarantees the room can never deadlock on `SET_BOT_TAKEOVER` or `RETURN_TO_LOBBY` when the original host drops. If the original host later reconnects, they rejoin seamlessly as a seated player (without reclaiming host unless everyone else disconnected).
  - On explicit `LEAVE_ROOM`:
    - In `lobby`: vacates the seat (`kind = 'empty'`, clears `playerToken`, transfers host if needed).
    - In `playing`: marks `connected = false`, enables `botTakeover = true` immediately so the match stays moving, and transfers host if needed.
    - In `finished`: marks `connected = false` and transfers host if needed.
  - Broadcasts updated `ROOM_STATE` and schedules the next alarm (including bot takeover step if active, or GC alarm if zero connected sockets remain).

### 6.3 Room Alarm Scheduling (Bots, Trade Timeout & GC)

Because a Durable Object only has a **single active alarm** at a time (`ctx.storage.setAlarm(timestamp)`), `scheduleNextAlarm()` computes the earliest required wake-up timestamp:
1. **Bot trade expiry**: if `activeTrade?.expiresAt` is set (AI bot waiting on humans to respond to its trade offer), wake at `activeTrade.expiresAt`.
2. **Next AI bot turn/discard step**: if `status === 'playing'`, `gameState.phase !== 'GAME_OVER'`, `activeTrade === null`, and either:
   - `gameState.phase === 'DISCARD'` and any seat in `pendingDiscardPlayerIds` is bot-controlled (`kind === 'bot' || botTakeover`), OR
   - `gameState.phase !== 'DISCARD'` and `seats[gameState.currentPlayerIndex]` is bot-controlled (`kind === 'bot' || botTakeover`),
   schedule alarm for `now + botDelayMs` (`botSpeed === 2 ? 1100 : 2200`, or `4500` immediately after `START_GAME` so clients finish `TurnOrderIntro` before a bot places its opening settlement).
3. **Idle room cleanup (GC)**:
   - If zero connected humans remain: wake at `lastActivityAt + 2 * 60 * 60 * 1000` (2 hours) and call `ctx.storage.deleteAll()` if still idle.
   - If `status === 'finished'` and no rematch started: wake at `lastActivityAt + 24 * 60 * 60 * 1000` (24 hours) and delete room storage.

**Important:** Inside `alarm()`, execute at most **one** bot step (or expire one bot trade), persist SQLite, broadcast sanitized state + delta events, then call `scheduleNextAlarm()` for the next step. This produces natural pacing identical to offline mode and keeps each alarm invocation < 10 ms.

---

## 7. WebSocket Protocol (`src/multiplayer/protocol.ts`)

All frames are UTF-8 JSON with a discriminated `type` field. Server strictly validates payload shape and rejects unknown or malformed messages with `ERROR` without crashing the room.

### 7.1 Client → Server Messages

| Type | Payload | Who / When Allowed |
| :--- | :--- | :--- |
| `HELLO` | `{ nickname: string; playerToken?: string }` | First message after WS open |
| `UPDATE_LOBBY` | `{ playerCount?: 3 \| 4; mapPreset?: MapPreset; botDifficulty?: Difficulty; botSpeed?: 1 \| 2 }` | Host only, `lobby` |
| `SELECT_COLOR` | `{ color: PlayerColor }` | Any seated human, `lobby` (must not be taken by another human; swaps with bot/empty seat if needed) |
| `TOGGLE_SEAT_BOT` | `{ seatIndex: number; mode: 'bot' \| 'empty' }` | Host only, `lobby` (only on non-human seats) |
| `KICK_PLAYER` | `{ seatIndex: number }` | Host only, `lobby` (non-host human; closes their socket with `4002`) |
| `START_GAME` | `{}` | Host only, `lobby` (auto-fills remaining `empty` seats with AI bots up to `playerCount`) |
| `GAME_ACTION` | `{ action: GameAction; clientSeq?: number }` | Seated human, `playing` (validated strictly against `seatIndex`) |
| `PROPOSE_TRADE` | `{ give: ResourceBundle; want: ResourceBundle }` | Active human only, `MAIN` phase |
| `RESPOND_TRADE` | `{ offerId: string; accept: boolean }` | Non-proposer seated human, `MAIN` phase with matching `activeTrade` (on bot offers, first valid `accept: true` executes immediately) |
| `EXECUTE_TRADE_OFFER` | `{ offerId: string; partnerId: number }` | Proposer human only, `MAIN` phase, partner must have responded `ACCEPT` or bot `COUNTER` |
| `CANCEL_TRADE` | `{ offerId: string }` | Proposer human only |
| `SET_BOT_TAKEOVER` | `{ seatIndex: number; enabled: boolean }` | Host only, `playing` (only allowed when target seat is a *disconnected* human) |
| `RETURN_TO_LOBBY` | `{}` | Host only, `finished` (`GAME_OVER`) — resets room back to `lobby` keeping seated players for rematch |
| `LEAVE_ROOM` | `{}` | Any seated human — permanently leaves seat and transfers host if needed (`lobby`: vacates seat; `playing`: marks disconnected + auto-enables `botTakeover`) |
| `PING` | `{ ts: number }` | Any connected client (keepalive; server responds `PONG`) |

### 7.2 Server → Client Messages

| Type | Payload | Notes |
| :--- | :--- | :--- |
| `WELCOME` | `{ roomCode: string; seatIndex: number; playerToken: string }` | Sent once to joining/reconnecting socket |
| `ROOM_STATE` | `{ room: PublicRoomSnapshot; gameState: ClientGameState \| null; activeTrade: ActiveOnlineTrade \| null; events: GameEvent[]; seq: number }` | Tailored **individually per recipient `seatIndex`** (sanitized `gameState` + sanitized incremental `events`) |
| `ACTION_REJECTED` | `{ reason: string; clientSeq?: number }` | Sent only to offending client when an action is illegal/stale |
| `ERROR` | `{ code: ErrorCode; message: string }` | Fatal or lobby errors (`ROOM_NOT_FOUND`, `ROOM_FULL`, `MATCH_ALREADY_STARTED`, `KICKED`, `BAD_MESSAGE`) |
| `PONG` | `{ ts: number }` | Keepalive reply |

`PublicRoomSnapshot` omits `playerToken` from every seat.

---

## 8. State Sanitization & Hidden-Information Security (`src/engine/sanitize.ts`)

To preserve 100% honest Catan gameplay while reusing the entire existing React UI and 3D scene without duplicating types:

1. **Extend `PlayerState` and `GameState` with optional public metadata fields** in `src/engine/types.ts` (100% backward-compatible with offline saves and existing tests):
   - `PlayerState.publicResourceCount?: number`
   - `PlayerState.publicDevCardCount?: number`
   - `GameState.devDeckCount?: number`
2. **Add two small pure helpers in `src/engine/rules.ts`:**
   - `getPlayerResourceCount(player: PlayerState): number` → `player.publicResourceCount ?? getTotalResourceCount(player.resources)`
   - `getPlayerDevCardCount(player: PlayerState): number` → `player.publicDevCardCount ?? player.devCards.length`
   - Update `getRobberStealVictims()` to check `getPlayerResourceCount(p) > 0` and `getLegalActions()` to check `(state.devDeckCount ?? state.devDeck.length) > 0`.
3. **Create `sanitizeGameStateForViewer(state: GameState, viewerId: number): GameState` in `src/engine/sanitize.ts`** (reusing `sanitizeEvent` exported from `src/engine/publicView.ts`):
   - Always sets `rngState: 0` and `devDeck: []` with `devDeckCount: state.devDeck.length`.
   - Always runs `sanitizeEvent(ev, viewerId)` on every item in `eventHistory` (and on every incremental `events[]` batch sent with `ROOM_STATE`).
   - When `state.phase !== 'GAME_OVER'`:
     - For every player with `p.id !== viewerId`: sets `resources` to zero bundle, sets `publicResourceCount: getTotalResourceCount(p.resources)`, sets `devCards: []`, sets `publicDevCardCount: p.devCards.length`.
     - For `p.id === viewerId`: keeps full `resources` and full `devCards`.
   - When `state.phase === 'GAME_OVER'`:
     - Reveals all players' `devCards` and `resources` so the Victory Summary modal computes `getTotalVP` and Victory Point card counts accurately.
4. **Server action authorization checks (never trust client fields):**
   - For `DISCARD_RESOURCES`: verify `action.playerId === senderSeatIndex` and `state.pendingDiscardPlayerIds.includes(senderSeatIndex)`.
   - For `EXECUTE_TRADE`: **reject raw `EXECUTE_TRADE` inside `GAME_ACTION`**! Domestic trades in online mode MUST go through `PROPOSE_TRADE` → `RESPOND_TRADE` → `EXECUTE_TRADE_OFFER` so a rogue client cannot force a unilateral trade with another player without consent.
   - For all other `GameAction`s: verify `state.currentPlayerIndex === senderSeatIndex` and `state.phase !== 'DISCARD' && state.phase !== 'GAME_OVER'`.
   - Wrap `applyAction(state, action)` in `try/catch` and return `ACTION_REJECTED` on any rule violation without mutating room state.
5. **No hand leak in trades (strict Anti-Goal 2 compliance):**
   - **Human-proposed trades:** other human seats appear as `{ kind: 'PENDING' }` to everyone regardless of whether they can afford `want`. On each recipient's client, the "Accept" button is disabled if *their own* hand cannot afford `want` (they can still click "Reject"). When `RESPOND_TRADE { accept: true }` arrives at the server, the server verifies `canAfford(responder.resources, activeTrade.want)` and returns `ACTION_REJECTED` if insufficient.
   - **Bot-proposed trades (strictly public-info gating + first-to-accept):**
     - The server NEVER peeks at humans' hidden hands to decide whether to publish a bot offer (preventing multi-human deduction leaks). Instead, the server opens `activeTrade` whenever `proposeBotTrade(view, ...)` returns an offer **and** at least one connected non-bot-takeover human has `publicResourceCount >= getTotalResourceCount(offer.want)` (purely public card count), with `expiresAt = now + 15_000`.
     - **Resolution rule (First-to-Accept):** the first connected human who sends `RESPOND_TRADE { offerId, accept: true }` (and passes server `canAfford` validation) **immediately executes** `applyAction(state, { type: 'EXECUTE_TRADE', partnerId: senderSeatIndex, give, want })`, clears `activeTrade`, cancels the 15s trade-expiry alarm, and schedules the next bot step. (No waiting confirmation banner on bot offers.)
     - **Early fallback / timeout:** if all connected non-bot-takeover humans click `Reject`, OR the 15-second `expiresAt` alarm fires with no accepting human, the server clears `activeTrade`, records `offerKey` in `attemptedOfferKeys`, tries `findFirstAcceptingBotClockwise(...)`, and schedules the next bot step.

---

## 9. Client Store Refactoring & UI/UX Architecture

### 9.1 Decoupling `localPlayerId` & Shared Transition Effects

Currently, `src/store/gameStore.ts`, `TopBar.tsx`, `HandAndActions.tsx`, `TradeModal.tsx`, `GameOverlays.tsx`, `MainMenu.tsx`, and `InteractiveLayer.tsx` identify the local player via `players.find(p => p.isHuman)` / `activePlayer.isHuman`.

**Refactoring contract:**
- Add `mode: 'offline' | 'online'` and `localPlayerId: number` to `gameStore` (default `0` in offline mode; set to `WELCOME.seatIndex` in online mode).
- Replace every `isHuman` check in UI and `InteractiveLayer.tsx` with `player.id === localPlayerId` (using small selectors `selectLocalPlayer` and `selectIsLocalTurn`).
- Update `TopBar.tsx` and `GameOverlays.tsx` to read opponent card counts via `getPlayerResourceCount(p)` and `getPlayerDevCardCount(p)` so they work identically with sanitized online state and unsanitized offline state.
- Update `getPlayerDisplayName(player, locale, localPlayerId?)`:
  - Offline: behaves identically to today (`Ви` / `You`, `Бот 1..3` / `Bot 1..3`).
  - Online: renders the seat's real nickname (`Іван`, `Саша`, `Бот 2`), tagging the local player's own badge cleanly (e.g. `Іван (Ви)` in turn order / chronicle / victory table, while the bottom-left player card shows their nickname).
- Extract `applyVisualAndAudioEffects(prevState, nextState, events, localPlayerId)` in `gameStore.ts` so both offline `commitGameTransition` and online `handleServerRoomState` drive:
  - 3D dice roll animation (`DICE_ROLLED`)
  - Floating resource gain popups (`RESOURCES_DISTRIBUTED`)
  - Placement bounce (`BUILDING_PLACED`)
  - Steal notice toast (`CARD_STOLEN` — only showing stolen resource name when `thiefId === localPlayerId || victimId === localPlayerId`, matching sanitized event!)
  - Sound effects (`soundEngine.play(...)`)
  - `eventFeed` updates and automatic `interactionMode` transitions (`SETUP_SETTLEMENT`, `SETUP_ROAD`, `MOVE_ROBBER`, `ROAD_BUILDING`, `idle`).
- In online mode:
  - `dispatchHumanAction(action)` sends `{ type: 'GAME_ACTION', action }` over WebSocket (no local `applyAction` mutation — wait for authoritative `ROOM_STATE` echo; round-trip is ~30–80 ms on Cloudflare edge, imperceptible in a turn-based board game, and prevents desync bugs).
  - Offline autosave (`activeSaveStore.saveGame`) is **skipped** when `mode === 'online'` (server SQLite is the source of truth; client only persists `{ roomCode, playerToken, nickname }` in `localStorage` key `catan.mpSession.v1`).

### 9.2 New & Updated UI Screens (Cozy Artisan Style)

1. **Main Menu (`MainMenu.tsx`)**:
   - Add a top `BrassSegmentedControl` switching between **`Офлайн`** (`Offline`) and **`Онлайн`** (`Online`).
   - `Офлайн` tab: exact current menu (including `Продовжити партію`, no regressions, fits without scrollbar).
   - `Онлайн` tab:
     - If `catan.mpSession.v1` has a recent saved session, show a **`Повернутися в кімнату {CODE}`** (`Rejoin Room {CODE}`) parchment card (mirroring «Продовжити партію») with a small discard (`×`) button.
     - **Nickname input** (Cozy Artisan parchment input, persisted in `catan.nickname.v1`, max 20 chars).
     - **`Створити кімнату`** (`Create Room`) crimson CTA → calls `POST /api/rooms`, connects WS, transitions to `OnlineLobby`.
     - **Join row**: 6-char uppercase room code input + **`Приєднатися`** (`Join`) forest button.
     - Automatically opens the `Онлайн` tab with pre-filled room code if the URL contains `?room=XXXXXX`.
   - Hide **`Вийти з гри`** (`Exit Game`) when `!isTauriRuntime()` (browser mode).

2. **Online Lobby (`src/ui/OnlineLobby.tsx`)** (docked over the live 3D board preview just like `MainMenu`):
   - **Room Header**: Large monospace room code (`K7M4XP`) + **`Копіювати код`** and **`Копіювати посилання`** buttons with "Copied!" feedback.
   - **Seats List (3 or 4 rows)**:
     - Shows Heraldic Shield (clickable color picker for your own seat), player name, `Хост` / `Host` crown badge, online green/offline amber dot, or `Бот` badge.
     - Host can toggle empty/bot slots or kick another human.
   - **Match Settings (Host editable, Guests read-only)**:
     - Player count (`3` / `4`), Map preset (`Класична` / `Збалансована випадкова`), Bot difficulty (`Легкий` / `Середній` / `Складний`), Bot speed (`1x` / `2x`).
   - **Footer**:
     - Host: **`Почати партію`** (`Start Match`) crimson CTA (note: displays inline hint if empty seats will auto-fill with bots).
     - Guest: status message `"Очікуємо, поки хост почне партію..."`.
     - **`Вийти з кімнати`** (`Leave Room`) button.

3. **In-Game Online HUD Additions**:
   - **TopBar Opponent Cards**: small connection status dot next to human opponents' names (green = connected, amber = disconnected, bot icon = bot-controlled).
   - **Disconnected Banner / Host Takeover Control**:
     - Inside Pause Menu (`GameOverlays.tsx`) for the host in online mode: a compact "Гравці кімнати" list where any *disconnected* human has a toggle button **`Замінити на бота`** / **`Повернути гравцю`**.
     - If the local client loses WebSocket connection, show a non-blocking top status pill **`Перепідключення...`** while `client.ts` retries with exponential backoff (1s → 2s → 4s → max 10s).
   - **Trade Modal (`TradeModal.tsx`)**:
     - Rename tab `Боти` → `Гравці` (`Players`) in online mode.
     - Submitting `PROPOSE_TRADE` renders every other seat (humans + bots) with live badges: `Очікуємо...` (human `PENDING`), `Згоден` (`ACCEPT`), `Відмовив` (`REJECT`), or bot `Зустрічна` (`COUNTER`).
     - Proposer clicks **`Прийняти угоду`** next to any accepting human or bot to execute, or **`Скасувати`** / close modal to cancel.
   - **Incoming Trade Bar (`src/ui/IncomingTradeBar.tsx`)**:
     - Replaces/generalizes the existing `incomingBotTrade` overlay so **both** human-proposed and bot-proposed offers render in one consistent Cozy Artisan panel at the bottom/center (non-blocking the 3D board so you can still inspect the map!):
       - Shows proposer's shield + name, `Віддає` (`Gives`) pills → `Просить` (`Wants`) pills (plus a subtle countdown indicator when `activeTrade.expiresAt` is set on a bot offer).
       - Buttons: **`Прийняти`** (disabled if your hand can't afford `want`, with tooltip) and **`Відхилити`**.
       - For **human-proposed** offers, clicking `Прийняти` updates the badge to `"Ви погодилися — очікуємо підтвердження автора..."` until the proposer executes or cancels.
       - For **bot-proposed** offers, clicking `Прийняти` executes the trade immediately (first-to-accept) and dismisses the bar.
   - **Simultaneous Discard Status**:
     - During `DISCARD`, if `localPlayerId` has already discarded (or had `<= 7` cards) while other humans are still discarding, TopBar phase subtitle lists who is still discarding (`Очікуємо скидання: Саша`).
   - **Pause Menu & Victory Summary (`GameOverlays.tsx`)**:
     - In online mode, Pause Menu hides `Почати заново` mid-match (no unilateral restart); `Головне меню` becomes `Вийти з кімнати` (with a confirmation note that a bot will take over your seat if you leave mid-match).
     - On `GAME_OVER`, Host sees **`Повернутися в лобі (реванш)`** (`Return to Lobby`) which brings all connected players back to the same room lobby for an instant rematch; all players also have **`Вийти в меню`**.

---

## 10. Deployment & Local Development

### 10.1 Local Development Workflow
- Terminal 1 (or single `npm run dev:mp` script): `npx wrangler dev --port 8787` (runs the Cloudflare Worker + real local SQLite Durable Object via Miniflare).
- Terminal 2: `npm run dev` (Vite on `http://localhost:1420`, connecting to `http://localhost:8787`).
- Testing 2–4 humans locally: open 2–4 browser tabs (or 1 Tauri window + 2 browser tabs — note: to test multiple humans in one browser without sharing `localStorage`, use Incognito windows or `?devProfile=p2` query parameter in dev mode to namespace `catan.mpSession.v1`!).

### 10.2 Production Deployment (`*.workers.dev`)
- One-time setup: `npx wrangler login` (free Cloudflare account), set `name = "catan-tabletop"` in `wrangler.toml`.
- Deploy command (`npm run deploy:worker`): runs `npm run build` (produces `dist/`) followed by `npx wrangler deploy` — publishes both the web SPA and the Durable Object server in one atomic deploy to `https://catan-tabletop.<subdomain>.workers.dev`.
- Tauri builds (`release.yml`): pass `VITE_MP_SERVER_URL=https://catan-tabletop.<subdomain>.workers.dev` (via repo variable or default constant once deployed) so the installed Linux desktop app automatically connects to the live Worker.

---

## 11. Testing & Verification Strategy

1. **Unit tests (`vitest`)**:
   - `src/engine/__tests__/sanitize.test.ts`: verify opponent resources, opponent dev cards, `devDeck`, `rngState`, `CARD_STOLEN`, and `DEV_CARD_BOUGHT` are strictly stripped during play, counts remain accurate, `getRobberStealVictims` & `getLegalActions` work on sanitized state, and `GAME_OVER` reveals all VP cards.
   - `src/multiplayer/__tests__/protocol.test.ts`: verify message validation rejects malformed frames and invalid resource bundles.
   - `worker/__tests__/roomDO.test.ts` (pure RoomController state-machine tests, decoupled from Cloudflare runtime wrapper so `vitest` runs fast without Miniflare overhead):
     - Lobby join, color conflict handling, host migration, start game with auto-filled bots.
     - Action authorization (rejects out-of-turn action, rejects spoofed `DISCARD_RESOURCES.playerId`, rejects raw `EXECUTE_TRADE`).
     - Human-to-human trade flow (`PROPOSE_TRADE` → `RESPOND_TRADE` → `EXECUTE_TRADE_OFFER`, affordability rejection without leaking state, auto-cancel on action/end turn).
     - Hybrid bot turn stepping + bot trade 15s timeout fallback.
     - Simultaneous multi-human `DISCARD` on rolling 7.
     - Disconnect + reconnect with `playerToken` + host `SET_BOT_TAKEOVER` + automatic reclaim on reconnect.
   - `src/store/__tests__/gameStore.test.ts`: verify existing offline tests still pass 100% + new tests for `localPlayerId !== 0` and online `ROOM_STATE` ingestion driving sound/dice/steal effects.
2. **End-to-end local multi-client verification**:
   - Spin up `wrangler dev` + `vite`, open two isolated browser contexts, create room in context A, join via `?room=CODE` in context B, add 1 AI bot, play through Turn Order Intro, setup placements, dice roll, resource distribution, human-to-human trade, disconnect & reconnect context B, and verify zero console errors and zero leaked opponent cards in WebSocket frames.

---

## 12. Left to the Builder

The following minor implementation details are intentionally left to the implementation plan / builder:
- Exact modular split inside `worker/` (e.g. extracting pure `RoomController` class in `worker/roomController.ts` wrapped by thin `CatanRoom` Durable Object shell in `worker/roomDO.ts` for easy `vitest` unit testing — strongly encouraged).
- Exact Tailwind classes and animation timings for `OnlineLobby.tsx` and `IncomingTradeBar.tsx` (following existing Cozy Artisan tokens in `src/index.css` and `ArtisanPrimitives.tsx`).
- Exact backoff curve / jitter and ping interval (e.g., 25s client ping to detect dead tabs cleanly while letting DO hibernate properly — wait: note that Cloudflare DO WebSocket Hibernation supports `ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"))` which answers heartbeats **without even waking the DO**! Builder should use `setWebSocketAutoResponse` for heartbeats!).
- Exact i18n key naming under `mp.*` / `lobby.*` in `src/i18n/{ua,en,types}.ts`.
