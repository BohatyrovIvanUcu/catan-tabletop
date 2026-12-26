import type { GameEvent, ResourceType } from '../engine/types.ts';

export interface GroupedResourceGain {
  playerId: number;
  items: Array<{ resource: ResourceType; count: number }>;
}

export type ChronicleTurnItem =
  | { kind: 'resources'; gains: GroupedResourceGain[] }
  | { kind: 'event'; event: GameEvent };

export interface ChronicleSystemBlock {
  kind: 'system';
  id: string;
  event: Extract<GameEvent, { type: 'GAME_STARTED' }>;
}

export interface ChronicleTurnBlock {
  kind: 'turn';
  id: string;
  playerId: number;
  isSetup: boolean;
  setupRound?: 1 | 2;
  turnNumber?: number;
  isSecondaryTurn?: boolean;
  dice?: { d1: number; d2: number; sum: number };
  closed: boolean;
  wonTotalVP?: number;
  entries: ChronicleTurnItem[];
}

export type ChronicleBlock = ChronicleSystemBlock | ChronicleTurnBlock;

function aggregateDistributions(
  distributions: ReadonlyArray<{ playerId: number; resource: ResourceType; amount: number }>,
): GroupedResourceGain[] {
  const byPlayer = new Map<number, Map<ResourceType, number>>();
  for (const d of distributions) {
    if (d.amount <= 0) continue;
    let playerMap = byPlayer.get(d.playerId);
    if (!playerMap) {
      playerMap = new Map<ResourceType, number>();
      byPlayer.set(d.playerId, playerMap);
    }
    playerMap.set(d.resource, (playerMap.get(d.resource) ?? 0) + d.amount);
  }

  const gains: GroupedResourceGain[] = [];
  for (const [playerId, resMap] of byPlayer.entries()) {
    const items: Array<{ resource: ResourceType; count: number }> = [];
    for (const [resource, count] of resMap.entries()) {
      items.push({ resource, count });
    }
    if (items.length > 0) {
      gains.push({ playerId, items });
    }
  }
  return gains;
}

function getEventOwnerId(ev: GameEvent): number | null {
  switch (ev.type) {
    case 'BUILDING_PLACED':
    case 'SHIP_MOVED':
    case 'PIRATE_MOVED':
    case 'GOLD_PICKED':
    case 'FOG_REVEALED':
    case 'FOREIGN_ISLAND_BONUS':
    case 'TRIBE_GIFT_CLAIMED':
    case 'HARBOR_PLACED':
    case 'CLOTH_GAINED':
    case 'WARSHIP_CONVERTED':
    case 'PIRATE_RAID':
    case 'FORTRESS_ATTACKED':
    case 'WONDER_CLAIMED':
    case 'WONDER_STAGE_BUILT':
    case 'DEV_CARD_BOUGHT':
    case 'DEV_CARD_PLAYED':
    case 'ROBBER_MOVED':
    case 'CARDS_DISCARDED':
    case 'MARITIME_TRADE_EXECUTED':
      return ev.playerId;
    case 'TRADE_EXECUTED':
      return ev.proposerId;
    case 'CARD_STOLEN':
      return ev.thiefId;
    case 'AWARD_CHANGED':
      return ev.newHolder ?? ev.previousHolder;
    default:
      return null;
  }
}

