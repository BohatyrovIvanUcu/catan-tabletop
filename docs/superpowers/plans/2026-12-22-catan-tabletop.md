# Catan Tabletop (Cozy 3D Diorama) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a modern, cozy 3D-diorama desktop Catan game against tactical bots (Tauri v2 + React Three Fiber + pure TypeScript rules/AI engine), complete with 16 parametric watertight 3D models generated in Sculta, 12 cohesive illustrated 2D cards, procedural tabletop audio, UA/EN localization, and local auto-save.

**Architecture:** A completely decoupled, deterministic TypeScript game engine (`src/engine/`) owns the hex graph, official base Catan rules, exact DFS Longest Road, sanitized `PublicGameView`, and 3-tier tactical Bot AI (verified by 500-game bot-vs-bot fuzz simulations). A Zustand store (`src/store/`) orchestrates user interactions, bot turn pacing (`1x / 2x`), audio triggers, and auto-save. React Three Fiber (`src/scene/`) renders the golden-hour 3D diorama tabletop from Sculta `.glb` assets, while a minimal warm paper-glass React HUD (`src/ui/`) leaves ~80% of the viewport to the board inside a thin Tauri v2 desktop wrapper (`src-tauri/`).

**Tech Stack:** TypeScript 5, React 19, Vite 6, Tailwind CSS v4, Three.js + `@react-three/fiber` + `@react-three/drei`, Zustand, Vitest, Tauri v2 (`@tauri-apps/cli`, `@tauri-apps/api`, `@tauri-apps/plugin-fs`), Sculta MCP (`eval` / `export` to `.glb` + `.png`), Antigravity `image-generator` subagent.

**Spec:** `docs/superpowers/specs/2026-12-22-catan-tabletop-design.md`

## Global Constraints

- **Target platform & runtime:** Native desktop app via Tauri v2 on Linux (`webkit2gtk-4.1` 2.52.6 and `gtk+-3.0` 3.24.52 already installed; Node v22 + Rust/Cargo available), also runnable in browser via `vite dev` with zero Tauri-only crashes.
- **100% offline runtime:** Zero external CDNs, remote fonts, or external API calls at runtime; all `.glb` models (`public/models/`) and `.png` card artworks (`public/cards/`) are bundled locally.
- **Sculta strict geometry contract:** All 16 `.glb` models are authored as `.sculta` scripts in `assets/sculta/`, validated with `strict: true` (`WT=ok`, `NM=0`), inspected via 4-view `.png` renders, and obey `HEX_RADIUS = 1.0`, pointy-top orientation (`theta_k = 30° + k*60°`), `TILE_HEIGHT = 0.16`, `R_tile = 0.985`, central clearing `r <= 0.30`, biome prop ring strictly `r ∈ [0.33, 0.75]`, `number_token` (`r = 0.24, h = 0.045`), `robber` (`r = 0.14, h = 0.46`) resting on top of blocked number tokens at `y = 0.205`, and `player_primary` / `player_trim` material naming on player pieces.
- **Engine purity & determinism:** `src/engine/` has zero imports from React, Three.js, DOM, or Tauri and uses seeded Mulberry32 PRNG (`rng.ts`) for 100% replayable games.
- **Fair Bot AI (`PublicGameView`):** All AI decision functions consume only `PublicGameView` (no peeking at hidden opponent hands or unrevealed VP cards); bots may perform up to 3 domestic trades per turn (including bot ↔ bot) with anti-cycling guard, while the human receives at most 1 trade popup per bot turn and only if the human holds the requested resources.
- **Localization & code language:** Code, types, and commit messages in English; all UI copy via typed `src/i18n/` dictionary with Ukrainian (`ua`) default and English (`en`) switcher; card art PNGs contain zero baked text.

## Review Focus

1. **Road Building dev card played with <2 roads remaining in player's 15-road pool or <2 legal edges on the board** — must place only the available 0 or 1 free road(s) and return immediately to `MAIN` without locking the turn (pinned in Task 5, `test_road_building_with_one_or_zero_remaining_roads`).
2. **Longest Road broken by an opponent building a settlement on an interior vertex, causing a tie ≥5 or drop below 5** — previous holder keeps on tie involving them; award resets to `null` on a tie among other players or when nobody has ≥5; reaching 10 VP during an opponent's turn never ends the game early (pinned in Task 5, `test_longest_road_split_ties_and_win_only_on_own_turn`).
3. **Bank resource scarcity on a dice roll (`bank[res] < totalOwed`)** — when 2+ players are owed that resource, nobody receives any; when exactly 1 player is owed it, that player receives the exact remaining bank balance (pinned in Task 5, `test_bank_scarcity_single_vs_multiple_recipients`).
4. **Corrupted JSON or mismatched `saveVersion` in `autosave.json` / `localStorage` on startup** — `loadGame()` catches errors, returns `null`, and disables "Continue Match" instead of crashing the app (pinned in Task 6, `test_load_corrupt_or_wrong_version_returns_null`).
5. **Sculta Z-up → glTF Y-up orientation & biome prop clearance drift** — automated `.glb` binary parser test verifies all 6 `hex_*.glb` models have pointy-top outer vertices (`R ≈ 0.985`), `minY ≈ 0`, zero vertices inside `r < 0.30` above `y = 0.165`, and zero vertices outside `r > 0.75` above `y = 0.165` so nothing clips tokens, robber, roads (`r >= 0.811`), or cities (`r >= 0.794`) (pinned in Task 3, `test_biome_hexes_obey_clearance_contract`).

---

## File Structure & Parallel Execution Waves

```text
Wave 0 (Foundation — sequential):
  Task 1: Repo scaffold, Vite/React/TS/Tailwind/R3F/Vitest, Tauri v2 shell, Sculta axis calibration

Wave 1 (5 parallel subagents — 100% disjoint directories):
  Task 2 [Subagent A]: 10 Sculta 3D pieces/props (assets/sculta/ + public/models/ + tests/assets-props.test.ts)
  Task 3 [Subagent B]: 6 Sculta 3D biome diorama hexes (assets/sculta/hex_*.sculta + public/models/hex_*.glb + tests/assets-hexes.test.ts)
  Task 4 [Subagent C]: 12 illustrated 2D card artworks (public/cards/*.png + tests/assets-cards.test.ts)
  Task 5 [Subagent D]: Pure Catan rules engine (src/engine/types.ts, rng.ts, geometry.ts, boardGen.ts, longestRoad.ts, rules.ts + unit tests)
  Task 6 [Subagent E]: i18n UA/EN (src/i18n/), procedural Web Audio (src/audio/), persistence SaveStore (src/persistence/) + unit tests

Wave 2 (sequential, fast pure-TS):
  Task 7 [Subagent F]: Fair PublicGameView + 3-tier Tactical Bot AI + 500-game fuzz sim (src/engine/publicView.ts, ai.ts + tests)
  Task 8 [Subagent G]: Zustand game store, bot pacing scheduler, UX trade filter & auto-save wiring (src/store/gameStore.ts + tests)

Wave 3 (2 parallel subagents after Tasks 2, 3, 4, 8 — zero overlapping files):
  Task 9  [Subagent H]: Cozy 3D Tabletop Diorama Scene in React Three Fiber (src/scene/*)
  Task 10 [Subagent I]: Modern Stylized HUD, Main Menu, Trade Drawer & Overlays (src/ui/* + src/App.tsx + src/index.css)

Wave 4 (Final Integration & End-to-End Verification):
  Task 11: Full test suite, TypeScript + Vite + Tauri desktop build verification, live browser visual inspection & polish fixes
```

