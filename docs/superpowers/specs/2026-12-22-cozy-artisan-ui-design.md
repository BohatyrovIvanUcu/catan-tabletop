# Catan Tabletop — Cozy Artisan UI Redesign Spec

**Date:** 2026-12-22  
**Scope:** Full UI redesign of Catan Tabletop (`src/index.css`, `src/main.tsx`, `src/App.tsx`, `src/ui/*`, `src/i18n/*`, `public/patterns/*`) adopting the **Cozy Artisan** textile-and-parchment design system while preserving v0.2.0 gameplay ergonomics and `+50%` Large UI scaling.

---

## 1. Locked Design Decisions (from Interview)

1. **Full Redesign Scope:** Apply Cozy Artisan across all screens — Game HUD, Main Menu, Pause & Unified Settings, Build Radial Menu, Trade Modal, Turn Order Intro, Victory Summary, Discard/Steal/Year of Plenty/Monopoly modals, Incoming Bot Trade, and Steal Toast — while preserving the `data-ui-scale="large"` (`+50%`) mode via `rem` tokens.
2. **Top-Right HUD:** Keep the clean v0.2.0 layout — a single menu/settings button (`☰`) styled in a dark forest-tapestry & gold frame (`bg-forest-tapestry border-2 border-gold rounded-md bevel-gold`). Camera preset, bot speed, audio volume, UI scale, fullscreen, and language stay consolidated inside `SettingsPanel`.
3. **Bottom-Center Card Fan (Unchanged):** Keep the existing owned-only fanned resource cards & development cards (`HandAndActions.tsx` + `ResourceCardArt.tsx`) completely untouched in behavior, layout, and card artwork. Only style the surrounding Dev Card Inspector popover to match Cozy Artisan.
4. **Build Menu (`BuildRadialMenu.tsx`):** Keep the circular radial wheel UX, restyling its surfaces, borders, labels, recipe hint banner, center hub, and cost badges into the Cozy Artisan palette (forest, vellum, antique gold, dark ink, square cost pips).
5. **Offline Fonts & Seamless Botanical Patterns:**
   - Bundle `Cormorant Garamond` (`600`, `700`, `600i`), `PT Sans` (`400`, `700`), and `Source Code Pro` (`700`) locally via `@fontsource/*` (Cyrillic + Latin) for 100% offline Tauri desktop support. Zero external CDN font links.
   - Generate two seamless William Morris botanical damask raster textures saved as optimized WebP files in `public/patterns/`:
     - `public/patterns/cozy_parchment_pattern.webp`
     - `public/patterns/cozy_forest_pattern.webp`
6. **Top HUD & Viewport Accents (Stitch + Design Book):**
   - Separate double-framed opponent cards (`bg-forest-tapestry` outer → `bg-parchment-tapestry` inner) with player **heraldic shields**, dark forest VP badge (`3/10`), and all 4 existing stats preserved (cards, unrevealed dev cards, knights, road length).
   - Centered dark-forest phase banner (`bg-forest-tapestry border-2 border-gold rounded-md bevel-gold`) featuring two pip-drawn vector dice (crimson + warm cream/gold) when dice are rolled, or the active player's heraldic shield before the roll / during setup.
   - Right-side chronicle renamed **«Хроніка острова»** (EN: **Island Chronicle**) in crimson uppercase with a crimson bookmark ribbon toggle, keeping the `+10%` enlarged width and collapsible toggle.
   - Static walnut tabletop edge vignette (`border-4 border-walnut/80 shadow-[inset_0_0_80px_rgba(20,12,6,0.35)]`) overlaid cleanly above the 3D `<TabletopCanvas />`.
7. **Main Menu Layout & Header:** Keep left-docked placement over the live 3D board diorama (`md:justify-start md:pl-12 lg:pl-16`), restyled as a double-framed Cozy Artisan book with a `Cormorant Garamond` title + ornamental gold divider, brass segmented controls, 4 heraldic player-color shields, parchment Continue button, and crimson Start Match CTA.

---

## 2. Design Tokens & Geometry

### Color Tokens (`@theme` in `src/index.css`)
- Surfaces & Ink: `vellum #FAF1DE`, `vellum-deep #EFE0C4`, `forest #1B2E24`, `forest-mid #263F32`, `walnut #2E1F16`, `ink #241912`, `ink-soft #5C493A`.
- Gold & Actions: `gold #C8963E`, `gold-bright #E8BE6B`, `gold-ink #241704`, `crimson #8C231D`, `crimson-bright #A8322B`.
- Houses & Resources (UI-only): `player-red #B82E26`, `player-blue #235B91`, `player-orange #C96A1B`, `player-white #EDE5D5`, `res-sheep #587D44`, `res-wheat #9C7222`, `res-ore #4A525C`.

### Typography & Scale (at `18px` root = Standard, `27px` root = Large `+50%`)
- `--font-headline`: `"Cormorant Garamond", Georgia, serif`
- `--font-body`: `"PT Sans", ui-sans-serif, system-ui, sans-serif`
- `--font-mono`: `"Source Code Pro", ui-monospace, monospace`
- `headline-lg`: `1.333rem` (`24px` @18px), line-height `1.17`, weight `700`
- `headline-md`: `1.056rem` (`19px` @18px), line-height `1.26`, weight `700`
- `title-md`: `0.833rem` (`15px` @18px), line-height `1.33`, weight `700`
- `body-md`: `0.778rem` (`14px` @18px), line-height `1.43`, weight `400`
- `label-sm`: `0.667rem` (`12px` @18px), line-height `1.33`, weight `700`
- `mono-num`: `0.833rem` (`15px` @18px), line-height `1.2`, weight `700`, `tabular-nums`

### Radii & Prohibitions
- Outer forest tapestry frames: `rounded-md` (`6px`), `border-2 border-gold`, `p-gutter-xs` (`0.222rem`), `bevel-gold`.
- Inner parchment surfaces, buttons, badges, tabs: `rounded-sm` (`4px`), `border border-gold/60` (or `border-2 border-gold-bright` on primary crimson buttons).
- No `rounded-full` / `rounded-2xl` / `rounded-3xl`, no `#FFFFFF` backgrounds, no cool gray shadows on redesigned components (sole exceptions: dice pips `<circle>`, the explicitly preserved radial build wheel geometry, and the untouched resource/dev card fan).
