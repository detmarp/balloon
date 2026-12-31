# love-letter

## Iteration & Deploy
- After code changes, always rebuild `love_letter_v<N>.html`, deploy to Cloud Run (`love-letter`), and end every reply with the Cloud Run URL (`https://love-letter-310597084411.us-east1.run.app/?v=<N>`).
- **Do not** run a separate browser rendering check after builds unless the user asks.
- Never commit or push unless explicitly asked.

## UI & Canvas
- Keep `main`, `menu`, `setup`, and `game` 100% pure canvas (no HTML buttons/text/overlays). Keep `settings` as HTML.
- Use `position: fixed; inset: 0` on the stage wrapper and `viewport-fit=cover` in `<meta name="viewport">` so the canvas fills edge-to-edge on wide and iOS/iPadOS screens.
- Preserve Google Fonts links (`Averia Serif Libre`, `Cantarell`) in both `love-letter/index.html` and the single-file bundle `<head>`.
- For canvas `Image` rendering of SVG avatars, ensure `xmlns="http://www.w3.org/2000/svg"` is present.

## Core Logic (`love-letter.js`)
- Keep `love-letter.js` 100% pure (zero DOM, zero UI, zero framework imports) and player-agnostic.
- Command generator pattern: apply state changes first, yield plain JSON-serializable actions, and save `current` only after the generator is exhausted.
- Use `fromPlayer` and `toPlayer` on ambiguous two-player actions (`no`, `reveal`); use `playerIndex` on single-player actions.
- Implement card rules only when requested (one step at a time).
