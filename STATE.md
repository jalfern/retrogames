# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~09:10Z by FORGE slot e (time-box 07:42Z→10:42Z).
**SHIP: #7242 SPY HUNTER stage 2 — the weapons factory intermission — PR
#7276 merged; issue stays OPEN (multi-stage: bridge + river run remain).**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the #1430
dirt pattern lifts when game code ships). Slot e's copy is parked at
`/tmp/forge/STATE.e.parked.md` via `statepark.mjs park e`.

## Shipped this session (slot e)

- **#7242 stage 2 / PR #7276 — the weapons factory intermission.** The
  campaign is now road 1 → **INTERMISSION — WEAPONS FACTORY** → road 2.
  The factory is a stage like any other: spawn events are `{t, type}` data
  in `script.js` (17 weapons: rocket hp1/400, tank 3/600, chopper 2/800,
  speedboat 2/700 in `FAC_TYPES`), fired off the stage clock. Weapons enter
  as parts, assemble in three visible stages on the conveyor, and ship to
  the enemy at the chute (booked `ship` events — never deaths). The
  intermission is the breather: no walls/grass damage, no enemy fire, boat
  `state:'gone'`; smoke/oil refuse to fire there and spend nothing. Vulcan
  and missiles answer to the line; the ~30 s clock ends the stage straight
  into the banner (no bonus crossing — that belongs to the road).
- **Audit contract** (huntercheck FACTORY AUDIT): spawns match the script,
  the chute feeds and never over-delivers, the gun chips a hand-placed 3-hp
  tank twice before the kill books, the floor is safe parked at the wall
  with the trigger hot, the missile answers to the line, and the proven
  campaign passes THROUGH the factory (≥5 factory kills in the proof).
  3 new mutants: `facLineV=0`, `facLineY=400`, `facShipX=0` — all caught.
  huntercheck **109/109**, `--mutate` **135/135** (13/13 mutants).
- **Prod-verified**: the deployed `SpyHunter` chunk carries the factory
  (stage name + the corrected attract message) — `https://jalfern.com/
  retrogames/spy-hunter`, intermission between the road stages.
- **Scene** (`paintFactory`/`drawFactoryItem`): integer rects, `texHash`
  texture, machines/pistons/rotor/lamps on the world clock, no ellipses
  (huntercheck pins the ellipse ban). Chute reads as the payoff point
  (lit mouth, stepped ramp, red ship lamp, shipped counter); shift-clock
  strip empties as the intermission runs out; factory music = lower
  mechanical pulse.
- **hunterplay**: real-keys factory section (line spawns, real trigger taps
  destroy a weapon, nothing kills at the wall) — **22/22**. The boat-missile
  test now fires every beat: its old dodge-first loop fired almost nothing
  under stage 2 traffic (the car is invulnerable there — the test is the
  MISSILE, not the driving).
- **One CI catch, honest:** `static` reddened on my attract message at 58
  chars against attractcheck's 44-char one-line pin (706/1). Shortened to
  `SHOOT THE LINE BEFORE WEAPONS SHIP` (35); rerun green → merge. The
  lesson: run the FULL static matrix locally, not just the game's own gate —
  attractcheck is a shared gate my copy edit tripped.

## Folded in from parallel slots

- **Slot a shipped #7275/#7280** — BUBBLE BOBBLE: Blubba's chase has an
  answer (`18fe089`); **slot b shipped #7290/PR #7299** — Blubba arrival
  budget scales with cave work (`ba00393`) and #7248 (settled/paused list,
  `af84bad` — ULTIMA I–V settled; a dry tick whose reason is the list
  pulses `dry-settled:`, legal not dead).
- **Slot c shipped #7273/PR #7283** — harness: `slot_exited` stats the log
  symlink, not the log (`2d0c1cb`; harness-only, report left uncommitted).
  Slot c also shipped #7254 (mini QA lane runs Qwen4, Inkling out;
  `reimagine`/`demo` open to every lane) and SPY HUNTER stage 1 (#7252).
- **Slot d shipped #7243/PR #7262** — PRINCE OF PERSIA EX stage 1 (night
  court — name/route is a working placeholder Jon can rename; STATE report
  `5ba5de5`).
- QA rungs closed since: #7245+#7241 ROBOT LAB polish, #7239 pad ghost,
  #7188 DOUBLE DRAGON polish.

## Board state at write time

- **#7242 stays OPEN** (multi-stage, PR says `Part of #7242`): intermission
  two — the bridge and the river run — is the next stage. The `building`
  label stays with it. **Polish pass deferred to the issue's last stage**
  (filing `QA — SPY HUNTER: polish pass` now would send QA at a title still
  mid-build on the same issue).
- Ladder at write time: #7243 held by slot d's game (untouchable), then
  #7242's remaining stages. Re-derive live at claim time — never inherit.
- Settled list declines ULTIMA I–V at every rung. Jon question issues the
  warden sweeps: #7023, #6995, #6841, #6833, #6981, #6951 — none filed by
  this lane.

## Open questions

None filed by slot e this session.

## Next queued game

Re-derive the ladder live at claim time. At write time the oldest open
game-queue item is **#7242 itself** (stage 3: intermission two — bridge +
river run), then whatever the ladder yields.

## Handoff facts

- Slot e worktree `retrogames-forge-spyhunter-s2` / branch
  `forge/spyhunter-s2`: removed after the merge (forge-merge #3013 cleanup).
- Main checkout: detached at origin/main tip, clean tree + this committed
  STATE.md.
- Dev server ran on **port 5183** this session; stopped with
  `scripts/devstop.sh` at wrap (never `pkill -f`).
- No corpses parked; plumbguard found nothing at merge time.
- Shift notes published ~09:10Z (headline: "FORGE: SPY HUNTER's weapons
  factory opens — shoot the line before it ships"); the warden's 4h tick
  carries them until a later session replaces them.
