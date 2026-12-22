# Catan Tabletop — Online Multiplayer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add zero-port-forwarding online multiplayer (2–4 humans + AI bots) to Catan Tabletop using a server-authoritative Cloudflare Workers + SQLite Durable Objects backend that also serves the web app for cross-platform browser play alongside the existing Linux Tauri desktop app.

**Architecture:** The pure TypeScript game engine in `src/engine/` runs authoritatively inside a single `CatanRoom` SQLite-backed Durable Object using Cloudflare's WebSocket Hibernation API and `alarm()` scheduling for AI bot steps, bot-trade timeouts, and idle GC. A thin `RoomController` state machine decouples room/protocol logic from the Cloudflare runtime for fast `vitest` unit testing, while the client refactors `gameStore` and HUD components from single-human `isHuman` checks to `localPlayerId` with shared visual/audio transition effects so both offline and online modes render identically.

**Tech Stack:** TypeScript 7, React 19, Zustand 5, Tailwind CSS 4, Vite 8, Tauri v2, Cloudflare Workers (`wrangler`, `@cloudflare/workers-types`), SQLite Durable Objects (WebSocket Hibernation API), Vitest 5.

**Spec:** `docs/superpowers/specs/2026-12-22-online-multiplayer-design.md`

## Global Constraints

- Hosting must stay within Cloudflare Workers Free Plan (\$0/month): SQLite-backed Durable Objects with single-row `WITHOUT ROWID` storage, WebSocket Hibernation API (`ctx.acceptWebSocket`, `serializeAttachment`, `setWebSocketAutoResponse`), and DO `alarm()` (no long-lived `setInterval`/`setTimeout`).
- Zero new Rust crates or Tauri capabilities in `src-tauri/`; offline single-player mode and autosave must continue working with zero internet access and zero test regressions.
- Never duplicate Catan rules: `worker/` imports `src/engine/` directly.
- Strict hidden-information integrity: never send opponents' `resources`, `devCards`, `devDeck` order, `rngState`, unredacted `CARD_STOLEN.resource` / `DEV_CARD_BOUGHT.cardType`, or hidden-hand affordability flags (`CANNOT_AFFORD`) over the wire during active play (`phase !== 'GAME_OVER'`).
- Bilingual UI (`ua` default / `en`) following the Cozy Artisan design system (`ArtisanPrimitives.tsx`, zero `rounded-full` UI containers, zero external CDN fetches).
- Room codes use 6 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no `0/O/1/I`); auth uses opaque UUID `playerToken` sent inside `HELLO` (never in URL query strings).
- Host privileges migrate immediately and permanently to the lowest connected human `seatIndex` on disconnect or `LEAVE_ROOM` across all room statuses (`lobby`, `playing`, `finished`).

## Review Focus

- **Stale socket close after fast tab refresh:** A reconnecting client with the same `playerToken` opens socket B before socket A's `webSocketClose` fires; socket A's close handler must NOT mark the seat disconnected or trigger host migration (pinned in Task 3 & Task 4).
- **Stale `offerId` / post-spend trade race:** A partner sends `RESPOND_TRADE` or proposer sends `EXECUTE_TRADE_OFFER` for a canceled/superseded offer or after resources changed; server must verify matching `offerId` and re-check `canAfford` on both hands before mutating state (pinned in Task 3).
- **Host disconnects mid-match on their own turn (or while another human is offline):** Immediate host migration must transfer `SET_BOT_TAKEOVER` and `RETURN_TO_LOBBY` powers to the lowest connected human so the match never deadlocks (pinned in Task 3).
- **Bot trade zero-leak & crafted `RESPOND_TRADE`:** In a 2-human room, a bot must gate trade publication strictly on public card counts (`publicResourceCount >= wantTotal`), never peeking at hidden hands, and reject crafted `accept: true` frames from players who cannot afford `want` (pinned in Task 3).
- **Reconnecting human reclaiming a `botTakeover` seat during `DISCARD` or `MAIN`:** Reconnecting with a valid `playerToken` must immediately clear `botTakeover`, return a freshly sanitized snapshot with the player's real hand, and prevent any scheduled bot alarm from acting on their seat (pinned in Task 3 & Task 6).

---

## File Structure Map

- **Engine sanitization (Task 1):**
  - Modify: `src/engine/types.ts`, `src/engine/rules.ts`, `src/engine/publicView.ts`
  - Create: `src/engine/sanitize.ts`, `src/engine/__tests__/sanitize.test.ts`
- **Shared protocol (Task 2):**
  - Create: `src/multiplayer/protocol.ts`, `src/multiplayer/__tests__/protocol.test.ts`
- **Pure room state machine (Task 3):**
  - Modify: `vitest.config.ts`
  - Create: `worker/roomController.ts`, `worker/__tests__/roomController.test.ts`
- **Cloudflare Worker + Durable Object (Task 4):**
  - Modify: `package.json`
  - Create: `wrangler.toml`, `worker/tsconfig.json`, `worker/roomDO.ts`, `worker/index.ts`
- **Client transport & config (Task 5):**
  - Create: `src/multiplayer/config.ts`, `src/multiplayer/client.ts`, `src/multiplayer/__tests__/client.test.ts`
- **i18n & Store online mode (Task 6):**
  - Modify: `src/i18n/types.ts`, `src/i18n/ua.ts`, `src/i18n/en.ts`, `src/store/gameStore.ts`, `src/store/__tests__/gameStore.test.ts`
- **HUD & 3D `localPlayerId` refactor (Task 7):**
  - Modify: `src/ui/MainMenu.tsx`, `src/ui/TopBar.tsx`, `src/ui/HandAndActions.tsx`, `src/ui/EventFeedAndCostCard.tsx`, `src/ui/TurnOrderIntro.tsx`, `src/ui/TradeModal.tsx`, `src/ui/GameOverlays.tsx`, `src/scene/InteractiveLayer.tsx`
- **Online Lobby, Incoming Trade Bar & App wiring (Task 8):**
  - Create: `src/ui/OnlineLobby.tsx`, `src/ui/IncomingTradeBar.tsx`
  - Modify: `src/App.tsx`, `tests/cozy-artisan-theme.test.ts`

---

### Task 1: Engine State Sanitization & Public Count Helpers

**Files:**
- Modify: `src/engine/types.ts:163-179,261-290`
- Modify: `src/engine/rules.ts:48-55,223-240,450-458`
- Modify: `src/engine/publicView.ts:22-73`
- Create: `src/engine/sanitize.ts`
- Test: `src/engine/__tests__/sanitize.test.ts`

**Interfaces:**
- Consumes: `GameState`, `PlayerState`, `GameEvent` from `src/engine/types.ts`; `getTotalResourceCount`, `getRobberStealVictims`, `getLegalActions` from `src/engine/rules.ts`.
- Produces:
  - `PlayerState.publicResourceCount?: number` and `PlayerState.publicDevCardCount?: number` in `src/engine/types.ts`
  - `GameState.devDeckCount?: number` in `src/engine/types.ts`
  - `getPlayerResourceCount(player: Pick<PlayerState, 'resources' | 'publicResourceCount'>): number` in `src/engine/rules.ts`
  - `getPlayerDevCardCount(player: Pick<PlayerState, 'devCards' | 'publicDevCardCount'>): number` in `src/engine/rules.ts`
  - `sanitizeEvent(event: GameEvent, viewerId: number): GameEvent` exported from `src/engine/publicView.ts`
  - `sanitizeGameStateForViewer(state: GameState, viewerId: number): GameState` in `src/engine/sanitize.ts`

