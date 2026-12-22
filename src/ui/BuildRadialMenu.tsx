import React, { useEffect, useState } from 'react';
import { Castle, Home, Route, Sparkles, X } from 'lucide-react';
import { BUILDING_COSTS, RESOURCE_TYPES, type ResourceType } from '../engine/types.ts';
import { RESOURCE_VISUAL_THEMES } from './ResourceCardArt.tsx';

export type RadialBuildOptionId = 'road' | 'settlement' | 'city' | 'dev_card';

export interface RadialBuildItem {
  id: RadialBuildOptionId;
  label: string;
  costText: string;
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
    labelX: CX + 83,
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
    labelX: CX - 83,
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

      {/* Circular radial wheel aligned cleanly to the right edge above the action dock */}
      <div
        role="menu"
        aria-label="Build wheel"
        className="animate-radial-pop pointer-events-auto absolute bottom-full right-0 z-30 mb-3 flex flex-col items-end"
      >
        {/* Subtle hovered recipe hint pill above the wheel */}
        <div
          className={`mb-2 min-h-6 transition-opacity duration-150 ${
            hoveredItem ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          {hoveredItem && (
            <div className="paper-pill rounded-full px-3 py-1 text-[0.611rem] font-semibold text-[#2C241E]">
              <span className="font-bold">{hoveredItem.label}:</span>{' '}
              <span className="text-[#6E6155]">{hoveredItem.costText}</span>
            </div>
          )}
        </div>

        <div className="relative h-[16.9rem] w-[16.9rem] select-none drop-shadow-[0_18px_32px_rgba(32,24,16,0.28)]">
          {/* Interactive SVG radial sectors */}
          <svg
            viewBox="0 0 272 272"
            className="h-full w-full overflow-visible"
          >
            {/* Soft outer translucent ring halo */}
            <circle
              cx={CX}
              cy={CY}
              r={R_OUT + 5}
              fill="rgba(44, 36, 30, 0.14)"
            />

            {SECTORS.map((sec) => {
              const item = items[sec.id];
              const isHovered = hoveredId === sec.id;
              const isInteractive = item.available || item.active;
              const pathD = describeWedge(sec.startDeg, sec.endDeg);

              let fill = 'rgba(240, 232, 217, 0.88)';
              let stroke = 'rgba(202, 185, 158, 0.8)';
              if (item.active) {
                fill = '#2F6343';
                stroke = '#1F472E';
              } else if (item.available && isHovered) {
                fill = sec.id === 'dev_card' ? '#FDF3DA' : '#F4F9F4';
                stroke = sec.id === 'dev_card' ? '#C8922E' : '#2F6343';
              } else if (item.available) {
                fill = 'rgba(253, 249, 241, 0.96)';
                stroke = 'rgba(182, 162, 134, 0.85)';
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
                    strokeWidth={item.active || (item.available && isHovered) ? 2.5 : 1.5}
                    strokeLinejoin="round"
                  />
                </g>
              );
            })}
          </svg>

          {/* Crisp HTML icon + label + cost dots overlaid at each sector center */}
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
                className={`pointer-events-none absolute flex w-[4.9rem] flex-col items-center text-center ${
                  item.active
                    ? 'text-[#FCF8F0]'
                    : item.available
                      ? 'text-[#2C241E]'
                      : 'text-[#9A8C7D]'
                }`}
              >
                <SectorIcon
                  id={sec.id}
                  className={`h-5 w-5 ${
                    item.active
                      ? 'text-[#FCF8F0]'
                      : item.available
                        ? sec.id === 'dev_card'
                          ? 'text-[#B57B14]'
                          : 'text-[#2F6343]'
                        : 'text-[#A69788]'
                  }`}
                />
                <span className="mt-1 w-full truncate text-[0.667rem] font-extrabold leading-tight tracking-tight">
                  {item.label}
                </span>
                <div className="mt-1 flex items-center justify-center gap-0.5">
                  {costDots.map((res, idx) => (
                    <span
                      key={`${res}-${idx}`}
                      className={`h-2 w-2 rounded-full border ${
                        item.active
                          ? 'border-white/70'
                          : item.available
                            ? 'border-[#2C241E]/25'
                            : 'border-[#2C241E]/15 opacity-55'
                      }`}
                      style={{
                        backgroundColor: RESOURCE_VISUAL_THEMES[res].badgeBg,
                      }}
                    />
                  ))}
                </div>
              </div>
            );
          })}

          {/* Center hub close button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label={closeLabel}
            title={closeLabel}
            className="absolute left-1/2 top-1/2 flex h-[4.33rem] w-[4.33rem] -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-2 border-[#D8CBB8] bg-[#FCF8F0] text-[#5A4E44] shadow-md transition-all hover:scale-105 hover:bg-[#F3E9D6] hover:text-[#2C241E]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>
    </>
  );
}
