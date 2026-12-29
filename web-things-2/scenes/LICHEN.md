# Lichen — solar system bodies workbench

Lichen is a scratchpad for building celestial bodies: Earth (current hex globe), Sun, Moon, Saturn, and more. Each body may use a different technique (procedural hex mesh, textured sphere, shader, rings, particles, etc.).

**Reuse plan:** these bodies are meant to be reused later in other scenes and other apps (e.g. a solar system explorer/demo). Keep each body self-contained (own builder function, own disposables, no dependencies on scene/HUD state) so it can be lifted into a shared kit (e.g. `redshift/kit/`) later.

## Bodies
- [x] Earth — Level-25 Class I GP(26,0) hex globe (R=45). Detail levels are even Facet depths only: new L = old depth / 2
- [x] Sun — level-20 hex sphere
- [x] Moon — level-11 hex sphere, procedural per-hex craters (0/1/2) with shader bump rims
- [ ] Saturn
- [x] Earth clouds — optional level-10 hex shell with noise shader (Clouds button)
