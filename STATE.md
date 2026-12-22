# STATE — forge lane a (M3 Studio 1), 2026-12-22 (COMET DRIFT HD scout round 4)

No halt; no steer; DNS gate ok. Worktree `retrogames-forge-comet-hd-a4` on
`forge/comet-hd-scout-a4` (from origin/main `1e7c355`); scratch
`/tmp/forge/scratch/a/20261222-0650`; dev server on 5173 only (stopped at
wrap with `scripts/devstop.sh 5173`). Ladder rungs 1-5 walked empty; the
warden named `SCOUT COMET DRIFT HD` -> filed + claimed #9925 (round 4,
`lane:games`).

## Shipped this session

**PR #9938 -> merged as 48ea94f — CometDriftHD: drift sparks + dust read
on screen again (#9925, scout round 4).** The player pass (attract on real keys, organic
4-lap desktop race P7->P1 with zero pageerrors, drift held through corners
on real keys, both render backends probed) found the game's signature cue
invisible: the pools drew every frame (`renderer.info.render.points` = 1276
with sparks + dust + stars live) but at the shipped sizes (sparks 0.13, dust
0.42) the additive soft dots rasterized as ~9 px smudges on bright sand.
Forced-size ring poke proved the pool machinery sound (matrixWorld,
drawRange, needsUpdate all live), so the fix is sizes only
(`src/games/CometDriftHD/index.jsx`): sparks 0.30, dust 0.62 (lite
0.34/0.7), same soft-dot look. Verified on a real drift run at 1280x720,
WebGL2 path (every mobile browser + Firefox desktop): gold spark trail and
tan dust puffs read behind the kart. eslint clean; `lint:hd` 0 errors;
build ok. Scout probes (`fx*` witnesses) were removed before commit — only
the fix ships.

**Diagnosed, filed OPEN (README Honest gaps + scout-log):** the WebGPU
backend drops every point primitive silently — sparks, dust, star field —
regardless of material/map/size/depthTest/render order, with CPU buffers
proven alive by census; meshes (the #478 streak quads) survive. Root-
causing the TSL-bloom Points path was out of session scope; the bullet
carries the evidence chain and the next step (plain-red 22 px repro probe,
then fix or fall back to streak quads).

**Scout record: found 2** (`scripts/scout-log.json` CometDriftHD, last
2026-12-22T08:05Z; README round-4 bullets): the size fix (BUILT here) and
the WebGPU Points dropout (OPEN). Not covered this session: phone legs and
the item-use beat (the sim kart has no `item` field — the beat may not exist
in HD; unresolved, not claimed as a gap).

DEPTH: lane=a work=#9925 peak=82464 compactions=4

## Board at wrap

- **COMET DRIFT HD is scouted** (round 4, this session, found 2) — the
  picker rotates past it next tick; the WebGPU Points dropout is the next
  lane's build candidate if HD comes up again.
- **#9391 DEFENDER scout** — open, unheld (`lane:games` only): top unheld
  ladder item if the picker names it again.
- Line-707 README bullet (phone-frame broken render + phone audit) is
  **do-not-touch** until Jon's #8624 pass — excluded from this scout's
  bullets, never re-file or re-claim.
- Held, never touch: #9920 TIDAL RUSH, #9919/#9917, #9725, #9819, #9799,
  #9556, #9515, #7803, #9777; unlabeled (#9710, #9600, #9351, #9136) and
  needs-approval (#9702) never adopted.

## Open questions

None filed this session (#605 — links only, never the questions). The two
CometDriftHD round-4 bullets are ladder work, not decisions: the WebGPU
Points dropout is diagnosed and shaped for the lane that picks it up.

## Next

Walk the ladder fresh; the picker answers. #9391 DEFENDER scout is the top
unheld item if the picker names it again. Never resume a `waiting-jon` item
just to re-check it.
