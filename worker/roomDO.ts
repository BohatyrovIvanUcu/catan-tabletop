import { DurableObject } from 'cloudflare:workers';
import { parseClientMessage } from '../src/multiplayer/protocol.ts';
import {
  RoomController,
  type PersistedRoomState,
  type RoomEffect,
} from './roomController.ts';

export interface Env {
  CATAN_ROOMS: DurableObjectNamespace<CatanRoom>;
  ASSETS: Fetcher;
}

export const MAX_WS_MESSAGE_LENGTH = 4096;

interface SocketAttachment {
  connId: string;
  seatIndex: number | null;
  playerToken: string | null;
}

export class CatanRoom extends DurableObject<Env> {
  private controller: RoomController | null = null;
  private readonly socketsByConn = new Map<string, WebSocket>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair('ping', 'pong'),
    );

    void this.ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(
        `CREATE TABLE IF NOT EXISTS room_state (
          id INTEGER PRIMARY KEY,
          json TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        ) WITHOUT ROWID`,
      );

      const cursor = this.ctx.storage.sql.exec<{ json: string }>(
        'SELECT json FROM room_state WHERE id = 1',
      );
      const rows = cursor.toArray();
      if (rows.length > 0) {
        const persisted = JSON.parse(rows[0].json) as PersistedRoomState;
        this.controller = new RoomController(persisted.roomCode, persisted);

        for (const ws of this.ctx.getWebSockets()) {
          const att = this.readAttachment(ws);
          if (!att) continue;
          this.socketsByConn.set(att.connId, ws);
          if (att.seatIndex !== null && att.playerToken !== null) {
            this.controller.restoreConnection(att.connId, att.seatIndex, att.playerToken);
          }
        }
      }
    });
  }

  private readAttachment(ws: WebSocket): SocketAttachment | null {
    try {
      const raw = ws.deserializeAttachment() as Partial<SocketAttachment> | null;
      if (!raw || typeof raw.connId !== 'string') return null;
      return {
        connId: raw.connId,
        seatIndex: typeof raw.seatIndex === 'number' ? raw.seatIndex : null,
        playerToken: typeof raw.playerToken === 'string' ? raw.playerToken : null,
      };
    } catch {
      return null;
    }
  }

  private persistState(): void {
    if (!this.controller) return;
    const state = this.controller.getPersistedState();
    this.ctx.storage.sql.exec(
      'INSERT OR REPLACE INTO room_state (id, json, updated_at) VALUES (1, ?, ?)',
      JSON.stringify(state),
      state.lastActivityAt,
    );
  }

  private async syncAlarm(): Promise<void> {
    if (!this.controller) {
      await this.ctx.storage.deleteAlarm();
      return;
    }
    const nextTs = this.controller.getNextAlarmTimestamp();
    if (nextTs === null) {
      await this.ctx.storage.deleteAlarm();
    } else {
      await this.ctx.storage.setAlarm(nextTs);
    }
  }

  private async executeEffects(effects: RoomEffect[]): Promise<void> {
    for (const effect of effects) {
      switch (effect.kind) {
        case 'SEND': {
          const ws = this.socketsByConn.get(effect.connId);
          if (!ws) break;
          if (effect.message.type === 'WELCOME') {
            const att: SocketAttachment = {
              connId: effect.connId,
              seatIndex: effect.message.seatIndex,
              playerToken: effect.message.playerToken,
            };
            ws.serializeAttachment(att);
          }
          try {
            ws.send(JSON.stringify(effect.message));
          } catch {
            // Socket may already be closing
          }
          break;
        }
        case 'BROADCAST_STATE': {
          if (!this.controller) break;
          for (const [connId, ws] of this.socketsByConn.entries()) {
            const seatIndex = this.controller.getSeatForConn(connId);
            if (seatIndex === null) continue;
            const msg = this.controller.buildRoomStateMessageForSeat(
              seatIndex,
              effect.events,
            );
            try {
              ws.send(JSON.stringify(msg));
            } catch {
              // Ignore closed socket
            }
          }
          break;
        }
        case 'CLOSE': {
          const ws = this.socketsByConn.get(effect.connId);
          if (ws) {
            this.socketsByConn.delete(effect.connId);
            try {
              ws.serializeAttachment({
                connId: effect.connId,
                seatIndex: null,
                playerToken: null,
              } satisfies SocketAttachment);
            } catch {
              // Ignore if socket already closed
            }
            try {
              ws.close(effect.code, effect.reason);
            } catch {
              // Already closed
            }
          }
          break;
        }
        case 'PERSIST': {
          this.persistState();
          break;
        }
        case 'DELETE_STORAGE': {
          for (const ws of this.socketsByConn.values()) {
            try {
              ws.close(1000, 'Room expired');
            } catch {
              // Ignore
            }
          }
          this.socketsByConn.clear();
          this.controller = null;
          await this.ctx.storage.deleteAll();
          return;
        }
      }
    }

    await this.syncAlarm();
  }

  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // Internal room initialization called by POST /api/rooms
    if (request.method === 'POST' && url.pathname === '/init') {
      const body = (await request.json().catch(() => null)) as { roomCode?: string } | null;
      const roomCode = body?.roomCode;
      if (!roomCode) {
        return new Response('Missing roomCode', { status: 400 });
      }
      if (this.controller !== null) {
        return new Response('Room already exists', { status: 409 });
      }
      this.controller = new RoomController(roomCode);
      this.persistState();
      await this.syncAlarm();
      return Response.json({ roomCode }, { status: 201 });
    }

    const upgradeHeader = request.headers.get('Upgrade');
    if (upgradeHeader?.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];

    if (!this.controller) {
      server.accept();
      server.send(
        JSON.stringify({
          type: 'ERROR',
          code: 'ROOM_NOT_FOUND',
          message: 'Room not found',
        }),
      );
      server.close(4000, 'Room not found');
      return new Response(null, { status: 101, webSocket: client });
    }

    const connId = crypto.randomUUID();
    const attachment: SocketAttachment = {
      connId,
      seatIndex: null,
      playerToken: null,
    };
    server.serializeAttachment(attachment);
    this.ctx.acceptWebSocket(server);
    this.socketsByConn.set(connId, server);

    return new Response(null, { status: 101, webSocket: client });
  }

  private async handleInvalidFrame(
    ws: WebSocket,
    connId: string,
    reason: string,
  ): Promise<void> {
    if (!this.controller) return;
    const rateStatus = this.controller.consumeRateLimit(connId);
    if (rateStatus === 'disconnect') {
      await this.executeEffects([
        {
          kind: 'SEND',
          connId,
          message: {
            type: 'ERROR',
            code: 'RATE_LIMITED',
            message: 'Too many requests, please slow down',
          },
        },
        { kind: 'CLOSE', connId, code: 1008, reason: 'Rate limit exceeded' },
        ...this.controller.handleDisconnect(connId),
      ]);
      return;
    }
    try {
      ws.send(
        JSON.stringify({
          type: 'ERROR',
          code: rateStatus === 'throttled' ? 'RATE_LIMITED' : 'BAD_MESSAGE',
          message:
            rateStatus === 'throttled' ? 'Too many requests, please slow down' : reason,
        }),
      );
    } catch {
      // Ignore closed socket
    }
  }

  override async webSocketMessage(
    ws: WebSocket,
    message: string | ArrayBuffer,
  ): Promise<void> {
    if (!this.controller) {
      ws.close(4000, 'Room not found');
      return;
    }

    const att = this.readAttachment(ws);
    if (!att) {
      ws.close(1008, 'Missing socket attachment');
      return;
    }
    this.socketsByConn.set(att.connId, ws);

    if (typeof message !== 'string') {
      await this.handleInvalidFrame(ws, att.connId, 'Binary frames are not supported');
      return;
    }

    if (message.length > MAX_WS_MESSAGE_LENGTH) {
      await this.handleInvalidFrame(ws, att.connId, 'Message exceeds maximum allowed size');
      return;
    }

    const parsed = parseClientMessage(message);
    if (!parsed) {
      await this.handleInvalidFrame(ws, att.connId, 'Invalid protocol message');
      return;
    }

    const effects = this.controller.handleMessage(att.connId, parsed);
    await this.executeEffects(effects);
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    await this.handleSocketEnded(ws);
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    await this.handleSocketEnded(ws);
  }

  private async handleSocketEnded(ws: WebSocket): Promise<void> {
    const att = this.readAttachment(ws);
    if (!att) return;
    this.socketsByConn.delete(att.connId);
    if (!this.controller) return;
    const effects = this.controller.handleDisconnect(att.connId);
    await this.executeEffects(effects);
  }

  override async alarm(): Promise<void> {
    if (!this.controller) return;
    const effects = this.controller.handleAlarm();
    await this.executeEffects(effects);
  }
}
