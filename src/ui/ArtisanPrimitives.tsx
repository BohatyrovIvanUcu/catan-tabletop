import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import type { PlayerColor, ResourceType } from '../engine/types.ts';
import type { I18nKey } from '../i18n/index.ts';

export interface PlayerColorStyle {
  hex: string;
  border: string;
  accentBar: string;
  softBg: string;
  labelKey: I18nKey;
}

export const PLAYER_COLOR_STYLES: Record<PlayerColor, PlayerColorStyle> = {
  red: {
    hex: '#B82E26',
    border: '#241912',
    accentBar: '#B82E26',
    softBg: 'rgba(184, 46, 38, 0.14)',
    labelKey: 'color.red',
  },
  blue: {
    hex: '#235B91',
    border: '#241912',
    accentBar: '#235B91',
    softBg: 'rgba(35, 91, 145, 0.14)',
    labelKey: 'color.blue',
  },
  orange: {
    hex: '#C96A1B',
    border: '#241912',
    accentBar: '#C96A1B',
    softBg: 'rgba(201, 106, 27, 0.16)',
    labelKey: 'color.orange',
  },
  white: {
    hex: '#EDE5D5',
    border: '#241912',
    accentBar: '#7C6854',
    softBg: 'rgba(237, 229, 213, 0.72)',
    labelKey: 'color.white',
  },
  green: {
    hex: '#1D7A46',
    border: '#241912',
    accentBar: '#1D7A46',
    softBg: 'rgba(29, 122, 70, 0.16)',
    labelKey: 'color.green',
  },
  purple: {
    hex: '#7B34AD',
    border: '#241912',
    accentBar: '#7B34AD',
    softBg: 'rgba(123, 52, 173, 0.16)',
    labelKey: 'color.purple',
  },
};

export const RESOURCE_SQUARE_COLORS: Record<
  ResourceType,
  { bg: string; border: string }
> = {
  lumber: { bg: '#263F32', border: '#1B2E24' },
  brick: { bg: '#8C231D', border: '#5E1612' },
  wool: { bg: '#587D44', border: '#3B562D' },
  grain: { bg: '#9C7222', border: '#6C4E16' },
  ore: { bg: '#4A525C', border: '#2F353C' },
};

export const DIE_PIP_COORDS: Record<number, readonly (readonly [number, number])[]> = {
  1: [[50, 50]],
  2: [
    [29, 29],
    [71, 71],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [29, 29],
    [71, 29],
    [29, 71],
    [71, 71],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [29, 25],
    [71, 25],
    [29, 50],
    [71, 50],
    [29, 75],
    [71, 75],
  ],
};

interface ArtisanPanelProps {
  children: React.ReactNode;
  as?: 'div' | 'section' | 'aside';
  outerClassName?: string;
  innerClassName?: string;
  activeRing?: boolean;
  'aria-label'?: string;
  onClick?: React.MouseEventHandler<HTMLElement>;
}

export function ArtisanPanel({
  children,
  as = 'div',
  outerClassName = '',
  innerClassName = '',
  activeRing = false,
  'aria-label': ariaLabel,
  onClick,
}: ArtisanPanelProps): React.JSX.Element {
  const Tag = as;
  return (
    <Tag
      aria-label={ariaLabel}
      onClick={onClick}
      className={`bg-forest-tapestry bevel-gold rounded-md border-2 border-gold p-gutter-xs ${
        activeRing ? 'active-turn-ring' : ''
      } ${outerClassName}`}
    >
      <div
        className={`bg-parchment-tapestry rounded-sm border border-gold/60 text-ink ${innerClassName}`}
      >
        {children}
      </div>
    </Tag>
  );
}

interface HeraldicShieldProps {
  color: PlayerColor;
  className?: string;
  title?: string;
}

