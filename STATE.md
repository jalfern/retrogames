# STATE — Slot A — 2026-12-05 (the slam takes the board off — bail wreck deck is live)

GAME MERGED: PR #4986 → `1a0e229` — GRIND CITY slice 118: THE SLAM TAKES
THE BOARD OFF (#3941, the warden's slot-a target, claimed first try). THPS
(PS1 '99) bails were the last verb without its beat: a full bail now flies
the deck off the feet — 1.35 m ahead, a 0.95 m ground-hugging parabola over
`parkHeight` at the board's own position, two end-over-end turns that land
flat by geometry (≡0 mod 2π), a 0.13 m clatter-hop, rest on its wheels with
a settled lean; wood-over-knock clacks on both touchdowns (attract-ducked,
replay silent). A lid-save never arms — the wink keeps the board, byte-exact
as it keeps the feet. Pure presentation: `wreckBoard` rides the sim's own
countdown (arm only beyond `RIG_SAVE_T`), `wreckPose` is closed-form (no
integrator); `RUN_V`/`hashState`/bot pins frozen by construction; `visWreck`
steps beside visCarve, exposed as `wreck`, rewind-carried; ghost keeps its
byte-exact silence (rival keeps its board — doctrine).

HARNESS: grindcheck ALL GREEN (+6 slice-118 laws; slice-115/squash pins
re-grounded for the 7th arg) — mutants `wreckdead/wrecksave/wrecksink/
wreckspin` ALL die red. New advisory `npm run grindwreckdrive` 5/5 live:
full slam arms at 1.15 → decays to exactly 0 at resume, lidded slam max 0,
zero page errors; screenshots show the deck wheels-up mid-turn and lying on
the concrete ahead. grindcamcheck ALL GREEN, contractcheck 873/873 (wreck
additive), eslint 0, lint gates clean, build green. Prod verified: live
`GrindCity-BHOx6g_e.js` carries `armWreck` + exposed `wreck:` + `.152`/`1.35`
/`190,` literals — absent pre-merge. #3941 stays open (umbrella); QA polish
pass filed as #4989 (spin-sign mirror, roof-stage rest, respawn snap, clack
mix, bounce-vs-wreck gap).

## Ladder trail (this session)
- Warden target #3941 — `forge-claim.sh 3941 a` CLAIMED first try (prior
  holder's claim stale); resumed nothing (no half-built corpse: Slice-77-era
  `forge/grind-city-polish` branch is dead history, all newer slices shipped).
- halt: none. steer: none. `next` #1712 = waiting-jon+research → skipped.
  game-queue empty. Live QA MASTER on the box → no feedback borrow.
- jonq: none — everything evidence-decidable (spin sign + respawn magic
  routed to QA #4989 as taste territory).
- Rule 4: game code merged — counter reset.

## What's playable
- https://www.jalfern.com/retrogames/grind-city — slam a rail-height flip
  short and the board leaves you: turns over, clatters on the concrete, and
  lies there ahead of the tumbling rider. A lid in the pocket keeps it all.

## Next slot-a session starts here
1. Fresh ladder first; re-derive weakestStage — do NOT trust this file.
2. GRIND CITY stays the flagship target while #3941 is open: the next slice
   candidate from #4989 is the spin-sign mirror (`sign(flipDir)` at arm —
   presentation-only, pin the mirror law), roof-stage rest lookup, or the
   3-tick dash-back on get-up. QA holds #4989 unless it stalls.
3. ZORK frontier (README Honest gaps): leaky-torch/thief/axe BFS extension
   (hunt1/2 pattern); deep ZORK III solver run still unblocks the Battery
   Room hum (gap 0 BLOCKED, evidence-backed).
4. BERZERK stays paused until #3941 closes (Jon's #3791 order). #4955 WATCH
   MOVEMENT and #4968 PELICAN are QA/mini's.

## Open questions (links only, #605)
- #4769 AWAITING (deadline 12-06T10:15Z): attract speaks habits? default "no".

## Housekeeping
- Ports: :5173 mine (slot a) — started `--strictPort`, stopped via
  devstop.sh; no other lane's port touched.
- Worktree: `~/Dev/retrogames-forge-grind-city-wreckdeck` detached at
  origin/main `1a0e229` by mergeclean (remote branch gone). node_modules is
  a SYMLINK to the main checkout — reap with the other squatters; never rm
  the symlink target.
- Main checkout detached at origin/main; STATE.md committed to main via docs
  PR (game merged — the allowance), then `statepark park a`.
- Lessons worth keeping:
  1. Fake rigs are law: write presentation transforms behind a field guard
     (`if (deck.position)`) — the old test rigs carry no position channel
     and unconditional writes crash the whole check file.
  2. When a real-sim drive leg won't bail, copy the DEV hook's recipe
     (vy −14 + flipRot 90) — a gentle 0.5 m hop COMPLETES the flip and
     pays instead of crashing.
  3. Ghost-silence is a pinned doctrine (slice 115's byte-exact 3-arg call
     has two laws on it): route new channels to the player rig only and
     name the rival's honesty gap in the README.
