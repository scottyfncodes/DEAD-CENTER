# Assets and licences

Everything ONE SHOT ships, and where it comes from.

The game was called DEAD CENTER until December 2026. Provenance records (this table, each file's `.license.json` and `LICENSE.assets.json`) name the project as it was when each asset was made. The two assets that carried the old name as lettering, the share image and `public/brand/logo.svg`, were redrawn for ONE SHOT.

The game's artwork is HaveAnApp's own and proprietary (all rights reserved). `LICENSE.assets.json` records that in
machine-readable form for licence checks (`first_party: true`); it lives at the repository root, so it is not shipped.

| Asset | Files | Source | Licence |
|---|---|---|---|
| App icon (first release, kept) | `public/icon.svg`, `public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png` | Original artwork made for DEAD CENTER | Proprietary, all rights reserved (HaveAnApp) |
| Share image | `public/og-after-hours.jpg` (current, licence in its `.license.json`), `public/og.jpg` (first release) | Original artwork made for DEAD CENTER | Proprietary, all rights reserved (HaveAnApp) |
| App icon (After Hours) and brand | `public/icons/`, `public/brand/` | Original artwork made for DEAD CENTER with GITCRAFT (each file's `.license.json` beside it) | Proprietary, all rights reserved (HaveAnApp) |
| Board, pieces and materials | `src/render/` | Generated in code at runtime (procedural timbers, brushed brass, the painted plinth and the workbench) | Project code |
| The cat | `src/render/characters.ts` | Modelled in code from primitives at runtime | Project code |
| Sound | `src/audio/sound.ts` | Synthesised in the browser with Web Audio; no audio files | Project code |
| Big Shoulders Display | `src/fonts/` (from Fontsource) | Patric King / Chicago Design System, via Fontsource | SIL Open Font License 1.1 |
| Space Mono | `src/fonts/` (from Fontsource) | Colophon Foundry, via Fontsource | SIL Open Font License 1.1 |
| three.js | `three` | three.js authors | MIT |
