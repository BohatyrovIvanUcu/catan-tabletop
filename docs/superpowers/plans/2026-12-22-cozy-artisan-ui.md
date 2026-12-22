# Cozy Artisan UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the entire Catan Tabletop UI (HUD, Main Menu, Settings, Modals, Overlays, and Build Radial Wheel) into the offline-ready **Cozy Artisan** textile-and-parchment design system while preserving v0.2.0 UX ergonomics, the existing bottom-center card fan, and `+50%` Large UI scaling.

**Architecture:** Establish a Tailwind CSS v4 `@theme` token layer in `src/index.css` backed by locally bundled `@fontsource` Cyrillic/Latin fonts and two seamless William Morris botanical WebP textures in `public/patterns/`. Introduce a small, focused set of reusable Cozy Artisan primitives (`ArtisanPanel`, `HeraldicShield`, `ArtisanDie`, `VpBadge`, `BrassSegmentedControl`, `GoldDivider`) in `src/ui/ArtisanPrimitives.tsx`, then migrate HUD, Main Menu/Settings, and Modals screen-by-screen with unit/asset verification tests and live visual checks.

**Tech Stack:** React 19, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), Vite 8, Tauri v2 (WebKitGTK), Vitest, `@fontsource/cormorant-garamond`, `@fontsource/pt-sans`, `@fontsource/source-code-pro`.

