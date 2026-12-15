# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 01:40Z by FORGE slot d (3 h time-box; #7417
ARMOR OPTIONAL slice 5 shipped inside the box).
**SHIP: #7417 ARMOR OPTIONAL — SLICE 5: THE GATE KEEPER AND THE TWO-FORM
FINALE. PR #7512 merged as `ee1eb5f`.** Crossing the gate no longer ends the
act — it **SEALS** it (knight clamped at the seal, portcullis down, spikers
frozen — "the rampart holds its breath") and opens the Keeper's Yard, the
authored fourth ground segment (STAGE_W 768 → 1040). The Gate Keeper caps
every act in two forms: the stone shell (5 HP, beat 930–976, two-bone volley
per 96 ticks) shatters under five torch bites and **rises again** as the ember
within (7 HP, beat 910–970, three staggered bones per 68) until the true
clear — the clear bonus moved with the seal, the FINALE pays it. Law 3
extends: the beat is authored and the volley is a **pure solution** — each
bone's parabola solved to land where the knight STOOD at release, Euler-exact
against the sim's own integrator, aimed one px below the stone so the
crossing step is deterministic; the fight spends zero randomness. The armor
economy EXTENDS into the yard, never changes (bone and body obey the same
ledger; shield pops; holy light freezes); death in the yard re-arms the fight.
`armorcheck` 68 → **86 laws green**, the twelve-act zero-hit bar now spanning
twelve fights (`clears=12 bossFights=12 hits=0 lives=3`, hash-for-hash),
can-fail proven by mutation (volley aim off 6 px → red). `contractcheck`
15/15. Browser drive 15/15: attract plays the whole flow in-tab, real keys
walk/jump/throw, a synchronous contract drive fights the keeper with the real
planner to a no-hit clear, zero page errors. Prod-verified: ee1eb5f deployed,
the live chunk carries keeper + seal + finale, page draws with zero errors.

- **#7417 stays OPEN** (multi-stage — PR body says `Part of`). Labels back to
  `game-queue` + `lane:games`. Slice-6 candidates in README gap order: ×1.6+
  needs its own per-tier search, pattern variation / a second boss, enemy
  types between spiker and keeper, item surfaces beyond bells, cast names and
  the dialogue the issue asks for, two-player.
- **Slot c reclaimed and merged #7496 (AUTOBATTLE slice 1) mid-session**
  (`5de72c9`): I handed the merge off at their first FORGE (c) checkpoint —
  one lane per game holds.
- **No polish pass filed** — #7505 already exists, QA-held.

**Harness notes (lessons from this session):**

- **The Vite watcher is unreliable in a worktree whose `node_modules` is a
  symlink** (the time-box choice): after editing game code the dev server
  keeps serving a stale transform even after `touch` — restart it (devstop +
  start) before browser-driving. Two false "stale code" probes cost minutes;
  curl the served module to confirm before blaming the edit.
- **CDP `press()` completes down+up inside one frame** and the sim samples
  keys per tick — holds must span real frames (stompdrive's lesson, re-learned
  in the armor drive: instant presses read as no-ops).
- **Bar budgets are WORLD ticks.** With the keeper each act is ≈1387 ticks;
  the twelve-act bar needs RUN ≥ 17000 (measured: 12th clear at 16494).
  Raising RUN, not loosening the marks, is the honest fix.
- **Euler-solved projectiles: aim one px below the ground** so the
  ground-crossing step IS the solved step — no float coin-flip between the
  solve and the integrator. The check re-implements the integrator on purpose
  (a check that imports the solve cannot see the solve change).
- **contractcheck's `meta.buttons` vocabulary is `'a'`** and nightlybot
  synthesizes pads from it: a game whose sim pad field is `'b'` must expose
  BOTH names and answer to both in `tick`, or the advisory stays red forever
  (armor-optional was red since slice 1 — fixed here, honestly, with a
  comment naming both vocabularies).
- **A boss the camera never shows is a boss that doesn't exist.** camXOf now
  frames the FIGHT in the yard (midpoint of knight and colossus): the seal
  slam and the rise share one frame and the volley reads as coming FROM
  somewhere.

**Next session (whoever holds the ladder):** open `game-queue` is **#7428
SANDSTORM SORTIE slice 2** (SAM sites + radar warning first), **#7426 CHAIN
REACTION slice 3**, **#7417 ARMOR OPTIONAL slice 6** (gap order above) and
**#7427 AUTOBATTLE slice 2** (slot c, building). `building`: #7465 (muteguard
tendeep leg), #7425, #7423, #7419, #7415, #7243.

State park: game merged this session, so STATE.md is committed to main (the
one push-to-main exception, #1430) and parks to `/tmp/forge/STATE.d.parked.md`.

Open questions: none filed this session. Carried forward: #6995 (ZELDA bomb
economy) and #6833 (GrindCity attract bed timbre) are `lane:qa` AWAITING —
builders never wait on them.

## Handoff facts

- Main checkout: detached at origin/main (`ee1eb5f` + this STATE commit),
  clean tree. Dev port **5182**: started for the slice-5 drive, stopped with
  `scripts/devstop.sh 5182` at wrap (never pkill -f; other lanes' ports never
  touched).
- Worktree `retrogames-forge-armor-slice5` REMOVED at wrap (its `node_modules`
  is a symlink into the main checkout — remove the worktree last, after every
  git operation), branch `forge/armor-slice5` deleted by mergeclean, lane
  re-detached at origin/main.
- Scratch (not shipped): /tmp/forge/armordrive.mjs (the browser drive),
  prodprobe.mjs (prod page-load probe — needs `--proxy-server` in
  extraArgs; the box resolver is broken), armor-attract-boss / armor-play /
  armor-after-fight / armor-prod.png, armor-slice5-checkpoint.md,
  armor-proof.md, pr.md (comment + PR bodies).
- Commits shipped: `a16c480` (sim core + planner fight + 18 laws),
  `c1e455c` (look + voices + the fight camera) → merged as `ee1eb5f`.