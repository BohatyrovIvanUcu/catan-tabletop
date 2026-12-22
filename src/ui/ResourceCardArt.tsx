import React from 'react';
import type { ResourceType } from '../engine/types.ts';

interface ResourceVisualTheme {
  bgFrom: string;
  bgTo: string;
  border: string;
  badgeBg: string;
}

export const RESOURCE_VISUAL_THEMES: Record<ResourceType, ResourceVisualTheme> = {
  lumber: {
    bgFrom: '#2F6F49',
    bgTo: '#1E4C31',
    border: '#193D28',
    badgeBg: '#2A6341',
  },
  brick: {
    bgFrom: '#C95E38',
    bgTo: '#973E20',
    border: '#7A3017',
    badgeBg: '#B85230',
  },
  wool: {
    bgFrom: '#7EBA4B',
    bgTo: '#558B2B',
    border: '#447120',
    badgeBg: '#6EA83C',
  },
  grain: {
    bgFrom: '#E8B73B',
    bgTo: '#BD8418',
    border: '#99680E',
    badgeBg: '#D89F24',
  },
  ore: {
    bgFrom: '#6D7A8A',
    bgTo: '#475261',
    border: '#363F4B',
    badgeBg: '#5C6978',
  },
};

function LumberEmblem(): React.JSX.Element {
  return (
    <g>
      {/* Subtle forest pine silhouette behind logs */}
      <path
        d="M50 14 L67 40 L59 40 L72 60 L28 60 L41 40 L33 40 Z"
        fill="#1B422B"
        opacity="0.45"
      />
      {/* Stacked golden-cedar timber logs */}
      {/* Bottom row of 3 logs */}
      <g>
        <rect x="20" y="57" width="22" height="15" rx="7.5" fill="#8C562B" stroke="#4D2C13" strokeWidth="2.5" />
        <circle cx="27.5" cy="64.5" r="6" fill="#E3B984" stroke="#4D2C13" strokeWidth="2" />
        <circle cx="27.5" cy="64.5" r="2.2" fill="none" stroke="#9B6334" strokeWidth="1.4" />

        <rect x="38" y="57" width="22" height="15" rx="7.5" fill="#9E6232" stroke="#4D2C13" strokeWidth="2.5" />
        <circle cx="45.5" cy="64.5" r="6" fill="#E8C291" stroke="#4D2C13" strokeWidth="2" />
        <circle cx="45.5" cy="64.5" r="2.2" fill="none" stroke="#9B6334" strokeWidth="1.4" />

        <rect x="56" y="57" width="22" height="15" rx="7.5" fill="#8C562B" stroke="#4D2C13" strokeWidth="2.5" />
        <circle cx="63.5" cy="64.5" r="6" fill="#E3B984" stroke="#4D2C13" strokeWidth="2" />
        <circle cx="63.5" cy="64.5" r="2.2" fill="none" stroke="#9B6334" strokeWidth="1.4" />
      </g>
      {/* Middle row of 2 logs */}
      <g>
        <rect x="29" y="45" width="22" height="15" rx="7.5" fill="#A86B38" stroke="#4D2C13" strokeWidth="2.5" />
        <circle cx="36.5" cy="52.5" r="6" fill="#ECC99B" stroke="#4D2C13" strokeWidth="2" />
        <circle cx="36.5" cy="52.5" r="2.2" fill="none" stroke="#9B6334" strokeWidth="1.4" />

        <rect x="47" y="45" width="22" height="15" rx="7.5" fill="#9A5F2F" stroke="#4D2C13" strokeWidth="2.5" />
        <circle cx="54.5" cy="52.5" r="6" fill="#E5BE8A" stroke="#4D2C13" strokeWidth="2" />
        <circle cx="54.5" cy="52.5" r="2.2" fill="none" stroke="#9B6334" strokeWidth="1.4" />
      </g>
      {/* Top log */}
      <g>
        <rect x="38" y="33" width="22" height="15" rx="7.5" fill="#B5753F" stroke="#4D2C13" strokeWidth="2.5" />
        <circle cx="45.5" cy="40.5" r="6" fill="#F2D4A9" stroke="#4D2C13" strokeWidth="2" />
        <circle cx="45.5" cy="40.5" r="2.2" fill="none" stroke="#9B6334" strokeWidth="1.4" />
      </g>
    </g>
  );
}

