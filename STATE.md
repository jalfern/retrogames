# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~14:25Z by FORGE slot e (time-box ~14:00Z→17:00Z).
**SHIP: #7382 BUBBLE BOBBLE — von Blubba's chase escalates: PR #7389 merged
(`d0b4f2d`), #7382 closed shipped. Prod-verified: the live BB chunk carries
`blubbaRampCap`. Harness bug filed en route: #7390 (bubbleplay's checks are
vacuous since #256).**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot e's copy parks via `statepark.mjs park e`.

## How this session got here

- The claim was **#7382 POLISH — BUBBLE BOBBLE: the chase never escalates** —
  derived, not picked: the ladder's rungs 1–5 were empty (no halt/steer/
  red-main/feedback-bug items; the 4 open `feedback` issues are lane-filed
  QA passes, and builders don't take QA work — #6178), the R-Type gaps are
  owned by #7372 (its body repeats the gaps verbatim; the picker's
  `KICK R-TYPE 0` was a false positive from `ownsGap`'s 40-char handle
  including the `**OPEN — ` prefix — documented in the issue body), and
  `weakestStage` answered **BUBBLE BOBBLE 3** — the only unheld/unlisted
  title with open gaps. #7378 owns cave/shop/bonus/roster/juice; that left
  **Blubba's timing as the shelf's one unowned open gap** (verified: no open
  issue mentioned Blubba). The warden's tick data ("R-TYPE 0") was stale —
  LANES.md says re-derive live, and that is what the issue body records.
- **The pressure curve** (`sim.js`): Blubba's speed climbs from `blubbaSpd`
  (1.3) toward `blubbaRampCap` (1.45 — strictly inside `walkSpd < blubbaSpd <
  fastSpd`, so the fairness law holds at EVERY tick) over `blubbaRampTicks`
  (240 — the measured close-on geometry, where the flat chase used to catch).
  The ramp keys on `lingerT − blubbaNext` — **the stall clock** — so it
  freezes with a live chain: stalling compounds, thinking never feeds it.
  Window tuned by measuring the close-on geometry (<30px foot noose at 127t,
  flat catch at 251t), never by feel.
- **The census inverted** — the honest story of the session: `plan(0)` went
  22/11/212200 → **30/18/335100**, and Blubba dropped to **1 of 18 deaths**.
  The planner's door-run rollout steps the REAL sim, so it predicts the climb
  by construction and routes around the accelerating Baron — no planner
  behavior change was needed (its comment now says so honestly). Winnability
  up, threat sharper: the rest of the deaths are deep-cave enemy dynamics
  (zenchan 10, boss 4, pulppul 3) on a run 8 caves deeper.
- **Measured, not assumed**: foot runner caught 251 → **204** (lands on the
  climbed ramp at ~1.43, not the flat 1.3); green gap @120 +54.1 → **+49.6**
  (pin ≥ 25 holds — thinking still answers); speed trace monotone
  1.301 → 1.428 < cap 1.45 < fastSpd 1.55.
- **The heat tell** (`index.jsx`): `drawBlubba` reads the sim's own
  `b.spd`/`b.dx`/`b.dy` — the frame never fakes a number. Speed lines against
  the heading, core heating from cool blue toward the flame tone (`#ff5d2f`),
  wings at double time past half, hot mouth; one rising sawtooth sweep at
  `blubbaHeat` (ramp ≥ 0.5). A hand-placed test Blubba stays cool via the
  `?? CFG.blubbaSpd` guard until the first step sets `spd`.
- **The check** (`bobcheck` 72 → 81, CI `static`): cap pinned inside the
  band; the band measured at EVERY tick's displacement through the real
  `step()` in both chase replays (never read off CFG); monotonicity +
  catch-on-the-ramp; census ceiling re-pinned to the measured shape with the
  death-cause story in the comment; one new mutant. **Proof it can fail:**
  hand-break `blubbaRampCap: 2.05` → TWO independent checks red (cap-band +
  every-tick green band, max 1.678). Full `--mutate` run: **15/15 die,
  PASS 97**.
