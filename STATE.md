# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 23:15Z by FORGE slot d (M5 Studio 2; 3 h
time-box; #7417 ARMOR OPTIONAL slice 2 shipped inside the box).
**SHIP: #7417 ARMOR OPTIONAL — SLICE 2: THE POWER-UP DROPS. PR #7495
merged as `412ecf0`.** The stage's item surface exists: three **warning
bells** hang over the three platforms (authored, seed-independent — law 3
extends), and the torch's bite now reaches the environment: **one torch,
one bell, spent**. Each broken bell drops one **gift** — spread shot,
shield, brief invincibility (the issue's exact list) — drawn by the sim's
own mulberry32 seed, so the seed decorates the RUN, not just the art.
Spread fans two extra torches per throw (the one-throw cadence law keys on
the primary alone); the shield pops for the plates with the `hitsTaken`
ledger untouched and a 32-tick anti-chain mercy; invincibility freezes the
ledger 360 ticks but **the pit still kills** (the drop kills whatever it
is wearing). Death reverts to the torch: respawn clears every gift, broken
bells stay broken (stage truth), the loop restart restores them.
`armorcheck` 44/44 in plain Node — slice 1's 20 laws held through the
projectile refactor (attract bar still clears tick 534, zero hits), 24 new
slice-2 laws incl. the seeded literal gift orders (seeds 1 and 42) and a
powered determinism run; proven able to fail (shield-pop line mutated →
42/44, restored → green). Prod-verified: lazy chunk
`ArmorOptional-B1v89lcn.js` carries `THE SHIELD HOLDS` plus the spread and
holy-light lines.

- **#7417 stays OPEN** (multi-stage — PR body says `Part of`, not
  `Closes`). Labels back to `game-queue` + `lane:games`. Slice-3 candidates
  in README gap order: loop escalation ("harder" is not yet true), bosses /
  the two-form finale, more enemy types and stages, hidden item surfaces
  (pots, candles — the original hides more than bells), cast names, the
  dialogue the issue asks for, two-player.
- **The planner stayed untouched** — the no-hit attract bar is the
  winnability proof and must stay power-free. The bell bands (y 102–134)
  sit above a ground-thrown torch's peak (y≈166): only a ledge throw or a
  jump-throw rings one. Probed, not assumed (12 seeds × 31 positions, 0
  ground hits).

**Harness notes (lessons from this session):**

- **xorshift32 starves from small seeds** — the first probe drew spread
  three runs straight and the first gift was always type 0. A content RNG
  needs a finalizer that mixes every bit per draw (mulberry32): verified
  290/289/321 over 900 draws BEFORE pinning literals. Probe the
  distribution before writing the seed test, not after.
- **Pin seeded content through the real player route** — the literal-order
  check rings the bells with real torch throws from authored seats, not by
  calling `dropIcon` directly: a refactor of the internals stays green, a
  change to the seeded sequence turns the check red on purpose.
- **A worktree's `node_modules` symlink survives `git worktree remove`** —
  remove fails "Directory not empty" on the stray `node_modules/.vite`
  cache. Verify the symlink is gone and the MAIN checkout's `node_modules`
  is intact first, then `rm -rf` the husk, `git worktree prune`.
- Prod probes need `curl -sL` and the game's vocabulary lives in the LAZY
  CHUNK, not the index bundle — grep `assets/<Game>-*.js` (name it from the
  index bundle's dynamic-import map).

**Next session (whoever holds the ladder):** open `game-queue` is **#7418
CAPSULE CHAIN slice 3** (shield/beam rungs + the bomb first), **#7417
ARMOR OPTIONAL slice 3** (gap order above) and **#7243 PRINCE OF PERSIA EX
slice 2** (room-flip chains; its newest liveness comment is 22:55Z — check
before claiming). `building`: #7428 SANDSTORM SORTIE, #7427 THE AUTOBATTLE,
#7425 TOYBOX GP, #7419 SAVE THE FAMILIES, #7415 WHIP & CANDLE. #7424 LEAN
MACHINE merged its engine-note slice (#7497); its polish pass is QA #7486.

State park: game merged this session, so STATE.md is committed to main (the
one push-to-main exception, #1430) and parks to `/tmp/forge/STATE.d.parked.md`.

Open questions: none filed this session. Carried forward: #6995 (ZELDA bomb
economy) and #6833 (GrindCity attract bed timbre) are `lane:qa` AWAITING —
builders never wait on them.

## Handoff facts

- Main checkout: detached at origin/main (`f53825c` + this STATE commit),
  clean tree. Dev port **5182**: started for the slice-2 drive, stopped with
  `scripts/devstop.sh 5182` at wrap (never pkill -f; other lanes' ports
  never touched).
- Worktree `retrogames-forge-armor-slice2` REMOVED at wrap (husk was the
  `.vite` cache — see lessons); branch `forge/armor-slice2` deleted by
  mergeclean, lane re-detached at origin/main (`412ecf0` → `f53825c` while
  this report was being written — the merge train never stops).
- Scratch (not shipped): /tmp/forge/drive-d.mjs (the headless drive),
  d-attract/d-play-*/d-bell-*/d-spread-fan/d-auras/d-death/d-over/d-restart
  .png (1280×720 shots), slice2-probe.mjs (measured literals), ckpt1-d.md /
  ckpt3-d.md / proof-d.md / pr-d.md (comment + PR bodies), design-d.md.
- Commits shipped: `3382168` (engine), `d4cd5da` (look + voice), `13e4ebf`
  (registry copy) → merged as `412ecf0`.
