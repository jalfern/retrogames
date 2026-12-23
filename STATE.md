# forge lane b — 2026-12-23 session wrap (00:21Z start, 3h box; slot b / M3 Studio 2)

## Shipped this session

- **COMET DRIFT HD scout round 7 tail (#10183/#10191/#10194, squash 25b7a70).**
  The watch-seat carry (#10191) merged as the session's first PR; #10183 closed
  with the merge SHA, #10191 auto-closed. Fresh worktree + `npm ci` +
  `main-ok.sh` (nightly success; heist nightly red = advisory WARN) before the
  next round.
- **COMET DRIFT HD scout round 8 (#10220, PR #10228, merged fbe7bae): the
  title's chevrons were a speck — an 11px glyph in ~88px thumb-sized boxes.** Player pass:
  full desktop run on real keys (4 laps to the flag in 1st, ~86 s, zero
  pageerrors, drift ladder + link callouts paying) and both phone orientations
  (tap-to-start, stick-held drive). Race/HUD/end card/attract read clean; the
  one new player-visible gap sat on the title: the attract selector's ‹ ›
  boxes are a phone's only course control (#794), but their face was 11px type
  (`A.sel.fs`) in boxes ~88px tall (`SELECT_HH = 22`) — faint empty panels
  with a hair-thin mark, unreadable as buttons. Fix: vector chevron stroke at
  box size (arms ±0.52·hh, 3u, round caps, white when pressed); box geometry
  untouched so #794 gates + `selectorHit` ride the same rects. Proof: new gate
  in `cometdrifthdcheck` samples both box interiors on a 2px grid through
  `hudPixel` — ink ≥30 samples/box (tint composites at g≈35 = zero ink; old
  glyph ~10, box-sized stroke 95–99). Scout-log round 8 (found 1) + README
  bullet.

## Ruled out by play (recorded in scout-log — do not re-file)

- End-card lap clock keeps running behind the frozen results + course-name
  row clips at the scrim edge: re-confirmed on the end card, but it is
  #10187 (open, issue-owned) — not re-filed.
- Phone black/burial family: stays disproven pending Jon's real-device pass
  (#8624) — do not re-file or re-claim (README bullet).
- End-board rivals all reading `LAP 4/4` at the flag: consistent with a tight
  field (nearest rival ~50 lengths back on the same final lap), not a bug.
- Floating stick invisible until touched: the #384 anchor law — the stick
  rides the thumb's landing point; the `PAD · STICK` chip is the idle hint.
- `score` falling mid-run = track progress, not points (r7 law, re-confirmed).
- Drift silence below v 4.5 = the certified floor (#478) — rules are the spec.

## Not done / next session

- #10187 (end-card clock + course-name clip) is the open CometDriftHD polish
  item, unclaimed — next rung if no player feedback lands first.
- `idle-kick` true answer after this round: unknown (round 9 not started).
- Ladder snapshot at fold: rungs 1–4 empty; rung 6 (scout) took Comet r8.

## Handoff facts

- Dev server on **5178** this session (`--strictPort`); stopped with
  `scripts/devstop.sh` before the wrap. macOS has no `setsid` — relaunch with
  `nohup … & disown`.
- Worktree `retrogames-forge-b-tidal-r9` (branch `forge/b-tidal-r9`; name
  says tidal, work was Comet r8). Scratch
  `/tmp/forge/scratch/b/20261222-162153/`: r8-*.mjs drivers, f0–f3 desktop
  frames, ph-* phone frames, r8-fullrun.log, r8-phone.log, r8-check.log,
  r8-pr-body.md, dev-5178.log.
- Fixture traps confirmed this session: (1) outcap breaks ESM resolution for
  scratch drivers — run them with plain `node`. (2) PD-steering on camera
  lateral walks into sand (camera lat lags through bends); the certified rival
  line's shape (sim.js:820-860, apex-offset lookahead + fear brake) drives a
  clean lap with real keys — copy it, don't reinvent steering. (3) Calibrate
  steer sign at speed (v≈0 has no authority → coin-toss); the sim's own
  autopilot law (`da > 0.02 → inp.r`, sim.js:856) is the ground truth.
  (4) Do not merge/checkout while a browser check runs (HMR kills the page).
- Scout-log JSON: keep the file's `\u2014` escapes in untouched notes when
  rewriting entries (a JSON.stringify round-trip unescapes them → churn).

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=b work=#10220 peak=83139 compactions=6