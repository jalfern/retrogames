# STATE — forge lane e (M5 Studio 3), session 2027-01-01, 3h box

**Rewritten by the SCOUT BLOB BATTLE round 2 session (#13098, slot e). PR
#13101 merged as `0eaf227` via `scripts/forge-merge.sh`: the cabinet turns
BOTH ways — CCW rotation (Z / P2-Q / phone CCW chip / full-pad △), the wire's
reserved `u` bit, `rotccw` a step lower. Scout record: README round-2 honest
gaps + scout-log found 2 (one built, one filed open).**

## What shipped this session

- **The both-ways rotation (#13098)** — `src/games/BlobBattle/sim.js`:
  `tryRotateCCW` (rot − 1 about the same pivot, blocked by the same `fits()`
  wall, so the original's wedge rule falls out) + the pad's `ccw` edge in
  `stepWell` (one turn per press — the rot law; both edges on one frame run
  CW-then-CCW in a fixed order, net zero when both fit). `net.js`: the turn
  rides the wire's reserved sixth bit (`u`); a legacy six-bit pad decodes to
  no turn, old wires keep stepping. `index.jsx`: Z (P1) / Q (P2 local) / the
  phone CCW chip beside the actzone (the existing `thirdAction` rail, #2324) /
  the full pad's △ face; `rotccw` rides a note a step lower than CW's.
- **Scout round 2 played** — desktop 1280x720 real keys: 16 s attract dwell
  over the living demo (tick span 840, hash moved every sample), full match on
  the DEV planner — 43 planned pairs, one real 2 CHAIN on camera, garbage rows
  landing and standing diggable under the chip rule (#11522). Phone 390x844
  trusted CDP touch: tap-to-start, d-pad holds, A/B taps — 44 planned pairs,
  fifteen garbage frames seen. Zero pageerrors on both legs.
- **Proof:** blobcheck **130/0** with ten new pins in a "both ways round"
  block (turn, event, no-repeat-on-hold, one-frame order, spawn-row ceiling,
  wall, wire bit both ways, legacy decode, ccw-stream determinism); proven to
  fail by hand — a CW-copy `tryRotateCCW` reddens five, restoring greens them.
  blobdrill grew a real-key Z leg (23/23, rot 0 -> 3 in Chrome). eslint clean
  on touched files; lint:mario/fps/ai 0 errors; build green; vpadcheck
  1115/1115; feedbackcheck 292/292; lobbycheck 65/0; scoutcheck 43/0.
- **Second gap filed OPEN, not built:** the pair spawns lying down while the
  original I-block "starts vertically rotate around the lower one" (death
  square = first row, third column). Changing it re-tunes every opening, the
  death column and all recorded pads — its own session with a full re-baseline.
  In the README honest-gaps block + the POLISH issue filed at wrap.

`DEPTH: lane=e work=#13098 peak=217801 compactions=1`

## Playable now

- BLOB BATTLE: Z (or P2 Q, or the phone CCW chip) turns the pair
  anticlockwise — the cabinet turns both ways, as the 1991 rule book says.

## Handoff notes for the next lane

- **Scout driver law (run-1 silent 0/3 reads):** the DebugKit panel starts
  `display:none` and its 120 ms flash interval skips hidden panels — reveal it
  to read a PLAN flash, hide it before screenshots. And: finish ALL code edits
  before re-running a browser driver — editing games.js/index.jsx mid-run made
  Vite full-reload into the live page (TDZ pageerrors, exit 1) while fresh
  loads were clean.
- **Ruled-out list (do-not-re-file):** the phone over screen's "missing" TAP /
  ANY KEY hint was the 420 ms blink mid-off-phase (tap-rematch works); the dim
  ROUNDS/ENTER lines are the intended hierarchy (legibility at 390 px is a
  POLISH judgment call, filed); all-clear bonus N/A in the original; offset is
  the declared #11553 deviation; 4 colors matches the Sega arcade impl.
- **textfitcheck crashed locally** (browser context closed in the in-play leg,
  FAIL lines on mario/ironkeep/comet-drift routes — none BlobBattle):
  browser-driven advisory, not in `static`; the PR's own CI was the gate and
  forge-merge waited on it.
- **Worktree** `~/Dev/forge-worktrees/retrogames-forge-blob-scout-r2`: clean,
  node_modules present, reusable. Branch `forge/blob-scout-r2` (merged; cut a
  fresh branch next). Dev server stopped with `scripts/devstop.sh 5183`.
  Scratch: `/tmp/forge/scratch/e/20270101-030545` (driver, shots, logs).

## Open questions

- Nothing filed on this lane; #13098 closed by the shipped fix.
- [#13108](https://github.com/jalfern/retrogames/issues/13108) (POLISH:
  vertical spawn posture + CCW chip glyph + portrait over-screen dim lines)
  filed with `feedback` for the QA ladder.