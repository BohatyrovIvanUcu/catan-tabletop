import {
  isValidRoomCode,
  normalizeRoomCode,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
} from '../src/multiplayer/protocol.ts';
import { CatanRoom, type Env } from './roomDO.ts';

export { CatanRoom };

const APP_VERSION = '0.8.0';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function generateRoomCode(): string {
  const bytes = new Uint8Array(ROOM_CODE_LENGTH);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return code;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }

      if (request.method === 'GET' && url.pathname === '/api/health') {
        return withCors(
          Response.json({ ok: true, version: APP_VERSION }, { status: 200 }),
        );
      }

      if (request.method === 'POST' && url.pathname === '/api/rooms') {
        for (let attempt = 0; attempt < 5; attempt++) {
          const roomCode = generateRoomCode();
          const stub = env.CATAN_ROOMS.get(env.CATAN_ROOMS.idFromName(roomCode));
          const initRes = await stub.fetch('https://room.internal/init', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ roomCode }),
          });
          if (initRes.status === 201) {
            return withCors(Response.json({ roomCode }, { status: 201 }));
          }
          if (initRes.status !== 409) {
            return withCors(
              Response.json(
                { error: 'Failed to initialize room' },
                { status: 500 },
              ),
            );
          }
        }
        return withCors(
          Response.json(
            { error: 'Could not allocate unique room code' },
            { status: 503 },
          ),
        );
      }

      const wsMatch = /^\/api\/rooms\/([^/]+)\/ws$/.exec(url.pathname);
      if (request.method === 'GET' && wsMatch) {
        const roomCode = normalizeRoomCode(decodeURIComponent(wsMatch[1]));
        if (!isValidRoomCode(roomCode)) {
          return withCors(
            Response.json({ error: 'Invalid room code' }, { status: 400 }),
          );
        }
        const stub = env.CATAN_ROOMS.get(env.CATAN_ROOMS.idFromName(roomCode));
        return stub.fetch(request);
      }

      return withCors(Response.json({ error: 'Not found' }, { status: 404 }));
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
