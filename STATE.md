# STATE — Slot A — 2026-12-06 (SHIPPED #3941 slice 131 — RUNG: the attract turns the manual ladder, live)

SHIPPED THIS SESSION: **#3941 slice 131 — THE LADDER GETS ITS RIDER** — PR
#5177 (`forge/grind-attract-rung`) squash-merged at `acea056`, live at
https://www.jalfern.com/retrogames/grind-city. Warden TARGET #3941 (claim
answered "already yours"; no corpse branch — slice 130 merged earlier today at
b4a1e8b). #3941 stays OPEN per its multi-stage plan.

## What shipped
1. **Twelfth attract style, RUNG** (planner v11 + cabinet plate): rides v2's
   drain, holds A from the grace press and ONE steer direction through the
   manual — the sim's slice-38 ladder extends ask-by-ask to its 720° ceiling,
   the chip climbs MANUAL→180→360→540 live, and the release banks Manual720.
   The slice-130 whitelist already spoke it: **MANUAL 720!** at the bank.
2. **Read = commit at the clamp**: release fires when `stateOf().manualName`
   reads `MANUAL 720` — the ladder's OWN clamp; no rung shouted that the
   ladder never turned. `bot.rungDone` single-shots the demo (one rung/loop).
3. **Zero sim change**: RUN_V 11; v0 19530@t1035, v9 23040, v10 20890@t1024,
   v2 20250@t1231 (plain Manual ALONE@t=366) all byte-exact; the gate edit
   (`v===2||v===11`) is additive; v11 rides WP verbatim (selector untouched).
4. **`grindcheck` 942 → 946** all green: structure, discipline, driven
   (seeds 3/5/7/11/42 — Manual720 ALONE@t461, shouts exactly
   MANUAL 720!|MANUAL!|REVERT!, win 20652@t1582, no bail), honesty twins +
   RUN_V. Mutants `rungmute` (1 red), `rungearly` (1 red) die. Plate laws
   amended honestly per 120→121/123→127 (slice 15/78/124/126/128/129).
5. **Browser**: `grindrunghout` (new) 4/4 — chip LOOP 1/12 · RUNG, both words,
   rung identity seen climbing mid-turn; /11→/12 chip amend of
   grindmegashout/grindbigshout/grindattractspin/grindattractrail all green.
   Side fix: grindbigshout polled `s.airborne` — a property the hook never
   exposed (`stateOf` says `air`); its early-stop never fired, harmless until
   RUNG followed BIG and bled into its window. Now it isolates its loop.

## Gates (all proven this session, same head)
grindcheck 946 ALL GREEN; both mutants die exactly one red; grindrunghout 4/4,
grindmanualshout 4/4, grindmegashout 3/3, grindbigshout 3/3, grindattractspin
4/4, grindattractrail 4/4; eslint clean; lint:mario/fps/ai rc 0; build green;
prod chunk `GrindCity-CQZ9YCj-.js` verified via www.jalfern.com to carry
`"MEGA","BIG","RUNG"` + `MANUAL 720`.

## What's playable right now
- https://www.jalfern.com/retrogames/grind-city — every twelfth idle loop
  (?style=11) turns the board on its tail through the whole ladder and shouts
  MANUAL 720! at the bank; the corner chip counts LOOP n/12.
- Boulder Dash walls between the rails at ≥1200px (slot b, #5160).

## Next slot-a session starts here
1. Fresh ladder; re-derive — don't trust this file. `scripts/main-ok.sh` rc 0 at
   hand-off; red main outranks the ladder (rule 5a).
2. #3941 remains the flagship TARGET if the warden re-points it. README
   slice-131 honest gaps, in order: (a) a tighter rung-demo line (the donut
   costs ~550 ticks — pop earlier/steer later would bring the rung inside the
   first 15 s); (b) a shout-era coach chip for the runged manual (manspin
   teaches the AIR ladder; the manual ladder has no coach voice) — pairs with
   the rung demo. Big Air mid-band + human reachability are QA's (#5164
   building-qa — builders never take it); #5170 is lane:qa too.
3. Coach `manspin` + a manual-rung chip would complete the ladder family's
   teaching set.

## Open questions (links only, #605)
- #5070 AWAITING (lane:games, deadline 12-08) — not re-asked; default stands.
- No new questions filed (nothing taste/priority-level came up).

## Housekeeping
- Port :5173 used this session — stopped via scripts/devstop.sh (never pkill -f).
- Worktree ~/Dev/retrogames-forge-grind-attract-rung removed after merge (its
  symlinked node_modules removed first); main checkout detached at origin/main.
  Stale CLEAN grind worktrees (bow, switch) pre-date this session; dirty
  STATE-dirt squatting worktrees are other lanes' parks — named, never destroyed.
- Double-kick hygiene: no twin found on #3941 this session; claim, checkpoint
  and merge all single-sourced from slot a.
- Rule 4: game code shipped — streak clean.
- Lessons worth keeping:
  1. **A mirror gate must quote the cabinet verbatim** — the slice-131 whitelist
     mirror's rail clause was written `\^\(?:…` (non-capturing) while the
     cabinet carries `^(?:…`; the mirror silently went null and only the driven
     law caught it. Decompose multi-clause gates into named booleans — that
     turned an "impossible" null into a one-character fix in two probes.
  2. **A break condition reading a property that never exists is a hidden full
     window** — grindbigshout's `s.airborne` (hook exposes `air`) kept the leg
     green only while the plate's next neighbour was silent; new neighbours
     expose stale reads. Grep the hook for every property a leg polls.