function BrickEmblem(): React.JSX.Element {
  return (
    <g>
      {/* Running-bond stacked terracotta clay bricks */}
      {/* Bottom row (2 bricks) */}
      <rect x="16" y="58" width="32" height="15" rx="3" fill="#E58157" stroke="#6E2813" strokeWidth="2.6" />
      <rect x="19" y="61" width="26" height="4" rx="1.5" fill="#F4A47E" opacity="0.7" />
      <rect x="52" y="58" width="32" height="15" rx="3" fill="#D97248" stroke="#6E2813" strokeWidth="2.6" />
      <rect x="55" y="61" width="26" height="4" rx="1.5" fill="#F09872" opacity="0.65" />

      {/* Middle row (2 offset bricks) */}
      <rect x="24" y="43" width="32" height="15" rx="3" fill="#EE8C62" stroke="#6E2813" strokeWidth="2.6" />
      <rect x="27" y="46" width="26" height="4" rx="1.5" fill="#F8B594" opacity="0.75" />
      <rect x="59" y="43" width="21" height="15" rx="3" fill="#DE784E" stroke="#6E2813" strokeWidth="2.6" />

      {/* Top brick */}
      <rect x="34" y="28" width="34" height="15" rx="3" fill="#F49A71" stroke="#6E2813" strokeWidth="2.6" />
      <rect x="37" y="31" width="28" height="4.5" rx="1.5" fill="#FBC4A8" opacity="0.82" />
    </g>
  );
}

function WoolEmblem(): React.JSX.Element {
  return (
    <g>
      {/* Legs */}
      <rect x="38" y="62" width="6" height="14" rx="2.5" fill="#3B3028" />
      <rect x="58" y="62" width="6" height="14" rx="2.5" fill="#3B3028" />
      <rect x="46" y="63" width="5" height="12" rx="2" fill="#2A221C" />
      <rect x="65" y="63" width="5" height="12" rx="2" fill="#2A221C" />

      {/* Fluffy wool cloud body */}
      <g fill="#FFFDF7" stroke="#3D5E20" strokeWidth="2.6">
        <circle cx="41" cy="48" r="13" />
        <circle cx="55" cy="41" r="15" />
        <circle cx="68" cy="49" r="13" />
        <circle cx="48" cy="57" r="12" />
        <circle cx="62" cy="57" r="12" />
      </g>
      {/* Inner fluffy fill to merge strokes cleanly */}
      <ellipse cx="55" cy="50" rx="20" ry="15" fill="#FFFDF7" />
      <circle cx="55" cy="41" r="12.5" fill="#FFFDF7" />

      {/* Cute dark sheep head & ear */}
      <ellipse cx="30" cy="49" rx="10" ry="8.5" transform="rotate(-14 30 49)" fill="#362C25" />
      <ellipse cx="36" cy="44" rx="4.5" ry="2.8" transform="rotate(-30 36 44)" fill="#4D3F35" />
      <circle cx="27.5" cy="47.5" r="1.6" fill="#FFFDF7" />
      {/* Fluffy crown puff */}
      <circle cx="35" cy="41" r="5" fill="#FFFDF7" stroke="#3D5E20" strokeWidth="2" />
    </g>
  );
}

