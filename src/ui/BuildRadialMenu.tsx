import React, { useEffect, useState } from 'react';
import { Castle, Home, Landmark, Route, Sailboat, Sparkles, X } from 'lucide-react';
import { BUILDING_COSTS, RESOURCE_TYPES, type ResourceType } from '../engine/types.ts';
import { ArtisanPanel } from './ArtisanPrimitives.tsx';
import { RESOURCE_VISUAL_THEMES, ResourceEmblemSvg } from './ResourceCardArt.tsx';
import { useViewportProfile } from './useMobileLandscape.ts';

export type RadialBuildOptionId = 'road' | 'ship' | 'settlement' | 'city' | 'wonder' | 'dev_card';

export interface RadialBuildItem {
  id: RadialBuildOptionId;
  label: string;
  costText: string;
  costNode?: React.ReactNode;
  costDots?: ResourceType[];
  actionBadge?: string;
  limitBadge?: string;
  limitHint?: string;
  available: boolean;
  active: boolean;
  onSelect: () => void;
}

interface BuildRadialMenuProps {
  open: boolean;
  items: Partial<Record<RadialBuildOptionId, RadialBuildItem>> &
    Record<'road' | 'settlement' | 'city' | 'dev_card', RadialBuildItem>;
  closeLabel: string;
  onClose: () => void;
}

const SIZE = 344;
const CX = 172;
const CY = 172;
const R_OUT = 160;
const R_IN = 44;
const HALF_GAP = 2.6;

/**
 * Computes an SVG annular sector path with exact parallel straight-channel gaps
 * of constant width (2 * HALF_GAP) from inner ring to outer bezel.
 */
function describeWedge(startDeg: number, endDeg: number): string {
  const startRad = (startDeg * Math.PI) / 180;
  const endRad = (endDeg * Math.PI) / 180;
  const dOut = Math.asin(HALF_GAP / R_OUT);
  const dIn = Math.asin(HALF_GAP / R_IN);

  const sOut = startRad + dOut;
  const eOut = endRad - dOut;
  const sIn = startRad + dIn;
  const eIn = endRad - dIn;

  const ox1 = CX + R_OUT * Math.cos(sOut);
  const oy1 = CY + R_OUT * Math.sin(sOut);
  const ox2 = CX + R_OUT * Math.cos(eOut);
  const oy2 = CY + R_OUT * Math.sin(eOut);

  const ix2 = CX + R_IN * Math.cos(eIn);
  const iy2 = CY + R_IN * Math.sin(eIn);
  const ix1 = CX + R_IN * Math.cos(sIn);
  const iy1 = CY + R_IN * Math.sin(sIn);

  return [
    `M ${ox1.toFixed(2)} ${oy1.toFixed(2)}`,
    `A ${R_OUT} ${R_OUT} 0 0 1 ${ox2.toFixed(2)} ${oy2.toFixed(2)}`,
    `L ${ix2.toFixed(2)} ${iy2.toFixed(2)}`,
    `A ${R_IN} ${R_IN} 0 0 0 ${ix1.toFixed(2)} ${iy1.toFixed(2)}`,
    'Z',
  ].join(' ');
}

interface SectorLayout {
  id: RadialBuildOptionId;
  startDeg: number;
  endDeg: number;
  labelX: number;
  labelY: number;
  hoverDx: number;
  hoverDy: number;
}

const SECTORS_4: readonly SectorLayout[] = [
  {
    id: 'settlement',
    startDeg: -135,
    endDeg: -45,
    labelX: CX,
    labelY: CY - 104,
    hoverDx: 0,
    hoverDy: -4,
  },
  {
    id: 'city',
    startDeg: -45,
    endDeg: 45,
    labelX: CX + 102,
    labelY: CY,
    hoverDx: 4,
    hoverDy: 0,
  },
  {
    id: 'dev_card',
    startDeg: 45,
    endDeg: 135,
    labelX: CX,
    labelY: CY + 104,
    hoverDx: 0,
    hoverDy: 4,
  },
  {
    id: 'road',
    startDeg: 135,
    endDeg: 225,
    labelX: CX - 102,
    labelY: CY,
    hoverDx: -4,
    hoverDy: 0,
  },
] as const;