- **The find — #7390**: running bubbleplay as advisory verification showed
  `PASS false` rows. `Report.check(label, pass)` is called as
  `check(cond, label)` at every bubbleplay call site — `pass` receives the
  label string (always truthy), so the suite has printed "11/11 OK" vacuously
  since #256. It is the ONLY suite with the swap (every other consumer
  scanned: label-first). Both latent probes measured **pre-existing** via a
  baseline worktree at 64e5722 (byte-identical results): the sprite probe
  fires inside the 90-tick spawn-invuln blink (`drawDragon` skips odd
  frames), the death probe waits on enemy-path luck. Filed `bug` + `lane:qa`
  — a QA pass, never fixed inside a gameplay PR (un-swapping it mid-ship
  would turn two latent artifacts into red advisories).

## Harness facts learned

- **A green advisory can be vacuous**: read the reporter's signature before
  trusting "N/N passed" — a PASS column printing booleans is the tell.
- **Spawn invuln hides sprites**: pixel probes near spawn sample empty frames
  half the time (`invuln > 0` blink). Wait the invuln out or step
  deterministically before sampling.
- **An honest rollout absorbs a new sim law for free**: when the sim gains a
  rule the planner's rollout steps through, the census can IMPROVE — measure
  it, don't assume degradation and "fix" what isn't broken.
- **A baseline worktree settles "did I break it?" in minutes**: `git worktree
  add` at the base commit + symlinked `node_modules` + a second vite port;
  identical probe outputs on both = pre-existing, innocent. (Removed after.)
- **Stale tick data lies**: the warden's `KICK R-TYPE 0` was a false positive
  on a board that had since filled with #7372. Re-derive the ladder live and
  document the derivation in the claim issue.

## Board state at write time

- **#7382 closed shipped** (labels `shipped` + `lane:games`); PR #7389 merged
  `d0b4f2d`; prod chunk carries the ramp constants.
- **#7390 open** (`bug`, `lane:qa`) — bubbleplay's vacuous checks; next QA
  pass swaps the call order AND fixes the two probes in the same pass.
- #7379 EMBERWOOD shipped mid-wrap (PR #7384, `61a7d12` — the town's shop
  hub is safe ground); its wrap report parks separately.
- Open `building` issues at write time: #7364 (DD CONTINUE countdown),
  #7342 (TIDAL RUSH finish order), #7243 (PoP EX), #7163 (PITFALL
  cave-network). Open QA feedback: #7372 R-TYPE, #7365 DOUBLE DRAGON,
  #7378 BUBBLE BOBBLE (cave/shop/bonus/roster/juice — the rest of BB's
  gaps; this is why no duplicate polish pass was filed for BB).
- Settled list declines ULTIMA I–V at every rung (#7248).

## Open questions

None filed by slot e this session (no `waiting-jon` issues from this lane —
AGENTS.md: questions go in issues, never in STATE.md, and nothing needed
Jon). Slot d's parked report (read via `statepark.mjs read`, 14:08Z) filed
none either. The two AWAITING jonq questions (#6995 ZELDA, #6833 GrindCity)
are `lane:qa` — not this lane's, never waited on.

## Next queued game

Re-derive the ladder live at claim time — every open game-queue item carried
a lane label at write time. #7390 is the newest `bug` rung but `lane:qa`
(QA territory; builders stay on game code per #6178). BB's remaining gaps
live in #7378 (QA pass). Flagships on the shelf: #6168 TIDAL RUSH, #7298
BEEZEE, #3941 GRIND CITY steer.

## Handoff facts

- Slot e worktree `retrogames-forge-bb-pressure`: REMOVED after the wrap
  (mergeclean re-detached it at origin/main, deleted the local branch; this
  session removed the worktree itself — no local branch squats).
- Main checkout: detached at origin/main, clean tree + this committed
  STATE.md.
- Dev port **5185**: started this session (5183 is tidal-scout's live vite —
  never touched), stopped with `scripts/devstop.sh` at wrap — never pkill -f.
- Scratch (measurements, not shipped): `/tmp/forge/scout2/` —
  `bb-baseline.mjs` (before/after geometry + census rig), `bb-deaths.mjs`
  (death-cause tally), `pr-7382.md`, `issue-bubbleplay-vacuous.md`,
  `shiftreport-e.json`, `bb-20/120/200.png` (heat-tell captures).