---

### Task 1: Project Scaffold, Tooling, Tauri v2 Shell & Sculta Axis Calibration

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `src/main.tsx`, `src/index.css`, `src/App.tsx`
- Create: `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `src-tauri/build.rs`, `src-tauri/src/main.rs`, `src-tauri/src/lib.rs`, `src-tauri/capabilities/default.json`, `src-tauri/icons/icon.png`
- Create: `src/scene/TabletopCanvas.tsx` (placeholder stub exporting `TabletopCanvas(): React.JSX.Element` so Task 9 & Task 10 compile independently in parallel)
- Create: `assets/sculta/CONVENTIONS.md`, `tests/glbInspector.ts`
- Create: `.gitignore`

**Interfaces:**
- Consumes: none (greenfield workspace `/home/ivan/PROJECTS/catan`)
- Produces:
  - Working npm scripts: `dev`, `build`, `test`, `typecheck`, `tauri`
  - Shared test helper `inspectGlb(filePath: string): GlbInspection` in `tests/glbInspector.ts` returning `{ min: [number, number, number]; max: [number, number, number]; materialNames: string[]; vertices: Array<[number, number, number]> }`
  - Calibrated `assets/sculta/CONVENTIONS.md` documenting exact Sculta → glTF axis mapping and `pointy-top` rotation verified by `inspectGlb`

- [ ] **Step 1: Initialize git repository and scaffold Vite + React + TypeScript + Tailwind v4 + R3F + Zustand + Vitest**

Initialize git in `/home/ivan/PROJECTS/catan`, create `.gitignore` (ignoring `node_modules`, `dist`, `src-tauri/target`, `assets/sculta/previews/*.tmp.png`), and create `package.json` with dependencies:
- Runtime: `react`, `react-dom`, `three`, `@react-three/fiber`, `@react-three/drei`, `zustand`, `@tauri-apps/api`, `@tauri-apps/plugin-fs`, `lucide-react`
- Dev: `typescript`, `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `@types/react`, `@types/react-dom`, `@types/three`, `@tauri-apps/cli`
Install dependencies via `npm install`.

- [ ] **Step 2: Configure TypeScript, Vite, Vitest, Tailwind v4, and Tauri v2 shell**

Configure:
- `tsconfig.json` (`strict: true`, `noUnusedLocals: true`, `jsx: "react-jsx"`, `target: "ES2022"`).
- `vite.config.ts` with React + Tailwind plugins, `clearScreen: false`, port `1420` (Tauri standard).
- `vitest.config.ts` with node environment and `include: ['src/**/*.test.ts', 'tests/**/*.test.ts']`.
- `src-tauri/` minimal Tauri v2 shell (`tauri = "2"`, `tauri-plugin-fs = "2"`, `serde`, `serde_json`), window title `"Catan Tabletop"`, default size `1440×900`, min size `1024×680`, capability granting `fs:allow-app-read-recursive`, `fs:allow-app-write-recursive`, `fs:allow-mkdir` scoped to `$APPLOCALDATA/*`, plus a valid minimal RGBA PNG `src-tauri/icons/icon.png` (generated cleanly via Python/Node) so `tauri::generate_context!()` compiles cleanly.
- Placeholder `src/scene/TabletopCanvas.tsx` (`export function TabletopCanvas() { return null; }`) and `src/App.tsx` rendering `"Catan Tabletop"`.

- [ ] **Step 3: Implement shared GLB binary parser test helper `tests/glbInspector.ts`**

Write `inspectGlb(filePath: string): GlbInspection` (parses glTF 2.0 `.glb` JSON + BIN chunks in pure Node `Buffer` without needing WebGL, resolves node transforms/scales into world space, computes exact `min`/`max` bounding box, collects all vertex positions `Array<[number, number, number]>`, and lists all glTF `materials[].name`). Add a smoke unit test `tests/glbInspector.test.ts` verifying it parses a minimal calibration `.glb`.

- [ ] **Step 4: Run Sculta axis calibration and write `assets/sculta/CONVENTIONS.md`**

Run one `sculta` MCP `eval` creating a pointy-top test hex (`cyl(0.985, 0.16, segs=6, z0=0) | rot(0, 0, 30)`) exported to a temporary `.glb`, inspect it with `inspectGlb`, confirm exact Y-up `minY === 0`, `maxY === 0.16`, and pointy-top vertex angles `30° + k*60°` in XZ, remove the temp file, and record the verified coordinate/material contract in `assets/sculta/CONVENTIONS.md`.

- [ ] **Step 5: Verify build & tooling gates**

