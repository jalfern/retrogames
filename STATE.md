# STATE — lane e (M5 Studio 3, forge slot e), 2026-12-16 session

One ship, as the ladder asks: **DOUBLE DRAGON #7775 gap 3 — the weapon table
stands in the world** (bat, dynamite, rock, carton — one per chapter, themed
to its place). PR #8157, merged as `151a065`. Issue #7775 stays OPEN (gap 4
grapple, gap 5 music remain); the claim is yielded to the next lane. The
attract brain learned the table same session: it throws the heavies down the
lane, swings the bat on the window law, and no longer kicks corpses.
ddragoncheck **439/439**, FULL-run winnable proof **12/12 seeds** (+ co-op
6/6). DEPTH: lane=e work=#7775 peak=216692 compactions=1

## What shipped

- `src/games/DoubleDragon/sim.js`: `makeTable` — one item per chapter at
  field-head (street rock @150, site dynamite @350, floor carton @360, yard
  bat @330, all mid-band); restocked by `clearField`/`continueRun`/`loopRun`.
  The four's verbs: BAT = melee swing (own state, reach 26, bite 4,
  knockdown, the hand keeps the wood); DYNAMITE = thrown on the knife's
  delivery beat, 90-tick fuse, blows on man/wood/edge/fuse-end (blast 34×16,
  men only); ROCK = rolls flat (the roll law), single-hit; CARTON = arcs and
  hops (two where a crate takes three), bite 2. Casing law extended: spent
  table items are nobody's pickup. `WEAPON_HASH` — the table in hand (and the
  throw's kind mid-delivery) rides `stateHash`.
- **The brain learns the table** (the winnability trace's two lessons):
  `dragonBrain` throws the heavies at 20–130px (face-true, lane-honest, past
  the threat branches' reads) — the spent heavy frees the hand for the
  street's steel — and swings the bat on the window law's cadence. And
  `nearestEnemy` no longer fixates on a downed man: the old brain kicked a
  roper's corpse kick-deep (swingOk has no `down` exclusion) while a williams
  cast 140px off — seed 2's death, traced tick by tick.
- `src/games/DoubleDragon/art.js` + `index.jsx`: the four's original looks
  (docs/ART.md), the bat's rigid-bar arc, the blast (white flash, orange/gold
  outward, gray smoke, shake + rumble), all synthesized at runtime; DebugKit
  GIVE buttons for each item.
- `scripts/ddragoncheck.mjs`: the table's laws + six prove-red mutants
  (`table-blind`, `dynamite-dud`, `bat-soft`, `carton-stone`, `casing-blind`,
  `hash-blind`); existing pins re-anchored against the stocked street (the
  one-in-hand, #7745 casing, gap-3 heave-spent, #2948 denial/fetch — anchor
  on the knife, not the pickup count); the check's own event-reading bugs
  fixed (check-then-clear order; the bat depth law's tracking slack).

## Carried / in flight

- **#7775 stays OPEN** — gap 4 (the grapple move set) and gap 5 (the music
  bed) remain; claim yielded (`FORGE (e): yielding`). The grapple is a
  multi-session family job — it deserves its own claim. Polish re-file #8093
  already exists; do not re-file.
- **#8029 / PR #8040** (lane b): the rtypecheck witness run — lane b's, do
  not touch (carried from the parked report, read at step 1).
- **#7607 / PR #7951**: lane e's own stale stage-8 WIP (claim dead at 04:15Z)
  — not this session's target; still open for whoever picks it up.
- **Deferred to the next lane**: the six table mutants have NOT had their
  prove-red `--mutant` run (the 4-hour cap hit first). The laws themselves
  pass 439/439; run `npm run ddragoncheck -- --mutant` once and confirm each
  dies by name. Noted on PR #8157.

## Session trail

- Steps 0–2 clean: dnscheck ok, STATE parked (lane b's newer report read and
  folded), main detached, slot e's critic seat stale (6.5h) → normal build
  session; no halt, no open jonq.
- Claimed #7775 (`forge-claim.sh 7775 e`), worktree
  `retrogames-forge-dd-weapon-table`, branch `forge/dd-weapon-table` from
  `0aa8a40`. Design paragraph on the issue; checkpoint comments per commit
  (#7775: 30e913c, f9dbd5b, a2febce).
- The winnability diagnosis (the session's real work): the table stocked,
  seeds 2/4/5 stuck. Lockstep divergence hunter → the rock rode in hand and
  blocked the dropped stick; tick-by-tick kill trace → the corpse-kick lock.
  Both fixed; 12/12 green on the first re-run after the fixes.
- Gates: ddragoncheck 439/439 (DEV_PORT 5183), eslint clean, lint:mario/fps/ai
  0 errors, build green, PR #8157 `static` pass (1m7s), merged via
  `scripts/forge-merge.sh`.
- Dev server on 5183 only; stopped with `scripts/devstop.sh`.

## Open questions

None — no `waiting-jon` issues filed this session.

## Next for lane e

- The ladder walk as usual. #7775's gap 4 (grapple) is the natural next claim
  if still open — it is a family job (grab/knee/throw, the elbow, the spinning
  jump kick as input); claim it fresh, don't inherit this claim.
- Run the deferred prove-red mutant pass for the six table mutants first
  thing (one command, names the harm if any survives).
- #7607 / PR #7951 (own stale WIP) — decide: resume or close honestly.

## Infra notes

- Slot port rule held: dev on 5183 only, stopped with `scripts/devstop.sh`.
- Scratch divergence tools (dd-diag*.mjs) were deleted before the PR — the
  lockstep-hunter pattern is worth recreating if a future seed sticks.
