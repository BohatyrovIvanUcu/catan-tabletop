import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../../engine/types.ts';
import { groupChronicleEvents, type ChronicleTurnBlock } from '../chronicleGrouping.ts';

function asTurn(block: ReturnType<typeof groupChronicleEvents>[number]): ChronicleTurnBlock {
  expect(block.kind).toBe('turn');
  return block as ChronicleTurnBlock;
}

describe('groupChronicleEvents', () => {
  it('returns an empty list for empty event history', () => {
    expect(groupChronicleEvents([])).toEqual([]);
  });

  it('creates a system block for GAME_STARTED', () => {
    const blocks = groupChronicleEvents([
      { type: 'GAME_STARTED', mapPreset: 'classic', seed: 1, playerCount: 4 },
    ]);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].kind).toBe('system');
  });

  it('separates snake-draft back-to-back setup rounds 1 and 2 for the last player', () => {
    const events: GameEvent[] = [
      { type: 'GAME_STARTED', mapPreset: 'classic', seed: 42, playerCount: 4 },
      { type: 'BUILDING_PLACED', playerId: 3, kind: 'settlement', vertexId: 10, isSetup: true },
      { type: 'BUILDING_PLACED', playerId: 3, kind: 'road', edgeId: 12, isSetup: true },
      { type: 'BUILDING_PLACED', playerId: 3, kind: 'settlement', vertexId: 20, isSetup: true },
      {
        type: 'RESOURCES_DISTRIBUTED',
        distributions: [
          { playerId: 3, hexId: 1, resource: 'lumber', amount: 1 },
          { playerId: 3, hexId: 2, resource: 'lumber', amount: 1 },
          { playerId: 3, hexId: 3, resource: 'wool', amount: 1 },
        ],
      },
      { type: 'BUILDING_PLACED', playerId: 3, kind: 'road', edgeId: 22, isSetup: true },
    ];

    const blocks = groupChronicleEvents(events);
    expect(blocks).toHaveLength(3);
    expect(blocks[0].kind).toBe('system');

    const round1 = asTurn(blocks[1]);
    expect(round1.isSetup).toBe(true);
    expect(round1.setupRound).toBe(1);
    expect(round1.playerId).toBe(3);
    expect(round1.closed).toBe(true);
    expect(round1.entries).toHaveLength(2);

    const round2 = asTurn(blocks[2]);
    expect(round2.isSetup).toBe(true);
    expect(round2.setupRound).toBe(2);
    expect(round2.playerId).toBe(3);
    expect(round2.closed).toBe(true);
    expect(round2.entries).toHaveLength(3);
    expect(round2.entries[1]).toEqual({
      kind: 'resources',
      gains: [
        {
          playerId: 3,
          items: [
            { resource: 'lumber', count: 2 },
            { resource: 'wool', count: 1 },
          ],
        },
      ],
    });
  });

  it('groups dice roll, aggregated resources, builds, and drops TURN_ENDED', () => {
    const events: GameEvent[] = [
      { type: 'DICE_ROLLED', playerId: 1, d1: 4, d2: 2, sum: 6, turnNumber: 3 },
      {
        type: 'RESOURCES_DISTRIBUTED',
        distributions: [
          { playerId: 0, hexId: 4, resource: 'grain', amount: 1 },
          { playerId: 1, hexId: 4, resource: 'grain', amount: 2 },
          { playerId: 0, hexId: 7, resource: 'grain', amount: 1 },
          { playerId: 0, hexId: 8, resource: 'ore', amount: 1 },
        ],
      },
      { type: 'BUILDING_PLACED', playerId: 1, kind: 'road', edgeId: 5, isSetup: false },
      { type: 'TURN_ENDED', playerId: 1, nextPlayerId: 2, turnNumber: 3 },
    ];

    const blocks = groupChronicleEvents(events);
    expect(blocks).toHaveLength(1);

    const turn = asTurn(blocks[0]);
    expect(turn.playerId).toBe(1);
    expect(turn.turnNumber).toBe(3);
    expect(turn.dice).toEqual({ d1: 4, d2: 2, sum: 6 });
    expect(turn.closed).toBe(true);
    expect(turn.entries).toHaveLength(2);
    expect(turn.entries[0]).toEqual({
      kind: 'resources',
      gains: [
        {
          playerId: 0,
          items: [
            { resource: 'grain', count: 2 },
            { resource: 'ore', count: 1 },
          ],
        },
        {
          playerId: 1,
          items: [{ resource: 'grain', count: 2 }],
        },
      ],
    });
    expect(turn.entries.some((e) => e.kind === 'event' && e.event.type === 'TURN_ENDED')).toBe(
      false,
    );
  });

  it('keeps pre-roll Knight, robber move, steal, and subsequent dice roll in one block', () => {
    const events: GameEvent[] = [
      { type: 'DEV_CARD_PLAYED', playerId: 2, card: 'knight' },
      { type: 'ROBBER_MOVED', playerId: 2, fromHexId: 9, toHexId: 4 },
      { type: 'CARD_STOLEN', thiefId: 2, victimId: 0, resource: 'brick' },
      { type: 'DICE_ROLLED', playerId: 2, d1: 5, d2: 3, sum: 8, turnNumber: 5 },
      { type: 'TURN_ENDED', playerId: 2, nextPlayerId: 3, turnNumber: 5 },
    ];

    const blocks = groupChronicleEvents(events);
    expect(blocks).toHaveLength(1);

    const turn = asTurn(blocks[0]);
    expect(turn.playerId).toBe(2);
    expect(turn.turnNumber).toBe(5);
    expect(turn.dice).toEqual({ d1: 5, d2: 3, sum: 8 });
    expect(turn.closed).toBe(true);
    expect(turn.entries).toHaveLength(3);
  });

  it('attaches discards, award changes, and GAME_WON cleanly to the active turn block', () => {
    const events: GameEvent[] = [
      { type: 'DICE_ROLLED', playerId: 0, d1: 3, d2: 4, sum: 7, turnNumber: 9 },
      {
        type: 'CARDS_DISCARDED',
        playerId: 1,
        resources: { lumber: 2, brick: 2, wool: 0, grain: 0, ore: 0 },
        count: 4,
      },
      { type: 'ROBBER_MOVED', playerId: 0, fromHexId: 9, toHexId: 2 },
      { type: 'BUILDING_PLACED', playerId: 0, kind: 'road', edgeId: 30, isSetup: false },
      {
        type: 'AWARD_CHANGED',
        award: 'longest_road',
        previousHolder: 2,
        newHolder: 0,
        value: 6,
      },
      { type: 'GAME_WON', winnerId: 0, totalVP: 10, turnNumber: 9 },
    ];

    const blocks = groupChronicleEvents(events);
    expect(blocks).toHaveLength(1);

    const turn = asTurn(blocks[0]);
    expect(turn.playerId).toBe(0);
    expect(turn.dice?.sum).toBe(7);
    expect(turn.wonTotalVP).toBe(10);
    expect(turn.closed).toBe(true);
    expect(turn.entries).toHaveLength(4);
  });
});
