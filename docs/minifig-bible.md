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
- **South Park Canadian mouths** (split-head slits that wrap all the way around the sides/back of the head — **unacceptable**). Mouths must be carved **only out of the front of the face** (wide Cookie-Monster wedges or smaller carved pockets) while keeping cheeks, sides, and back solid and continuous.
- **Grotesque capsule noses** (tall/hooked capsules). Use either **no nose**, a **real-ish sculpted blob nose** (pinched narrower at the top bridge, gently flattened on the bottom), or a soft **Ernie-style oval nose**.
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
- *No keepers locked yet.* In Gen-00 (`v88`), only **Orange (Ernie)** and **Green (Dr. Bunsen)** worked well. Moving past literal Muppet copies into original stylized silhouettes with front-only carved mouths and optional pinched-top/flat-bottom sculpted noses (`v89`).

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
- **Gen `00` (`v85`–`v89`):**
  - `v85`: First 4 minifigures (~1.85m, `8×8` ground grid) — too spherical/Playmobil/wooden-doll, useful baseline.
  - `v86`: Added shared soft oval contact shadow blobs at `y = 0.005`.
  - `v87`: 20 sculpted crayon-colored shoes with hollow ankle sockets — **7 keepers** selected (Red, Yellow, Cyan, Indigo, Purple, Brown, Tan).
  - `v88`: First 20 bare sculpted heads — split-head wrap-around mouths rejected ("South Park Canadian"), capsule noses rejected; Orange (Ernie) and Green (Bunsen) worked best.
  - `v89`: Redid all 20 bare heads in place with continuous single-mesh front-only carved 3D mouths and pinched-top/flat-bottom sculpted blob noses.

## Favorite Gen-01 Faces (0-indexed from Red = 0)
- **0** (Red — clean capsule, bead eyes, tapered brows, higher mouth)
- **4** (Green — pear melon, glasses-only, higher mouth)
- **7** (Sky Blue — tall narrow cranium, lidded muppet eyes, soft sculpted lips, tapered brows)
- **11** (Magenta — open smile, upper dental-arch teeth, soft sculpted lips, tapered brows)
- **14** (Brown — Clash flat-top block, bead eyes, upper dental-arch teeth, bushy angled brows, sculpted nose)
- **18** (White — minimalist sculpted egg, bead eyes, higher mouth)

## Proportions & Toolkit (Gen 02+)
- **Higher waist:** ~0.86–0.90m hip/pelvis height on ~1.84m figures (less stubby than Gen 00's 0.71m).
- **Eyebrows:** 2 skull-hugging parameterized types (`tapered` 4-quad arch, `bushy` faceted wedge) — no half-circles or flat minus bars.
- **Teeth:** Horseshoe dental-arch curve with subtle smile-arc bottom edge (mostly upper-only).
- **Per-bone vertex-color baking:** 1 shared `MeshStandardMaterial({ vertexColors: true })` across the cast.

## Generation 03 Fundamental Architecture (v103–v118)
- **Universal Continuous Décolletage + Blended Shoulders (Fundamental):** Every humanoid figure uses one continuous skin torso → collarbones → rounded shoulder caps → neck mesh (`gableBuildDecolletageTorsoGeo03`, parameterized by `bodyBuild: 'female' | 'male' | 'slim'`). Never use separate peg necks or `SphereGeometry` shoulder balls; upper arms taper cleanly into the torso's shoulder socket.
- **Chunky Layered Clothing Geometry:** Clothes are physical 3D shells (`gableBuildClothingShellGeo03`, `+0.017–0.022m` chunky Clash-of-Clans thickness with inner walls and beveled neckline rims) layered outside the skin torso rather than painted vertex colors.
- **Odd-Slice Mirrored Head + Local Nose Patch:** `S = 27` odd vertical slices place a flat symmetric quad strip down the centerline, with mirrored quad diagonals across `x = 0`, a watertight `7 × 6` (`3 + 1 + 3`) local nose/bridge/nostril patch (`cute`, `slim`, `button`, `broad`, `prominent`, `none`), recessed almond or black beady eyes, and horseshoe-curved upper teeth (`gableBuildCurvedToothArchGeo03`).
- **Shared Redshift Primitives:** `redshift/geom.js` owns reusable `redshiftBuildLoftGeo`, `redshiftMergeColoredGeos`, and `redshiftMat4` for figures, flora, props, buildings, vehicles, and fauna.
