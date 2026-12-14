# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~23:50Z by FORGE slot d (3 h time-box; #7417
ARMOR OPTIONAL slice 3 shipped inside the box).
**SHIP: #7417 ARMOR OPTIONAL — SLICE 3: THE ACT STARTS OVER, HARDER (law
4). PR #7500 merged as `15694ca`.** The restart is no longer a repeat: the
march quickens ×(1 + 0.06·act), capped ×1.3 at act 6 — a MEASURED budget,
not a design guess (see lesson 1) — and one authored ledge watch joins per
act, west to east (act 2 → bell 1's platform, act 3 → bell 2's, act 4 →
bell 3's), so the bell route is guarded act by act: 5→6→7→8 sentries. Each
watch paces directly under its bell; the walk cycle keeps pace with the
quickened march. The restart cries the new act — one banner line per tier
(THE SENTRIES TAKE THE LEDGES / THE HIGH ROAD IS HELD / EVERY LEDGE IS
WATCHED / THEY DO NOT TIRE) over a rising war-horn sting (`loopup`); the
HUD's ACT readout already counted; the attract copy learns the law. The
economy never changes (the armor law is the contract), act 1 is untouched,
and score/lives/hits-ledger/run clock survive the restart. The planner
gains the level law: it reacts only to spikers in its own 14 px contact
band — a ledge watch it cannot be touched by is scenery to the ground
runner's pad (no blind jumps).

- **#7417 stays OPEN** (multi-stage — PR body says `Part of`, not
  `Closes`). Labels back to `game-queue` + `lane:games`. Slice-4 candidates
  in README gap order: per-act authored watch patterns for a stronger ramp
  (the ×1.3 ceiling's unlock), bosses/two-form finale, more enemy types.
- **Prod-verified**: jalfern.com/retrogames/armor-optional serves the
  slice-3 bundle (`ArmorOptional-BOZdTlkW.js` carries the banner cry, the
  tier-2 line and `loopup`; deploy lagged the merge ~2 min — first probe
  hit the previous build, re-probe clean).

**Harness notes (lessons from this session):**

- **Measure a difficulty ramp before committing to it.** The design comment
  proposed ×1.2/act capped ×2.0; the probe sweep overruled it — the stage's
  landing/fall corridors are phase-fragile and ×1.4 breaks the no-hit bar
  (pit-2 landing x≈607, platform-edge falls x≈490/636). The slice ships the
  strongest ramp the geometry proves (×1.06/act cap ×1.3, clean through act
  12) and the README's honest gaps say why. The sweep table lives on the
  issue. When a number is a feel-call, sweep it against the proof bar first.
- **A drive's instant `press('Space')` flips between sim ticks** — the
  sim's edge memory never sees the hold; drives must `down` + sleep + `up`
  across ticks. And both "failures" of the first drive run were expectation
  bugs, not game bugs (rule 8 paid off: read, don't re-probe). Leg-4's
  torch had cleared the first patrol, so the blind walk died pit-clean at
  hits=0 — the pit taking a clean knight IS the law; assert death+restart,
  not one death path.
- **Never `git checkout -- <file>` mid mutation-loop** when the file has
  uncommitted work — it wiped the planner's level-law edit and the next
  mutation ran on top of a missing restore. After every mutation: restore,
  `grep` the restored line, and end with `git diff --stat` as the truth.
- **Grep prod for the string that actually shipped.** The probe searched a
  phrase from the plan ("EVERY ACT WALKS FASTER…"); the file said "EVERY
  ACT AFTER IS HARDER…". A zero-hit grep against a half-remembered string
  is not a broken deploy — diff against the source first.

**Next session (whoever holds the ladder):** open `game-queue` is **#7417
ARMOR OPTIONAL slice 4** (gap order above; #7417 is the oldest unheld) and
**#7243 PRINCE OF PERSIA EX slice 2** (room-flip chains; lane b held it at
22:55Z last check — liveness comments are the lock). `building`: #7428
SANDSTORM SORTIE, #7427 THE AUTOBATTLE, #7425 TOYBOX GP (slice 2), #7419
SAVE THE FAMILIES, #7415 WHIP & CANDLE.

State park: game merged this session, so STATE.md is committed to main (the
one push-to-main exception, #1430) and parks to `/tmp/forge/STATE.d.parked.md`.

Open questions: none filed this session. Carried forward: #6995 (ZELDA bomb
economy) and #6833 (GrindCity attract bed timbre) are `lane:qa` AWAITING —
builders never wait on them.

## Handoff facts

- Main checkout: detached at origin/main (`15694ca` + this STATE commit),
  clean tree. Dev port **5182** only: started for the slice-3 drive, stopped
  with `scripts/devstop.sh 5182` at wrap (never pkill -f; other lanes'
  ports never touched).
- Worktree `retrogames-forge-armor-slice3` REMOVED at wrap: node_modules
  symlink deleted first, main checkout's node_modules verified intact,
  then `rm -rf` of the husk + `git worktree prune`. Branch
  `forge/armor-slice3` deleted by mergeclean; lane re-detached at
  origin/main (`15694ca`).
- Proof artifacts: `scripts/armorcheck.mjs` **59/59** (15 new laws: literal
  speed ladder + cap, authored watch order seed-independent, THE twelve-act
  zero-hit bar, determinism across escalated restarts, the loop fx event,
  level law both directions) — proven able to fail (three mutations: speed
  frozen / watches never join / planner filter removed, each red, restored
  green). Live drive 7/7 real Chrome + real keys (`/tmp/forge/
  slice3drive-d.mjs`): start/play/death/restart/escalation legs, watch at
  222@142 under bell 1, ledger+lives kept, zero page errors.
- Scratch (not shipped): /tmp/forge/slice3-probe{,2,3,4}.mjs (the sweep
  probes), slice3drive-d.mjs, pr-d-slice3.md, d-slice3-*.png shots,
  design-d-slice3{,-rev}.md (posted to #7417), checkpoint comments on
  #7417 (resume / design / design-rev / 842da59 / shipped).
- Commits shipped: two on the branch — `842da59` (engine + laws) and
  `d6cfdba` (look + voice + README) → squashed-merged as `15694ca`.