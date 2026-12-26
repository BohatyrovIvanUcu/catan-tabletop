# Complete Implementation Plan: CATAN: Seafarers («CATAN: Мореплавці»)

Saved copy of the approved plan for implementing **CATAN: Seafarers** (all 8 campaign scenarios + Scenario 9 "New World", 3–4 players per the official 6th-edition Ukrainian rules `sea_part/catan_seafarers_rules_ua_compres.pdf`).

## Global Rules & Pitfalls
1. **No `2d6` / `d6` anywhere** in user-facing UI, tooltips, rules, stats, or i18n (`src/i18n/ua.ts`, `src/i18n/en.ts`). Use «кубики» / «два кубики» (UA) and "dice" / "two dice" (EN).
2. **Vector graphics only for cards & UI art** (`src/ui/ResourceCardArt.tsx`, Canvas2D in `src/scene/textures.ts`). Never add raster PNGs for cards or Wonders.
3. **100% offline runtime & Cozy Artisan tokens only**: No `bg-white`, `#FFFFFF`, or `paper-*` in `src/ui/` (must pass `tests/cozy-artisan-theme.test.ts`).
4. **Multiplayer correctness & security**:
   - Always read viewing player via `localPlayerId`, never `players.find(p => p.isHuman)`.
   - Read remaining dev cards via `gameState.devDeckCount ?? gameState.devDeck.length`.
   - NEVER leak `hiddenTerrain` (when `terrain === 'fog'`), `fogNumberDeck`, `tribeGift.devCardType` (unclaimed), `rngState`, `devDeck`, `config.seed`, or opponents' private hands in `sanitizeGameStateForViewer` / `buildPublicView` / `sanitizeEvent`.
5. **Sculta 3D modeling contracts**:
   - Z-up -> glTF Y-up via `(x, y, z) -> (x, z, -y)`. Rest every model at `z0 = 0` (`y = 0` in glTF).
   - Pointy-top hexes MUST apply `| rot(0, 0, 30)` on `cyl(r, h, segs=6, z0=0)`.
   - Call `tx(action="reset")` between distinct models in Sculta MCP.
   - All `.glb` files strict watertight (`WT=ok NM=0`). Visually inspect `assets/sculta/previews/*.png`.
   - Player pieces (`ship.glb`) preserve `player_primary`, `player_trim`, `player_surface`.
   - `hex_gold.glb` passes `tests/assets-hexes.test.ts` clearance contract (`0.305 <= r <= 0.765` above `y = 0.165`).
6. **Never leave a Vite dev server running on port 1420.**
7. **Keep `src/i18n/ua.ts` and `src/i18n/en.ts` strictly in sync with `src/i18n/types.ts`.**
8. **Backward compatibility**: Preserve `base` (19 hexes) and `expansion_5_6` (30 hexes).

## Milestones
1. **Step 1**: Persist plan (`docs/superpowers/plans/2026-12-25-catan-seafarers.md`, artifact) & `docs/seafarers-overview.md`.
2. **Step 2**: Engine types (`src/engine/types.ts`) & 35/42/49 topologies (`src/engine/geometry.ts`).
3. **Step 3**: All 8 official scenarios + New World (`src/engine/seafarersScenarios.ts`, `src/engine/boardGen.ts`).
4. **Step 4**: Longest Trade Route (`src/engine/longestRoad.ts`), Seafarers rules (`src/engine/seafarersRules.ts`, `src/engine/rules.ts`), sanitization (`src/engine/sanitize.ts`, `src/engine/publicView.ts`), AI (`src/engine/ai.ts`).
5. **Step 5**: 12 Sculta `.glb` models (`hex_sea`, `hex_gold`, `hex_fog`, `ship`, `pirate`, `catan_chit`, `pirate_lair`, `village_hut`, `wonder_marker`, `sea_frame_sf_35`, `sea_frame_sf_42`, `sea_frame_sf_49`) + contract tests.
6. **Step 6**: 3D scene (`TabletopCanvas.tsx`, `textures.ts`, `BoardScene.tsx`, `InteractiveLayer.tsx`, `CameraRig.tsx`, `BankCardTrays.tsx`, `DiceRoller.tsx`) & audio (`soundEngine.ts`).
7. **Step 7**: Store (`gameStore.ts`), multiplayer (`protocol.ts`, `worker/roomController.ts`), UI (`MainMenu.tsx`, `OnlineLobby.tsx`, `BuildRadialMenu.tsx`, `HandAndActions.tsx`, `SeafarersHud.tsx`, `GameOverlays.tsx`, `TopBar.tsx`, `EventFeedAndCostCard.tsx`, `chronicleGrouping.ts`, `matchStats.ts`, `VictoryStatsPanel.tsx`), i18n (`types.ts`, `ua.ts`, `en.ts`), Rules book (`rulesContent.ts`, `RulesModal.tsx`, `RulesModelViewer.tsx`).
8. **Step 8**: Comprehensive tests (`seafarers.test.ts`, sanitize tests, `roomController.test.ts`, asset tests), `npm run typecheck`, `npm run typecheck:worker`, `npm test`, `npm run build`, and `walkthrough.md`.