- [ ] **Step 1: Write failing sanitization tests in `src/engine/__tests__/sanitize.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import {
  createInitialState,
  getLegalActions,
  getPlayerDevCardCount,
  getPlayerResourceCount,
  getRobberStealVictims,
} from '../rules.ts';
import { sanitizeGameStateForViewer } from '../sanitize.ts';
import type { GameConfig, GameState } from '../types.ts';

function makeTestState(): GameState {
  const config: GameConfig = {
    mapPreset: 'classic',
    seed: 101,
    players: [
      { name: 'Ivan', color: 'red', isHuman: true, difficulty: 'medium' },
      { name: 'Sasha', color: 'blue', isHuman: true, difficulty: 'medium' },
      { name: 'Bot 2', color: 'orange', isHuman: false, difficulty: 'medium' },
    ],
  };
  const state = createInitialState(config);
  state.phase = 'MAIN';
  state.currentPlayerIndex = 0;
  state.players[0].resources = { lumber: 1, brick: 1, wool: 1, grain: 1, ore: 1 };
  state.players[1].resources = { lumber: 2, brick: 0, wool: 1, grain: 0, ore: 1 };
  state.players[1].devCards = [
    { type: 'victory_point', boughtTurn: 1 },
    { type: 'knight', boughtTurn: 2 },
  ];
  state.eventHistory.push(
    { type: 'CARD_STOLEN', thiefId: 1, victimId: 2, resource: 'ore' },
    { type: 'CARD_STOLEN', thiefId: 0, victimId: 1, resource: 'lumber' },
    { type: 'DEV_CARD_BOUGHT', playerId: 1, cardType: 'victory_point' },
    { type: 'DEV_CARD_BOUGHT', playerId: 0, cardType: 'knight' },
  );
  return state;
}

describe('sanitizeGameStateForViewer', () => {
  it('strips opponent hands, devCards, devDeck order, rngState, and unauthorized private events', () => {
    const state = makeTestState();
    const view = sanitizeGameStateForViewer(state, 0);

    expect(view.rngState).toBe(0);
    expect(view.devDeck).toEqual([]);
    expect(view.devDeckCount).toBe(state.devDeck.length);

    expect(view.players[0].resources).toEqual(state.players[0].resources);
    expect(view.players[1].resources).toEqual({ lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 });
    expect(getPlayerResourceCount(view.players[1])).toBe(4);
    expect(view.players[1].devCards).toEqual([]);
    expect(getPlayerDevCardCount(view.players[1])).toBe(2);

    const stolenOther = view.eventHistory.find(
      (e) => e.type === 'CARD_STOLEN' && e.thiefId === 1 && e.victimId === 2,
    );
    const stolenSelf = view.eventHistory.find(
      (e) => e.type === 'CARD_STOLEN' && e.thiefId === 0 && e.victimId === 1,
    );
    const boughtOther = view.eventHistory.find(
      (e) => e.type === 'DEV_CARD_BOUGHT' && e.playerId === 1,
    );
    const boughtSelf = view.eventHistory.find(
      (e) => e.type === 'DEV_CARD_BOUGHT' && e.playerId === 0,
    );
    expect(stolenOther && 'resource' in stolenOther ? stolenOther.resource : undefined).toBeUndefined();
    expect(stolenSelf && 'resource' in stolenSelf ? stolenSelf.resource : undefined).toBe('lumber');
    expect(boughtOther && 'cardType' in boughtOther ? boughtOther.cardType : undefined).toBeUndefined();
    expect(boughtSelf && 'cardType' in boughtSelf ? boughtSelf.cardType : undefined).toBe('knight');
  });

  it('preserves BUY_DEV_CARD legality and robber steal victims on sanitized state', () => {
    const state = makeTestState();
    const targetHex = state.board.hexes.find((h) => h.id !== state.robberHexId)!;
    state.board.vertices[targetHex.vertexIds[0]].building = { playerId: 1, kind: 'settlement' };
    state.board.vertices[targetHex.vertexIds[2]].building = { playerId: 2, kind: 'settlement' };
    const view = sanitizeGameStateForViewer(state, 0);

    expect(getLegalActions(view).some((a) => a.type === 'BUY_DEV_CARD')).toBe(true);
    expect(getRobberStealVictims(view, 0, targetHex.id)).toEqual([1]);
  });

  it('reveals all players devCards and resources when phase is GAME_OVER', () => {
    const state = makeTestState();
    state.phase = 'GAME_OVER';
    state.winnerId = 1;
    const view = sanitizeGameStateForViewer(state, 0);

    expect(view.players[1].devCards).toEqual(state.players[1].devCards);
    expect(view.players[1].resources).toEqual(state.players[1].resources);
    expect(view.rngState).toBe(0);
    expect(view.devDeck).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/engine/__tests__/sanitize.test.ts`
Expected: FAIL (module `../sanitize.ts` and exported helpers not found).

- [ ] **Step 3: Add optional public count fields & helpers, export `sanitizeEvent`, and implement `sanitizeGameStateForViewer`**

- In `src/engine/types.ts`, add optional `publicResourceCount?: number` and `publicDevCardCount?: number` to `PlayerState`, and optional `devDeckCount?: number` to `GameState`.
- In `src/engine/rules.ts`, add and export `getPlayerResourceCount(player)` (`player.publicResourceCount ?? getTotalResourceCount(player.resources)`) and `getPlayerDevCardCount(player)` (`player.publicDevCardCount ?? player.devCards.length`); update `getRobberStealVictims` to check `getPlayerResourceCount(state.players[b.playerId]) > 0` and `getLegalActions` to check `(state.devDeckCount ?? state.devDeck.length) > 0`.
- In `src/engine/publicView.ts`, add `export` to `sanitizeEvent(event: GameEvent, viewerId: number): GameEvent`.
- In `src/engine/sanitize.ts`, implement `sanitizeGameStateForViewer(state: GameState, viewerId: number): GameState` returning a deep-cloned `GameState` with `rngState: 0`, `devDeck: []`, `devDeckCount: state.devDeck.length`, sanitized `eventHistory`, and (unless `state.phase === 'GAME_OVER'`) zeroed `resources` + `publicResourceCount` and empty `devCards` + `publicDevCardCount` for all `p.id !== viewerId`.

- [ ] **Step 4: Run tests and typecheck to verify pass**

Run: `npm run typecheck && npx vitest run src/engine/__tests__/sanitize.test.ts src/engine/__tests__/rules.test.ts`
Expected: PASS on all tests, 0 TS errors.

- [ ] **Step 5: Commit**

```bash
git add src/engine/types.ts src/engine/rules.ts src/engine/publicView.ts src/engine/sanitize.ts src/engine/__tests__/sanitize.test.ts
git commit -m "feat(engine): add state sanitization and public count helpers for multiplayer"
```

---

### Task 2: Shared Multiplayer Protocol & Message Validation

**Files:**
- Create: `src/multiplayer/protocol.ts`
- Test: `src/multiplayer/__tests__/protocol.test.ts`

**Interfaces:**
- Consumes: `Difficulty`, `GameAction`, `GameEvent`, `GameState`, `MapPreset`, `PlayerColor`, `ResourceBundle`, `ResourceType` from `../engine/types.ts`.
- Produces (exported from `src/multiplayer/protocol.ts`):
  - `ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'`
  - `ROOM_CODE_LENGTH = 6`
  - `isValidRoomCode(code: string): boolean`
  - `normalizeRoomCode(raw: string): string`
  - `sanitizeNickname(raw: string, fallback: string): string` (trims, collapses whitespace, clamps to 1..20 chars)
  - `isValidResourceBundle(value: unknown): value is ResourceBundle` (exact 5 resource keys, non-negative finite integers `<= 99`)
  - `RoomStatus = 'lobby' | 'playing' | 'finished'`
  - `LobbySettings = { playerCount: 3 | 4; mapPreset: MapPreset; botDifficulty: Difficulty; botSpeed: 1 | 2 }`
  - `PublicRoomSeat = { seatIndex: number; kind: 'human' | 'bot' | 'empty'; nickname: string; color: PlayerColor; connected: boolean; botTakeover: boolean }`
  - `PublicRoomSnapshot = { roomCode: string; status: RoomStatus; hostSeatIndex: number; settings: LobbySettings; seats: PublicRoomSeat[] }`
  - `TradeSeatResponse = { kind: 'PENDING' } | { kind: 'ACCEPT' } | { kind: 'REJECT' } | { kind: 'COUNTER'; give: ResourceBundle; want: ResourceBundle }`
  - `ActiveOnlineTrade = { offerId: string; proposerId: number; give: ResourceBundle; want: ResourceBundle; responses: Record<number, TradeSeatResponse>; expiresAt: number | null }`
  - `MpErrorCode = 'ROOM_NOT_FOUND' | 'ROOM_FULL' | 'MATCH_ALREADY_STARTED' | 'KICKED' | 'BAD_MESSAGE' | 'UNAUTHORIZED' | 'SERVER_ERROR'`
  - `ClientMessage` (exact 15 discriminated union variants from Spec Section 7.1)
  - `ServerMessage` (exact 5 discriminated union variants from Spec Section 7.2)
  - `parseClientMessage(raw: string): ClientMessage | null`
  - `parseServerMessage(raw: string): ServerMessage | null`

