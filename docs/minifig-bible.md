# Minifigure Style Bible

Living art-direction, taste, and iteration log for the **Gable** 3D minifigure library (intended for reuse across scenes, including standing on the **Facet** Goldberg hex planet).

## 1. Core Art Direction & Inspiration
- **Target ballpark:** Midway between **LEGO minifigures**, **Clash Royale / Clash of Clans** characters, and **Muppets** (carved foam simplicity).
- **Scale:** 1 unit ≈ 1 meter. Figures stand just under **2.0 units tall** (~1.85 units, feet flush at `y = 0`) so they fit comfortably under a 2-unit doorway without bumping their heads.
- **Silhouette & Craft:**
  - Shapes should feel **sculpted out of clay or carved out of foam**, not primitive-bashed ("no sticking a Kleenex box onto a ping-pong ball").
  - Low-to-moderate polygon budget (clean lofted superellipses / beveled extrusions / lathe profiles — not hundreds of fiddly triangles per tiny part).
  - **Heads:** Move away from spheres. Favor **LEGO-like rounded cylinders** and **Muppet carved-foam silhouettes** (Ernie, Bert, Statler & Waldorf, Beaker, Dr. Bunsen, Swedish Chef) where **mouths are built directly into the 3D geometry** rather than painted on. Minimal or omitted ears and noses on many characters; stylized sculpted noses/lids only where intentional.
  - **Shadows:** Soft radial-gradient **contact shadow blob** attached directly to each figure's local `root` at `y = 0.005` so figures ground cleanly on both flat grids and tilted planet hex tiles without shadow-map frustum complexity.

## 2. Things to Avoid (Confirmed Dislikes)
- **Playmobil / wooden-doll look** (spherical heads + tiny button noses + painted-on sticker faces).
- **Primitive-bashed feet** (box + sphere jammed together without a cohesive sculpted upper/sole/ankle cutout).
- **Baked raw vertex dumps** — keep parts procedural (shared loft/extrude engine + compact parametric recipes) so silhouettes, proportions, and polygon counts stay easy to tweak, and cache `BufferGeometry` by part ID at runtime.

## 3. Approved Keepers

### Shoes (from Gable Gen-00 20-shoe workbench, `v87`)
All keepers use cohesive lofted superellipse uppers, separate soles, and a recessed dark ankle cutout where the leg plugs in. Drop the other 13 from future passes.

1. **Red (`#1`) — Loaf Dome:** Smooth rounded bread-loaf dome with flat bottom and crisp white sole.
2. **Yellow (`#3`) — Classic Sneaker:** Low-top sneaker silhouette with white rubber toe cap.
3. **Cyan (`#7`) — Running Shoe:** Swept profile with upturned toe spring and sculpted midsole.
4. **Indigo (`#10`) — Chelsea Boot:** Sleek mid-ankle boot with subtle stacked heel.
5. **Purple (`#11`) — Clash Fantasy Boot:** Chunky toe with a folded-over cuff at the top.
6. **Brown (`#15`) — Work Boot:** Rugged rounded toe, heel notch, and padded top collar.
7. **Tan (`#16`) — Desert Chukka:** Clean mid-ankle soft-beveled boot.

### Heads
- *No keepers locked yet.* The 20 bare LEGO-meets-Muppet heads in `v88` moved in the right direction (non-spherical foam shapes + 3D-built mouths), to be refined in the next pass.

## 4. Cast & Future Styling Goals
- Initial 4-figure test cast (21st-century American styling):
  1. Blonde white woman
  2. African man
  3. Asian female scientist
  4. White male college kid
- Keep the workbench (`gable.js`) modular as parts lock in; split into focused part files (`shoes`, `heads`, `outfits`, `rig`, `anims`) once shapes stabilize.

## 5. Generation Museum & Versioning Convention
- Keep earlier generations around as a **live evolution gallery**, pushing retired generations further back in `−Z` inside Gable so progress stays visible side-by-side.
- When retiring a generation and reusing filenames/classes, suffix them with two-digit generation numbers (`00`, `01`, `02`, …, up to `19`+) so older generations stay frozen and collision-free in the concatenated bundle.

### Generation Log
- **Gen `00` (`v85`–`v88`):**
  - `v85`: First 4 minifigures (~1.85m, `8×8` ground grid) — too spherical/Playmobil/wooden-doll, useful baseline.
  - `v86`: Added shared soft oval contact shadow blobs at `y = 0.005`.
  - `v87`: 20 sculpted crayon-colored shoes with hollow ankle sockets — **7 keepers** selected (Red, Yellow, Cyan, Indigo, Purple, Brown, Tan).
  - `v88`: 20 bare LEGO-meets-Muppet sculpted heads with 3D mouths floating above the shoes — right direction, none locked as keepers yet.
