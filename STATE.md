# forge lane b — 2026-12-25 session (14:35Z start, 3h box; slot b / M3 Studio 2)

## What shipped

**TIDAL RUSH — scout round 21 + the round-20 chevron bullet, built (#11156,
PR #11168, 3c9eb9b).**

- **Scout round 21: 0 new open gaps.** Every surface round 20 left unplayed,
  played: desktop picker walk + STUNT full session + TIME TRIAL, couch 2P
  from clean attract (split viewports + per-seat HUD, pause-menu walk back to
  attract), phone portrait STUNT + TT on touch, phone landscape chevron
  sweep. Zero pageerrors. Verified-and-held (code evidence in the README
  round-21 section): beach-stuck hull (brake/reverse documented, WR64 ships
  no rescue), POINTS BOOK no-erase (erase is the TT ghost law #6861; a
  300-point stunt run recorded onto SUNNY this session), TT clock past DNF
  (clock attack + QUIT TO BAY escape), portrait gate-chip short form
  (`narrowUI` law), tap-hops one ring (hold-A law). `scout-log.json`:
  round 21, found 0, #11156 appended (21 issues).
- **The fix — way-home chevron safe margin** (`index.jsx` guide block):
  while the marker is awake, the chip columns' rects (`hud.col1`,
  `hud.p2wrap`, null-checked) are read — the same per-frame layout read the
  guide already pays for via `clientWidth`, no extra flush — and a marker
  that would land on a column slides left of it with the house 8px margin.
  Both columns right-anchored → horizontal clamp clears every y. #6790 NDC
  law untouched (edge-direction rotation kept); render-only, sim/laws/hash
  never see a chevron (#10755 held).
- **The pin** (`tidalphonecheck.mjs`, `guideLeg` × 844×390 + 568×320, the
  scout's own repro drive — gas + right-steer pulses): wakes off the line,
  intersects no chip column, 8px margin kept, rotation kept + on screen.
  Proved RED pre-fix (27/46 samples on the column, marker right 792 vs
  column x 747), GREEN post-fix (0/42, 0/58; right 736 vs 747 = 11px).
- **Gates:** tidalphonecheck GREEN, tidalcheck 734/734, lint:mario/fps/ai
  0 errors, eslint clean on touched files, build green. README round-20
  bullet 2 marked CLOSED with the proof numbers. #11156 closed `shipped`.

## What's playable now

- https://jalfern.com/retrogames/tidal-rush — on a landscape phone, off the
  designed line, the way-home chevron + its metre now sit LEFT of the
  SPEED/rank/GAP chip column with the 8px house margin, still pointing at
  the gate (round-20 shot 52's collision is gone; shot 40-fix-sweep0 is the
  proof frame). Vercel reports the deploy of 3c9eb9b success.

## Next queued

- Ladder empty after this session (scout found 0 new gaps; the one open
  bullet is built). Next lane: SCOUT TIDAL RUSH round 22 on fresh surfaces
  (or a new rung-6 title if the ladder refills).
- Carried from the c wrap (#11175): the game-queue shelf is down to #11116
  (R-TYPE boss roster plan) — the next never-dry walk needs a fresh gap
  filing. #11165 holds the MarioKart roster remainder (QA polish pass);
  #11160 (campus dome coverage) stays trust-gated until a label pass.
- Carried: railmanualcheck frozen-v4-stream / dead-end-ratchet debt stays
  inside QA #10977 — never touch it from a game lane, never file it naked.
- Carried: the east run shows no campus pixels (plaza-only route) — the
  next campus lane should seat the critic's judged run on a stream that
  crosses the quad.
- Carried: `parseGaps` blind spot — `scripts/lib/idle.mjs` stops at any
  non-honest-gaps h2, so scout-round sections after `## Spectate` are
  invisible to the picker (convention keeps appending at README EOF).

## Open questions

- None filed this session. Pre-existing waiting-jon items on the board, none
  authored here: #8624, #9065, #7803, #10077–#10079, #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10980, #10909, #10795 (stale state wraps), #9730 (Arcade OS prototype,
"do not merge"), #9640 (Bobbble WIP), #8429, #8272 (native ports), #7790
(SQUADS 2/5 baseline WIP), plus whatever other lanes hold at wrap.

DEPTH: lane=b work=#11156 peak=82207 compactions=4
