import {
  getDevProfileKeySuffix,
  resolveMpServerHttpUrl,
  toWebSocketUrl,
} from './config.ts';
import {
  isValidRoomCode,
  normalizeRoomCode,
  parseServerMessage,
  type ClientMessage,
  type ServerMessage,
} from './protocol.ts';

export type MpConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting';

export interface StoredMpSession {
  roomCode: string;
  playerToken: string;
  seatIndex: number;
  nickname: string;
  savedAt: number;
}

const MP_SESSION_KEY_BASE = 'catan.mpSession.v1';
const MP_NICKNAME_KEY_BASE = 'catan.nickname.v1';
const SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const HEARTBEAT_INTERVAL_MS = 25_000;
const RECONNECT_BACKOFF_MS = [1000, 2000, 4000, 8000, 10_000] as const;
const TERMINAL_CLOSE_CODES = new Set<number>([1000, 4000, 4001, 4002, 4003, 4004]);

function getStorage(): Storage | null {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore restricted localStorage access
  }
  return null;
}

function sessionKey(): string {
  return `${MP_SESSION_KEY_BASE}${getDevProfileKeySuffix()}`;
}

function nicknameKey(): string {
  return `${MP_NICKNAME_KEY_BASE}${getDevProfileKeySuffix()}`;
}

export function loadMpSession(): StoredMpSession | null {
  const store = getStorage();
  if (!store) return null;
  try {
    const raw = store.getItem(sessionKey());
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredMpSession>;
    if (
      typeof parsed.roomCode !== 'string' ||
      !isValidRoomCode(parsed.roomCode) ||
      typeof parsed.playerToken !== 'string' ||
      parsed.playerToken.length === 0 ||
      typeof parsed.seatIndex !== 'number' ||
      typeof parsed.nickname !== 'string' ||
      typeof parsed.savedAt !== 'number'
    ) {
      return null;
    }
    if (Date.now() - parsed.savedAt > SESSION_MAX_AGE_MS) {
      store.removeItem(sessionKey());
      return null;
    }
    return parsed as StoredMpSession;
  } catch {
    return null;
  }
}