export function HeraldicShield({
  color,
  className = 'h-5 w-4.5',
  title,
}: HeraldicShieldProps): React.JSX.Element {
  const style = PLAYER_COLOR_STYLES[color];
  const isWhite = color === 'white';

  return (
    <svg
      viewBox="0 0 24 28"
      className={`shrink-0 drop-shadow-[0_1px_2px_rgba(18,12,8,0.28)] ${className}`}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      aria-label={title}
    >
      <path
        d="M3 3.5 C3 2.7 3.7 2 4.5 2 L19.5 2 C20.3 2 21 2.7 21 3.5 L21 13.8 C21 20 15.8 23.9 12 25.8 C8.2 23.9 3 20 3 13.8 Z"
        fill={style.hex}
        stroke={style.border}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Right-half subtle heraldic shading for carved depth */}
      <path
        d="M12 3.1 L19.6 3.1 L19.6 13.7 C19.6 19.2 15.1 22.6 12 24.4 Z"
        fill={isWhite ? 'rgba(92, 73, 58, 0.16)' : 'rgba(18, 12, 8, 0.18)'}
      />
      {/* Inner recessed heraldic rim (especially helpful for White house contrast on parchment) */}
      <path
        d="M5.4 4.8 L18.6 4.8 L18.6 13.6 C18.6 18.2 14.7 21.3 12 22.8 C9.3 21.3 5.4 18.2 5.4 13.6 Z"
        fill="none"
        stroke={isWhite ? '#8E785E' : 'rgba(250, 241, 222, 0.35)'}
        strokeWidth="1.15"
      />
    </svg>
  );
}

interface ArtisanDieProps {
  value: number | null;
  variant: 'crimson' | 'cream';
  className?: string;
}

export function ArtisanDie({
  value,
  variant,
  className = 'h-7 w-7',
}: ArtisanDieProps): React.JSX.Element {
  const isCrimson = variant === 'crimson';
  const bodyFill = isCrimson ? '#A82B24' : '#EED59F';
  const innerRim = isCrimson ? 'rgba(250, 241, 222, 0.28)' : 'rgba(255, 250, 240, 0.65)';
  const pipFill = isCrimson ? '#FAF1DE' : '#241912';
  const pips = value !== null ? (DIE_PIP_COORDS[value] ?? []) : [];

  return (
    <svg
      viewBox="0 0 100 100"
      className={`shrink-0 drop-shadow-[0_2px_4px_rgba(18,12,8,0.4)] ${
        value === null ? 'animate-pulse opacity-45' : ''
      } ${className}`}
      aria-hidden="true"
    >
      <rect
        x="6"
        y="6"
        width="88"
        height="88"
        rx="14"
        fill={bodyFill}
        stroke="#241912"
        strokeWidth="5.5"
      />
      <rect
        x="12"
        y="12"
        width="76"
        height="76"
        rx="9"
        fill="none"
        stroke={innerRim}
        strokeWidth="2.5"
      />
      {pips.map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="9.6" fill={pipFill} />
      ))}
    </svg>
  );
}

interface VpBadgeProps {
  value: number;
  max?: number;
  title?: string;
  className?: string;
}

export function VpBadge({
  value,
  max = 10,
  title,
  className = '',
}: VpBadgeProps): React.JSX.Element {
  return (
    <span
      title={title}
      className={`inline-flex shrink-0 items-baseline rounded-sm border border-gold/60 bg-forest px-1.5 py-0.5 font-mono text-label-sm font-bold leading-none text-gold-bright tabular-nums shadow-[inset_0_1px_0_rgba(232,190,107,0.2)] ${className}`}
    >
      <span>{value}</span>
      <span className="text-[0.58rem] font-semibold text-vellum/70">/{max}</span>
    </span>
  );
}

export interface SegmentedOption<T extends string | number> {
  value: T;
  label: React.ReactNode;
  title?: string;
}

interface BrassSegmentedControlProps<T extends string | number> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
  buttonClassName?: string;
  fullWidth?: boolean;
}

