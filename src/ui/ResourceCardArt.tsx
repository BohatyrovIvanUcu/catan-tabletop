import React from 'react';
import type { DevCardType, ResourceType } from '../engine/types.ts';

interface ResourceVisualTheme {
  bgFrom: string;
  bgMid: string;
  bgTo: string;
  border: string;
  badgeBg: string;
  frameStroke: string;
}

export const RESOURCE_VISUAL_THEMES: Record<ResourceType, ResourceVisualTheme> = {
  lumber: {
    bgFrom: '#347A51',
    bgMid: '#28603F',
    bgTo: '#1A422A',
    border: '#173A25',
    badgeBg: '#2A6341',
    frameStroke: '#B7E1C4',
  },
  brick: {
    bgFrom: '#D4663E',
    bgMid: '#B84E2A',
    bgTo: '#8C3518',
    border: '#722B13',
    badgeBg: '#B85230',
    frameStroke: '#F9CCB8',
  },
  wool: {
    bgFrom: '#8AC954',
    bgMid: '#6CA839',
    bgTo: '#4C7F23',
    border: '#3E691B',
    badgeBg: '#6EA83C',
    frameStroke: '#E3F7CC',
  },
  grain: {
    bgFrom: '#F1C142',
    bgMid: '#D89E22',
    bgTo: '#AE730F',
    border: '#8E5B0A',
    badgeBg: '#D89F24',
    frameStroke: '#FFF1C2',
  },
  ore: {
    bgFrom: '#778699',
    bgMid: '#5A6778',
    bgTo: '#3D4756',
    border: '#2E3642',
    badgeBg: '#5C6978',
    frameStroke: '#DCE4EE',
  },
};

function LumberEmblem(): React.JSX.Element {
  return (
    <g>
      {/* Layered sunlit spruce behind stacked logs */}
      <g opacity="0.52">
        <path d="M50 10 L65 32 L58 32 L71 50 L62 50 L75 66 L25 66 L38 50 L29 50 L42 32 L35 32 Z" fill="#173D26" />
        <path d="M50 10 L58 32 L50 32 Z" fill="#4CA46B" opacity="0.45" />
        <path d="M50 24 L62 50 L50 50 Z" fill="#4CA46B" opacity="0.35" />
      </g>

      {/* Ground shadow under timber stack */}
      <ellipse cx="50" cy="76" rx="34" ry="6" fill="#0E2918" opacity="0.4" />

      {/* Bottom row of 3 cedar logs with bark ridges & concentric grain rings */}
      {[
        { x: 18, cx: 26, bark: '#7D4B24', end: '#DFB47E' },
        { x: 37, cx: 45, bark: '#91572B', end: '#E7C08D' },
        { x: 56, cx: 64, bark: '#7D4B24', end: '#DFB47E' },
      ].map((log) => (
        <g key={log.x}>
          <rect x={log.x} y="56" width="24" height="16" rx="8" fill={log.bark} stroke="#44250E" strokeWidth="2.4" />
          <line x1={log.x + 12} y1="60" x2={log.x + 21} y2="60" stroke="#B67A45" strokeWidth="1.5" strokeLinecap="round" opacity="0.65" />
          <line x1={log.x + 13} y1="67" x2={log.x + 20} y2="67" stroke="#4D2B12" strokeWidth="1.3" strokeLinecap="round" opacity="0.55" />
          <circle cx={log.cx} cy="64" r="6.6" fill={log.end} stroke="#44250E" strokeWidth="2" />
          <circle cx={log.cx} cy="64" r="4" fill="none" stroke="#B67C46" strokeWidth="1.1" />
          <circle cx={log.cx} cy="64" r="1.7" fill="#9E6230" />
        </g>
      ))}

      {/* Middle row of 2 logs */}
      {[
        { x: 27, cx: 35, bark: '#9E6131', end: '#ECC99A' },
        { x: 46, cx: 54, bark: '#8E5528', end: '#E4BC89' },
      ].map((log) => (
        <g key={log.x}>
          <rect x={log.x} y="43" width="24" height="16" rx="8" fill={log.bark} stroke="#44250E" strokeWidth="2.4" />
          <line x1={log.x + 12} y1="47" x2={log.x + 21} y2="47" stroke="#C58852" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
          <circle cx={log.cx} cy="51" r="6.6" fill={log.end} stroke="#44250E" strokeWidth="2" />
          <circle cx={log.cx} cy="51" r="4" fill="none" stroke="#B67C46" strokeWidth="1.1" />
          <circle cx={log.cx} cy="51" r="1.7" fill="#9E6230" />
        </g>
      ))}

      {/* Top sunlit log */}
      <g>
        <rect x="37" y="30" width="24" height="16" rx="8" fill="#B06F39" stroke="#44250E" strokeWidth="2.4" />
        <line x1="49" y1="34" x2="58" y2="34" stroke="#D9A06B" strokeWidth="1.7" strokeLinecap="round" opacity="0.8" />
        <circle cx="45" cy="38" r="6.6" fill="#F3D6AB" stroke="#44250E" strokeWidth="2" />
        <circle cx="45" cy="38" r="4" fill="none" stroke="#BA814A" strokeWidth="1.1" />
        <circle cx="45" cy="38" r="1.7" fill="#9E6230" />
      </g>

      {/* Coiled hemp rope binding the timber bundle */}
      <path d="M56 32 C61 42 63 54 60 71" fill="none" stroke="#E8C98F" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M56 32 C61 42 63 54 60 71" fill="none" stroke="#6E471E" strokeWidth="1.2" strokeDasharray="3 3" />

      {/* Tiny green pine sprig accent at bottom left */}
      <g transform="translate(17, 70) rotate(-18)">
        <path d="M0 4 Q6 -2 12 2 Q6 6 0 4 Z" fill="#7FD17A" stroke="#1E4B2B" strokeWidth="1.4" />
        <path d="M3 3 Q9 -4 14 -1" fill="none" stroke="#A6E69D" strokeWidth="1.2" strokeLinecap="round" />
      </g>
    </g>
  );
}

