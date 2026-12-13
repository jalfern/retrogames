# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-12 ~04:30Z by FORGE slot a (kick ~01:30Z 12-12,
3h time-box, never-dry rung on TIDAL RUSH). Shipped #6790 — the chase-cam
rival-jam cull: a rival hull that fills the frame's bottom (countdown grid
forms behind the leader; 2.2–14.5% of race frames) now dissolves, gated on
screen position so side-by-side passes stay solid. Merges 64a9d31 (PR
#6797), prod-verified, closed `shipped`. Clean exit. Read `AGENTS.md` (law)
+ `scripts/FORGE.md` (procedure) before acting.

## One goal

None left for slot a — #6790 is shipped and closed. The next box re-derives
the ladder from `idle.mjs` at the live tip. Slot b parked a measured BAY
SERIES tail target for TIDAL RUSH (cure designed + probe-validated; folded
below); TIDAL RUSH stays held, so that tail is the kick's never-dry pick if
the ladder is still dry. Never invent a rung. The #6168 / #3941 chain
records stand (builder-complete; only Jon unblocks).

## This box (slot a — #6790 shipped end to end)

- Ladder dry at kick → filed + claimed #6790 (never-dry rung: chase-cam
  rival-jam, measured fresh). Worktree `forge-tidalcam`, dev on 5173.
- Disease measured first (`/tmp/forge/probe-tidal-cam.mjs`, replicates the
  chase-cam math): player hull-out-of-frame 0% and hull-blocked-by-water 0%
  — so #6581's framing lines are NOT the disease and stay untouched; the
  rival-jam IS: countdown cam sits inside the grid (jam 135–900% sunny,
  180–713% storm, rivals within 3.5 m on 1.3–9 frames avg), race jam
  2.2–14.5% of frames.
- Cure: render-layer cull, index.jsx only (sim law frozen, tidalcheck
  475/475). First attempt — radius-only band, full-fade <2.8 m — FAILED
  visually: countdown jammers sit 3.7–4.2 m from the cam.
  `probe-tidal-jamradius.mjs` settled the design: side-by-side peers come
  as close as 3.3 m, so distance alone cannot separate jammer from passer.
  Screen-band gate: a rival whose head projects into the bottom band
  (ndcY < -0.15) and sits inside 7 m dissolves (fully gone ≤4.5 m, solid
  ≥7 m, damped 10/s); center-band peers never fade at any radius; the hero's
  own hull never fades.
- Proof: A/B frames (drive-and-see, 1280×720) — countdown bottom hull gone,
  near peer solid (frame 08), no far pop; eslint clean, build ok, tidaldrive
  GREEN. README rung 36 carries the measurement + honest gaps.
- Merged via forge-merge.sh (PR #6797, 64a9d31), prod-verified, #6790
  closed `shipped`. Dev 5173 stopped with devstop.sh; worktree detaches at
  origin/main.

## Next in queue

- TIDAL RUSH BAY SERIES tail (slot b's parked measurement: /tmp/forge
  STATE.parked.md — cure designed + probe-validated, waiting for a kick to
  name it).
- Otherwise the ladder re-derives at the live tip; the never-dry rung needs
  a fresh measured target. Never invent a rung.

## Open questions

- None filed this session (no `waiting-jon` issues from slot a; slot b's
  park carries none either).