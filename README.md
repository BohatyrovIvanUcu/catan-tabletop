<div align="center">

<img src="docs/assets/avatar.png" alt="Catan Tabletop Avatar" width="168" height="168" />

# Catan Tabletop

**Stylized 3D tabletop Catan against fair AI bots — built with Tauri v2, React Three Fiber, and Sculta.**

[![Play Online](https://img.shields.io/badge/Play%20Online-Web-f59e0b)](https://catan-tabletop.catan-tabletop.workers.dev/)
[![Release Linux](https://github.com/BohatyrovIvanUcu/catan-tabletop/actions/workflows/release.yml/badge.svg)](https://github.com/BohatyrovIvanUcu/catan-tabletop/actions/workflows/release.yml)
[![Latest Release](https://img.shields.io/github/v/release/BohatyrovIvanUcu/catan-tabletop?color=c8433a&label=Linux%20Release)](https://github.com/BohatyrovIvanUcu/catan-tabletop/releases/latest)
[![License](https://img.shields.io/badge/offline-100%25%20local-2f6343)](#features)
[![Languages](https://img.shields.io/badge/languages-UA%20%7C%20EN-e0862b)](#features)

**[Play directly in your browser →](https://catan-tabletop.catan-tabletop.workers.dev/)**

</div>

---

## Quick Install (Linux)

Download the latest Linux build directly from **[GitHub Releases](https://github.com/BohatyrovIvanUcu/catan-tabletop/releases/latest)** — no Node.js or Rust required.

### Option 1: AppImage (Any Linux distro — easiest)

1. Download `Catan.Tabletop_*_amd64.AppImage` from **[Releases](https://github.com/BohatyrovIvanUcu/catan-tabletop/releases/latest)**.
2. Make it executable and launch:

```bash
chmod +x Catan.Tabletop_*.AppImage
./Catan.Tabletop_*.AppImage
```

### Option 2: Debian / Ubuntu / Linux Mint (`.deb`)

```bash
sudo apt install ./Catan.Tabletop_*.deb
```

### Option 3: Fedora / openSUSE / RHEL (`.rpm`)

```bash
sudo dnf install ./Catan.Tabletop-*.rpm
```

---

## Features

- **Cozy 3D Tabletop Diorama** — sitting-at-the-table perspective (`45°` & `Top-Down` camera presets) with custom watertight 3D models (6 biome hexes, cottages, cities, roads, twin-pier harbors, robber, wooden dice, and player trays) generated with **Sculta**.
- **Opening Dice Roll for Turn Order** — every match starts with all players rolling 2d6 in turn (with automatic tie-break re-rolls) to determine who places first.
- **Complete Classic Catan Rules** — 3–4 players, 10 VP target, Classic & Balanced-Random maps (no adjacent 6/8), snake setup, robber + >7 discard + steal reveal, bank scarcity, 4:1 / 3:1 / 2:1 maritime trading, domestic human↔bot & bot↔bot trading, Longest Road, Largest Army, and all 5 Development Cards (with Knight playable before rolling dice).
- **Fair 3-Tier Bot AI** — `Easy`, `Medium`, and `Hard` bots operating strictly on a redacted `PublicGameView` (no peeking at hidden cards).
- **Clean Paper-Glass HUD** — illustrated SVG resource and development card fans, radial build wheel, compact card-based bank & bot trading, collapsible match log, adjustable bot speed (`1x` / `2x`), procedural Web Audio sound effects, and automatic match saving.
- **Bilingual & Offline** — **Ukrainian (default)** and **English** UI (`UA / EN`), 100% offline with zero external network calls.

## Controls & Shortcuts

| Action | Control |
| --- | --- |
| Orbit / zoom camera | Mouse drag & scroll wheel |
| Toggle camera preset | `Стіл 45°` / `Зверху` (`Table 45°` / `Top-Down`) |
| Toggle fullscreen | `F11` or top-right fullscreen button |
| Cancel build / open pause menu | `Esc` |

---

## Build from Source

### Prerequisites

- **Node.js 20+** and **npm**
- **Rust (stable)** via [rustup](https://rustup.rs/)
- **Linux Tauri v2 system libraries** (Debian/Ubuntu):

```bash
sudo apt update && sudo apt install -y \
  libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev \
  patchelf libssl-dev libgtk-3-dev
```

### Run & Build

```bash
git clone https://github.com/BohatyrovIvanUcu/catan-tabletop.git
cd catan-tabletop
npm install

# Run native desktop app in development mode
npm run tauri dev

# Or run in browser only (http://localhost:1420)
npm run dev

# Run typecheck and full test suite (including 500-game bot fuzz test)
npm run typecheck && npm test

# Build native Linux installers (.deb, .AppImage, .rpm)
npm run tauri build
```

---

## Creating a New Linux Release

Pushing a version tag (`v*`) automatically runs [`.github/workflows/release.yml`](.github/workflows/release.yml), verifies TypeScript & tests, builds `.AppImage`, `.deb`, and `.rpm` bundles on Ubuntu 22.04, and publishes them to GitHub Releases:

```bash
git tag v0.1.0
git push origin v0.1.0
```

## Tech Stack

- **Desktop Shell:** Tauri v2 (Rust)
- **Frontend & 3D:** React 19, TypeScript, React Three Fiber, Three.js, Tailwind CSS v4, Zustand
- **3D Assets:** Sculta (watertight procedural `.glb` models)
- **Audio & Testing:** Procedural Web Audio API, Vitest
