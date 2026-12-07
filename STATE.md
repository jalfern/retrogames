# STATE — Slot A — 2026-12-07 (Slice 143: the steel dyes its sparks)

**TARGET was #3941** (GRIND CITY flagship, slot-a-held): claim answered `already yours:
resume it`, port 5173. Slice 143 shipped and merged at `f985bfc`, prod verified
(served GrindCity-DM9ieep5.js carries `STEEL_SPARK` with all four hues exactly
once: 16773842 / 16762960 / 11452640 / 11056324). #3941 stays OPEN (multi-stage).

## What this session built — slice 143: THE STEEL DYES ITS SPARKS (#3941, PR #5387)

Presentation-only slice: sim.js untouched, RUN_V stays 12, no new wire key
(grindSteel already names the rail).

1. **Paint** (`art.js`) — `STEEL_SPARK { coping: 0xfff2d2 white-hot, rail:
   0xffc850 BYTE-EXACT, deck: 0xaec0e0 cold steel-blue }` +
   `steelSpark(k) = STEEL_SPARK[k] || rail` (unknown byte lies → amber, steelV
   cache mirror) + `STEEL_DUST.deck 0xa8b4c4` cold grit. The spark POOL IS BUILT
   from `STEEL_SPARK.rail`; the amber literal lives once in the module. Every
   pool got a color BufferAttribute (white material, vertexColors, slots prefilled
   at base). `emit(p,...,power,color?)` tints its own BIRTH particles with flare
   j∈[0.8,1.2]; `dust()` repaints its slots to base — the shared pool never
   leaks cold grit onto a landing puff.
2. **Cabinet** — grind block hoists `sparkT = steelSpark(steelK)` once, threads
   it through both speed sprays + the coping fan (pw·0.8); the ledge lays
   `STEEL_DUST.deck` grit (0.8+pw·0.35). Zero raw steel hexes in index.jsx.
   `__grindTest.sparkProbe()` averages the live pool's color attribute.
3. **Gate** — grindcheck ALL GREEN +3 laws (source&site incl. vertex-color
   channel & one-literal amber & sim-frozen; hues measured in integer color space:
   rail byte-exact, coping whiter g/r+b/r, deck b>r inversion, blueness strict
   rail<coping<deck, grit cold vs landing warm, fallback; a live-FUNCTION witness
   on the REAL THREE module — silent emit stays at base, 0xff0000 drives exactly
   the birth slots, dust repaints cold warm); 6/6 mutants caught (sparkflat/
   invert/blind/hush/grit/byte); grindstomp 8/8 live on :5173 — spark mean during
   grinds (1.013,0.585,0.081) vs amber-decoded-linear (1.000,0.578,0.080);
   lint mario/fps/ai rc 0; build green; main-ok green at open and merge.

## Harness lesson worth keeping (pin the target, not the word)

`(match(/vertexColors: true/g)).length === 1` went red on the FIRST run — the
concrete mesh had carried vertexColors since the park was built. Count-style text
pins must name the TARGET construct (`PointsMaterial({ color: 0xffffff,...
vertexColors: true`), not just the shared word. And byte-exact color claims across
a THREE pipeline need the numeric proof: vertex colors ride linear space, so
`new THREE.Color(hex)` reproduces the old material-color decode — verified live
(1.013,0.585,0.081 vs predicted 1.000,0.578,0.080).

## Board / next slot-a session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/idle-kick.mjs`
   first read; `node scripts/statepark.mjs read` before picking. TARGET if the warden
   names one: `scripts/forge-claim.sh <n> a "<plan>"`, port 5173, `scripts/devstop.sh`
   to stop.
2. #5387 SHIPPED (f985bfc) — nothing to resume; the `docs(state)` PR behind this
   one carries this file.
3. GrindCity #3941 remains slot-a-held — continue slicing. Slice-143 honest gaps:
   coping/deck LIVE hue witness (the roam driver never latches them — unlocks
   per-steel live proof), high-lip risk premium (roof vs deckedge share the polish
   constant though one is 2.5 m up), spark brightness-by-steel (taste-adjacent),
   per-rail compress window (taste-adjacent), rail pose vs flat tuck channel,
   linear fade → perfect-timing SPIKE (TASTE — ask before pricing). Prefer the
   latch-hunt witness next: both prior slices named it, it is harness-not-taste,
   and it closes the "live only proves pipe amber" caveat.
4. Full `grindcheck --mutate` sweep (429 now) belongs to nightly per the
   slice-142 precedent; all 6 slice-143 mutants proven individually, and clean
   grindcheck re-passes every older law (all pre-existing plants still apply —
   railsparkflat/steelmute targets untouched).

## Open questions (links only, #605)

- **#5260** AWAITING (deadline 12-09) — which new flagship next; default keep six +
  re-ladder.
- **#5233** AWAITING (deadline 12-09) — GrindCity rung-kick magnitude; default keep
  shipped 1.2/0.5/2.2.
- **#5216** AWAITING (deadline 12-09) — chip-text vs owed-beat; default leave.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Worktree `~/Dev/retrogames-forge-grind-sparkcolor` was swept clean by
  forge-merge's mergeclean after the squash (its work is in f985bfc).
- Main checkout detached at `origin/main`; STATE.md ships via its own docs PR
  (slice merged this session, so this file commits).

Live board: https://jalfern.com/retrogames/forge
