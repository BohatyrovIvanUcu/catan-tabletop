import React, { useEffect, useState } from 'react';
import { Castle, Home, Route, Sparkles, X } from 'lucide-react';
import { BUILDING_COSTS, RESOURCE_TYPES, type ResourceType } from '../engine/types.ts';
import { ArtisanPanel } from './ArtisanPrimitives.tsx';
import { RESOURCE_VISUAL_THEMES, ResourceEmblemSvg } from './ResourceCardArt.tsx';

export type RadialBuildOptionId = 'road' | 'settlement' | 'city' | 'dev_card';

export interface RadialBuildItem {
  id: RadialBuildOptionId;
  label: string;
  costText: string;
  costNode?: React.ReactNode;
  limitBadge?: string;
  limitHint?: string;
  available: boolean;
  active: boolean;
  onSelect: () => void;
}

interface BuildRadialMenuProps {
  open: boolean;
  items: Record<RadialBuildOptionId, RadialBuildItem>;
  closeLabel: string;
  onClose: () => void;
}

const CX = 136;
const CY = 136;
const R_OUT = 124;
const R_IN = 42;
const GAP_DEG = 3.2;

/**
 * Computes an SVG annular sector path from startDeg to endDeg (0° = East, -90° = North).
 */
function describeWedge(startDeg: number, endDeg: number): string {
  const s = ((startDeg + GAP_DEG / 2) * Math.PI) / 180;
  const e = ((endDeg - GAP_DEG / 2) * Math.PI) / 180;

  const ox1 = CX + R_OUT * Math.cos(s);
  const oy1 = CY + R_OUT * Math.sin(s);
  const ox2 = CX + R_OUT * Math.cos(e);
  const oy2 = CY + R_OUT * Math.sin(e);

  const ix2 = CX + R_IN * Math.cos(e);
  const iy2 = CY + R_IN * Math.sin(e);
  const ix1 = CX + R_IN * Math.cos(s);
  const iy1 = CY + R_IN * Math.sin(s);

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

const SECTORS: readonly SectorLayout[] = [
  {
    id: 'settlement',
    startDeg: -135,
    endDeg: -45,
    labelX: CX,
    labelY: CY - 82,
    hoverDx: 0,
    hoverDy: -4,
  },
  {
    id: 'city',
    startDeg: -45,
    endDeg: 45,
    labelX: CX + 79,
    labelY: CY,
    hoverDx: 4,
    hoverDy: 0,
  },
  {
    id: 'dev_card',
    startDeg: 45,
    endDeg: 135,
    labelX: CX,
    labelY: CY + 82,
    hoverDx: 0,
    hoverDy: 4,
  },
  {
    id: 'road',
    startDeg: 135,
    endDeg: 225,
    labelX: CX - 79,
    labelY: CY,
    hoverDx: -4,
    hoverDy: 0,
  },
] as const;

function getCostDots(id: RadialBuildOptionId): ResourceType[] {
  const bundle = BUILDING_COSTS[id];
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
    case 'settlement':
      return <Home className={className} />;
    case 'city':
      return <Castle className={className} />;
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

  useEffect(() => {
    if (!open) {
      setHoveredId(null);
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

  const hoveredItem = hoveredId ? items[hoveredId] : null;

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
        className="animate-radial-pop pointer-events-auto absolute bottom-full right-0 z-30 mb-3 flex flex-col items-end"
      >
        {/* Double-framed rectangular hovered recipe hint above the wheel */}
        <div
          className={`mb-2 min-h-7 w-max max-w-[min(32rem,calc(100vw-2rem))] transition-opacity duration-150 ${
            hoveredItem ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          {hoveredItem && (
            <ArtisanPanel innerClassName="flex flex-wrap items-center justify-end gap-1.5 px-2.5 py-1.5 font-body text-[0.611rem]">
              <span className="font-headline text-[0.75rem] font-bold text-ink">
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

        <div className="relative h-[16.9rem] w-[16.9rem] select-none drop-shadow-[0_14px_26px_rgba(18,12,8,0.48)]">
          {/* Interactive SVG radial sectors */}
          <svg
            viewBox="0 0 272 272"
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

            {SECTORS.map((sec) => {
              const item = items[sec.id];
              const isHovered = hoveredId === sec.id;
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
                    if (!isInteractive) return;
                    item.onSelect();
                    onClose();
                  }}
                  className={isInteractive ? 'cursor-pointer' : 'cursor-not-allowed'}
                >
                  <path
                    d={pathD}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={item.active || (item.available && isHovered) ? 2.4 : 1.5}
                    strokeLinejoin="round"
                  />
                </g>
              );
            })}
          </svg>

          {/* Crisp HTML icon + Cormorant Garamond label + resource emblem cost badges */}
          {SECTORS.map((sec) => {
            const item = items[sec.id];
            const isHovered = hoveredId === sec.id;
            const isInteractive = item.available || item.active;
            const costDots = getCostDots(sec.id);
            const tx = isInteractive && isHovered ? sec.hoverDx : 0;
            const ty = isInteractive && isHovered ? sec.hoverDy : 0;

            return (
              <div
                key={sec.id}
                style={{
                  left: `${(sec.labelX / 272) * 100}%`,
                  top: `${(sec.labelY / 272) * 100}%`,
                  transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px))`,
                  transition: 'transform 140ms ease-out',
                }}
                className={`pointer-events-none absolute flex w-[5.2rem] flex-col items-center text-center ${
                  item.active
                    ? 'text-vellum'
                    : item.available
                      ? 'text-ink'
                      : 'text-ink-soft/70'
                }`}
              >
                <SectorIcon
                  id={sec.id}
                  className={`h-5 w-5 ${
                    item.active
                      ? 'text-gold-bright'
                      : item.available
                        ? sec.id === 'dev_card'
                          ? 'text-crimson'
                          : 'text-forest'
                        : 'text-ink-soft/65'
                  }`}
                />
                <span className="mt-1 w-full truncate font-headline text-[0.722rem] font-bold leading-tight tracking-tight">
                  {item.label}
                </span>
                {item.limitBadge && !item.active ? (
                  <span className="mt-1 rounded-sm border border-crimson/55 bg-crimson/14 px-1.5 py-[1px] font-body text-[0.556rem] font-extrabold leading-tight tracking-[0.03em] text-crimson uppercase">
                    {item.limitBadge}
                  </span>
                ) : (
                  <div className="mt-1 flex items-center justify-center gap-[0.1rem]">
                    {costDots.map((res, idx) => {
                      const theme = RESOURCE_VISUAL_THEMES[res];
                      return (
                        <span
                          key={`${res}-${idx}`}
                          className={`inline-flex h-[0.86rem] w-[0.86rem] shrink-0 items-center justify-center overflow-hidden rounded-[2px] border shadow-2xs ${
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
            className="bg-forest-tapestry bevel-gold absolute left-1/2 top-1/2 flex h-[4.33rem] w-[4.33rem] -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-2 border-gold text-vellum transition-all hover:scale-105 hover:border-gold-bright hover:text-gold-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>
    </>
  );
}
