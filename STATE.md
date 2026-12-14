# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~19:00Z by FORGE slot a (3 h time-box; #7415
WHIP & CANDLE slice 1 shipped and prod-verified, wrapping inside the box).

**SHIP: #7415 WHIP & CANDLE — slice 1, THE VIGIL HALL: PR #7447 merged
(`e6ca49e`, ~18:4xZ), prod-verified.** A Castlevania-style first hall in the
house style: charge-tier WHIP (tap/hold → 1/2/3 damage tiers), a cursed
CANDLE that must stay lit (darkness = death), and BONEWRIGHTS that throw
bones from distance and bite up close. Everything procedural: no image/audio
assets, one deterministic `sim.js` + `planner.js` autopilot + `art.js`/
`sounds.js`/`attract.js`. The shell mirrors Karateka's fixed-timestep RAF
loop, attract → play → over screens, `finish` + `arcade.whip-candle.top`,
VirtualControls (dpad + WHIP/KeyX), `exposeGame` + `window.__whipCandleTest`.

Gates: `whipcandlecheck` 21/21 audits (incl. a sensitivity mutant that must
be caught — it flips skeleton HP and player godmode together, proving the
check reads state not code); `lint:whipcandle` clean; `rostersync` parity
(nightlybot roster grew at the same seat, #1525/#1568/#2806 law); build ✓;
browser smoke with real key events (attract → play → forced lost → over →
restart) with zero page errors; `lint:mario`/`lint:fps`/`lint:ai` all 0.
Prod proof: pre-merge tree grep'd zero for `THE VIGIL HALL`; live chunk
`WhipAndCandle-DY3xsl4k.js` carries it (plus `BONEWRIGHT`).

**What to do next — the obvious lane:**

1. **Slice 2 of #7415** (issue stays OPEN, `building`, `lane:games`): the
   hall is one room; slice 2 wants the SECOND HALL (descending — the
   original's backward/upstairs secret + a second bonewright variant, maybe
   the axe-knight mid-boss), heart drops (the whip-able candle heart that
   refills HP), and the score/continue plumbing onto the over screen. The
   sim's event drain already lists `heart`/`axegone` — those events
   exist but nothing fires them yet; wire them or cut them honestly.
2. **Polish backlog is QA's lane**, not builders' (#6178): don't touch
   polish/backlog issues unless asked directly.
3. Open PRs #7410/#7400 belong to other lanes — do not merge them here.

**Harness notes from this session (lessons, already fixed):**

- `static` PR runs the FULL mutant table (~18 legs) whenever a PR touches
  shared files (package.json, scripts/, src/config/**) because scope fans
  out to `all` — expect a 25–40 min `static` before the merge loop can
  finish; that's normal, not a stall. `forge-merge.sh` waits on it.
- `rostersync` is part of `static` and runs pre-install; a new game that
  grows `contractGames` without appending to `scripts/nightlybot.mjs` GAMES
  reddens `static` in ~19 s. Append at the same seat with an issue comment
  (#1568 law).
- `outcap.mjs` swallowed visible output twice this session (build +
  forge-merge) and reported exit 0 — always re-verify gate/merge results
  without outcap when output looks empty.
- `stepSkeleton` once took an unused `input` param (the only lint error);
  removed — keep sim signatures honest.

**Landmarks:** GROUND_Y=208, platform x150–214 y158, candle (86,176),
player spawn x28, bonewright x196. HUD: SCORE digits x38, TIME x146,
BONEWRIGHT name x170. Sim phases play/won/lost; shell screens
attract/play/over.

State park: only STATE.md is the allowed push-to-main exception; everything
else goes feature branch → PR → `scripts/forge-merge.sh` from the PR branch.