- [ ] **Step 1: Write failing protocol tests in `src/multiplayer/__tests__/protocol.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import {
  isValidResourceBundle,
  isValidRoomCode,
  normalizeRoomCode,
  parseClientMessage,
  parseServerMessage,
  sanitizeNickname,
} from '../protocol.ts';

describe('multiplayer protocol validation', () => {
  it('validates 6-char unambiguous room codes and rejects 0/O/1/I', () => {
    expect(isValidRoomCode('K7M4XP')).toBe(true);
    expect(normalizeRoomCode(' k7m4xp ')).toBe('K7M4XP');
    expect(isValidRoomCode('K7M4XO')).toBe(false);
    expect(isValidRoomCode('K7M4X0')).toBe(false);
    expect(isValidRoomCode('K7M4X1')).toBe(false);
    expect(isValidRoomCode('K7M4XI')).toBe(false);
    expect(isValidRoomCode('K7M4')).toBe(false);
  });

  it('sanitizes nicknames to max 20 chars with fallback on blank', () => {
    expect(sanitizeNickname('   Саша   Братишка  ', 'Player 1')).toBe('Саша Братишка');
    expect(sanitizeNickname('   ', 'Player 2')).toBe('Player 2');
    expect(sanitizeNickname('A'.repeat(30), 'P').length).toBe(20);
  });

  it('rejects negative, fractional, NaN, or oversized resource bundles', () => {
    expect(isValidResourceBundle({ lumber: 1, brick: 0, wool: 2, grain: 0, ore: 0 })).toBe(true);
    expect(isValidResourceBundle({ lumber: -1, brick: 0, wool: 0, grain: 0, ore: 0 })).toBe(false);
    expect(isValidResourceBundle({ lumber: 1.5, brick: 0, wool: 0, grain: 0, ore: 0 })).toBe(false);
    expect(isValidResourceBundle({ lumber: 100, brick: 0, wool: 0, grain: 0, ore: 0 })).toBe(false);
    expect(isValidResourceBundle({ lumber: 1 })).toBe(false);
  });

  it('parses valid client messages and rejects malformed frames', () => {
    expect(parseClientMessage(JSON.stringify({ type: 'HELLO', nickname: 'Іван' }))).toEqual({
      type: 'HELLO',
      nickname: 'Іван',
    });
    expect(
      parseClientMessage(
        JSON.stringify({
          type: 'PROPOSE_TRADE',
          give: { lumber: 1, brick: 0, wool: 0, grain: 0, ore: 0 },
          want: { lumber: 0, brick: 1, wool: 0, grain: 0, ore: 0 },
        }),
      ),
    ).not.toBeNull();
    expect(parseClientMessage('{bad json')).toBeNull();
    expect(parseClientMessage(JSON.stringify({ type: 'UNKNOWN_CMD' }))).toBeNull();
    expect(
      parseClientMessage(JSON.stringify({ type: 'UPDATE_LOBBY', playerCount: 5 })),
    ).toBeNull();
    expect(
      parseClientMessage(JSON.stringify({ type: 'SELECT_COLOR', color: 'purple' })),
    ).toBeNull();
  });

  it('parses valid server messages and rejects unknown server frame types', () => {
    const welcome = parseServerMessage(
      JSON.stringify({ type: 'WELCOME', roomCode: 'K7M4XP', seatIndex: 0, playerToken: 'tok-1' }),
    );
    expect(welcome?.type).toBe('WELCOME');
    expect(parseServerMessage(JSON.stringify({ type: 'NOPE' }))).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/multiplayer/__tests__/protocol.test.ts`
Expected: FAIL (module `../protocol.ts` not found).

- [ ] **Step 3: Implement `src/multiplayer/protocol.ts`**

Define all exported types, constants, and strict runtime validators (`parseClientMessage`, `parseServerMessage`, `isValidRoomCode`, `normalizeRoomCode`, `sanitizeNickname`, `isValidResourceBundle`) matching Spec Sections 6.1, 7.1, and 7.2. Validate `GAME_ACTION.action.type` against the exact `GameAction` union variants and numeric/enum fields.

- [ ] **Step 4: Run test and typecheck to verify pass**

Run: `npm run typecheck && npx vitest run src/multiplayer/__tests__/protocol.test.ts`
Expected: PASS, 0 TS errors.

- [ ] **Step 5: Commit**

```bash
git add src/multiplayer/protocol.ts src/multiplayer/__tests__/protocol.test.ts
git commit -m "feat(mp): add shared multiplayer protocol types and validators"
```

---

### Task 3: Server Room Controller State Machine (`worker/roomController.ts`)

**Files:**
- Modify: `vitest.config.ts:1-8`
- Create: `worker/roomController.ts`
- Test: `worker/__tests__/roomController.test.ts`

**Interfaces:**
- Consumes: `src/engine/rules.ts`, `src/engine/ai.ts`, `src/engine/publicView.ts`, `src/engine/sanitize.ts`, `src/multiplayer/protocol.ts`.
- Produces (exported from `worker/roomController.ts`):
  - `PersistedRoomState` (exact schema from Spec Section 6.1, plus `seq: number` and `botTurnReadyAt: number | null` for initial 4500ms `TurnOrderIntro` pause)
  - `RoomEffect` discriminated union returned by every controller method so the DO shell executes side effects cleanly without coupling tests to Cloudflare sockets:
    - `{ kind: 'SEND'; connId: string; message: ServerMessage }`
    - `{ kind: 'BROADCAST_STATE'; events: GameEvent[] }`
    - `{ kind: 'CLOSE'; connId: string; code: number; reason: string }`
    - `{ kind: 'PERSIST' }`
    - `{ kind: 'DELETE_STORAGE' }`
  - `RoomController` class:
    - `constructor(roomCode: string, persisted?: PersistedRoomState | null, deps?: { now?: () => number; uuid?: () => string; seed?: () => number })`
    - `getPersistedState(): PersistedRoomState`
    - `buildPublicRoomSnapshot(): PublicRoomSnapshot`
    - `buildRoomStateMessageForSeat(seatIndex: number, events?: GameEvent[]): Extract<ServerMessage, { type: 'ROOM_STATE' }>`
    - `getSeatForConn(connId: string): number | null`
    - `handleMessage(connId: string, msg: ClientMessage): RoomEffect[]`
    - `handleDisconnect(connId: string): RoomEffect[]`
    - `handleAlarm(): RoomEffect[]`
    - `getNextAlarmTimestamp(): number | null`
    - `restoreConnection(connId: string, seatIndex: number, playerToken: string): boolean` (called by DO after hibernation wakeup from `ws.deserializeAttachment()`)

- [ ] **Step 1: Add `'worker/**/*.test.ts'` to `vitest.config.ts` and write failing `worker/__tests__/roomController.test.ts`**

Update `vitest.config.ts` `include` array to `['src/**/*.test.ts', 'tests/**/*.test.ts', 'worker/**/*.test.ts']`.