export function BrassSegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
  buttonClassName = '',
  fullWidth = false,
}: BrassSegmentedControlProps<T>): React.JSX.Element {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`bg-forest-tapestry bevel-gold rounded-md border-2 border-gold p-[0.167rem] ${
        fullWidth ? 'grid w-full gap-1' : 'inline-flex items-center gap-0.5'
      } ${className}`}
      style={
        fullWidth
          ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }
          : undefined
      }
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            aria-pressed={selected}
            title={opt.title}
            onClick={() => onChange(opt.value)}
            className={`cursor-pointer rounded-sm px-2 py-1 font-body text-label-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-gold-bright ${
              selected
                ? 'bg-gold text-gold-ink shadow-[inset_0_1px_0_rgba(255,244,214,0.45)]'
                : 'text-vellum-deep hover:text-gold-bright'
            } ${buttonClassName}`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function GoldDivider({
  className = '',
}: {
  className?: string;
}): React.JSX.Element {
  return (
    <div
      aria-hidden="true"
      className={`flex items-center gap-2 ${className}`}
    >
      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-gold/75 to-gold" />
      <span className="h-2 w-2 rotate-45 border border-gold bg-gold-bright/70 shadow-xs" />
      <span className="h-px flex-1 bg-gradient-to-l from-transparent via-gold/75 to-gold" />
    </div>
  );
}

export interface ArtisanSelectOption<T extends string> {
  value: T;
  label: string;
  badge?: string;
}

interface ArtisanSelectProps<T extends string> {
  id?: string;
  ariaLabel?: string;
  value: T;
  options: readonly ArtisanSelectOption<T>[];
  onChange: (value: T) => void;
  className?: string;
}

/**
 * Custom Cozy Artisan dropdown replacing native `<select>` for identical appearance
 * across all browsers and WebViews, with full ARIA combobox/listbox keyboard navigation.
 */
export function ArtisanSelect<T extends string>({
  id,
  ariaLabel,
  value,
  options,
  onChange,
  className = '',
}: ArtisanSelectProps<T>): React.JSX.Element {
  const autoId = useId();
  const controlId = id ?? autoId;
  const listboxId = `${controlId}-listbox`;

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(() =>
    Math.max(
      0,
      options.findIndex((opt) => opt.value === value),
    ),
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const selectedOption = options.find((opt) => opt.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const idx = Math.max(
      0,
      optionsRef.current.findIndex((opt) => opt.value === value),
    );
    setActiveIndex(idx);
    requestAnimationFrame(() => {
      optionRefs.current[idx]?.scrollIntoView({ block: 'nearest' });
    });
  }, [open, value]);

  const commit = (nextValue: T) => {
    onChange(nextValue);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (options.length === 0) return;

    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActiveIndex((prev) => {
          const next = (prev + 1) % options.length;
          optionRefs.current[next]?.scrollIntoView({ block: 'nearest' });
          return next;
        });
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActiveIndex((prev) => {
          const next = (prev - 1 + options.length) % options.length;
          optionRefs.current[next]?.scrollIntoView({ block: 'nearest' });
          return next;
        });
        break;
      case 'Home':
        e.preventDefault();
        setActiveIndex(0);
        optionRefs.current[0]?.scrollIntoView({ block: 'nearest' });
        break;
      case 'End':
        e.preventDefault();
        setActiveIndex(options.length - 1);
        optionRefs.current[options.length - 1]?.scrollIntoView({ block: 'nearest' });
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (options[activeIndex]) {
          commit(options[activeIndex].value);
        }
        break;
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
        break;
      case 'Tab':
        setOpen(false);
        break;
    }
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <button
        ref={triggerRef}
        id={controlId}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={
          open && options[activeIndex] ? `${controlId}-opt-${activeIndex}` : undefined
        }
        onClick={() => setOpen((v) => !v)}
        onKeyDown={handleKeyDown}
        className="bevel-vellum flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm border-2 border-gold bg-vellum px-2.5 py-1.5 text-left text-ink transition-colors hover:border-crimson/70 hover:bg-vellum-deep focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-crimson"
      >
        <span className="truncate font-headline text-[0.84rem] font-bold leading-tight text-ink">
          {selectedOption?.label}
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {selectedOption?.badge && (
            <span className="rounded-sm border border-gold/60 bg-forest px-1.5 py-0.5 font-mono text-[0.556rem] font-bold leading-none text-gold-bright tabular-nums">
              {selectedOption.badge}
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 text-ink-soft transition-transform duration-150 ${
              open ? 'rotate-180 text-crimson' : ''
            }`}
            aria-hidden="true"
          />
        </span>
      </button>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-labelledby={ariaLabel ? undefined : controlId}
          aria-label={ariaLabel}
          onKeyDown={handleKeyDown}
          className="bg-forest-tapestry bevel-gold animate-soft-in absolute inset-x-0 top-full z-40 mt-1 rounded-md border-2 border-gold p-gutter-xs shadow-[0_14px_28px_rgba(18,12,8,0.48)]"
        >
          <ul className="bg-parchment-tapestry artisan-scroll max-h-60 overflow-y-auto rounded-sm border border-gold/60 p-1">
            {options.map((opt, idx) => {
              const selected = opt.value === value;
              const isActive = idx === activeIndex;
              return (
                <li key={opt.value} role="none">
                  <button
                    id={`${controlId}-opt-${idx}`}
                    ref={(el) => {
                      optionRefs.current[idx] = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => commit(opt.value)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold-bright ${
                      selected
                        ? 'bg-forest-tapestry border border-gold-bright/70 text-vellum'
                        : isActive
                          ? 'border border-gold/60 bg-vellum-deep text-ink'
                          : 'border border-transparent text-ink hover:bg-vellum-deep/80'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <Check
                        className={`h-3.5 w-3.5 shrink-0 ${
                          selected ? 'text-gold-bright opacity-100' : 'opacity-0'
                        }`}
                        aria-hidden="true"
                      />
                      <span
                        className={`truncate font-headline text-[0.82rem] leading-tight ${
                          selected ? 'font-bold text-vellum' : 'font-semibold text-ink'
                        }`}
                      >
                        {opt.label}
                      </span>
                    </span>
                    {opt.badge && (
                      <span
                        className={`shrink-0 rounded-sm border px-1.5 py-0.5 font-mono text-[0.528rem] font-bold leading-none tabular-nums ${
                          selected
                            ? 'border-gold-bright/70 bg-gold text-gold-ink'
                            : 'border-gold/50 bg-forest/90 text-gold-bright'
                        }`}
                      >
                        {opt.badge}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export interface ArtisanCheckboxProps {
  id?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

/**
 * Cozy Artisan checkbox wrapping a native `<input type="checkbox">` so keyboard Space,
 * form semantics, and screen readers stay native while the visual check box matches the theme.
 */
export function ArtisanCheckbox({
  id,
  checked,
  onChange,
  label,
  disabled = false,
  className = '',
}: ArtisanCheckboxProps): React.JSX.Element {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <label
      htmlFor={inputId}
      className={`flex min-h-[2.35rem] w-full select-none items-center gap-2.5 rounded-sm border border-gold/55 bg-vellum/80 px-2.5 py-1.5 transition-colors ${
        disabled
          ? 'cursor-not-allowed opacity-50'
          : 'cursor-pointer hover:border-gold hover:bg-vellum'
      } ${className}`}
    >
      <input
        id={inputId}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border-2 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-crimson ${
          checked
            ? 'border-gold-bright bg-forest shadow-[inset_0_1px_0_rgba(232,190,107,0.28)]'
            : 'border-gold bg-vellum-deep shadow-[inset_0_1px_2px_rgba(36,25,18,0.18)]'
        }`}
      >
        <Check
          className={`h-3.5 w-3.5 stroke-[3] text-gold-bright motion-safe:transition-transform motion-safe:duration-150 ${
            checked ? 'scale-100' : 'scale-0'
          }`}
        />
      </span>
      <span className="font-body text-label-sm font-bold leading-snug text-ink">
        {label}
      </span>
    </label>
  );
}

/**
 * Standing tablet badge mirroring the 3D First (1) golden arched & Second (2) silver peak markers.
 */
export function PairedMarkerBadge({
  marker,
  active = false,
  title,
  size = 'sm',
}: {
  marker: 1 | 2;
  active?: boolean;
  title?: string;
  size?: 'sm' | 'md';
}): React.JSX.Element {
  const dims =
    size === 'md'
      ? 'h-5.5 w-4.5 text-[0.72rem]'
      : 'h-4.5 w-3.75 text-[0.6rem]';
  const palette =
    marker === 1
      ? 'rounded-t-[8px] rounded-b-[2px] border-gold-bright bg-gradient-to-b from-[#D59A45] via-[#B4782C] to-[#8C561B] text-[#FFF4D2]'
      : 'rounded-t-[4px] rounded-b-[2px] border-[#D6D8D4] bg-gradient-to-b from-[#D4D6D2] via-[#B2B6B1] to-[#858B87] text-[#1F2428]';

  return (
    <span
      title={title}
      aria-label={title ?? String(marker)}
      className={`inline-flex shrink-0 items-center justify-center border font-headline font-bold leading-none tabular-nums shadow-2xs ${dims} ${palette} ${
        active ? 'ring-1 ring-gold-bright shadow-[0_0_8px_rgba(232,190,107,0.75)]' : 'opacity-85'
      }`}
    >
      {marker}
    </span>
  );
}