function GrainEmblem(): React.JSX.Element {
  return (
    <g>
      {/* Central & side wheat stalks */}
      <g stroke="#7A4C07" strokeWidth="2.6" strokeLinecap="round">
        <path d="M50 76 L50 20" />
        <path d="M47 75 C44 60 36 48 31 32" fill="none" />
        <path d="M53 75 C56 60 64 48 69 32" fill="none" />
      </g>
      {/* Plump golden wheat kernels along main stalk */}
      <g fill="#FFF2B2" stroke="#8C5909" strokeWidth="2.2">
        {[24, 34, 44, 54].map((y) => (
          <React.Fragment key={y}>
            <ellipse cx="42" cy={y} rx="5.5" ry="9" transform={`rotate(-30 42 ${y})`} />
            <ellipse cx="58" cy={y} rx="5.5" ry="9" transform={`rotate(30 58 ${y})`} />
          </React.Fragment>
        ))}
        <ellipse cx="50" cy="18" rx="5" ry="8.5" />
      </g>
      {/* Side ear kernels */}
      <g fill="#FCE38A" stroke="#8C5909" strokeWidth="2">
        <ellipse cx="29" cy="36" rx="4.5" ry="7.5" transform="rotate(-40 29 36)" />
        <ellipse cx="33" cy="47" rx="4.5" ry="7.5" transform="rotate(-35 33 47)" />
        <ellipse cx="71" cy="36" rx="4.5" ry="7.5" transform="rotate(40 71 36)" />
        <ellipse cx="67" cy="47" rx="4.5" ry="7.5" transform="rotate(35 67 47)" />
      </g>
      {/* Warm terracotta tie ribbon */}
      <rect x="40" y="62" width="20" height="6" rx="3" fill="#C8433A" stroke="#6E1F19" strokeWidth="2" />
    </g>
  );
}

function OreEmblem(): React.JSX.Element {
  return (
    <g>
      {/* Large faceted slate-silver boulder + glinting crystal peak */}
      <polygon
        points="18,68 30,36 52,24 72,38 82,68 58,76 32,75"
        fill="#A4B0BE"
        stroke="#27303B"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Lit top-left facet */}
      <polygon
        points="30,36 52,24 54,47 34,54"
        fill="#DDE4EC"
        stroke="#27303B"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Mid right facet */}
      <polygon
        points="52,24 72,38 66,58 54,47"
        fill="#8A96A5"
        stroke="#27303B"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Shaded lower facet */}
      <polygon
        points="18,68 34,54 54,47 66,58 82,68 58,76 32,75"
        fill="#697585"
        stroke="#27303B"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Bright mineral sheen */}
      <polygon points="44,31 51,28 50,38 41,40" fill="#FFFFFF" opacity="0.8" />
      <polygon points="62,47 69,43 67,53" fill="#D4DEE8" opacity="0.65" />
    </g>
  );
}

function ResourcePattern({ resource }: { resource: ResourceType }): React.JSX.Element {
  switch (resource) {
    case 'lumber':
      return (
        <g opacity="0.14" fill="#0B2214">
          <path d="M-8 100 L18 52 L44 100 Z" />
          <path d="M56 105 L84 48 L112 105 Z" />
        </g>
      );
    case 'brick':
      return (
        <g opacity="0.16" stroke="#5E1D09" strokeWidth="2" fill="none">
          <line x1="0" y1="22" x2="100" y2="22" />
          <line x1="0" y1="44" x2="100" y2="44" />
          <line x1="0" y1="66" x2="100" y2="66" />
          <line x1="0" y1="88" x2="100" y2="88" />
          <line x1="32" y1="0" x2="32" y2="22" />
          <line x1="72" y1="0" x2="72" y2="22" />
          <line x1="16" y1="22" x2="16" y2="44" />
          <line x1="56" y1="22" x2="56" y2="44" />
          <line x1="36" y1="44" x2="36" y2="66" />
          <line x1="78" y1="44" x2="78" y2="66" />
          <line x1="18" y1="66" x2="18" y2="88" />
          <line x1="60" y1="66" x2="60" y2="88" />
        </g>
      );
    case 'wool':
      return (
        <g opacity="0.18" fill="#2A5311">
          <ellipse cx="22" cy="96" rx="48" ry="26" />
          <ellipse cx="82" cy="100" rx="44" ry="24" />
        </g>
      );
    case 'grain':
      return (
        <g opacity="0.18" stroke="#7A4C07" strokeWidth="3">
          <line x1="-10" y1="30" x2="35" y2="-10" />
          <line x1="-10" y1="62" x2="68" y2="-10" />
          <line x1="0" y1="92" x2="102" y2="-4" />
          <line x1="28" y1="106" x2="112" y2="28" />
          <line x1="60" y1="112" x2="114" y2="62" />
        </g>
      );
    case 'ore':
      return (
        <g opacity="0.18" fill="#1C232C">
          <polygon points="0,110 28,55 56,110" />
          <polygon points="44,110 78,42 110,110" />
        </g>
      );
  }
}