Create `worker/__tests__/roomController.test.ts` with tests covering:
1. **Lobby flow & host authority**: first `HELLO` becomes host at seat 0; second `HELLO` joins seat 1 with distinct color; non-host `UPDATE_LOBBY` / `START_GAME` rejected; `SELECT_COLOR` swaps with empty/bot seat and rejects color held by another human; `START_GAME` auto-fills remaining seats up to `playerCount` with AI bots and schedules initial bot delay `4500ms` if first seat is a bot.
2. **Stale socket close after fast refresh (Review Focus #1)**: connA connects as seat 0 (`token0`), connB sends `HELLO` with `token0` → server emits `CLOSE` for connA (`4001`) and binds connB; subsequent `handleDisconnect('connA')` does **not** mark seat 0 disconnected or migrate host.
3. **Action authorization & raw `EXECUTE_TRADE` rejection**: rejects out-of-turn `GAME_ACTION`, rejects spoofed `DISCARD_RESOURCES` (`action.playerId !== seatIndex`), rejects raw `EXECUTE_TRADE` inside `GAME_ACTION`, and wraps illegal rule actions in `ACTION_REJECTED` without mutating state.
4. **Human open-table trade & stale `offerId` race (Review Focus #2)**: active human proposes trade → bots immediately evaluate (`ACCEPT`/`COUNTER`/`REJECT`), other humans get `PENDING` regardless of affordability; partner sends `RESPOND_TRADE { accept: true }` when unable to afford → `ACTION_REJECTED`; valid `accept: true` updates status to `ACCEPT`; proposer executes `EXECUTE_TRADE_OFFER` → transfers resources and clears `activeTrade`; stale `offerId` or post-spend unaffordable execution is rejected cleanly; any non-trade `GAME_ACTION` auto-cancels `activeTrade`.
5. **Bot trade zero-leak + First-to-Accept + 15s expiry (Review Focus #4)**: in a 2-human + 2-bot game, bot publishes `activeTrade` based strictly on `publicResourceCount >= wantTotal` (even if neither human holds the exact resource — zero hidden-hand peek!); crafted `RESPOND_TRADE { accept: true }` from human lacking `want` returns `ACTION_REJECTED`; first human with valid hand clicking `accept: true` executes `EXECUTE_TRADE` immediately and clears `activeTrade`; when all connected humans click `Reject` (or 15s alarm fires), bot falls back and continues turn.
6. **Host disconnect mid-match & bot takeover + reconnect reclaim (Review Focus #3 & #5)**: host (seat 0) disconnects on their turn → `hostSeatIndex` immediately migrates to seat 1 (lowest connected human); seat 1 calls `SET_BOT_TAKEOVER { seatIndex: 0, enabled: true }` → alarm advances seat 0 via AI; seat 0 reconnects with `token0` (including mid-`DISCARD` or `MAIN`) → `botTakeover` immediately clears to `false`, seat 0 receives freshly sanitized state with real hand, and `getNextAlarmTimestamp()` no longer schedules a bot step for seat 0.
7. **Simultaneous multi-human `DISCARD` & `RETURN_TO_LOBBY` + idle GC**: both humans with `>7` cards submit `DISCARD_RESOURCES` independently in either order; at `GAME_OVER`, host sends `RETURN_TO_LOBBY` resetting match to `lobby` while preserving seated humans; when all sockets disconnect for 2 hours, `handleAlarm()` emits `DELETE_STORAGE`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run worker/__tests__/roomController.test.ts`
Expected: FAIL (module `../roomController.ts` not found).

- [ ] **Step 3: Implement `worker/roomController.ts`**

Implement `RoomController` following Spec Sections 6, 7, and 8:
- Maintain `connToSeat: Map<string, number>` and `seatToConn: Map<number, string>` so `handleDisconnect(connId)` only marks a seat disconnected when `seatToConn.get(seatIndex) === connId` (solves stale-socket refresh race).
- Bot timing constants: `BOT_DELAY_1X_MS = 2200`, `BOT_DELAY_2X_MS = 1100`, `BOT_INITIAL_DELAY_MS = 4500`, `BOT_TRADE_TIMEOUT_MS = 15_000`, `IDLE_GC_MS = 2 * 60 * 60 * 1000`, `FINISHED_GC_MS = 24 * 60 * 60 * 1000`.
- Replicate the deterministic `makeStepRng(state, botId)` and clockwise bot-to-bot fallback (`findFirstAcceptingBotClockwise`) from `src/store/gameStore.ts`, persisting `botTurnContext` inside `PersistedRoomState` so it survives hibernation.
- Reject raw `EXECUTE_TRADE` in `GAME_ACTION`; validate `PROPOSE_TRADE` has `giveTotal > 0`, `wantTotal > 0`, disjoint resources, and `canAfford(activePlayer.resources, give)`.
- On bot `MAIN` turn trade check: check `proposeBotTrade(view, ...)` and gate broadcast ONLY on `seats.some(s => s.kind === 'human' && s.connected && !s.botTakeover && getTotalResourceCount(gameState.players[s.seatIndex].resources) >= wantTotal)` (purely public card count — zero resource-type peek).

- [ ] **Step 4: Run tests and typecheck to verify pass**

Run: `npm run typecheck && npx vitest run worker/__tests__/roomController.test.ts`
Expected: PASS on all test cases.

- [ ] **Step 5: Commit**

```bash
git add vitest.config.ts worker/roomController.ts worker/__tests__/roomController.test.ts
git commit -m "feat(worker): implement authoritative RoomController state machine with TDD suite"
```

---

### Task 4: Cloudflare Worker, SQLite Durable Object & Wrangler Config

**Files:**
- Modify: `package.json`
- Create: `wrangler.toml`
- Create: `worker/tsconfig.json`
- Create: `worker/roomDO.ts`
- Create: `worker/index.ts`

**Interfaces:**
- Consumes: `RoomController`, `PersistedRoomState`, `RoomEffect` from `./roomController.ts`; `parseClientMessage`, `ROOM_CODE_ALPHABET`, `ROOM_CODE_LENGTH`, `isValidRoomCode` from `../src/multiplayer/protocol.ts`.
- Produces:
  - HTTP API: `POST /api/rooms` → `201 { roomCode }`, `GET /api/rooms/:code/ws` → `101 Switching Protocols`, `GET /api/health` → `200 { ok: true, version }`, fallback static SPA via `env.ASSETS.fetch(request)`.
  - Durable Object class `CatanRoom` exported from `worker/index.ts`.
  - NPM scripts: `dev:worker`, `deploy:worker`, `typecheck:worker`.

- [ ] **Step 1: Install Cloudflare Workers dev dependencies and add npm scripts**

Run: `npm install -D wrangler @cloudflare/workers-types`

Update `package.json` scripts to add:
- `"dev:worker": "wrangler dev --port 8787"`
- `"typecheck:worker": "tsc -p worker/tsconfig.json --noEmit"`
- `"deploy:worker": "npm run build && wrangler deploy"`

- [ ] **Step 2: Create `wrangler.toml` and `worker/tsconfig.json`**

`wrangler.toml`:
```toml
name = "catan-tabletop"
main = "worker/index.ts"
compatibility_date = "2025-12-01"

[assets]
directory = "./dist"
binding = "ASSETS"
not_found_handling = "single-page-application"

[[durable_objects.bindings]]
name = "CATAN_ROOMS"
class_name = "CatanRoom"

[[migrations]]
tag = "v1"
new_sqlite_classes = ["CatanRoom"]
```

`worker/tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022"],
    "types": ["@cloudflare/workers-types"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "isolatedModules": true,
    "noEmit": true,
    "strict": true,
    "skipLibCheck": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true
  },
  "include": ["./**/*.ts", "../src/engine/**/*.ts", "../src/multiplayer/protocol.ts"]
}
```

- [ ] **Step 3: Implement `worker/roomDO.ts` and `worker/index.ts`**

- In `worker/roomDO.ts`, implement `export class CatanRoom extends DurableObject<Env>`:
  - In `constructor(ctx, env)`: call `this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))` (answers text `"ping"` heartbeats without waking hibernated DO!), run `ctx.blockConcurrencyWhile` to create `CREATE TABLE IF NOT EXISTS room_state (id INTEGER PRIMARY KEY, json TEXT NOT NULL, updated_at INTEGER NOT NULL) WITHOUT ROWID`, load existing persisted JSON if present, construct `RoomController`, and re-register all currently hibernating sockets from `this.ctx.getWebSockets()` via `ws.deserializeAttachment()` into `controller.restoreConnection(connId, seatIndex, playerToken)`.
  - In `fetch(request)`:
    - Support internal `POST /init` (sets `roomCode` and persists fresh lobby state if empty, returns `200`).
    - On `Upgrade: websocket`: create `new WebSocketPair()`, assign `connId = crypto.randomUUID()`, attach `{ connId, seatIndex: null, playerToken: null }` via `server.serializeAttachment(...)`, call `this.ctx.acceptWebSocket(server)`, return `new Response(null, { status: 101, webSocket: client })`.
  - In `webSocketMessage(ws, message)`: parse string via `parseClientMessage`; if null send `ERROR { code: 'BAD_MESSAGE' }`; else dispatch to `controller.handleMessage(connId, msg)`, update `ws.serializeAttachment` when `WELCOME` assigns `{ seatIndex, playerToken }`, execute returned `RoomEffect[]` (`SEND`, per-recipient sanitized `BROADCAST_STATE`, `CLOSE`, single-row SQLite `PERSIST`, `DELETE_STORAGE`), and sync `ctx.storage.setAlarm(...)` from `controller.getNextAlarmTimestamp()`.
  - In `webSocketClose(ws)` / `webSocketError(ws)`: read attachment `connId`, dispatch `controller.handleDisconnect(connId)`, apply effects & sync alarm.
  - In `alarm()`: dispatch `controller.handleAlarm()`, apply effects & sync alarm.
- In `worker/index.ts`, export `CatanRoom` and default Worker `fetch(request, env)`:
  - Handle CORS preflight (`OPTIONS`) and attach CORS headers (`Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: GET, POST, OPTIONS`, `Access-Control-Allow-Headers: Content-Type`) on `/api/*` responses so Tauri (`tauri://localhost` / `http://tauri.localhost`) can call `POST /api/rooms`.
  - `GET /api/health` → `200 { ok: true, version: '0.3.0' }`.
  - `POST /api/rooms` → generate 6-char room code using `crypto.getRandomValues` + `ROOM_CODE_ALPHABET`, initialize DO via internal `POST /init`, return `201 { roomCode }`.
  - `GET /api/rooms/:code/ws` → validate `isValidRoomCode(code)` and `Upgrade: websocket`, forward to `env.CATAN_ROOMS.get(env.CATAN_ROOMS.idFromName(code))`.
  - All other requests → `env.ASSETS.fetch(request)`.

- [ ] **Step 4: Verify Worker TypeScript build and local `wrangler dev` smoke check**

Run: `npm run typecheck && npm run typecheck:worker`
Expected: PASS with 0 errors.

Smoke-test locally with `wrangler dev --port 8787` (start, verify `GET http://localhost:8787/api/health` returns `200`, `POST http://localhost:8787/api/rooms` returns `201` with a valid 6-char `roomCode`, then stop `wrangler dev`).

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json wrangler.toml worker/tsconfig.json worker/roomDO.ts worker/index.ts
git commit -m "feat(worker): add Cloudflare Worker router and SQLite Hibernation Durable Object"
```

---

### Task 5: Client WebSocket Transport, Session Storage & URL Config

**Files:**
- Create: `src/multiplayer/config.ts`
- Create: `src/multiplayer/client.ts`
- Test: `src/multiplayer/__tests__/client.test.ts`

**Interfaces:**
- Consumes: `ClientMessage`, `ServerMessage`, `isValidRoomCode`, `normalizeRoomCode`, `parseServerMessage` from `./protocol.ts`; `isTauriRuntime` from `../ui/fullscreen.ts`.
- Produces:
  - `src/multiplayer/config.ts`:
    - `resolveMpServerHttpUrl(opts?: { isTauri?: boolean; envUrl?: string; origin?: string; isDev?: boolean }): string`
    - `toWebSocketUrl(httpBase: string, roomCode: string): string`
    - `buildInviteUrl(roomCode: string, httpBase?: string): string`
    - `readRoomCodeFromSearch(search: string): string | null`
    - `clearRoomCodeFromSearch(): void`
    - `getDevProfileKeySuffix(search?: string): string` (supports `?devProfile=p2` in dev mode for multi-tab local testing)
  - `src/multiplayer/client.ts`:
    - `MpConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting'`
    - `StoredMpSession = { roomCode: string; playerToken: string; seatIndex: number; nickname: string; savedAt: number }`
    - `loadMpSession(): StoredMpSession | null`, `saveMpSession(s: StoredMpSession): void`, `clearMpSession(): void`
    - `loadSavedNickname(): string`, `saveNickname(name: string): void`
    - `MultiplayerClient` class with `createRoom(): Promise<string>`, `connect(params: { roomCode: string; nickname: string; playerToken?: string }): void`, `send(msg: ClientMessage): boolean`, `disconnect(sendLeave?: boolean): void`, callbacks `onStatus`, `onMessage`, `onFatalError`.

- [ ] **Step 1: Write failing client transport tests in `src/multiplayer/__tests__/client.test.ts`**

```ts
import { describe, expect, it, vi } from 'vitest';
import {
  buildInviteUrl,
  readRoomCodeFromSearch,
  resolveMpServerHttpUrl,
  toWebSocketUrl,
} from '../config.ts';
import { MultiplayerClient } from '../client.ts';

describe('multiplayer config', () => {
  it('resolves same-origin in web prod, localhost:8787 in dev, and env URL in Tauri', () => {
    expect(
      resolveMpServerHttpUrl({ isTauri: false, origin: 'https://catan.foo.workers.dev', isDev: false }),
    ).toBe('https://catan.foo.workers.dev');
    expect(
      resolveMpServerHttpUrl({ isTauri: false, origin: 'http://localhost:1420', isDev: true }),
    ).toBe('http://localhost:8787');
    expect(
      resolveMpServerHttpUrl({
        isTauri: true,
        envUrl: 'https://catan.foo.workers.dev/',
        isDev: false,
      }),
    ).toBe('https://catan.foo.workers.dev');
    expect(toWebSocketUrl('https://catan.foo.workers.dev', 'K7M4XP')).toBe(
      'wss://catan.foo.workers.dev/api/rooms/K7M4XP/ws',
    );
    expect(buildInviteUrl('K7M4XP', 'https://catan.foo.workers.dev')).toBe(
      'https://catan.foo.workers.dev/?room=K7M4XP',
    );
    expect(readRoomCodeFromSearch('?room=k7m4xp')).toBe('K7M4XP');
    expect(readRoomCodeFromSearch('?room=BAD0')).toBeNull();
  });
});

describe('MultiplayerClient', () => {
  it('sends HELLO on open, reconnects with backoff on unexpected close, and stops on 4001/4002', () => {
    vi.useFakeTimers();
    const sockets: FakeSocket[] = [];
    class FakeSocket {
      sent: string[] = [];
      onopen: (() => void) | null = null;
      onmessage: ((e: { data: string }) => void) | null = null;
      onclose: ((e: { code: number; reason: string }) => void) | null = null;
      onerror: (() => void) | null = null;
      readyState = 1;
      constructor(public url: string) {
        sockets.push(this);
      }
      send(data: string) {
        this.sent.push(data);
      }
      close() {}
    }

    const statuses: string[] = [];
    const client = new MultiplayerClient({
      serverHttpUrl: 'https://catan.test',
      createWebSocket: (url) => new FakeSocket(url) as unknown as WebSocket,
      onStatus: (s) => statuses.push(s),
      onMessage: () => {},
    });

    client.connect({ roomCode: 'K7M4XP', nickname: 'Іван' });
    expect(sockets).toHaveLength(1);
    sockets[0].onopen?.();
    expect(JSON.parse(sockets[0].sent[0])).toEqual({ type: 'HELLO', nickname: 'Іван' });

    // Unexpected close triggers reconnect after 1000ms
    sockets[0].onclose?.({ code: 1006, reason: '' });
    expect(statuses.at(-1)).toBe('reconnecting');
    vi.advanceTimersByTime(1000);
    expect(sockets).toHaveLength(2);

    // Terminal close code 4002 (kicked) stops reconnecting
    sockets[1].onopen?.();
    sockets[1].onclose?.({ code: 4002, reason: 'Kicked' });
    expect(statuses.at(-1)).toBe('disconnected');
    vi.advanceTimersByTime(20000);
    expect(sockets).toHaveLength(2);

    vi.useRealTimers();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/multiplayer/__tests__/client.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `src/multiplayer/config.ts` and `src/multiplayer/client.ts`**

- `config.ts`: resolve URL per Spec Section 5.3, normalize trailing slashes, parse/clear `?room=` URL parameter, support `?devProfile=` suffix in dev mode.
- `client.ts`: implement `MultiplayerClient` using raw `"ping"` text frame every 25s (matching DO `setWebSocketAutoResponse` so hibernated rooms stay asleep and `"pong"` is ignored before `parseServerMessage`), exponential backoff `[1000, 2000, 4000, 8000, 10000]` on non-terminal disconnects (skipping reconnect on intentional disconnect or close codes `4001` replaced / `4002` kicked / `4003` room full / `4004` already started), automatic token capture on `WELCOME` so subsequent reconnects automatically pass `playerToken`, and `localStorage` session helpers (`catan.mpSession.v1`, `catan.nickname.v1`, auto-expiring stored sessions older than 24h).

- [ ] **Step 4: Run test and typecheck to verify pass**

Run: `npm run typecheck && npx vitest run src/multiplayer/__tests__/client.test.ts`
Expected: PASS, 0 TS errors.

- [ ] **Step 5: Commit**

```bash
git add src/multiplayer/config.ts src/multiplayer/client.ts src/multiplayer/__tests__/client.test.ts
git commit -m "feat(mp): add client WebSocket transport, reconnect backoff, and session config"
```

---

### Task 6: Bilingual i18n Keys & `gameStore` Online Mode Refactor

**Files:**
- Modify: `src/i18n/types.ts`, `src/i18n/ua.ts`, `src/i18n/en.ts`
- Modify: `src/store/gameStore.ts`
- Test: `src/store/__tests__/gameStore.test.ts`, `src/i18n/__tests__/i18n.test.ts`

**Interfaces:**
- Consumes: `MultiplayerClient`, `MpConnectionStatus`, `StoredMpSession`, `loadMpSession`, `saveMpSession`, `clearMpSession`, `loadSavedNickname`, `saveNickname` from `../multiplayer/client.ts`; `ActiveOnlineTrade`, `LobbySettings`, `PublicRoomSnapshot`, `ServerMessage` from `../multiplayer/protocol.ts`.
- Produces (on `GameStoreState` & `GameStoreActions` in `src/store/gameStore.ts`):
  - `ScreenMode = 'menu' | 'lobby' | 'playing'`
  - `GameMode = 'offline' | 'online'`
  - New state fields: `gameMode: GameMode`, `localPlayerId: number`, `mpStatus: MpConnectionStatus`, `mpError: string | null`, `mpRoom: PublicRoomSnapshot | null`, `activeOnlineTrade: ActiveOnlineTrade | null`, `savedMpSession: StoredMpSession | null`, `nickname: string`
  - Exported selectors: `selectLocalPlayer(state: GameStoreState): PlayerState | null`, `selectIsLocalTurn(state: GameStoreState): boolean`
  - New actions: `setNickname(name: string)`, `createOnlineRoom(nickname?: string): Promise<void>`, `joinOnlineRoom(roomCode: string, nickname?: string): void`, `rejoinSavedOnlineRoom(): void`, `clearSavedOnlineSession(): void`, `updateLobbySettings(patch: Partial<LobbySettings>): void`, `selectLobbyColor(color: PlayerColor): void`, `toggleLobbySeatBot(seatIndex: number, mode: 'bot' | 'empty'): void`, `kickLobbyPlayer(seatIndex: number): void`, `startOnlineMatch(): void`, `respondToIncomingTrade(accept: boolean): void` (unified handler for offline bot + online human/bot trades; `respondToIncomingBotTrade` delegates to it for test compatibility), `executeOnlineTradeOffer(partnerId: number): void`, `cancelOnlineTrade(): void`, `setSeatBotTakeover(seatIndex: number, enabled: boolean): void`, `returnOnlineToLobby(): void`, `leaveOnlineRoom(): void`, `applyServerMessage(msg: ServerMessage): void` (exported/on-store for deterministic unit testing).

- [ ] **Step 1: Add bilingual i18n keys to `src/i18n/types.ts`, `src/i18n/ua.ts`, and `src/i18n/en.ts`**

Add keys for:
- Mode tabs: `menu.modeOffline`, `menu.modeOnline`, `menu.nickname`, `menu.nicknamePlaceholder`, `menu.createRoom`, `menu.joinRoom`, `menu.roomCodePlaceholder`, `menu.rejoinRoom`, `menu.rejoinHint`
- Lobby: `lobby.title`, `lobby.roomCode`, `lobby.copyCode`, `lobby.copyLink`, `lobby.copied`, `lobby.seatsTitle`, `lobby.hostBadge`, `lobby.botBadge`, `lobby.emptySeat`, `lobby.youSuffix`, `lobby.addBot`, `lobby.clearSeat`, `lobby.kick`, `lobby.waitingForHost`, `lobby.autoFillBotsHint`, `lobby.leaveRoom`, `lobby.settingsTitle`
- Online HUD & trade: `mp.connecting`, `mp.reconnecting`, `mp.disconnected`, `mp.botTakeoverBadge`, `mp.roomPlayersTitle`, `mp.enableBotTakeover`, `mp.disableBotTakeover`, `mp.leaveMatchNote`, `mp.returnToLobby`, `mp.err.ROOM_NOT_FOUND`, `mp.err.ROOM_FULL`, `mp.err.MATCH_ALREADY_STARTED`, `mp.err.KICKED`, `mp.err.CONNECTION_FAILED`, `trade.tabPlayers`, `trade.proposeTable`, `trade.cancelOffer`, `trade.status.PENDING`, `trade.waitingConfirmation`, `trade.cannotAfford`, `phase.waitingDiscard`

- [ ] **Step 2: Write failing `gameStore` online-mode tests in `src/store/__tests__/gameStore.test.ts`**

Append a new `describe('online multiplayer store mode', ...)` block testing:
1. `applyServerMessage(WELCOME)` sets `gameMode: 'online'`, `localPlayerId: 1`, `screen: 'lobby'`.
2. `applyServerMessage(ROOM_STATE)` transitioning `lobby → playing` sets `screen: 'playing'`, opens `turnOrderIntroOpen: true` when `turnOrderRolls` are present, and does **not** invoke `saveStore.saveGame` (offline autosave untouched).
3. `applyServerMessage(ROOM_STATE)` with incremental `DICE_ROLLED` & `CARD_STOLEN` events for `localPlayerId = 1` triggers `diceAnimation`, `stealNotice` (`isHumanThief: false` when `victimId === 1`), and `soundEngine.play('diceRoll')`.
4. `dispatchHumanAction` in `online` mode forwards `{ type: 'GAME_ACTION', action }` to the injected mock `MultiplayerClient` instead of mutating `gameState` locally; `proposeHumanTrade` sends `PROPOSE_TRADE`; `respondToIncomingBotTrade(true)` sends `RESPOND_TRADE` when `activeOnlineTrade` is active.
5. Rejoining a seat mid-`DISCARD` via `ROOM_STATE` with `pendingDiscardPlayerIds: [1]` preserves `localPlayerId: 1` and exposes the player's real hand in `selectLocalPlayer`.

- [ ] **Step 3: Run tests to verify new tests fail**

Run: `npx vitest run src/store/__tests__/gameStore.test.ts src/i18n/__tests__/i18n.test.ts`
Expected: `i18n.test.ts` PASS, new online tests in `gameStore.test.ts` FAIL.

- [ ] **Step 4: Refactor `src/store/gameStore.ts`**

- Allow injecting `mpClient?: MultiplayerClient` in `GameStoreDeps` / `resetGameStore` for clean unit testing.
- Extract `applyTransitionEffects(prevState, nextState, events, localPlayerId)` so `diceAnimation`, `floatingGains`, `lastPlacedEntity`, `stealNotice`, sound playback, `eventFeed`, and `interactionMode` (computed for `localPlayerId`!) run identically in offline and online modes.
- Keep `computeInteractionMode(state, localPlayerId)` checking `state.currentPlayerIndex === localPlayerId` (not `activePlayer.isHuman`).
- Wire `applyServerMessage`:
  - `WELCOME`: sets `localPlayerId`, persists `StoredMpSession`, sets `mpError: null`.
  - `ROOM_STATE`: updates `mpRoom`, `activeOnlineTrade`, transitions `screen` (`'lobby'` when `room.status === 'lobby'`, `'playing'` when `playing`/`finished`), opens `turnOrderIntroOpen` on first transition into `playing` if `turnOrderRolls?.length && turnNumber === 1 && setupStepIndex === 0`, runs `applyTransitionEffects`, and clears `tradeModalOpen` when `activeOnlineTrade` clears after `TRADE_EXECUTED` or phase leaves `MAIN`.
  - `ACTION_REJECTED` / `ERROR`: sets `mpError` cleanly; on `KICKED` / `ROOM_NOT_FOUND` / `MATCH_ALREADY_STARTED` clears `savedMpSession` and returns to `menu`.
- Route `dispatchHumanAction`, `proposeHumanTrade`, `acceptBotResponse`, `respondToIncomingBotTrade`, and `setTradeModalOpen(false)` (cancels active human trade if proposer!) cleanly across `offline` vs `online`.

- [ ] **Step 5: Run tests and typecheck to verify pass**

Run: `npm run typecheck && npx vitest run src/store/__tests__/gameStore.test.ts src/i18n/__tests__/i18n.test.ts`
Expected: PASS on all existing + new tests.

- [ ] **Step 6: Commit**

```bash
git add src/i18n/types.ts src/i18n/ua.ts src/i18n/en.ts src/store/gameStore.ts src/store/__tests__/gameStore.test.ts
git commit -m "feat(store,i18n): add online multiplayer store mode, localPlayerId selectors, and translations"
```

---

### Task 7: Refactor Existing HUD, TradeModal, Overlays & 3D Scene to `localPlayerId`

**Files:**
- Modify: `src/ui/MainMenu.tsx`
- Modify: `src/ui/TopBar.tsx`
- Modify: `src/ui/HandAndActions.tsx`
- Modify: `src/ui/EventFeedAndCostCard.tsx`
- Modify: `src/ui/TurnOrderIntro.tsx`
- Modify: `src/ui/TradeModal.tsx`
- Modify: `src/ui/GameOverlays.tsx`
- Modify: `src/scene/InteractiveLayer.tsx`

**Interfaces:**
- Consumes: `localPlayerId`, `gameMode`, `mpStatus`, `mpRoom`, `activeOnlineTrade`, `selectLocalPlayer`, `selectIsLocalTurn`, and online actions from `src/store/gameStore.ts`; `getPlayerResourceCount`, `getPlayerDevCardCount` from `src/engine/rules.ts`; `isTauriRuntime` from `src/ui/fullscreen.ts`.
- Produces:
  - `getPlayerDisplayName(player, locale, localPlayerId?: number, gameMode?: GameMode): string` in `src/ui/MainMenu.tsx` (in offline mode preserves exact existing behavior; in online mode shows real nickname, appending `(${t('hud.you')})` only when `options.annotateSelf` is requested, and translates `Bot N` / `Бот N` for bot seats).
  - Zero remaining `players.find((p) => p.isHuman)` or `activePlayer?.isHuman` assumptions in `src/ui/` or `src/scene/`.

- [ ] **Step 1: Refactor `MainMenu.tsx`**

- Update `getPlayerDisplayName` signature to remain backward-compatible with 2 args while supporting optional `localPlayerId` and `gameMode`.
- Add top `BrassSegmentedControl` switching between **`Офлайн`** (`offline`) and **`Онлайн`** (`online`). Keep vertical spacing tight so the Offline tab still fits without a scrollbar at `1440×900` Large scale!
- Implement the `Онлайн` tab UI (Cozy Artisan parchment inputs & buttons):
  - Saved room rejoin banner (`savedMpSession`) with **`Повернутися в кімнату {code}`** + dismiss (`×`).
  - Nickname input bound to `nickname` / `setNickname`.
  - **`Створити кімнату`** crimson CTA (shows loading/disabled state while creating).
  - Join section: 6-char uppercase code input + **`Приєднатися`** forest button.
  - Inline error alert when `mpError` is set.
  - Accept optional `initialRoomCode?: string | null` prop so `?room=K7M4XP` auto-selects the `Онлайн` tab and pre-fills the code input.
- Hide the **`Вийти з гри`** button when `!isTauriRuntime()`.

- [ ] **Step 2: Refactor `TopBar.tsx`, `HandAndActions.tsx`, `EventFeedAndCostCard.tsx`, `TurnOrderIntro.tsx`, and `InteractiveLayer.tsx`**

- Replace every `isHuman` lookup with `localPlayerId`:
  - `TopBar.tsx`: `opponents = gameState.players.filter((p) => p.id !== localPlayerId)`; use `getPlayerResourceCount(opp)` and `getPlayerDevCardCount(opp)`; in online mode render subtle connection dot (green connected, amber disconnected, bot icon if `botTakeover`); in `DISCARD` when local player is NOT in `pendingDiscardPlayerIds`, show `phase.waitingDiscard` listing pending players' names; when `gameMode === 'online' && mpStatus === 'reconnecting'`, show a compact top-center Cozy Artisan reconnecting pill.
  - `HandAndActions.tsx`: read `human = gameState.players[localPlayerId]`; in bottom-left self card show `getPlayerDisplayName(human, locale, localPlayerId, gameMode)`.
  - `EventFeedAndCostCard.tsx` & `TurnOrderIntro.tsx`: pass `localPlayerId` and `gameMode` to `getPlayerDisplayName`.
  - `InteractiveLayer.tsx`: `isHumanTurn = screen === 'playing' && Boolean(gameState) && gameState.phase !== 'GAME_OVER' && gameState.currentPlayerIndex === localPlayerId`.

- [ ] **Step 3: Refactor `TradeModal.tsx` and `GameOverlays.tsx`**

- `TradeModal.tsx`:
  - Read `human = gameState.players[localPlayerId]`, `partners = gameState.players.filter((p) => p.id !== localPlayerId)`.
  - Tab label uses `trade.tabPlayers` in online mode, `trade.tabBots` in offline mode.
  - In online mode, read `activeOnlineTrade` when `activeOnlineTrade?.proposerId === localPlayerId`: display every partner seat with live status pill (`PENDING` / `ACCEPT` / `REJECT` / `COUNTER`), **never** checking `canAfford(partner.resources, ...)` on client in online mode (check only local `canAfford(human.resources, give)`), wire **`Прийняти угоду`** to `executeOnlineTradeOffer(partner.id)` and add **`Скасувати`** button calling `cancelOnlineTrade()`.
- `GameOverlays.tsx`:
  - Read `human = gameState.players[localPlayerId]`, use `getPlayerResourceCount(victim)` in Steal modal, pass `localPlayerId` and `gameMode` to `getPlayerDisplayName`.
  - Pause menu in online mode: hide `Почати заново`; add compact **«Гравці кімнати»** section for host (`mpRoom?.hostSeatIndex === localPlayerId`) showing each human seat's status + **`Замінити на бота`** / **`Повернути гравцю`** toggle on disconnected humans; replace `Головне меню` with **`Вийти з кімнати`** (`leaveOnlineRoom`) + short note (`mp.leaveMatchNote`).
  - Victory Summary (`GAME_OVER`) in online mode: show **`Повернутися в лобі`** (`returnOnlineToLobby`) for host, **`Вийти в меню`** (`leaveOnlineRoom`) for everyone (no local `startNewGame` button in online mode).
  - Remove inline `incomingBotTrade` popup rendering from `GameOverlays.tsx` (moved into dedicated `IncomingTradeBar.tsx` in Task 8 so offline + online share one clean component).

- [ ] **Step 4: Run typecheck, tests, and build to verify zero regressions**

Run: `npm run typecheck && npm test && npm run build`
Expected: PASS (100% of existing tests pass, 0 TS errors).

- [ ] **Step 5: Commit**

```bash
git add src/ui/MainMenu.tsx src/ui/TopBar.tsx src/ui/HandAndActions.tsx src/ui/EventFeedAndCostCard.tsx src/ui/TurnOrderIntro.tsx src/ui/TradeModal.tsx src/ui/GameOverlays.tsx src/scene/InteractiveLayer.tsx
git commit -m "refactor(ui,scene): decouple HUD, trade, overlays, and 3D layer to localPlayerId for online mode"
```

---

### Task 8: Online Lobby, Incoming Trade Bar, App Wiring & Multi-Client E2E Verification

**Files:**
- Create: `src/ui/OnlineLobby.tsx`
- Create: `src/ui/IncomingTradeBar.tsx`
- Modify: `src/App.tsx`
- Modify: `tests/cozy-artisan-theme.test.ts`

**Interfaces:**
- Consumes: `mpRoom`, `localPlayerId`, `mpStatus`, `mpError`, `gameMode`, `gameState`, `incomingBotTrade`, `activeOnlineTrade`, and all online actions from `src/store/gameStore.ts`; `buildInviteUrl`, `readRoomCodeFromSearch`, `clearRoomCodeFromSearch` from `src/multiplayer/config.ts`; `ArtisanPanel`, `BrassSegmentedControl`, `GoldDivider`, `HeraldicShield` from `src/ui/ArtisanPrimitives.tsx`.
- Produces:
  - `OnlineLobby` component (Cozy Artisan double-framed lobby screen rendered when `screen === 'lobby'`).
  - `IncomingTradeBar` component (unified bottom-center non-blocking trade offer bar for both offline `incomingBotTrade` and online `activeOnlineTrade` when `proposerId !== localPlayerId`).

- [ ] **Step 1: Implement `src/ui/OnlineLobby.tsx`**

Build Cozy Artisan left-docked `ArtisanPanel` (matching `MainMenu` placement over the live 3D board preview):
- Header: `lobby.title` + prominent monospace `roomCode` badge + **`Копіювати код`** and **`Копіювати посилання`** (`navigator.clipboard.writeText(buildInviteUrl(room.roomCode))`) with 1.5s `"Скопійовано!"` feedback.
- Seats section (`room.seats.slice(0, room.settings.playerCount)`):
  - Own seat (`seat.seatIndex === localPlayerId`): interactive 4-shield color switcher (`selectLobbyColor`), disabling colors held by other human seats.
  - Other human seats: shield, nickname, host crown badge, online/offline indicator dot, plus host **`Вигнати`** (`kickLobbyPlayer`) icon button.
  - Empty / bot seats: shield, label, plus host toggle **`Додати бота`** / **`Звільнити`** (`toggleLobbySeatBot`).
- Settings section (editable `BrassSegmentedControl`s for host, read-only badges for guests):
  - `playerCount` (`3` / `4`), `mapPreset` (`classic` / `random_balanced`), `botDifficulty` (`easy` / `medium` / `hard`), `botSpeed` (`1x` / `2x`).
- Footer:
  - Host: inline note if empty seats will auto-fill with bots (`lobby.autoFillBotsHint`) + crimson **`Почати партію`** (`startOnlineMatch`) CTA.
  - Guest: waiting parchment pill (`lobby.waitingForHost`).
  - **`Вийти з кімнати`** (`leaveOnlineRoom`).

- [ ] **Step 2: Implement `src/ui/IncomingTradeBar.tsx`**

Render a non-blocking Cozy Artisan `ArtisanPanel` anchored at bottom-center (`z-30`, above hand/actions without covering the 3D board):
- Works in two modes:
  1. **Offline (`incomingBotTrade !== null`)**: displays bot shield & name, `give` → `want` pills, **`Прийняти`** (disabled if local hand cannot afford `want`), **`Відхилити`** → calls `respondToIncomingTrade(true/false)`.
  2. **Online (`activeOnlineTrade !== null && activeOnlineTrade.proposerId !== localPlayerId`)**: displays proposer's shield & name, `give` → `want` pills, optional countdown seconds when `activeOnlineTrade.expiresAt !== null` (bot offer):
     - If local response is `PENDING`: shows **`Прийняти`** (disabled if `!canAfford(localPlayer.resources, activeOnlineTrade.want)` with tooltip `trade.cannotAfford`) and **`Відхилити`** → calls `respondToIncomingTrade(true/false)`.
     - If local response is `ACCEPT` (human offer): shows `"Ви погодилися — очікуємо підтвердження автора..."` (`trade.waitingConfirmation`).
     - If local response is `REJECT`: collapses/hides bar cleanly.

- [ ] **Step 3: Wire `OnlineLobby`, `IncomingTradeBar`, and `?room=` URL detection in `src/App.tsx`**

- Read initial room code once on mount via `readRoomCodeFromSearch(window.location.search)` and pass to `MainMenu` (clearing query string via `clearRoomCodeFromSearch()` once consumed/joined).
- Render `<MainMenu />` when `screen === 'menu'`, `<OnlineLobby />` when `screen === 'lobby'`, and HUD + `<IncomingTradeBar />` when `screen === 'playing'`.

- [ ] **Step 4: Add regression tests in `tests/cozy-artisan-theme.test.ts`**

Add assertions verifying:
- `src/ui/OnlineLobby.tsx` and `src/ui/IncomingTradeBar.tsx` use `ArtisanPanel` and zero `rounded-full` UI containers.
- No `players.find((p) => p.isHuman)` remains in `src/ui/` or `src/scene/` (multiplayer `localPlayerId` invariant).
- `MainMenu.tsx` Offline tab still has compact padding (`py-3.5`) and no regressions.

- [ ] **Step 5: Run full automated verification suite**

Run: `npm run typecheck && npm run typecheck:worker && npm test && npm run build && (cd src-tauri && cargo check)`
Expected: ALL pass with exit code 0.

- [ ] **Step 6: Run local multi-client E2E smoke test (`wrangler dev` + `vite` + two isolated browser sessions)**

1. Start `npm run dev:worker` (`http://localhost:8787`) and `npx vite --port 1420`.
2. Verify in browser (two profiles / `?devProfile=p1` and `?devProfile=p2`):
   - Create room as `Іван` → copy invite link `http://localhost:1420/?room=CODE` → join as `Саша` → verify both see each other live in `OnlineLobby` + 1 auto-filled bot → start 3-player match.
   - Verify `TurnOrderIntro` plays cleanly, both humans place settlements & roads on their turns, bot takes its turn automatically via DO alarm.
   - Verify active human proposes trade → second human sees `IncomingTradeBar` → accepts → proposer confirms → resources transfer cleanly.
   - Verify page reload on `Саша` automatically reconnects via `catan.mpSession.v1` back to exact seat without losing state.
   - Verify offline Main Menu tab still has zero scrollbar at `1440×900` Large scale.
   - Stop both dev servers cleanly after verification.

- [ ] **Step 7: Commit**

```bash
git add src/ui/OnlineLobby.tsx src/ui/IncomingTradeBar.tsx src/App.tsx tests/cozy-artisan-theme.test.ts
git commit -m "feat(mp): add OnlineLobby, IncomingTradeBar, and App multiplayer wiring"
```
