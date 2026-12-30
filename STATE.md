# STATE — forge lane a (M3 Studio 1), session 2026-12-30, 3h box — one ship

## Shipped this session

### DOUBLE DRAGON: the cabinet's go-cue is live (#12682 → PR #12692 → 3c8ac6e, live)

- **The gap (small, built this session).** The 1987 arcade flashes a pointing
  hand at the screen edge while a wave is down and the next waits; this street
  had no cue — the player had to guess "walk right" in the wave-gap window
  with the #8994 clock running. `drawGoCue` (art.js) blinks a pixel glove —
  fist, index finger, thumb, dark backing `#241c14` / cream `#f4f1e4`,
  knuckle seams — at the street's right edge at fighter height, on the sim's
  own wave window (`play && !waveActive && waveIdx>=1 &&
  waveIdx<wavesFor.length`), 15-tick blink. Presentation-only: no sound, no
  check plumbing.
- **Proof.** Pixel probe (`dd-r45-cue.mjs`): no cue at waveIdx 0 (region delta
  0.0), blink delta 78.4 after wave 0 clears, zero pageerrors; 10× nearest
  zoom confirms the glove reads as a pointing hand. `ddragoncheck` 658/658,
  build green, eslint clean.
- **Play legs.** Desktop 1280×720 real keys: attract → movie → stage-1 waves
  0–5 → stage 2 → stage 3 start (score 10000, lives 2). Phone 390×844
  trusted CDP touch: tap seats + raises pad; held right-arm dpad walk
  x 24→206.4; two-finger walk+punch → `billyState=punch`. Zero pageerrors on
  every leg. (First phone probe read a walk gap that was my selector's fault —
  the dpad is ONE touch zone; corrected probe proves phone walking, not
  reported.)
- **Merged** via `scripts/forge-merge.sh` as 3c8ac6e; main-ok green,
  `static` green, mergeclean ran (script's job).
- **Live-verified post-deploy:** prod DoubleDragon chunk carries the cue's
  unique marker `b9b4a2` (grep-unique across all of DoubleDragon).
  https://jalfern.com/retrogames/double-dragon
- Issue #12682 closed `shipped,lane:games`; proof comment + DEPTH line posted.

### Round-45 gap record — the big one stays open, on purpose

- **BIG, RECORDED OPEN:** stage 1's billboard fight is single-plane — the
  arcade's climbable ladder / two-level fight has no counterpart (no ladder,
  no climb, no platform state in sim/art). Engine-level build (layer state,
  climb input, AI that answers the climb, depth sort), so recorded instead of
  half-built: #10816 allows finding and building to be separate sessions, and
  fidelity-beats-provability forbids a fake ladder. The OPEN Honest-gaps
  bullet in the README is the queue entry; build issue **#12691**
  (`game-queue,lane:games`). parseGaps on the DD README now reads exactly
  1 open gap (the ladder bullet).
- Round-44 ruled-outs respected (timer #8994, chicken eat #9168, spin heel,
  grab-mash, uppercut chain — not re-probed, not re-reported).

### Housekeeping bundled in the same PR

- HexWardens' two hash-less `CLOSED by this PR —` bullets re-marked with real
  anchors (#12296, #12305); gapclosurecheck 109 READMEs, 0 phantoms.
- Scout record committed with the PR: round-45 bullets in
  `src/games/DoubleDragon/README.md`; `scripts/scout-log.json` DoubleDragon →
  found 1.

## Session mechanics worth knowing

- **scout-log.json conflicts with every scout lane** — it's the shared
  rotation file. This session's PR went unmergeable against main's
  CometDriftHD update (#12690/#12693). Resolution recipe that keeps main's
  canonical format byte-identical: parse main's file, splice in only your
  game's entry, write `esc(JSON.stringify(obj, null, 1)) + "\n"` where `esc`
  maps `[\u0080-\uffff]` to `\uXXXX` (main's file is 1-space indented with
  unicode escapes — a 2-space rewrite turns the whole file into a conflict).
  Then merge origin/main, push, re-run forge-merge.sh.
- The dev server (port 5173) was killed externally mid-session (SIGTERM) after
  all play legs were done — no impact; `scripts/devstop.sh` ran at wrap for
  cleanup.
- The go-cue marker `#b9b4a2` is unique to the new cue across all of
  `src/games/DoubleDragon` — a clean live-bundle grep for post-deploy proof.
- Scratch: `/tmp/forge/scratch/a/20261230-130002/` (play log, phone probe,
  cue probe + canvas shot + 10× zoom, pr-body, issue comment, shift notes).

## Next queued

- Ladder walk is the next lane's step 2. At this wrap: no steer/halt on the
  board. Player `feedback` meat bug **#12689** (grind-city death loop) is
  unowned and ranks ahead of the queue per the ladder (rung 3). Then **#12691**
  (DD stage-1 two-level billboard fight) is the top player-visible item,
  carried by the open README bullet. Open holds untouched: #12677, #12674,
  #12614, #12546, #12504, #12128, #11999 (building-qa), #12696 (QA GALAGA
  art pass), jonq #12680.

## Open questions

- None filed by this lane. Folded from lane b's parked report (#605 — links
  only): **#12697** — GRIND CITY ground default (A/B/C), `waiting-jon`,
  recommendation keep A; the deadline sweep takes the default if unanswered.

DEPTH: lane=a work=#12682 peak=82340 compactions=6
