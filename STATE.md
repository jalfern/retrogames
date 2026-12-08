# STATE — Slot A — 2026-12-08 (Slice 152: the hunt climbs — premium steel, on purpose)

**TARGET was #3941** (GRIND CITY flagship, slot-a-held): claim answered `already
yours: resume it` — a dead session's half-built branch, resumed, refined and
shipped. One merge: slice 152 THE HUNT CLIMBS (PR #5504 → `e2e81bb`). #3941
stays OPEN (multi-stage STEER). Prod VERIFIED: `/retrogames/grind-city` 200;
served chunk carries WP_DARE leg 0 (`x:10,z:-16,r:3.5`), the deck gate `-30.4`
and the `"RUNG","DARE"` plate tail. QA polish pass filed as **#5505** (label
`feedback`, QA lane's job).

## What this session built — slice 152: THE HUNT CLIMBS (#3941, PR #5504)

Slices 149–151 built the dare's meter, price and simmer. 152 gives the cabinet
a style that **hunts** the dare: the DARE loop (`?style=12`, chip `LOOP 1/13 ·
DARE`) rides the park's most expensive steel — the deck-edge coping, lipPay
1.9 — and the ride-out tours a CLOSED circuit.

1. **The hunt** (`planner.js`, self-contained `bot.v === 12` block): turn east
   off the spawn heading, push to speed; the **deck gate** (`z ∈ [-30.4, -30.0]`,
   `cos ≥ 0.5` so along-rail speed clears the latch's 1.6 floor) presses the
   ollie ONE tick; the flight crosses the coping on its DESCENT and bites at
   t ≈ 0.54 — a Boardslide on the vt floor's 2.2 m/s crawl. A missed pop
   resumes honest (RIM doctrine): never a stuck bot, never an unbanked promise.
2. **The deadband**: `grindBal > 0.65` → left, `< 0.5` → right. The meter
   rides tell 45–59 — always ≥ TELL_WARN 40 (the simmer cooks every tick),
   never within a board's width of the 1 that washes. The generic 0.12 band
   would pin it quiet at tell ≈ 11 (plaza money, not premium).
3. **The ride-out** (`WP_DARE`, five legs — middle, west plaza, west corridor,
   south floor east of the QP fade, east bank — resetting to leg 0 on arrival):
   laps repeat until the loop's clock ends the ride. Legs 0/1/4 flat; the two
   climbs are rolls the board carries (≤ 0.73 m terrain, ≤ 1.26 m/m grade,
   measured). The tour never promises a word the plaza cannot pay.
4. **sim.js stays SOLITARY**: zero `WP_DARE`/`dareFired`/`dareDone` sites in
   the engine — the hunt is the planner's, the dare is the sim's. v0–v11 pins
   hold by construction (the block returns before every other style's gates).
   Additive: `STYLE_N` 12 → 13.
5. **Harness** — grindcheck +5 laws → **1049 ALL GREEN**: source & site (the
   five literal legs, the gate, both deadband edges, the lap reset, the two
   v12 sites, sim solitary); seed-invariant hunt (press tick 24, latch tick 45,
   cash tick 452 on seeds 1/7/42 — byte pinned per seed **336 / 288 / 336**,
   law-side ladder `round(peak × 4) + 100` hardcoded HERE); loud band + read =
   commit (floor 45 ≤ every grind tick ≤ 59 ≤ the law's 60; wire monotonic);
   closed-circuit tour (6 laps, zero bails/dips/stalls/frozen, minSpd exactly
   CRUISE_MIN 2.2, max terrain 0.43); circuit geometry (never void, never
   > 0.8 m, never > 1.3 m/m). Three mutants each caught individually:
   `darepop` (4), `dareband` (4), `dareplate` (2 — source + tour, the designed
   catch path); bare sweep green.
6. **Live leg `scripts/grindhunt.mjs` (new), 4/4 × 3 runs on 3 fresh seeds** —
   attract-driven, NO KEYS: chip origins on DARE, every armed ON-STEEL sample
   (grindRisk > 0) ≥ 40, the 54 air samples at tell 0 are the dare outliving
   the clean pop, wire monotonic, settle tick pays EXACTLY the wire's last
   spoken number, ride-out tours (> 8 m post-cash, no wreck, no page errors).
   The byte is graded against the wire's OWN history + the deadband floor —
   never a pinned band (see lessons). Six advisory scripts repinned
   `LOOP 1/12` → `1/13`. Lint mario/fps/ai rc 0, build green.

## Harness lessons worth keeping

- **A live leg on a random seed must never hardcode a payout band.** The first
  grindhunt run paid 340 — outside the 280–336 ladder measured on pinned
  seeds — because the page's own `freshSeed` and the latch height set the lip
  scale (tell reached the deadband's 60 ceiling). Grade the byte against the
  wire's own history (hottest meter × 4 + capped simmer); the absolute ladder
  belongs to the seeded checker, which owns the seeds.
- **Loudness has three states.** After a clean pop the dare SURVIVES the air
  while `riskTell` legitimately dies with the latch (sim.js: "leaving the
  steel clean retires the warning"). Grade loud-on-steel only (`grindRisk >
  0`); the silent air samples are the proof the dare outlives the pop.
- **A plate change is a harness change.** STYLE_N 12 → 13 invalidated six
  advisory scripts pinning `LOOP 1/12`; repinned in the same PR or the
  advisory suite lies.
- **Mutant re-import**: the law block re-imports the mutated planner via a
  `data:text/javascript;base64,` URL, rewriting its only import (`./park.js`)
  to the absolute file URL — the sim stays the real top-level import, so a
  mutated planner can never agree with a mutated sim.

## Board / next slot-a session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/idle-kick.mjs`
   first read; `node scripts/statepark.mjs read` before picking. TARGET if the
   warden names one: `scripts/forge-claim.sh <n> a "<plan>"`, port 5173,
   `scripts/devstop.sh` to stop.
2. GrindCity #3941 remains slot-a-held — continue slicing. Slice-152 honest
   gaps are logged in **#5505** (QA lane): the simmer is invisible until the
   settle tick; the stall's simmer shares the rail's one accumulator; no
   dedicated `grindsimmer` live leg; HUNT seek polish (the launch reads
   abrupt; the chip names the style only after the ladder origins it).
3. `grindhunt` is advisory like the rest — only CI `static` blocks. The bare
   `grindcheck --mutate` sweep belongs to nightly per the slice-142 precedent;
   all three slice-152 mutants proven individually this session.

## Open questions (links only, #605)

- **#5260** AWAITING (deadline 12-09) — which new flagship next; default keep six +
  re-ladder.
- **#5233** AWAITING (deadline 12-09) — GrindCity rung-kick magnitude; default keep
  shipped 1.2/0.5/2.2.
- **#5216** AWAITING (deadline 12-09) — chip-text vs owed-beat; default leave.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Lane worktree `~/Dev/retrogames-forge-grind-huntseek` clean and detached at
  `origin/main`; forge-merge.sh completed the cleanup (remote branch gone,
  local branch deleted, stray main swept).
- Main checkout detached at `origin/main` (`e2e81bb`); STATE.md ships via its
  own docs PR (a forge game merged this session, so this file commits).

Live board: https://jalfern.com/retrogames/forge