const SECTORS_5: readonly SectorLayout[] = (
  ['settlement', 'city', 'dev_card', 'ship', 'road'] as const
).map((id, idx) => {
  const startDeg = -126 + idx * 72;
  const endDeg = startDeg + 72;
  const midRad = (((startDeg + endDeg) / 2) * Math.PI) / 180;
  return {
    id,
    startDeg,
    endDeg,
    labelX: CX + 106 * Math.cos(midRad),
    labelY: CY + 106 * Math.sin(midRad),
    hoverDx: Math.round(4 * Math.cos(midRad)),
    hoverDy: Math.round(4 * Math.sin(midRad)),
  };
});

const SECTORS_6: readonly SectorLayout[] = (
  ['settlement', 'city', 'wonder', 'dev_card', 'ship', 'road'] as const
).map((id, idx) => {
  const startDeg = -120 + idx * 60;
  const endDeg = startDeg + 60;
  const midRad = (((startDeg + endDeg) / 2) * Math.PI) / 180;
  return {
    id,
    startDeg,
    endDeg,
    labelX: CX + 110 * Math.cos(midRad),
    labelY: CY + 110 * Math.sin(midRad),
    hoverDx: Math.round(4 * Math.cos(midRad)),
    hoverDy: Math.round(4 * Math.sin(midRad)),
  };
});

function getCostDots(item: RadialBuildItem): ResourceType[] {
  if (item.costDots) return item.costDots;
  if (item.id === 'wonder') return [];
  const bundle = BUILDING_COSTS[item.id];
  const dots: ResourceType[] = [];
  for (const res of RESOURCE_TYPES) {
    for (let i = 0; i < bundle[res]; i++) {
      dots.push(res);
    }
  }
  return dots;
}

function SectorIcon({
  id,
  className,
}: {
  id: RadialBuildOptionId;
  className?: string;
}): React.JSX.Element {
  switch (id) {
    case 'road':
      return <Route className={className} />;
    case 'ship':
      return <Sailboat className={className} />;
    case 'settlement':
      return <Home className={className} />;
    case 'city':
      return <Castle className={className} />;
    case 'wonder':
      return <Landmark className={className} />;
    case 'dev_card':
      return <Sparkles className={className} />;
  }
}

