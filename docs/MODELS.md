# 3D models — the shelf and the library index (#637, #901, #1140)

Two layers, one rule: **look before you model.**

## The shelf — what we own
`public/models/` + `public/models/shelf.json`: CC0 GLBs the arcade commits and
serves (1 unit = 1 m, +Y up, origin on the ground, forward +Z, sized for an
iPhone). Browse it in a game with `src/utils/modelShelf.js`
(`browse / loadModel / facingOf / directionalIds`). `scripts/build-shelf.mjs`
regenerates the Forge kit; `npm run shelfcheck` gates it.

## The library index — where to look first
`public/models/libraries.json`: a **link list** (never a mirror) of free-model
sources — 14 of them, 12 CC0/public-domain — each with what it holds, its
license scope, the asset **kinds** it covers (models / textures / sky / motion),
formats, and whether its assets carry physics data:

| id | kinds | fit | license | physics |
|---|---|---|---|---|
| kenney | models | retro/stylised characters, cars, props | CC0 (check per pack) | no |
| quaternius | models, motion | retro/stylised everything, universal animations | CC0 | no |
| polyhaven | models, textures, sky | MODERN bar: realistic props, textures, sky HDRIs | CC0 | no |
| khronos-samples | models, motion | renderer/loader testing corpus | **mixed per-asset** | no |
| nvidia-simready | models | ~2,000 USD robot/warehouse/household assets | **per supplier** | **yes** — mass, friction, colliders |
| kaykit | models, motion | Kay Lousberg CC0 kit packs (GitHub mirror, animated character packs) | CC0 (per-repo LICENSE.txt) | no |
| ambientcg | textures, sky, models | CC0 PBR texture library + HDRIs | CC0 | no |
| cgbookcase | textures | CC0 seamless PBR material sets | CC0 | no |
| nasa | textures, sky, models | PD solar-system maps, star fields, 3D resources | PD (US Gov) | no |
| usgs | textures | PD Landsat imagery, terrain/elevation | PD (US Gov) | no |
| noaa | textures, sky | PD cloud/sea/sky plates | PD (US Gov) | no |
| smithsonian | models, textures | CC0 Open Access 3D scans + artwork | CC0 (per page) | no |
| publicdomainpictures | textures | PDM photo/illustration plates | PDM | no |
| poly-pizza | models | CC0 low-poly prop aggregator | CC0 (per page) | no |

`scripts/modelindexcheck.mjs` holds the line: ≥12 ship-gated sources, every
kind covered by ≥2 of them, and every shelf entry's `source` provenance (an
https pull URL or a `forge:` build pointer) resolvable.

`src/utils/modelLibrary.js` gives `browseLibraries / library / shortlist` and
the law itself: `licenseGate(spdx)` ranks `ship(CC0) < credit(CC-BY) <
review(NC/unknown/trademark) < never(SCEA/ARR)`; a multi-license pack takes
its strictest component, and `gateFor(entry)` re-checks that each index entry's
declared gate matches its license string.

