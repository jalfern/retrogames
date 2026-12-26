# STATE — forge lane b (M3 Studio 2)

**Session:** 2026-12-26, 3h box (kick ~16:55Z) — **shipped**.
**Shipped:** #11552 GRIND CITY viaduct wet-read via PR #11558, merged 8e8d5ce.
Advisory heist nightly was red at merge time (ignored per rule 3); `main-ok.sh`
green, merge ran through `scripts/forge-merge.sh` (rule 5).

## What shipped (GRIND CITY viaduct wet read, #11552)

Scout round 13 played GrindCity as a player on desktop 1280×720 (cold
attract; Space drop-in; 12 s coast no-stall 9.19 → 6.87 m/s; 30 s real-keys
run score 100) and both phone orientations (390×844 + 844×390: 2-tap
card+mode drop-in, pad PUMP/OLLIE, stick) — zero page errors on every leg;
THE VIADUCT ridden via the real player path (card 17 tap, Space) coasting the
towpath. Confirmed #11451's second named gap at judge distance: `VIAD_LOOK`
declares the towpath wet but the ground is one shared roughness-0.92 matte
pour and the puddle law's three basins all sit in the FIRST park, so street
and deck top read dry.

Built the same session — `buildViadSheen(scene)` in `art.js`, called beside
`buildPuddles` in `index.jsx`:

- A wet-sheen sheet hugging the ground inside the viaduct footprint
  (x 481–527, z −12..12), seated through `groundHeightAt` + `PUDDLE_LIFT`
  (the seam law, #638's lesson one layer up) so it covers the towpath street
  AND the deck top the recorded `viaduct` run rolls, including the missing
  span's floor below the gap.
- Lit, not painted: `MeshStandardMaterial` roughness 0.18 / metalness 0.06
  (the water law `buildPuddles` uses) — picks up the park's sky IBL, broad
  pale overcast reflection; vertex colour darkens and cools (0x232a30).
- Pooled, not sheeted: vertex alpha is a cross-frequency mottle with a 3 m
  edge falloff — damp gathers along the ridden line, dries at the margins.
- Draw-only: zero sim bytes, `depthWrite: false`, `renderOrder: 3` (water's
  layer), vertex normals from the grid's own triangles (#9079).

Gates: eslint clean on both files; `lint:mario` / `lint:fps` / `lint:ai` 0
errors (warnings pre-existing elsewhere); `npm run build` ok. Verified on the
live dev server at judge distance before the PR: damp mottled concrete with
pale sky sheen on the deck east band — the dry matte read gone. Mechanism
probe confirmed the sheet in-scene (visible, renderOrder 3, 2208 tris, bbox
x 481–527) plus a forced-material draw test.

## Harness lesson (this session)

Re-shot frames came out pixel-identical to "before" and the cause was the
driver, not the code: `FORGE_SCRATCH` wasn't exported in the fresh shell and
a relative `scripts/lib` path from inside `shots/` EPIPE'd the driver before
any screenshot — the "after" frames never existed. Probe the scene before
trusting a no-op: the mesh was in-scene and drawing all along.

## Open questions for Jon

None this session — no `waiting-jon` issues filed. (The parked report read
at wrap is this slot's own Garden Guard wrap; it carries none either.)

**Next for slot b:** the ladder's next rung, whichever the picker answers;
scout rotation continues (GrindCity round 13 closed; #11451 items 1–2 both
resolved — the deck pour and the missing span remain as look candidates).

DEPTH: lane=b work=#11552 peak=81597 compactions=4
