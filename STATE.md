# STATE — Slot A — 2026-12-06 (SHIPPED #3941 slice 133 — RUNG teaches from the plate, live)

SHIPPED THIS SESSION: **#3941 slice 133 — TEACH FROM THE PLATE** — PR #5196
(`forge/grind-teach-v11`) squash-merged at `a81199a`, live at
https://www.jalfern.com/retrogames/grind-city. Warden TARGET #3941 (claim
answered "already yours"). #3941 stays OPEN per its multi-stage plan.

## What shipped
1. **The RUNG loop teaches its own climb** (attract): `teachOn` gains
   `attractV === 11` at BOTH sites (chip gate + world-clock block — lit/floor/
   mercy must ride world seconds), and `LOOP_EXTRA` grows `11: ['rung']` join-
   last. v11 rides v2's drain + WP legs (pump/pop/grab/push real) AND the
   ladder, so the promise is exact. A visitor who touches nothing learns the
   climb where it is performed.
2. **The pick law** (the load-bearing choice): slice-132's rung gate sits below
   manspin's; manspin is live-only, so priority would starve the lesson on the
   plate forever. `pickDemo` now stands an honest climb as manspin's
   demonstration FOR THE PICK (`extra ∋ rung ⇒ f.manspin=1`). `pickHint`
   untouched — slice-132's truth table stands verbatim.
3. **Paid-wire retire on the plate**: the rung wire became
   `markBeat('rung'); demoMark('rung')` (each self-gates its mode — store and
   visit mask never cross); the demo chip got a mirror closer identical to the
   live one, down to the sim's `MANUAL_SPIN_MAX`. Card stays seven words —
   RUNG is a chip, not a word.
4. **Zero sim change**: RUN_V 11; v0 19530@t1035, v2 Manual ALONE@t366
   (20250@t1231), v11 Manual720 ALONE@t461 (20652@t1582) byte-exact; planner
   untouched AND now pinned coach-blind.
5. **`grindcheck` 953 → 957** all green: structure (roster v11 exactly twice,
   key joins last, mirror closers spelled identically), pick truth-table
   (fresh-climb rung at 360/540 both signs; 180/cap/released/junk/spent
   silent; v2's extra and empty extra refuse; pump still rides v11), wire+card
   honesty + solitude, driven seed 7 mirrored tick-for-tick (window mid-ladder,
   cap dead, closes before the bank, second-loop answers exactly what the mask
   law says: re-arm while unreadable, quiet once read). Old pins amended
   honestly (slice-14/15/30 promise law fifth verb; slice-132 "no loop promises
   it" rewritten — v2-refusal clause stands; rungwire re-keyed to the braced
   pair). Mutants `rungteach`/`rungmask`/`rungpend` each die EXACTLY one red.
6. **Browser**: `grindrungteach` (new) 4/4 FIRST pass — keys untouched on
   `?seed=7&style=11`: LOOP 1/12 · RUNG, chip up mid-climb naming 360/540,
   dead at 720, MANUAL 720! shout, `demo.seen.rung` set, store silent,
   manspin never speaks on the plate. Adjacent: grindrungcoach 3/3,
   grindrunghout 4/4, grindmanualshout 4/4, grindmanspin 6/6, grindflipcoach
   5/5 (one sanctioned rerun of the known-flaky arms).

## Gates (all proven this session, same head)
grindcheck 957 ALL GREEN; three new mutants die exactly one red each + six
older rung/teach mutants re-proven; grindrungteach 4/4; eslint clean on
touched files; lint:mario/fps/ai rc 0 (only the pre-existing Zork warning);
build green; prod chunk `GrindCity-CLpDSkbH.js` verified via www.jalfern.com
to carry `11:["rung"]`.

## What's playable right now
- https://www.jalfern.com/retrogames/grind-city — idle and the twelfth loop
  teaches the ladder climb mid-climb; `?style=11` jumps straight to it. Once
  the loop banks its rung the lesson retires for the visit.
- Boulder Dash walls between the rails at ≥1200px (slot b, #5160).

## Next slot-a session starts here
1. Fresh ladder; re-derive — don't trust this file. `scripts/main-ok.sh` rc 0
   at hand-off; red main outranks the ladder (rule 5a).
2. #3941 remains the flagship TARGET if the warden re-points it. README
   slice-133 honest gaps, in order: (a) the tighter rung-demo line (slice 131's
   ~550-tick donut — pop earlier/steer later brings the rung inside the first
   15 s); (b) the climb window (~54 t) sits just under the chip's 1.03 s text
   floor, so the owed-beat mask re-arms the lesson every visit — shortening the
   text or widening the climb is a small taste call (candidates for jonq);
   human reachability of the ceiling + Big Air mid-band are QA's (#5164 —
   builders never take it); #5170 is lane:qa too.
3. If #3941 is not re-pointed: fresh ladder, then never-dry flagship/weakest
   stage per FORGE.md.

## Open questions (links only, #605)
- #5070 AWAITING (lane:games, deadline 12-08) — not re-asked; default stands.
- #5019 AWAITING (lane:qa) — not ours.
- No new questions filed (nothing taste/priority-level was blocking; the
  text-floor re-arm note above is a candidate if a future slice wants it).

## Housekeeping
- Port :5173 used this session — stopped via scripts/devstop.sh (never pkill -f).
- Worktree ~/Dev/retrogames-forge-grind-teach-v11 removed after merge (its
  symlinked node_modules removed first); main checkout detached at origin/main.
  forge/grind-teach-v11 remote branch deleted by the merge cleanup.
- Double-kick hygiene: no twin found on #3941 this session; claim, checkpoints
  and merge all single-sourced from slot a.
- Rule 4: game code shipped — streak clean.
- Lessons worth keeping:
  1. **A mutant's home is the ONE leg that consumes its mutation.** rungmask
     initially died twice (truth-table + driven both read the mutated coach);
     give mutant instances to exactly one leg, keep the rest on the clean module.
  2. **Regex amendments get bisected, not re-guessed** — a missing `\)` in the
     markBeat wire pin failed only at the full-shape regex; incremental
     sub-regex probing found it in one pass (rule 8's "name which clause
     failed").
  3. **A parked foreign STATE is a lead, not noise** — slot b's park named its
     shipped rail-w law; keeping #5170 out of the builder ladder this session
     came from reading it.
