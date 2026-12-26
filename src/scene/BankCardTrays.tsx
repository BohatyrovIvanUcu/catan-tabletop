import { Html, useGLTF } from '@react-three/drei';
import React, { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { isExpansion56BoardMode, type ResourceType } from '../engine/types.ts';
import { translate, type I18nKey } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { DevCardStackFace, ResourceCardFace } from '../ui/ResourceCardArt.tsx';
import { cloneModelWithMaterials } from './materials.ts';
import { getBankCardFaceTexture, getCardDeckSideTexture } from './textures.ts';

export type BankCardSlotKind = ResourceType | 'dev_card';

const POCKET_XS: readonly number[] = [-0.78, 0.0, 0.78] as const;
const POCKET_FLOOR_Y = 0.05;
const CARD_WIDTH = 0.6;
const CARD_DEPTH = 0.84;
const HITBOX_WIDTH = 0.68;
const HITBOX_HEIGHT = 0.24;
const HITBOX_DEPTH = 0.92;
const RESOURCE_MAX_BASE = 19;
const DEV_DECK_MAX_BASE = 25;
const RESOURCE_MAX_5_6 = 24;
const DEV_DECK_MAX_5_6 = 34;

interface TrayPlacement {
  id: string;
  position: [number, number, number];
  rotationY: number;
  slots: readonly [BankCardSlotKind, BankCardSlotKind, BankCardSlotKind];
}

const BANK_TRAYS_BASE: readonly TrayPlacement[] = [
  {
    id: 'left',
    position: [-5.67, 0, -3.28],
    rotationY: Math.PI / 3,
    slots: ['dev_card', 'brick', 'lumber'],
  },
  {
    id: 'right',
    position: [5.67, 0, -3.28],
    rotationY: -Math.PI / 3,
    slots: ['wool', 'grain', 'ore'],
  },
] as const;

const BANK_TRAYS_5_6: readonly TrayPlacement[] = [
  {
    id: 'left',
    position: [-6.14, 0, -4.01],
    rotationY: Math.PI / 3,
    slots: ['dev_card', 'brick', 'lumber'],
  },
  {
    id: 'right',
    position: [6.14, 0, -4.01],
    rotationY: -Math.PI / 3,
    slots: ['wool', 'grain', 'ore'],
  },
] as const;

const BANK_TRAYS_SF35: readonly TrayPlacement[] = [
  {
    id: 'left',
    position: [-7.3, 0, -4.25],
    rotationY: Math.PI / 3,
    slots: ['dev_card', 'brick', 'lumber'],
  },
  {
    id: 'right',
    position: [7.3, 0, -4.25],
    rotationY: -Math.PI / 3,
    slots: ['wool', 'grain', 'ore'],
  },
] as const;

const BANK_TRAYS_SF42: readonly TrayPlacement[] = [
  {
    id: 'left',
    position: [-8.16, 0, -4.25],
    rotationY: Math.PI / 3,
    slots: ['dev_card', 'brick', 'lumber'],
  },
  {
    id: 'right',
    position: [8.16, 0, -4.25],
    rotationY: -Math.PI / 3,
    slots: ['wool', 'grain', 'ore'],
  },
] as const;

const BANK_TRAYS_SF49: readonly TrayPlacement[] = [
  {
    id: 'left',
    position: [-9.02, 0, -4.25],
    rotationY: Math.PI / 3,
    slots: ['dev_card', 'brick', 'lumber'],
  },
  {
    id: 'right',
    position: [9.02, 0, -4.25],
    rotationY: -Math.PI / 3,
    slots: ['wool', 'grain', 'ore'],
  },
] as const;

const BANK_TRAYS_SF56: readonly TrayPlacement[] = [
  {
    id: 'left',
    position: [-9.88, 0, -4.25],
    rotationY: Math.PI / 3,
    slots: ['dev_card', 'brick', 'lumber'],
  },
  {
    id: 'right',
    position: [9.88, 0, -4.25],
    rotationY: -Math.PI / 3,
    slots: ['wool', 'grain', 'ore'],
  },
] as const;

const BANK_TRAYS_SF63: readonly TrayPlacement[] = [
  {
    id: 'left',
    position: [-10.74, 0, -4.25],
    rotationY: Math.PI / 3,
    slots: ['dev_card', 'brick', 'lumber'],
  },
  {
    id: 'right',
    position: [10.74, 0, -4.25],
    rotationY: -Math.PI / 3,
    slots: ['wool', 'grain', 'ore'],
  },
] as const;

function computeStackHeight(count: number, max: number): number {
  if (count <= 0) return 0;
  return 0.018 + (Math.min(count, max) / max) * 0.165;
}

interface CardSlotProps {
  kind: BankCardSlotKind;
  x: number;
  count: number;
  max: number;
  interactive: boolean;
  highlighted: boolean;
  onHoverChange: (kind: BankCardSlotKind | null) => void;
  onTogglePin: (kind: BankCardSlotKind) => void;
  sideMaterial: THREE.MeshStandardMaterial;
  bottomMaterial: THREE.MeshStandardMaterial;
  locale: 'ua' | 'en';
}

const BankCardSlot = React.memo(function BankCardSlot({
  kind,
  x,
  count,
  max,
  interactive,
  highlighted,
  onHoverChange,
  onTogglePin,
  sideMaterial,
  bottomMaterial,
  locale,
}: CardSlotProps): React.JSX.Element {
  const stackHeight = computeStackHeight(count, max);
  const liftY = highlighted && count > 0 ? 0.016 : 0;

  const topMaterial = useMemo(() => {
    const tex = getBankCardFaceTexture(kind);
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.48,
      metalness: 0.02,
      emissive: new THREE.Color('#E8BE6B'),
      emissiveIntensity: highlighted ? 0.16 : 0.0,
    });
  }, [kind, highlighted]);

  useEffect(() => {
    return () => {
      topMaterial.dispose();
    };
  }, [topMaterial]);

  const deckMaterials = useMemo(
    () => [
      sideMaterial,
      sideMaterial,
      topMaterial,
      bottomMaterial,
      sideMaterial,
      sideMaterial,
    ],
    [sideMaterial, topMaterial, bottomMaterial],
  );

  const t = (key: I18nKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);

  const title =
    kind === 'dev_card' ? t('bankTray.devCards') : t(`resource.${kind}`);
  const statusText =
    count > 0
      ? t('bankTray.remaining', { count, max })
      : t('bankTray.empty', { max });

  const tooltipY = Math.max(0.24, POCKET_FLOOR_Y + stackHeight + liftY) + 0.24;

  return (
    <group position={[x, 0, 0]}>
      {/* Physical card stack resting on pocket felt liner */}
      {count > 0 && (
        <mesh
          position={[0, POCKET_FLOOR_Y + stackHeight / 2 + liftY, 0]}
          material={deckMaterials}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[CARD_WIDTH, stackHeight, CARD_DEPTH]} />
        </mesh>
      )}

      {/* Subtle golden rim highlight when hovered or pinned */}
      {interactive && highlighted && (
        <mesh
          position={[
            0,
            count > 0
              ? POCKET_FLOOR_Y + stackHeight + liftY + 0.003
              : POCKET_FLOOR_Y + 0.004,
            0,
          ]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[CARD_WIDTH + 0.055, CARD_DEPTH + 0.055]} />
          <meshBasicMaterial
            color="#E8BE6B"
            transparent
            opacity={count > 0 ? 0.28 : 0.42}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Invisible full-pocket hitbox so hovering/clicking works even when empty */}
      {interactive && (
        <mesh
          position={[0, HITBOX_HEIGHT / 2 + 0.01, 0]}
          onPointerOver={(e) => {
            e.stopPropagation();
            onHoverChange(kind);
          }}
          onPointerOut={(e) => {
            e.stopPropagation();
            onHoverChange(null);
          }}
          onClick={(e) => {
            e.stopPropagation();
            onTogglePin(kind);
          }}
        >
          <boxGeometry args={[HITBOX_WIDTH, HITBOX_HEIGHT, HITBOX_DEPTH]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* Cozy Artisan tooltip positioned above the hovered/clicked card stack */}
      {interactive && highlighted && (
        <Html
          center
          position={[0, tooltipY, 0]}
          zIndexRange={[15, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div className="bg-forest-tapestry bevel-gold rounded-md border-2 border-gold p-[0.125rem] whitespace-nowrap">
            <div className="bg-parchment-tapestry flex items-center gap-1.5 rounded-sm border border-gold/60 px-2 py-1 text-ink">
              <span className="inline-flex h-[1.7rem] w-[1.275rem] shrink-0 overflow-hidden rounded-[3px] border border-ink/75 bg-parchment shadow-2xs">
                {kind === 'dev_card' ? (
                  <DevCardStackFace className="h-full w-full" />
                ) : (
                  <ResourceCardFace resource={kind} className="h-full w-full" />
                )}
              </span>
              <div className="leading-tight">
                <div className="font-headline text-[0.66rem] font-bold text-ink">
                  {title}
                </div>
                <div
                  className={`font-mono text-[0.52rem] font-bold tabular-nums ${
                    count === 0 ? 'text-crimson' : 'text-ink-soft'
                  }`}
                >
                  {statusText}
                </div>
              </div>
            </div>
          </div>
        </Html>
      )}
    </group>
  );
});

export function BankCardTrays(): React.JSX.Element {
  const screen = useGameStore((s) => s.screen);
  const gameState = useGameStore((s) => s.gameState);
  const menuPreviewBoard = useGameStore((s) => s.menuPreviewBoard);
  const locale = useGameStore((s) => s.locale);

  const activeBoard = screen === 'playing' && gameState ? gameState.board : menuPreviewBoard;
  const hexCount = activeBoard.hexes.length;
  const is56 =
    isExpansion56BoardMode(activeBoard.boardMode) || hexCount === 30 || hexCount >= 56;
  const trays =
    hexCount >= 63
      ? BANK_TRAYS_SF63
      : hexCount >= 56
        ? BANK_TRAYS_SF56
        : hexCount >= 49
          ? BANK_TRAYS_SF49
          : hexCount >= 42
            ? BANK_TRAYS_SF42
            : hexCount >= 35
              ? BANK_TRAYS_SF35
              : is56
                ? BANK_TRAYS_5_6
                : BANK_TRAYS_BASE;
  const resourceMax = is56 ? RESOURCE_MAX_5_6 : RESOURCE_MAX_BASE;
  const devDeckMax = is56 ? DEV_DECK_MAX_5_6 : DEV_DECK_MAX_BASE;

  const { scene: trayScene } = useGLTF('/models/card_tray.glb');
  const [hoveredSlot, setHoveredSlot] = useState<BankCardSlotKind | null>(null);
  const [pinnedSlot, setPinnedSlot] = useState<BankCardSlotKind | null>(null);

  const interactive = screen === 'playing' && gameState !== null;

  useEffect(() => {
    if (!interactive) {
      setHoveredSlot(null);
      setPinnedSlot(null);
    }
  }, [interactive]);

  useEffect(() => {
    if (hoveredSlot && interactive) {
      document.body.style.cursor = 'pointer';
    } else {
      document.body.style.cursor = '';
    }
    return () => {
      document.body.style.cursor = '';
    };
  }, [hoveredSlot, interactive]);

  const leftTrayModel = useMemo(
    () => cloneModelWithMaterials(trayScene, { castShadow: true, receiveShadow: true }),
    [trayScene],
  );
  const rightTrayModel = useMemo(
    () => cloneModelWithMaterials(trayScene, { castShadow: true, receiveShadow: true }),
    [trayScene],
  );

  const sideMaterial = useMemo(() => {
    const tex = getCardDeckSideTexture();
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.72,
      metalness: 0.0,
    });
  }, []);

  const bottomMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#EFE0C4'),
        roughness: 0.85,
        metalness: 0.0,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      sideMaterial.dispose();
      bottomMaterial.dispose();
    };
  }, [sideMaterial, bottomMaterial]);

  const getSlotCount = (kind: BankCardSlotKind): { count: number; max: number } => {
    if (!gameState || screen === 'menu') {
      return kind === 'dev_card'
        ? { count: devDeckMax, max: devDeckMax }
        : { count: resourceMax, max: resourceMax };
    }
    if (kind === 'dev_card') {
      return {
        count: gameState.devDeckCount ?? gameState.devDeck.length,
        max: devDeckMax,
      };
    }
    return {
      count: gameState.bank[kind] ?? 0,
      max: resourceMax,
    };
  };

  const handleHoverChange = (kind: BankCardSlotKind | null) => {
    setHoveredSlot(kind);
  };

  const handleTogglePin = (kind: BankCardSlotKind) => {
    setPinnedSlot((cur) => (cur === kind ? null : kind));
  };

  return (
    <group>
      {trays.map((tray) => {
        const model = tray.id === 'left' ? leftTrayModel : rightTrayModel;
        return (
          <group
            key={tray.id}
            position={tray.position}
            rotation={[0, tray.rotationY, 0]}
          >
            <primitive object={model} />
            {tray.slots.map((kind, idx) => {
              const { count, max } = getSlotCount(kind);
              const highlighted = hoveredSlot === kind || pinnedSlot === kind;
              return (
                <BankCardSlot
                  key={kind}
                  kind={kind}
                  x={POCKET_XS[idx]}
                  count={count}
                  max={max}
                  interactive={interactive}
                  highlighted={highlighted}
                  onHoverChange={handleHoverChange}
                  onTogglePin={handleTogglePin}
                  sideMaterial={sideMaterial}
                  bottomMaterial={bottomMaterial}
                  locale={locale}
                />
              );
            })}
          </group>
        );
      })}
    </group>
  );
}