function BrickEmblem(): React.JSX.Element {
  return (
    <g>
      {/* Ground shadow */}
      <ellipse cx="50" cy="77" rx="34" ry="6" fill="#591C09" opacity="0.38" />

      {/* Bottom row — 3D extruded terracotta bricks */}
      <g>
        {/* Left brick */}
        <polygon points="15,58 22,52 48,52 41,58" fill="#F4A076" stroke="#63210E" strokeWidth="2" strokeLinejoin="round" />
        <rect x="15" y="58" width="26" height="15" rx="2" fill="#D96B42" stroke="#63210E" strokeWidth="2.2" />
        <polygon points="41,58 48,52 48,67 41,73" fill="#A64222" stroke="#63210E" strokeWidth="2" strokeLinejoin="round" />
        <line x1="19" y1="62" x2="36" y2="62" stroke="#F4A580" strokeWidth="2" strokeLinecap="round" opacity="0.55" />

        {/* Right brick */}
        <polygon points="51,58 58,52 84,52 77,58" fill="#EF976D" stroke="#63210E" strokeWidth="2" strokeLinejoin="round" />
        <rect x="51" y="58" width="26" height="15" rx="2" fill="#CE6139" stroke="#63210E" strokeWidth="2.2" />
        <polygon points="77,58 84,52 84,67 77,73" fill="#9B3C1D" stroke="#63210E" strokeWidth="2" strokeLinejoin="round" />
        <line x1="55" y1="62" x2="72" y2="62" stroke="#F09E77" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
      </g>

      {/* Middle offset row */}
      <g>
        <polygon points="24,44 31,38 57,38 50,44" fill="#F7AB83" stroke="#63210E" strokeWidth="2" strokeLinejoin="round" />
        <rect x="24" y="44" width="26" height="14" rx="2" fill="#E3754A" stroke="#63210E" strokeWidth="2.2" />
        <polygon points="50,44 57,38 57,52 50,58" fill="#B24A27" stroke="#63210E" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="31" cy="51" r="1.2" fill="#8C3317" opacity="0.5" />
        <circle cx="43" cy="49" r="1.1" fill="#8C3317" opacity="0.45" />

        <polygon points="56,44 63,38 80,38 73,44" fill="#F29E74" stroke="#63210E" strokeWidth="2" strokeLinejoin="round" />
        <rect x="56" y="44" width="17" height="14" rx="2" fill="#D56940" stroke="#63210E" strokeWidth="2.2" />
        <polygon points="73,44 80,38 80,52 73,58" fill="#9F3F1F" stroke="#63210E" strokeWidth="2" strokeLinejoin="round" />
      </g>

      {/* Top sunlit brick with sculpted clay indent ("frog") */}
      <g>
        <polygon points="33,30 41,23 68,23 60,30" fill="#FAB893" stroke="#63210E" strokeWidth="2" strokeLinejoin="round" />
        <polygon points="41,26.5 45,24.5 60,24.5 56,26.5" fill="#D86F45" opacity="0.55" />
        <rect x="33" y="30" width="27" height="14" rx="2" fill="#EC8155" stroke="#63210E" strokeWidth="2.2" />
        <polygon points="60,30 68,23 68,37 60,44" fill="#BA502B" stroke="#63210E" strokeWidth="2" strokeLinejoin="round" />
        <line x1="37" y1="34" x2="55" y2="34" stroke="#FBC7A9" strokeWidth="2.2" strokeLinecap="round" opacity="0.72" />
        <circle cx="48" cy="39" r="1.1" fill="#9A3B1C" opacity="0.45" />
      </g>
    </g>
  );
}

