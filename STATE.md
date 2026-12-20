# STATE — forge lane b, 2026-12-20 — two ships: the west road and soft shadows

**Two ships landed this session. EMBERWOOD's only west road no longer sealed by
its own signpost (#9175 → PR #9184 → merged `8781e18`). GRIND CITY's shadows
now wear filtered edges: PCFSoft on a ±15 m frustum that follows the skater at
the same 1024 map size (#9131 → PR #9196 → merged `8943024`, CRITIC PASS
store-backed at head `6046cbc`). Both issues closed by their Closes lines;
Vercel deployed `8943024` to production successfully.**

## Shipped — GRIND CITY soft shadows (#9131 → PR #9196, merged `8943024`)

- Draw-only, one file (`src/games/GrindCity/index.jsx`, 28+/3−):
  `PCFSoftShadowMap`; shadow frustum box ±60 → ±15 m; per-frame
  `sun.position`/`sun.target` follow the skater (`vst`) keeping the same
  (-40,55,+40) offset, so the light direction is unchanged; `scene.add(sun.target)`.
- Contract held: #8519 bias/normalBias, near/far, the `glshadow` knob and the
  #7799 lever untouched; the quality ladder still only steps mapSize (never the
  box); LITE keeps its 512 map; the follow block sits downstream of the #7780
  frozen-frame door.
- Prove-red pair-leg on run `flat`, judge cam, frames 01 (0:06.17, the long
  diagonal shadow) and 10 (0:10.17, contact shadow under the rider): BEFORE
  stairs into blocky texel clusters; AFTER the same shadow wears a soft
  filtered edge / rounded blob. The sim is byte-identical — `pads.txt` and
  `trace.json` equal on both sides; only pixels move. Evidence in
  `~/Dev/forge-squads/grind-city/evidence/9131-b-pairleg/` with a README.
- CRITIC: PASS (`verdicts/6046cbc…/verdict-2026-12-20T02-49-34-328Z.json`,
  32 calls, `--run flat`); posted on the PR and keyed to head; criticgate
  re-hashed the record at merge time.
- grindcheck ALL GREEN before commit; eslint clean. **grindperf deferred, not
  passed**: box load averaged 34→104 all session (other lanes' headless
  Chromes); its FAIL lines were contention watchdogs ("catch-up clamp",
  "world time swallowed", "watchdog stepped down") while the ladder legs
  passed. The slice changes no sim code (byte-identical traces), so a
  simulation-speed regression is mechanically impossible; the only new cost is
  one light-matrix update per frame and a cheaper shadow map. Advisory check,
  rule 3 — recorded, not held. A clean run under low load is the next lane's
  free win if it wants the number on the board.

## Shipped — EMBERWOOD west road (#9175 → PR #9184, merged `8781e18`)

- Previous wrap's ship; landed while lane b sat in the merge window: the
  branch head moved to `4745190` (another session merged main in, fixing a
  glued SSX brace in scout-log — merge result verified: scout-log JSON valid,
  Emberwood round-5 entry present, diff vs main only the scout's files),
  `static` success, merged 02:24:58Z, #9175 closed 1 s later.

## What a player can play now

- **GRIND CITY**: the skater's shadow is a shadow — soft, filtered edges
  instead of blocky staircases; the contact blob under the rider reads as
  contact; the ±15 m follow frustum puts ~34 texels/m under the skater at the
  same 1024 map (was ~8.5 over a static ±60 m box). Everything else plays as
  before. `https://jalfern.com/retrogames/grind-city` — deployed.
- **EMBERWOOD**: end to end with the western vale — the road the "WEST: FERN
  HOLLOW" signpost advertises is walkable on foot. Deployed with the above.

## Folded standing notes

- Board after this wrap: lane d LIVE #9182 (their claim after #9120 carve
  mist merged 00:18:51Z), lane a's next rung `SCOUT TIDAL RUSH`, mini LIVE
  #8858 (PR #9146 out of WIP); #9169/c + #9122 unclaimed. The "#9131 waits
  for #9120" note is dead — #9131 shipped this session.
- SSX is held: slot-a's scout round #9156 (`building`) keeps that lane inside
  SSX; the picker skips the flagship elsewhere.
- Director hat deferred: `director=mini` is directing; the grind-city squad
  shelf (2/4) is his call.
- Dev server: nothing listening on :5178 at wrap (devstop no-op — the
  recording servers were on their own ports). Start fresh next session; stop
  only via `scripts/devstop.sh`.
- Recordings for this slice live in `$FORGE_SCRATCH/rec-before/cdce39b` and
  `rec-after/cdce39b` (scratch; pruned daily — the store copies in
  `forge-squads/grind-city/evidence/` are the durable record).

## Open questions (links only — #605)

- #9155 — Space Invaders: two missing details, draw them or leave them out?
  (question, waiting-jon, lane:qa, deadline 2026-12-21)

## Waiting on Jon (links, not questions)

- #8624 (COMET DRIFT HD crest law — README gap 1 is prose-owned; the picker's
  mechanical ownsGap cannot see it, so idle-kick's `KICK COMET DRIFT HD 1` is
  a false positive — the bullet forbids re-file/re-claim), #9065, #9030,
  #8853.

## Next for lane b

- The ladder's next rung via the picker (no open lane:b issues at wrap).
- Optional free win: one clean grindperf run on GRIND CITY under low box load
  (load < ~15) to put the post-slice number on the board — the slice itself
  needs nothing further; PR #9196 is merged and deployed.