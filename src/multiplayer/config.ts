import { isTauriRuntime } from '../ui/fullscreen.ts';
import { isValidRoomCode, normalizeRoomCode } from './protocol.ts';

const LOCAL_DEV_WORKER_URL = 'http://localhost:8787';
export const DEFAULT_PRODUCTION_MP_SERVER_URL =
  'https://catan-tabletop.catan-tabletop.workers.dev';

function trimTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, '');
}

export interface ResolveServerUrlOptions {
  isTauri?: boolean;
  envUrl?: string;
  origin?: string;
  isDev?: boolean;
}

export function resolveMpServerHttpUrl(opts: ResolveServerUrlOptions = {}): string {
  const isTauri = opts.isTauri ?? isTauriRuntime();
  const isDev =
    opts.isDev ??
    (typeof import.meta !== 'undefined' && Boolean(import.meta.env?.DEV));
  const rawEnv =
    opts.envUrl ??
    (typeof import.meta !== 'undefined'
      ? (import.meta.env?.VITE_MP_SERVER_URL as string | undefined)
      : undefined);
  const envUrl = rawEnv?.trim();

  if (envUrl && envUrl.length > 0) {
    return trimTrailingSlashes(envUrl);
  }

  if (isTauri) {
    return isDev ? LOCAL_DEV_WORKER_URL : DEFAULT_PRODUCTION_MP_SERVER_URL;
  }

  if (isDev) {
    return LOCAL_DEV_WORKER_URL;
  }

  const origin =
    opts.origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  return origin ? trimTrailingSlashes(origin) : LOCAL_DEV_WORKER_URL;
}

export function toWebSocketUrl(httpBase: string, roomCode: string): string {
  const clean = trimTrailingSlashes(httpBase);
  const wsBase = clean.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://');
  return `${wsBase}/api/rooms/${encodeURIComponent(normalizeRoomCode(roomCode))}/ws`;
}

export function buildInviteUrl(roomCode: string, httpBase?: string): string {
  const code = normalizeRoomCode(roomCode);
  const base =
    httpBase !== undefined
      ? trimTrailingSlashes(httpBase)
      : !isTauriRuntime() && typeof window !== 'undefined' && window.location.origin
        ? trimTrailingSlashes(window.location.origin)
        : resolveMpServerHttpUrl();
  if (!base) {
    return `?room=${encodeURIComponent(code)}`;
  }
  return `${base}/?room=${encodeURIComponent(code)}`;
}

export function readRoomCodeFromSearch(search: string): string | null {
  try {
    const params = new URLSearchParams(search);
    const raw = params.get('room');
    if (!raw) return null;
    const normalized = normalizeRoomCode(raw);
    return isValidRoomCode(normalized) ? normalized : null;
  } catch {
    return null;
  }
}

export function clearRoomCodeFromSearch(): void {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('room')) return;
    url.searchParams.delete('room');
    const next = url.pathname + (url.search ? url.search : '') + url.hash;
    window.history.replaceState(null, '', next);
  } catch {
    // Ignore history API restrictions
  }
}

export function getDevProfileKeySuffix(search?: string): string {
  const rawSearch =
    search ?? (typeof window !== 'undefined' ? window.location.search : '');
  if (!rawSearch) return '';
  try {
    const params = new URLSearchParams(rawSearch);
    const profile = params.get('devProfile')?.trim();
    if (profile && /^[a-zA-Z0-9_-]{1,20}$/.test(profile)) {
      return `.${profile}`;
    }
  } catch {
    // Ignore malformed query
  }
  return '';
}
