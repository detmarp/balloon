---
name: web-games-new-app
description: Scaffold and build a new square-canvas mini-app inside /home/antigravity/web-games following the repository's reusable core framework, demo mode, randomization, and testing conventions.
---

# New Web Game Workflow

Use when creating a new mini-app under `/home/antigravity/web-games/<slug>/` or adding a `demo` screen to an existing one.

## Steps

1. **Create `<slug>/index.html`** (relative paths only):
   - Link `../core/shell.css`.
   - Bootstrap via `<script type="module">`:
     ```html
     <script type="module">
       import { runApp } from '../core/app.js';
       import { MyGameApp, APP_OPTIONS } from './app.js';
       runApp(MyGameApp, APP_OPTIONS);
     </script>
     ```
2. **Create `<slug>/app.js`**:
   - Export `class <Name>App` and `export const APP_OPTIONS = { title: '...', backUrl: '../' }` (never call `runApp()` inside `app.js`).
   - Draw everything inside the logical `800×800` canvas; put compact status stats in `fw.hud` using `.fw-meta`, `.fw-stat`, `.fw-label`, `.fw-value`, `.fw-swatch`, `.fw-list`, `.fw-row`.
   - Guard HUD DOM updates with a `lastHudKey` string check and null-check HUD refs (in demo mode `fw.hud` is detached).
   - Never attach input listeners; read `fingers` (`touches`, `released`, `count`) inside `draw(dt, time, fingers)`. Keep coordinates unclamped.
   - Define `this.screens` with at least the play screen and a `demo` screen:
     - Make `demo` loop cleanly with subtle randomization (speed, timing, colors, pauses, flips, or imperfect AI) so tiles feel distinct.
     - Keep demo background transparent (or theme-aware) with neutral contrast so it blends with light/dark menu tiles.
     - If allocating an offscreen canvas buffer, scale it down (e.g. `0.5×`) when `fw.demo` is true while keeping logical coordinates.
3. **Register in `/home/antigravity/web-games/games.json`**:
   - Add `{ "title": "...", "path": "./<slug>/", "status": "wip", "order": <next> }`.
4. **Keep changes bite-sized**:
   - Build only what was requested. Do not modify unrelated games or `core/` unless needed.
5. **Verify & preview**:
   - Run `node --input-type=module --check < /home/antigravity/web-games/<slug>/app.js`.
   - Run a small Node simulation verifying: normal play input/state transitions, `demo` starts cleanly (even when `APP_OPTIONS.initialScreen` is set), `demo` loops without modifying score, and `demo` completes cleanly at `15 fps` (`dt = 1/15`).
   - Follow the `web-games-preview` skill to bundle and embed the preview.
