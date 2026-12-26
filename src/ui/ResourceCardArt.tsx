import React, { useId } from 'react';
import type { DevCardType, ResourceType, WonderId } from '../engine/types.ts';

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
  const uid = useId();
  const theme = RESOURCE_VISUAL_THEMES[resource];
  const gradId = `${uid}-res-grad`;
  const glowId = `${uid}-res-glow`;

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
  const uid = useId();
  const gradId = `${uid}-dev-stack-grad`;
  const glowId = `${uid}-dev-stack-glow`;

  return (
    <svg
      viewBox="0 0 100 128"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#415A82" />
          <stop offset="55%" stopColor="#2E4263" />
          <stop offset="100%" stopColor="#1D2A42" />
        </linearGradient>
        <radialGradient id={glowId} cx="50%" cy="42%" r="44%">
          <stop offset="0%" stopColor="#FCE094" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#FCE094" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="100" height="128" fill={`url(#${gradId})`} />
      <rect width="100" height="128" fill={`url(#${glowId})`} />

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
  { bgFrom: string; bgMid: string; bgTo: string; glow: string; frame: string }
> = {
  knight: {
    bgFrom: '#9E342D',
    bgMid: '#74211E',
    bgTo: '#451112',
    glow: '#FCE0B2',
    frame: '#F5CB8C',
  },
  victory_point: {
    bgFrom: '#426096',
    bgMid: '#2B4068',
    bgTo: '#182540',
    glow: '#FFE69E',
    frame: '#FCE094',
  },
  road_building: {
    bgFrom: '#438856',
    bgMid: '#2C623B',
    bgTo: '#193C23',
    glow: '#F2F9DA',
    frame: '#DDF3CF',
  },
  year_of_plenty: {
    bgFrom: '#DF9F2B',
    bgMid: '#B97917',
    bgTo: '#7A4909',
    glow: '#FFF4C8',
    frame: '#FFF1BE',
  },
  monopoly: {
    bgFrom: '#814894',
    bgMid: '#5B2E6B',
    bgTo: '#341640',
    glow: '#FCE4FA',
    frame: '#F3D8FC',
  },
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
  const uid = useId();
  const theme = DEV_CARD_THEMES[type];
  const gradId = `${uid}-dev-grad`;
  const glowId = `${uid}-dev-glow`;
  const vignetteId = `${uid}-dev-vignette`;
  const clipId = `${uid}-dev-clip`;
  const steelGradId = `${uid}-steel-grad`;
  const goldGradId = `${uid}-gold-grad`;
  const hornGradId = `${uid}-horn-grad`;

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
        <radialGradient id={glowId} cx="50%" cy="46%" r="45%">
          <stop offset="0%" stopColor={theme.glow} stopOpacity="0.32" />
          <stop offset="100%" stopColor={theme.glow} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={vignetteId} cx="50%" cy="50%" r="72%">
          <stop offset="55%" stopColor="#0D0806" stopOpacity="0" />
          <stop offset="100%" stopColor="#0D0806" stopOpacity="0.42" />
        </radialGradient>
        <clipPath id={clipId}>
          <rect width="100" height="128" />
        </clipPath>
        <linearGradient id={steelGradId} x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0%" stopColor="#EEF4FA" />
          <stop offset="48%" stopColor="#C1CFDE" />
          <stop offset="100%" stopColor="#7C8EA3" />
        </linearGradient>
        <linearGradient id={goldGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF0B0" />
          <stop offset="48%" stopColor="#E6B444" />
          <stop offset="100%" stopColor="#9E6A14" />
        </linearGradient>
        <linearGradient id={hornGradId} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#9C5613" />
          <stop offset="38%" stopColor="#D6922B" />
          <stop offset="72%" stopColor="#F2C864" />
          <stop offset="100%" stopColor="#A96419" />
        </linearGradient>
      </defs>

      {/* Clipped backdrop + card scene so nothing bleeds outside the card */}
      <g clipPath={`url(#${clipId})`}>
        <rect width="100" height="128" fill={`url(#${gradId})`} />
        <rect width="100" height="128" fill={`url(#${glowId})`} />

        {type === 'knight' && (
          <g>
            {/* Subtle heraldic sunburst & distant castle battlements */}
            <g stroke="#F8D296" opacity="0.16" strokeWidth="1.2">
              <line x1="50" y1="12" x2="50" y2="104" />
              <line x1="10" y1="56" x2="90" y2="56" />
              <line x1="18" y1="24" x2="82" y2="88" />
              <line x1="82" y1="24" x2="18" y2="88" />
            </g>
            <path
              d="M0 106 L0 86 L9 86 L9 91 L17 91 L17 86 L26 86 L26 95 L74 95 L74 86 L83 86 L83 91 L91 91 L91 86 L100 86 L100 106 Z"
              fill="#2E0B0C"
              opacity="0.34"
            />
            <circle cx="50" cy="57" r="31" fill="none" stroke="#F5CB8C" strokeWidth="1.1" strokeDasharray="3 4" opacity="0.3" />

            {/* Ground shadow */}
            <ellipse cx="50" cy="96" rx="28" ry="5.5" fill="#1F0607" opacity="0.52" />

            {/* Diagonal beveled broadsword behind helm */}
            <g>
              {/* Hilt & ruby pommel (bottom-left) */}
              <circle cx="19" cy="92" r="4.2" fill={`url(#${goldGradId})`} stroke="#4A2707" strokeWidth="1.6" />
              <circle cx="19" cy="92" r="1.9" fill="#C9332B" />
              <line x1="22" y1="88.5" x2="31" y2="79" stroke="#5E351A" strokeWidth="5.2" strokeLinecap="round" />
              <line x1="23.5" y1="87" x2="29.5" y2="80.5" stroke="#8C542A" strokeWidth="1.4" strokeDasharray="2 2.5" strokeLinecap="round" />
              {/* Blade */}
              <polygon
                points="31,79 34,76 77,26 82,22 79,29 36,81"
                fill={`url(#${steelGradId})`}
                stroke="#25303C"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              {/* Fuller ridge highlight */}
              <line x1="36" y1="76" x2="77" y2="27" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.7" />
              <line x1="38" y1="77" x2="75" y2="33" stroke="#5A6B7E" strokeWidth="1.1" opacity="0.65" />
              {/* Curved gilded crossguard */}
              <path
                d="M23 73 C27 76 32 82 39 87"
                fill="none"
                stroke="#5A3308"
                strokeWidth="6.2"
                strokeLinecap="round"
              />
              <path
                d="M23 73 C27 76 32 82 39 87"
                fill="none"
                stroke={`url(#${goldGradId})`}
                strokeWidth="3.8"
                strokeLinecap="round"
              />
            </g>

            {/* Flowing multi-layered crimson feathered plume */}
            <g>
              <path
                d="M49 26 C60 12 79 18 82 39 C76 34 70 34 64 38 C70 39 74 44 74 50 C66 43 58 41 50 42 Z"
                fill="#A6221D"
                stroke="#430B0A"
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <path
                d="M50 26 C61 15 76 21 77 35 C69 30 61 31 52 36 Z"
                fill="#E84E42"
              />
              <path
                d="M53 24 C62 19 71 23 74 30"
                fill="none"
                stroke="#FCA08E"
                strokeWidth="1.6"
                strokeLinecap="round"
                opacity="0.78"
              />
              {/* Golden plume socket */}
              <rect x="46.5" y="23" width="7" height="8" rx="2" fill={`url(#${goldGradId})`} stroke="#4A2B08" strokeWidth="1.6" />
            </g>

            {/* Sculpted steel close-helm & throat gorget */}
            <g>
              {/* Gorget collar */}
              <path
                d="M32 81 Q50 94 68 81 L71 91 Q50 101 29 91 Z"
                fill="#8F9FB2"
                stroke="#1F2833"
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <path d="M32 83 Q50 95 68 83" fill="none" stroke={`url(#${goldGradId})`} strokeWidth="2.1" />
              {/* Main helmet shell */}
              <path
                d="M30 56 C30 37 39 29 50 29 C61 29 70 37 70 56 L68 82 Q50 95 32 82 Z"
                fill={`url(#${steelGradId})`}
                stroke="#1F2833"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              {/* Shaded right bevel */}
              <path
                d="M50 29 C61 29 70 37 70 56 L68 82 Q58 88 50 88.5 Z"
                fill="#697A8E"
                opacity="0.45"
              />
              {/* Sunlit left brow specular highlight */}
              <path
                d="M35 48 C36 38 42 33 47 32.5"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.6"
                strokeLinecap="round"
                opacity="0.72"
              />
              {/* Gilded forehead band & center vertical crest */}
              <path d="M31 47 Q50 43 69 47" fill="none" stroke="#5E3908" strokeWidth="4.4" />
              <path d="M31 47 Q50 43 69 47" fill="none" stroke={`url(#${goldGradId})`} strokeWidth="2.6" />
              <line x1="50" y1="31" x2="50" y2="87" stroke="#5E3908" strokeWidth="4.2" strokeLinecap="round" />
              <line x1="50" y1="31" x2="50" y2="87" stroke={`url(#${goldGradId})`} strokeWidth="2.5" strokeLinecap="round" />
              {/* Recessed dark visor slit */}
              <path d="M34 55 L48 56.5 L48 62.5 L36.5 61.5 Z" fill="#1C232C" stroke="#4D5D70" strokeWidth="1" />
              <path d="M52 56.5 L66 55 L63.5 61.5 L52 62.5 Z" fill="#1C232C" stroke="#4D5D70" strokeWidth="1" />
              <line x1="36" y1="56.5" x2="46.5" y2="57.7" stroke="#8FA4BD" strokeWidth="1" opacity="0.55" />
              {/* Angled breathing vents */}
              <g stroke="#1F2833" strokeWidth="1.9" strokeLinecap="round">
                <line x1="38" y1="68" x2="45" y2="71.5" />
                <line x1="38" y1="73.5" x2="45" y2="77" />
                <line x1="62" y1="68" x2="55" y2="71.5" />
                <line x1="62" y1="73.5" x2="55" y2="77" />
              </g>
              {/* Brass rivets */}
              {[
                [35, 45.8],
                [65, 45.8],
                [34, 80.5],
                [66, 80.5],
                [50, 86.2],
              ].map(([cx, cy], idx) => (
                <circle key={idx} cx={cx} cy={cy} r="1.4" fill="#FFF0A8" stroke="#5A3608" strokeWidth="0.7" />
              ))}
            </g>

            {/* Steel sparkle glint */}
            <path
              d="M27 33 L28.4 37.5 L33 39 L28.4 40.5 L27 45 L25.6 40.5 L21 39 L25.6 37.5 Z"
              fill="#FFF8DF"
              opacity="0.92"
            />
          </g>
        )}

        {type === 'victory_point' && (
          <g>
            {/* Cathedral sunburst rays & dotted celestial ring */}
            <g stroke="#FCE094" opacity="0.2" strokeWidth="1.2">
              <line x1="50" y1="10" x2="50" y2="104" />
              <line x1="12" y1="44" x2="88" y2="44" />
              <line x1="20" y1="16" x2="80" y2="76" />
              <line x1="80" y1="16" x2="20" y2="76" />
            </g>
            <circle cx="50" cy="46" r="31" fill="none" stroke="#FCE094" strokeWidth="1.2" strokeDasharray="3 4" opacity="0.34" />

            {/* Ground shadow */}
            <ellipse cx="50" cy="96" rx="34" ry="5.8" fill="#0B1324" opacity="0.48" />

            {/* Symmetrical golden laurel wreath */}
            <g>
              {/* Left branch */}
              <path d="M48 93 C28 92 17 78 18 56 C18.5 46 22 39 26 34" fill="none" stroke="#8C590C" strokeWidth="2.2" strokeLinecap="round" />
              {[
                { x: 18, y: 69, r: -42 },
                { x: 16, y: 58, r: -20 },
                { x: 18, y: 47, r: 4 },
                { x: 24, y: 38, r: 28 },
                { x: 24, y: 78, r: -60 },
              ].map((leaf, i) => (
                <ellipse
                  key={`l-${i}`}
                  cx={leaf.x}
                  cy={leaf.y}
                  rx="6.2"
                  ry="3"
                  transform={`rotate(${leaf.r} ${leaf.x} ${leaf.y})`}
                  fill={`url(#${goldGradId})`}
                  stroke="#5E3907"
                  strokeWidth="1.2"
                />
              ))}
              {/* Right branch */}
              <path d="M52 93 C72 92 83 78 82 56 C81.5 46 78 39 74 34" fill="none" stroke="#8C590C" strokeWidth="2.2" strokeLinecap="round" />
              {[
                { x: 82, y: 69, r: 42 },
                { x: 84, y: 58, r: 20 },
                { x: 82, y: 47, r: -4 },
                { x: 76, y: 38, r: -28 },
                { x: 76, y: 78, r: 60 },
              ].map((leaf, i) => (
                <ellipse
                  key={`r-${i}`}
                  cx={leaf.x}
                  cy={leaf.y}
                  rx="6.2"
                  ry="3"
                  transform={`rotate(${leaf.r} ${leaf.x} ${leaf.y})`}
                  fill={`url(#${goldGradId})`}
                  stroke="#5E3907"
                  strokeWidth="1.2"
                />
              ))}
              {/* Crimson wreath tie ribbon */}
              <path d="M46 92 L41 100 L46 98 L49 94 Z" fill="#C93B32" stroke="#5E1511" strokeWidth="1.1" strokeLinejoin="round" />
              <path d="M54 92 L59 100 L54 98 L51 94 Z" fill="#A62B24" stroke="#5E1511" strokeWidth="1.1" strokeLinejoin="round" />
              <circle cx="50" cy="92.5" r="2.8" fill="#E34B40" stroke="#5E1511" strokeWidth="1.1" />
            </g>

            {/* Grand limestone citadel / cathedral */}
            <g>
              {/* Stepped marble plinth */}
              <rect x="23" y="90" width="54" height="4.5" rx="1" fill="#CFC0A3" stroke="#3F3122" strokeWidth="1.5" />
              <rect x="26" y="86.5" width="48" height="4" rx="1" fill="#EFE2C7" stroke="#3F3122" strokeWidth="1.4" />

              {/* Left & right flanking bell towers */}
              <rect x="26" y="54" width="12" height="33" fill="#EFE3CA" stroke="#3F3122" strokeWidth="1.8" />
              <polygon points="24,54 32,40 40,54" fill="#C9483B" stroke="#4D1712" strokeWidth="1.8" strokeLinejoin="round" />
              <line x1="32" y1="36" x2="32" y2="40" stroke="#E8BA4A" strokeWidth="1.8" strokeLinecap="round" />
              <circle cx="32" cy="35.5" r="1.4" fill="#FFF0A8" />
              <rect x="30" y="61" width="4" height="8" rx="2" fill="#3B2B1E" />

              <rect x="62" y="54" width="12" height="33" fill="#DAC9AA" stroke="#3F3122" strokeWidth="1.8" />
              <polygon points="60,54 68,40 76,54" fill="#A93429" stroke="#4D1712" strokeWidth="1.8" strokeLinejoin="round" />
              <line x1="68" y1="36" x2="68" y2="40" stroke="#E8BA4A" strokeWidth="1.8" strokeLinecap="round" />
              <circle cx="68" cy="35.5" r="1.4" fill="#FFF0A8" />
              <rect x="66" y="61" width="4" height="8" rx="2" fill="#3B2B1E" />

              {/* Central nave facade (sunlit left / shaded right) */}
              <rect x="36" y="52" width="28" height="35" fill="#F8EED8" stroke="#3F3122" strokeWidth="1.9" />
              <rect x="50" y="52" width="14" height="35" fill="#E3D3B3" opacity="0.65" />
              {/* Steep gabled crimson roof */}
              <polygon points="33,53 50,35 67,53" fill="#D95344" stroke="#4D1712" strokeWidth="2.1" strokeLinejoin="round" />
              <polygon points="50,35 67,53 50,53" fill="#A93429" opacity="0.45" />
              <line x1="36" y1="53" x2="64" y2="53" stroke="#E8BA4A" strokeWidth="1.6" />

              {/* Glowing stained-glass rose window */}
              <circle cx="50" cy="60.5" r="6.2" fill="#5A3C1E" stroke="#3F3122" strokeWidth="1.4" />
              <circle cx="50" cy="60.5" r="4.8" fill="#F7CE5B" />
              <g stroke="#8C590C" strokeWidth="0.9">
                <line x1="50" y1="55.7" x2="50" y2="65.3" />
                <line x1="45.2" y1="60.5" x2="54.8" y2="60.5" />
              </g>
              <circle cx="50" cy="60.5" r="1.8" fill="#E34B40" />

              {/* Arched oak portal with gilded keystone */}
              <path d="M43 87 L43 76 A7 7 0 0 1 57 76 L57 87 Z" fill="#52351C" stroke="#2D1B0C" strokeWidth="1.6" />
              <line x1="50" y1="69" x2="50" y2="87" stroke="#2D1B0C" strokeWidth="1.2" />
              <polygon points="48.5,67.5 51.5,67.5 50.8,70.5 49.2,70.5" fill="#F5CB62" stroke="#5A3708" strokeWidth="0.8" />
            </g>

            {/* Faceted golden 5-point Victory Star above spire */}
            <g>
              <polygon
                points="50,12 53.6,21.4 63.6,22 55.9,28.4 58.3,38.1 50,32.7 41.7,38.1 44.1,28.4 36.4,22 46.4,21.4"
                fill={`url(#${goldGradId})`}
                stroke="#6E4408"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <polygon
                points="50,15.5 52.4,22.2 59.5,22.7 54,27.3 55.7,34.2 50,30.4 44.3,34.2 46,27.3 40.5,22.7 47.6,22.2"
                fill="#FFF2B8"
                opacity="0.72"
              />
            </g>
            <path d="M77 20 L78.1 23 L81 24 L78.1 25 L77 28 L75.9 25 L73 24 L75.9 23 Z" fill="#FFF7D4" />
          </g>
        )}

        {type === 'road_building' && (
          <g>
            {/* Warm sunlit sky rays */}
            <polygon points="10,0 52,0 24,84 0,68" fill="#E8F9C5" opacity="0.13" />
            <polygon points="58,0 84,0 52,84 36,84" fill="#E8F9C5" opacity="0.08" />

            {/* Distant misty alpine ridge */}
            <path d="M0 64 Q24 44 48 56 Q72 40 100 58 L100 128 L0 128 Z" fill="#214E2E" />
            {/* Mid rolling hills */}
            <ellipse cx="18" cy="86" rx="52" ry="30" fill="#327040" />
            <ellipse cx="86" cy="88" rx="54" ry="32" fill="#285F35" />
            {/* Foreground sunlit meadow bank */}
            <path d="M0 84 Q50 74 100 84 L100 128 L0 128 Z" fill="#3B8047" />
            <path d="M0 90 Q50 82 100 90 L100 128 L0 128 Z" fill="#2E6839" opacity="0.45" />

            {/* Little sunlit background evergreens */}
            {[
              { x: 14, y: 66, s: 0.9 },
              { x: 87, y: 64, s: 0.95 },
              { x: 78, y: 72, s: 0.7 },
              { x: 24, y: 74, s: 0.68 },
            ].map((t, i) => (
              <g key={i} transform={`translate(${t.x}, ${t.y}) scale(${t.s})`}>
                <rect x="-1.5" y="1" width="3" height="6" fill="#4D2F16" />
                <polygon points="0,-13 7,1 -7,1" fill="#1E4D29" stroke="#13331B" strokeWidth="0.9" strokeLinejoin="round" />
                <polygon points="0,-13 0,1 -7,1" fill="#3A8048" opacity="0.55" />
              </g>
            ))}

            {/* Twin perspective-tapered branching cobblestone roads */}
            <g>
              {/* Outer dark earthen curbs */}
              <path d="M12 108 Q38 84 48 64 L54 64 Q56 84 36 108 Z" fill="#593B1F" />
              <path d="M48 64 L54 64 Q64 84 90 108 L64 108 Q50 84 48 64 Z" fill="#593B1F" />
              {/* Warm sunlit sandy-stone roadbeds */}
              <path d="M17 106 Q40 84 49 65 L53 65 Q53 84 32 106 Z" fill="#ECD6AA" />
              <path d="M49 65 L53 65 Q62 84 85 106 L68 106 Q51 84 49 65 Z" fill="#F4E2BE" />
              {/* Subtle inner stone shading along right/outer rims */}
              <path d="M42 84 Q36 96 28 106 L32 106 Q45 90 50 76 Z" fill="#D0B382" opacity="0.65" />
              <path d="M58 84 Q66 96 76 106 L85 106 Q65 88 53 68 Z" fill="#D0B382" opacity="0.55" />

              {/* Individual perspective flagstones */}
              <g fill="none" stroke="#8C6840" strokeWidth="1.35" strokeLinecap="round" opacity="0.72">
                <line x1="25" y1="98" x2="36" y2="99" />
                <line x1="33" y1="89" x2="43" y2="90" />
                <line x1="40" y1="80" x2="48" y2="81" />
                <line x1="45" y1="72" x2="51" y2="72" />
                <line x1="65" y1="98" x2="77" y2="97" />
                <line x1="59" y1="89" x2="70" y2="88" />
                <line x1="54" y1="80" x2="63" y2="79" />
              </g>
            </g>

            {/* Wooden directional signpost at the road fork */}
            <g>
              <ellipse cx="50" cy="69" rx="10" ry="2.8" fill="#16351E" opacity="0.45" />
              <rect x="47.3" y="21" width="5.4" height="48" rx="1.6" fill="#7D4C25" stroke="#361D0A" strokeWidth="1.6" />
              <line x1="48.8" y1="23" x2="48.8" y2="67" stroke="#A66B38" strokeWidth="1.1" opacity="0.65" />

              {/* Top arrow pointing right */}
              <polygon
                points="29,26 67,26 75,32.5 67,39 29,39"
                fill={`url(#${goldGradId})`}
                stroke="#4D2D06"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <line x1="33" y1="29" x2="65" y2="29" stroke="#FFF4C4" strokeWidth="1.1" opacity="0.7" />
              <circle cx="50" cy="32.5" r="1.4" fill="#5A3608" />

              {/* Bottom arrow pointing left */}
              <polygon
                points="71,42 33,42 25,48.5 33,55 71,55"
                fill="#E3B34C"
                stroke="#4D2D06"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <line x1="35" y1="45" x2="67" y2="45" stroke="#FFF4C4" strokeWidth="1.1" opacity="0.65" />
              <circle cx="50" cy="48.5" r="1.4" fill="#5A3608" />

              {/* Brass cap finial on top of post */}
              <polygon points="46.5,22 50,17 53.5,22" fill="#F2CA66" stroke="#4D2D06" strokeWidth="1.4" strokeLinejoin="round" />
            </g>

            {/* Tiny meadow daisies & grass tufts */}
            <g>
              <circle cx="14" cy="92" r="2.2" fill="#FFFDF2" />
              <circle cx="14" cy="92" r="0.9" fill="#E8B73B" />
              <circle cx="84" cy="86" r="2" fill="#FFFDF2" />
              <circle cx="84" cy="86" r="0.8" fill="#E8B73B" />
              <circle cx="50" cy="94" r="1.9" fill="#FFFDF2" />
              <circle cx="50" cy="94" r="0.8" fill="#E8B73B" />
            </g>
          </g>
        )}

        {type === 'year_of_plenty' && (
          <g>
            {/* Warm golden harvest sunbeams & soft furrow arcs */}
            <polygon points="50,58 0,0 32,0" fill="#FFF6C4" opacity="0.16" />
            <polygon points="50,58 68,0 100,0" fill="#FFF6C4" opacity="0.16" />
            <g opacity="0.16" stroke="#6E4105" strokeWidth="2.4" fill="none">
              <path d="M-8 94 Q50 80 108 94" />
              <path d="M-8 108 Q50 94 108 108" />
            </g>

            {/* Rich burnt-umber ground shadow */}
            <ellipse cx="48" cy="92" rx="34" ry="6.2" fill="#4A2703" opacity="0.45" />

            {/* Golden wheat ears arching behind the horn mouth */}
            <g>
              <g stroke="#6E4105" strokeWidth="1.8" strokeLinecap="round" fill="none">
                <path d="M35 64 C28 48 22 36 19 22" />
                <path d="M40 60 C38 42 36 30 37 18" />
              </g>
              {[
                { x: 20, y: 29, r: -30 },
                { x: 23, y: 37, r: -26 },
                { x: 27, y: 45, r: -22 },
                { x: 37, y: 25, r: -8 },
                { x: 38, y: 34, r: -4 },
              ].map((k, i) => (
                <ellipse
                  key={i}
                  cx={k.x}
                  cy={k.y}
                  rx="3.6"
                  ry="6"
                  transform={`rotate(${k.r} ${k.x} ${k.y})`}
                  fill="#FFF0A8"
                  stroke="#7A4908"
                  strokeWidth="1.4"
                />
              ))}
              {/* Delicate wheat awns */}
              <g stroke="#FFF7CE" strokeWidth="1.1" strokeLinecap="round" opacity="0.85">
                <line x1="18" y1="22" x2="14" y2="14" />
                <line x1="21" y1="22" x2="23" y2="13" />
                <line x1="37" y1="18" x2="36" y2="10" />
              </g>
            </g>

            {/* Curved braided golden-wicker Cornucopia (Horn of Plenty) */}
            <g>
              {/* Main sweeping horn body from curled tail (top-right) to wide mouth (lower-left) */}
              <path
                d="M36 48 C52 38 66 28 76 26 C86 24 89 33 81 36 C77 37.5 76 34 78 32 C72 34 74 44 82 54 C85 66 72 84 48 88 Z"
                fill={`url(#${hornGradId})`}
                stroke="#4F2B06"
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              {/* Warm underside shadow */}
              <path
                d="M48 88 C66 84 79 71 81 56 C74 68 62 77 45 81 Z"
                fill="#733E0A"
                opacity="0.48"
              />
              {/* Woven wicker rib bands wrapping across the horn */}
              <g fill="none" stroke="#5E3307" strokeWidth="1.6" strokeLinecap="round" opacity="0.7">
                <path d="M47 43 Q60 56 59 83" />
                <path d="M56 37 Q69 49 69 75" />
                <path d="M64 32 Q76 43 76 66" />
                <path d="M71 29 Q80 37 81 54" />
              </g>
              <g fill="none" stroke="#FFF0B8" strokeWidth="1.15" strokeLinecap="round" opacity="0.55">
                <path d="M49 41 Q58 49 59 64" />
                <path d="M58 35 Q67 42 68 55" />
                <path d="M66 30 Q74 37 75 47" />
              </g>

              {/* Dark shadowed interior opening */}
              <ellipse
                cx="39"
                cy="68"
                rx="17"
                ry="22"
                transform="rotate(-14 39 68)"
                fill="#3E1E04"
                stroke="#4F2B06"
                strokeWidth="2.2"
              />
              {/* Sculpted braided rim collar */}
              <ellipse
                cx="42"
                cy="68"
                rx="17.5"
                ry="22.5"
                transform="rotate(-14 42 68)"
                fill="none"
                stroke={`url(#${goldGradId})`}
                strokeWidth="4.8"
              />
              <ellipse
                cx="42"
                cy="68"
                rx="17.5"
                ry="22.5"
                transform="rotate(-14 42 68)"
                fill="none"
                stroke="#5E3307"
                strokeWidth="1.4"
                strokeDasharray="3.5 3.5"
              />
            </g>

            {/* Overflowing miniature artisanal Catan harvest treasures */}
            <g>
              {/* Lush meadow leaf tucked at top */}
              <path d="M35 55 Q48 36 58 44 Q50 56 35 55 Z" fill="#5FA842" stroke="#264D15" strokeWidth="1.5" />
              {/* Mini cedar logs */}
              <g>
                <rect x="25" y="64" width="18" height="9.5" rx="4.5" fill="#8C5427" stroke="#3D210B" strokeWidth="1.5" />
                <circle cx="29.5" cy="68.8" r="3.6" fill="#E8C28F" stroke="#3D210B" strokeWidth="1.3" />
                <circle cx="29.5" cy="68.8" r="1.2" fill="#9E6230" />
              </g>
              {/* Faceted shimmering silver-blue ore crystal */}
              <g>
                <polygon points="31,45 41,38 49,47 44,58 32,57" fill="#A8B8CA" stroke="#202833" strokeWidth="1.6" strokeLinejoin="round" />
                <polygon points="31,45 41,38 42,50" fill="#E6EEF7" />
                <polygon points="41,38 49,47 42,50" fill="#778799" />
              </g>
              {/* Soft cream wool puff */}
              <g fill="#FFFDF5" stroke="#425C1F" strokeWidth="1.5">
                <circle cx="20" cy="61" r="6" />
                <circle cx="26" cy="56" r="5.5" />
                <circle cx="24" cy="63" r="5.2" />
              </g>
              {/* Plump crimson-terracotta clay/harvest apples spilling forward */}
              <circle cx="38" cy="79" r="7.4" fill="#D45036" stroke="#591B0C" strokeWidth="1.6" />
              <ellipse cx="35.5" cy="76.5" rx="2.1" ry="1.3" transform="rotate(-30 35.5 76.5)" fill="#F9B5A0" opacity="0.8" />
              <circle cx="23" cy="82" r="6.8" fill="#E36D40" stroke="#591B0C" strokeWidth="1.6" />
              <ellipse cx="20.8" cy="79.5" rx="2" ry="1.2" transform="rotate(-30 20.8 79.5)" fill="#FBD0B5" opacity="0.8" />
              <circle cx="15" cy="74" r="5.8" fill="#82C44D" stroke="#2D4D14" strokeWidth="1.5" />
              <ellipse cx="13.5" cy="72" rx="1.6" ry="1" fill="#DCF4C0" opacity="0.8" />
              {/* Tiny golden harvest coin gleaming beside the apples */}
              <circle cx="31" cy="87" r="4.6" fill={`url(#${goldGradId})`} stroke="#5E3907" strokeWidth="1.4" />
              <circle cx="31" cy="87" r="2.2" fill="none" stroke="#FFF4BE" strokeWidth="0.9" />
            </g>

            {/* Dancing golden 4-point sparkles */}
            <path d="M55 21 L56.5 25.5 L61 27 L56.5 28.5 L55 33 L53.5 28.5 L49 27 L53.5 25.5 Z" fill="#FFF8D6" />
            <path d="M16 42 L17 45 L20 46 L17 47 L16 50 L15 47 L12 46 L15 45 Z" fill="#FFF2B8" opacity="0.9" />
          </g>
        )}

        {type === 'monopoly' && (
          <g>
            {/* Subtle royal diamond medallion backdrop */}
            <polygon points="50,14 86,58 50,102 14,58" fill="none" stroke="#F3D8FC" strokeWidth="1.2" opacity="0.2" />
            <circle cx="50" cy="58" r="32" fill="none" stroke="#F2CA6E" strokeWidth="1.1" strokeDasharray="3 4" opacity="0.28" />

            {/* Deep plum ground shadow */}
            <ellipse cx="50" cy="95" rx="30" ry="5.5" fill="#180820" opacity="0.52" />

            {/* Tiered sculpted brass pedestal & fluted central column */}
            <g>
              <ellipse cx="50" cy="93" rx="22" ry="5.2" fill="#9E6A14" stroke="#452705" strokeWidth="1.8" />
              <ellipse cx="50" cy="90.5" rx="18" ry="4.2" fill={`url(#${goldGradId})`} stroke="#452705" strokeWidth="1.6" />
              <path d="M44 89 L46.5 34 L53.5 34 L56 89 Z" fill={`url(#${goldGradId})`} stroke="#452705" strokeWidth="1.8" strokeLinejoin="round" />
              {/* Vertical flute highlight */}
              <line x1="48.5" y1="36" x2="47.5" y2="87" stroke="#FFF4C2" strokeWidth="1.3" opacity="0.7" />
              {/* Decorative mid-column collar ring */}
              <ellipse cx="50" cy="68" rx="6.2" ry="2.6" fill="#F2CA62" stroke="#452705" strokeWidth="1.4" />
              {/* Miniature 3-point sovereign crown finial */}
              <polygon
                points="43.5,27 45.5,19 48.2,23.5 50,16.5 51.8,23.5 54.5,19 56.5,27"
                fill={`url(#${goldGradId})`}
                stroke="#452705"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <rect x="44" y="26.5" width="12" height="3.2" rx="1" fill="#F2CA62" stroke="#452705" strokeWidth="1.3" />
            </g>

            {/* Slightly tilted ornate balance beam (abundant left pan slightly lower) */}
            <g transform="rotate(-5 50 38)">
              <path
                d="M17 38 C28 34 40 34 50 38 C60 34 72 34 83 38"
                fill="none"
                stroke="#452705"
                strokeWidth="6.2"
                strokeLinecap="round"
              />
              <path
                d="M17 38 C28 34 40 34 50 38 C60 34 72 34 83 38"
                fill="none"
                stroke={`url(#${goldGradId})`}
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              {/* Scrolled end finials */}
              <circle cx="17" cy="38" r="2.8" fill="#F8DC88" stroke="#452705" strokeWidth="1.3" />
              <circle cx="83" cy="38" r="2.8" fill="#F8DC88" stroke="#452705" strokeWidth="1.3" />
            </g>

            {/* Center ruby cabochon pivot */}
            <circle cx="50" cy="38" r="5.6" fill={`url(#${goldGradId})`} stroke="#452705" strokeWidth="1.7" />
            <circle cx="50" cy="38" r="2.9" fill="#C9332B" stroke="#591210" strokeWidth="0.9" />
            <circle cx="49" cy="37" r="0.9" fill="#FFA89E" />

            {/* Left weighing pan (slightly lower) heaped with embossed gold guild coins */}
            <g>
              <g stroke="#F2CA6E" strokeWidth="1.5">
                <line x1="17" y1="41" x2="10" y2="70" />
                <line x1="17" y1="41" x2="29" y2="70" />
                <line x1="17" y1="41" x2="19.5" y2="70" opacity="0.6" />
              </g>
              {/* Heaped gold coins */}
              <circle cx="14.5" cy="66" r="4.4" fill={`url(#${goldGradId})`} stroke="#5E3907" strokeWidth="1.2" />
              <circle cx="24" cy="66" r="4.4" fill={`url(#${goldGradId})`} stroke="#5E3907" strokeWidth="1.2" />
              <circle cx="19.5" cy="61.5" r="4.6" fill="#FFE68E" stroke="#5E3907" strokeWidth="1.3" />
              <circle cx="19.5" cy="61.5" r="2.3" fill="none" stroke="#9E6A14" strokeWidth="0.9" />
              <path d="M7 70 Q19.5 83 32 70 Z" fill={`url(#${goldGradId})`} stroke="#452705" strokeWidth="1.9" strokeLinejoin="round" />
              <line x1="9" y1="71" x2="30" y2="71" stroke="#FFF4C2" strokeWidth="1.2" opacity="0.7" />
            </g>

            {/* Right weighing pan (slightly higher) holding a tied bundle of colorful resource cards */}
            <g>
              <g stroke="#F2CA6E" strokeWidth="1.5">
                <line x1="83" y1="35" x2="71" y2="63" />
                <line x1="83" y1="35" x2="90" y2="63" />
                <line x1="83" y1="35" x2="80.5" y2="63" opacity="0.6" />
              </g>
              {/* Stacked mini resource cards/ingots */}
              <rect x="74" y="55" width="7.5" height="9" rx="1.5" transform="rotate(-12 77 59)" fill="#D9683E" stroke="#4D1C0B" strokeWidth="1.2" />
              <rect x="78" y="52.5" width="7.5" height="9.5" rx="1.5" fill="#F2C142" stroke="#5E3B06" strokeWidth="1.2" />
              <rect x="82.5" y="55" width="7.5" height="9" rx="1.5" transform="rotate(10 86 59)" fill="#347A51" stroke="#133621" strokeWidth="1.2" />
              <path d="M68 63 Q80.5 76 93 63 Z" fill={`url(#${goldGradId})`} stroke="#452705" strokeWidth="1.9" strokeLinejoin="round" />
              <line x1="70" y1="64" x2="91" y2="64" stroke="#FFF4C2" strokeWidth="1.2" opacity="0.7" />
            </g>

            {/* Royal golden sparkles */}
            <path d="M22 23 L23 26 L26 27 L23 28 L22 31 L21 28 L18 27 L21 26 Z" fill="#FFF4C4" />
            <path d="M77 18 L78 21 L81 22 L78 23 L77 26 L76 23 L73 22 L76 21 Z" fill="#FFF4C4" opacity="0.9" />
          </g>
        )}

        {/* Subtle outer edge vignette for depth */}
        <rect width="100" height="128" fill={`url(#${vignetteId})`} />
      </g>

      {/* Ornate gilded inner border frame rendered LAST (ON TOP of all card art!) */}
      <rect
        x="5.5"
        y="5.5"
        width="89"
        height="117"
        rx="7"
        fill="none"
        stroke={theme.frame}
        strokeWidth="1.65"
        opacity="0.72"
      />
      <rect
        x="8"
        y="8"
        width="84"
        height="112"
        rx="5"
        fill="none"
        stroke={theme.frame}
        strokeWidth="0.65"
        opacity="0.32"
      />
      {/* Four corner pearl rivets */}
      <circle cx="11" cy="11" r="1.6" fill={theme.frame} opacity="0.82" />
      <circle cx="89" cy="11" r="1.6" fill={theme.frame} opacity="0.82" />
      <circle cx="11" cy="117" r="1.6" fill={theme.frame} opacity="0.82" />
      <circle cx="89" cy="117" r="1.6" fill={theme.frame} opacity="0.82" />
      {/* Tiny top & bottom center diamond pips */}
      <polygon points="50,3.2 52.3,5.5 50,7.8 47.7,5.5" fill={theme.frame} opacity="0.88" />
      <polygon points="50,120.2 52.3,122.5 50,124.8 47.7,122.5" fill={theme.frame} opacity="0.88" />
    </svg>
  );
}

const WONDER_CARD_THEMES: Record<
  WonderId,
  { bgFrom: string; bgMid: string; bgTo: string; glow: string; frame: string }
> = {
  castle: {
    bgFrom: '#8F2E28',
    bgMid: '#5E1D1E',
    bgTo: '#2F0E12',
    glow: '#FFE0A3',
    frame: '#F5CB8C',
  },
  great_theater: {
    bgFrom: '#6D387F',
    bgMid: '#472259',
    bgTo: '#240F30',
    glow: '#FFE4B5',
    frame: '#F3D5A0',
  },
  great_library: {
    bgFrom: '#9E5A28',
    bgMid: '#5E3418',
    bgTo: '#2B150A',
    glow: '#FFE8B0',
    frame: '#F8DA9C',
  },
  monument: {
    bgFrom: '#2C5185',
    bgMid: '#1C3459',
    bgTo: '#0F1C33',
    glow: '#FFE69E',
    frame: '#FCE094',
  },
  great_wall: {
    bgFrom: '#B86B27',
    bgMid: '#874818',
    bgTo: '#4B240A',
    glow: '#FFF0C2',
    frame: '#F9DCA0',
  },
  great_bridge: {
    bgFrom: '#236B73',
    bgMid: '#184C54',
    bgTo: '#0E2C33',
    glow: '#FFEAB8',
    frame: '#F5DC9B',
  },
  lighthouse: {
    bgFrom: '#1D4168',
    bgMid: '#122945',
    bgTo: '#081526',
    glow: '#FFE89E',
    frame: '#F9DF96',
  },
};

/**
 * Artisanal inline SVG artwork for all 7 Wonders of Catan — matching DevCardFace craft and framing.
 */
export function WonderCardFace({
  id,
  className = 'h-full w-full',
}: {
  id: WonderId;
  className?: string;
}): React.JSX.Element {
  const uid = useId();
  const theme = WONDER_CARD_THEMES[id];
  const gradId = `${uid}-w-grad`;
  const glowId = `${uid}-w-glow`;
  const vignetteId = `${uid}-w-vignette`;
  const clipId = `${uid}-w-clip`;
  const stoneGradId = `${uid}-w-stone`;
  const goldGradId = `${uid}-w-gold`;
  const seaGradId = `${uid}-w-sea`;

  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={theme.bgFrom} />
          <stop offset="54%" stopColor={theme.bgMid} />
          <stop offset="100%" stopColor={theme.bgTo} />
        </linearGradient>
        <radialGradient id={glowId} cx="50%" cy="46%" r="50%">
          <stop offset="0%" stopColor={theme.glow} stopOpacity="0.34" />
          <stop offset="100%" stopColor={theme.glow} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={vignetteId} cx="50%" cy="50%" r="72%">
          <stop offset="52%" stopColor="#0D0806" stopOpacity="0" />
          <stop offset="100%" stopColor="#0D0806" stopOpacity="0.45" />
        </radialGradient>
        <clipPath id={clipId}>
          <rect width="100" height="100" />
        </clipPath>
        <linearGradient id={stoneGradId} x1="0" y1="0" x2="1" y2="0.2">
          <stop offset="0%" stopColor="#FAF0DA" />
          <stop offset="52%" stopColor="#DECBAE" />
          <stop offset="100%" stopColor="#AE9778" />
        </linearGradient>
        <linearGradient id={goldGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF0B0" />
          <stop offset="48%" stopColor="#E6B444" />
          <stop offset="100%" stopColor="#9E6A14" />
        </linearGradient>
        <linearGradient id={seaGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3B8DA0" />
          <stop offset="55%" stopColor="#215F73" />
          <stop offset="100%" stopColor="#123A4A" />
        </linearGradient>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <rect width="100" height="100" fill={`url(#${gradId})`} />
        <rect width="100" height="100" fill={`url(#${glowId})`} />

        {id === 'castle' && (
          <g>
            <path d="M0 72 Q22 50 50 62 Q76 48 100 66 L100 100 L0 100 Z" fill="#2A0B0E" opacity="0.48" />
            <rect x="0" y="84" width="100" height="16" fill="#3B2318" />
          </g>
        )}
        {id === 'great_theater' && (
          <rect x="0" y="82" width="100" height="18" fill="#14071B" opacity="0.45" />
        )}
        {id === 'great_library' && (
          <g>
            <path d="M0 70 Q24 52 50 62 Q78 50 100 68 L100 100 L0 100 Z" fill="#2A160B" opacity="0.52" />
            <rect x="0" y="82" width="100" height="18" fill="#3B2416" opacity="0.88" />
          </g>
        )}
        {id === 'monument' && (
          <rect x="0" y="75" width="100" height="25" fill={`url(#${seaGradId})`} />
        )}
        {id === 'lighthouse' && (
          <g>
            <rect x="0" y="70" width="100" height="30" fill={`url(#${seaGradId})`} />
            <path d="M0 84 Q28 76 54 84 Q78 76 100 84 L100 100 L0 100 Z" fill="#0B2233" opacity="0.65" />
          </g>
        )}
        {id === 'great_wall' && (
          <g>
            <path d="M0 44 Q28 24 54 38 Q78 20 100 36 L100 100 L0 100 Z" fill="#6E3513" opacity="0.72" />
            <path d="M0 59 Q30 40 60 55 Q82 40 100 54 L100 100 L0 100 Z" fill="#52260C" />
            <rect x="0" y="87" width="100" height="13" fill="#3B1A08" opacity="0.88" />
          </g>
        )}
        {id === 'great_bridge' && (
          <g>
            <path d="M0 62 Q22 50 40 62 Z" fill="#113840" opacity="0.72" />
            <path d="M62 62 Q80 48 100 62 Z" fill="#113840" opacity="0.72" />
            <rect x="0" y="65" width="100" height="35" fill={`url(#${seaGradId})`} />
            <rect x="0" y="50" width="14" height="28" fill={`url(#${stoneGradId})`} stroke="#241912" strokeWidth="1.4" />
            <rect x="86" y="50" width="14" height="28" fill={`url(#${stoneGradId})`} stroke="#241912" strokeWidth="1.4" />
            <line x1="0" y1="50" x2="14" y2="50" stroke={`url(#${goldGradId})`} strokeWidth="1.8" />
            <line x1="86" y1="50" x2="100" y2="50" stroke={`url(#${goldGradId})`} strokeWidth="1.8" />
          </g>
        )}

        <g transform={id === 'great_wall' ? 'translate(8, -2) scale(0.84)' : 'translate(8, 2) scale(0.84)'}>

        {id === 'castle' && (
          <g>
            {/* Sunburst rays behind royal keep */}
            <g stroke="#FFE0A3" opacity="0.18" strokeWidth="1.3">
              <line x1="50" y1="8" x2="50" y2="104" />
              <line x1="10" y1="48" x2="90" y2="48" />
              <line x1="18" y1="16" x2="82" y2="80" />
              <line x1="82" y1="16" x2="18" y2="80" />
            </g>
            <circle cx="50" cy="48" r="30" fill="none" stroke="#F5CB8C" strokeWidth="1" strokeDasharray="3 4" opacity="0.28" />

            {/* Distant mountain silhouette & sunset clouds */}
            <path d="M0 78 Q24 54 48 68 Q72 48 100 70 L100 128 L0 128 Z" fill="#2A0B0E" opacity="0.48" />
            <ellipse cx="22" cy="28" rx="18" ry="4.5" fill="#FBE0B4" opacity="0.16" />
            <ellipse cx="78" cy="24" rx="16" ry="4" fill="#FBE0B4" opacity="0.14" />

            {/* Terraced limestone cliff plinth */}
            <path d="M0 100 Q26 88 50 92 Q74 88 100 100 L100 128 L0 128 Z" fill="#3B2318" />
            <path d="M8 98 Q30 89 50 93 Q72 89 92 98 L98 112 H2 Z" fill="#5D3A28" stroke="#22120B" strokeWidth="1.4" />
            <ellipse cx="50" cy="98" rx="37" ry="5.2" fill="#1C0908" opacity="0.45" />

            {/* Curtain walls connecting bastions */}
            <rect x="24" y="66" width="52" height="30" fill={`url(#${stoneGradId})`} stroke="#2B1B11" strokeWidth="1.7" />
            <rect x="50" y="66" width="26" height="30" fill="#8D7357" opacity="0.32" />
            {/* Crenellations along curtain wall */}
            {[26, 33, 40, 56, 63, 70].map((x) => (
              <rect key={`cm-${x}`} x={x} y="62.5" width="4.5" height="4.5" fill="#EFE0C2" stroke="#2B1B11" strokeWidth="1" />
            ))}
            {/* Stone masonry dashes */}
            <g stroke="#8E7559" strokeWidth="0.9" opacity="0.55">
              <line x1="27" y1="76" x2="36" y2="76" />
              <line x1="62" y1="79" x2="72" y2="79" />
              <line x1="28" y1="86" x2="38" y2="86" />
              <line x1="60" y1="88" x2="71" y2="88" />
            </g>

            {/* Left flanking bastion */}
            <g>
              <rect x="13" y="48" width="16" height="49" fill={`url(#${stoneGradId})`} stroke="#2B1B11" strokeWidth="1.8" />
              <rect x="21" y="48" width="8" height="49" fill="#8D7357" opacity="0.35" />
              <rect x="11.5" y="45" width="19" height="4.5" rx="0.8" fill="#DFCAA5" stroke="#2B1B11" strokeWidth="1.3" />
              <polygon points="10.5,45.5 21,26 31.5,45.5" fill="#B8332B" stroke="#3D0D0A" strokeWidth="1.8" strokeLinejoin="round" />
              <polygon points="21,26 31.5,45.5 21,45.5" fill="#7D1B16" opacity="0.5" />
              {/* Banner pennant */}
              <line x1="21" y1="18" x2="21" y2="26" stroke={`url(#${goldGradId})`} strokeWidth="1.5" />
              <path d="M21 18.5 L30 20.5 L27.5 22.2 L30 24 L21 24 Z" fill="#F2C85B" stroke="#5A3608" strokeWidth="0.7" />
              {/* Tower arrow slits */}
              <rect x="19.2" y="55" width="3.6" height="7" rx="1.8" fill="#2A1B12" />
              <rect x="19.2" y="70" width="3.6" height="7" rx="1.8" fill="#2A1B12" />
            </g>

            {/* Right flanking bastion */}
            <g>
              <rect x="71" y="48" width="16" height="49" fill={`url(#${stoneGradId})`} stroke="#2B1B11" strokeWidth="1.8" />
              <rect x="79" y="48" width="8" height="49" fill="#7A6248" opacity="0.48" />
              <rect x="69.5" y="45" width="19" height="4.5" rx="0.8" fill="#D5BC94" stroke="#2B1B11" strokeWidth="1.3" />
              <polygon points="68.5,45.5 79,26 89.5,45.5" fill="#A62A23" stroke="#3D0D0A" strokeWidth="1.8" strokeLinejoin="round" />
              <polygon points="79,26 89.5,45.5 79,45.5" fill="#6D1612" opacity="0.5" />
              <line x1="79" y1="18" x2="79" y2="26" stroke={`url(#${goldGradId})`} strokeWidth="1.5" />
              <path d="M79 18.5 L88 20.5 L85.5 22.2 L88 24 L79 24 Z" fill="#D9453B" stroke="#3D0D0A" strokeWidth="0.7" />
              <rect x="77.2" y="55" width="3.6" height="7" rx="1.8" fill="#2A1B12" />
              <rect x="77.2" y="70" width="3.6" height="7" rx="1.8" fill="#2A1B12" />
            </g>

            {/* Central Grand Keep */}
            <g>
              <rect x="37" y="34" width="26" height="63" fill={`url(#${stoneGradId})`} stroke="#2B1B11" strokeWidth="1.9" />
              <rect x="50" y="34" width="13" height="63" fill="#8C7355" opacity="0.32" />
              <rect x="35" y="31" width="30" height="4.8" rx="0.8" fill="#EBD8B7" stroke="#2B1B11" strokeWidth="1.4" />
              <polygon points="33.5,31.5 50,12 66.5,31.5" fill="#2F5944" stroke="#12271D" strokeWidth="1.9" strokeLinejoin="round" />
              <polygon points="50,12 66.5,31.5 50,31.5" fill="#1C392A" opacity="0.52" />
              <line x1="36" y1="31.5" x2="64" y2="31.5" stroke={`url(#${goldGradId})`} strokeWidth="1.4" />
              {/* Golden spire finial */}
              <line x1="50" y1="6.5" x2="50" y2="12" stroke={`url(#${goldGradId})`} strokeWidth="1.9" />
              <circle cx="50" cy="6.2" r="2" fill="#FFE69A" stroke="#5E3907" strokeWidth="0.8" />
              {/* Keep arched windows */}
              <path d="M41.5 47 V42 A2.5 2.5 0 0 1 46.5 42 V47 Z" fill="#F2BE57" stroke="#3B2412" strokeWidth="1" />
              <path d="M53.5 47 V42 A2.5 2.5 0 0 1 58.5 42 V47 Z" fill="#E0A53C" stroke="#3B2412" strokeWidth="1" />
              <path d="M47 61 V54.5 A3 3 0 0 1 53 54.5 V61 Z" fill="#2B1C12" stroke="#5C4026" strokeWidth="0.9" />
              {/* Grand heraldic shield above gate */}
              <path d="M46 66 H54 V71 C54 74 50 76 50 76 C50 76 46 74 46 71 Z" fill="#B82E26" stroke={`url(#${goldGradId})`} strokeWidth="1.2" />
              {/* Arched portcullis gatehouse */}
              <path d="M41 97 V83 A9 9 0 0 1 59 83 V97 Z" fill="#26170E" stroke="#4D331E" strokeWidth="1.6" />
              <g stroke="#6C523B" strokeWidth="0.9">
                <line x1="45" y1="77" x2="45" y2="95" />
                <line x1="50" y1="75" x2="50" y2="95" />
                <line x1="55" y1="77" x2="55" y2="95" />
                <line x1="42" y1="84" x2="58" y2="84" />
                <line x1="42" y1="90" x2="58" y2="90" />
              </g>
            </g>

            {/* Golden heraldic sparkles */}
            <path d="M36 16 L37.2 19.2 L40.5 20.4 L37.2 21.6 L36 24.8 L34.8 21.6 L31.5 20.4 L34.8 19.2 Z" fill="#FFF3C4" />
            <path d="M68 13 L68.9 15.4 L71.2 16.3 L68.9 17.2 L68 19.6 L67.1 17.2 L64.8 16.3 L67.1 15.4 Z" fill="#FFE69A" opacity="0.88" />
          </g>
        )}

        {id === 'great_theater' && (
          <g>
            {/* Celestial rays & twilight stars */}
            <g stroke="#FFE4B5" opacity="0.16" strokeWidth="1.2">
              <line x1="50" y1="8" x2="50" y2="94" />
              <line x1="12" y1="42" x2="88" y2="42" />
              <line x1="20" y1="18" x2="80" y2="70" />
              <line x1="80" y1="18" x2="20" y2="70" />
            </g>
            {[
              [20, 22, 1.3],
              [78, 20, 1.2],
              [34, 15, 0.9],
              [66, 16, 1],
            ].map(([cx, cy, r], i) => (
              <circle key={`ts-${i}`} cx={cx} cy={cy} r={r} fill="#FFF2C4" opacity="0.72" />
            ))}

            {/* Dark velvet foreground shadow */}
            <ellipse cx="50" cy="98" rx="40" ry="7" fill="#14071B" opacity="0.56" />

            {/* Upper Doric marble colonnade & pediment */}
            <g>
              <polygon points="16,44 50,24 84,44" fill="#EFE1C6" stroke="#362238" strokeWidth="1.8" strokeLinejoin="round" />
              <polygon points="24,42 50,27.5 76,42" fill="#C9A86A" stroke="#5A3908" strokeWidth="0.9" opacity="0.65" />
              <rect x="14" y="43.5" width="72" height="5" rx="0.8" fill={`url(#${goldGradId})`} stroke="#3B2307" strokeWidth="1.3" />
              <rect x="16" y="48.5" width="68" height="24" fill="#321A3B" stroke="#220F28" strokeWidth="1.2" />
              {/* Fluted columns */}
              {[20, 31, 42, 54, 65, 76].map((x) => (
                <g key={`col-${x}`}>
                  <rect x={x} y="48.5" width="4.4" height="24" fill={`url(#${stoneGradId})`} stroke="#3A281E" strokeWidth="0.9" />
                  <rect x={x - 1} y="48.5" width="6.4" height="2.4" fill="#F5E8CE" stroke="#3A281E" strokeWidth="0.6" />
                </g>
              ))}
              {/* Crimson velvet stage curtains inside colonnade */}
              <path d="M24 50 Q38 61 50 53 Q62 61 76 50 V72 H63 Q56 64 50 72 Q44 64 37 72 H24 Z" fill="#9E232C" opacity="0.86" />
              <path d="M24 50 Q38 60 50 52.5 Q62 60 76 50" fill="none" stroke="#F0C76B" strokeWidth="1.3" />
            </g>

            {/* Golden laurel emblem centered in pediment */}
            <circle cx="50" cy="36.5" r="4.2" fill={`url(#${goldGradId})`} stroke="#5A3608" strokeWidth="1.1" />
            <circle cx="50" cy="36.5" r="1.9" fill="#9E232C" />

            {/* Stepped semicircular marble amphitheater tiers */}
            <g stroke="#362219" strokeWidth="1.3">
              <path d="M9 95 A41 26 0 0 1 91 95 Z" fill="#B89F7F" />
              <path d="M15 95 A35 21.5 0 0 1 85 95 Z" fill="#DAC6A5" />
              <path d="M22 95 A28 17 0 0 1 78 95 Z" fill="#B59B7B" />
              <path d="M29 95 A21 12.5 0 0 1 71 95 Z" fill="#E9D8BA" />
              <path d="M36 95 A14 8.5 0 0 1 64 95 Z" fill="#9E232C" />
            </g>
            {/* Radial aisle steps */}
            <g stroke="#4E3828" strokeWidth="1.1" opacity="0.65">
              <line x1="50" y1="70" x2="50" y2="87" />
              <line x1="34" y1="74" x2="41" y2="88" />
              <line x1="66" y1="74" x2="59" y2="88" />
              <line x1="20" y1="83" x2="36" y2="91" />
              <line x1="80" y1="83" x2="64" y2="91" />
            </g>

            {/* Crimson & gold stage apron */}
            <rect x="11" y="94.5" width="78" height="6.5" rx="1.5" fill="#8C1E26" stroke="#361012" strokeWidth="1.5" />
            <rect x="11" y="94.5" width="78" height="2" fill={`url(#${goldGradId})`} />

            {/* Twin glowing bronze braziers */}
            {[16, 84].map((x) => (
              <g key={`br-${x}`}>
                <polygon points={`${x - 3.5},94.5 ${x + 3.5},94.5 ${x + 2},87 ${x - 2},87`} fill="#9E6A14" stroke="#3B2306" strokeWidth="0.9" />
                <ellipse cx={x} cy="87" rx="4.2" ry="1.8" fill={`url(#${goldGradId})`} stroke="#3B2306" strokeWidth="0.9" />
                <path d={`M${x} 77 C${x + 4} 81 ${x + 3} 86 ${x} 87 C${x - 3} 86 ${x - 4} 81 ${x} 77 Z`} fill="#FF9F38" />
                <path d={`M${x} 80 C${x + 2} 82.5 ${x + 1.5} 85.5 ${x} 86.2 C${x - 1.5} 85.5 ${x - 2} 82.5 ${x} 80 Z`} fill="#FFF2A8" />
              </g>
            ))}

            {/* Sparkling golden star */}
            <path d="M50 10 L51.4 13.8 L55.2 15.2 L51.4 16.6 L50 20.4 L48.6 16.6 L44.8 15.2 L48.6 13.8 Z" fill="#FFF4C4" />
          </g>
        )}

        {id === 'monument' && (
          <g>
            {/* Radiant coastal beacon sunburst */}
            <g stroke="#FFE69E" opacity="0.22" strokeWidth="1.3">
              <line x1="50" y1="6" x2="50" y2="86" />
              <line x1="10" y1="30" x2="90" y2="30" />
              <line x1="18" y1="10" x2="82" y2="62" />
              <line x1="82" y1="10" x2="18" y2="62" />
            </g>
            <circle cx="50" cy="24" r="18" fill="#FFE8A6" opacity="0.16" />
            <circle cx="50" cy="24" r="27" fill="none" stroke="#FCE094" strokeWidth="1" strokeDasharray="3 4" opacity="0.34" />

            {/* Distant coastal bay water */}
            <rect x="0" y="88" width="100" height="40" fill={`url(#${seaGradId})`} />
            <g stroke="#A6DFF0" strokeWidth="1.2" strokeLinecap="round" opacity="0.45">
              <line x1="6" y1="98" x2="26" y2="98" />
              <line x1="74" y1="98" x2="94" y2="98" />
              <line x1="14" y1="106" x2="36" y2="106" />
              <line x1="66" y1="106" x2="86" y2="106" />
            </g>
            {/* Shimmering golden reflection under obelisk */}
            <polygon points="44,96 56,96 62,128 38,128" fill="#FFE18C" opacity="0.22" />

            {/* Distant headlands */}
            <path d="M0 89 Q18 76 34 89 Z" fill="#172A47" opacity="0.65" />
            <path d="M66 89 Q82 77 100 89 Z" fill="#172A47" opacity="0.65" />

            {/* Stepped marble triumphal plaza */}
            <rect x="14" y="92" width="72" height="6" rx="1" fill="#A99679" stroke="#261B12" strokeWidth="1.4" />
            <rect x="20" y="86.5" width="60" height="6" rx="1" fill="#DFCEB0" stroke="#261B12" strokeWidth="1.4" />
            <rect x="28" y="80" width="44" height="7" rx="1" fill={`url(#${stoneGradId})`} stroke="#261B12" strokeWidth="1.5" />

            {/* Flanking miniature marble honor columns */}
            {[24, 76].map((x) => (
              <g key={`mc-${x}`}>
                <rect x={x - 2.2} y="68" width="4.4" height="19" fill={`url(#${stoneGradId})`} stroke="#2B1E14" strokeWidth="1.1" />
                <rect x={x - 3.4} y="65.5" width="6.8" height="2.8" fill="#F6E8CC" stroke="#2B1E14" strokeWidth="0.9" />
                <circle cx={x} cy="63.6" r="2.2" fill={`url(#${goldGradId})`} stroke="#5A3608" strokeWidth="0.8" />
              </g>
            ))}

            {/* Sculpted towering limestone obelisk */}
            <g>
              <polygon points="38,80 43.5,24 50,24 50,80" fill="#FAF0D8" stroke="#2B1E14" strokeWidth="1.5" strokeLinejoin="round" />
              <polygon points="50,24 56.5,24 62,80 50,80" fill="#C9B290" stroke="#2B1E14" strokeWidth="1.5" strokeLinejoin="round" />
              {/* Gilded pyramidion cap */}
              <polygon points="43.5,24 50,10 50,24" fill="#FFF0A8" stroke="#5A3608" strokeWidth="1.4" strokeLinejoin="round" />
              <polygon points="50,10 56.5,24 50,24" fill="#D49B2A" stroke="#5A3608" strokeWidth="1.4" strokeLinejoin="round" />
              {/* Carved golden hieroglyphic bands */}
              <g stroke={`url(#${goldGradId})`} strokeWidth="1.6" strokeLinecap="round" opacity="0.85">
                <line x1="45.5" y1="36" x2="54.5" y2="36" />
                <line x1="44.8" y1="48" x2="55.2" y2="48" />
                <line x1="44" y1="60" x2="56" y2="60" />
              </g>
              {/* Crimson & gold laurel plaque on base */}
              <rect x="42" y="81.5" width="16" height="5" rx="1" fill="#9E232C" stroke={`url(#${goldGradId})`} strokeWidth="1.1" />
              <circle cx="50" cy="84" r="1.4" fill="#FFE69E" />
            </g>

            {/* Bright beacon star sparkles */}
            <path d="M50 3.5 L51.4 7.5 L55.4 9 L51.4 10.5 L50 14.5 L48.6 10.5 L44.6 9 L48.6 7.5 Z" fill="#FFF8D6" />
            <path d="M26 24 L27 26.8 L29.8 27.8 L27 28.8 L26 31.6 L25 28.8 L22.2 27.8 L25 26.8 Z" fill="#FFE8A6" opacity="0.85" />
            <path d="M74 28 L75 30.8 L77.8 31.8 L75 32.8 L74 35.6 L73 32.8 L70.2 31.8 L73 30.8 Z" fill="#FFE8A6" opacity="0.85" />
          </g>
        )}

        {id === 'great_wall' && (
          <g>
            {/* Warm golden highland sky rays */}
            <polygon points="100,0 56,0 18,90 0,68" fill="#FFF0C2" opacity="0.12" />
            <circle cx="76" cy="24" r="12" fill="#FFE39E" opacity="0.28" />

            {/* Distant sweeping mountain ranges */}
            <path d="M0 54 Q26 28 54 46 Q78 24 100 44 L100 128 L0 128 Z" fill="#6E3513" opacity="0.72" />
            <path d="M0 72 Q30 48 60 66 Q82 48 100 64 L100 128 L0 128 Z" fill="#52260C" />

            {/* Serpentine perspective stone wall climbing across ridges */}
            <path
              d="M-4 94 Q28 74 52 74 Q74 74 104 42 L104 56 Q74 90 52 90 Q28 90 -4 112 Z"
              fill={`url(#${stoneGradId})`}
              stroke="#2C190C"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            {/* Shaded lower wall course */}
            <path
              d="M-4 101 Q28 82 52 82 Q74 82 104 49 L104 56 Q74 90 52 90 Q28 90 -4 112 Z"
              fill="#917859"
              opacity="0.65"
            />
            {/* Crenellated battlement notches along top ridge */}
            <path
              d="M2 91 L8 87 M14 84 L20 80 M27 77 L34 75 M41 74 L48 74 M58 73 L65 71 M72 68 L79 64 M86 58 L92 52"
              stroke="#FAF0DA"
              strokeWidth="2.8"
              strokeLinecap="square"
            />

            {/* Foreground fortified watchtower (lower-left) */}
            <g>
              <rect x="16" y="64" width="22" height="32" fill={`url(#${stoneGradId})`} stroke="#2C190C" strokeWidth="1.8" />
              <rect x="27" y="64" width="11" height="32" fill="#8C7152" opacity="0.42" />
              <rect x="14" y="61" width="26" height="4" rx="0.6" fill="#EBD8B7" stroke="#2C190C" strokeWidth="1.2" />
              <path d="M11 61 Q27 50 43 61 Z" fill="#A62B24" stroke="#3B0D0A" strokeWidth="1.6" strokeLinejoin="round" />
              <path d="M15 53 Q27 45 39 53 Z" fill="#C43B32" stroke="#3B0D0A" strokeWidth="1.4" strokeLinejoin="round" />
              <line x1="27" y1="42" x2="27" y2="48" stroke={`url(#${goldGradId})`} strokeWidth="1.6" />
              <circle cx="27" cy="41.5" r="1.5" fill="#FFE69E" />
              <path d="M23.5 96 V82 A3.5 3.5 0 0 1 30.5 82 V96 Z" fill="#2A170D" />
              <rect x="20" y="70" width="3.5" height="5" rx="1" fill="#2A170D" />
              <rect x="30.5" y="70" width="3.5" height="5" rx="1" fill="#2A170D" />
            </g>

            {/* Distant summit beacon tower (upper-right) */}
            <g>
              <rect x="64" y="34" width="18" height="29" fill={`url(#${stoneGradId})`} stroke="#2C190C" strokeWidth="1.6" />
              <rect x="73" y="34" width="9" height="29" fill="#8C7152" opacity="0.45" />
              <path d="M60 34 Q73 25 86 34 Z" fill="#8C231D" stroke="#3B0D0A" strokeWidth="1.5" strokeLinejoin="round" />
              {/* Glowing signal fire brazier atop tower */}
              <path d="M73 17 C78 22 76.5 27.5 73 29 C69.5 27.5 68 22 73 17 Z" fill="#FF9830" />
              <path d="M73 21 C75.5 24 75 27 73 28.2 C71 27 70.5 24 73 21 Z" fill="#FFF3A8" />
              {/* Crimson pennant */}
              <line x1="65" y1="22" x2="65" y2="33" stroke="#E8BE6B" strokeWidth="1.2" />
              <path d="M65 22.5 L57 24.5 L65 26.8 Z" fill="#C93B32" />
            </g>

            {/* Foreground warm desert ridge & golden sparkles */}
            <path d="M0 108 Q36 96 72 104 Q88 100 100 106 L100 128 L0 128 Z" fill="#3B1A08" opacity="0.88" />
            <path d="M22 25 L23 27.8 L25.8 28.8 L23 29.8 L22 32.6 L21 29.8 L18.2 28.8 L21 27.8 Z" fill="#FFF2C4" opacity="0.88" />
          </g>
        )}

        {id === 'great_bridge' && (
          <g>
            {/* Sunrise sky rays */}
            <g stroke="#FFEAB8" opacity="0.16" strokeWidth="1.2">
              <line x1="50" y1="10" x2="50" y2="76" />
              <line x1="12" y1="26" x2="88" y2="66" />
              <line x1="88" y1="26" x2="12" y2="66" />
            </g>
            <circle cx="50" cy="32" r="15" fill="#FFE6A3" opacity="0.22" />

            {/* Distant sunlit hills & Aegean sea strait */}
            <path d="M0 72 Q22 58 40 72 Z" fill="#113840" opacity="0.72" />
            <path d="M62 72 Q80 56 100 72 Z" fill="#113840" opacity="0.72" />
            <rect x="0" y="76" width="100" height="52" fill={`url(#${seaGradId})`} />
            <g stroke="#A6E4F0" strokeWidth="1.3" strokeLinecap="round" opacity="0.46">
              <line x1="8" y1="88" x2="26" y2="88" />
              <line x1="72" y1="88" x2="92" y2="88" />
              <line x1="18" y1="98" x2="40" y2="98" />
              <line x1="60" y1="98" x2="84" y2="98" />
              <line x1="28" y1="110" x2="72" y2="110" />
            </g>

            {/* Twin coastal stone gatehouse towers */}
            {[8, 80].map((x, idx) => (
              <g key={`bt-${x}`}>
                <rect x={x} y="38" width="12" height="52" fill={`url(#${stoneGradId})`} stroke="#241912" strokeWidth="1.7" />
                <rect x={x + 6} y="38" width="6" height="52" fill="#8C7355" opacity="0.38" />
                <polygon
                  points={`${x - 2},38 ${x + 6},24 ${x + 14},38`}
                  fill={idx === 0 ? '#B8332B' : '#9E2620'}
                  stroke="#3D0D0A"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <line x1={x + 6} y1="18" x2={x + 6} y2="24" stroke={`url(#${goldGradId})`} strokeWidth="1.4" />
                <rect x={x + 4} y="45" width="4" height="6.5" rx="1.5" fill="#2A1B12" />
                <path d={`M${x + 2.5} 70 V63 A3.5 3.5 0 0 1 ${x + 9.5} 63 V70 Z`} fill="#24170E" />
              </g>
            ))}

            {/* Monumental 3-arch masonry viaduct bridge */}
            <path
              d="M0 58 Q50 47 100 58 V90 H84 V78 A10 11 0 0 0 64 78 V90 H60 V75 A10 12 0 0 0 40 75 V90 H36 V78 A10 11 0 0 0 16 78 V90 H0 Z"
              fill={`url(#${stoneGradId})`}
              stroke="#241912"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Dark recessed arch soffits */}
            <path d="M16 78 A10 11 0 0 1 36 78" fill="none" stroke="#36281C" strokeWidth="2.8" />
            <path d="M40 75 A10 12 0 0 1 60 75" fill="none" stroke="#36281C" strokeWidth="3" />
            <path d="M64 78 A10 11 0 0 1 84 78" fill="none" stroke="#36281C" strokeWidth="2.8" />
            {/* Gilded bridge parapet rail & keystones */}
            <path d="M0 58 Q50 47 100 58" fill="none" stroke={`url(#${goldGradId})`} strokeWidth="2.2" />
            <circle cx="26" cy="64" r="1.6" fill="#FFE69E" stroke="#5A3608" strokeWidth="0.6" />
            <circle cx="50" cy="60.5" r="1.9" fill="#FFE69E" stroke="#5A3608" strokeWidth="0.6" />
            <circle cx="74" cy="64" r="1.6" fill="#FFE69E" stroke="#5A3608" strokeWidth="0.6" />

            {/* Miniature red-sailed Catan ship gliding under the central arch */}
            <g transform="translate(50, 91)">
              <path d="M-11 0 H11 L8 5.5 H-8 Z" fill="#6E3B1B" stroke="#261308" strokeWidth="1.2" strokeLinejoin="round" />
              <line x1="0" y1="-12" x2="0" y2="0" stroke="#361E0D" strokeWidth="1.4" />
              <path d="M0 -11.5 Q9 -8 7.5 -2 Q2 -3.5 0 -2 Z" fill="#FAF0DA" stroke="#5A3E24" strokeWidth="0.9" />
              <path d="M0 -10.5 Q7 -7.5 6.2 -3.5" fill="none" stroke="#C93B32" strokeWidth="1.6" />
              <path d="M0 -12.5 L-4.5 -11 L0 -9.5 Z" fill="#D9453B" />
            </g>

            {/* Water sparkles */}
            <path d="M50 18 L51.2 21 L54.2 22.2 L51.2 23.4 L50 26.4 L48.8 23.4 L45.8 22.2 L48.8 21 Z" fill="#FFF4C4" />
            <path d="M32 34 L32.9 36.2 L35.1 37.1 L32.9 38 L32 40.2 L31.1 38 L28.9 37.1 L31.1 36.2 Z" fill="#FFEAB8" opacity="0.82" />
          </g>
        )}

        {id === 'great_library' && (
          <g>
            {/* Warm golden sunset rays behind scholar dome */}
            <g stroke="#FFE8B0" opacity="0.18" strokeWidth="1.2">
              <line x1="50" y1="6" x2="50" y2="78" />
              <line x1="10" y1="22" x2="90" y2="66" />
              <line x1="90" y1="22" x2="10" y2="66" />
            </g>
            <circle cx="50" cy="36" r="24" fill="#FFE4A1" opacity="0.16" />

            {/* Cypress & olive trees framing the library courtyard */}
            <ellipse cx="14" cy="68" rx="7" ry="12" fill="#2E5933" stroke="#18331B" strokeWidth="1.2" />
            <ellipse cx="86" cy="68" rx="7" ry="12" fill="#284F2D" stroke="#18331B" strokeWidth="1.2" />

            {/* Side scriptorium wings */}
            <rect x="14" y="54" width="16" height="28" fill={`url(#${stoneGradId})`} stroke="#241912" strokeWidth="1.5" />
            <polygon points="11,54 22,42 33,54" fill="#9E3924" stroke="#3D130A" strokeWidth="1.4" strokeLinejoin="round" />
            <rect x="70" y="54" width="16" height="28" fill={`url(#${stoneGradId})`} stroke="#241912" strokeWidth="1.5" />
            <polygon points="67,54 78,42 89,54" fill="#822D1C" stroke="#3D130A" strokeWidth="1.4" strokeLinejoin="round" />

            {/* Grand central reading hall */}
            <rect x="26" y="42" width="48" height="40" fill={`url(#${stoneGradId})`} stroke="#241912" strokeWidth="1.7" />
            <rect x="50" y="42" width="24" height="40" fill="#8C6E4B" opacity="0.28" />

            {/* Upper lantern drum & gilded scholar dome */}
            <rect x="38" y="25" width="24" height="17" fill={`url(#${stoneGradId})`} stroke="#241912" strokeWidth="1.4" />
            <path d="M36 25 Q50 5 64 25 Z" fill="#B84A28" stroke="#3D130A" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M50 9 Q58 16 60 25" fill="none" stroke="#F8DA9C" strokeWidth="1.1" opacity="0.6" />
            <line x1="50" y1="6" x2="50" y2="11" stroke={`url(#${goldGradId})`} strokeWidth="1.6" />
            <circle cx="50" cy="5.5" r="2.2" fill="#FFF0B0" stroke="#5A3608" strokeWidth="0.6" />

            {/* Steep cross-gabled portico roof */}
            <polygon points="22,43 50,24 78,43" fill="#B83B26" stroke="#3D1009" strokeWidth="1.6" strokeLinejoin="round" />
            <polygon points="30,43 50,29 70,43" fill="#F2DEC0" stroke="#6E4C28" strokeWidth="1.1" />
            {/* Gilded scroll emblem in pediment */}
            <circle cx="50" cy="38" r="3.4" fill={`url(#${goldGradId})`} stroke="#4D2E08" strokeWidth="0.6" />

            {/* 4 classical marble columns & warm arched doorway */}
            {[31, 40, 60, 69].map((cx) => (
              <g key={`lib-col-${cx}`}>
                <rect x={cx - 2} y="48" width="4" height="31" fill="#FAF0DA" stroke="#4D3B26" strokeWidth="0.9" />
                <rect x={cx - 3.2} y="46.5" width="6.4" height="2.4" fill={`url(#${goldGradId})`} />
                <rect x={cx - 3.2} y="78" width="6.4" height="2.4" fill="#CBB692" />
              </g>
            ))}
            <path d="M44 79 V59 A6 6 0 0 1 56 59 V79 Z" fill="#3B2314" stroke="#24150B" strokeWidth="1.2" />
            <path d="M46 79 V60 A4 4 0 0 1 54 60 V79 Z" fill="#FFC864" opacity="0.45" />

            {/* Stepped marble terrace & glowing braziers */}
            <rect x="20" y="80" width="60" height="4.5" fill={`url(#${stoneGradId})`} stroke="#241912" strokeWidth="1.2" />
            <rect x="14" y="84.5" width="72" height="5.5" fill="#CBB692" stroke="#241912" strokeWidth="1.2" />
            <circle cx="24" cy="77" r="2.6" fill="#FFE08A" />
            <circle cx="76" cy="77" r="2.6" fill="#FFE08A" />
            <path d="M24 22 L25 24.6 L27.6 25.6 L25 26.6 L24 29.2 L23 26.6 L20.4 25.6 L23 24.6 Z" fill="#FFF2C4" opacity="0.9" />
            <path d="M77 18 L78 20.6 L80.6 21.6 L78 22.6 L77 25.2 L76 22.6 L73.4 21.6 L76 20.6 Z" fill="#FFEAB8" opacity="0.82" />
          </g>
        )}

        {id === 'lighthouse' && (
          <g>
            {/* Starlit sky sparkles */}
            <circle cx="18" cy="18" r="1.2" fill="#FFF4C4" opacity="0.9" />
            <circle cx="84" cy="16" r="1.4" fill="#FFF4C4" opacity="0.85" />
            <circle cx="74" cy="30" r="1" fill="#FFE8A3" opacity="0.72" />
            <circle cx="26" cy="32" r="0.9" fill="#FFE8A3" opacity="0.65" />

            {/* Sweeping golden lighthouse light beams */}
            <polygon points="50,31 -8,14 -8,44" fill="#FFE89E" opacity="0.30" />
            <polygon points="50,31 108,12 108,42" fill="#FFE89E" opacity="0.30" />
            <polygon points="50,31 -4,21 -4,36" fill="#FFF4C4" opacity="0.22" />
            <polygon points="50,31 104,20 104,35" fill="#FFF4C4" opacity="0.22" />

            {/* Distant waves & silhouette of a sailing longship */}
            <rect x="0" y="76" width="100" height="44" fill={`url(#${seaGradId})`} />
            <g stroke="#A6E4F0" strokeWidth="1.2" strokeLinecap="round" opacity="0.45">
              <line x1="6" y1="84" x2="24" y2="84" />
              <line x1="74" y1="86" x2="94" y2="86" />
              <line x1="16" y1="95" x2="36" y2="95" />
              <line x1="62" y1="96" x2="84" y2="96" />
            </g>
            <g transform="translate(18, 76)" opacity="0.82">
              <path d="M-8 0 H8 L6 4 H-6 Z" fill="#172A3E" />
              <line x1="0" y1="-11" x2="0" y2="0" stroke="#172A3E" strokeWidth="1.2" />
              <path d="M0 -10 Q7 -7 6 -2 Q2 -3 0 -2 Z" fill="#E8E0C8" />
            </g>

            {/* Rocky strait headland base */}
            <path d="M22 86 L30 70 L46 66 L58 67 L74 74 L82 88 Z" fill="#5A554E" stroke="#221E1A" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M50 67 L58 67 L74 74 L82 88 L50 88 Z" fill="#2A2520" opacity="0.4" />

            {/* Tapered stone lighthouse tower with crimson maritime band */}
            <path
              d="M36 72 L42 36 H58 L64 72 Z"
              fill={`url(#${stoneGradId})`}
              stroke="#241912"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <polygon points="39,56 61,56 59.5,47 40.5,47" fill="#B8332B" stroke="#4D120D" strokeWidth="1.1" />
            <path d="M50 36 H58 L64 72 H50 Z" fill="#6E5A42" opacity="0.28" />
            {/* Arched keeper door & narrow slit window */}
            <path d="M46.5 72 V64 A3.5 3.5 0 0 1 53.5 64 V72 Z" fill="#2A1B12" />
            <rect x="48.5" y="40" width="3" height="5" rx="1" fill="#FFE28A" opacity="0.7" />

            {/* Observation gallery balcony & lantern room */}
            <rect x="37" y="34" width="26" height="4" rx="1" fill="#3D4C5C" stroke="#18222C" strokeWidth="1.2" />
            <line x1="38" y1="31" x2="62" y2="31" stroke={`url(#${goldGradId})`} strokeWidth="1.3" />
            <rect x="43" y="22" width="14" height="12" fill="#FFF2B8" stroke="#241912" strokeWidth="1.3" />
            <circle cx="50" cy="28" r="5" fill="#FFFCE0" opacity="0.92" />
            <line x1="47" y1="22" x2="47" y2="34" stroke="#2D3D4D" strokeWidth="1.2" />
            <line x1="53" y1="22" x2="53" y2="34" stroke="#2D3D4D" strokeWidth="1.2" />

            {/* Glazed cupola dome & brass spire */}
            <path d="M40 22 Q50 9 60 22 Z" fill="#243C54" stroke="#101E2C" strokeWidth="1.6" strokeLinejoin="round" />
            <line x1="50" y1="9" x2="50" y2="14" stroke={`url(#${goldGradId})`} strokeWidth="1.5" />
            <circle cx="50" cy="8.5" r="2.1" fill="#FFF0B0" stroke="#5A3608" strokeWidth="0.6" />

            {/* Beacon radiance star */}
            <path d="M50 22 L51.4 26.2 L55.6 27.6 L51.4 29 L50 33.2 L48.6 29 L44.4 27.6 L48.6 26.2 Z" fill="#FFFDF0" />
          </g>
        )}
        </g>

        <rect width="100" height="100" fill={`url(#${vignetteId})`} />
      </g>

      {/* Matching ornate gilded inner border frame (square) */}
      <rect
        x="4.5"
        y="4.5"
        width="91"
        height="91"
        rx="7"
        fill="none"
        stroke={theme.frame}
        strokeWidth="1.65"
        opacity="0.72"
      />
      <rect
        x="7"
        y="7"
        width="86"
        height="86"
        rx="5"
        fill="none"
        stroke={theme.frame}
        strokeWidth="0.65"
        opacity="0.32"
      />
      <circle cx="10" cy="10" r="1.6" fill={theme.frame} opacity="0.82" />
      <circle cx="90" cy="10" r="1.6" fill={theme.frame} opacity="0.82" />
      <circle cx="10" cy="90" r="1.6" fill={theme.frame} opacity="0.82" />
      <circle cx="90" cy="90" r="1.6" fill={theme.frame} opacity="0.82" />
      <polygon points="50,2.2 52.3,4.5 50,6.8 47.7,4.5" fill={theme.frame} opacity="0.88" />
      <polygon points="50,93.2 52.3,95.5 50,97.8 47.7,95.5" fill={theme.frame} opacity="0.88" />
      <polygon points="2.2,50 4.5,47.7 6.8,50 4.5,52.3" fill={theme.frame} opacity="0.88" />
      <polygon points="93.2,50 95.5,47.7 97.8,50 95.5,52.3" fill={theme.frame} opacity="0.88" />
    </svg>
  );
}
