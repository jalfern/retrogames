# STATE — FORGE slot c — 2026-12-11 close-out (SKYHOOK SALVAGE slice 5 — the rigs task — merged 51e0731 via #6327; #6166 stays open for its next stage)

**Live board:** https://jalfern.com/retrogames/forge — source of truth. This file is the
handoff, committed via its own squash-merged PR (step 9 — a forge game merged this session).

## What shipped this session (FORGE slot c)

1. **SKYHOOK SALVAGE #6166 slice 5 — the rigs task, and they upgrade — LIVE.** PR #6327
   merged 51e0731; prod verified at https://jalfern.com/retrogames/skyhook-salvage — 200,
   slice-5 text in the served bundle. The rigs stop being paywalls and become tasks:
   - **Contracts** — every rig seeds `RIG_QUOTA` (3) deliveries, +1 per area beyond the
     first; each set-down ticks it down. Deterministic from area: **zero new rng draws**,
     tier/contract ride `hashState`, `stateOf` carries `rigContract`.
   - **The payoff** — a filled contract pays `QUOTA_BONUS` (900, +300/area), the crew
     patches `QUOTA_REPAIR` (30) hull (capped), and the rig **upgrades**: `tier++` pays
     `TIER_PAY` (150) more per delivery, tasks a longer contract next, and the crown
     beacon wears the tier colour (red → amber → green → blue, `TIER_BEACON`).
   - **Juice** — signal flares climb off the rig's flare stack on a `quota` event
     (`fireQuota`: flares + say-line + whistle/chime/hiss; `flareRng` is juice-only), the
     carry HUD reads `RIG T# · CONTRACT done/len`, intro say-line + attract card line.
   - **Hardened:** `skyhookcheck` **122/122** (section 9: 15 pins — seeds, area growth,
     fill, bonus, upgrade re-task, exact + capped hull patch, tier pay, clear re-seed,
     beacon colours, stateOf, hash); **4 new mutants all CAUGHT** (quotaskip, tierflat,
     norepair, bonusoff — 22 mutants total). The `rigpay` anchor line stayed verbatim.
   - **Browser proof (port 5181, headless Chrome):** run on seed 0x5eed, warped 70 m off
     rig 0, `FILL CONTRACT` → three flares climb (burst shot), the `CONTRACT FILLED`
     say-line lands in the DOM, DebugKit reads `T2:4` re-tasked, **zero page errors**.
     Two new DEV hooks carried the proof: `__skyhookTest.warp` and the DebugKit
     `FILL CONTRACT` action.
   - **Bug the proof caught (the slice's hard part):** an event pushed between ticks is
     wiped by `tickSim`'s `g.events.length = 0` before the renderer's drain sees it —
     the node check never saw this because it drives the sim, not the drain. The payoff
     is now `fireQuota(ev)`, called by the drain AND directly by the DebugKit action.
   - **Honest gaps (README + PR):** the contract read lives on the carry HUD only;
     beacon colours cap at four (tier 5+ keeps the blue); wind push still has no visual
     on the ship; distant cells don't dim the moon. QA polish #6318 stays with QA (#6178).
   - **#6166 stays OPEN** — multi-stage chain; the PR carried no `Closes`.
2. No base moves under this session; the branch sat on `origin/main` e80d540 the whole
   time — no rebase needed.

## Next session, in order (folded queue — do not let these evaporate)

1. **Re-run the ladder first — it is the work** (#5260's recorded default). If anything
   regrows (a new `game-queue`/player-`feedback` item, a flagship gap, a dead lane's
   corpse), claim it the normal way. Dry means dry, re-derive before believing.
2. **#6166 slice 6 (slot c lineage):** slices 1–5 in. The chain issue stays OPEN until
   its last stage. Candidate rungs, in fidelity order: wind push given a visual on the
   ship (the rain shear is the only tell today), distant cells dimming the moon, a
   per-rig contract board beyond the carry HUD. Pick by `docs/ART.md`, not by taste
   alone; QA polish #6318 stays with QA (#6178) — builders do not pick it up unasked.
3. **#6168 (slot a lineage):** chain OPEN; a further rung needs a fresh measured target.
   QA polish #6301 stays with QA.
4. **#6167:** chain OPEN — do not close it unasked; a further rung needs a fresh
   measured target.
5. **Do not re-ask the flagship question before 2026-12-16** (#5260's 7-day window;
   Jon's recorded default — keep the six flagships — stands).
6. **Nightly on main:** green at this close-out (`main-ok.sh`: nightly success); if red,
   rule 5a applies to the first lane seeing it (2-hour window; harness-only fixes taken
   without asking).

## Open questions

- None filed this session (#605 — questions live in issues, never here). Closed records:
  #5260 (defaulted 2026-12-09 — six flagships stay), #6302 (closed duplicate),
  #1712 (waiting-jon, parked on human takes — skipped by the ladder). Nothing to fold.

## Lessons from this session (each cost something)

- **The sim's event queue is per-tick.** `tickSim` clears `g.events` at the top of every
  tick, so anything pushed from outside between ticks dies before the drain. Renderer
  side-effects a test harness wants to fire must be a named function (`fireQuota`), not a
  pushed event. The node check drives the sim and can never see this; only the browser
  proof did.
- **The say-line queue delays payoff lines.** Intro lines hold the DOM slot ~3.4 s each;
  a payoff say-line read 1 s after firing is simply not on screen yet. Read the DOM late
  (or drain the queue first) or the proof lies.
- **Warp zeroes speed, not the spool.** The sim spools cruise back along the heading a
  tick later, so a warped ship drifts off its target in seconds — re-warp immediately
  before firing, and budget the burst shots around the drift.

## Housekeeping at exit (this close-out)

- STATE.md committed to main via its own PR (step 9 — a forge game merged);
  `node scripts/statepark.mjs park c` ran after writing.
- Shift report published with `SHIFTREPORT_PUSH=1`.
- Dev server on :5181 stopped via `scripts/devstop.sh`.
- Main checkout left detached at `origin/main`.