Run: `npx tsc --noEmit && npx vitest run && (cd src-tauri && cargo check)`
Expected: 0 TypeScript errors, all tests PASS, `cargo check` exits 0.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: scaffold Tauri v2 + React Three Fiber + Vitest workspace and Sculta conventions"
```

---

### Task 2: Sculta 3D Assets — Player Pieces, Sea Frame, Harbor, Dice, Table & Trays (10 Models)

**Files:**
- Create: `assets/sculta/settlement.sculta`, `city.sculta`, `road.sculta`, `robber.sculta`, `sea_frame.sculta`, `harbor_pier.sculta`, `number_token.sculta`, `die.sculta`, `table_surface.sculta`, `player_tray.sculta`
- Create: `public/models/settlement.glb`, `city.glb`, `road.glb`, `robber.glb`, `sea_frame.glb`, `harbor_pier.glb`, `number_token.glb`, `die.glb`, `table_surface.glb`, `player_tray.glb`
- Create: `assets/sculta/previews/*.png` (4-view quad renders for visual QA)
- Test: `tests/assets-props.test.ts`

**Interfaces:**
- Consumes: `assets/sculta/CONVENTIONS.md`, `tests/glbInspector.ts`
- Produces:
  - 10 verified `.glb` models in `public/models/` matching exact spec dimensions:
    - `settlement.glb`: base ~`0.24×0.22`, height ~`0.30`, `minY ∈ [-0.005, 0.005]`, materials include `player_primary` and `player_trim`.
    - `city.glb`: base ~`0.32×0.26`, height ~`0.50`, `minY ∈ [-0.005, 0.005]`, materials include `player_primary` and `player_trim`.
    - `road.glb`: aligned along X axis, length `0.60..0.64`, width `0.10..0.12`, height `0.06..0.08`, `minY ∈ [-0.005, 0.005]`, materials include `player_primary` and `player_trim`.
    - `robber.glb`: radial footprint `<= 0.145`, height `0.44..0.48`, `minY ∈ [-0.005, 0.005]`, matte dark charcoal + bronze belt.
    - `sea_frame.glb`: hexagonal coastal frame surrounding all 19 pointy-top hexes (outer radius ~`5.35`, inner cutout cleanly fits the 19-hex island without overlapping `r <= 0.99` of any hex center), water surface at `y ≈ 0.09`, beveled wood rim.
    - `harbor_pier.glb`: wooden dock + miniature sailboat + round sign pedestal oriented outward from `+Z` (or calibrated local axis documented in `CONVENTIONS.md`), `minY ∈ [-0.005, 0.005]`.
    - `number_token.glb`: turned wood/ivory disc `r ∈ [0.235, 0.245]`, `maxY ∈ [0.042, 0.048]`, `minY ∈ [-0.005, 0.005]`.
    - `die.glb`: beveled cube `0.36×0.36×0.36` centered at `(0, 0, 0)` with carved pips 1..6 (opposite faces sum to 7: `+Y=1, -Y=6, +Z=2, -Z=5, +X=3, -X=4`), materials `die_body` and `die_pips`.
    - `table_surface.glb`: beveled planked table `22×16×0.6` with top face at `maxY ∈ [-0.005, 0.005]`.
    - `player_tray.glb`: 3-compartment wooden tray ~`2.2×0.9×0.14`, `minY ∈ [-0.005, 0.005]`.

- [ ] **Step 1: Write failing geometric contract tests in `tests/assets-props.test.ts`**

Create tests asserting all 10 `.glb` files exist, parse cleanly with `inspectGlb`, meet their exact bounding-box and resting-plane tolerances (`minY`, `maxY`, radial bounds), and expose the required material names (`player_primary`, `player_trim`, `die_body`, `die_pips`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/assets-props.test.ts`
Expected: FAIL (missing `.glb` files).

- [ ] **Step 3: Author and export the 4 player/board figurine models (`settlement`, `city`, `road`, `robber`) in Sculta**

For each model, save parametric source to `assets/sculta/<name>.sculta` and evaluate via `sculta` MCP `eval` (`strict: true`, `scene: true`, `out: ["public/models/<name>.glb", "assets/sculta/previews/<name>.png"]`, `view: "quad"`). Confirm `WT=ok NM=0` and visually inspect every `.png` preview via `read_file`, refining geometry/proportions if silhouettes look primitive or clunky.

- [ ] **Step 4: Author and export the 6 world/tabletop prop models (`sea_frame`, `harbor_pier`, `number_token`, `die`, `table_surface`, `player_tray`) in Sculta**

Save each `.sculta` source and export `.glb` + quad `.png` via `sculta` MCP `eval` (`strict: true`, `scene: true`). Ensure `sea_frame.glb` uses exact boolean subtraction of the 19 pointy-top hex prisms (`R = 0.995`) from the outer hexagonal ocean + wooden frame so the island drops seamlessly into the coastline. Visually inspect all 6 quad `.png` renders via `read_file`.

- [ ] **Step 5: Run contract test to verify all 10 models pass**

Run: `npx vitest run tests/assets-props.test.ts`
Expected: PASS (all 10 models valid).

- [ ] **Step 6: Commit**

```bash
git add assets/sculta public/models tests/assets-props.test.ts
git commit -m "feat(assets): generate 10 Sculta 3D tabletop pieces and world props"
```

---

### Task 3: Sculta 3D Assets — 6 Cozy Diorama Biome Hex Tiles

**Files:**
- Create: `assets/sculta/hex_forest.sculta`, `hex_hills.sculta`, `hex_pasture.sculta`, `hex_fields.sculta`, `hex_mountains.sculta`, `hex_desert.sculta`
- Create: `public/models/hex_forest.glb`, `hex_hills.glb`, `hex_pasture.glb`, `hex_fields.glb`, `hex_mountains.glb`, `hex_desert.glb`
- Create: `assets/sculta/previews/hex_*.png`
- Test: `tests/assets-hexes.test.ts`

**Interfaces:**
- Consumes: `assets/sculta/CONVENTIONS.md`, `tests/glbInspector.ts`
- Produces:
  - 6 diorama hex `.glb` tiles in `public/models/` obeying strict clearance contract:
    - Pointy-top hex base `R = 0.985`, `y ∈ [0, 0.16]` (slight top bevel), warm earth/stone side skirt.
    - Central clearing (`r <= 0.30`): zero vertices above `y = 0.165`.
    - Biome prop ring (`y > 0.165`): 100% of prop vertices satisfy `0.31 <= sqrt(x^2 + z^2) <= 0.76` (target authoring ring `[0.33, 0.75]`).
    - Distinct readable cozy diorama storytelling per biome:
      - `hex_forest`: 7–9 multi-tier stylized evergreens of varied heights + log pile & stumps.
      - `hex_hills`: stepped terracotta clay terraces + domed brick kiln with chimney + clay stacks.
      - `hex_pasture`: gentle meadow mounds + wooden fence segments + 3 sculpted round sheep with dark heads.
      - `hex_fields`: golden terraced wheat rows + miniature 4-blade windmill + grain sheaves.
      - `hex_mountains`: 3–4 faceted slate peaks with crisp white snow caps + timber mine entrance arch.
      - `hex_desert`: sculpted sand dunes along rim + sandstone rock arch + turquoise oasis pool with stylized palm tree.

- [ ] **Step 1: Write failing clearance contract tests in `tests/assets-hexes.test.ts` (pins Review Focus #5)**

Include `test_biome_hexes_obey_clearance_contract`: for every file in `['hex_forest', 'hex_hills', 'hex_pasture', 'hex_fields', 'hex_mountains', 'hex_desert']`, parse with `inspectGlb` and assert:
1. `minY ∈ [-0.005, 0.005]`, `maxY > 0.35` (confirming real 3D diorama relief, not flat tiles).
2. Base outer XZ radius matches `0.985 ± 0.015` and pointy-top alignment (`max |z|` ≈ `0.985`, `max |x|` ≈ `0.985 * sqrt(3)/2 ≈ 0.853`).
3. Every vertex with `y > 0.17` has radial distance `r = Math.hypot(x, z)` strictly in `[0.305, 0.765]` — guaranteeing zero clipping with `number_token`/`robber` (`r <= 0.24`), `road` (`r >= 0.811`), and `city` (`r >= 0.794`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/assets-hexes.test.ts`
Expected: FAIL (missing `hex_*.glb` files).

- [ ] **Step 3: Author, export, and visually inspect `hex_forest`, `hex_hills`, `hex_pasture` in Sculta**

Create each `.sculta` script using the exact warm *Dorfromantik* palette from Spec Section 5, export `.glb` + quad `.png` via `sculta` MCP `eval` (`strict: true`, `scene: true`), verify `WT=ok NM=0`, and visually inspect all 3 quad PNGs via `read_file`.

- [ ] **Step 4: Author, export, and visually inspect `hex_fields`, `hex_mountains`, `hex_desert` in Sculta**

Create each `.sculta` script, export `.glb` + quad `.png` via `sculta` MCP `eval` (`strict: true`, `scene: true`), verify `WT=ok NM=0`, and visually inspect all 3 quad PNGs via `read_file`.

- [ ] **Step 5: Run clearance contract test to verify all 6 biome tiles pass**

Run: `npx vitest run tests/assets-hexes.test.ts`
Expected: PASS (all 6 hex tiles pass pointy-top, clearing, and outer-clearance checks).

- [ ] **Step 6: Commit**

```bash
git add assets/sculta/hex_*.sculta assets/sculta/previews/hex_*.png public/models/hex_*.glb tests/assets-hexes.test.ts
git commit -m "feat(assets): generate 6 Sculta 3D cozy diorama biome hex tiles"
```

---

### Task 4: 2D Illustrated Card Art Pipeline (12 Cohesive Artworks)

**Files:**
- Create: `public/cards/res_lumber.png`, `res_brick.png`, `res_wool.png`, `res_grain.png`, `res_ore.png`
- Create: `public/cards/dev_knight.png`, `dev_victory_point.png`, `dev_road_building.png`, `dev_year_of_plenty.png`, `dev_monopoly.png`
- Create: `public/cards/award_longest_road.png`, `award_largest_army.png`
- Test: `tests/assets-cards.test.ts`

**Interfaces:**
- Consumes: Spec Section 5 (color palette) and Section 6 (12 artwork filenames)
- Produces:
  - 12 static offline PNG illustrations in `public/cards/` (unified cozy warm gouache/storybook miniature diorama art style matching the 3D board palette, **zero text or letters** baked into any image, portrait aspect ratio ~`4:5` or square `1:1`, file size optimized `<500 KB` each).

- [ ] **Step 1: Write failing asset validation test in `tests/assets-cards.test.ts`**

Assert all 12 expected PNG files exist in `public/cards/`, start with valid PNG magic bytes (`89 50 4E 47`), have width/height ≥ `256px` (parsed from PNG IHDR chunk), and are under `1 MB` each.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/assets-cards.test.ts`
Expected: FAIL (missing card PNGs).

- [ ] **Step 3: Generate the 5 Resource Card illustrations via `image-generator` subagent**

Use one consistent style-anchor brief: cozy warm golden-hour gouache storybook board-game illustration, soft painterly brushwork, tactile miniature diorama aesthetic matching *Dorfromantik*, clean centered focal subject, warm cream vignette edge, strictly NO text, NO letters, NO numbers, NO borders. Generate `res_lumber.png`, `res_brick.png`, `res_wool.png`, `res_grain.png`, `res_ore.png`, copy into `public/cards/`, and visually inspect all 5 with `read_file` (regenerate any image that contains text or clashes with the palette).

- [ ] **Step 4: Generate the 5 Development Card + 2 Special Award illustrations via `image-generator` subagent**

Using the exact same style-anchor brief (no text/numbers), generate `dev_knight.png`, `dev_victory_point.png`, `dev_road_building.png`, `dev_year_of_plenty.png`, `dev_monopoly.png`, `award_longest_road.png`, `award_largest_army.png`, copy into `public/cards/`, and visually inspect all 7 with `read_file`.

- [ ] **Step 5: Run card asset validation test**

Run: `npx vitest run tests/assets-cards.test.ts`
Expected: PASS (all 12 PNGs valid).

- [ ] **Step 6: Commit**

```bash
git add public/cards tests/assets-cards.test.ts
git commit -m "feat(assets): generate 12 cohesive illustrated 2D card and award artworks"
```

---

### Task 5: Pure TypeScript Catan Rules Engine (Geometry, BoardGen, Longest Road & Full Rules)

**Files:**
- Create: `src/engine/types.ts`
- Create: `src/engine/rng.ts`
- Create: `src/engine/geometry.ts`
- Create: `src/engine/boardGen.ts`
- Create: `src/engine/longestRoad.ts`
- Create: `src/engine/rules.ts`
- Test: `src/engine/__tests__/geometry.test.ts`, `src/engine/__tests__/longestRoad.test.ts`, `src/engine/__tests__/rules.test.ts`

**Interfaces:**
- Consumes: none (0 external framework imports)
- Produces:
  - `src/engine/types.ts`:
    - `ResourceType = 'lumber' | 'brick' | 'wool' | 'grain' | 'ore'`
    - `TerrainType = ResourceType | 'desert'`
    - `DevCardType = 'knight' | 'victory_point' | 'road_building' | 'year_of_plenty' | 'monopoly'`
    - `HarborType = 'generic' | ResourceType`
    - `PlayerColor = 'red' | 'blue' | 'orange' | 'white'`
    - `Difficulty = 'easy' | 'medium' | 'hard'`
    - `MapPreset = 'classic' | 'random_balanced'`
    - `TurnPhase = 'SETUP_SETTLEMENT' | 'SETUP_ROAD' | 'PRE_ROLL' | 'DISCARD' | 'MOVE_ROBBER' | 'STEAL' | 'MAIN' | 'ROAD_BUILDING' | 'GAME_OVER'`
    - `ResourceBundle = Record<ResourceType, number>`
    - `GameConfig`, `BoardGraph`, `HexTile`, `VertexNode`, `EdgeNode`, `HarborSpec`, `PlayerState`, `GameState`, `GameAction`, `GameEvent`, `TradeOffer`, `TradeResponse`, `PublicGameView`, `PublicOpponentView`
    - `BUILDING_COSTS`, `PIECE_LIMITS = { settlement: 5, city: 4, road: 15 }`, `BANK_INITIAL_COUNT = 19`
  - `src/engine/rng.ts`: `createRng(seed: number): SeededRng` (`next()`, `nextInt(max)`, `shuffle<T>(arr)`)
  - `src/engine/geometry.ts`: `HEX_RADIUS = 1.0`, `TILE_HEIGHT = 0.16`, `buildBoardGeometry(): BoardTopology` (19 hexes, 54 vertices, 72 edges, 9 fixed coastal harbor edge pairs, adjacency maps & exact XZ coordinates)
  - `src/engine/boardGen.ts`: `generateBoard(preset: MapPreset, seed: number): BoardState`
  - `src/engine/longestRoad.ts`: `computeLongestRoadLength(state: GameState, playerId: number): number`, `recomputeLongestRoadAward(state: GameState): { holder: number | null; length: number }`
  - `src/engine/rules.ts`: `createInitialState(config: GameConfig): GameState`, `getLegalActions(state: GameState): GameAction[]`, `applyAction(state: GameState, action: GameAction): { state: GameState; events: GameEvent[] }`, `getPlayerHarborRate(state: GameState, playerId: number, resource: ResourceType): 2 | 3 | 4`, `getVisibleVP(state: GameState, playerId: number): number`, `getTotalVP(state: GameState, playerId: number): number`

- [ ] **Step 1: Write failing tests for geometry & board generation (`src/engine/__tests__/geometry.test.ts`)**

Test assertions:
- `buildBoardGeometry()` produces exact counts: `19` hexes, `54` unique vertices, `72` unique edges, `9` coastal harbors each referencing 2 valid distinct vertices of one coastal edge.
- Every edge connects 2 vertices at Euclidean distance `1.0 ± 1e-6`.
- `generateBoard('classic', 1)` produces 4 lumber, 4 wool, 4 grain, 3 brick, 3 ore, 1 desert (robber starts on desert, desert has `number: null`), 18 tokens matching exact frequency `{2:1, 3:2, 4:2, 5:2, 6:2, 8:2, 9:2, 10:2, 11:2, 12:1}`.
- `generateBoard('random_balanced', seed)` across 100 seeds NEVER places `6` or `8` on adjacent hexes and always preserves exact tile/token/harbor counts.

- [ ] **Step 2: Run geometry test to verify it fails**

Run: `npx vitest run src/engine/__tests__/geometry.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `types.ts`, `rng.ts`, `geometry.ts`, `boardGen.ts`**

Implement clean pure TypeScript modules. In `boardGen.ts`, for `random_balanced`, assign number tokens using backtracking/red-number-first placement so non-adjacent `6`/`8` is guaranteed deterministically without infinite retries.

- [ ] **Step 4: Run geometry test to verify it passes**

Run: `npx vitest run src/engine/__tests__/geometry.test.ts`
Expected: PASS.

- [ ] **Step 5: Write failing tests for Longest Road (`src/engine/__tests__/longestRoad.test.ts`, pins Review Focus #2)**

Test assertions:
- Simple chain of 5 roads → length 5, award granted (+2 VP); length 4 → no award.
- Branching/forked network and closed 6-hex loop (can traverse 6 edges without reusing an edge) compute exact longest simple edge path.
- `test_longest_road_split_ties_and_win_only_on_own_turn`:
  - Opponent builds settlement on interior vertex of holder's 7-road chain (splitting into 3 + 4):
    - Case A: nobody else has ≥5 → holder becomes `null`.
    - Case B: Player B has 5, Player C has 5 (tie without former holder) → holder becomes `null`.
    - Case C: Former holder's split leaves 5 on one side and Player B has 5 → former holder keeps award.
    - Case D: Player B is sole leader with 6 → award transfers to Player B.

- [ ] **Step 6: Run Longest Road test to verify it fails, then implement `longestRoad.ts`, then verify pass**

Run: `npx vitest run src/engine/__tests__/longestRoad.test.ts` → FAIL → implement exact backtracking DFS over edges skipping traversal through vertices occupied by an opponent's building → re-run → PASS.

- [ ] **Step 7: Write failing comprehensive rules tests (`src/engine/__tests__/rules.test.ts`, pins Review Focus #1, #2, #3)**

Test assertions:
- Snake setup draft for 3 and 4 players (`0..N-1`, `N-1..0`), distance rule enforcement, 2nd settlement grants 1 resource per adjacent non-desert hex.
- Knight playable in `PRE_ROLL` before rolling dice; cannot play dev card bought on same turn; max 1 non-VP dev card per turn; VP cards count immediately for victory on own turn only (never on opponent's turn even if awarded Longest Road).
- `test_bank_scarcity_single_vs_multiple_recipients`: bank has 1 ore left; when 2 players are owed 1 ore each, neither gets ore; when 1 player with a city is owed 2 ore, that player gets the 1 remaining ore.
- `test_road_building_with_one_or_zero_remaining_roads`: playing `road_building` when player has 1 road left in pool allows placing 1 free road and returns cleanly to `MAIN`; when 0 roads or 0 legal edges left, transitions straight back to `MAIN`.
- Roll `7`: players with `>7` cards must discard `Math.floor(total / 2)`, robber must move to a different hex, steals 1 card from chosen adjacent opponent with ≥1 card (skips `STEAL` if none).
- Maritime trades `4:1`, `3:1`, `2:1`; domestic trade execution (`EXECUTE_TRADE`) with validation against duplicate resource on both sides and insufficient funds; Year of Plenty (respects bank balance); Monopoly transfers all matching opponent cards; Largest Army at ≥3 knights with strictly-greater takeover.

- [ ] **Step 8: Run rules test to verify it fails, then implement `src/engine/rules.ts`, then verify pass**

Run: `npx vitest run src/engine/__tests__/rules.test.ts` → FAIL → implement full immutable state transition engine in `src/engine/rules.ts` → re-run → PASS.

- [ ] **Step 9: Commit**

```bash
git add src/engine
git commit -m "feat(engine): implement pure deterministic base Catan rules engine and tests"
```

---

### Task 6: Localization (UA/EN), Procedural Tabletop Audio & Auto-Save Persistence

**Files:**
- Create: `src/i18n/types.ts`, `src/i18n/ua.ts`, `src/i18n/en.ts`, `src/i18n/index.ts`
- Create: `src/audio/soundEngine.ts`
- Create: `src/persistence/saveStore.ts`
- Test: `src/i18n/__tests__/i18n.test.ts`, `src/audio/__tests__/soundEngine.test.ts`, `src/persistence/__tests__/saveStore.test.ts`

**Interfaces:**
- Consumes: `src/engine/types.ts` (minimal `GameState` type import for persistence; or generic `SavedMatchPayload<T>` so Task 6 can run completely in parallel with Task 5!)
- Produces:
  - `src/i18n/index.ts`: `Locale = 'ua' | 'en'`, `I18nKey`, `translate(locale: Locale, key: I18nKey, params?: Record<string, string | number>): string`, complete UA & EN translations for all menus, cards, actions, trade statuses, event log templates, build costs, tooltips, and end-game stats.
  - `src/audio/soundEngine.ts`: `SoundId = 'diceRoll' | 'placeSettlement' | 'placeCity' | 'placeRoad' | 'cardRustle' | 'tradeChime' | 'robberMove' | 'awardGain' | 'victoryFanfare' | 'uiClick'`, `soundEngine` singleton with `play(id: SoundId): void`, `setMuted(muted: boolean): void`, `isMuted(): boolean`.
  - `src/persistence/saveStore.ts`: `SAVE_VERSION = 1`, `SaveEnvelope<T> = { saveVersion: number; savedAt: number; state: T }`, `createSaveStore(adapter?: StorageAdapter)` exposing async `saveGame<T>(state: T): Promise<void>`, `loadGame<T>(): Promise<T | null>`, `clearSave(): Promise<void>`, `hasSave(): Promise<boolean>`, automatically selecting Tauri FS (`BaseDirectory.AppLocalData`, `autosave.json`) when running inside Tauri (`'__TAURI_INTERNALS__' in window`) and `localStorage` otherwise.

- [ ] **Step 1: Write failing tests for i18n parity, audio mute/graceful no-op, and persistence corruption handling (pins Review Focus #4)**

Tests:
- `src/i18n/__tests__/i18n.test.ts`: `ua` and `en` have identical key sets, zero empty strings, interpolation `{player}` / `{count}` works cleanly.
- `src/audio/__tests__/soundEngine.test.ts`: `play()` never throws in Node (no `AudioContext`), `setMuted(true)` suppresses playback, mute state persists across reads.
- `src/persistence/__tests__/saveStore.test.ts`: round-trip `saveGame` → `hasSave() === true` → `loadGame()` returns deep-equal state → `clearSave()` removes it; `test_load_corrupt_or_wrong_version_returns_null` verifies malformed JSON and `{ saveVersion: 999, state: {} }` return `null` without throwing.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/i18n src/audio src/persistence`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `src/i18n/*`, `src/audio/soundEngine.ts`, and `src/persistence/saveStore.ts`**

- Write rich, natural Ukrainian (`ua.ts` — authentic Ukrainian Catan terms: Поселення, Місто, Дорога, Розбійник, Дерево, Глина, Вівця, Пшениця, Руда, Лицар, Будівництво доріг, Рік достатку, Монополія, Переможний бал, Найдовший шлях, Найбільша армія) and matching English (`en.ts`).
- Implement `soundEngine.ts` using pure Web Audio API oscillators, filtered noise bursts, and gain envelopes for crisp wooden tabletop foley (dice tumble clicks, warm wood thud, paper card rustle, bell chord).
- Implement `saveStore.ts` with dynamic import of `@tauri-apps/plugin-fs` guarded behind Tauri runtime detection + `localStorage` fallback + safe `JSON.parse` & `saveVersion === SAVE_VERSION` check.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/i18n src/audio src/persistence`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/i18n src/audio src/persistence
git commit -m "feat(platform): add UA/EN i18n, procedural Web Audio tabletop foley, and auto-save store"
```

---

### Task 7: Fair `PublicGameView`, 3-Tier Tactical Bot AI & 500-Game Fuzz Simulation

**Files:**
- Create: `src/engine/publicView.ts`
- Create: `src/engine/ai.ts`
- Test: `src/engine/__tests__/ai.test.ts`, `src/engine/__tests__/fuzz500.test.ts`

**Interfaces:**
- Consumes: `src/engine/types.ts`, `geometry.ts`, `rules.ts`, `longestRoad.ts`, `rng.ts`
- Produces:
  - `src/engine/publicView.ts`:
    - `buildPublicView(state: GameState, viewerId: number): PublicGameView` (deep-omits opponent hands and unrevealed VP dev cards; exposes opponent `cardCount`, `visibleVP`, `playedKnights`, `devCardCount`, board state, and public `eventHistory`).
  - `src/engine/ai.ts`:
    - `BotTurnTradeContext = { tradesExecuted: number; humanPrompted: boolean; acquiredResources: Set<ResourceType> }`
    - `chooseBotAction(view: PublicGameView, difficulty: Difficulty, rng: SeededRng, tradeContext?: BotTurnTradeContext): GameAction`
    - `evaluateTradeOffer(view: PublicGameView, proposerId: number, give: ResourceBundle, want: ResourceBundle, difficulty: Difficulty, rng: SeededRng): TradeResponse` (`{ kind: 'ACCEPT' } | { kind: 'COUNTER'; give: ResourceBundle; want: ResourceBundle } | { kind: 'REJECT' }`)
    - `proposeBotTrade(view: PublicGameView, difficulty: Difficulty, rng: SeededRng, tradeContext: BotTurnTradeContext): { give: ResourceBundle; want: ResourceBundle } | null` (honors max 3 domestic trades per bot turn, anti-cycling guard forbidding re-offering a resource acquired earlier in the same turn, fair `1:1` or generous `2:1` ratios only).

- [ ] **Step 1: Write failing AI unit tests (`src/engine/__tests__/ai.test.ts`)**

Test assertions:
- `buildPublicView(state, botId)` strictly hides opponents' `resources` and unrevealed `victory_point` cards while keeping viewer's own full hand intact.
- Setup placement on `medium`/`hard` prefers higher pip totals and resource diversity over 2/12 desert edge spots.
- `hard` bot plays Knight before rolling (`PRE_ROLL`) when robber blocks its highest-pip producing hex.
- `hard` bot rejects trades that hand a player with `≥8 visibleVP` a direct resource toward building, and never proposes `1:3` predatory offers.
- Anti-cycling guard: after receiving `ore` in trade #1 of a turn, `proposeBotTrade` never proposes giving `ore` in trade #2 of the same turn, and stops after 3 domestic trades in one turn.

- [ ] **Step 2: Run AI unit tests to verify they fail**

Run: `npx vitest run src/engine/__tests__/ai.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/engine/publicView.ts` and `src/engine/ai.ts`**

Implement:
- Public-history opponent resource belief estimator (tracks recent `RESOURCES_DISTRIBUTED`, `BUILDING_PLACED`, `TRADE_EXECUTED`, `CARDS_DISCARDED` events) used for `Monopoly`, robber targeting, and counter-offers without ever touching hidden hands.
- Goal-oriented tactical utility evaluator across `easy` (small noise, looser trade threshold), `medium` (pip scoring, diversity, build deficit, leader robber targeting), and `hard` (2:1 port synergy, Longest Road / Largest Army race bonuses, visible-VP leader denial, pre-roll unblocking Knight).
- Smart domestic trade proposer & responder (`ACCEPT` / `COUNTER` / `REJECT`) supporting bot ↔ human and bot ↔ bot trading up to 3 trades/turn with anti-cycling tracking.

- [ ] **Step 4: Write and run 500-game deterministic bot-vs-bot fuzz simulation (`src/engine/__tests__/fuzz500.test.ts`)**

Simulate 500 full matches spanning 3 & 4 players, all 3 difficulties (`easy`, `medium`, `hard`), both `classic` and `random_balanced` maps, with full bot ↔ bot domestic trading enabled. Assert:
- 500 / 500 matches reach `phase === 'GAME_OVER'` with `winnerId !== null` and `getTotalVP(state, winnerId) >= 10`.
- Zero illegal actions, zero thrown exceptions, zero deadlocks (every match completes in `<400` turns).
- Domestic trades actually occur across the suite (`totalDomesticTrades > 0`).

Run: `npx vitest run src/engine/__tests__/ai.test.ts src/engine/__tests__/fuzz500.test.ts`
Expected: PASS (500/500 games complete cleanly).

- [ ] **Step 5: Commit**

```bash
git add src/engine/publicView.ts src/engine/ai.ts src/engine/__tests__/ai.test.ts src/engine/__tests__/fuzz500.test.ts
git commit -m "feat(ai): add fair PublicGameView, 3-tier tactical Bot AI, and 500-game fuzz test"
```

---

### Task 8: Zustand Game Store, Bot Turn Scheduler, UX Trade Filter & Auto-Save Wiring

**Files:**
- Create: `src/store/gameStore.ts`
- Test: `src/store/__tests__/gameStore.test.ts`

**Interfaces:**
- Consumes: `src/engine/*` (including `BotTurnTradeContext` from `ai.ts` and `buildPublicView` from `publicView.ts`), `src/audio/soundEngine.ts`, `src/persistence/saveStore.ts`, `src/i18n/index.ts`
- Produces:
  - `src/store/gameStore.ts`: `useGameStore` Zustand hook exposing:
    - Screen & settings: `screen: 'menu' | 'playing'`, `locale: Locale`, `cameraPreset: 'table45' | 'top'`, `botSpeed: 1 | 2`, `muted: boolean`, `hasSavedMatch: boolean`
    - Active match state: `gameState: GameState | null`, `interactionMode: 'idle' | 'build_road' | 'build_settlement' | 'build_city' | 'move_robber' | 'road_building'`, `diceAnimation: { d1: number; d2: number; rollId: number; rolling: boolean } | null`, `floatingGains: Array<{ id: number; hexId: number; playerId: number; resource: ResourceType; amount: number }>`, `eventFeed: GameEvent[]`
    - Trading UI state: `tradeModalOpen: boolean`, `botResponses: Record<number, TradeResponse>`, `incomingBotTrade: { botId: number; give: ResourceBundle; want: ResourceBundle } | null`
    - Actions: `initApp()`, `startNewGame(config)`, `continueSavedGame()`, `returnToMenu()`, `dispatchHumanAction(action)`, `setInteractionMode(mode)`, `proposeHumanTrade(give, want)`, `acceptBotResponse(botId)`, `respondToIncomingBotTrade(accept: boolean)`, `setLocale(locale)`, `setCameraPreset(preset)`, `setBotSpeed(speed)`, `toggleMute()`, `stepBotOnce()` (testable deterministic single-step trigger driven by scheduler timer at `650ms` for `1x` / `250ms` for `2x`).

- [ ] **Step 1: Write failing store tests (`src/store/__tests__/gameStore.test.ts`)**

Test assertions:
- Starting a new game saves automatically; `initApp()` detects saved match and `continueSavedGame()` restores exact state; reaching `GAME_OVER` clears auto-save.
- UX trade popup courtesy filter: when a bot proposes a trade during its turn, `incomingBotTrade` is ONLY set if the human player holds the requested `want` resources AND has not already been prompted by that bot this turn; otherwise the offer immediately resolves against other bots.
- If the human declines `incomingBotTrade`, the store immediately checks remaining bots clockwise and executes the first `ACCEPT` (emitting a visible `TRADE_EXECUTED` event).
- Advancing `stepBotOnce()` plays through bot setup and turns cleanly without stalling.

- [ ] **Step 2: Run store test to verify it fails**

Run: `npx vitest run src/store/__tests__/gameStore.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/store/gameStore.ts`**

Wire engine actions, sound cues (`soundEngine.play(...)`), auto-save (`saveStore.saveGame(...)` / `clearSave()`), floating hex gain events, dice roll animation trigger, bot pacing timer (`650ms` / `250ms`), and trade resolution flow cleanly.

- [ ] **Step 4: Run store test to verify it passes**

Run: `npx vitest run src/store/__tests__/gameStore.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/store
git commit -m "feat(store): add Zustand game store, bot pacing, trade orchestration, and auto-save"
```

---

### Task 9: Cozy 3D Tabletop Diorama Scene (React Three Fiber)

**Files:**
- Create: `src/scene/textures.ts`
- Create: `src/scene/materials.ts`
- Create: `src/scene/CameraRig.tsx`
- Create: `src/scene/DiceRoller.tsx`
- Create: `src/scene/BoardScene.tsx`
- Create: `src/scene/InteractiveLayer.tsx`
- Create: `src/scene/TabletopCanvas.tsx`
- Test: `src/scene/__tests__/diceOrientation.test.ts`

**Interfaces:**
- Consumes: `public/models/*.glb`, `src/engine/geometry.ts`, `src/store/gameStore.ts`
- Produces:
  - `<TabletopCanvas />` self-contained full-viewport 3D scene component:
    - Loads and caches all 16 Sculta `.glb` models via `useGLTF` + `useGLTF.preload`.
    - Renders warm golden-hour sunlight (`PCFSoftShadowMap`, `2048×2048`), sky/ground `hemisphereLight`, cool rim accent, `ACESFilmicToneMapping` (~1.05).
    - Renders `table_surface.glb`, `sea_frame.glb`, 19 biome diorama hexes (`hex_*.glb`), 9 `harbor_pier.glb` with crisp `CanvasTexture` harbor rate signs (`3:1` or resource color badge + `2:1`), 18 `number_token.glb` with crisp high-DPI `CanvasTexture` (`6` and `8` in crimson with 5 probability pips), `robber.glb` at `y = 0.16` on desert or `y = 0.205` centered directly ON TOP of blocked `number_token` (with red rim highlight + readable floating blocked-number badge), 4 decorative `player_tray.glb` around the table edge holding remaining piece counts.
    - Player piece recoloring (`materials.ts`): clones `player_primary` material per player color (`#C8433A`, `#2E6DA8`, `#E0862B`, `#EAE2D3`) while keeping `player_trim` tactile neutral; spring drop-in animation on new builds.
    - `<CameraRig />`: constrained `OrbitControls` (`minPolarAngle=15°`, `maxPolarAngle=68°`, `minDistance=6.5`, `maxDistance=17.5`) + smooth interpolation between `table45` and `top` presets (plus slow gentle turntable drift on Main Menu background!).
    - `<DiceRoller />`: animates red & yellow `die.glb` tumbling on the wooden table beside the sea frame and landing deterministically with the exact engine `(d1, d2)` faces pointing `+Y` (tested mathematically in `diceOrientation.test.ts`!).
    - `<InteractiveLayer />`: glowing placement markers on valid vertices/edges/hexes, translucent 3D ghost silhouettes (`settlement`/`city`/`road`/`robber`) on hover, click-to-place dispatch, and floating `+1/+2` resource gain badges above rolled hexes.

- [ ] **Step 1: Write failing dice-face quaternion orientation test (`src/scene/__tests__/diceOrientation.test.ts`)**

Test `getDieRotationForFace(face: 1 | 2 | 3 | 4 | 5 | 6): [number, number, number]` by rotating the local face normal vector for each face `1..6` (matching `die.glb` face mapping `+Y=1, -Y=6, +Z=2, -Z=5, +X=3, -X=4`) and asserting the transformed vector points straight up `(0, 1, 0)` within `1e-5`.

- [ ] **Step 2: Run dice orientation test to verify it fails**

Run: `npx vitest run src/scene/__tests__/diceOrientation.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `textures.ts`, `materials.ts`, `CameraRig.tsx`, `DiceRoller.tsx`**

Build pure helper utilities for CanvasTextures (number tokens, harbor signs), matte tactile player materials, constrained `OrbitControls` with preset lerping, and deterministic procedural 3D dice bounce landing on `getDieRotationForFace(d1/d2)`.

- [ ] **Step 4: Run dice orientation test to verify it passes**

Run: `npx vitest run src/scene/__tests__/diceOrientation.test.ts`
Expected: PASS.

- [ ] **Step 5: Implement `BoardScene.tsx`, `InteractiveLayer.tsx`, and `TabletopCanvas.tsx`**

Assemble the full cozy 3D tabletop diorama, spring drop-in piece animations, robber-on-token placement with blocked-number badge, hover ghost previews, valid-spot rings, and floating hex resource gain popups. Verify `npx tsc --noEmit`.

- [ ] **Step 6: Commit**

```bash
git add src/scene
git commit -m "feat(scene): build cozy 3D diorama tabletop scene in React Three Fiber"
```

---

### Task 10: Modern Stylized HUD, Main Menu, Trade Drawer & Overlays

**Files:**
- Create: `src/ui/MainMenu.tsx`
- Create: `src/ui/TopBar.tsx`
- Create: `src/ui/HandAndActions.tsx`
- Create: `src/ui/TradeModal.tsx`
- Create: `src/ui/EventFeedAndCostCard.tsx`
- Create: `src/ui/GameOverlays.tsx`
- Modify: `src/App.tsx`, `src/index.css`

**Interfaces:**
- Consumes: `src/store/gameStore.ts`, `src/i18n/index.ts`, `public/cards/*.png`, `src/scene/TabletopCanvas.tsx`
- Produces:
  - Complete modern paper-glass tabletop UI leaving ~80% of the viewport open to the 3D table:
    - `MainMenu.tsx`: translucent warm-cream card over the live rotating 3D board — "Продовжити партію" (when `hasSavedMatch`), New Game selector (3/4 players, Easy/Medium/Hard, Classic/Balanced Random, 4 color swatches, UA/EN toggle).
    - `TopBar.tsx`: compact opponent badges top-left (color dot, bot name, visible VP, hand count, played knights, road length, Longest Road / Largest Army award mini-badges using `award_*.png`, active-turn glow); quick controls top-right (`Стіл 45° | Зверху`, `1x | 2x`, Mute, `UA | EN`, Menu).
    - `HandAndActions.tsx`: bottom-left human profile (total VP incl. hidden VP cards, remaining `5/4/15` pieces, owned awards); bottom-center tactile fanned hand of the 5 illustrated resource cards (`res_*.png`) with count badges & smooth hover lift + illustrated dev card stack (`dev_*.png`); bottom-right contextual turn buttons (`Кинути кубики`, `Дорога`, `Поселення`, `Місто`, `Карта розвитку`, `Торгівля`, `Завершити хід`) with exact legality highlighting and active placement-mode cancel button.
    - `TradeModal.tsx`: clean 2-tab drawer — **Банк і порти** (auto-computes `2:1 / 3:1 / 4:1` from owned harbors) and **Боти** (build give/want offer, see each bot's live `Accept` / `Counter` / `Reject` card, accept with one click).
    - `EventFeedAndCostCard.tsx`: collapsible Build Cost quick-reference popover + subtle 4-line recent action feed on right edge.
    - `GameOverlays.tsx`: Discard-on-7 card picker, Steal Victim selector, Year of Plenty (2 resources) / Monopoly (1 resource) modals, compact non-blocking Incoming Bot Trade card (`Прийняти` / `Відхилити`), and Victory Summary screen with full match breakdown & "Нова гра" / "В меню".
    - `src/App.tsx`: mounts `<TabletopCanvas />` permanently underneath `<MainMenu />` or the active HUD so menu→game transition is seamless with zero WebGL remount.

- [ ] **Step 1: Define warm paper-glass design tokens and card animations in `src/index.css`**

Add clean Tailwind v4 theme variables matching Spec Section 5 (warm cream glass `rgba(252, 248, 240, 0.88)`, warm ink `#2C241E`, subtle wood-tan border `#D8CBB8`, player color accents, crisp system geometric/humanist font stack — 100% offline, no Google Fonts).

- [ ] **Step 2: Implement `MainMenu.tsx`, `TopBar.tsx`, and `EventFeedAndCostCard.tsx`**

Build responsive, keyboard-accessible components using `translate(locale, ...)` for every visible label (zero hardcoded copy).

- [ ] **Step 3: Implement `HandAndActions.tsx`, `TradeModal.tsx`, and `GameOverlays.tsx`**

Render the illustrated `public/cards/*.png` cards with crisp localized labels overlaid in HTML/CSS, smooth fan layout, full Bank/Port + Bot counter-offer trade flow, and all contextual Catan modals (discard, steal, year of plenty, monopoly, incoming bot trade, victory summary).

- [ ] **Step 4: Wire `src/App.tsx` and verify TypeScript & Vite production build**

Connect `<TabletopCanvas />` + `initApp()` + `<MainMenu />` / HUD + `Escape` key shortcut to cancel active placement mode.
Run: `npx tsc --noEmit && npm run build`
Expected: 0 TypeScript errors, Vite production bundle builds cleanly.

- [ ] **Step 5: Commit**

```bash
git add src/ui src/App.tsx src/index.css
git commit -m "feat(ui): implement modern paper-glass tabletop HUD, menu, trade drawer, and overlays"
```

---

### Task 11: Full Verification, Live Visual Inspection & Tauri Desktop Build

**Files:**
- Modify: any targeted visual/layout/build fixes discovered during live verification

**Interfaces:**
- Consumes: all prior tasks
- Produces: verified passing test suite, verified Vite + Tauri desktop build, and visually verified live 3D tabletop rendering across Menu, Active Gameplay, Placement Preview, Trade Drawer, and UA/EN modes.

- [ ] **Step 1: Run complete automated verification suite**

Run: `npx vitest run && npx tsc --noEmit && npm run build`
Expected: All unit tests, Sculta `.glb` geometric contract tests, 2D card tests, i18n/audio/persistence tests, store tests, and 500-game bot-vs-bot fuzz simulation PASS; zero TS errors; Vite build succeeds.

- [ ] **Step 2: Verify native Tauri v2 desktop compilation**

Run: `cd src-tauri && cargo check && cargo build`
Expected: Native Tauri v2 desktop binary compiles cleanly with zero errors against installed `webkit2gtk-4.1`.

- [ ] **Step 3: Live visual QA of the 3D diorama tabletop & HUD**

Start `npm run dev` temporarily, open `http://localhost:1420` via the browser subagent, and visually inspect screenshots of:
1. Main Menu floating over the live 3D wooden table and island diorama.
2. Active match gameplay (3D hex biomes, crisp readable number tokens, harbors, settlements/roads, warm golden-hour shadows, uncluttered ~80% board view).
3. Building placement hover ghost preview + Dice roll + Trade modal + `UA / EN` language switch + `Стіл 45°` / `Зверху` camera presets.
4. Zero browser console errors or missing asset 404s.

Fix any visual/alignment/UI issue found, re-verify tests and build, and shut down the temporary dev server.

- [ ] **Step 4: Final commit (if any polish fixes were applied)**

```bash
git status
# commit any polish fixes cleanly
```
