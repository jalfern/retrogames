# forge lane e — 2026-12-25/26 session (02:16Z start, 3h box; slot e / issue #11324 EXCITEBIKE polish pass)

**Goal:** #11324 — QA polish pass on the #11316 vocabulary kinds
(WALL/FIRE/SLICK): five feel-and-tell items in player order.

**Status at box end: SHIPPED.** PR #11335 merged as `fee9034` on main
(`scripts/forge-merge.sh`, cleanup complete, remote branch deleted).
Issue #11324 closed by the PR, label `building` → `shipped`. Prod poll
confirmed the deployed chunk `Excitebike-Bq4TYdzt.js` carries the new
marker `rgba(255,179,71,0.45)` (absent pre-merge — verified against
`fee9034~1`).

## What shipped (one commit `c742768` + one `70a24fc`, game code only)

All five items resolved; items 1-4 shipped as renderer-side code in
`src/games/Excitebike/index.jsx`, item 5 diagnosed and filed separately
per the issue's own escape clause ("No law changes expected — if a
polish item wants one, it is its own issue").

- **Item 1 — WALL approach tell** (`sense()` + `drawTerrain` wall pass +
  player block): while a WALL face is 6-150px ahead and the bike is
  grounded and rolling — amber tint on the approached crest cap (steady),
  two amber up-chevrons over the crest on the existing 8-tick blink (the
  rival pre-tell's hazard vocabulary, `#ffb347`), and a one-shot scrape
  noise as the face enters the window. Renderer-side flag `wallTellX`
  re-arms only when the face is behind/cleared; shipped courses carry no
  stamps so the byte-pins never see it.
- **Item 2 — FIRE tell** (`music()`): engine note drops 8Hz + sizzles
  (quiet noise every 6 ticks) inside the fire band; pre-boil tick from
  heat 72 — quickens 40→12 ticks, climbs 660→~990Hz toward the boil at
  100. Post-boil beep untouched.
- **Item 3 — SLICK feel** (`music()` + player draw): tyre squeal
  (1450Hz triangle wobbling on the tick, louder while brake/steer held)
  on the sheen while rolling; oil-mist skid particles every 4 ticks; bike
  wobbles on the tick **only while the rider strains** — visual only, gas-
  only runs paint byte-identical pixels, zero sim randomness (determinism
  is law; rivals lack `inBand`, so they are skipped).
- **Item 4 — bay strip at phone width**: shot at 390×844 — the 5px
  one-row strip fit but was the game's smallest type and read poorly.
  Two-row lever taken: at 15 tools the strip is **two rows at 6px**
  (the old 12-label size), 8 kinds + 7 verbs, 4px gutters. The #2651/
  #1590 wrap pins and #2665 colour receipt untouched; the #2651 step-
  down pin re-lined to the two-row law (excitecheck.mjs prose carries
  the new law). Before/after shots in the PR thread.
- **Item 5 — attract legibility: diagnosed, filed as #11334** (bug
  label, unclaimed). The attract autopilot nose-dives into WALL designs
  in 4 of 7 placements probed — the planner's air-branch rollout stops at
  the FIRST touchdown, which on a wall crest is not the verdict: the
  nose-high bike lands legal at pitch 0.68 (< 0.72), rolls off the crest
  onto the -0.46 back slope, and the second landing's err > 0.72 →
  `crash:backward`. Trace + repro in the issue. The issue also carries:
  rival AI chain-wrecks at WALL@600 (no wall handling at all), and the
  fire heat-climb is invisible in attract (HUD is `opacity-0` outside
  play, index.jsx ~:1688).

## Two planner experiments tried and REVERTED unshipped (do not re-try blind)

This session edited `planner.js` twice toward the #11334 fix — (a)
all-lean-crash calmness tiebreak, (b) sweeping blind-rollout candidates
to the first touchdown — neither fixed the traced crash and both risked
the proven-run byte-pins (`plan({track:0})` replayed tick-for-tick).
Both reverted via `git checkout --`; they are NOT on main. The issue
names two candidate fix shapes (planner-side wall-zone rollout extension,
or a crest-edge landing tolerance which is sim law and wants its own
brief). If #11334 is picked up, start from the trace, not from these.

## Verification performed (all green, gates re-run before merge)

- `excitecheck` 541/541 (twice — after the tells, after the strip);
  `npx eslint` clean on both touched files; `npm run build` ✓.
- Driven for real in headless Chrome (real key events, seed via
  `encodeCustom` → localStorage `excitebike.tracks.v1`): a WALL/FIRE/
  SLICK design raced end-to-end — wall tell captured mid-blink on the
  approach (x≈645), fire leg inside the band with the ledger climbing to
  the boil (heat 103.7, OVERHEAT toast), slick leg with brake strain
  (mist + wobble), bay re-shot at 390×844 + 1280×720. Zero pageerrors
  on every leg. Probe scripts in the session scratch (prunes daily):
  `tellprobe.mjs`, `stripshoot.mjs`, plus the crash traces
  `vocab-probe2.mjs` / `trace1800.mjs` / `probe4.mjs` — evidence copied
  into #11334's body, so nothing is lost to the prune.

## Facts for the next session (cheap to re-derive, verified here)

- Renderer state read every frame for tells: `gs.inBand` (player only),
  `gs.heat`, `gs.hot`, `gs.tick`, `gs.v`, `gs.x`, `gs.air`, `keys`;
  track data `tr.stamps` ([kind, wx0]) / `tr.bands`; `LAP` wrap math for
  distance scans. `sense()`/`music()`/`rivalHum()` run per sim step
  (index.jsx ~:1193); `drawScene()` owns the player draw.
- The tell layer's renderer-side flags (`wallTell/wallTellX/wallTold/
  boilTick/squealAt`) live in the component closure next to `noteAt/
  heatBeep`; all deterministic off `gs.tick` — no sim state touched.
- Music gate: `screen==='play' && !paused && !end && count===0 &&
  crash===0`, cadence `gs.tick - noteAt < 3` return.
- Editor blips at stamp-placement (index.jsx ~:1417) are unrelated to
  race audio; the scrape tell is the first wall sound of a race.

## Open questions

None filed (no `waiting-jon` issues from this lane). #11334 is a filed
bug, not a question — unclaimed, available on the ladder.

## Next queued work

Claim per the one ladder (`scripts/LANES.md:98`) — the picker decides,
not this file. If EXCITEBIKE is still on the ladder, **#11334** (the
attract wall crash) is the natural next target: the diagnosis and trace
are done, and the fix is planner-side or a law brief.

## DEPTH

DEPTH: lane=e work=#11324 peak=216634 compactions=1
