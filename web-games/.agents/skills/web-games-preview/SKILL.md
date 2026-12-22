---
name: web-games-preview
description: Bundle, verify, and publish standalone versioned HTML previews for /home/antigravity/web-games apps or the live-demo menu using scripts/bundle.py, avoiding mobile viewer caching and WebGL context exhaustion.
---

# Web Games Preview & Verification Workflow

Use whenever updating or presenting a playable preview of a single game or the full top-level menu from `/home/antigravity/web-games`.

## Rules for Previews
- **Do NOT emit inline `<agent-embed>` previews by default.** Old inline embeds stay alive in chat history and exhaust Android/iOS WebGL context limits and memory. Only emit `<agent-embed>` if the user explicitly asks for an inline preview.
- Always use pure inline CSS produced by `scripts/bundle.py` (no Tailwind CDN).
- Never use nested `iframe srcdoc` inside bundled menu previews (blocked inside sandboxed viewers).
- Always write standalone preview HTML files to **fresh versioned filenames** (e.g. `web_games_menu_v16.html`, `life_v7.html`) so mobile apps (iOS/Android) do not serve stale cached files.
- Remember Android inline embeds let native chat scroll intercept vertical drags; standalone/expanded mode handles vertical touch gestures cleanly.

## Steps

1. **Syntax check changed ES modules**:
   ```bash
   for f in core/fingers.js core/ui.js core/app.js finger-tester/app.js paint/app.js tic-tac-toe/app.js othello/app.js life/app.js; do
     node --input-type=module --check < "/home/antigravity/web-games/$f"
   done
   python3 -m json.tool /home/antigravity/web-games/games.json > /dev/null
   ```
2. **Bundle fresh versioned standalone artifacts** (always rebuild a fresh `web_games_menu_v<N>.html`, even for single-app edits):
   - Single app (when editing one app):
     ```bash
     python3 /home/antigravity/web-games/scripts/bundle.py <slug> -o "$ART/<name>_v<N>.html"
     ```
   - Full live-demo menu (always):
     ```bash
     python3 /home/antigravity/web-games/scripts/bundle.py --menu -o "$ART/web_games_menu_v<N>.html"
     ```
   - Only pass `--inline` and emit `<agent-embed>` when explicitly requested.
3. **Write `.metadata.json`** beside each new HTML artifact with `summary`, ISO UTC `updatedAt`, and `"userFacing": true`.
4. **Smoke-test the bundled JS in Node** before presenting:
   - Single outer `</script>` boundary (`(html.match(/<\/script>/gi) || []).length === 1`).
   - Outer script parses cleanly via `new Function(script)`.
   - For menu bundles: verify `IntersectionObserver` mounts visible demos under **1** shared `rAF` loop, `demo` tiles bind `0` input listeners, canvases cap at `maxBuffer: 300`, `demo` apps enter `screen === 'demo'` (even with `APP_OPTIONS.initialScreen`), launching swaps `menu.css` → `shell.css`, and clicking `×` removes all `window`/`document` listeners and resumes visible demos.
5. **Link the fresh standalone menu** (and single-app file if edited) in one line in every code-modification response:
   `Full menu: [web_games_menu_v<N>.html](file://<ART>/web_games_menu_v<N>.html)`