export function groupChronicleEvents(events: readonly GameEvent[]): ChronicleBlock[] {
  const blocks: ChronicleBlock[] = [];
  const setupCountByPlayer = new Map<number, number>();
  let blockSeq = 0;

  const currentOpenTurn = (): ChronicleTurnBlock | null => {
    const last = blocks[blocks.length - 1];
    if (!last || last.kind !== 'turn' || last.closed) return null;
    return last;
  };

  const closeCurrentIfOpen = (): void => {
    const open = currentOpenTurn();
    if (open) {
      open.closed = true;
    }
  };

  const openNewTurn = (init: {
    playerId: number;
    isSetup: boolean;
    setupRound?: 1 | 2;
    turnNumber?: number;
    isSecondaryTurn?: boolean;
    dice?: { d1: number; d2: number; sum: number };
    closed?: boolean;
    wonTotalVP?: number;
  }): ChronicleTurnBlock => {
    closeCurrentIfOpen();
    const block: ChronicleTurnBlock = {
      kind: 'turn',
      id: `turn-${blockSeq++}`,
      playerId: init.playerId,
      isSetup: init.isSetup,
      setupRound: init.setupRound,
      turnNumber: init.turnNumber,
      isSecondaryTurn: init.isSecondaryTurn,
      dice: init.dice,
      closed: init.closed ?? false,
      wonTotalVP: init.wonTotalVP,
      entries: [],
    };
    blocks.push(block);
    return block;
  };

  for (const ev of events) {
    if (ev.type === 'GAME_STARTED') {
      closeCurrentIfOpen();
      blocks.push({
        kind: 'system',
        id: `sys-${blockSeq++}`,
        event: ev,
      });
      continue;
    }

    if (ev.type === 'BUILDING_PLACED' && ev.isSetup) {
      if (ev.kind === 'settlement') {
        const prevCount = setupCountByPlayer.get(ev.playerId) ?? 0;
        setupCountByPlayer.set(ev.playerId, prevCount + 1);
        const setupRound: 1 | 2 = prevCount === 0 ? 1 : 2;
        const block = openNewTurn({
          playerId: ev.playerId,
          isSetup: true,
          setupRound,
        });
        block.entries.push({ kind: 'event', event: ev });
      } else if (ev.kind === 'road' || ev.kind === 'ship') {
        const open = currentOpenTurn();
        const block =
          open && open.isSetup && open.playerId === ev.playerId
            ? open
            : openNewTurn({
                playerId: ev.playerId,
                isSetup: true,
                setupRound: (setupCountByPlayer.get(ev.playerId) ?? 1) >= 2 ? 2 : 1,
              });
        block.entries.push({ kind: 'event', event: ev });
        block.closed = true;
      } else {
        const open = currentOpenTurn();
        if (open) {
          open.entries.push({ kind: 'event', event: ev });
        }
      }
      continue;
    }

    if (ev.type === 'RESOURCES_DISTRIBUTED') {
      const gains = aggregateDistributions(ev.distributions);
      if (gains.length === 0) continue;
      const open = currentOpenTurn();
      if (open) {
        open.entries.push({ kind: 'resources', gains });
      } else if (gains.length > 0) {
        const block = openNewTurn({
          playerId: gains[0].playerId,
          isSetup: false,
        });
        block.entries.push({ kind: 'resources', gains });
      }
      continue;
    }

    if (ev.type === 'DICE_ROLLED') {
      const dice = { d1: ev.d1, d2: ev.d2, sum: ev.sum };
      const open = currentOpenTurn();
      if (open && !open.isSetup && open.playerId === ev.playerId && !open.dice) {
        open.dice = dice;
        open.turnNumber = ev.turnNumber;
      } else {
        openNewTurn({
          playerId: ev.playerId,
          isSetup: false,
          turnNumber: ev.turnNumber,
          dice,
        });
      }
      continue;
    }

    if (ev.type === 'TURN_ENDED') {
      const open = currentOpenTurn();
      if (open) {
        if (
          open.isSecondaryTurn &&
          open.entries.length === 0 &&
          open.wonTotalVP === undefined
        ) {
          blocks.pop();
        } else {
          open.closed = true;
        }
      }
      if (ev.nextStage === 'SECOND') {
        openNewTurn({
          playerId: ev.nextPlayerId,
          isSetup: false,
          turnNumber: ev.turnNumber,
          isSecondaryTurn: true,
        });
      }
      continue;
    }

    if (ev.type === 'GAME_WON') {
      const open = currentOpenTurn();
      if (open && open.playerId === ev.winnerId) {
        open.wonTotalVP = ev.totalVP;
        open.closed = true;
      } else {
        openNewTurn({
          playerId: ev.winnerId,
          isSetup: false,
          turnNumber: ev.turnNumber,
          wonTotalVP: ev.totalVP,
          closed: true,
        });
      }
      continue;
    }

    // CARDS_DISCARDED, AWARD_CHANGED, and Seafarers turn-attached events join the open turn block
    if (
      ev.type === 'CARDS_DISCARDED' ||
      ev.type === 'AWARD_CHANGED' ||
      ev.type === 'GOLD_PICKED' ||
      ev.type === 'CLOTH_GAINED' ||
      ev.type === 'PIRATE_FLEET_MOVED' ||
      ev.type === 'PIRATE_RAID'
    ) {
      const open = currentOpenTurn();
      if (open) {
        open.entries.push({ kind: 'event', event: ev });
        continue;
      }
    }

    const actorId = getEventOwnerId(ev);
    if (actorId === null) continue;

    const open = currentOpenTurn();
    if (!open || open.isSetup) {
      const block = openNewTurn({
        playerId: actorId,
        isSetup: false,
      });
      block.entries.push({ kind: 'event', event: ev });
    } else {
      open.entries.push({ kind: 'event', event: ev });
    }
  }

  return blocks;
}
