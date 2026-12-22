# Sculta → glTF / Three.js Conventions

Verified by running `npx -y sculta-3d eval --strict --scene --out` and inspecting the exported binary `.glb` files with `tests/glbInspector.ts`.

## 1. Axis Mapping (Sculta Z-up → glTF / Three.js Y-up)

Sculta models in right-handed **Z-up** coordinates and automatically applies a right-handed `Rx(-90°)` conversion when exporting `.glb` in glTF **Y-up** coordinates:

```text
(x, y, z)_sculta  -->  (x, z, -y)_gltf
```

Verified with an asymmetric calibration box (`box(1, 2, 3) | move(10, 20, 30)`):
- Sculta Z-up bbox: `[9.50, 19.00, 28.50] .. [10.50, 21.00, 31.50]`
- Exported glTF Y-up bbox: `min = [9.5, 28.5, -21.0]`, `max = [10.5, 31.5, -19.0]`

Practical consequences:
- Sculta `+Z` (`z0`, height) maps to glTF `+Y` (vertical up in Three.js).
- Build every tabletop prop/tile/piece resting on `z0 = 0` in Sculta so it rests cleanly on `y = 0` in Three.js.
- Sculta `+X` maps to glTF `+X`.
- Sculta `+Y` maps to glTF `-Z` (and `-Y_sculta` maps to `+Z_gltf`). Account for this sign flip on asymmetric front/back features.

## 2. Pointy-Top Hex Orientation

In Sculta, `cyl(r, h, segs=6, z0=0)` places hex vertices at `k * 60°` in the XY plane (`0°, 60°, 120°, 180°, 240°, 300°`), which exports as a **flat-top** hex in glTF XZ (`max |x| = r`, `max |z| = r * sqrt(3) / 2`).

For **pointy-top** Catan hexes, ALWAYS apply `| rot(0, 0, 30)`:

```sculta
hex = cyl(0.985, 0.16, segs=6, z0=0) | rot(0, 0, 30)
```

Verified `inspectGlb` measurement (`r = 0.985`, `h = 0.16`):
- `min`: `[-0.853035, 0, -0.985]`
- `max`: `[0.853035, 0.16, 0.985]`
- XZ vertex angles: `30°, 90°, 150°, 210°, 270°, 330°` (`30° + k * 60°`), with top/bottom points at `(0, y, ±0.985)` and side flats at `x = ±0.853035` (`0.985 * sqrt(3)/2`).

## 3. Units, Scale & Watertightness

- Model directly in world meters (`1.0` unit = `1.0` Three.js scene unit; standard hex outer radius `R = 1.0`, tile outer radius `0.985` for a crisp `0.015` bevel gap).
- Always run `sculta-3d eval --strict --scene` so non-manifold or approximate booleans fail fast (`WT=ok NM=0`).
- Prefix helper/cutter meshes with `_` (e.g. `_cut`, `_base`) so `--scene` exports only named final parts.

## 4. Material & Color Contract

- Specify material colors in Sculta as display **sRGB** (`0..1`); Sculta converts them to linear RGB in `.glb` PBR `baseColorFactor`.
- Give each distinct material a unique name (`mat("unique_name", color=(r, g, b), roughness=..., metallic=...)`) so glTF `materials[].name` stays clean without duplicate-name suffixes, and repeat identical definitions if reused.
- Never bake per-player colors into piece `.glb` materials when the runtime tints or replaces materials by `materialNames` — use the mandatory semantic material names:
  - Player pieces (`settlement.glb`, `city.glb`, `road.glb`): `player_primary` (neutral white `(0.95, 0.95, 0.95)` tinted at runtime) and `player_trim` (neutral stone/wood accent).
  - Dice (`die.glb`): `die_body` (tinted red/yellow at runtime) and `die_pips` (recessed pip contrast material).
  - All other models: unique semantic material names per color (`terrain_forest`, `wood_oak`, `sea_water`, etc.).