function WoolEmblem(): React.JSX.Element {
  return (
    <g>
      {/* Subtle rustic pasture fence behind sheep */}
      <g opacity="0.34" stroke="#365918" strokeWidth="2.4" strokeLinecap="round">
        <line x1="16" y1="54" x2="84" y2="54" />
        <line x1="16" y1="64" x2="84" y2="64" />
        <line x1="22" y1="48" x2="22" y2="70" />
        <line x1="78" y1="48" x2="78" y2="70" />
      </g>

      {/* Soft grass shadow */}
      <ellipse cx="52" cy="76" rx="27" ry="5.5" fill="#2A5311" opacity="0.35" />

      {/* Legs with little hooves */}
      <g>
        <rect x="44" y="61" width="5.5" height="13.5" rx="2.4" fill="#29201A" />
        <rect x="64" y="61" width="5.5" height="13.5" rx="2.4" fill="#29201A" />
        <rect x="38" y="60" width="6" height="15" rx="2.6" fill="#3E322A" />
        <rect x="57" y="60" width="6" height="15" rx="2.6" fill="#3E322A" />
        <rect x="38" y="72" width="6" height="3.2" rx="1.2" fill="#1F1813" />
        <rect x="57" y="72" width="6" height="3.2" rx="1.2" fill="#1F1813" />
      </g>

      {/* Fluffy wool body outline */}
      <g fill="#FFFDF7" stroke="#3A5B1E" strokeWidth="2.5">
        <circle cx="40" cy="48" r="13.5" />
        <circle cx="53" cy="39" r="15" />
        <circle cx="67" cy="46" r="13" />
        <circle cx="71" cy="56" r="10.5" />
        <circle cx="47" cy="57" r="12.5" />
        <circle cx="60" cy="58" r="12" />
      </g>
      {/* Inner soft cream fill + warm sunlit curls & underside shadow */}
      <ellipse cx="55" cy="50" rx="21" ry="15" fill="#FFFDF7" />
      <circle cx="53" cy="39" r="12.5" fill="#FFFDF7" />
      <path d="M38 58 Q54 67 71 57 Q64 66 47 65 Z" fill="#E9E1CF" opacity="0.7" />
      {/* Wool swirl detail arcs */}
      <path d="M46 43 A5 5 0 0 1 55 43" fill="none" stroke="#DED4BE" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M58 48 A5.5 5.5 0 0 1 67 51" fill="none" stroke="#DED4BE" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M45 53 A4.5 4.5 0 0 1 53 55" fill="none" stroke="#DED4BE" strokeWidth="1.7" strokeLinecap="round" />
      {/* Little fluffy tail */}
      <circle cx="78" cy="51" r="4.5" fill="#FFFDF7" stroke="#3A5B1E" strokeWidth="2" />

      {/* Expressive dark sheep head, floppy ear & crown puff */}
      <ellipse cx="29" cy="48" rx="10.5" ry="9" transform="rotate(-14 29 48)" fill="#382E26" stroke="#1E1712" strokeWidth="1.8" />
      <ellipse cx="24" cy="52" rx="4.2" ry="2.6" transform="rotate(-10 24 52)" fill="#524339" opacity="0.65" />
      <ellipse cx="37" cy="44" rx="5.5" ry="3.1" transform="rotate(-32 37 44)" fill="#4A3C32" stroke="#1E1712" strokeWidth="1.5" />
      <circle cx="27" cy="46.2" r="2.1" fill="#FFFDF7" />
      <circle cx="26.5" cy="46.2" r="1.0" fill="#1C1612" />
      <circle cx="34.5" cy="40" r="5.5" fill="#FFFDF7" stroke="#3A5B1E" strokeWidth="2" />
      <circle cx="30" cy="41" r="3.6" fill="#FFFDF7" />

      {/* Tiny meadow daisy accents */}
      <g>
        <circle cx="23" cy="73" r="2.5" fill="#FFFBF0" />
        <circle cx="23" cy="73" r="1" fill="#E8B73B" />
        <circle cx="77" cy="72" r="2.2" fill="#FFFBF0" />
        <circle cx="77" cy="72" r="0.9" fill="#E8B73B" />
      </g>
    </g>
  );
}