**Spec:** [2026-12-22-cozy-artisan-ui-design.md](file:///home/ivan/PROJECTS/catan/docs/superpowers/specs/2026-12-22-cozy-artisan-ui-design.md)

## Global Constraints

- **Offline-first Tauri desktop app:** Zero external CDN font/image URLs; all fonts (`@fontsource/*`) and textures (`public/patterns/*.webp`) must bundle into `dist/`.
- **Exact Cozy Artisan color tokens:** `vellum #FAF1DE`, `vellum-deep #EFE0C4`, `forest #1B2E24`, `forest-mid #263F32`, `walnut #2E1F16`, `ink #241912`, `ink-soft #5C493A`, `gold #C8963E`, `gold-bright #E8BE6B`, `gold-ink #241704`, `crimson #8C231D`, `crimson-bright #A8322B`, `player-red #B82E26`, `player-blue #235B91`, `player-orange #C96A1B`, `player-white #EDE5D5`, `res-sheep #587D44`, `res-wheat #9C7222`, `res-ore #4A525C`.
- **UI Scale preservation:** Keep `:root { font-size: 18px }` (Standard) and `:root[data-ui-scale='large'] { font-size: 27px }` (+50% Large, with existing `1520px`/`1180px` breakpoints). All typography and container spacing must use `rem` and unitless `line-height` (no `px` font sizes or fixed text-container heights).
- **Strict carpentry geometry:** Outer frames `rounded-md` + `border-2 border-gold` + `p-gutter-xs`; inner cards/buttons/badges `rounded-sm` (`4px`); warm brown shadows `rgba(18, 12, 8, ...)` only; zero `rounded-full` / `rounded-2xl` / `rounded-3xl` / `#FFFFFF` backgrounds on redesigned surfaces (exceptions: dice `<circle>` pips, kept radial build wheel geometry, and untouched resource/dev card fan).
- **Explicitly preserved UX:**
  - Top-right HUD has ONLY the `☰` menu trigger (camera, speed, sound, scale, fullscreen, language stay inside `SettingsPanel`).
  - Bottom-center resource & dev card fan (`HandAndActions.tsx` lines 452–663 + `ResourceCardArt.tsx`) remains untouched in card logic, fan layout, and card art.
  - `BuildRadialMenu.tsx` keeps its circular radial wheel UX, restyled in Cozy Artisan palette.
  - Main Menu stays left-docked over the live 3D tabletop diorama.
  - `PLAYER_COLOR_STYLES` changes stay UI-only (do not alter `src/scene/` 3D board pieces).

## Review Focus

1. **Large UI scale (`27px` root) + `1024px` min-width crowding in TopBar:** Three separate double-framed opponent cards + centered dark-forest phase banner + `☰` button must remain non-overlapping and readable across `1024×680` and `1440×900` in both Standard and Large scale. (Verified in Task 3 + Task 6 live browser check.)
2. **Offline asset integrity:** Missing or misnamed `/patterns/cozy_*.webp` files or accidental Google Fonts `<link>` in `index.html` would fail silently offline in Tauri. (Pinned by `tests/assets-patterns.test.ts` and `tests/cozy-artisan-theme.test.ts` in Task 1.)
3. **White house (`#EDE5D5`) contrast on parchment (`#FAF1DE`):** `HeraldicShield` and white-house indicators must always render a `#241912` dark-ink border and muted contrast inner accent so the White player is never invisible on parchment. (Pinned in Task 2 test `src/ui/__tests__/artisanPrimitives.test.ts`.)
4. **WebKitGTK scrollbar & range slider compatibility:** Standard `scrollbar-color` / `scrollbar-width` with `@supports not (scrollbar-color: auto)` WebKit fallback, and separate `::-webkit-slider-*` / `::-moz-range-*` blocks with `--slider-progress` fill sync and `:focus-visible` ring (`>= 3:1` contrast). (Pinned in Task 1 CSS test + Task 5 `AudioSettingsPanel`.)
5. **Localization parity & chronicle rename:** Updating `'log.title'` to `'Хроніка острова'` / `'Island Chronicle'` must keep `ua` and `en` key sets identical with zero broken interpolations. (Pinned by `src/i18n/__tests__/i18n.test.ts` in Task 3.)

---

### Task 1: Offline Fonts, Botanical WebP Tapestries & Cozy Artisan CSS Theme

**Files:**
- Modify: `package.json`, `package-lock.json`
- Modify: `src/main.tsx:1-10`
- Modify: `src/index.css:1-271`
- Create: `public/patterns/cozy_parchment_pattern.webp`
- Create: `public/patterns/cozy_forest_pattern.webp`
- Test: `tests/assets-patterns.test.ts`
- Test: `tests/cozy-artisan-theme.test.ts`

**Interfaces:**
- Produces:
  - CSS utility classes in `src/index.css`: `.bg-parchment-tapestry`, `.bg-forest-tapestry`, `.bevel-gold`, `.bevel-vellum`, `.artisan-btn-crimson`, `.artisan-btn-vellum`, `.artisan-btn-forest`, `.artisan-scroll`, `.artisan-range`, `.active-turn-ring`.
  - Tailwind v4 `@theme` color/font/type/spacing tokens (`bg-vellum`, `bg-vellum-deep`, `bg-forest`, `bg-forest-mid`, `border-walnut`, `text-ink`, `text-ink-soft`, `border-gold`, `border-gold-bright`, `text-gold-ink`, `bg-crimson`, `bg-crimson-bright`, `font-headline`, `font-body`, `font-mono`, `text-headline-lg`, `text-headline-md`, `text-title-md`, `text-body-md`, `text-label-sm`, `text-mono-num`, `p-gutter-xs`, `p-gutter-sm`, `p-gutter-md`, `p-gutter-lg`).
  - Seamless WebP patterns at `/patterns/cozy_parchment_pattern.webp` and `/patterns/cozy_forest_pattern.webp`.

- [ ] **Step 1: Write failing asset & theme verification tests**

Create `tests/assets-patterns.test.ts`:
- Assert `public/patterns/cozy_parchment_pattern.webp` and `public/patterns/cozy_forest_pattern.webp` exist, start with RIFF...WEBP bytes, and are `< 250_000` bytes each.

Create `tests/cozy-artisan-theme.test.ts`:
- Assert `index.html` contains no `fonts.googleapis.com` or `fonts.gstatic.com` external URLs.
- Assert `src/main.tsx` imports `@fontsource/cormorant-garamond`, `@fontsource/pt-sans`, and `@fontsource/source-code-pro`.
- Assert `src/index.css` declares all 19 Cozy Artisan color tokens, `font-headline`/`font-body`/`font-mono`, `:root[data-ui-scale='large']`, `.bg-parchment-tapestry`, `.bg-forest-tapestry`, `.bevel-gold`, `.bevel-vellum`, `.artisan-btn-crimson`, `.artisan-btn-vellum`, `.artisan-scroll` (with `scrollbar-color` and `@supports not (scrollbar-color: auto)`), and `.artisan-range` (with separate WebKit/Firefox pseudo-element rules).

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/assets-patterns.test.ts tests/cozy-artisan-theme.test.ts`  
Expected: FAIL (missing pattern files, missing font imports, old `src/index.css` tokens).

- [ ] **Step 3: Install offline Cyrillic/Latin font packages & import in `src/main.tsx`**

Run: `npm install @fontsource/cormorant-garamond @fontsource/pt-sans @fontsource/source-code-pro`  
Import weights `600`, `700`, `600-italic` (Cormorant Garamond), `400`, `700` (PT Sans), and `700` (Source Code Pro) in `src/main.tsx` before `./index.css`.

- [ ] **Step 4: Generate & optimize seamless William Morris botanical WebP textures**

Use `image-generator` to generate two seamless tileable botanical damask textures (parchment cream botanical floral motif; deep evergreen pine-forest damask motif), inspect both via `read_file`, then convert/resize to `512×512` WebP (`cwebp`/`ffmpeg` at quality ~82, `< 150 KB`) at `public/patterns/cozy_parchment_pattern.webp` and `public/patterns/cozy_forest_pattern.webp`.

- [ ] **Step 5: Author Cozy Artisan `@theme` and utility classes in `src/index.css`**

Define all Design Book tokens in `@theme` with `rem` sizes relative to `18px` base and unitless line-heights, preserve `:root` & `:root[data-ui-scale='large']` breakpoints, implement `.bg-parchment-tapestry` (`linear-gradient(rgba(250, 241, 222, 0.88), rgba(244, 230, 202, 0.90)), url('/patterns/cozy_parchment_pattern.webp')`), `.bg-forest-tapestry` (`linear-gradient(rgba(27, 46, 36, 0.84), rgba(21, 36, 28, 0.88)), url('/patterns/cozy_forest_pattern.webp')`), `.bevel-gold`, `.bevel-vellum`, `.artisan-btn-crimson`, `.artisan-btn-vellum`, `.artisan-btn-forest`, `.artisan-scroll`, `.artisan-range` (with `--slider-progress` fill & `:focus-visible` gold outline), and keep existing `.animate-*` keyframes. Keep temporary `.paper-*` aliases mapped cleanly during incremental tasks or remove once Task 6 completes.

- [ ] **Step 6: Run tests and verify pass**

Run: `npx vitest run tests/assets-patterns.test.ts tests/cozy-artisan-theme.test.ts && npm run typecheck`  
Expected: PASS.

- [ ] **Step 7: Commit**

Commit font deps, pattern textures, `src/main.tsx`, `src/index.css`, and new tests.

---

### Task 2: Shared Cozy Artisan Primitives (`ArtisanPrimitives.tsx`) & House Color Tokens

**Files:**
- Create: `src/ui/ArtisanPrimitives.tsx`
- Modify: `src/ui/MainMenu.tsx:26-66` (re-export updated `PLAYER_COLOR_STYLES` from `ArtisanPrimitives.tsx` so all existing consumers stay type-compatible)
- Test: `src/ui/__tests__/artisanPrimitives.test.ts`

**Interfaces:**
- Consumes: CSS tokens/classes from Task 1 (`src/index.css`).
- Produces (exported from `src/ui/ArtisanPrimitives.tsx`):
  - `PLAYER_COLOR_STYLES: Record<PlayerColor, PlayerColorStyle>` using exact Design Book hexes (`#B82E26`, `#235B91`, `#C96A1B`, `#EDE5D5`) with dark-ink `#241912` contour & high-contrast accent for white.
  - `RESOURCE_SQUARE_COLORS: Record<ResourceType, { bg: string; border: string }>` matching Design Book (`forest-mid #263F32`, `crimson #8C231D`, `res-sheep #587D44`, `res-wheat #9C7222`, `res-ore #4A525C`).
  - `ArtisanPanel({ children, as, outerClassName, innerClassName, activeRing, ...rest })` — double-framed forest tapestry + gold outer frame wrapping parchment tapestry inner card.
  - `HeraldicShield({ color, size, className })` — vector SVG heraldic shield with `#241912` stroke, subtle vertical highlight split, and readable inner trim on `white`.
  - `ArtisanDie({ value, variant, className })` — vector SVG die (`variant: 'crimson' | 'cream'`, `value: number | null`, `<circle>` pips from exported `DIE_PIP_COORDS`).
  - `VpBadge({ value, max, hiddenBonus, title, className })` — `bg-forest text-gold-bright border border-gold/60 rounded-sm font-mono text-mono-num tabular-nums`.
  - `BrassSegmentedControl<T>({ options, value, onChange, ariaLabel, className, buttonClassName })` — `bg-forest-tapestry border-2 border-gold rounded-md p-gutter-xs bevel-gold` with `bg-gold text-gold-ink` active tab.
  - `GoldDivider({ className })` — antique gold rule with central brass diamond.

- [ ] **Step 1: Write failing unit tests for primitives data & contracts**

Create `src/ui/__tests__/artisanPrimitives.test.ts`:
- Assert `PLAYER_COLOR_STYLES` exact hex values (`red: #B82E26`, `blue: #235B91`, `orange: #C96A1B`, `white: #EDE5D5`) and dark contrast stroke on `white`.
- Assert `RESOURCE_SQUARE_COLORS` covers all 5 `RESOURCE_TYPES` with Design Book hexes.
- Assert `DIE_PIP_COORDS[1..6]` has exact pip counts `1..6` and all coordinates lie inside `[15, 85]`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/ui/__tests__/artisanPrimitives.test.ts`  
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/ui/ArtisanPrimitives.tsx` and re-export `PLAYER_COLOR_STYLES` from `src/ui/MainMenu.tsx`**

Build all 6 primitives + color maps cleanly with strict `rounded-md` / `rounded-sm` geometry, `font-headline` / `font-body` / `font-mono tabular-nums`, and accessible focus-visible outlines.

- [ ] **Step 4: Run tests & typecheck**

Run: `npx vitest run src/ui/__tests__/artisanPrimitives.test.ts && npm run typecheck`  
Expected: PASS.

- [ ] **Step 5: Commit**

Commit `src/ui/ArtisanPrimitives.tsx`, `src/ui/MainMenu.tsx` re-export, and test.

---

### Task 3: Viewport Walnut Vignette, TopBar Redesign & Island Chronicle

**Files:**
- Modify: `src/i18n/ua.ts:194`, `src/i18n/en.ts:194`
- Modify: `src/i18n/__tests__/i18n.test.ts`
- Modify: `src/App.tsx:134-169`
- Modify: `src/ui/TopBar.tsx:1-318`
- Modify: `src/ui/EventFeedAndCostCard.tsx:167-234`

**Interfaces:**
- Consumes: `ArtisanPanel`, `HeraldicShield`, `ArtisanDie`, `VpBadge`, `PLAYER_COLOR_STYLES` from Task 2; `.bg-forest-tapestry`, `.bevel-gold`, `.artisan-btn-vellum` from Task 1.
- Produces: Redesigned `TopBar`, `EventFeedAndCostCard` («Хроніка острова» / «Island Chronicle»), and walnut tabletop edge vignette in `App.tsx`.

- [ ] **Step 1: Update i18n test for «Хроніка острова» / «Island Chronicle» and run to confirm failure**

Add assertion in `src/i18n/__tests__/i18n.test.ts`:
- `expect(translate('ua', 'log.title')).toBe('Хроніка острова')`
- `expect(translate('en', 'log.title')).toBe('Island Chronicle')`

Run: `npx vitest run src/i18n/__tests__/i18n.test.ts`  
Expected: FAIL (`Події партії` !== `Хроніка острова`).

- [ ] **Step 2: Update `log.title` in `src/i18n/ua.ts` and `src/i18n/en.ts`**

Set `'log.title': 'Хроніка острова'` (UA) and `'log.title': 'Island Chronicle'` (EN).

- [ ] **Step 3: Add walnut tabletop vignette to `src/App.tsx`**

Update `<main>` base colors to `bg-walnut text-ink font-body`, and place `<div aria-hidden="true" className="pointer-events-none fixed inset-0 z-10 border-4 border-walnut/80 shadow-[inset_0_0_80px_rgba(20,12,6,0.35)]" />` right after `<TabletopCanvas />`.

- [ ] **Step 4: Redesign `src/ui/TopBar.tsx`**

- Keep `grid-cols-[1fr_minmax(0,auto)_1fr]` centered layout.
- **Top-Left:** Render each opponent as a **separate** `ArtisanPanel` (`flex flex-wrap items-start gap-2 justify-self-start`), with `HeraldicShield`, `font-headline font-bold text-ink` bot name, `VpBadge` (`{visibleVp}/10`), warm gold active-turn highlight (`activeRing` + top player color rule), all 4 tactical stat chips (`handCount`, `devCardCount`, `playedKnights` + `+2`, `roadLen` + `+2`) in `font-mono tabular-nums` with `rounded-sm` gold/vellum chips, and subtle `rounded-xs` VP progress bar.
- **Top-Center:** Dark forest tapestry banner (`bg-forest-tapestry border-2 border-gold rounded-md bevel-gold px-3 py-1.5`) displaying two `ArtisanDie` icons (`crimson` + `cream`) + gold sum when `showDicePill && gameState.diceRoll`, or active player `HeraldicShield` otherwise; `font-headline text-title-md text-vellum` phase title + `font-body text-label-sm text-vellum-deep/85` phase hint; and `artisan-btn-vellum` Cancel button during manual build mode.
- **Top-Right:** Single clean `☰` button inside `bg-forest-tapestry border-2 border-gold rounded-md bevel-gold text-vellum hover:text-gold-bright` (all settings stay inside Pause/Settings).

- [ ] **Step 5: Redesign `src/ui/EventFeedAndCostCard.tsx`**

- Wrap in `ArtisanPanel` keeping the `+10%` enlarged width (`w-[16.5rem] sm:w-[17.6rem]`) and collapsible state.
- Header button: crimson uppercase title (`text-crimson font-headline font-bold tracking-wider uppercase`) on the left, custom crimson bookmark ribbon SVG (`#8C231D` with `#241912` contour, rotated/toggled visually on collapse) on the right.
- Entries: latest entry in `font-body font-bold text-ink`, older entries in `font-body text-ink-soft`.

- [ ] **Step 6: Verify tests & typecheck**

Run: `npx vitest run src/i18n/__tests__/i18n.test.ts && npm run typecheck`  
Expected: PASS.

- [ ] **Step 7: Commit**

Commit i18n, `App.tsx`, `TopBar.tsx`, and `EventFeedAndCostCard.tsx`.

---

### Task 4: Bottom HUD Chrome (`HandAndActions.tsx`) & Cozy Artisan `BuildRadialMenu.tsx`

**Files:**
- Modify: `src/ui/HandAndActions.tsx:111-137, 290-450, 549-608, 665-854` *(explicitly leaving lines 452–548 & 609–663 card fan untouched!)*
- Modify: `src/ui/BuildRadialMenu.tsx:1-335`

**Interfaces:**
- Consumes: `ArtisanPanel`, `HeraldicShield`, `VpBadge`, `RESOURCE_SQUARE_COLORS`, `PLAYER_COLOR_STYLES` from Task 2; `.artisan-btn-crimson`, `.artisan-btn-vellum`, `.artisan-btn-forest` from Task 1.
- Produces: Redesigned `ResourceBundlePills`, Bottom-Left Human Profile card, Dev Card Inspector popover, Bottom-Right Action Dock, and Cozy Artisan-themed `BuildRadialMenu` (preserving radial wheel UX and keeping bottom-center card fan untouched).

- [ ] **Step 1: Update `ResourceBundlePills` in `src/ui/HandAndActions.tsx`**

Style resource cost pills as `rounded-sm border border-gold/60 bg-vellum-deep/80 font-mono text-label-sm text-ink` with a square colored icon backdrop (`RESOURCE_SQUARE_COLORS[r]`) around `ResourceBadgeIcon`.

- [ ] **Step 2: Redesign Bottom-Left Human Profile Card & Dev Card Inspector Popover in `src/ui/HandAndActions.tsx`**

- Human Profile card: `ArtisanPanel` with `activeRing={isHumanTurn}`, `HeraldicShield`, `font-headline` display name, `VpBadge` (`{totalVp}/10` + optional `+hidden` brass badge), `rounded-xs` VP progress strip, `font-mono tabular-nums` knights/road/piece-stock badges, and `rounded-sm` owned harbor badges.
- Dev Card Inspector popover (`activeDevGroup`): wrap in `ArtisanPanel`, `font-headline` heading, `artisan-btn-forest` Play button, `rounded-sm` VP/hint tags.
- **Do not alter** the owned resource cards fan or owned dev cards fan markup/styling (`ResourceCardFace`/`DevCardFace`).

- [ ] **Step 3: Redesign Bottom-Right Action Dock in `src/ui/HandAndActions.tsx`**

- Outer dock: `bg-forest-tapestry border-2 border-gold rounded-md p-gutter-xs bevel-gold`.
- `PRE_ROLL`: `artisan-btn-crimson` Roll Dice button with updated Cozy Artisan SVG dice (`#8C231D` + `#FAF1DE`/`#E8BE6B`, `#241912` strokes, `<circle>` pips).
- `MAIN`/other: `artisan-btn-vellum` Build button (with brass/forest count badge `rounded-sm`, switches to `artisan-btn-forest` when active), `artisan-btn-vellum` Trade button, `artisan-btn-crimson` End Turn button (`font-headline text-title-md`), and brass Road Building counter badge.

- [ ] **Step 4: Restyle `src/ui/BuildRadialMenu.tsx` in Cozy Artisan palette**

- Keep exact 4-sector SVG annular wheel geometry, hover translations, keyboard Escape, and click-outside handlers.
- Replace white/glass palette with:
  - Outer dark forest halo (`rgba(27, 46, 36, 0.88)`) + antique gold rim (`#C8963E`).
  - Sectors: available `#FAF1DE` with `#C8963E` stroke; hover `#EFE0C4` with `#E8BE6B` (`#C8963E` / `#263F32`) stroke; active `#263F32` with `#E8BE6B` gold stroke; unavailable `#E6D7BC` muted with `#5C493A` text.
  - Labels in `font-headline font-bold`; cost markers rendered as **small crisp squares (`rounded-[2px]`)** with `#241912` outline using `RESOURCE_SQUARE_COLORS`.
  - Center close hub: forest-tapestry border + gold rim + parchment interior (`hover:bg-crimson hover:text-vellum`).
  - Hovered recipe hint above wheel: double-framed rectangular `ArtisanPanel` (`rounded-sm`, no `rounded-full`).

- [ ] **Step 5: Verify build & tests**

Run: `npm run typecheck && npm test`  
Expected: PASS.

- [ ] **Step 6: Commit**

Commit `HandAndActions.tsx` and `BuildRadialMenu.tsx`.

---

### Task 5: Main Menu & Unified Settings (`MainMenu.tsx`, `SettingsPanel.tsx`, `AudioSettingsPanel.tsx`)

**Files:**
- Modify: `src/ui/MainMenu.tsx:125-451`
- Modify: `src/ui/SettingsPanel.tsx:1-173`
- Modify: `src/ui/AudioSettingsPanel.tsx:1-140`

**Interfaces:**
- Consumes: `ArtisanPanel`, `HeraldicShield`, `BrassSegmentedControl`, `GoldDivider`, `PLAYER_COLOR_STYLES` from Task 2; `.artisan-btn-crimson`, `.artisan-btn-vellum`, `.artisan-scroll`, `.artisan-range` from Task 1.
- Produces: Cozy Artisan left-docked `MainMenu` and unified `SettingsPanel` + `AudioSettingsPanel` (reused in both MainMenu and Pause modal).

- [ ] **Step 1: Redesign `src/ui/MainMenu.tsx`**

- Preserve left-docked layout (`md:justify-start md:pl-12 lg:pl-16`) over live 3D board + `max-h-[calc(100vh-2rem)] overflow-y-auto` (`artisan-scroll`).
- Wrap menu in `ArtisanPanel`.
- Replace rounded SVG crest with Cozy Artisan typographic header: `Cormorant Garamond` bold `CATAN` / `{t('app.title')}` (`text-ink`), italic serif subtitle (`t('app.subtitle')`), and `GoldDivider`.
- Continue Saved Match: parchment button with gold frame (`artisan-btn-vellum border-2 border-gold`), `font-headline` title, subtle subtitle, forest play icon.
- Player Count, Bot Difficulty, Map Preset: `BrassSegmentedControl` with `font-body text-label-sm` labels.
- Player Color selector: 4 `HeraldicShield` buttons (`rounded-sm`, active selected house gets `border-2 border-gold-bright bg-forest-tapestry bevel-gold` frame + gold check).
- Start Match CTA: `artisan-btn-crimson font-headline text-title-md`.
- Footer: `Налаштування` and `Вийти з гри` using `artisan-btn-vellum` (`rounded-sm`).
- Settings sub-view: sharp `rounded-sm` back button + `font-headline text-headline-md` heading + `GoldDivider`.

- [ ] **Step 2: Redesign `src/ui/SettingsPanel.tsx` and `src/ui/AudioSettingsPanel.tsx`**

- Convert UI Scale (`Стандартний` / `Великий`), Camera (`Стіл 45°` / `Зверху`), Bot Speed (`1x` / `2x`), and Language (`UA` / `EN`) rows to `BrassSegmentedControl` (`flex-wrap` safe at both `18px` and `27px` root).
- Fullscreen toggle: `artisan-btn-vellum`.
- `AudioSettingsPanel`: `rounded-sm border border-gold/60 bg-vellum-deep/75 p-3`, brass/crimson mute button (`rounded-sm`), `.artisan-range` sliders with inline `--slider-progress: ${pct}%` CSS variable for active gold track fill on WebKitGTK, and `font-mono tabular-nums` percentage readouts.

- [ ] **Step 3: Verify typecheck & tests**

Run: `npm run typecheck && npm test`  
Expected: PASS.

- [ ] **Step 4: Commit**

Commit `MainMenu.tsx`, `SettingsPanel.tsx`, and `AudioSettingsPanel.tsx`.

---

### Task 6: Modals, Overlays (`TradeModal.tsx`, `GameOverlays.tsx`, `TurnOrderIntro.tsx`), Static Audit & Live Visual Verification

**Files:**
- Modify: `src/ui/TradeModal.tsx:1-516`
- Modify: `src/ui/GameOverlays.tsx:1-960`
- Modify: `src/ui/TurnOrderIntro.tsx:1-191`
- Modify: `src/index.css` (remove any unused legacy `.paper-*` classes once all UI files migrated)
- Test: `tests/cozy-artisan-theme.test.ts` (add static hygiene assertions: zero `.paper-glass`/`.paper-modal`/`.paper-pill` usages left in `src/ui/`)

**Interfaces:**
- Consumes: All primitives from Task 2 and utilities from Task 1.
- Produces: Complete Cozy Artisan visual consistency across every modal, overlay, toast, and dialog in the game, verified both statically and visually in a live Vite browser render.

- [ ] **Step 1: Redesign `src/ui/TradeModal.tsx`**

- Backdrop `bg-walnut/65 backdrop-blur-[2px]`, double-framed `ArtisanPanel` (`artisan-scroll`).
- Header: `font-headline text-headline-md` title, `BrassSegmentedControl` for Bank / Bots tabs, sharp `rounded-sm` close button.
- Resource tile grids: `rounded-sm border` parchment cards (`bg-vellum` active / `bg-vellum-deep` dimmed), crimson/forest selection highlights, `rounded-sm` `+/-` steppers, `font-mono tabular-nums` counts/rates.
- Bot response cards: `rounded-sm`, `HeraldicShield`, `artisan-btn-forest` Accept buttons, crimson `Запропонувати обмін`.

- [ ] **Step 2: Redesign `src/ui/GameOverlays.tsx`**

- Use `bg-walnut/65 backdrop-blur-[2px]` for all modal backdrops and `ArtisanPanel` for every overlay:
  - **Pause Modal:** Header badge/title in `font-headline` (+ back button for Settings view), crimson primary `Повернутися до столу` (`artisan-btn-crimson`), parchment secondary actions (`Вартість будівництва` expandable section with `rounded-sm` recipe rows, `VpBadge`, `ResourceBundlePills`; `Налаштування`; `Почати заново`; `Головне меню`).
  - **Victory Summary:** `ArtisanPanel`, gold-bordered `rounded-sm` trophy plaque, `font-headline text-headline-lg` title, `font-mono` turns badge, parchment table with `HeraldicShield` per row and gold-tinted winner highlight, crimson `Зіграти ще раз` + parchment `До головного меню`.
  - **Discard-on-7, Steal Victim, Year of Plenty, Monopoly:** `ArtisanPanel`, `rounded-sm` list/grid cards, `HeraldicShield` on steal victims, crimson/forest primary buttons.
  - **Incoming Bot Trade & Steal Card Toast:** `ArtisanPanel`, `HeraldicShield`, `rounded-sm` `+1`/`−1` badge.

- [ ] **Step 3: Redesign `src/ui/TurnOrderIntro.tsx`**

- Backdrop `bg-walnut/65 backdrop-blur-[2px]`, double-framed `ArtisanPanel`.
- Replace local `DieFace` with shared `ArtisanDie` (`crimson` + `cream`).
- Player roll rows and final turn-order chips: `rounded-sm`, `HeraldicShield`, `bg-forest text-gold-bright font-mono` rank chips, crimson `Почати розстановку` + parchment `Пропустити`.

- [ ] **Step 4: Clean up legacy `.paper-*` rules in `src/index.css` & add hygiene test**

Remove obsolete `.paper-glass`, `.paper-modal`, `.paper-pill`, `.paper-btn-*`, `.paper-scroll`, `.paper-range` classes from `src/index.css`. Add assertion to `tests/cozy-artisan-theme.test.ts` verifying no `src/ui/*.tsx` file references `paper-glass`, `paper-modal`, `paper-pill`, `paper-btn-`, `paper-scroll`, or `paper-range`, and no `#FFFFFF` / `bg-white` exists in redesigned UI files.

- [ ] **Step 5: Run full automated verification suite**

Run: `npm run typecheck && npm run build && npm test`  
Verify `dist/patterns/cozy_parchment_pattern.webp`, `dist/patterns/cozy_forest_pattern.webp`, and bundled `@fontsource` `.woff2` files exist in `dist/`.  
Expected: 100% PASS, zero TypeScript or build warnings/errors.

- [ ] **Step 6: Live visual verification across screens & UI scales**

Start Vite dev server (`npm run dev`), inspect rendered screenshots via the `browser` subagent at `1440×900` (Standard + Large `+50%`) and `1024×680` across:
1. Main Menu + Settings sub-view
2. Active Game HUD (TopBar opponents, dark forest phase banner, Island Chronicle, bottom profile, untouched card fan, bottom-right dock)
3. Build Radial Menu + Trade Modal + Pause Modal

Fix any visual alignment, wrapping, contrast, or overflow issues immediately before finishing.

- [ ] **Step 7: Commit**

Commit modal redesigns, legacy CSS cleanup, hygiene tests, and any visual-verification polish.
