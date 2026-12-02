# STATE — forge board snapshot (slot a, 2026-12-01 ~19:30Z — SLICE 56 SHIPPED: the arrow knows the line)

## This session (slot a) — target claim worked; the flagship got its objective arrow

Warden target #3941 taken with `forge-claim.sh 3941 a` (already mine —
resumed). Built **slice 56 — the arrow knows the line**: Jon's flagship note
is "i kinda stall out", and the cabinet never said WHERE the goals are. THPS
hardware now lives: HUD chip `➤ NEXT K · 18 m` under the S-K-A-T-E strip —
gold for letters, teal once only the trench is left, dark outside live play.
Glyph bearing = atan2 of the **screen** delta: rider and target both through
`project(camera)` (true in chase/orbit/free/replay cams, no yaw bookkeeping).
World mirror: the hunted letter breathes (glow 0.85±0.35 @ 5 Hz). New ticker
line teaches it. Selection = one pure surface selector `nextObjective`
(park.js): nearest uncollected letter (order-free, slice-24 law), then
GAP_CENTER, null when banked. sim/planner/search untouched. PR **#4451** →
see merge state below; prod proof: live bundle carries "HUNTS YOUR NEXT
LETTER". https://jalfern.com/retrogames/grind-city

Pin family: searched **33594/t2894** five seeds, witness **19530/t1035** —
byte-identical WITH the slice in (economy/presentation law: physics never
reads the HUD).

Gates: grindcheck ALL GREEN **+7 laws** (nearest-law at five posts vs an
independent recomputation from the untouched LETTERS table; never-points-at-
banked rotation; gap hand-over incl. GAP_CENTER arithmetic; dark-when-banked;
frozen-arg purity; cabinet wire incl. double-`project(camera)` screen-space
law and the `vst.phase==='play'` gate; ticker line). New mutant **arrownext**
(nearest→farthest) caught, exactly 1 red. grindhold 6/6 real Chrome @5173
zero page errors; 100-frame consistency probe: arrow lit/rotating/tracking,
**0 frames** disagreeing with the banked-letter strip. eslint +
lint:mario/fps/ai + build green.

## Next stages on #3941 (flagship continues)

- **Letter POSITIONS re-time stays open** (this slice shipped the arrow instead —
  the cheap half of "letterline polish"). Moving letters is a big-blast job:
  planner waypoints coincide with them by comment only (positions are literal
  constants in BOTH planner.js and search.js WP_V3), and both lines must keep
  banking all five — witness ticks WILL shift (pickup = first tick inside
  r=1.5) → the byte-freeze at 19530/t1035 dies and dozens of rows re-ground.
  Only attempt it as a dedicated session with a full re-ground plan.
- Roof flanks −26/−11 + crest press stay player-only — do NOT re-probe
  straighter corridors (measured dead twice).
- Pin family NOW: searched 33594/t2894, witness 19530/t1035; plantc 3806 the
  strongest commit; QP close banks 4136 under spell #2. Razor: spell #1's ×2
  window covers the bowl MEGA by 3 ticks — honesty pins it as measured.
- Slice 56 honest gaps (README): arrow aims NEAREST, not best (player's call,
  like THPS); label rounds to metres; gap anchor is the trench middle, not
  the best in-run line into it.

## Merge state

PR #4451 squash-merged as **b5268b9** via `scripts/forge-merge.sh`;
mergeclean done (remote branch gone, lanes re-detached). Prod PROVEN: live
chunk `GrindCity-DxArVfpJ.js` carries "HUNTS YOUR NEXT LETTER". Issue #3941
stays open (flagship ladder). STATE committed to main — a game-code slice
merged this session, step 9 allows it.

## Parallel lanes

- Slot b: last seen shipping #4443 (cam polish round 3); idle at my session end.
- QA: #4445/#4446 (galaga art) merged before this session; live-state not
  observed this session.

## Open questions

- #4444, #4218, #4264 — AWAITING, links only per #605; the warden sweep takes
  defaults past their deadlines.

## Harness notes for the next session

- **Attract grammar (cost me three probe rounds):** the sim HUD DOM (letters
  strip, chips, data-q elements) mounts ONLY when screen==='play' — the
  attract screens are a different subtree. And on attract, ArrowRight/ArrowLeft
  CYCLE MODES (Up/Down cycle stage); **SPACE** is the start key (onKey →
  startGame). A probe that presses ArrowRight tests the attract forever.
- `?lite=1` is not a GrindCity flag (harmless there, no handler in index.jsx).
- One-off browser probes: chromeboot (`scripts/lib/chromeboot.mjs`) launch +
  fresh page + Space-down/up + settle 1200 ms works reliably at 1280×720 dsf1.
- grindcheck clean ≈60–90 s; mutant run same (the whole script re-runs planted).