function GrainEmblem(): React.JSX.Element {
  return (
    <g>
      {/* Ground shadow under sheaf */}
      <ellipse cx="50" cy="79" rx="22" ry="4.5" fill="#704505" opacity="0.32" />

      {/* Delicate golden wheat awns (whiskers) fanning from top */}
      <g stroke="#FFF1B8" strokeWidth="1.4" strokeLinecap="round" opacity="0.8">
        <line x1="50" y1="14" x2="50" y2="5" />
        <line x1="45" y1="18" x2="39" y2="8" />
        <line x1="55" y1="18" x2="61" y2="8" />
        <line x1="31" y1="27" x2="23" y2="17" />
        <line x1="69" y1="27" x2="77" y2="17" />
      </g>

      {/* Graceful arched stems & leaf blades */}
      <g stroke="#7A4B06" strokeWidth="2.6" strokeLinecap="round" fill="none">
        <path d="M50 78 L50 18" />
        <path d="M48 77 C45 60 36 46 29 28" />
        <path d="M52 77 C55 60 64 46 71 28" />
      </g>
      {/* Sweeping harvest leaf blades */}
      <path d="M47 64 Q30 60 22 48 Q34 52 46 58 Z" fill="#D59A22" stroke="#7A4B06" strokeWidth="1.8" />
      <path d="M53 64 Q70 60 78 48 Q66 52 54 58 Z" fill="#D59A22" stroke="#7A4B06" strokeWidth="1.8" />

      {/* Side wheat heads */}
      <g fill="#FCE17E" stroke="#855207" strokeWidth="1.9">
        <ellipse cx="29" cy="31" rx="4.5" ry="7.8" transform="rotate(-34 29 31)" />
        <ellipse cx="33" cy="41" rx="4.6" ry="7.8" transform="rotate(-30 33 41)" />
        <ellipse cx="37" cy="51" rx="4.4" ry="7.4" transform="rotate(-24 37 51)" />
        <ellipse cx="71" cy="31" rx="4.5" ry="7.8" transform="rotate(34 71 31)" />
        <ellipse cx="67" cy="41" rx="4.6" ry="7.8" transform="rotate(30 67 41)" />
        <ellipse cx="63" cy="51" rx="4.4" ry="7.4" transform="rotate(24 63 51)" />
      </g>

      {/* Central plump golden wheat ear with bright highlight ridge */}
      <g>
        {[22, 32, 42, 52].map((y) => (
          <React.Fragment key={y}>
            <ellipse cx="42.5" cy={y} rx="5.5" ry="9" transform={`rotate(-28 42.5 ${y})`} fill="#FFF3B8" stroke="#855207" strokeWidth="2.1" />
            <ellipse cx="57.5" cy={y} rx="5.5" ry="9" transform={`rotate(28 57.5 ${y})`} fill="#F9DC78" stroke="#855207" strokeWidth="2.1" />
            <ellipse cx="41.5" cy={y - 1.5} rx="2" ry="4" transform={`rotate(-28 41.5 ${y - 1.5})`} fill="#FFFFFF" opacity="0.55" />
          </React.Fragment>
        ))}
        <ellipse cx="50" cy="16" rx="5.2" ry="8.8" fill="#FFF6C8" stroke="#855207" strokeWidth="2.1" />
      </g>

      {/* Crimson woven tie ribbon with trailing ends */}
      <path d="M44 65 L37 76 L43 74 L47 67 Z" fill="#AD352D" stroke="#5E1914" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M56 65 L63 76 L57 74 L53 67 Z" fill="#C8433A" stroke="#5E1914" strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="39" y="61" width="22" height="6.5" rx="3.2" fill="#D44C42" stroke="#5E1914" strokeWidth="2" />
      <line x1="42" y1="63.3" x2="58" y2="63.3" stroke="#F69B92" strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
    </g>
  );
}

function OreEmblem(): React.JSX.Element {
  return (
    <g>
      {/* Ground shadow */}
      <ellipse cx="50" cy="76" rx="34" ry="5.5" fill="#1B212A" opacity="0.42" />

      {/* Back secondary crystal peak */}
      <polygon
        points="54,64 68,26 83,44 82,66"
        fill="#7E8C9E"
        stroke="#222B36"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <polygon points="68,26 75,45 64,49 60,39" fill="#C9D5E3" opacity="0.85" />

      {/* Main sculpted faceted ore boulder */}
      <polygon
        points="16,67 27,36 49,21 69,37 77,67 54,76 28,74"
        fill="#9CA9B8"
        stroke="#202833"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* Bright top-left sunlit facet */}
      <polygon
        points="27,36 49,21 53,46 31,53"
        fill="#E1E8F0"
        stroke="#202833"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Mid right cool facet */}
      <polygon
        points="49,21 69,37 63,58 53,46"
        fill="#8996A7"
        stroke="#202833"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Deep shadowed lower-left facet */}
      <polygon
        points="16,67 31,53 53,46 47,74 28,74"
        fill="#697687"
        stroke="#202833"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Deep shadowed lower-right facet */}
      <polygon
        points="53,46 63,58 77,67 54,76 47,74"
        fill="#535F6F"
        stroke="#202833"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Embedded metallic silver & warm pyrite ore veins */}
      <polygon points="41,30 49,26 48,38 38,40" fill="#FFFFFF" opacity="0.85" />
      <polygon points="56,47 64,43 62,53 54,54" fill="#F0CE78" stroke="#7A5A17" strokeWidth="1.3" strokeLinejoin="round" />
      <polygon points="33,57 42,54 40,63 31,64" fill="#CBD6E3" stroke="#394452" strokeWidth="1.2" strokeLinejoin="round" />

      {/* Scattered small ore nuggets */}
      <polygon points="15,74 20,70 25,74 21,77" fill="#9AA7B8" stroke="#222B36" strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="75,72 81,69 86,73 80,76" fill="#7D8B9D" stroke="#222B36" strokeWidth="1.6" strokeLinejoin="round" />

      {/* Crisp 4-point mineral sparkle glints */}
      <path d="M47 13 L48.5 17.5 L53 19 L48.5 20.5 L47 25 L45.5 20.5 L41 19 L45.5 17.5 Z" fill="#FFFFFF" opacity="0.92" />
      <path d="M76 28 L77 31 L80 32 L77 33 L76 36 L75 33 L72 32 L75 31 Z" fill="#FFF3C8" opacity="0.85" />
    </g>
  );
}

