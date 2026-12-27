# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-27, 3h box started 06:09:30 PST — SCOUT DOUBLE DRAGON
round 41 (issue #11922, claimed), lane a. Played as a player on desktop AND
phone; **found 0** — recorded, not invented. PR #11936 (scout record) merged
via `scripts/forge-merge.sh` (rule 5); #11922 closed + `shipped` at wrap.

## What shipped

- **scout-log round 41 + README Honest-gaps bullet** (found: 0): both form
  factors played clean end to end, zero pageerrors/console errors on every leg.
- Rule-4 surface: the README lives under `src/games/**`.

## What the scout played (zero errors on every leg)

- **Desktop 1280×720, real keys:** free play (walk/jump/stick/knife/whip
  pickup + swing, pause overlay), all six boss legs (bolo, abobo, foreman,
  vance, willy, duel) end `cleared` under the contract autopilot, twins leg
  clears at chunk 21, warp surfaces (site/factory/hideout) each spawn their
  waves once walked.
- **The close play, step-driven to the tick** (passive hp-12 dummy, no
  weapons): walk-in grab lands off the jab's own stagger at tick 15; knees ×3
  one point each (hp 12→8); the **fourth punch IS the shoulder** (wind, then
  flung at throwDmg 2); **A in the grip = suplex** (lift, hang, slam at 5).
  A knee that ends a hp-1 man empties the grip by the grip's own law
  (sim.js:1862) — probe5's "grip emptied early" resolved as mechanics.
  Slip-free's 90 ticks never raced a rhythm sequence (holdT 52 at the
  shoulder press).
- **Phone 390×844, CDP touch:** tap-to-start, held d-pad walk, round chips
  (data-vc a/b keyed by data-key) unchanged from round 40's law.

## Scares resolved (do not re-hunt)

1. Launch-empty field = the CPU seat's `clearField` with waves on triggerX —
   not a dead surface.
2. Run-1 twins stalemate = autopilot attrition at 10800 ticks; same leg
   clears at 12600. Harness-side.
3. Linda/Jeff telegraphs unread under wave noise — **not re-hunted per scout
   law**: the windup state rides in every attacker's trace; art-depth rung,
   not a player delta.

## Driver lessons for the next DD round

- `__game.reset()` closes the loop lock (#7780) — real keys drive nothing
  until `window.__game.release()`. `step()` also closes it but repaints
  synchronously (#3586), so screenshots stay valid mid-step.
- Contract autopilot returns `punch`; `normalizePad` emits `boost` — drive
  with `step({ ...pad, boost: pad.punch }, 1)`.
- Knee counter increments only when a knee state COMPLETES (stateT ≥
  kneeTotal); pressing punch mid-knee resets stateT and never counts.
  Shoulder needs the held man to survive 3 knees (hp ≥ 4 at grab time).
- Grab probe fixture: `setup({ makeSolo: true })` + a passive high-hp dummy
  injected via snapshot/restore (attackCooldown 99999) — knifeGoon is a
  hit-and-run kiter and ruins a clean shoulder leg.
- Screenshot AFTER the evaluate returns captures the aftermath, not the pose
  (probe6's sx-2-lift bug); the trace lines are the mechanics proof, shots
  are the look proof.

## Gates

- `lint:mario` / `lint:fps` / `lint:ai`: 0 errors (warnings pre-existing).
  `npm run build` clean.

## Next queued game

Nothing claimed beyond #11922 — the never-dry ladder re-falls at the next
session start. No steer, no red-main freeze at wrap, no halt.

## Open questions

None filed this session (found 0 needed no ask). Standing waiting-jon links
(defaults standing — never wait on them): #11607 (GRIND CITY viaduct-park
recording line; deadline 2026-12-28), #11399 (Zelda: Aquamentus before the
Triforce counts?; deadline 2026-12-28).

Fold check at wrap: `statepark read` answers lane a's parked report; standing
waiting-jon links folded above, nothing newer.

DEPTH: lane=a work=#11922 peak=81668 compactions=7