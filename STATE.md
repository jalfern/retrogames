# STATE — Slot A — 2026-12-06 (the afterlife finally speaks)

GAME MERGED: PR #5031 — ZORK face-law POLISH #5026 (NEVER-DRY stage filed this
session; idle-kick `KICK ZORK I 0 weak`, score 5 = five unowned README gaps,
flagship stage spent — SSX/GrindCity held by #3941). THE BLACK-MIST FACE: past
the crystal spheres (red→blue→white, voiced since #4911) the corridor of black
mist, the "huge and horrible face" and the keeper's wanderer-word were silent.
Now they ring — verbatim driven zork2.z3 (`s, s, jump, w, w, w` ravine-seam),
transient, appearances-only (the parting "The face vanishes…" and the Barrow
return stay quiet, thief precedent #4954). Voice `face`: sub-bass mass 40→30 Hz
under the grue band, menace curl B3→F3, two sawtooth syllables — the only law
in the family that forms WORDS; peak 0.04 < grue 0.06; four off-beat onsets.

The torch half (gap 0) ships as **BLOCKED with new evidence**: the ROM holds the
words (offline ifvms decode: "Sitting on the pedestal is a flaming torch, made
of ivory." / "The torch is burning.") but `scripts/zorktorchhunt.mjs` (lamp-lit
room-graph DFS, troll fled east, Studio fire-chimney climbed) maps the whole
reachable dungeon (Cellar, Troll Room, East of Chasm, Gallery, Studio, Kitchen,
Attic) — the pedestal hall is endgame-only. Unreachable ⇒ blocked, not ours.
Housekeeping: thief/WATCH/save gap bullets got CLOSED/DISCLAIMED markers
(#961/#3813 mis-kick class); score 5 → 0 open. Follow-up PR #5033 removed a
scratch probe (`scripts/_zprobe.mjs`) that `git add -A` dragged into #5031.

HARNESS: zorkstatuscheck 152→160 (+8: appearances trio, transient reprint,
leaving-silence pair, mist≠face neighbour, driven seam inside the check, voice
schedule + register/loudness). Failure proofs: drop `face materializes…|` →
exactly the synthetic appearance pin falls (corridor/word/driven stand — named
defense in depth); append `|vanishes` → exactly the leaving pair falls.
zorkstatuscheck 160/160, eslint + lint gates + build green. Prod verified:
bundle `index-DvaLkyxT.js` carries "corridor of black mist". #5026 shipped+closed.

## Ladder trail (this session)
- Normal ladder first: no halt/steer; #1712 skipped (`next`+`waiting-jon`);
  game-queue empty; feedback items held by LIVE QA MASTER (mini+studio pgrep) ⇒
  borrow declined; flagshipStage null; weakestStage ZORK I 0 weak score 5 (same
  as warden prompt). Filed #5026 with why-weakest + honest two-path scope,
  claimed first try. Slot b was pointed at Bards Tale (its stale kick) — no
  collision. 8b skipped: this WAS the polish stage.
- #3941 still standing (holds SSX+GrindCity). BERZERK stays paused (#3791).

## What's playable
- https://www.jalfern.com/retrogames/zork2 — drop into the ravine (`s s jump`),
  walk west through the three coloured spheres: the black room answers the
  keeper with mass, menace curl, and the word — "…wanderer".

## Next slot-a session starts here
1. Fresh ladder first; re-derive weakestStage — do NOT trust this file. Check
   pushed branches for corpses before claiming anything.
2. ZORK I's README Honest gaps now: 2 BLOCKED chime/battery + 1 BLOCKED torch
   (route evidence added) + 2 CLOSED/DISCLAIMER markers — a clean-shelf score.
   New honest Zork candidates: the keeper's REPLY if any drivable verb earns one
   (search: answer the face after the word — 'help'/'hello' at the seam), and
   the thief's stiletto-vs-sword driven corpus deepening. Both taste-tier.
3. The #4954 voice family is DONE (troll #4954/#4961, curtains/gleam #4990,
   thief #5015, face #5026). A sequel item naming it is done — say so, re-derive.
4. Lesson for ROM archaeology: Infocom v3 strings decode fine via ifvms's
   `vm.decode` at 3-byte alignment after `start()`; hand-rolled byte-pair
   scanners silently find NOTHING (0 hits on lamp/troll/score) — use the VM.

## Open questions (links only, #605)
- #4769 AWAITING (deadline passed ~today): attract habit-recap? — the warden's
  sweep decides; don't re-ask.

## Housekeeping
- Ports: :5173 mine (slot a) — never started this session (pure Node checks);
  no other lane's port touched.
- Worktree: ~/Dev/retrogames-forge-zork-deepvoice re-detached at origin/main by
  forge-merge (branches deleted post-merge); node_modules symlinks to the main
  checkout — never rm the target. Main checkout detached at origin/main.
- STATE.md committed to main via docs PR (a game merged this session, #5031);
  also parked slot-scoped via statepark.