function ResourcePattern({ resource }: { resource: ResourceType }): React.JSX.Element {
  switch (resource) {
    case 'lumber':
      return (
        <g>
          {/* Warm forest sunrays */}
          <polygon points="0,0 44,0 18,128 0,128" fill="#A9E2B6" opacity="0.09" />
          <polygon points="54,0 82,0 48,128 24,128" fill="#A9E2B6" opacity="0.06" />
          {/* Distant evergreen tree line */}
          <g opacity="0.18" fill="#0A2112">
            <path d="M-8 106 L16 58 L40 106 Z" />
            <path d="M60 108 L86 52 L112 108 Z" />
          </g>
        </g>
      );
    case 'brick':
      return (
        <g>
          {/* Running-bond subtle clay wall lines */}
          <g opacity="0.16" stroke="#5A1A07" strokeWidth="1.8" fill="none">
            <line x1="0" y1="22" x2="100" y2="22" />
            <line x1="0" y1="44" x2="100" y2="44" />
            <line x1="0" y1="66" x2="100" y2="66" />
            <line x1="0" y1="88" x2="100" y2="88" />
            <line x1="30" y1="0" x2="30" y2="22" />
            <line x1="72" y1="0" x2="72" y2="22" />
            <line x1="14" y1="22" x2="14" y2="44" />
            <line x1="56" y1="22" x2="56" y2="44" />
            <line x1="36" y1="44" x2="36" y2="66" />
            <line x1="78" y1="44" x2="78" y2="66" />
            <line x1="18" y1="66" x2="18" y2="88" />
            <line x1="60" y1="66" x2="60" y2="88" />
          </g>
        </g>
      );
    case 'wool':
      return (
        <g>
          {/* Soft sunlit clouds & rolling green hills */}
          <ellipse cx="26" cy="24" rx="24" ry="8" fill="#FFFDF5" opacity="0.12" />
          <ellipse cx="78" cy="18" rx="20" ry="7" fill="#FFFDF5" opacity="0.1" />
          <ellipse cx="20" cy="98" rx="52" ry="26" fill="#2A5311" opacity="0.2" />
          <ellipse cx="82" cy="102" rx="48" ry="24" fill="#244A0E" opacity="0.18" />
        </g>
      );
    case 'grain':
      return (
        <g>
          {/* Radiant golden sunbeams + harvest field furrows */}
          <polygon points="50,48 0,0 26,0" fill="#FFF7CC" opacity="0.14" />
          <polygon points="50,48 74,0 100,0" fill="#FFF7CC" opacity="0.14" />
          <g opacity="0.18" stroke="#7A4C07" strokeWidth="2.6" fill="none">
            <path d="M-8 92 Q50 74 108 92" />
            <path d="M-8 106 Q50 88 108 106" />
            <path d="M-8 120 Q50 102 108 120" />
          </g>
        </g>
      );
    case 'ore':
      return (
        <g>
          {/* Distant alpine mountain ridge with snow tips */}
          <g opacity="0.22">
            <polygon points="-6,110 26,48 56,110" fill="#18202B" />
            <polygon points="40,110 76,38 112,110" fill="#141B24" />
            <polygon points="76,38 69,51 77,49 84,52" fill="#EEF4FA" opacity="0.6" />
          </g>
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
 * Artisanal, richly detailed yet instantly readable Catan-style SVG resource card.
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
  const glowId = `res-card-glow-${resource}`;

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
          <stop offset="52%" stopColor={theme.bgMid} />
          <stop offset="100%" stopColor={theme.bgTo} />
        </linearGradient>
        <radialGradient id={glowId} cx="50%" cy="42%" r="45%">
          <stop offset="0%" stopColor="#FFFDF5" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#FFFDF5" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="100" height="128" fill={`url(#${gradId})`} />
      <ResourcePattern resource={resource} />

      {/* Warm spotlight behind focal emblem */}
      <rect width="100" height="128" fill={`url(#${glowId})`} />

      {/* Fine artisanal inner card frame with tiny corner ornaments */}
      <rect
        x="5.5"
        y="5.5"
        width="89"
        height="117"
        rx="7"
        fill="none"
        stroke={theme.frameStroke}
        strokeWidth="1.15"
        opacity="0.34"
      />
      <circle cx="11" cy="11" r="1.4" fill={theme.frameStroke} opacity="0.45" />
      <circle cx="89" cy="11" r="1.4" fill={theme.frameStroke} opacity="0.45" />

      {/* Centered richly detailed emblem */}
      <g transform="translate(7, 8) scale(0.86)">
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
      <ResourceEmblemSvg resource={resource} className="h-[90%] w-[90%]" />
    </span>
  );
}

/**
 * Richly detailed royal golden heraldic face for the Development Card stack.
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
          <stop offset="0%" stopColor="#415A82" />
          <stop offset="55%" stopColor="#2E4263" />
          <stop offset="100%" stopColor="#1D2A42" />
        </linearGradient>
        <radialGradient id="dev-card-glow" cx="50%" cy="42%" r="44%">
          <stop offset="0%" stopColor="#FCE094" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#FCE094" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="100" height="128" fill="url(#dev-card-stack-grad)" />
      <rect width="100" height="128" fill="url(#dev-card-glow)" />

      {/* Ornate celestial sunburst rays & dotted ring */}
      <g stroke="#F2CA6E" opacity="0.22" strokeWidth="1.2">
        <line x1="50" y1="12" x2="50" y2="96" />
        <line x1="12" y1="54" x2="88" y2="54" />
        <line x1="22" y1="26" x2="78" y2="82" />
        <line x1="78" y1="26" x2="22" y2="82" />
      </g>
      <circle cx="50" cy="54" r="32" fill="none" stroke="#F2CA6E" strokeWidth="1.2" strokeDasharray="3 4" opacity="0.38" />

      {/* Fine gilded inner border */}
      <rect
        x="5.5"
        y="5.5"
        width="89"
        height="117"
        rx="7"
        fill="none"
        stroke="#F3CF7A"
        strokeWidth="1.2"
        opacity="0.38"
      />
      <circle cx="11" cy="11" r="1.5" fill="#F3CF7A" opacity="0.55" />
      <circle cx="89" cy="11" r="1.5" fill="#F3CF7A" opacity="0.55" />

      {/* Subtle golden laurel accents flanking the shield */}
      <g fill="#E5B749" opacity="0.72">
        <ellipse cx="22" cy="58" rx="4.5" ry="2.2" transform="rotate(-35 22 58)" />
        <ellipse cx="24" cy="48" rx="4.5" ry="2.2" transform="rotate(-18 24 48)" />
        <ellipse cx="26" cy="67" rx="4.5" ry="2.2" transform="rotate(-50 26 67)" />
        <ellipse cx="78" cy="58" rx="4.5" ry="2.2" transform="rotate(35 78 58)" />
        <ellipse cx="76" cy="48" rx="4.5" ry="2.2" transform="rotate(18 76 48)" />
        <ellipse cx="74" cy="67" rx="4.5" ry="2.2" transform="rotate(50 74 67)" />
      </g>

      {/* Layered golden heraldic shield + faceted compass star */}
      <path
        d="M50 21 L73 29 L71 55 C70 69 59.5 79 50 84 C40.5 79 30 69 29 55 L27 29 Z"
        fill="#DDA633"
        stroke="#5E3C08"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path
        d="M50 26.5 L67.5 32.8 L66 54 C65 65 56.5 73 50 77.5 C43.5 73 35 65 34 54 L32.5 32.8 Z"
        fill="#F8DC8E"
      />
      {/* Left/right shield split sheen */}
      <path
        d="M50 26.5 L67.5 32.8 L66 54 C65 65 56.5 73 50 77.5 Z"
        fill="#E9BC52"
        opacity="0.5"
      />
      {/* Faceted compass star */}
      <polygon
        points="50,34 54,45.5 65.5,47 56.5,54 59.5,65 50,58.5 40.5,65 43.5,54 34.5,47 46,45.5"
        fill="#9F600D"
      />
      <polygon
        points="50,37.5 52.8,46.2 61.5,47.2 54.8,52.6 56.8,60.8 50,56 43.2,60.8 45.2,52.6 38.5,47.2 47.2,46.2"
        fill="#FFF3C2"
      />
    </svg>
  );
}

