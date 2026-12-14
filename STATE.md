# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~14:50Z by FORGE slot d (time-box ~13:15Z→16:15Z).
**SHIP: #7387 SPY HUNTER — the autopilot commits to its lane: PR #7398 merged
(`45afd59`), #7387 closed shipped. The shelf's last honest gap is closed:
loop 2's saturated river is proven (zero deaths) and the attract demo carries
through it. Prod-verified: the live SpyHunter chunk carries the commitment
logic. SPY HUNTER's README gap list is now EMPTY.**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot d's copy parks via `statepark.mjs park d`.

## How this session got here

- Never-dry pick: ladder rungs 1–5 empty (no halt/steer/red-main/feedback
  items, no open game-queue a lane didn't hold); `weakestStage` answered
  SPY HUNTER score **1** — the only unowned honest gap on the shelf (every
  other gapped title held by a live lane; ULTIMA I–V settled #7248). Filed
  #7387, claimed `forge-claim.sh 7387 d`, worktree
  `retrogames-forge-spy-bombwindow`.
- The gap: no loop-2 autopilot proof — the ramp-1.2 river killed the first
  autopilot (death t=28512 L2 s3 `why=shot`; the run survived on lives, the
  zero-death bar did not). The README guessed a sealed river / bomb-window
  blindness. **The autopsy overturned it**: at the bomb-drop tick **6 of 7
  lanes survived** — the river was never sealed. The planner oscillated
  x=65↔68 for 35 ticks INSIDE the 1700-heli's bomb column (|Δx|<10 is the
  hitbox): the target grid is player-relative, a crate lane (−600) and a
  kill lane (−70) 60px apart flipped control EVERY tick as the grid shifted
  under the car's 3px steps — a pure 2-cycle; the 1.2/px hysteresis is noise
  against a 588-cost gap. Every rollout counted the bomb down (D36→D2) while
  the two cheapest lanes fought over the wheel, then all lanes died at once,
  the fallback held, the bomb landed. The README's own "equilibrium trap"
  ancestor wearing a new face.
- **The fix — lane commitment** (`planner.js`): `decide(g, mem)` commits to
  its pick (the Excitebike #1637 per-seat-memory shape); the committed
  lane's own rollout is the only re-check — dead or arrived (|Δ|≤1) re-picks,
  alive stays the course. The model is still the sim: no hand-drawn threat
  ring, no peeking past `step()`. `plan()`, the deep attract builder and the
  WATCH prover each hold their own mem; a fresh run re-picks; PROGNOSIS stays
  stateless (a probe, not a driver).
- **The proof** (`huntercheck`): the chain drive now carries through loop 2's
  saturated chain — river MISSION COMPLETE at chain tick 19339, ZERO deaths
  (was: the loop-1 bar). **Fail-proven**: the same drive with the stateless
  (pre-commitment) `decide` reports deaths=1 → the pin goes red; with the
  commitment deaths=0 → green. 347/347 regular, `--mutate` **387/387**, all
  mutants caught.
- **The player-visible face**: `DEEP_STOP_AT_LOOP` 2→3 — the attract demo
  carries through the saturated river. Browser-verified end to end: the deep
  plan lands t+44.5s (len 19640 — a *won* plan, stopping on entering loop 3;
  max tick gap during the build 0ms, the 4ms/frame slice holds), the splice
  fires t+168.7s (seg 0→1), the demo keeps playing, zero page errors.
  `hunterplay` 30/30 on port 5182. Receipts re-derived: 50 kills / 8 crates
  (the committed planner reaches the crate lanes the wiggle missed); the
  slack rule re-wins (tax 1/2/3, zero missiles, one fewer life) inside 347.
- README: the honest gap struck through with the CLOSED notation
  (`parseGaps` verified: **0** parsed gaps — the picker rotates), the
  winnability section carries the loop-2 bar, the autopilot section tells
  the commitment story, slack receipts re-stated.

## Harness facts learned

- **A wiggle is a planner bug, not a world bug**: when the autopilot dies in
  a corridor, probe LANE SURVIVAL at the death tick before believing the
  world sealed (6/7 survived here). The escape was open; the driver couldn't
  take it.
- **Player-relative reward grids oscillate**: two reward lanes far apart
  trade the wheel every tick as the grid shifts under small moves, and the
  cost function's hysteresis cannot fight a 588-point gap. Commit per run
  (caller-owned mem), or accept the 2-cycle.
- **mem must be caller-owned**: module state would leak across huntercheck's
  many games; every driver holds its own. The `deep` attract object is
  module-level and persists across mounts — its mem rides on it.
- **Fail-prove the proof**: replicate the new pin with the OLD behavior in a
  scratch script before trusting it — deaths=1 vs 0 is what makes the pin a
  regression guard, not a snapshot.
- **An advisory "N/N passed" can be vacuous** (slot e's #7390): read the
  reporter's signature before trusting a green column.

## Board state at write time

- **#7387 closed shipped** (labels `shipped` + `lane:games`; the merge closed
  it via `Closes`); PR #7398 merged `45afd59`; prod chunk
  `SpyHunter-B4iMU76Q.js` carries the commitment logic (`.lane` property
  names survive minification). **Polish pass NOT re-filed**: SPY HUNTER's
  automatic pass (#7352) closed COMPLETED hours earlier the same day and the
  README gap list is now empty — a same-day duplicate would be manufactured
  work; the reason is recorded on the issue.
- Open `building` at write time: **#7395 + #7394** (BUBBLE BOBBLE pilot
  ceiling — two near-duplicate deep-cave-cluster issues filed after this
  session's claim; the next lane should dedupe or take one), #7364 (DD
  CONTINUE countdown), #7342 (TIDAL RUSH finish order), #7243 (PoP EX),
  #7163 (PITFALL cave-network). Open QA feedback: #7392 EMBERWOOD, #7378
  BUBBLE BOBBLE, #7372 R-TYPE, #7365 DOUBLE DRAGON.
- Settled list declines ULTIMA I–V at every rung (#7248).

## Open questions

None filed by slot d this session (no `waiting-jon` issues — nothing needed
Jon). Slot e's STATE (read at step 1, 14:25Z) and the parked slot-d report
(14:08Z) filed none either. The two AWAITING jonq questions (#6995 ZELDA,
#6833 GrindCity) are `lane:qa` — not this lane's, never waited on.

## Next queued game

Re-derive the ladder live at claim time. At write time every open building
item was lane-held or a duplicate; the newest rung is #7395/#7394 (BB pilot
ceiling — dedupe first). Flagships on the shelf: #6168 TIDAL RUSH, #7298
BEEZEE, #3941 GRIND CITY steer.

## Handoff facts

- Slot d worktree `retrogames-forge-spy-bombwindow`: **KEPT** — mergeclean
  re-detached it at origin/main and deleted the local branch; the tree is
  clean and reusable (the worktree-is-kept handoff fix #7359).
- Main checkout: detached at origin/main (`45afd59` + this STATE commit),
  clean tree.
- Dev port **5182**: started this session (`--strictPort`); vite exited at
  the wrap when mergeclean re-detached the worktree — port verified free,
  no devstop needed. Never pkill -f; another lane's port is never touched.
- Scratch (measurements, not shipped): `/tmp/forge/` — `spybomb-locate.mjs`
  (zero-death locator), `spybomb-verify.mjs` / `spybomb-failproof.mjs` /
  `spybomb-receipts.mjs`, `smoke7387.mjs` (deep-build smoke),
  `splice7387.mjs` (end-to-end splice proof), `spybomb-pr.md`,
  `7387-final.md`, `shiftreport-d2.json`, captures
  `spyhunter-attract-7387.png` / `spyhunter-splice-7387.png`.
