# Catan Tabletop — Project Rules

## Terminology & UI Copy
- Never write `2d6` (or RPG dice notation such as `d6`) anywhere in user-facing UI, tooltips, rules, statistics, or i18n dictionaries (`src/i18n/ua.ts`, `src/i18n/en.ts`).
- Always use plain tabletop wording: **«кубики»** / **«два кубики»** in Ukrainian and **"dice"** / **"two dice"** in English.

## Card Artwork & Graphics
- Always use **vector graphics** for all cards — both new and existing (resource cards, development cards, wonder cards, card backs, cost/resource badges, and 3D tabletop bank/deck stacks).
- Use React SVG components from `src/ui/ResourceCardArt.tsx` (`ResourceCardFace`, `ResourceEmblemSvg`, `ResourceBadgeIcon`, `DevCardFace`, `DevCardStackFace`, `WonderCardFace`) for UI surfaces, and procedural vector Canvas2D drawing in `src/scene/textures.ts` for 3D card textures.
- Match the rich **Cozy Artisan layered SVG style** on all card and award illustrations (Resource, Development, Wonder, and future expansion cards): multi-stop jewel-toned gradient backdrops, radial spotlight glow with dark edge vignette, multi-layered architectural or scenic silhouettes with sunlit/shaded facets and sparkle glints, and the double ornate gilded inner border with corner pearl rivets and diamond pips. Never draw simplistic flat shapes on plain fills.
- Do **not** use generated raster PNG assets (`public/cards/*.png`) on cards or introduce new AI-generated raster card artwork.

## Cozy Artisan UI & Offline Constraints
- Keep runtime 100% offline: use locally bundled `@fontsource` fonts and local assets; never add external CDNs or Google Fonts.
- Use Cozy Artisan tokens and components (`ArtisanPanel`, `BrassSegmentedControl`, `bg-parchment-tapestry`, `bg-forest-tapestry`, `artisan-btn-*`). Never introduce `bg-white`, `#FFFFFF`, or legacy `paper-*` classes in `src/ui/`.
- Keep `src/i18n/ua.ts` and `src/i18n/en.ts` strictly in sync with `src/i18n/types.ts`.
- Always read the viewing player via `localPlayerId` rather than `players.find((p) => p.isHuman)` so online multiplayer stays correct.

## 3D Assets (Sculta)
- Keep all exported `.glb` models watertight (`WT=ok NM=0`) with accurate resting planes (`y = 0`).
- Always call `tx(action="reset")` in Sculta MCP between distinct models so meshes never bleed across exports.
- Visually inspect rendered previews in `assets/sculta/previews/*.png` after modifying geometry.
- Preserve named player material slots (`player_primary`, `player_trim`, `player_surface`) on buildings and keep `tests/assets-props.test.ts` contracts passing.

## Multiplayer Security & Hygiene
- Keep game rules server-authoritative in `worker/roomController.ts`.
- Never expose `config.seed`, `config.rngSeed`, `GAME_STARTED.seed`, `rngState`, `devDeck` order, or opponents' private hands/dev cards to clients (`sanitizeGameStateForViewer` and `sanitizeEvent`).
- Read the remaining development deck count via `gameState.devDeckCount ?? gameState.devDeck.length`.
- Never leave a background Vite dev server running on port `1420` (it conflicts with `npm run tauri dev` via `vite:command-lock`).

## Validation
- After edits, run the relevant checks:
  - `npm run typecheck`
  - `npm run typecheck:worker` (when touching `worker/` or `src/multiplayer/`)
  - `npm test`
  - `npm run build`