export function ResourceEmblemSvg({
  resource,
  className = 'h-full w-full',
}: {
  resource: ResourceType;
  className?: string;
}): React.JSX.Element {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {resource === 'lumber' && <LumberEmblem />}
      {resource === 'brick' && <BrickEmblem />}
      {resource === 'wool' && <WoolEmblem />}
      {resource === 'grain' && <GrainEmblem />}
      {resource === 'ore' && <OreEmblem />}
    </svg>
  );
}

/**
 * Clean, bold, unmistakable Catan-style resource card background + large centered emblem.
 */
export function ResourceCardFace({
  resource,
  className = 'h-full w-full',
}: {
  resource: ResourceType;
  className?: string;
}): React.JSX.Element {
  const theme = RESOURCE_VISUAL_THEMES[resource];
  const gradId = `res-card-grad-${resource}`;

  return (
    <svg
      viewBox="0 0 100 128"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={theme.bgFrom} />
          <stop offset="100%" stopColor={theme.bgTo} />
        </linearGradient>
      </defs>

      <rect width="100" height="128" fill={`url(#${gradId})`} />
      <ResourcePattern resource={resource} />

      {/* Subtle warm radial glow behind emblem for instant clarity */}
      <circle cx="50" cy="54" r="34" fill="#FFFDF5" opacity="0.16" />

      {/* Centered large emblem */}
      <g transform="translate(8, 10) scale(0.84)">
        {resource === 'lumber' && <LumberEmblem />}
        {resource === 'brick' && <BrickEmblem />}
        {resource === 'wool' && <WoolEmblem />}
        {resource === 'grain' && <GrainEmblem />}
        {resource === 'ore' && <OreEmblem />}
      </g>
    </svg>
  );
}

/**
 * Compact square/rounded iconic resource badge for trade modal, discard rows, and pills.
 */
export function ResourceBadgeIcon({
  resource,
  className = 'h-7 w-7',
}: {
  resource: ResourceType;
  className?: string;
}): React.JSX.Element {
  const theme = RESOURCE_VISUAL_THEMES[resource];
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg border shadow-2xs ${className}`}
      style={{
        background: `linear-gradient(135deg, ${theme.bgFrom}, ${theme.bgTo})`,
        borderColor: theme.border,
      }}
    >
      <ResourceEmblemSvg resource={resource} className="h-[88%] w-[88%]" />
    </span>
  );
}

/**
 * Clean bold iconic face for the Development Card stack in the hand bar.
 */
export function DevCardStackFace({
  className = 'h-full w-full',
}: {
  className?: string;
}): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 100 128"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="dev-card-stack-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3B5074" />
          <stop offset="100%" stopColor="#23324D" />
        </linearGradient>
      </defs>

      <rect width="100" height="128" fill="url(#dev-card-stack-grad)" />
      {/* Subtle geometric sunburst lines */}
      <circle cx="50" cy="54" r="35" fill="#F6D88C" opacity="0.14" />
      <circle cx="50" cy="54" r="28" fill="none" stroke="#EBC46A" strokeWidth="1.5" opacity="0.35" />

      {/* Golden shield & star emblem */}
      <path
        d="M50 22 L72 30 L70 55 C69 68 59 78 50 82 C41 78 31 68 30 55 L28 30 Z"
        fill="#E5B749"
        stroke="#6B470C"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M50 28 L66 34 L64.5 54 C63.5 64 56.5 71 50 75 C43.5 71 36.5 64 35.5 54 L34 34 Z"
        fill="#F6D88C"
      />
      <polygon
        points="50,36 53.6,45.5 63.5,46 55.8,52.3 58.3,62 50,56.5 41.7,62 44.2,52.3 36.5,46 46.4,45.5"
        fill="#B57416"
      />
    </svg>
  );
}
