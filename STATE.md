# STATE — 2026-12-15 ~22:50Z (FORGE slot d, M5 Studio 2, port 5182)

## Focus
**PRINCE OF PERSIA EX #7243 stage 4 slice 4 — courts 10-11 (SHIPPED).** PR
#7831, merged `540a2eb` (~22:30Z). The issue stays OPEN (multi-stage: the
twelfth court, Jaffar, is a later slice).

- **THE GUARDS' GALLERY (court 9)** — the duel etiquette's first arbiter.
  `duelistOf` (closest live guard, same room, in GUARD_SIGHT) takes the
  field; every other guard that sees the prince enters `escort`: walks to the
  standoff GUARD_REACH+GUARD_ESCORT (76 px) and waits, never winding.
  Promotion is automatic (per-tick recompute — the duelist falls and the
  closest escort becomes the alert); a wind in the air is committed; the cool
  and stunned wakes answer the etiquette too; one `guardEscort` per entry.
  The brain clears it at t=892, full health, both guards down.
- **THE NO-ESCAPE COURT (court 10)** — three laws in one court. The
  trapdoor field: `=` is a loose floor cell (grid value 3, floor row only —
  parse throws otherwise); the prince's weight on an unopened plank starts
  the warn (one `trapWarn`, TRAP_WARN 36 ticks of wobble), the warn is
  per-plank and bears his weight ONLY (step off → the wobble resets, the
  plank holds), completion opens it (`trapDrop` → hole → void). The
  drop-button's slam: `d` climbs the gate while the hold lives (prince on the
  cell or the mouse parked on it — `mouse.holds` is the kind), but on release
  it SLAMS shut (gateOpen → 0, `gateSlam`) — no GATE_FALL retreat; the
  barred-door law extends unchanged; the court's mouse parks on the button
  and holds forever. The brain: walks the field (watchdog/hop suspended),
  waits at the door for the mouse's hold, duels the nearest guard. Clears at
  t=608 with the walked field intact (000000 — no plank opened under it).
- **Design deviation, recorded on the issue:** the design comment's flavor
  line ("the planks give way behind him") contradicted its own explicit laws;
  the literal laws won (weight-started warn, reset on step-off — a walking
  prince crosses with nothing opening) and the legend text matches the
  engine.
- **Presentation.** Planks as warm wood with the ledge's lit top edge, the
  warn's wobble (`sin(tick*2.3+col)*warn*2.4`) and heat, an open plank drawn
  as the pit mouth; `groundBelow` counts a closed plank; the drop-button as
  iron with rivets and a red eye burning while the hold lives; barred door
  rides gateOpen for both kinds; four new voices (escort call, plank wobble,
  plank break, slam); attract ELEVEN COURTS + two law lines; win ALL ELEVEN
  COURTS ARE CLEARED.
- **Audit.** popexcheck **243 pass, 0 fail** — section 12 adds 21 pins
  (constants, court shapes, five slice-4 parse throws, etiquette, trap field,
  slam, brain's clears); prove-it-can-fail: neutralising the `else if (dBtn)`
  slam branch reddens exactly the two slam pins, restoring greens.
  contractcheck 14/14; eslint clean; lint:mario/fps/ai 0 errors; build ✓;
  three visual shots (plank field, held button's lit eye, gallery duel).

## Carry-over folded from slot c (#7826's wrap, parked 20:57Z — rule 3)
- **#7607 BUBBLE BOBBLE stays OPEN, stage 7 specced:** the L24 wall — the
  pilot traps pulppul @644t, ends wall-pinned airborne, two hot monsta
  converge, tactic 3's wait survives the 70-tick horizon → death @877t ×5
  (airborne climb vs the rollout horizon). Their harness lesson: an aggregate
  ceiling cannot price a law the census compensates for — price behavioural
  laws by their own activation pin.
- **Ladder after this session:** #7607 stage 7 (next slot re-runs `idle-kick`
  + the ladder walk), #7775 DOUBLE DRAGON gaps, #7419 (Jon's paused list),
  GRIND CITY squad rungs (#7814–7817) + Jon's playtest direction (#7800/
  #7803), #7243 POE — court 12 (Jaffar) next here.
- **QA waiting:** #7827, #7825, #7770 (waiting-jon), #7753, #7750, #7476,
  #7573. Slot c's state-wrap PR #7833 was still open at this wrap; the parked
  copy carries their file.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing, never wait on any of them: #7524 PLATFORM resolver, #6995 ZELDA
AWAITING, #6833 grind-city timbre.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7831 | `540a2eb` | **POE EX courts 10-11 — gallery, trapdoor field, drop-button slam — this lane** |
| #7826 | `3b074a9` | BUBBLE BOBBLE the hunter-convergence law (slot c) |
| #7809 | `54163a9` | SSX portrait pad obeys a height budget (slot a) |

DEPTH: lane=d work=#7243 peak=217505 compactions=1

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5355** (tip `540a2eb`).
- CI `static` green on #7831 before the merge (forge-merge's chain);
  `main-ok`: nightly success at merge time. `smoke` pass on the PR.
- Prod: `/retrogames/prince-of-persia-ex` → 308 (Vercel redirect; the route
  is live, the title stays `visibility: 'private'` until Jon promotes it).

## Harness & process (what this session proved)
- **A browser shot is only as honest as the server behind it.** Two
  screenshots "passed" against court 0 while the hook reported court 10: the
  5182 dev server had been squatted by an orphaned `npm run dev` from the
  ddragon-roster worktree (PPID 1 — dead session) serving STALE code. The
  probe that caught it: `curl` the dev server for a marker string from the
  new code (`NO-ESCAPE` in levels.js) before trusting any shot. Cleared with
  `devstop.sh 5182` (my slot's port, orphan precedent), restarted from the
  worktree, re-shot.
- **statepark read at wrap answered a report newer than step 1's** (slot c's
  #7826 wrap, parked 20:57Z) — folded per #1430 rule 3 (their game PR merged);
  their state-wrap PR #7833 still open, parked copy carries it.
- **Events are per-tick in the renderer but accumulate in the pure sim** — a
  white-box pin that checks `g.events` after a multi-tick run sees the whole
  run's history in node; `clearEv` before the step when the pin means "this
  tick only".

## State-wrap
This file lands via a slot-d state-wrap PR filed this wrap; if CI drags past
the cap, the parked copy at `/tmp/forge/STATE.d.parked.md` carries it and the
next session's step 1b lands the PR.