const DEV_CARD_THEMES: Record<
  DevCardType,
  { bgFrom: string; bgTo: string; frame: string }
> = {
  knight: { bgFrom: '#94302B', bgTo: '#4E1517', frame: '#F7C99B' },
  victory_point: { bgFrom: '#3B588C', bgTo: '#1A2742', frame: '#FCE094' },
  road_building: { bgFrom: '#3E8251', bgTo: '#1D4428', frame: '#D5F0CA' },
  year_of_plenty: { bgFrom: '#D69727', bgTo: '#7A4B08', frame: '#FFF1B8' },
  monopoly: { bgFrom: '#764186', bgTo: '#391A45', frame: '#F0D4FA' },
};

/**
 * Artisanal inline SVG artwork for all 5 Development Card types — instant, crisp, never breaks.
 */
export function DevCardFace({
  type,
  className = 'h-full w-full',
}: {
  type: DevCardType;
  className?: string;
}): React.JSX.Element {
  const theme = DEV_CARD_THEMES[type];
  const gradId = `dev-face-grad-${type}`;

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
      <circle cx="50" cy="58" r="38" fill="#FFFDF5" opacity="0.12" />
      <rect
        x="5.5"
        y="5.5"
        width="89"
        height="117"
        rx="7"
        fill="none"
        stroke={theme.frame}
        strokeWidth="1.4"
        opacity="0.48"
      />

      {type === 'knight' && (
        <g>
          {/* Crossed sword blade behind helm */}
          <line x1="22" y1="96" x2="78" y2="30" stroke="#DCE5F0" strokeWidth="5.5" strokeLinecap="round" />
          <line x1="22" y1="96" x2="78" y2="30" stroke="#4D5A6B" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="25" y1="78" x2="40" y2="91" stroke="#E5B749" strokeWidth="4.5" strokeLinecap="round" />
          {/* Crimson plume */}
          <path d="M50 22 C64 14 78 24 76 42 C68 35 61 36 52 38 Z" fill="#E34B40" stroke="#5E1511" strokeWidth="2.2" />
          {/* Steel knight helmet */}
          <path
            d="M31 54 C31 35 40 28 50 28 C60 28 69 35 69 54 L67 84 L50 94 L33 84 Z"
            fill="#C7D2DE"
            stroke="#27313D"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path d="M50 28 C60 28 69 35 69 54 L67 84 L50 94 Z" fill="#95A4B5" opacity="0.55" />
          {/* Visor slit & breathing slots */}
          <path d="M36 56 L64 56 L61 63 L39 63 Z" fill="#232B35" />
          <line x1="50" y1="42" x2="50" y2="90" stroke="#E5B749" strokeWidth="2.6" strokeLinecap="round" />
          <line x1="40" y1="72" x2="46" y2="75" stroke="#27313D" strokeWidth="2" strokeLinecap="round" />
          <line x1="60" y1="72" x2="54" y2="75" stroke="#27313D" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {type === 'victory_point' && (
        <g>
          {/* Golden laurel wreath */}
          <g fill="#E8BA4A" stroke="#6E470A" strokeWidth="1.2">
            <ellipse cx="22" cy="72" rx="6" ry="3" transform="rotate(-35 22 72)" />
            <ellipse cx="20" cy="58" rx="6" ry="3" transform="rotate(-15 20 58)" />
            <ellipse cx="25" cy="45" rx="6" ry="3" transform="rotate(15 25 45)" />
            <ellipse cx="78" cy="72" rx="6" ry="3" transform="rotate(35 78 72)" />
            <ellipse cx="80" cy="58" rx="6" ry="3" transform="rotate(15 80 58)" />
            <ellipse cx="75" cy="45" rx="6" ry="3" transform="rotate(-15 75 45)" />
          </g>
          {/* Radiant star above citadel */}
          <polygon
            points="50,15 53,24 62,25 55,31 57,40 50,35 43,40 45,31 38,25 47,24"
            fill="#FFE68A"
            stroke="#8C590C"
            strokeWidth="1.6"
          />
          {/* Sunlit stone cathedral / tower */}
          <rect x="33" y="58" width="34" height="36" rx="2" fill="#F2E6CE" stroke="#4D3D2C" strokeWidth="2.4" />
          <polygon points="30,58 50,40 70,58" fill="#D45746" stroke="#5A1C15" strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="44" y="72" width="12" height="22" rx="6" fill="#5A3C22" />
          <circle cx="50" cy="63" r="4" fill="#F5C953" stroke="#5A3C22" strokeWidth="1.4" />
        </g>
      )}

      {type === 'road_building' && (
        <g>
          {/* Rolling sunlit green hills */}
          <ellipse cx="24" cy="98" rx="46" ry="32" fill="#2D6639" />
          <ellipse cx="78" cy="100" rx="46" ry="32" fill="#255730" />
          {/* Twin branching cobblestone roads */}
          <path
            d="M44 108 C45 84 36 68 20 46"
            fill="none"
            stroke="#593C22"
            strokeWidth="15"
            strokeLinecap="round"
          />
          <path
            d="M44 108 C45 84 36 68 20 46"
            fill="none"
            stroke="#E7CFA3"
            strokeWidth="10.5"
            strokeLinecap="round"
          />
          <path
            d="M54 108 C54 80 65 62 82 38"
            fill="none"
            stroke="#593C22"
            strokeWidth="15"
            strokeLinecap="round"
          />
          <path
            d="M54 108 C54 80 65 62 82 38"
            fill="none"
            stroke="#F3DFB8"
            strokeWidth="10.5"
            strokeLinecap="round"
          />
          {/* Dashed paving stones along both roads */}
          <path d="M44 105 C45 84 36 68 22 48" fill="none" stroke="#9B7549" strokeWidth="2" strokeDasharray="4 5" />
          <path d="M54 105 C54 80 65 62 80 41" fill="none" stroke="#9B7549" strokeWidth="2" strokeDasharray="4 5" />
          {/* Wooden road signpost at fork */}
          <rect x="47.5" y="25" width="5" height="36" rx="1.5" fill="#7D4C25" stroke="#3D220D" strokeWidth="1.6" />
          <polygon points="31,30 64,30 70,36 64,42 31,42" fill="#E8B949" stroke="#5A370B" strokeWidth="1.8" strokeLinejoin="round" />
        </g>
      )}

      {type === 'year_of_plenty' && (
        <g>
          {/* Radiant golden harvest rays */}
          <circle cx="50" cy="60" r="28" fill="#FFE89C" opacity="0.22" />
          {/* Overflowing harvest resources: wheat, logs, ore, wool */}
          <g stroke="#5E390B" strokeWidth="2">
            <circle cx="38" cy="48" r="10" fill="#8AC954" />
            <circle cx="55" cy="42" r="11" fill="#F2C244" />
            <circle cx="67" cy="52" r="9.5" fill="#D4663E" />
            <polygon points="44,58 54,46 65,58 54,66" fill="#95A5B8" />
          </g>
          {/* Woven golden harvest bowl / horn */}
          <path
            d="M22 60 Q50 54 78 60 L71 90 Q50 98 29 90 Z"
            fill="#C98229"
            stroke="#593208"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path d="M26 69 Q50 74 74 69" fill="none" stroke="#F4CF7B" strokeWidth="2.2" />
          <path d="M29 79 Q50 84 71 79" fill="none" stroke="#8C5312" strokeWidth="2" />
          {/* Sparkle */}
          <path d="M50 18 L52 24 L58 26 L52 28 L50 34 L48 28 L42 26 L48 24 Z" fill="#FFF7D4" />
        </g>
      )}

      {type === 'monopoly' && (
        <g>
          {/* Golden balance scales */}
          <rect x="47" y="28" width="6" height="62" rx="2" fill="#F2C75C" stroke="#5E3B08" strokeWidth="2" />
          <ellipse cx="50" cy="92" rx="22" ry="6" fill="#DDA432" stroke="#5E3B08" strokeWidth="2.2" />
          <rect x="20" y="37" width="60" height="5" rx="2.5" fill="#F7D87C" stroke="#5E3B08" strokeWidth="1.8" />
          <circle cx="50" cy="39.5" r="5" fill="#FFEAA0" stroke="#5E3B08" strokeWidth="1.8" />
          {/* Hanging chains & pans */}
          <g stroke="#F2CA6E" strokeWidth="1.6">
            <line x1="25" y1="42" x2="18" y2="66" />
            <line x1="25" y1="42" x2="32" y2="66" />
            <line x1="75" y1="42" x2="68" y2="66" />
            <line x1="75" y1="42" x2="82" y2="66" />
          </g>
          <path d="M14 66 Q25 78 36 66 Z" fill="#E3AB37" stroke="#5E3B08" strokeWidth="2" />
          <path d="M64 66 Q75 78 86 66 Z" fill="#E3AB37" stroke="#5E3B08" strokeWidth="2" />
          {/* Coins heaped on pans */}
          <circle cx="25" cy="63" r="4.5" fill="#FFF0A6" stroke="#7A4C0B" strokeWidth="1.4" />
          <circle cx="72" cy="63" r="4.5" fill="#FFF0A6" stroke="#7A4C0B" strokeWidth="1.4" />
          <circle cx="78" cy="62" r="4" fill="#F7D26B" stroke="#7A4C0B" strokeWidth="1.4" />
        </g>
      )}
    </svg>
  );
}
