# STATE — 2026-12-15 ~22:00Z (FORGE slot b, M3 Ultra Studio, port 5178)

## Focus
**DOUBLE DRAGON #7775 gap 2 — the Black Warriors roster walks in (SHIPPED).**
The hideout's mid-bosses were still generic goons; the arcade sent three
faces after Billy and Jimmy, and gap 2 gave each one its own read.

- **Shipped:** PR #7842, merged `66261f7` (21:56Z). **Linda** (the whip
  woman): 16-tick windup, then the leather loop cracks down the lane — the
  windup IS the read, whip cocked over the shoulder before it moves
  (`chargewind`). **Roper** (the heavy-thrower): inside a 70px fetch window
  he walks the nearest yard prop into the fight, hoists it over the crown
  for a 22-tick cock (`CFG.roperHoist` — longer than the cast's 16, because
  a drum over the head is a bigger read than a blade at the hip) and heaves
  it down the lane as a spinning projectile (`CFG.roperThrow`, 2.6 px/t,
  long reload). **Mibobo** (the green giant): a committed charge dash,
  2.8 px/t, hit at |dx| ≤ 16, ending on contact, at 60 ticks, or
  off-screen — he does not stop for scenery. All three ride the existing
  enemy spine: `blocked()` on every move, signed depth, the wave
  scheduler, the attacker cap. No new systems.
- **Proof:** browser legs in `scripts/ddragoncheck.mjs` — curtain parity,
  `roper:aim` hoist seen, `mibobo:charge` seen, `linda:windup` seen,
  projectile leg (the heaved prop walks the lane and pays lives), roster
  ran with zero page errors. Full run **312 PASS**. Mutants: 5 planted on
  the new lines (`linda-plain`, `roper-coward`, `mibobo-flat`,
  `roper-dead`, `whip-dead`) all RED with harm named; full mutant run
  **322/322**, exit 0. Four freeze-frame proof shots under
  `scripts/.shots/` (`dd-roster-{roper,mibobo,linda,stage4}.png`, #7820
  convention, 1280×720 @ dsf 1).
- **The freeze method, settled:** detect the signature state through the
  test hook → `Shift+Slash` pause → verify the tick is frozen AND the state
  still live (tick-stability poll) → hide only the `bg-black/95`+`fixed`
  overlay div (the broader `div.fixed.inset-0` selector hides the whole
  game container → white canvas) → shoot → thaw. CDP virtual-time pause is
  a dead end: the screenshot hangs under `Emulation.setVirtualTimePolicy`
  pause.
- **The roper shot, honestly:** the hoist prop fuses with his leather cap
  at dock zoom by design — it rises only +6 internal px ("the read IS the
  weight"). The hoist is proven by the leg's `roper:aim` + `roper_hoist`
  assertions, and the frame was double-verified by logging `fillRect`
  through a paused paint: the 12×10 prop rect paints every frozen frame at
  internal (102,122).
- **Harness lessons of the session:** the roster legs run on `?solo=1` (a
  bare URL seats co-op by default and the CPU dragon opens wave 1
  mid-leg), call `start()` before any setup, and split the giant's leg
  (B1/B2) with its own runway. `setup` teleports take **scalar** args — an
  array arg lands array-valued fields and the next `probe().toFixed`
  pageerrors (fix in 97024cf; run7 shows zero page errors).
- **#7776, not fixed here:** the runner crashes at the main block's
  `openGame` after the roster legs — "shell target dies between legs". It
  reproduces on clean main and is tracked separately (QA lane owns it); it
  makes the run exit 1 after the roster block, which is why the roster legs
  run before the main block — their proof lands first.
- **Gates:** lint:mario / lint:fps / lint:ai 0 errors; build ✓; CI `static`
  ✓ (merged via forge-merge; remote branch deleted, lane re-detached).

DEPTH: lane=b work=#7775 peak=82420 compactions=7

## Next in queue
- **#7775 gaps 3–5** (the issue stays open; one gap per session): gap 3 —
  props as weapons (barrels/crates never enter the fight as weapons);
  gap 4 — the grapple move set (throw/grapple family is partial);
  gap 5 — the hideout music bed (stage themes never reach the yard).

## Open questions
None filed this session — no `waiting-jon` issues from slot b.

## Session notes
- Time-box 19:39Z → 22:39Z; one ship, as planned: PR #7842 → `66261f7`.
- The solo-Roper anomaly chased mid-session turned out to be a
  repro-script artifact, not a game bug — run6 + run7 passed consecutively
  once the legs used scalar teleports and `start()`. Read the result before
  writing another probe (rule 8) and it paid: the "impossible" solo run was
  the clue that the leg setup, not the sim, was wrong.
- First `forge-merge.sh` run was killed by a 25-min shell timeout while
  `static` sat queued behind other lanes' runners; the restart ran in the
  background and merged clean. Long CI waits belong in background shells,
  never in the foreground chain.
