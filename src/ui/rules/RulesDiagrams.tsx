import React, { useMemo, useState } from 'react';
import {
  Anchor,
  Check,
  Dices,
  Route,
  X,
} from 'lucide-react';
import { generateSeafarersBoard } from '../../engine/seafarersScenarios.ts';
import {
  RESOURCE_TYPES,
  type HarborType,
  type ResourceType,
  type SeafarersScenarioId,
  type TerrainType,
} from '../../engine/types.ts';
import { translate, type Locale } from '../../i18n/index.ts';
import {
  ArtisanDie,
  BrassSegmentedControl,
} from '../ArtisanPrimitives.tsx';
import { ResourceCardFace } from '../ResourceCardArt.tsx';
import {
  getDiceProbability,
  type RulesBookContent,
} from './rulesContent.ts';

function hexPolygonPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return pts.join(' ');
}

const TERRAIN_FILLS: Record<TerrainType, { fill: string; stroke: string }> = {
  lumber: { fill: '#3E7A50', stroke: '#1E462A' },
  brick: { fill: '#C86740', stroke: '#6E2E15' },
  wool: { fill: '#82B952', stroke: '#416921' },
  grain: { fill: '#E8B844', stroke: '#876010' },
  ore: { fill: '#7D8B9B', stroke: '#343F4C' },
  desert: { fill: '#E0C795', stroke: '#8E7342' },
  gold: { fill: '#D9A738', stroke: '#7D5710' },
  sea: { fill: '#2B6E9B', stroke: '#184260' },
  fog: { fill: '#BAC7CC', stroke: '#5F7179' },
};

/* -------------------------------------------------------------------------- */
/* Reusable Illustrated Pointy-Top Biome Hex (used across ALL diagrams)       */
/* -------------------------------------------------------------------------- */

