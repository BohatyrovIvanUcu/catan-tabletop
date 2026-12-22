import { describe, expect, it, vi } from 'vitest';
import {
  buildInviteUrl,
  DEFAULT_PRODUCTION_MP_SERVER_URL,
  readRoomCodeFromSearch,
  resolveMpServerHttpUrl,
  toWebSocketUrl,
} from '../config.ts';
import { MultiplayerClient } from '../client.ts';
import type { ServerMessage } from '../protocol.ts';

describe('multiplayer config', () => {
  it('resolves same-origin in web prod, localhost:8787 in dev, and env URL in Tauri', () => {
    expect(
      resolveMpServerHttpUrl({
        isTauri: false,
        origin: 'https://catan.foo.workers.dev',
        isDev: false,
      }),
    ).toBe('https://catan.foo.workers.dev');
    expect(
      resolveMpServerHttpUrl({
        isTauri: false,
        origin: 'http://localhost:1420',
        isDev: true,
      }),
    ).toBe('http://localhost:8787');
    expect(
      resolveMpServerHttpUrl({
        isTauri: true,
        isDev: false,
      }),
    ).toBe(DEFAULT_PRODUCTION_MP_SERVER_URL);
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
  it('sends HELLO on open, captures WELCOME token for reconnect backoff, ignores pong, and stops on terminal codes', () => {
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
    const received: ServerMessage[] = [];
    const client = new MultiplayerClient({
      serverHttpUrl: 'https://catan.test',
      createWebSocket: (url) => new FakeSocket(url) as unknown as WebSocket,
      onStatus: (s) => statuses.push(s),
      onMessage: (m) => received.push(m),
    });

    client.connect({ roomCode: 'K7M4XP', nickname: 'Іван' });
    expect(sockets).toHaveLength(1);
    sockets[0].onopen?.();
    expect(JSON.parse(sockets[0].sent[0])).toEqual({ type: 'HELLO', nickname: 'Іван' });

    // Receive WELCOME + heartbeat pong
    sockets[0].onmessage?.({
      data: JSON.stringify({
        type: 'WELCOME',
        roomCode: 'K7M4XP',
        seatIndex: 0,
        playerToken: 'tok-abc',
      }),
    });
    sockets[0].onmessage?.({ data: 'pong' });
    expect(received).toHaveLength(1);

    // Unexpected close triggers reconnect after 1000ms using captured playerToken
    sockets[0].onclose?.({ code: 1006, reason: '' });
    expect(statuses.at(-1)).toBe('reconnecting');
    vi.advanceTimersByTime(1000);
    expect(sockets).toHaveLength(2);
    sockets[1].onopen?.();
    expect(JSON.parse(sockets[1].sent[0])).toEqual({
      type: 'HELLO',
      nickname: 'Іван',
      playerToken: 'tok-abc',
    });

    // Terminal close code 4002 (kicked) stops reconnecting
    sockets[1].onclose?.({ code: 4002, reason: 'Kicked' });
    expect(statuses.at(-1)).toBe('disconnected');
    vi.advanceTimersByTime(20000);
    expect(sockets).toHaveLength(2);

    vi.useRealTimers();
  });
});
