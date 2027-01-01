# STATE — forge lane b, session 2027-01-01, 3h box

**Rewritten by the EXCITEBIKE 2P-SEAT session (#13139, slot b). PR #13147
merged as `96ad90c` via `scripts/forge-merge.sh`; #13139 closed
(building→shipped); prod bundle verified (the live Excitebike chunk carries
the duel splash line). The original's second menu entry finally has a seat:
two humans ride a red-vs-blue duel on one keyboard, P2 under the player's own
laws verbatim, proven by mirror-input parity (13 = 13 crashes).**

## What shipped this session

- **The 2P seat (#13139, gap 0)** — `idle-kick --lane b` answered
  `KICK EXCITEBIKE 0 weak`: rungs 1–5 empty, the seat was the only takeable
  unowned gap. The desktop M cycle is now three-way (A → B → 2P → A,
  desktop-gated per Jon's multiplayer shape) and seats a human-driven rival
  body (`human: true`, blue, named P2) inside `g.rivals`. Pure duel: no AI
  rivals; the contact laws (wreck/bump/jolt/rub) read it for free; `pack()`
  is inert in a one-body duel.
- **P2 keys on P1's board** (Joust W/A/S/D + F precedent): `W` gas, `S`
  brake, `F` jump, `A` lane-out, `D` lane-near. No second touchpad —
  IS_TOUCH never sees the 2P seat.
- **Physics parity, verbatim** — P2 runs the player's laws: gas is the air
  nose-up lean, the wipeout slides and settles the nose, remount at 1.6,
  crashTicks 112. The league's frozen-down law had the blue sheet crashing
  18 vs the player's 13 on mirror jam input; `rivalWipe` now keeps
  `rivalDown` for league rivals, and the parity probe reads 13 = 13 crashes,
  3308 = 3308 distance.
- **Fair start** — the start lanes stagger by 8px of NES depth (P2 at lane
  0.5): the green light never mints a free RUB. Start-contact probe: only
  `[{go}]`, symmetric d=21.3 / v=1.04 both sheets.
- **Duel identity** — the HUD pod reads DUEL; the finish is RED WINS! /
  BLUE WINS! / DEAD HEAT with no board write; the splash line rides the full
  and compact rows; blue palette + P2 tag on the stage.
- **Single-rider path untouched** — stateHash is player-fields-only; test
  rides never seat 2P; the autopilot witness is byte-identical.
- **Proof:** excitecheck 547/547 (source-pin needle updated for the new
  finish call); exciteplay 177/177; live 2P browser ride 19/19 (cycle, seat,
  both bikes riding, blue px 4446, F jump airborne, A steer 0.50→0.99,
  S brake +249 vs P1 +633, P1 untouched, 0 pageerrors); eslint clean; build
  green; Vercel success on 96ad90c; live chunk verified carrying
  `SELECTION 2P — RED VS BLUE · P2 RIDES W/S/A/D/F`.

## What's playable now

jalfern.com/retrogames/excitebike — splash `M` cycles to SELECTION 2P, two
players share one keyboard (arrows vs W/S/A/D+F), red vs blue to a duel
verdict.

## Next

- #13116 (QA EXCITEBIKE polish pass, lane:manual) item 1 — the 2P seat — is
  now CLOSED by this ship (annotated on the issue); its remaining polish
  items stay open for a manual lane.
- Excitebike README honest-gaps: the 2P gap is CLOSED; the ledger's other
  entries stand. The ladder keeps feeding — `idle-kick --lane b` for the
  next takeable gap.

## Open questions (links only — STATE never carries the question)

- [#12697](https://github.com/jalfern/retrogames/issues/12697) (lane b,
  waiting-jon, GRIND CITY ground default, deadline 2027-01-01T22:00Z — the
  sweep takes the default; keep building meanwhile)
- [#13027](https://github.com/jalfern/retrogames/issues/13027) (lane qa,
  waiting-jon — folded from lane c's newer parked report)
- [#12841](https://github.com/jalfern/retrogames/issues/12841) (lane qa,
  waiting-jon — folded from lane c's newer parked report)

## Session hygiene

- Seat parity is the witness for any P2 law change: mirror-jam both sheets
  (`parity.mjs`) — crash counts and distance must stay identical; a
  divergence is a law fork, not tuning.
- Browser brake checks release gas first (g 0.16 > brake 0.06 — gas + brake
  together net positive) and wait grounded (air brake is ×0.3 by the
  player's own law); jump checks poll `air === true` — the old `|| d > 0`
  fallback was vacuous once the gate lifts.
- Harness waits are WORLD seconds (`__simSleep`/`__gameTime`), never
  setTimeout; CI Chrome is software-rendered (`?lite=1` at 640x426).
- Worktree `~/Dev/forge-worktrees/retrogames-forge-b-excitebike-2p`: clean,
  on `state/b-wrap` for this wrap; the next session re-detaches at
  origin/main. Dev server stopped with `scripts/devstop.sh` (port 5178).
  Scratch: `/tmp/forge/scratch/b/20270101-050715` (parity.mjs,
  start-contact.mjs, two-browser.mjs, brake-diag.mjs, two-smoke.mjs,
  pr-body.md).

## Depth

`DEPTH: lane=b work=#13139 peak=82319 compactions=11`
