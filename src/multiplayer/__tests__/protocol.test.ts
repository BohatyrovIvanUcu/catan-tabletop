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
    expect(
      isValidResourceBundle({ lumber: 1, brick: 0, wool: 2, grain: 0, ore: 0 }),
    ).toBe(true);
    expect(
      isValidResourceBundle({ lumber: -1, brick: 0, wool: 0, grain: 0, ore: 0 }),
    ).toBe(false);
    expect(
      isValidResourceBundle({ lumber: 1.5, brick: 0, wool: 0, grain: 0, ore: 0 }),
    ).toBe(false);
    expect(
      isValidResourceBundle({ lumber: Number.NaN, brick: 0, wool: 0, grain: 0, ore: 0 }),
    ).toBe(false);
    expect(
      isValidResourceBundle({ lumber: 100, brick: 0, wool: 0, grain: 0, ore: 0 }),
    ).toBe(false);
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
    expect(
      parseClientMessage(
        JSON.stringify({
          type: 'GAME_ACTION',
          action: { type: 'BUILD_SETTLEMENT', vertexId: 12 },
          clientSeq: 3,
        }),
      ),
    ).toEqual({
      type: 'GAME_ACTION',
      action: { type: 'BUILD_SETTLEMENT', vertexId: 12 },
      clientSeq: 3,
    });
    expect(parseClientMessage('{bad json')).toBeNull();
    expect(parseClientMessage(JSON.stringify({ type: 'UNKNOWN_CMD' }))).toBeNull();
    expect(
      parseClientMessage(JSON.stringify({ type: 'UPDATE_LOBBY', boardMode: 'expansion_5_6', playerCount: 5 })),
    ).toEqual({ type: 'UPDATE_LOBBY', boardMode: 'expansion_5_6', playerCount: 5 });
    expect(
      parseClientMessage(JSON.stringify({ type: 'UPDATE_LOBBY', boardMode: 'seafarers_5_6', playerCount: 6 })),
    ).toEqual({ type: 'UPDATE_LOBBY', boardMode: 'seafarers_5_6', playerCount: 6 });
    expect(
      parseClientMessage(
        JSON.stringify({ type: 'GAME_ACTION', action: { type: 'CLAIM_WONDER', wonderId: 'lighthouse' } }),
      ),
    ).toEqual({ type: 'GAME_ACTION', action: { type: 'CLAIM_WONDER', wonderId: 'lighthouse' } });
    expect(
      parseClientMessage(
        JSON.stringify({ type: 'GAME_ACTION', action: { type: 'CLAIM_WONDER', wonderId: 'great_library' } }),
      ),
    ).toEqual({ type: 'GAME_ACTION', action: { type: 'CLAIM_WONDER', wonderId: 'great_library' } });
    expect(
      parseClientMessage(JSON.stringify({ type: 'SELECT_COLOR', color: 'purple' })),
    ).toEqual({ type: 'SELECT_COLOR', color: 'purple' });
    expect(
      parseClientMessage(JSON.stringify({ type: 'UPDATE_LOBBY', playerCount: 7 })),
    ).toBeNull();
    expect(
      parseClientMessage(JSON.stringify({ type: 'SELECT_COLOR', color: 'magenta' })),
    ).toBeNull();
    expect(
      parseClientMessage(
        JSON.stringify({ type: 'GAME_ACTION', action: { type: 'BUILD_ROAD', edgeId: 'bad' } }),
      ),
    ).toBeNull();
  });

  it('parses valid server messages and rejects unknown server frame types', () => {
    const welcome = parseServerMessage(
      JSON.stringify({
        type: 'WELCOME',
        roomCode: 'K7M4XP',
        seatIndex: 0,
        playerToken: 'tok-1',
      }),
    );
    expect(welcome?.type).toBe('WELCOME');
    expect(parseServerMessage(JSON.stringify({ type: 'NOPE' }))).toBeNull();
  });
});