## The pull rule
Only models a **game actually uses** enter the repo — as GLB, sized for an
iPhone (≤ ~512 KB, textures ≤ 1024 px), with the license file beside them.
SimReady physics must be transcribed into the shelf entry (GLB carries no
physics) so robot-learning games can find mass/friction/colliders later.
Kenney/Quaternius/Poly Haven/SimReady live off GitHub/npm, so pulling is a
deliberate human-visible step — CI never downloads from them. Khronos samples
are on GitHub, but **check each asset's `metadata.json legal[]`** — licenses
there range CC0 to SCEA (the index's shortlist is already license-verified).

## The Blender pipeline (lane-side, #8313)
Free-library assets arrive heavy and in whatever axis/units the source chose.
Blender (any recent version; `scripts/blender.sh` finds it on PATH or in
/Applications) is the lane-side tool that turns a pull into a shelf candidate.
Never run in CI — it is a deliberate human/lane step, like the pull rule above.

```bash
scripts/blender.sh usd_to_glb.py  -- --in raw.usdc --out lean.glb \
    [--tris 3000] [--texsize 512] [--rotz 180] [--rotx -90] [--ground] \
    [--webp] [--report report.json]
scripts/blender.sh optimize_glb.py -- --in raw.glb --out lean.glb \
    [--tris 60000 | --ratio 0.3] [--texsize 512] [--fit 1.75] [--ground] \
    [--webp] [--draco] [--report report.json]
scripts/blender.sh texturize.py -- --in plate.png --outdir tex/ \
    [--size 512] [--normal] [--roughness] [--jpg] [--normal-strength 2.0]
scripts/blender.sh render.py -- --in lean.glb --outdir preview/ \
    [--frames 8] [--res 512] [--elev 25] [--bg 202430] [--stills-only]
```

- **usd_to_glb.py** — the USD arm (#11783): import a `.usdc` (Z-up metres,
  part hierarchy + articulation empties) → iterated collapse decimate to a
  triangle target (one pass can stall above it on dense meshes) → drop the
  empties → join the parts into one static mesh → optional `--rotx`/`--rotz`
  turns (some sources ship props lying on their side; some face −Z) →
  `--ground` → downscale textures → export GLB, never Draco.
- **optimize_glb.py** — import → decimate to a triangle target (or ratio) →
  downscale every embedded texture to `--texsize` → optional uniform `--fit`
  (height in metres) and `--ground` (bottom on the ground plane; the glTF
  exporter's +Y-up flip makes that the shelf's origin-on-ground law) → export
  GLB. `--report` writes before/after bytes and triangles: the numbers a shelf
  entry's `sizeBytes`/`triangles` must be honest about.
- **texturize.py** — the texture-from-image pipeline: any plate (library
  texture, photo, extracted GLB image) → budget-sized baseColor plus, on
  request, an approximate tangent-space normal map (Sobel of luminance) and a
  roughness map (inverted luminance). Starting points for stylised work, not
  photoreal bakes — check them in the target renderer before a shelf trusts them.
- **render.py** — orbit/still PNGs of a GLB: the cheap way to prove silhouette,
  facing law and texture survival before a model ships.

Proven run (2026-12-16, Avocado — CC0, Khronos glTF-Sample-Assets, credit
Microsoft): 8,110,040 B / 682 tris / 3×2048² PNG textures → `--texsize 512
--ground --webp --draco` → **22,604 B (−99.7%)**, inside the 512 KB iPhone
budget; its baseColor extracted from the packed GLB (3,158,729 B) and run
through texturize at 512² yields color+normal+roughness sets (272 KB + 204 KB
+ 103 KB). Recipes and numbers live in the #8313 thread.

Stage 2 run (2026-12-17, three sources in one lane): Khronos **BoomBox**
(10,614,184 B → `--ratio 0.25 --texsize 256 --fit 0.25 --ground --webp
--draco` → **23,728 B / 1,509 tris**; the source mesh is 0.02 u tall, so
`--fit` brings it to a believable 0.25 m) and KayKit **City Builder Bits
firehydrant** (atlas → 512² webp → **7,272 B / 180 tris**, native pack scale
kept) land under the shelf's new `props/` category — textured PBR props that
carry no COLOR_0, so the scenery vertex-colour budgets do not apply and their
facing declarations ship `facingVerified: false`. Poly Haven's **asphalt_02**
plate proves the texture arm: `texturize.py --size 512 --normal --roughness
--jpg` → `public/models/textures/asphalt_02/` (color JPEG + lossless normal/
rough PNGs). Textures are not shelf entries — the shelf indexes GLBs; their
provenance lives in the directory README. Licenses beside both props:
`props/BoomBox-LICENSE.md`, `props/LICENSE.txt`.

Stage 3 run (2026-12-26, NVIDIA **USDCraft-10K** — the Apache-2.0 named
exception, #11783): the street set. 18 objects pulled single-object from
huggingface.co (`manifest.csv` row → `meta.json` → `physx/*.usdc`, never the
55 GB whole set), each through `usd_to_glb.py --tris 3000 --ground --webp`:
hydrant 2,653,543 B / 9,824 tris → **69,872 B / 2,966 tris**; the trash bin's
24,688-tri source needed the iterated decimate (one pass froze at 3,924) and
two sources shipped lying on their side (`--rotx`) or facing −Z (`--rotz 180`).
All 18 landed as shelf `props/` entries at 4,215,024 B total; the shelf cap
ratcheted 2.8 → 4.25 MB in `shelfcheck` with the reason in its comment, and
`licenseGate`/`shelfcheck` accept Apache-2.0 **by library name only** — an
Apache model from any other source still fails both. License text beside the
models: `props/USDCraft-10K-LICENSE.txt`; per-object ids, source URLs and the
changes we made live in `libraries.json`'s `models[]`.

## The diversity rule
A scene may not be built from one pack. When a game pulls ≥3 assets from the
index, they must come from **≥2 different library sources** (shelf-owned kit
counts as one), and every adopted asset records its pull in the shelf entry's
`source` field — an https URL or a `forge:` pointer to the build script that
authored it. `shelfcheck` enforces the field and that forge pointers resolve;
the per-game source tally belongs in that game's README, next to its engine
notes. One pack family in a whole scene reads as a kit bash; two families
reading together is the look this shelf exists for.

## Proven first use


SSX's riders and boards (#548/#975) ship from shelf KayKit rigs — a CC0 pack
that was hand-pulled from GitHub, exactly the workflow this index formalises —
and `npm run ssxmodelcheck` proves the rig pipeline in the browser. When the
next game needs a rider, car, tree or prop, consult this page — the shelf
first, then the index — before modelling from scratch.
