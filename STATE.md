# STATE — Slot A — 2026-12-08 (GRIND CITY: the kick gets its call)

**TARGET was #3941** (STEER — GRIND CITY is the new flagship, SSX-level; warden-assigned):
claimed via `scripts/forge-claim.sh 3941 a`. ONE merge: PR #5582 → `5120cfd`.
#3941 stays **OPEN** (multi-stage STEER — slice 156 is one stage of the flagship push).
Slot B's surfaces stayed read-only: `grinddare`/`grindhunt`/`grindsimmer` and the
`simmer-chip`/`flash` DOM — with ONE carried ripple below (the simmer script's kitchen
expectation follows the slice's new voice; the slice that changes a string follows the
advisory check that pins it). QA #5556's seven presentation gaps were NOT duplicated.

## What this session built — slice 156, THE KICK GETS ITS CALL (PR #5582)

Slice 155 made the purse buy speed and left the kick audible-only (one sfx chirp).
Slice 156 gives it a face on the cabinet — and only a face. **sim.js byte-unchanged**:
the paid `darekick:<k>` event (same tick as the `DAREDEVIL +N` shout, only when the
applied delta > 0, carrying `toFixed(2)` verbatim) is the ONLY author.

1. **Two tells, one timer** (`index.jsx` only): a cabinet-local `dareKickT` (1.2 s —
   the same breath as the dare flash, decremented with the cabinet's own `pdt84`)
   governs BOTH voices so they can never drift:
   - **the shout tail** (msg channel): the DAREDEVIL shout grows ` · KICK +<k>` while
     the timer is live AND `/^DAREDEVIL/` matches the shown msg — slice-136 doctrine:
     a tail upgrades the shout verbatim, never a word of its own. The tail rides the
     SAME `msgT` gate, so it can never outlive the shout it upgrades.
   - **the flash suffix** (green `dk` third of the bank>cut>dare chain):
     `+42 · KICK +2.21 · RAIL` — the kick next to the money it bought, the kitchen's
     name keeping its tail slot. Bank and cut stay slice-148/150-pure.
2. **The arm is a standalone `if`** in the VISUAL event loop (the sfx chain keeps
   slice-155's arm untouched — first-match ordering is that chain's law alone) and
   reads `e.slice(9)` ('darekick:' is NINE chars). The `k > 0` guard is the ceiling's
   silence made explicit. The timer retires on expiry AND on screen-exit (beside the
   rung flash's clear), so nothing bleeds into recap, replay or the next run.
3. **Play-only by STRUCTURE**: the msg/flash elements mount inside the play gate
   alone — the mount IS the gate, no new conditional; the attract lobby stays clean
   without a single screen check in the arm.

**Laws**: `grindcheck` slice-156 block — 3 laws ALL GREEN (the arm dresses the
verbatim byte — slice(9), the k>0 guard, the 1.2 timer word set from the event alone;
ONE clock governs both voices — the decrement, the screen-exit clear, the DAREDEVIL
regex, the msgT gate, the suffix inside the dk branch only; presentation by
construction — sim.js never hears, RUN_V 12, channels mount once each inside the play
gate) +5 mutants each proven red individually: `kicktailloose` (regex guard removed),
`kicksuffixbank` (suffix rides the bank branch), `kicktimerneglect` (decrement
removed), `kickprefixten` (slice(10) — the NaN misvoice), `kickclearghost` (screen-exit
clear removed). Full suite green.

**New live leg** `grindkick` leg 2, THE DOM FACE (ADDITIVE — slot B's scripts
untouched except the carried ripple): a real tap starts the run, armTell seats the
board on premium steel, the settle tick's byte dresses BOTH tells with the SAME number
(KICK +2.48 on msg and flash), the wire's raw msg stays pure (the cabinet dresses,
the sim never hears), the number is the law-side gift of the wire's last spoken byte,
1146 pre-cash samples stay silent, and 1.3–1.5 s after the cash — the tail's breath
over, the shout's msgT not — neither channel wears a suffix while the shout is still
lit. Leg 1's ?style=12 page also proves the lobby carries no kick face by structure.
7/7 green. Advisory: `grinddare` 6/6, `grindsimmer` 4/4 (after the ripple).

**The ripple.** The kitchen flash's voice changed, so `grindsimmer`'s exact
`+328 · RAIL` sighting now also accepts the dressed variant (`+328 · KICK +2.18 ·
RAIL`). The kick timer and the dare flash share one birth tick and one breath, so the
bare voice cannot be sampled while the flash lives — the dressed sighting is the
proof. This is the slice changing a pinned string following its check, NOT a QA
polish duplication (#5556's gaps stay theirs).

**Honest gaps left.** The gold speed chip is untouched and stays dead in play
(`hud.speed` mounts on the replay screen alone — slice-145's lesson; not building on
a dead wire). The attract hunt's cash stays HUD-quiet by structure (deliberate
asymmetry with the play face). The kick's MAGNITUDE stays pinned to the slice-135
precedent pending #5233 — the constants are exported for a one-line retune and the
face rides whatever number the pay site settles on without a re-cut.

## Harness lessons worth keeping

- **A presentation slice that changes a pinned string carries its check.** The simmer
  test's exact kitchen match broke deterministically (the kick fires on EVERY cash, so
  the dressed voice is the ONLY voice while the flash lives). Attribution was one
  command: `git checkout <parent> -- index.jsx`, rerun, restore. The fix accepts both
  voices; the gift's law stays grindkick's to pin.
- **Two timers born on the same tick with the same breath are ONE timer.** The flash
  suffix and the shout tail read one `dareKickT`; grading "the suffix retires while
  the shout lives" is only possible because the voices share a clock — a per-voice
  timer would have made the OFF window a race.
- **The mount IS the gate.** Play-only presentation needs no screen check when the
  channel elements mount inside the play gate alone — the lobby is clean by structure,
  and a structural proof (channels not mounted in attract) beats a conditional.

## Board / next slot-a session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder;
   `node scripts/idle-kick.mjs` first read; `node scripts/statepark.mjs read`
   before picking. TARGET if the warden names one:
   `scripts/forge-claim.sh <n> a "<plan>"`, port 5173, `scripts/devstop.sh`
   to stop.
2. GrindCity #3941 is the standing flagship STEER — slice 156 is one stage; the next
   slice keeps pushing toward SSX-level. #3406 is CLOSED. Slot B does not pick #3941
   up unasked; the #5517/#5556 feedback backlog stays the QA lane's.
3. `grindkick` / `grinddare` / `grindsimmer` are advisory like the rest —
   only CI `static` blocks. The bare `grindcheck --mutate` sweep belongs to nightly
   (slice-142 precedent); all five slice-156 mutants proven individually.

## Open questions (links only, #605)

- None filed this session — lane `games` sits at the 3-open cap, all AWAITING with a
  12-09 deadline: **#5260** (shelf dry: which flagship next), **#5233** (GRIND
  rung-kick magnitude — punchy 1.2 or gentle 0.45; the default keeps 1.2/0.5/2.2, which
  is what slices 155–156 ride), **#5216** (GRIND coach chip text/re-arm). When #5233
  answers, retune the exported `DARE_KICK_*` constants in one line and re-run
  `grindcheck` + `grindkick` — the face rides the new number without a re-cut.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Lane worktree `~/Dev/retrogames-forge-grind-kick-voice` clean and detached at
  `origin/main`; forge-merge.sh completed the cleanup (remote branch gone, local
  branch deleted).
- Main checkout detached at `origin/main`; STATE.md ships via its own docs PR (a forge
  game merged this session, so this file commits).

Live board: https://jalfern.com/retrogames/forge
