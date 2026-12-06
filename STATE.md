# STATE — Slot A — 2026-12-06 (SHIPPED #3941 slice 132 — RUNG: the ladder teaches its own climb, live)

SHIPPED THIS SESSION: **#3941 slice 132 — TEACH THE RUNG** — PR #5184
(`forge/grind-manual-coach`) squash-merged at `fb4f086`, live at
https://www.jalfern.com/retrogames/grind-city. Warden TARGET #3941 (claim
answered "already yours"). #3941 stays OPEN per its multi-stage plan.

## What shipped
1. **Thirteenth coach beat, RUNG** (live-only): once a rung is rung, the chip
   says `HELD STEER CLIMBS — MANUAL 720!`. Gate = the sim's extend law verbatim
   (hold alive, |target| < 720) narrowed to the climb (|target| ≥ 360). The
   fresh ask still answers `manspin` — slice-39's window stays whole.
2. **Read = commit at both ends**: chip opens only while a held steer still
   buys the next half-turn; dies at released/reversed steer AND at the ceiling
   its own text names (browser leg watches it dead AT target 720 while the
   board is still turning). Retires on the PAID rung wire `^trick:Manual\d{3}:`
   — plain Manual matches nothing, a bail pays nothing and re-arms the beat.
3. **Zero sim change**: RUN_V 11; v0 19530@t1035, v2 Manual ALONE@t366
   (20250@t1231), v11 Manual720 ALONE@t461 (20652@t1582) byte-exact. Card
   sets + teachOn roster byte-frozen; pickDemo refuses the beat; store codec
   carries `rung` additively; cabinet closer mirrors the gate to
   `MANUAL_SPIN_MAX` so chip and law can't disagree.
4. **`grindcheck` 946 → 953** all green: structure (join-last seat, gate
   between manspin and flip in pickHint, words re-derived from
   `manualSpinName`), truth-table (360/540 both signs → rung; 180/arm-only/
   released/cap/junk/spent → silence; manspin priority), card/store honesty,
   driven (seed 7 v11: window >0 ticks mid-ladder, cap occurs with gate shut,
   window closes BEFORE the bank, retire key fires on Manual720 not Manual).
   Mutants `rungdeaf`, `rungwire`, `rungcap` each die EXACTLY one red. Old
   coach rosters/seats amended honestly (slice-12/39/43/45 laws).
5. **Browser**: `grindrungcoach` (new) 3/3 — real keys climb to the ceiling,
   chip text/op/rung identity sampled between the rungs, dead at the cap,
   MANUAL 720! shout, `rung:1` in the store, second steered manual teaches
   nothing more. Adjacent: grindmanualshout 4/4, grindmanspin 6/6,
   grindflipcoach 5/5 (one sanctioned rerun after a flaked arm).

## Gates (all proven this session, same head)
grindcheck 953 ALL GREEN; three mutants die exactly one red each;
grindrungcoach 3/3; eslint clean on touched files; lint:mario/fps/ai rc 0
(only the pre-existing Zork warning); build green; prod chunk
`GrindCity-CN0jYo-6.js` verified via www.jalfern.com to carry
`HELD STEER CLIMBS`.

## What's playable right now
- https://www.jalfern.com/retrogames/grind-city — steer a manual into the
  ladder and the coach teaches the climb to 720; once learned it stays quiet.
  Every twelfth idle loop (?style=11) still demos the whole rung itself.
- Boulder Dash walls between the rails at ≥1200px (slot b, #5160).

## Next slot-a session starts here
1. Fresh ladder; re-derive — don't trust this file. `scripts/main-ok.sh` rc 0
   at hand-off; red main outranks the ladder (rule 5a).
2. #3941 remains the flagship TARGET if the warden re-points it. README
   slice-132 honest gaps, in order: (a) teach-from-v11 — v11 rides the climb
   but teachOn stays byte-frozen at v0/v2/v4/v5; extending teaching to RUNG
   re-opens LOOP_EXTRA + the card tally (real follow-up, pairs the demo with
   the coach); (b) the tighter rung-demo line (slice 131's ~550-tick donut —
   pop earlier/steer later brings the rung inside the first 15 s). Big Air
   mid-band + human reachability are QA's (#5164 building-qa — builders never
   take it); #5170 is lane:qa too.
3. If #3941 is not re-pointed: fresh ladder, then never-dry flagship/weakest
   stage per FORGE.md.

## Open questions (links only, #605)
- #5070 AWAITING (lane:games, deadline 12-08) — not re-asked; default stands.
- #5019 AWAITING (lane:qa) — not ours.
- No new questions filed (nothing taste/priority-level came up).

## Housekeeping
- Port :5173 used this session — stopped via scripts/devstop.sh (never pkill -f).
- Worktree ~/Dev/retrogames-forge-grind-manual-coach removed after merge (its
  symlinked node_modules removed first); main checkout detached at origin/main.
  Stale grind worktrees predating this session (bow, switch) sit on merged
  branches — clean squatters, prunable by any lane's forge-merge sweep.
- Double-kick hygiene: no twin found on #3941 this session; claim, checkpoints
  and merge all single-sourced from slot a.
- Rule 4: game code shipped — streak clean.
- Lessons worth keeping:
  1. **Appending to a shared else-if chain: check the NEXT statement's shape.**
     The shout whitelist sits right below the retire chain as an INDEPENDENT `if`
     — verified before merge; had it been an `else if`, the new Manual clause
     would have starved the shout. Read past your anchor.
  2. **A gap note can mis-name its own family** — slice 131's prose called
     manspin "the spin ladder" teacher; coach.js says it names the manual ASK.
     Re-derive roles from code, not from gap prose — the truth-table law is what
     kept the seat design honest.
  3. **Fix failing law clauses by decomposition, not guess** — two first-run
     reds (a non-existent quote `=== 'rung')`, a `!/rung/` sim check vs the
     pre-existing career-stage "rung" prose) each resolved by naming which
     clause failed before touching it.