export function TerrainHexSvgGroup({
  cx,
  cy,
  r,
  terrain,
  stroke,
  strokeWidth = 3.5,
  showRobberOnDesert = true,
}: {
  cx: number;
  cy: number;
  r: number;
  terrain: TerrainType;
  stroke?: string;
  strokeWidth?: number;
  showRobberOnDesert?: boolean;
}): React.JSX.Element {
  const palette = TERRAIN_FILLS[terrain];
  const scale = r / 43;
  const effectiveStroke = stroke ?? palette.stroke;

  return (
    <g>
      <polygon
        points={hexPolygonPoints(cx, cy, r)}
        fill={palette.fill}
        stroke={effectiveStroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      {/* Subtle sunlit inner bevel */}
      <polygon
        points={hexPolygonPoints(cx, cy, r * 0.89)}
        fill="none"
        stroke="rgba(255, 248, 224, 0.34)"
        strokeWidth={1.4 * scale}
      />

      <g transform={`translate(${cx}, ${cy}) scale(${scale}) translate(-50, -50)`}>
        {terrain === 'lumber' && (
          <g stroke="#17331E" strokeWidth="1.8" strokeLinejoin="round">
            <path d="M35 28 L45 48 H25 Z" fill="#255233" />
            <path d="M64 26 L75 49 H53 Z" fill="#214A2E" />
            <path d="M50 22 L63 45 H37 Z" fill="#4C965E" />
            <path d="M50 36 L66 61 H34 Z" fill="#3B7D4D" />
            <rect x="47" y="61" width="6" height="10" rx="1" fill="#6E4423" />
            <rect x="27" y="60" width="14" height="5" rx="2" fill="#8C5930" />
            <circle cx="29" cy="62.5" r="2" fill="#DFB47E" />
          </g>
        )}

        {terrain === 'brick' && (
          <g stroke="#5C2310" strokeWidth="1.7" strokeLinejoin="round">
            <path d="M18 62 Q36 32 58 46 Q72 34 82 62 Z" fill="#A84A26" />
            <path d="M22 68 Q48 44 78 68 Z" fill="#D97349" />
            <path d="M40 62 C40 46 60 46 60 62 Z" fill="#B54926" />
            <path d="M46 62 C46 54 54 54 54 62 Z" fill="#F5B841" stroke="#5C2310" strokeWidth="1.3" />
            <rect x="27" y="62" width="11" height="5.5" rx="1" fill="#E37C52" />
            <rect x="62" y="62" width="11" height="5.5" rx="1" fill="#E37C52" />
            <rect x="64" y="56.5" width="9" height="5.5" rx="1" fill="#EE9166" />
          </g>
        )}

        {terrain === 'wool' && (
          <g>
            <path d="M16 58 Q38 36 62 56 Q72 48 84 60 L78 72 L22 72 Z" fill="#6AA13F" stroke="#3B611D" strokeWidth="1.6" />
            <g stroke="#5E3E22" strokeWidth="2" strokeLinecap="round">
              <line x1="25" y1="62" x2="45" y2="57" />
              <line x1="28" y1="56" x2="28" y2="66" />
              <line x1="41" y1="53" x2="41" y2="63" />
            </g>
            {[
              { x: 54, y: 47, s: 1 },
              { x: 38, y: 43, s: 0.78 },
            ].map((sh, i) => (
              <g key={i} transform={`translate(${sh.x}, ${sh.y}) scale(${sh.s})`}>
                <ellipse cx="0" cy="0" rx="10" ry="7" fill="#FFFDF5" stroke="#3D5920" strokeWidth="1.8" />
                <circle cx="-8" cy="-1" r="4" fill="#3A2F27" />
                <line x1="-4" y1="6" x2="-4" y2="10" stroke="#3A2F27" strokeWidth="1.8" />
                <line x1="4" y1="6" x2="4" y2="10" stroke="#3A2F27" strokeWidth="1.8" />
              </g>
            ))}
          </g>
        )}

        {terrain === 'grain' && (
          <g>
            {/* Rolling golden field ridges */}
            <path d="M15 62 Q38 48 64 58 Q75 62 84 58 L78 74 L22 74 Z" fill="#CFA02C" opacity="0.55" />
            <path d="M19 71 Q50 58 81 71" fill="none" stroke="#9C6E12" strokeWidth="2" opacity="0.55" />
            {/* Graceful swaying wheat stalks with curved leafy blades and oval golden ears */}
            <g stroke="#7A4F0A" strokeWidth="2.1" strokeLinecap="round" fill="none">
              <path d="M32 71 C30 57 26 44 21 31" />
              <path d="M50 72 C50 55 50 38 50 22" />
              <path d="M68 71 C70 57 74 44 79 31" />
            </g>
            {/* Sweeping wheat leaf blades */}
            <path d="M49 62 Q36 59 30 48 Q40 52 49 58 Z" fill="#D59A22" stroke="#7A4F0A" strokeWidth="1.2" />
            <path d="M51 62 Q64 59 70 48 Q60 52 51 58 Z" fill="#D59A22" stroke="#7A4F0A" strokeWidth="1.2" />
            {/* Fine golden whiskers (awns) */}
            <g stroke="#FFF6C8" strokeWidth="1.2" strokeLinecap="round" opacity="0.85">
              <line x1="50" y1="22" x2="50" y2="15" />
              <line x1="45" y1="25" x2="40" y2="18" />
              <line x1="55" y1="25" x2="60" y2="18" />
              <line x1="21" y1="31" x2="17" y2="24" />
              <line x1="79" y1="31" x2="83" y2="24" />
            </g>
            {/* Center plump golden ear */}
            <g fill="#FFF0A8" stroke="#855609" strokeWidth="1.4">
              {[29, 36, 43].map((y) => (
                <React.Fragment key={y}>
                  <ellipse cx="45.5" cy={y} rx="3.4" ry="5.5" transform={`rotate(-28 45.5 ${y})`} />
                  <ellipse cx="54.5" cy={y} rx="3.4" ry="5.5" transform={`rotate(28 54.5 ${y})`} fill="#F8DC78" />
                </React.Fragment>
              ))}
              <ellipse cx="50" cy="24" rx="3.2" ry="5.4" fill="#FFF6C8" />
            </g>
            {/* Left & Right arched wheat ears */}
            <g fill="#FCE17E" stroke="#855609" strokeWidth="1.3">
              <ellipse cx="23" cy="34" rx="2.9" ry="4.9" transform="rotate(-28 23 34)" />
              <ellipse cx="26.5" cy="42" rx="3" ry="4.9" transform="rotate(-22 26.5 42)" />
              <ellipse cx="29.5" cy="50" rx="2.8" ry="4.5" transform="rotate(-18 29.5 50)" />
              <ellipse cx="77" cy="34" rx="2.9" ry="4.9" transform="rotate(28 77 34)" />
              <ellipse cx="73.5" cy="42" rx="3" ry="4.9" transform="rotate(22 73.5 42)" />
              <ellipse cx="70.5" cy="50" rx="2.8" ry="4.5" transform="rotate(18 70.5 50)" />
            </g>
          </g>
        )}

        {terrain === 'ore' && (
          <g stroke="#26303B" strokeWidth="1.8" strokeLinejoin="round">
            <polygon points="18,68 42,27 65,68" fill="#647282" />
            <polygon points="42,27 52,68 65,68" fill="#46515E" />
            <polygon points="35,39 42,27 49,39 45,37 42,41 39,37" fill="#F2F6FA" stroke="none" />
            <polygon points="47,68 64,36 82,68" fill="#7D8C9E" />
            <polygon points="64,36 72,68 82,68" fill="#525E6D" />
            <polygon points="58,47 64,36 70,47 66,45 64,48 61,45" fill="#E8EFF7" stroke="none" />
            <polygon points="30,71 36,64 43,70 37,75" fill="#B7C4D4" />
            <polygon points="53,72 58,66 64,71 58,76" fill="#E8C76A" />
          </g>
        )}

        {terrain === 'desert' && (
          <g>
            <path d="M15 58 Q36 38 60 54 Q72 48 84 58 L78 72 L22 72 Z" fill="#C9A86A" opacity="0.65" />
            <path d="M22 70 Q50 56 78 70" fill="none" stroke="#9B7B42" strokeWidth="2" opacity="0.6" />
            {showRobberOnDesert ? (
              <g transform="translate(50, 48)">
                <path d="M-9 18 L-6 3 A6.5 6.5 0 1 1 6 3 L9 18 Z" fill="#3B3532" stroke="#241912" strokeWidth="1.6" />
                <circle cx="0" cy="-3" r="5" fill="#3B3532" stroke="#241912" strokeWidth="1.5" />
                <rect x="-7.5" y="7" width="15" height="2.6" rx="1" fill="#C8963E" />
              </g>
            ) : (
              <g>
                <path d="M24 50 Q42 36 62 46 Q74 42 82 52" fill="none" stroke="#B49152" strokeWidth="1.8" opacity="0.7" />
                {/* Small desert cactus accent */}
                <g fill="#5F8748" stroke="#2F4A20" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
                  <rect x="65" y="34" width="6" height="20" rx="3" />
                  <path d="M65 44 H59 V38" fill="none" stroke="#2F4A20" strokeWidth="4.2" />
                  <path d="M65 44 H59 V38" fill="none" stroke="#5F8748" strokeWidth="2.2" />
                  <path d="M71 42 H76 V36" fill="none" stroke="#2F4A20" strokeWidth="4.2" />
                  <path d="M71 42 H76 V36" fill="none" stroke="#5F8748" strokeWidth="2.2" />
                </g>
              </g>
            )}
          </g>
        )}

        {terrain === 'gold' && (
          <g>
            {/* Sunlit golden-ochre banks */}
            <path d="M12 52 Q36 30 62 44 Q76 38 88 50 L82 76 L18 76 Z" fill="#C48F22" opacity="0.6" />
            <path d="M18 38 Q36 22 56 32 Q72 24 84 36 L78 48 L22 48 Z" fill="#E9BC4F" opacity="0.5" />
            {/* Winding turquoise river */}
            <path
              d="M15 62 C28 32 42 74 58 34 C66 18 78 26 86 42"
              fill="none"
              stroke="#1E6A8F"
              strokeWidth="18"
              strokeLinecap="round"
            />
            <path
              d="M15 62 C28 32 42 74 58 34 C66 18 78 26 86 42"
              fill="none"
              stroke="#3DA5D9"
              strokeWidth="12.5"
              strokeLinecap="round"
            />
            <path
              d="M17 61 C30 33 43 72 58 35 C66 20 77 28 84 42"
              fill="none"
              stroke="#A9E5FA"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="10 8"
              opacity="0.9"
            />
            {/* Gleaming golden nuggets & sparkles along banks */}
            <g stroke="#6D4707" strokeWidth="1.4" strokeLinejoin="round">
              <polygon points="24,36 31,32 37,37 33,43 26,42" fill="#FFE066" />
              <polygon points="62,61 70,56 77,62 72,68 64,67" fill="#FFD43B" />
              <polygon points="48,68 54,64 59,69 55,74 49,73" fill="#FFF0A8" />
            </g>
            <g fill="#FFF9DC">
              <path d="M31 24 L32.5 28 L36.5 29.5 L32.5 31 L31 35 L29.5 31 L25.5 29.5 L29.5 28 Z" />
              <path d="M74 48 L75.2 51 L78.2 52.2 L75.2 53.4 L74 56.4 L72.8 53.4 L69.8 52.2 L72.8 51 Z" />
            </g>
          </g>
        )}

        {terrain === 'fog' && (
          <g stroke="#5F7179" strokeWidth="1.6" strokeLinejoin="round">
            <path
              d="M18 58 C18 46 30 40 40 44 C46 32 66 32 72 44 C82 44 86 52 82 60 C78 68 24 68 18 58 Z"
              fill="#DCE6EA"
            />
            <path
              d="M20 46 C20 35 32 28 42 33 C48 22 68 22 74 34 C82 35 84 44 79 50 C74 57 25 56 20 46 Z"
              fill="#EFF4F6"
            />
            <path
              d="M28 54 C36 48 48 56 60 50 C68 46 74 52 72 58"
              fill="none"
              stroke="#8FA3AC"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <circle cx="38" cy="39" r="9" fill="#FAFDFE" stroke="none" opacity="0.85" />
            <circle cx="56" cy="36" r="11" fill="#FAFDFE" stroke="none" opacity="0.85" />
          </g>
        )}
      </g>
    </g>
  );
}

export function TerrainHexBadge({
  terrain,
  className = 'h-16 w-16',
}: {
  terrain: TerrainType;
  className?: string;
}): React.JSX.Element {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <polygon
        points={hexPolygonPoints(50, 53, 43)}
        fill="rgba(36, 25, 18, 0.22)"
      />
      <TerrainHexSvgGroup cx={50} cy={50} r={43} terrain={terrain} />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Custom Vector SVG Artwork for Special Award Cards (Page 7)                 */
/* -------------------------------------------------------------------------- */

export function AwardCardArt({
  id,
  className = 'h-28 w-28',
}: {
  id: 'longest_road' | 'largest_army';
  className?: string;
}): React.JSX.Element {
  if (id === 'longest_road') {
    return (
      <svg
        viewBox="0 0 120 120"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="award-road-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FBE6A6" />
            <stop offset="100%" stopColor="#E6C275" />
          </linearGradient>
        </defs>
        <rect width="120" height="120" fill="url(#award-road-sky)" />
        {/* Sun halo */}
        <circle cx="60" cy="34" r="22" fill="#FFF7DC" opacity="0.55" />
        {/* Distant coastal bay */}
        <path d="M72 52 Q96 48 120 54 L120 66 L72 66 Z" fill="#6DA4B8" />
        {/* Rolling green hills */}
        <path d="M0 58 Q30 40 62 56 Q90 44 120 56 L120 120 L0 120 Z" fill="#6A9C48" stroke="#355720" strokeWidth="1.5" />
        <path d="M0 72 Q42 54 88 70 Q105 64 120 68 L120 120 L0 120 Z" fill="#4E7C33" />
        {/* Winding cobblestone trade road */}
        <path
          d="M52 120 C56 96 24 88 38 72 C52 56 88 64 96 52"
          fill="none"
          stroke="#4F3520"
          strokeWidth="22"
          strokeLinecap="round"
        />
        <path
          d="M52 120 C56 96 24 88 38 72 C52 56 88 64 96 52"
          fill="none"
          stroke="#E9D6B0"
          strokeWidth="16"
          strokeLinecap="round"
        />
        <path
          d="M52 120 C56 96 24 88 38 72 C52 56 88 64 96 52"
          fill="none"
          stroke="#A8865B"
          strokeWidth="2"
          strokeDasharray="5 6"
          strokeLinecap="round"
        />
        {/* Tiny village cottages on distant hill */}
        <g stroke="#2B1C12" strokeWidth="1.2">
          <rect x="86" y="44" width="9" height="7" fill="#FAF1DE" />
          <polygon points="84,44 90.5,38 97,44" fill="#B83B2E" />
          <rect x="97" y="46" width="8" height="6" fill="#FAF1DE" />
          <polygon points="95.5,46 101,41 106.5,46" fill="#C96A1B" />
        </g>
        {/* Covered merchant wagon in foreground */}
        <g transform="translate(36, 80)">
          <rect x="0" y="6" width="26" height="10" rx="1.5" fill="#7D4A22" stroke="#2B190C" strokeWidth="1.6" />
          <path d="M1 6 C1 -6 25 -6 25 6 Z" fill="#FAF1DE" stroke="#5A3A1E" strokeWidth="1.6" />
          <circle cx="6" cy="18" r="5" fill="#5A3216" stroke="#24150B" strokeWidth="1.5" />
          <circle cx="20" cy="18" r="5" fill="#5A3216" stroke="#24150B" strokeWidth="1.5" />
          <circle cx="6" cy="18" r="1.6" fill="#E8BE6B" />
          <circle cx="20" cy="18" r="1.6" fill="#E8BE6B" />
        </g>
        {/* Gilded inner border */}
        <rect x="5" y="5" width="110" height="110" rx="6" fill="none" stroke="#C8963E" strokeWidth="2.5" opacity="0.85" />
        {/* 5+ heraldic emblem */}
        <g transform="translate(10, 10)">
          <circle cx="14" cy="14" r="13" fill="#1B2E24" stroke="#E8BE6B" strokeWidth="2" />
          <text x="14" y="18.5" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#E8BE6B" fontFamily="monospace">
            5+
          </text>
        </g>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="award-army-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F5CFA8" />
          <stop offset="100%" stopColor="#D79F6A" />
        </linearGradient>
      </defs>
      <rect width="120" height="120" fill="url(#award-army-sky)" />
      <circle cx="60" cy="40" r="26" fill="#FFF3D2" opacity="0.45" />
      {/* Warm hills behind fortress */}
      <path d="M0 78 Q38 56 80 72 Q102 64 120 74 L120 120 L0 120 Z" fill="#8C9E52" />
      {/* Raised crimson banners */}
      {[34, 60, 86].map((x, idx) => {
        const top = idx === 1 ? 14 : 26;
        return (
          <g key={x}>
            <line x1={x} y1={top} x2={x} y2="68" stroke="#3B2412" strokeWidth="2.4" />
            <path
              d={`M${x} ${top + 2} L${x + 22} ${top + 6} L${x + 16} ${top + 11} L${x + 22} ${top + 16} L${x} ${top + 18} Z`}
              fill={idx === 1 ? '#A82B24' : '#8C231D'}
              stroke="#E8BE6B"
              strokeWidth="1.2"
            />
          </g>
        );
      })}
      {/* Three stylized knights standing on battlements */}
      {[34, 60, 86].map((x, idx) => (
        <g key={`k-${x}`} transform={`translate(${x}, ${idx === 1 ? 54 : 58})`}>
          {/* Helmet & plume */}
          <path d="M0 -13 C6 -16 9 -10 5 -6 Z" fill="#C9382E" />
          <rect x="-6" y="-8" width="12" height="12" rx="5" fill="#CBD6E2" stroke="#26303B" strokeWidth="1.5" />
          <rect x="-4" y="-3" width="8" height="2.2" fill="#26303B" />
          {/* Armored torso */}
          <rect x="-8" y="4" width="16" height="16" rx="3" fill="#9AA9BA" stroke="#26303B" strokeWidth="1.5" />
          {/* Sun shield */}
          <path d="M-6 8 L6 8 L5 18 C3 22 0 23 0 23 C0 23 -3 22 -5 18 Z" fill="#8C231D" stroke="#E8BE6B" strokeWidth="1.4" />
          <circle cx="0" cy="14.5" r="2.6" fill="#E8BE6B" />
        </g>
      ))}
      {/* Stone castle battlement */}
      <g fill="#DDD0B4" stroke="#4D3D2A" strokeWidth="1.6">
        <rect x="8" y="76" width="104" height="44" />
        {[8, 28, 48, 68, 88, 108].map((bx) => (
          <rect key={bx} x={bx} y="68" width="12" height="12" />
        ))}
        {/* Castle gate */}
        <path d="M48 120 L48 98 A12 12 0 0 1 72 98 L72 120 Z" fill="#4B311D" />
      </g>
      {/* Gilded inner border */}
      <rect x="5" y="5" width="110" height="110" rx="6" fill="none" stroke="#C8963E" strokeWidth="2.5" opacity="0.85" />
      {/* 3+ heraldic emblem */}
      <g transform="translate(10, 10)">
        <circle cx="14" cy="14" r="13" fill="#8C231D" stroke="#E8BE6B" strokeWidth="2" />
        <text x="14" y="18.5" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#FAF1DE" fontFamily="monospace">
          3+
        </text>
      </g>
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* 1. Setup Diagram (static illustrated hexes using TerrainHexSvgGroup)       */
/* -------------------------------------------------------------------------- */

const SETUP_R = 46;
const SETUP_HEXES: ReadonlyArray<{
  id: string;
  x: number;
  y: number;
  terrain: ResourceType;
  number: number;
}> = [
  { id: 'fields', x: 108, y: 66, terrain: 'grain', number: 8 },
  { id: 'forest', x: 188, y: 66, terrain: 'lumber', number: 4 },
  { id: 'hills', x: 148, y: 135, terrain: 'brick', number: 6 },
];

const SETUP_START_RESOURCES: readonly ResourceType[] = ['grain', 'lumber', 'brick'];

export function SetupInteractiveDiagram({
  content,
  locale,
}: {
  content: RulesBookContent['overview'];
  locale: Locale;
}): React.JSX.Element {
  const [step, setStep] = useState<'1' | '2' | '3'>('3');

  return (
    <div className="rounded-sm border border-gold/65 bg-vellum-deep/65 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-headline text-headline-md font-bold text-ink">
          {content.setupTitle}
        </h3>
        <BrassSegmentedControl
          ariaLabel={content.setupTitle}
          value={step}
          onChange={setStep}
          options={content.setupSteps.map((s) => ({
            value: s.step as '1' | '2' | '3',
            label: `${s.step}. ${s.title}`,
          }))}
          buttonClassName="px-2.5 py-1 text-[0.611rem]"
        />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        {step === '1' && (
          <>
            <div>
              <h4 className="font-headline text-title-md font-bold text-crimson">
                {content.setupOrderTitle}
              </h4>
              <p className="mt-1 font-body text-body-md text-ink-soft">
                {content.setupOrderBody}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 rounded-sm border border-gold/55 bg-vellum px-3.5 py-3">
              {[
                { label: translate(locale, 'color.red'), d1: 5, d2: 4, color: '#B82E26', tie: true },
                { label: translate(locale, 'color.blue'), d1: 4, d2: 2, color: '#235B91', tie: false },
                { label: translate(locale, 'color.orange'), d1: 6, d2: 3, color: '#C96A1B', tie: true },
              ].map((roll) => (
                <div
                  key={roll.label}
                  className={`flex flex-col items-center rounded-sm border px-2.5 py-2 ${
                    roll.tie ? 'border-gold bg-gold/18' : 'border-gold/40 bg-vellum-deep/55'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-ink/60"
                    style={{ backgroundColor: roll.color }}
                    aria-hidden="true"
                  />
                  <span className="mt-0.5 font-body text-[0.583rem] font-bold text-ink">
                    {roll.label}
                  </span>
                  <div className="mt-1 flex items-center gap-1">
                    <ArtisanDie value={roll.d1} variant="crimson" className="h-5.5 w-5.5" />
                    <ArtisanDie value={roll.d2} variant="cream" className="h-5.5 w-5.5" />
                  </div>
                  <span className="mt-1 font-mono text-label-sm font-bold text-ink tabular-nums">
                    = {roll.d1 + roll.d2}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        {step === '2' && (
          <>
            <div>
              <h4 className="font-headline text-title-md font-bold text-crimson">
                {content.setupRound1Title}
              </h4>
              <p className="mt-1 font-body text-body-md text-ink-soft">
                {content.setupRound1Body}
              </p>
            </div>
            <svg
              viewBox="0 0 296 196"
              className="mx-auto h-40 w-auto rounded-sm border border-gold/55 bg-[#D4E4EE]"
              role="img"
              aria-label={content.setupRound1Title}
            >
              {SETUP_HEXES.map((h) => (
                <g key={h.id}>
                  <TerrainHexSvgGroup cx={h.x} cy={h.y} r={SETUP_R} terrain={h.terrain} strokeWidth={2.5} />
                  <circle cx={h.x} cy={h.y} r="14" fill="#F6E9C9" stroke="#241912" strokeWidth="1.8" />
                  <text
                    x={h.x}
                    y={h.y + 5}
                    textAnchor="middle"
                    fontSize="13.5"
                    fontWeight="700"
                    fill={h.number === 6 || h.number === 8 ? '#8C231D' : '#241912'}
                  >
                    {h.number}
                  </text>
                </g>
              ))}
              {/* Road */}
              <line x1="148" y1="89" x2="108" y2="112" stroke="#241912" strokeWidth="9" strokeLinecap="round" />
              <line x1="148" y1="89" x2="108" y2="112" stroke="#B82E26" strokeWidth="5.5" strokeLinecap="round" />
              {/* Settlement */}
              <polygon points="148,74 160,84 157,98 139,98 136,84" fill="#B82E26" stroke="#241912" strokeWidth="2" />
              {/* Blocked neighbor markers */}
              {[
                { x: 108, y: 112 },
                { x: 188, y: 112 },
                { x: 148, y: 43 },
              ].map((pt, idx) => (
                <g key={idx}>
                  <circle cx={pt.x} cy={pt.y} r="9" fill="#FAF1DE" stroke="#8C231D" strokeWidth="2" />
                  <path d={`M${pt.x - 4} ${pt.y - 4} L${pt.x + 4} ${pt.y + 4} M${pt.x + 4} ${pt.y - 4} L${pt.x - 4} ${pt.y + 4}`} stroke="#8C231D" strokeWidth="2.2" strokeLinecap="round" />
                </g>
              ))}
            </svg>
          </>
        )}

        {step === '3' && (
          <>
            <div className="space-y-2.5">
              <div>
                <h4 className="font-headline text-title-md font-bold text-crimson">
                  {content.setupRound2Title}
                </h4>
                <p className="mt-1 font-body text-body-md text-ink-soft">
                  {content.setupRound2Body}
                </p>
              </div>
              <p className="font-body text-label-sm font-bold text-ink">
                {content.setupHintCards}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {SETUP_START_RESOURCES.map((res) => (
                  <div
                    key={res}
                    className="flex flex-col items-center rounded-sm border-2 border-gold bg-vellum p-1 shadow-xs"
                  >
                    <div className="h-14 w-11 overflow-hidden rounded-[4px] border border-ink/40">
                      <ResourceCardFace resource={res} className="h-full w-full" />
                    </div>
                    <span className="mt-1 font-body text-[0.556rem] font-bold text-ink">
                      +1 {translate(locale, `resource.${res}`)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <svg
              viewBox="0 0 296 196"
              className="mx-auto h-40 w-auto rounded-sm border border-gold/55 bg-[#D4E4EE]"
              role="img"
              aria-label={content.setupRound2Title}
            >
              {SETUP_HEXES.map((h) => (
                <g key={h.id}>
                  <TerrainHexSvgGroup
                    cx={h.x}
                    cy={h.y}
                    r={SETUP_R}
                    terrain={h.terrain}
                    stroke="#E8BE6B"
                    strokeWidth={4}
                  />
                  <circle cx={h.x} cy={h.y} r="14" fill="#F6E9C9" stroke="#241912" strokeWidth="1.8" />
                  <text
                    x={h.x}
                    y={h.y + 5}
                    textAnchor="middle"
                    fontSize="13.5"
                    fontWeight="700"
                    fill={h.number === 6 || h.number === 8 ? '#8C231D' : '#241912'}
                  >
                    {h.number}
                  </text>
                </g>
              ))}
              {/* Static 2nd settlement marker at center intersection */}
              <circle
                cx={148}
                cy={89}
                r={14}
                fill="#235B91"
                stroke="#E8BE6B"
                strokeWidth={3}
              />
              <text
                x={148}
                y={93.5}
                textAnchor="middle"
                fontSize="13"
                fontWeight="700"
                fill="#FAF1DE"
              >
                ★
              </text>
            </svg>
          </>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Dice Probability Widget (true circular board-style tokens)              */
/* -------------------------------------------------------------------------- */

const TOKEN_NUMBERS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export function DiceProbabilityWidget({
  content,
}: {
  content: RulesBookContent['resources'];
}): React.JSX.Element {
  const [selectedSum, setSelectedSum] = useState<number>(8);
  const prob = useMemo(() => getDiceProbability(selectedSum), [selectedSum]);
  const isRed = selectedSum === 6 || selectedSum === 8;
  const isSeven = selectedSum === 7;

  return (
    <div className="rounded-sm border border-gold/65 bg-vellum-deep/65 p-3.5 sm:p-4">
      <h3 className="font-headline text-headline-md font-bold text-ink">
        {content.diceTitle}
      </h3>
      <p className="mt-1 font-body text-body-md text-ink-soft">
        {content.diceIntro}
      </p>

      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {TOKEN_NUMBERS.map((num) => {
          const info = getDiceProbability(num);
          const active = num === selectedSum;
          const red = num === 6 || num === 8;
          const seven = num === 7;
          return (
            <button
              key={num}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedSum(num)}
              className={`relative flex h-12 w-12 shrink-0 aspect-square cursor-pointer flex-col items-center justify-center rounded-full border-2 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson ${
                active
                  ? seven
                    ? 'scale-108 border-crimson bg-[radial-gradient(circle_at_50%_38%,#FCE8E6_0%,#F0CECA_72%,#DFB2AC_100%)] shadow-[0_4px_10px_rgba(140,35,29,0.35),inset_0_1px_0_rgba(255,255,255,0.65)] ring-2 ring-gold'
                    : 'scale-108 border-[#947650] bg-[radial-gradient(circle_at_50%_38%,#FFF9EC_0%,#F4E8CE_72%,#DFCEAE_100%)] shadow-[0_4px_10px_rgba(36,25,18,0.32),inset_0_1px_0_rgba(255,255,255,0.75)] ring-2 ring-gold'
                  : seven
                    ? 'border-crimson/70 bg-[radial-gradient(circle_at_50%_38%,#F8E4E2_0%,#EBC9C5_75%,#D9ACA6_100%)] shadow-[0_2px_5px_rgba(36,25,18,0.2)] hover:border-crimson'
                    : 'border-[#B8A17E] bg-[radial-gradient(circle_at_50%_38%,#FBF5E9_0%,#F1E5CE_72%,#DFCEAE_100%)] shadow-[0_2px_5px_rgba(36,25,18,0.22),inset_0_1px_0_rgba(255,255,255,0.65)] hover:border-forest'
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-[3px] rounded-full ${
                  seven
                    ? 'border border-dashed border-crimson/65'
                    : 'border border-[#947650]/45'
                }`}
              />
              <span
                className={`relative font-serif text-[1.05rem] font-black leading-none ${
                  red || seven ? 'text-[#C02D27]' : 'text-[#261E18]'
                }`}
              >
                {num}
              </span>
              <span className="relative mt-[3px] flex items-center gap-[2px]" aria-hidden="true">
                {Array.from({ length: Math.min(info.pips, 6) }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-[3px] w-[3px] rounded-full ${
                      red || seven ? 'bg-[#C02D27]' : 'bg-[#261E18]/80'
                    }`}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3.5 rounded-sm border border-gold/55 bg-vellum px-3.5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span
              className={`font-serif text-[1.4rem] font-black leading-none ${
                isRed || isSeven ? 'text-crimson' : 'text-ink'
              }`}
            >
              {prob.sum}
            </span>
            <span className="font-mono text-label-sm font-bold text-ink-soft tabular-nums">
              {prob.ways} {content.diceWaysLabel} ({prob.percent}%)
            </span>
          </div>
          <div className="h-2.5 w-36 overflow-hidden rounded-xs border border-gold/50 bg-vellum-deep">
            <div
              className={`h-full transition-all duration-200 ${
                isRed || isSeven ? 'bg-crimson' : 'bg-forest'
              }`}
              style={{ width: `${(prob.ways / 6) * 100}%` }}
            />
          </div>
        </div>

        <div className="mt-2.5">
          <div className="mb-1.5 font-body text-[0.611rem] font-bold text-ink-soft">
            {content.dicePairsLabel}
          </div>
          <div className="flex flex-wrap gap-2">
            {prob.pairs.map(([d1, d2]) => (
              <div
                key={`${d1}-${d2}`}
                className="inline-flex items-center gap-1 rounded-sm border border-gold/45 bg-vellum-deep/75 px-1.5 py-1"
              >
                <ArtisanDie value={d1} variant="crimson" className="h-5 w-5" />
                <ArtisanDie value={d2} variant="cream" className="h-5 w-5" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Turn Production & Robber Simulator (Distance-Rule Valid 4-Hex Cluster!) */
/* -------------------------------------------------------------------------- */

const SIM_R = 46;
const SIM_HEXES: ReadonlyArray<{
  id: 'forest' | 'fields' | 'hills' | 'mountains';
  x: number;
  y: number;
  terrain: ResourceType;
  number: number;
}> = [
  { id: 'forest', x: 90, y: 72, terrain: 'lumber', number: 4 },
  { id: 'fields', x: 169.7, y: 72, terrain: 'grain', number: 8 },
  { id: 'hills', x: 129.8, y: 141, terrain: 'brick', number: 6 },
  { id: 'mountains', x: 209.5, y: 141, terrain: 'ore', number: 9 },
];

export function TurnAndRobberSimulator({
  content,
  locale,
}: {
  content: RulesBookContent['turn'];
  locale: Locale;
}): React.JSX.Element {
  const [robberHex, setRobberHex] = useState<'forest' | 'fields' | 'hills' | 'mountains'>('hills');
  const [lastRoll, setLastRoll] = useState<number>(8);

  const matchedHex = SIM_HEXES.find((h) => h.number === lastRoll) ?? null;
  const isBlocked = matchedHex !== null && matchedHex.id === robberHex;

  const redGets =
    matchedHex !== null &&
    !isBlocked &&
    (matchedHex.id === 'forest' || matchedHex.id === 'fields' || matchedHex.id === 'hills');
  const blueGets =
    matchedHex !== null &&
    !isBlocked &&
    (matchedHex.id === 'fields' || matchedHex.id === 'mountains');

  const handleRandomRoll = () => {
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    setLastRoll(d1 + d2);
  };

  return (
    <div className="space-y-3.5">
      <div className="rounded-sm border border-gold/65 bg-vellum-deep/65 p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-headline text-headline-md font-bold text-ink">
              {content.simTitle}
            </h3>
            <p className="mt-0.5 font-body text-label-sm text-ink-soft">
              {content.simIntro}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[4, 6, 8, 9, 7].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setLastRoll(num)}
                className={`cursor-pointer rounded-sm border px-2.5 py-1 font-mono text-label-sm font-bold tabular-nums transition-colors ${
                  lastRoll === num
                    ? num === 7
                      ? 'border-gold-bright bg-crimson text-vellum'
                      : 'border-gold bg-forest text-gold-bright'
                    : 'border-gold/60 bg-vellum text-ink hover:bg-vellum-deep'
                }`}
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              onClick={handleRandomRoll}
              className="artisan-btn-crimson inline-flex cursor-pointer items-center gap-1 rounded-sm px-2.5 py-1 font-body text-label-sm font-bold"
            >
              <Dices className="h-3.5 w-3.5" />
              <span>{content.simRollRandom}</span>
            </button>
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
          <div className="flex flex-col items-center gap-1">
            <svg
              viewBox="0 0 296 208"
              className="h-44 w-auto rounded-sm border border-gold/55 bg-[#D4E4EE]"
              role="group"
              aria-label={content.simTitle}
            >
              {SIM_HEXES.map((h) => {
                const isMatched = h.number === lastRoll;
                const hasRobber = h.id === robberHex;
                return (
                  <g
                    key={h.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${translate(locale, `resource.${h.terrain}`)} ${h.number}`}
                    aria-pressed={hasRobber}
                    onClick={() => setRobberHex(h.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setRobberHex(h.id);
                      }
                    }}
                    className="cursor-pointer outline-none"
                  >
                    <TerrainHexSvgGroup
                      cx={h.x}
                      cy={h.y}
                      r={SIM_R}
                      terrain={h.terrain}
                      stroke={isMatched && !hasRobber ? '#E8BE6B' : hasRobber ? '#8C231D' : undefined}
                      strokeWidth={isMatched || hasRobber ? 4.4 : 2.5}
                    />
                    <circle
                      cx={h.x}
                      cy={h.y}
                      r="14.5"
                      fill={hasRobber ? '#E7C8C4' : '#F6E9C9'}
                      stroke={hasRobber ? '#8C231D' : '#241912'}
                      strokeWidth="1.9"
                    />
                    <text
                      x={h.x}
                      y={h.y + 5}
                      textAnchor="middle"
                      fontSize="14"
                      fontWeight="700"
                      fill={h.number === 6 || h.number === 8 ? '#8C231D' : '#241912'}
                    >
                      {h.number}
                    </text>
                    {hasRobber && (
                      <g transform={`translate(${h.x + 15}, ${h.y - 23})`}>
                        <path
                          d="M0,18 L4,7 A5,5 0 1,1 12,7 L16,18 Z"
                          fill="#2B2725"
                          stroke="#FAF1DE"
                          strokeWidth="1.6"
                        />
                        <circle cx="8" cy="11" r="2" fill="#E8BE6B" />
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Visual hint showing distance-rule spacing (2 edges between Red & Blue) */}
              <polyline
                points="129.8,95 169.7,118 209.5,95"
                fill="none"
                stroke="#FAF1DE"
                strokeWidth="2.2"
                strokeDasharray="3 4"
                opacity="0.7"
              />

              {/* Red Settlement at (129.8, 95): touches Forest #4, Fields #8, Hills #6 */}
              <g transform="translate(129.8, 95)">
                <polygon
                  points="0,-13 12,-3 9,10 -9,10 -12,-3"
                  fill="#B82E26"
                  stroke="#FAF1DE"
                  strokeWidth="2.1"
                />
              </g>
              {/* Blue City at (209.5, 95): touches Fields #8 & Mountains #9 (2 edges away!) */}
              <g transform="translate(209.5, 95)">
                <path
                  d="M-13,10 L-13,-3 L-5,-11 L3,-3 L3,-9 L13,-9 L13,10 Z"
                  fill="#235B91"
                  stroke="#FAF1DE"
                  strokeWidth="2.1"
                />
              </g>
            </svg>
            <span className="font-body text-[0.583rem] font-bold text-ink-soft">
              {content.simMoveRobberHint}
            </span>
          </div>

          <div className="space-y-2 rounded-sm border border-gold/55 bg-vellum p-3">
            <div className="flex items-center gap-2">
              <span className="rounded-sm border border-gold bg-forest px-2 py-0.5 font-mono text-label-sm font-bold text-gold-bright tabular-nums">
                {content.simLastRoll}: {lastRoll}
              </span>
            </div>

            {lastRoll === 7 ? (
              <p className="rounded-sm border border-crimson/55 bg-crimson/12 px-2.5 py-2 font-body text-body-md font-bold text-crimson">
                {content.simSevenTriggered}
              </p>
            ) : !matchedHex ? (
              <p className="font-body text-body-md text-ink-soft">
                {content.simNoPayout}
              </p>
            ) : isBlocked ? (
              <div className="rounded-sm border border-crimson/55 bg-crimson/12 px-2.5 py-2 font-body text-body-md font-bold text-crimson">
                {translate(locale, `resource.${matchedHex.terrain}`)} #{matchedHex.number} — {content.simBlocked}
              </div>
            ) : (
              <div className="space-y-2">
                {redGets && (
                  <div className="flex items-center gap-2 rounded-sm border border-gold/45 bg-vellum-deep/75 px-2.5 py-1.5">
                    <div className="h-10 w-8 shrink-0 overflow-hidden rounded-[3px] border border-ink/40">
                      <ResourceCardFace resource={matchedHex.terrain} className="h-full w-full" />
                    </div>
                    <div className="min-w-0 font-body text-label-sm">
                      <div className="font-bold text-player-red">{content.simSettlementLabel}</div>
                      <div className="text-ink-soft">
                        +1 {translate(locale, `resource.${matchedHex.terrain}`)}
                      </div>
                    </div>
                  </div>
                )}
                {blueGets && (
                  <div className="flex items-center gap-2 rounded-sm border border-gold/45 bg-vellum-deep/75 px-2.5 py-1.5">
                    <div className="flex shrink-0 -space-x-3">
                      {[0, 1].map((idx) => (
                        <div
                          key={idx}
                          className="h-10 w-8 overflow-hidden rounded-[3px] border border-ink/40 shadow-xs"
                        >
                          <ResourceCardFace resource={matchedHex.terrain} className="h-full w-full" />
                        </div>
                      ))}
                    </div>
                    <div className="min-w-0 font-body text-label-sm">
                      <div className="font-bold text-player-blue">{content.simCityLabel}</div>
                      <div className="text-ink-soft">
                        +2 {translate(locale, `resource.${matchedHex.terrain}`)}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Static Illustrated 9-Card Discard Example */}
      <div className="rounded-sm border border-gold/65 bg-vellum-deep/65 p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-headline text-title-md font-bold text-ink">
            {content.discardTitle}
          </h3>
          <span className="rounded-sm border border-crimson/70 bg-crimson px-2 py-0.5 font-mono text-label-sm font-bold text-vellum tabular-nums">
            {content.discardBadge}
          </span>
        </div>

        <p className="mt-1.5 font-body text-body-md text-ink-soft">
          {content.discardBody}
        </p>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-gold/45 bg-vellum px-3.5 py-2.5">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {Array.from({ length: 9 }).map((_, idx) => {
              const dropped = idx >= 5;
              return (
                <span
                  key={idx}
                  className={`inline-block h-7 w-4.5 rounded-[2px] border shadow-xs ${
                    dropped
                      ? 'border-crimson bg-crimson/35 opacity-65'
                      : 'border-gold bg-forest/90'
                  }`}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3 font-body text-label-sm font-bold">
            <span className="inline-flex items-center gap-1.5 text-forest">
              <span className="h-3 w-3 rounded-[2px] border border-gold bg-forest/90" />
              {content.discardKeptLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 text-crimson">
              <span className="h-3 w-3 rounded-[2px] border border-crimson bg-crimson/35" />
              {content.discardDroppedLabel}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Maritime Harbor Rate Calculator                                         */
/* -------------------------------------------------------------------------- */

export function HarborRateCalculator({
  content,
  locale,
}: {
  content: RulesBookContent['trade'];
  locale: Locale;
}): React.JSX.Element {
  const [mode, setMode] = useState<'bank' | 'generic' | 'specific'>('specific');
  const [giveResource, setGiveResource] = useState<ResourceType>('lumber');
  const [wantResource, setWantResource] = useState<ResourceType>('ore');

  const rate = mode === 'bank' ? 4 : mode === 'generic' ? 3 : 2;

  return (
    <div className="rounded-sm border border-gold/65 bg-vellum-deep/65 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-headline text-headline-md font-bold text-ink">
          {content.calcTitle}
        </h3>
        <BrassSegmentedControl
          ariaLabel={content.calcTitle}
          value={mode}
          onChange={setMode}
          options={[
            {
              value: 'bank' as const,
              label: (
                <span className="inline-flex items-center gap-1">
                  <span>{content.calcBankLabel}</span>
                  <span className="font-mono font-bold tabular-nums">4:1</span>
                </span>
              ),
            },
            {
              value: 'generic' as const,
              label: (
                <span className="inline-flex items-center gap-1">
                  <span>{content.calcGenericLabel}</span>
                  <span className="font-mono font-bold tabular-nums">3:1</span>
                </span>
              ),
            },
            {
              value: 'specific' as const,
              label: (
                <span className="inline-flex items-center gap-1">
                  <span>{content.calcPort2Label}</span>
                  <span className="font-mono font-bold tabular-nums">2:1</span>
                </span>
              ),
            },
          ]}
          buttonClassName="px-2.5 py-1"
        />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <div className="mb-1.5 font-body text-label-sm font-bold text-ink-soft">
            {content.calcGiveLabel} (<span className="font-mono tabular-nums">{rate}×</span>)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {RESOURCE_TYPES.map((res) => {
              const active = res === giveResource;
              return (
                <button
                  key={res}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setGiveResource(res);
                    if (res === wantResource) {
                      const next = RESOURCE_TYPES.find((r) => r !== res) ?? 'ore';
                      setWantResource(next);
                    }
                  }}
                  className={`flex cursor-pointer flex-col items-center rounded-sm border p-1 transition-colors ${
                    active
                      ? 'border-2 border-crimson bg-vellum shadow-xs'
                      : 'border-gold/50 bg-vellum-deep/60 hover:bg-vellum'
                  }`}
                >
                  <div className="h-9 w-7 overflow-hidden rounded-[2px] border border-ink/40">
                    <ResourceCardFace resource={res} className="h-full w-full" />
                  </div>
                  <span className="mt-0.5 font-body text-[0.556rem] font-bold text-ink">
                    {translate(locale, `resource.${res}`)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="mb-1.5 font-body text-label-sm font-bold text-ink-soft">
            {content.calcGetLabel} (<span className="font-mono tabular-nums">1×</span>)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {RESOURCE_TYPES.filter((r) => r !== giveResource).map((res) => {
              const active = res === wantResource;
              return (
                <button
                  key={res}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setWantResource(res)}
                  className={`flex cursor-pointer flex-col items-center rounded-sm border p-1 transition-colors ${
                    active
                      ? 'border-2 border-forest bg-vellum shadow-xs'
                      : 'border-gold/50 bg-vellum-deep/60 hover:bg-vellum'
                  }`}
                >
                  <div className="h-9 w-7 overflow-hidden rounded-[2px] border border-ink/40">
                    <ResourceCardFace resource={res} className="h-full w-full" />
                  </div>
                  <span className="mt-0.5 font-body text-[0.556rem] font-bold text-ink">
                    {translate(locale, `resource.${res}`)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Official manual visual card equation */}
      <div className="mt-3.5 flex flex-wrap items-center justify-center gap-3 rounded-sm border border-gold/60 bg-vellum px-4 py-3">
        <div className="flex items-center gap-1.5">
          {Array.from({ length: rate }).map((_, idx) => (
            <div
              key={idx}
              className="h-15 w-12 overflow-hidden rounded-[5px] border-2 border-ink/60 shadow-sm"
            >
              <ResourceCardFace resource={giveResource} className="h-full w-full" />
            </div>
          ))}
        </div>
        <div className="flex flex-col items-center">
          <span className="inline-flex items-center gap-1 rounded-sm border border-gold bg-forest px-2 py-0.5 font-mono text-label-sm font-bold text-gold-bright tabular-nums">
            <Anchor className="h-3 w-3" />
            {rate}:1
          </span>
          <span className="mt-0.5 font-headline text-[1.4rem] font-bold leading-none text-crimson">
            →
          </span>
        </div>
        <div className="h-15 w-12 overflow-hidden rounded-[5px] border-2 border-forest shadow-md ring-2 ring-gold/70">
          <ResourceCardFace resource={wantResource} className="h-full w-full" />
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Static Distance Rule Diagram & Longest Road Comparison Diagram          */
/* -------------------------------------------------------------------------- */

const DIST_VERTICES: ReadonlyArray<{
  id: string;
  x: number;
  y: number;
  state: 'existing' | 'blocked' | 'valid';
}> = [
  { id: 'v_exist', x: 108, y: 92, state: 'existing' },
  { id: 'v_b1', x: 108, y: 46, state: 'blocked' },
  { id: 'v_b2', x: 148, y: 115, state: 'blocked' },
  { id: 'v_b3', x: 68, y: 115, state: 'blocked' },
  { id: 'v_ok1', x: 188, y: 92, state: 'valid' },
  { id: 'v_ok2', x: 148, y: 23, state: 'valid' },
  { id: 'v_ok3', x: 188, y: 46, state: 'valid' },
  { id: 'v_ok4', x: 68, y: 161, state: 'valid' },
  { id: 'v_ok5', x: 148, y: 161, state: 'valid' },
];

export function PlacementRulesDiagram({
  content,
}: {
  content: RulesBookContent['building'];
}): React.JSX.Element {
  return (
    <div className="rounded-sm border border-gold/65 bg-vellum-deep/65 p-3.5 sm:p-4">
      <div className="grid gap-3.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div>
          <h3 className="font-headline text-headline-md font-bold text-ink">
            {content.distanceTitle}
          </h3>
          <p className="mt-1 font-body text-body-md text-ink-soft">
            {content.distanceBody}
          </p>
          <div className="mt-3 flex flex-wrap gap-3 font-body text-label-sm font-bold text-ink-soft">
            <span className="inline-flex items-center gap-1.5">
              <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full border-2 border-[#3B6E2A] bg-vellum">
                <Check className="h-2.5 w-2.5 text-[#3B6E2A]" />
              </span>
              {content.distanceLegendFree}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full border-2 border-crimson bg-[#F4DCD8]">
                <X className="h-2.5 w-2.5 text-crimson" />
              </span>
              {content.distanceLegendBlocked}
            </span>
          </div>
        </div>

        <svg
          viewBox="0 0 256 184"
          className="mx-auto h-40 w-auto rounded-sm border border-gold/55 bg-[#D4E4EE]"
          role="img"
          aria-label={content.distanceTitle}
        >
          {/* Three illustrated pointy-top hexes */}
          <TerrainHexSvgGroup cx={148} cy={69} r={46} terrain="wool" strokeWidth={2.5} />
          <TerrainHexSvgGroup cx={108} cy={138} r={46} terrain="grain" strokeWidth={2.5} />
          <TerrainHexSvgGroup cx={188} cy={138} r={46} terrain="ore" strokeWidth={2.5} />
          {/* Red road network */}
          <line x1="108" y1="92" x2="148" y2="115" stroke="#241912" strokeWidth="8" strokeLinecap="round" />
          <line x1="108" y1="92" x2="148" y2="115" stroke="#B82E26" strokeWidth="4.8" strokeLinecap="round" />
          <line x1="148" y1="115" x2="188" y2="92" stroke="#241912" strokeWidth="8" strokeLinecap="round" />
          <line x1="148" y1="115" x2="188" y2="92" stroke="#B82E26" strokeWidth="4.8" strokeLinecap="round" />

          {DIST_VERTICES.map((v) => {
            if (v.state === 'existing') {
              return (
                <polygon
                  key={v.id}
                  points={`${v.x},${v.y - 13} ${v.x + 12},${v.y - 3} ${v.x + 9},${v.y + 10} ${v.x - 9},${v.y + 10} ${v.x - 12},${v.y - 3}`}
                  fill="#B82E26"
                  stroke="#FAF1DE"
                  strokeWidth="2.2"
                />
              );
            }
            const valid = v.state === 'valid';
            return (
              <g key={v.id}>
                <circle
                  cx={v.x}
                  cy={v.y}
                  r={10.5}
                  fill={valid ? '#FAF1DE' : '#F4DCD8'}
                  stroke={valid ? '#3B6E2A' : '#8C231D'}
                  strokeWidth={2.2}
                />
                {valid ? (
                  <path
                    d={`M${v.x - 4.5} ${v.y} L${v.x - 1.2} ${v.y + 3.5} L${v.x + 5} ${v.y - 3.5}`}
                    fill="none"
                    stroke="#3B6E2A"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : (
                  <path
                    d={`M${v.x - 4} ${v.y - 4} L${v.x + 4} ${v.y + 4} M${v.x + 4} ${v.y - 4} L${v.x - 4} ${v.y + 4}`}
                    stroke="#8C231D"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function LongestRoadComparisonDiagram({
  content,
}: {
  content: RulesBookContent['victory'];
}): React.JSX.Element {
  return (
    <div className="rounded-sm border border-gold/65 bg-vellum-deep/65 p-3.5 sm:p-4">
      <h3 className="font-headline text-headline-md font-bold text-ink">
        {content.longestRoadDiagramTitle}
      </h3>
      <p className="mt-1 font-body text-body-md text-ink-soft">
        {content.longestRoadDiagramCaption}
      </p>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {/* Winner: continuous 6 */}
        <div className="rounded-sm border-2 border-gold bg-vellum p-2.5">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-body text-label-sm font-bold text-player-red">
              <Route className="h-3.5 w-3.5" />
              {content.longestRoadWinnerBadge}
            </span>
            <span className="rounded-sm border border-gold bg-forest px-1.5 py-0.5 font-mono text-[0.583rem] font-bold text-gold-bright">
              {content.awards[0].vpBadge}
            </span>
          </div>
          <svg viewBox="0 0 260 66" className="h-14 w-full" aria-hidden="true">
            <polyline
              points="18,46 58,20 98,46 138,20 178,46 218,20 242,46"
              fill="none"
              stroke="#241912"
              strokeWidth="10"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <polyline
              points="18,46 58,20 98,46 138,20 178,46 218,20 242,46"
              fill="none"
              stroke="#B82E26"
              strokeWidth="6"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {['1', '2', '3', '4', '5', '6'].map((label, idx) => {
              const coords = [
                [38, 33],
                [78, 33],
                [118, 33],
                [158, 33],
                [198, 33],
                [230, 33],
              ][idx];
              return (
                <g key={label}>
                  <circle cx={coords[0]} cy={coords[1]} r="9" fill="#FAF1DE" stroke="#241912" strokeWidth="1.6" />
                  <text x={coords[0]} y={coords[1] + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#241912">
                    {label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Broken: 4 + 3 */}
        <div className="rounded-sm border border-gold/55 bg-vellum/80 p-2.5">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-body text-label-sm font-bold text-player-orange">
              <Route className="h-3.5 w-3.5" />
              {content.longestRoadBrokenBadge}
            </span>
          </div>
          <svg viewBox="0 0 260 66" className="h-14 w-full" aria-hidden="true">
            <polyline
              points="14,46 48,20 82,46 116,20 148,40"
              fill="none"
              stroke="#241912"
              strokeWidth="9.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <polyline
              points="14,46 48,20 82,46 116,20 148,40"
              fill="none"
              stroke="#C96A1B"
              strokeWidth="5.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <polyline
              points="148,40 182,20 214,46 246,20"
              fill="none"
              stroke="#241912"
              strokeWidth="9.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <polyline
              points="148,40 182,20 214,46 246,20"
              fill="none"
              stroke="#C96A1B"
              strokeWidth="5.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {/* Splitting Red Settlement */}
            <polygon
              points="148,23 160,34 157,48 139,48 136,34"
              fill="#B82E26"
              stroke="#FAF1DE"
              strokeWidth="2.2"
            />
            <text x="72" y="59" textAnchor="middle" fontSize="11" fontWeight="700" fill="#5C493A">
              4
            </text>
            <text x="206" y="59" textAnchor="middle" fontSize="11" fontWeight="700" fill="#5C493A">
              3
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Procedural Cartographic Map Preview for Seafarers Scenarios                */
/* -------------------------------------------------------------------------- */

const HARBOR_DOT_COLOR: Record<HarborType, string> = {
  generic: '#3C6E94',
  lumber: '#2F6343',
  brick: '#B95F3C',
  wool: '#6F9F3E',
  grain: '#C8922E',
  ore: '#5A6573',
};

const PLAYER_START_HEX_COLORS = [
  '#B82E26',
  '#2B5B84',
  '#D47B1E',
  '#EDE4D3',
  '#2E7D47',
  '#76448A',
] as const;

export function SeafarersScenarioMapSvg({
  scenarioId,
  playerCount,
  locale,
}: {
  scenarioId: SeafarersScenarioId;
  playerCount: 3 | 4 | 5 | 6;
  locale: Locale;
}): React.JSX.Element {
  const board = useMemo(
    () =>
      generateSeafarersBoard(
        {
          scenarioId,
          mapVariant: 'official',
          newWorldGoldRivers: true,
        },
        playerCount,
        42,
      ),
    [scenarioId, playerCount],
  );

  const hexR = 0.98;
  const { minX, minZ, width, height } = useMemo(() => {
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (const h of board.hexes) {
      x0 = Math.min(x0, h.x - 1.05);
      x1 = Math.max(x1, h.x + 1.05);
      z0 = Math.min(z0, h.z - 1.05);
      z1 = Math.max(z1, h.z + 1.05);
    }
    const pad = 0.72;
    return {
      minX: x0 - pad,
      minZ: z0 - pad,
      width: x1 - x0 + pad * 2,
      height: z1 - z0 + pad * 2,
    };
  }, [board]);

  const patrolPoints = useMemo(() => {
    const loop = board.piratePatrolHexIds;
    if (!loop || loop.length < 2) return null;
    return loop
      .map((hid) => board.hexes[hid])
      .filter(Boolean)
      .map((h) => `${h.x.toFixed(2)},${h.z.toFixed(2)}`)
      .join(' ');
  }, [board]);

  const foreignPerimeterEdges = useMemo(() => {
    const hexById = new Map(board.hexes.map((h) => [h.id, h]));
    const vertexById = new Map(board.vertices.map((v) => [v.id, v]));
    const segs: Array<{ id: number; x1: number; y1: number; x2: number; y2: number }> = [];
    for (const edge of board.edges) {
      let foreignCount = 0;
      for (const hid of edge.hexIds) {
        const h = hexById.get(hid);
        if (h && h.isForeignZone && h.terrain !== 'sea' && h.terrain !== 'fog') {
          foreignCount++;
        }
      }
      if (foreignCount === 1) {
        const v0 = vertexById.get(edge.vertexIds[0]);
        const v1 = vertexById.get(edge.vertexIds[1]);
        if (v0 && v1) {
          segs.push({ id: edge.id, x1: v0.x, y1: v0.z, x2: v1.x, y2: v1.z });
        }
      }
    }
    return segs;
  }, [board]);

  const legendItems = useMemo(() => {
    const items: Array<{ color: string; label: string; shape?: 'circle' | 'dashed' | 'line' | 'text'; text?: string }> = [];
    const ua = locale === 'ua';
    if (board.hexes.some((h) => h.terrain === 'fog')) {
      items.push({ color: '#BAC7CC', label: ua ? 'Туман' : 'Fog tile' });
    }
    if (foreignPerimeterEdges.length > 0) {
      items.push({ color: '#DC2626', shape: 'line', label: ua ? 'Чужі острови' : 'Foreign islands' });
    }
    if (board.vertices.some((v) => v.tribeGift)) {
      items.push({ color: '#C8963E', shape: 'text', text: '+1', label: ua ? 'Дар ПО' : 'VP gift' });
      items.push({ color: '#1F4172', shape: 'text', text: '?', label: ua ? 'Карта розвитку' : 'Dev card' });
      items.push({ color: '#3C6E94', shape: 'text', text: '⚓', label: ua ? 'Подарований порт' : 'Gift harbor' });
    }
    if (board.vertices.some((v) => v.nativeVillage)) {
      items.push({ color: '#6E3B7E', label: ua ? 'Село з тканиною' : 'Native village (cloth)' });
    }
    if (board.vertices.some((v) => v.pirateFortress)) {
      items.push({ color: '#241912', label: ua ? 'Піратська фортеця' : 'Pirate fortress' });
      items.push({ color: '#B82E26', shape: 'dashed', label: ua ? 'Маршрут флоту' : 'Patrol loop' });
    }
    if (board.vertices.some((v) => v.wonderSite)) {
      items.push({ color: '#C8963E', shape: 'text', text: 'W', label: ua ? 'Майданчик чуда' : 'Wonder site' });
    }
    if (board.vertices.some((v) => v.wonderSite === 'lighthouse')) {
      items.push({ color: '#1F4172', shape: 'text', text: 'L', label: ua ? 'Маяк (протока)' : 'Lighthouse (strait)' });
    }
    if ((board.pirateSafeHexIds?.length ?? 0) > 0) {
      items.push({ color: '#8C231D', shape: 'text', text: '!', label: ua ? 'Безпечна зона (пірат не грабує)' : 'Pirate safe zone' });
    }
    if (board.vertices.some((v) => v.forbiddenSetup)) {
      items.push({ color: '#B82E26', shape: 'text', text: '!', label: ua ? 'Старт заборонено' : 'No setup' });
    }
    return items;
  }, [board, foreignPerimeterEdges.length, locale]);

  return (
    <div className="rounded-sm border-2 border-gold bg-[#3E2716] p-2 shadow-sm">
      <div className="overflow-hidden rounded-[2px] border border-gold/60 bg-[#1B5780]">
        <svg
          viewBox={`${minX.toFixed(2)} ${minZ.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)}`}
          className="h-auto max-h-[20rem] w-full"
          role="img"
          aria-label={scenarioId}
        >
          <rect
            x={minX}
            y={minZ}
            width={width}
            height={height}
            fill="#1B5780"
          />

          {/* Land & sea hexes */}
          {board.hexes.map((hex) => {
            const pts: string[] = [];
            for (let i = 0; i < 6; i++) {
              const a = (Math.PI / 180) * (60 * i + 30);
              pts.push(
                `${(hex.x + hexR * Math.cos(a)).toFixed(2)},${(hex.z + hexR * Math.sin(a)).toFixed(2)}`,
              );
            }
            const pal = TERRAIN_FILLS[hex.terrain];
            const isLand = hex.terrain !== 'sea' && hex.terrain !== 'fog';
            return (
              <g key={`mhex-${hex.id}`}>
                {hex.terrain === 'fog' ? (
                  <TerrainHexSvgGroup
                    cx={hex.x}
                    cy={hex.z}
                    r={hexR}
                    terrain="fog"
                    stroke="#143B57"
                    strokeWidth={0.04}
                  />
                ) : (
                  <polygon
                    points={pts.join(' ')}
                    fill={isLand ? '#E6D2A2' : pal.fill}
                    stroke="#143B57"
                    strokeWidth={0.04}
                    strokeLinejoin="round"
                  />
                )}
                {isLand && (
                  <TerrainHexSvgGroup
                    cx={hex.x}
                    cy={hex.z}
                    r={hexR * 0.87}
                    terrain={hex.terrain}
                    strokeWidth={0.035}
                    showRobberOnDesert={false}
                  />
                )}
                {hex.number !== null && (
                  <g>
                    <circle
                      cx={hex.x}
                      cy={hex.z}
                      r={0.3}
                      fill="#FAF1DE"
                      stroke="#241912"
                      strokeWidth={0.045}
                    />
                    <text
                      x={hex.x}
                      y={hex.z + 0.025}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize="0.31"
                      fontWeight="800"
                      fill={hex.number === 6 || hex.number === 8 ? '#B82E26' : '#241912'}
                    >
                      {hex.number}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Crisp red perimeter outline around foreign islands */}
          {foreignPerimeterEdges.length > 0 && (
            <g pointerEvents="none">
              {foreignPerimeterEdges.map((seg) => (
                <line
                  key={`fpc-${seg.id}`}
                  x1={seg.x1}
                  y1={seg.y1}
                  x2={seg.x2}
                  y2={seg.y2}
                  stroke="#FFF4DC"
                  strokeWidth={0.19}
                  strokeLinecap="round"
                  opacity={0.78}
                />
              ))}
              {foreignPerimeterEdges.map((seg) => (
                <line
                  key={`fp-${seg.id}`}
                  x1={seg.x1}
                  y1={seg.y1}
                  x2={seg.x2}
                  y2={seg.y2}
                  stroke="#DC2626"
                  strokeWidth={0.115}
                  strokeLinecap="round"
                />
              ))}
            </g>
          )}

          {/* S7 Pirate Patrol Loop */}
          {patrolPoints && (
            <polygon
              points={patrolPoints}
              fill="none"
              stroke="#E8655B"
              strokeWidth={0.11}
              strokeDasharray="0.28 0.22"
              strokeLinejoin="round"
              opacity={0.9}
            />
          )}

          {/* S7 5–6 Pirate Safe Hex Marker */}
          {(board.pirateSafeHexIds ?? []).map((hid) => {
            const hex = board.hexes[hid];
            if (!hex) return null;
            return (
              <g key={`safe-${hid}`}>
                <circle
                  cx={hex.x}
                  cy={hex.z}
                  r={0.36}
                  fill="#8C231D"
                  stroke="#FAF1DE"
                  strokeWidth={0.07}
                />
                <text
                  x={hex.x}
                  y={hex.z + 0.03}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="0.42"
                  fontWeight="900"
                  fill="#FAF1DE"
                >
                  !
                </text>
              </g>
            );
          })}

          {/* Harbors */}
          {board.harbors.map((h) => {
            const hx = h.x + Math.cos(h.angleRad) * 0.28;
            const hz = h.z + Math.sin(h.angleRad) * 0.28;
            return (
              <g key={`mharb-${h.id}`}>
                <circle
                  cx={hx}
                  cy={hz}
                  r={0.26}
                  fill={HARBOR_DOT_COLOR[h.type]}
                  stroke="#FAF1DE"
                  strokeWidth={0.05}
                />
                <text
                  x={hx}
                  y={hz + 0.02}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="0.18"
                  fontWeight="800"
                  fill="#FAF1DE"
                >
                  {h.type === 'generic' ? '3:1' : '2:1'}
                </text>
              </g>
            );
          })}

          {/* Pre-placed starting buildings (S7) */}
          {board.vertices.map((v) =>
            v.building ? (
              <circle
                key={`mb-${v.id}`}
                cx={v.x}
                cy={v.z}
                r={0.23}
                fill={PLAYER_START_HEX_COLORS[v.building.playerId] ?? '#B82E26'}
                stroke="#FAF1DE"
                strokeWidth={0.06}
              />
            ) : null,
          )}

          {/* Special Scenario Vertex Markers */}
          {board.vertices.map((v) => (
            <React.Fragment key={`mv-${v.id}`}>
              {v.tribeGift && (
                <g>
                  <circle
                    cx={v.x}
                    cy={v.z}
                    r={0.3}
                    fill={
                      v.tribeGift.kind === 'vp'
                        ? '#FAF1DE'
                        : v.tribeGift.kind === 'dev_card'
                          ? '#1F4172'
                          : '#3C6E94'
                    }
                    stroke="#C8963E"
                    strokeWidth={0.06}
                  />
                  <text
                    x={v.x}
                    y={v.z + 0.02}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={v.tribeGift.kind === 'vp' ? '0.26' : '0.3'}
                    fontWeight="900"
                    fill={v.tribeGift.kind === 'vp' ? '#1B2E24' : '#FAF1DE'}
                  >
                    {v.tribeGift.kind === 'vp' ? '+1' : v.tribeGift.kind === 'dev_card' ? '?' : '⚓'}
                  </text>
                </g>
              )}

              {v.nativeVillage && (
                <g>
                  <circle
                    cx={v.x}
                    cy={v.z}
                    r={0.28}
                    fill="#6E3B7E"
                    stroke="#E8BE6B"
                    strokeWidth={0.055}
                  />
                  <text
                    x={v.x}
                    y={v.z + 0.02}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="0.25"
                    fontWeight="800"
                    fill="#FAF1DE"
                  >
                    {v.nativeVillage.number}
                  </text>
                </g>
              )}

              {v.pirateFortress && (
                <g>
                  <circle
                    cx={v.x}
                    cy={v.z}
                    r={0.3}
                    fill="#241912"
                    stroke={PLAYER_START_HEX_COLORS[v.pirateFortress.ownerPlayerId] ?? '#E8BE6B'}
                    strokeWidth={0.08}
                  />
                  <text
                    x={v.x}
                    y={v.z + 0.02}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="0.26"
                    fontWeight="900"
                    fill="#FAF1DE"
                  >
                    3
                  </text>
                </g>
              )}

              {v.wonderSite && (
                <g>
                  <circle
                    cx={v.x}
                    cy={v.z}
                    r={0.26}
                    fill={v.wonderSite === 'lighthouse' ? '#1F4172' : '#1B2E24'}
                    stroke="#E8BE6B"
                    strokeWidth={0.06}
                  />
                  <text
                    x={v.x}
                    y={v.z + 0.02}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="0.23"
                    fontWeight="900"
                    fill="#E8BE6B"
                  >
                    {v.wonderSite === 'lighthouse' ? 'L' : 'W'}
                  </text>
                </g>
              )}

              {v.forbiddenSetup && !v.wonderSite && (
                <g>
                  <circle
                    cx={v.x}
                    cy={v.z}
                    r={0.23}
                    fill="#8C231D"
                    stroke="#FAF1DE"
                    strokeWidth={0.05}
                  />
                  <text
                    x={v.x}
                    y={v.z + 0.02}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="0.28"
                    fontWeight="900"
                    fill="#FAF1DE"
                  >
                    !
                  </text>
                </g>
              )}
            </React.Fragment>
          ))}
        </svg>
      </div>

      {legendItems.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 px-1 font-body text-[0.611rem] font-bold text-vellum">
          {legendItems.map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1.5">
              {item.shape === 'dashed' ? (
                <span
                  className="inline-block h-0.5 w-4 border-t-2 border-dashed"
                  style={{ borderColor: item.color }}
                />
              ) : item.shape === 'line' ? (
                <span
                  className="inline-block h-0.5 w-4 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
              ) : item.shape === 'text' ? (
                <span
                  className="inline-flex h-4 w-4 items-center justify-center rounded-sm border border-gold text-[0.556rem] font-black text-vellum"
                  style={{ backgroundColor: item.color }}
                >
                  {item.text}
                </span>
              ) : (
                <span
                  className="inline-block h-3 w-3 rounded-[2px] border border-gold/80"
                  style={{ backgroundColor: item.color }}
                />
              )}
              <span>{item.label}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
