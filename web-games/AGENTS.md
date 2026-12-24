# web-games

Reusable micro-framework and square-canvas mini-apps hosted cleanly as static files (GitHub Pages `*.github.io` compatible, zero build step, zero external deps).

## Architecture
- `core/` — shared framework:
  - `app.js` — `runApp(AppClass, options)`, responsive layout (header on tall/narrow, sidebar on wide), logical `800×800` canvas transform/clear before every `draw`, `MIN_DT = 0.005`, `MAX_DT = 0.1`, `gameTime += dt`, `screen`/`screenTime`/`idleTime`, `demo`, `mountEl`, `externalRaf` (`tick(now)`), `maxBuffer`, top-left `×` exit button, `destroy()`.
  - `fingers.js` — sole owner of touch/mouse/pen listeners (Pointer Events) + iOS/Android gesture blocking; exposes polled `sample()` and `destroy()`. Coordinates are **unclamped** (negative and `> 800` allowed). Mouse capture only (`lostpointercapture` ignored for touch).
  - `ui.js` — shared canvas helpers (`roundRect`, `hitTest`).
  - `shell.css` — mini-app shell styles only (`.fw-wrap`, `.fw-panel`, `.fw-close`, `.fw-pad`, `.fw-canvas`, HUD classes).
- Top-level menu (`index.html`, `menu.css`, `games.json`, `.nojekyll`):
  - Keep `menu.css` decoupled from `core/shell.css`.
  - Menu stays a normal scrollable page (`overflow-y: auto`), 2 columns narrow / 3 max wide, live demo tiles driven by a **single shared `rAF` loop** + `IntersectionObserver` (`minDt: 1 / 15`, `maxBuffer: 300`).
  - Each tile uses a transparent full-area overlay (`touch-action: pan-y`) with readable white text + drop shadow so scrolling stays smooth.
- Per-game folders (`<slug>/index.html` + `<slug>/app.js`):
  - `app.js` exports `class <Name>App` and `export const APP_OPTIONS = { title, backUrl: '../', ... }`; **never** auto-call `runApp()` inside `app.js` so the menu can import it cleanly.
  - `<slug>/index.html` contains the tiny `<script type="module">` bootstrap calling `runApp(...)`.
- All paths must stay relative so the folder works at `user.github.io/`, `user.github.io/<repo>/`, or `user.github.io/<repo>/web-games/`.

## Hard Rules
- Never add `resize` or `load` listeners; check viewport/DPR at the top of `tick(now)`.
- Everything inside the `800×800` square is drawn on `<canvas>` (no DOM buttons or overlays inside the game pad).
- Never clamp pointer coordinates in `core/fingers.js` or game code.
- Never attach input listeners inside individual games; read `fingers` in `draw(dt, time, fingers)`.
- In `core/app.js`, `demo && 'demo' in activeScreens` must take precedence over `initialScreen`.
- Never put `overflow: hidden` on `html, body` (blanks the entire page in Antigravity's Android WebView standalone viewer; keep `overflow: hidden` on `.fw-pad` instead).
- For previews: **no inline `<agent-embed>` previews by default** (they pile up live WebViews/WebGL contexts in chat history—only embed inline if explicitly asked). Use pure inline CSS only (no external Tailwind CDN), no nested `iframe srcdoc`, and always emit **fresh versioned standalone filenames** (`web_games_menu_v<N>.html`, `<slug>_v<N>.html`) so mobile viewers never serve stale cached builds.

## Design Conventions
- Give every game a `screens.demo` attract mode with subtle randomization (speed, pattern, timing, pauses, or AI mistakes) so looping tiles stay lively.
- Demo Paint offscreen buffers may run at low res (`0.5×`) while preserving logical `680×800` coordinates.
- For apps with large sets of procedural icons/sprites, extract drawing code into a dedicated sibling module (e.g., `icons.js`) using reusable shape helpers and a capped palette (~20 colors); `scripts/bundle.py` auto-inlines sibling `./*.js` imports.
- Prefer unified player/entity interfaces (`beginTurn()` / `update(dt, context)`) and explicit state machines with `stateTime` for animated transitions.
- When changing `core/` or any game app, verify syntax with `node --input-type=module --check`, run focused Node smoke tests, and rebuild both a fresh versioned standalone app file (if editing a single app) and a **fresh versioned** standalone menu (`web_games_menu_v<N>.html`) via `scripts/bundle.py`.
- In every reply that modifies code, include fresh versioned preview links for the app (and each alternate default mode, if applicable) plus `web_games_menu_v<N>.html` so they open without hitting mobile cache. Skip preview rebuilds/links for config-only or doc-only edits.