export function BuildRadialMenu({
  open,
  items,
  closeLabel,
  onClose,
}: BuildRadialMenuProps): React.JSX.Element | null {
  const [hoveredId, setHoveredId] = useState<RadialBuildOptionId | null>(null);
  const [inspectedId, setInspectedId] = useState<RadialBuildOptionId | null>(null);
  const { isPhoneLandscape } = useViewportProfile();

  useEffect(() => {
    if (!open) {
      setHoveredId(null);
      setInspectedId(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  const sectors = items.wonder ? SECTORS_6 : items.ship ? SECTORS_5 : SECTORS_4;
  const isSixSlice = sectors.length === 6;
  const activeHintId = hoveredId ?? inspectedId;
  const hoveredItem = activeHintId ? items[activeHintId] ?? null : null;

  return (
    <>
      {/* Transparent click-outside layer */}
      <div
        className="fixed inset-0 z-20"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Cozy Artisan Radial Wheel aligned cleanly to the right edge above the action dock */}
      <div
        role="menu"
        aria-label="Build wheel"
        className={`animate-radial-pop pointer-events-auto absolute bottom-full right-0 z-30 flex flex-col items-end ${
          isPhoneLandscape ? 'mb-2' : 'mb-3'
        }`}
      >
        {/* Double-framed rectangular hovered/inspected recipe hint above the wheel */}
        <div
          className={`transition-opacity duration-150 ${
            isPhoneLandscape
              ? 'mb-1.5 w-max max-w-[calc(100vw-1.5rem)]'
              : 'mb-2 min-h-7 w-max max-w-[min(32rem,calc(100vw-2rem))]'
          } ${hoveredItem ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        >
          {hoveredItem && (
            <ArtisanPanel
              innerClassName={`flex flex-wrap items-center justify-end font-body ${
                isPhoneLandscape
                  ? 'gap-1 px-2 py-0.5 text-[0.58rem]'
                  : 'gap-1.5 px-2.5 py-1.5 text-[0.611rem]'
              }`}
            >
              <span
                className={`font-headline font-bold text-ink ${
                  isPhoneLandscape ? 'text-[0.68rem]' : 'text-[0.75rem]'
                }`}
              >
                {hoveredItem.label}:
              </span>
              {hoveredItem.limitHint && !hoveredItem.active ? (
                <span className="font-bold text-crimson">{hoveredItem.limitHint}</span>
              ) : (
                hoveredItem.costNode ?? (
                  <span className="font-semibold text-ink-soft">{hoveredItem.costText}</span>
                )
              )}
            </ArtisanPanel>
          )}
        </div>

        <div
          className={`relative shrink-0 select-none drop-shadow-[0_14px_26px_rgba(18,12,8,0.48)] ${
            isPhoneLandscape
              ? 'h-[min(14.6rem,calc(100dvh-8.2rem))] w-[min(14.6rem,calc(100dvh-8.2rem))]'
              : isSixSlice
                ? 'h-[21.4rem] w-[21.4rem]'
                : 'h-[20.4rem] w-[20.4rem]'
          }`}
        >
          {/* Interactive SVG radial sectors */}
          <svg
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            className="h-full w-full overflow-visible"
          >
            {/* Outer dark forest bezel with antique gold rim */}
            <circle
              cx={CX}
              cy={CY}
              r={R_OUT + 6}
              fill="#1B2E24"
              fillOpacity="0.92"
              stroke="#C8963E"
              strokeWidth="2.4"
            />
            <circle
              cx={CX}
              cy={CY}
              r={R_OUT + 2.5}
              fill="none"
              stroke="#E8BE6B"
              strokeOpacity="0.35"
              strokeWidth="1"
            />

            {sectors.map((sec) => {
              const item = items[sec.id]!;
              const isHovered = hoveredId === sec.id || inspectedId === sec.id;
              const isInteractive = item.available || item.active;
              const pathD = describeWedge(sec.startDeg, sec.endDeg);

              let fill = '#E5D6BB';
              let stroke = 'rgba(200, 150, 62, 0.5)';
              if (item.active) {
                fill = '#263F32';
                stroke = '#E8BE6B';
              } else if (item.limitBadge) {
                fill = '#DDD0B8';
                stroke = 'rgba(140, 35, 29, 0.35)';
              } else if (inspectedId === sec.id && !isInteractive) {
                fill = '#EDE0C8';
                stroke = '#8C231D';
              } else if (item.available && isHovered) {
                fill = '#EFE0C4';
                stroke = sec.id === 'dev_card' ? '#8C231D' : '#E8BE6B';
              } else if (item.available) {
                fill = '#FAF1DE';
                stroke = '#C8963E';
              }

              const tx = isInteractive && isHovered ? sec.hoverDx : 0;
              const ty = isInteractive && isHovered ? sec.hoverDy : 0;

              return (
                <g
                  key={sec.id}
                  transform={`translate(${tx}, ${ty})`}
                  style={{ transition: 'transform 140ms ease-out' }}
                  onMouseEnter={() => setHoveredId(sec.id)}
                  onMouseLeave={() =>
                    setHoveredId((cur) => (cur === sec.id ? null : cur))
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isInteractive) {
                      setInspectedId((cur) => (cur === sec.id ? null : sec.id));
                      return;
                    }
                    setInspectedId(null);
                    item.onSelect();
                    onClose();
                  }}
                  className={isInteractive ? 'cursor-pointer' : 'cursor-not-allowed'}
                >
                  <path
                    d={pathD}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={
                      item.active || (item.available && isHovered) || inspectedId === sec.id
                        ? 2.4
                        : 1.5
                    }
                    strokeLinejoin="round"
                  />
                </g>
              );
            })}
          </svg>

          {/* Crisp HTML icon + Cormorant Garamond label + resource emblem cost badges */}
          {sectors.map((sec) => {
            const item = items[sec.id]!;
            const isHovered = hoveredId === sec.id;
            const isInteractive = item.available || item.active;
            const costDots = getCostDots(item);
            const tx = isInteractive && isHovered ? sec.hoverDx : 0;
            const ty = isInteractive && isHovered ? sec.hoverDy : 0;

            return (
              <div
                key={sec.id}
                style={{
                  left: `${(sec.labelX / SIZE) * 100}%`,
                  top: `${(sec.labelY / SIZE) * 100}%`,
                  transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px))`,
                  transition: 'transform 140ms ease-out',
                }}
                className={`pointer-events-none absolute flex flex-col items-center text-center ${
                  isPhoneLandscape ? 'w-[4.6rem]' : isSixSlice ? 'w-[5.2rem]' : 'w-[6.2rem]'
                } ${
                  item.active
                    ? 'text-vellum'
                    : item.available
                      ? 'text-ink'
                      : 'text-ink-soft/70'
                }`}
              >
                <SectorIcon
                  id={sec.id}
                  className={`${
                    isPhoneLandscape
                      ? 'h-3.5 w-3.5'
                      : isSixSlice
                        ? 'h-4.5 w-4.5'
                        : 'h-5.5 w-5.5'
                  } ${
                    item.active
                      ? 'text-gold-bright'
                      : item.available
                        ? sec.id === 'dev_card'
                          ? 'text-crimson'
                          : sec.id === 'wonder'
                            ? 'text-gold'
                            : 'text-forest'
                        : 'text-ink-soft/65'
                  }`}
                />
                <span
                  className={`w-full truncate font-headline font-bold leading-tight tracking-tight ${
                    isPhoneLandscape
                      ? 'mt-0.5 text-[0.60rem]'
                      : isSixSlice
                        ? 'mt-1 text-[0.69rem]'
                        : 'mt-1 text-[0.76rem]'
                  }`}
                >
                  {item.label}
                </span>
                {item.limitBadge && !item.active ? (
                  <span
                    className={`rounded-sm border border-crimson/55 bg-crimson/14 font-body font-extrabold leading-tight tracking-[0.03em] text-crimson uppercase ${
                      isPhoneLandscape
                        ? 'mt-0.5 px-1 py-[0.5px] text-[0.48rem]'
                        : 'mt-1 px-1.5 py-[1px] text-[0.556rem]'
                    }`}
                  >
                    {item.limitBadge}
                  </span>
                ) : item.actionBadge && costDots.length === 0 ? (
                  <span
                    className={`rounded-sm border border-gold bg-forest font-body font-extrabold leading-tight tracking-[0.03em] text-gold-bright uppercase ${
                      isPhoneLandscape
                        ? 'mt-0.5 px-1 py-[0.5px] text-[0.48rem]'
                        : 'mt-1 px-1.5 py-[1px] text-[0.556rem]'
                    }`}
                  >
                    {item.actionBadge}
                  </span>
                ) : (
                  <div
                    className={`flex items-center justify-center ${
                      isPhoneLandscape
                        ? 'mt-0.5 gap-[0.06rem]'
                        : isSixSlice
                          ? 'mt-1 gap-[0.06rem]'
                          : 'mt-1 gap-[0.14rem]'
                    }`}
                  >
                    {costDots.map((res, idx) => {
                      const theme = RESOURCE_VISUAL_THEMES[res];
                      return (
                        <span
                          key={`${res}-${idx}`}
                          className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[2px] border shadow-2xs ${
                            isPhoneLandscape
                              ? 'h-[0.60rem] w-[0.60rem]'
                              : isSixSlice
                                ? 'h-[0.68rem] w-[0.68rem]'
                                : 'h-[0.9rem] w-[0.9rem]'
                          } ${
                            item.active
                              ? 'border-gold-bright/90'
                              : item.available
                                ? 'border-ink/75'
                                : 'border-ink/35 opacity-60'
                          }`}
                          style={{
                            background: `linear-gradient(135deg, ${theme.bgFrom}, ${theme.bgTo})`,
                          }}
                        >
                          <ResourceEmblemSvg resource={res} className="h-[92%] w-[92%]" />
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {/* Center hub close button in forest & antique gold */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label={closeLabel}
            title={closeLabel}
            className={`bg-forest-tapestry bevel-gold absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-2 border-gold text-vellum transition-all hover:scale-105 hover:border-gold-bright hover:text-gold-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright ${
              isPhoneLandscape ? 'h-[2.85rem] w-[2.85rem]' : 'h-[4.65rem] w-[4.65rem]'
            }`}
          >
            <X className={isPhoneLandscape ? 'h-4 w-4' : 'h-5 w-5'} />
          </button>
        </div>
      </div>
    </>
  );
}
