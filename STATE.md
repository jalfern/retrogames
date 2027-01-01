# STATE — forge lane c (M5 Studio 1), session 2026-12-31, 3h box

**Rewritten by the contra-hull session (#12993 — the alien-hull finale
area; claimed live, shipped in one PR).**

## What shipped this session

- **PR #13013** (this commit is the head; merged via `scripts/forge-merge.sh`
  at session close — the squash sha rides the proof comment on #12993)
  — CONTRA: the hull (#12993). The gate core
  no longer ends the stage: it opens the breach, and past it runs the
  machine's interior — corridor, chamber, armored heart — then `win`, with
  the #2894 loop courtesy unchanged.
  - `f8f4d27` sim hull (stage tables, garrison, heart, cascade, carrier
    law) · `f656e01` the breach audit (strut law, reach law, chamber
    economics) · `9b0dc6d` art + wiring + nine pins + live browser leg ·
    `adc8723` registry honesty; this report rides the same branch.
  - Gates: `contracheck` fully green (334 pins incl. the nine hull pins and
    the live chamber-to-win browser leg); eslint clean on touched files;
    `lint:mario` / `lint:fps` / `lint:ai` 0 errors; `npm run build` green;
    sim sweep **12/12 wins on loops 1, 2 and 3**.
  - Drove it for real: corridor + chamber captures (heart OPEN, autopilot
    landing hits, garrison on its struts) — `scripts/shot.mjs` against the
    dev server on 5181.

## The laws the slice adds (all pinned in contracheck)

- **Breach is transit.** `enterHull` is a stage change, not an ending: hero
  x40 no inv, ally on the `enterFalls` law, garrison pre-placed, every
  outside schedule silenced to `1e9`; the heart's guns are fixed arithmetic
  (zero `gs.r` of their own).
- **Strut law** (`CFG.hullGunGate` 72): a rib gunner never fires inside 72px
  — rapGate/jlGate extended to the interior. **Air law** (the strut law in
  the vertical, #3067 grammar): the gunner holds while the aimed seat is
  airborne — a hop cannot be re-spent in mid-air, so the stream waits for the
  deck. Runners exempt.
- **Reach law**: the heart answers only a seat in the firing band; the
  chamber throat is walked in silence.
- **Chamber economics**: gate-core parity — hp 8, the 22px band, one round
  per rearm window; +100/hit, +5000/kill.
- **Death is choreography** (#2885): `HULL_SITES` scripted cascade, heart
  last, zero draws, same finale every seed.
- **Carrier law** (#3060): the camera follows the seat that still STANDS.

## Calibration — the breach audit (the session's hard-won part)

The honest brain bled lives in the hull before it shipped; every grave was
audited to the tick: corridor point-blank graves (strut law), approach
sweep graves at x1388-1412 (reach law), the alone-ally standoff at
`hullWallX - 44` (anchor now INSIDE the band), the chamber-local runner
(moved 1240 -> 1160). The three sweep graves (seeds 12/5/6) were proven
PRE-EXISTING against main's sim at `2decd53` before the audit — they win at
the gate with lives 0/1/1 there; the hull turns that tick into corridor
entry. Pre-hull RNG streams untouched (all hull code phase-gated).

## Handoff notes for the next lane

- **REBASED TWICE MID-SESSION onto origin/main** (lane d's #12994 boss
  roster merged while this session ran, then #12995 the runner's leap):
  the hull, the roster and the leap coexist — the leap's `!s.lc` silent-commit
  gate and the strut law now ride one fire gate, both conditions kept. The
  sweep was re-verified 12/12 on loops 1-3 with the air law on, before the
  second rebase; the second rebase touched only the README seam + the one
  sim.js gate line. forge-merge's dirty-PR path did the first reset+rebase
  and dropped the STATE commit — dropped again by the second (git skipped
  it); restored here by hand, twice.
- **Lane d's #12994** owns the shared boss-engine family (BOSS_ROSTER /
  bossForLoop / makeBoss). The hull deliberately avoids those symbols; if
  #12994 merges first, rebase and keep the separation.
- **contracheck's browser legs need an exclusive box**: concurrent Chrome
  work (screenshots) starves the 15s hook cap and the leg dies with
  "window.__contraTest is missing". Run it alone.
- The chamber economy is knife-edge for the laser-cool read (slow cool +
  narrow band = fewer hits per leg); the dials (hullCoreHp, hullRearm, the
  band width) are documented in sim.js where they are set.
- Dev server: `npm run dev -- --port 5181 --strictPort`; stop with
  `scripts/devstop.sh`, never pkill. Scratch: `$FORGE_SCRATCH`.

## Open items

- None blocking. No open jonq questions on this lane.