export function saveMpSession(session: StoredMpSession): void {
  const store = getStorage();
  if (!store) return;
  try {
    store.setItem(sessionKey(), JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearMpSession(): void {
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(sessionKey());
  } catch {
    // Ignore
  }
}

export function loadSavedNickname(): string {
  const store = getStorage();
  if (!store) return '';
  try {
    return store.getItem(nicknameKey()) ?? '';
  } catch {
    return '';
  }
}

export function saveNickname(name: string): void {
  const store = getStorage();
  if (!store) return;
  try {
    store.setItem(nicknameKey(), name.trim().slice(0, 20));
  } catch {
    // Ignore
  }
}

export interface MultiplayerClientOptions {
  serverHttpUrl?: string;
  createWebSocket?: (url: string) => WebSocket;
  fetchFn?: typeof fetch;
  onStatus?: (status: MpConnectionStatus) => void;
  onMessage?: (msg: ServerMessage) => void;
  onFatalError?: (code: string, message: string) => void;
}

interface ConnectParams {
  roomCode: string;
  nickname: string;
  playerToken?: string;
}

export class MultiplayerClient {
  private readonly serverHttpUrl: string;
  private readonly createWebSocket: (url: string) => WebSocket;
  private readonly fetchFn: typeof fetch;
  private readonly onStatus?: (status: MpConnectionStatus) => void;
  private readonly onMessage?: (msg: ServerMessage) => void;
  private readonly onFatalError?: (code: string, message: string) => void;

  private ws: WebSocket | null = null;
  private currentParams: ConnectParams | null = null;
  private intentionalDisconnect = false;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  constructor(opts: MultiplayerClientOptions = {}) {
    this.serverHttpUrl = opts.serverHttpUrl ?? resolveMpServerHttpUrl();
    this.createWebSocket =
      opts.createWebSocket ?? ((url: string) => new WebSocket(url));
    this.fetchFn = opts.fetchFn ?? ((input, init) => fetch(input, init));
    this.onStatus = opts.onStatus;
    this.onMessage = opts.onMessage;
    this.onFatalError = opts.onFatalError;
  }

  getServerHttpUrl(): string {
    return this.serverHttpUrl;
  }

  async createRoom(): Promise<string> {
    if (!this.serverHttpUrl) {
      throw new Error('Multiplayer server URL is not configured');
    }
    const res = await this.fetchFn(`${this.serverHttpUrl}/api/rooms`, {
      method: 'POST',
    });
    if (!res.ok) {
      throw new Error(`Failed to create room (HTTP ${res.status})`);
    }
    const data = (await res.json()) as { roomCode?: string };
    const code = data.roomCode ? normalizeRoomCode(data.roomCode) : '';
    if (!isValidRoomCode(code)) {
      throw new Error('Server returned invalid room code');
    }
    return code;
  }

  connect(params: ConnectParams): void {
    this.clearTimers();
    this.closeCurrentSocket();

    if (!this.serverHttpUrl) {
      this.onStatus?.('disconnected');
      this.onFatalError?.('CONNECTION_FAILED', 'Multiplayer server URL is not configured');
      return;
    }

    const roomCode = normalizeRoomCode(params.roomCode);
    this.currentParams = {
      roomCode,
      nickname: params.nickname,
      playerToken: params.playerToken,
    };
    this.intentionalDisconnect = false;
    this.reconnectAttempt = 0;
    this.openSocket('connecting');
  }

  private openSocket(initialStatus: 'connecting' | 'reconnecting'): void {
    if (!this.currentParams) return;
    this.onStatus?.(initialStatus);

    const url = toWebSocketUrl(this.serverHttpUrl, this.currentParams.roomCode);
    let socket: WebSocket;
    try {
      socket = this.createWebSocket(url);
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws = socket;

    socket.onopen = () => {
      if (this.ws !== socket) return;
      this.reconnectAttempt = 0;
      this.onStatus?.('connected');
      this.startHeartbeat();

      if (this.currentParams) {
        const hello: ClientMessage = this.currentParams.playerToken
          ? {
              type: 'HELLO',
              nickname: this.currentParams.nickname,
              playerToken: this.currentParams.playerToken,
            }
          : {
              type: 'HELLO',
              nickname: this.currentParams.nickname,
            };
        this.send(hello);
      }
    };

    socket.onmessage = (event: MessageEvent) => {
      if (this.ws !== socket) return;
      if (typeof event.data !== 'string') return;
      // Ignore raw auto-response heartbeat reply from hibernated Durable Object
      if (event.data === 'pong') return;

      const parsed = parseServerMessage(event.data);
      if (!parsed) return;

      if (parsed.type === 'WELCOME' && this.currentParams) {
        this.currentParams = {
          ...this.currentParams,
          roomCode: parsed.roomCode,
          playerToken: parsed.playerToken,
        };
      }
      this.onMessage?.(parsed);
    };

    socket.onerror = () => {
      // Close handler manages backoff & reporting
    };

    socket.onclose = (event: CloseEvent) => {
      if (this.ws !== socket) return;
      this.ws = null;
      this.stopHeartbeat();

      if (this.intentionalDisconnect) {
        this.onStatus?.('disconnected');
        return;
      }

      if (TERMINAL_CLOSE_CODES.has(event.code)) {
        this.onStatus?.('disconnected');
        this.currentParams = null;
        return;
      }

      this.scheduleReconnect();
    };
  }

  private scheduleReconnect(): void {
    if (this.intentionalDisconnect || !this.currentParams) {
      this.onStatus?.('disconnected');
      return;
    }
    this.onStatus?.('reconnecting');
    const delay =
      RECONNECT_BACKOFF_MS[
        Math.min(this.reconnectAttempt, RECONNECT_BACKOFF_MS.length - 1)
      ];
    this.reconnectAttempt += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket('reconnecting');
    }, delay);
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === 1) {
        try {
          this.ws.send('ping');
        } catch {
          // Ignore send error; close event will handle reconnect
        }
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private clearTimers(): void {
    this.stopHeartbeat();
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private closeCurrentSocket(): void {
    if (this.ws) {
      const s = this.ws;
      this.ws = null;
      try {
        s.close(1000, 'Client disconnect');
      } catch {
        // Ignore
      }
    }
  }

  send(msg: ClientMessage): boolean {
    if (!this.ws || this.ws.readyState !== 1) {
      return false;
    }
    try {
      this.ws.send(JSON.stringify(msg));
      return true;
    } catch {
      return false;
    }
  }

  disconnect(sendLeave = false): void {
    this.intentionalDisconnect = true;
    this.clearTimers();
    if (sendLeave) {
      this.send({ type: 'LEAVE_ROOM' });
    }
    this.currentParams = null;
    this.closeCurrentSocket();
    this.onStatus?.('disconnected');
  }
}
