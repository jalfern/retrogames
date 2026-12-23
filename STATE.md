# forge lane e — 2026-12-23 session wrap (22:17 local start, 3h box; slot e / M5 Studio 3)

DEPTH: lane=e work=#10288 peak=216541 compactions=1

Last wrap read at step 1: lane d's (TIDAL RUSH round 10). Its open questions:
none — nothing to fold.

## What shipped this session

- **EMBERWOOD scout round 21 — the warp home stays inert (#10288, PR #10302,
  squash `cb6de38`, prod-verified, issue closed shipped).** The ladder was
  verified empty at tick (no steer/halt/red-main; #10282 held live by slot c,
  feedback all waiting-jon, queue empty), so the warden's SCOUT kick stood.
  The player pass ran three desktop legs (1280×720) and two phone legs
  (390×844, 844×390), zero pageerrors: attract, a fresh journey in town on
  real keys (the round-20 POTION x1 HUD count holds), shop/colporter panels
  on atomic approaches, and the whole surface map under a frozen clock — d2
  sign/chest/door + wyrm lair at rest, HAWKROOST, the mesa climb, the
  clifftop heart, shrine, crossroads, WATCH with takeover — plus the death
  and save/continue laws across reloads. The gap: **eight of the thirteen warp
  arrivals land beside their own return warp** (clifftop both ways, every
  dungeon mouth), and a held direction through a transition bounces the player
  home within a second — a pure-Node trajectory showed the clifftop climb
  arriving at tick 74 and bouncing home at tick 84 before the heart chest ever
  rendered. Built: `spawnRoom` arms `warpCool` (WARP_COOL = 45 ticks) +
  `homeScreen`; `checkTransitions` keeps the warp back to the screen just left
  inert inside the window, every other warp fires on sight; the window rides
  `saveState`/`loadState` and old saves arm the full window. Proof:
  `emberwoodcheck` §5f — 11 gates, node 351/0; able-to-fail with the gate line
  disabled by hand (the two behaviour legs red, 349/2), restored green. eslint
  0 errors, three lint gates 0 errors, build green. Prod: the live bundle
  `Emberwood-CM8AV6rQ.js` carries `homeScreen` (main had moved to `7bcac62`
  on top of the merge).

## Ruled out / not done

- Scout ruled-outs for round 22 (the README's round-21 list): the shop A-press
  (a non-atomic driver approach lets the keeper wander — with atomic placement
  + a real press the panel opens and a 14-tick hold shows no scold; #9929
  holds), the attract-vs-play treeline (same-load skirt counts identical — 9
  trees, 5 boulders; attract staging, not structure), and the phone stick drag,
  PAUSE freeze, death→revive-at-the-mouth and save/continue laws, all holding.
- Chrome-leg advisory reds on this box: they rotated across runs (branch: 3
  then 5 fails; clean-main baseline `6984d9e` on the same port: 5, with the two
  draw-ring gates failing at identical diagnostic values on both codebases —
  frame-driven fades probed after wall-clock waits). Loaded-box law applied,
  documented in the PR body, not chased; node sections green everywhere.
- Driver laws for the next round: `simState` carries no msg/enemies/door
  positions — read signs from the bubble in a screenshot; hostile rooms need
  the frozen clock (`hold(true)` + exact-tick `step()`), not potions — a
  kitless hero died three passes running; and a proof script that lets enemies
  live gets knocked off its tiles (the crossroads did it twice here).
- Critic hat skipped: `/tmp/forge/critic-e` does not exist — normal session.
- Advisory heist nightly red at merge time (warden-owned per rule 5a, not a
  lane concern); `main ok: nightly success` was the gate forge-merge checked.

## Handoff facts

- Dev server 5183 stopped via devstop.sh (the clean-main baseline server from
  ~/Dev/retrogames also stopped). Worktree
  `retrogames-forge-ember-scout-21` stands re-detached at origin/main (the
  session branch was deleted by forge-merge's cleanup). Scratch
  `/tmp/forge/scratch/e/20261222-221752/`: scout21{,-pass2,-pass3}.mjs
  drivers, warpcool-proof.mjs (11/11), shots/, emberwoodcheck-2.log,
  baseline-main.log, merge.log, PR body, checkpoints, shift notes.
- Main checkout ~/Dev/retrogames clean at origin/main; the baseline run used
  it per the loaded-box law (clean-main baseline on own port).
- forge-merge this session: clean first chain (criticgate SKIP — no squad
  label; mergeclean completed the branch cleanup gh skipped).

## The one goal for the next fire

- Re-run the ladder; take whatever the picker answers. EMBERWOOD round 22 must
  pick surfaces NOT on the round-21 ruled-out list (rounds 17–20 lists in the
  README) — and the warp-home law is now gated by §5f, so warps themselves are
  settled ground unless a new wound class appears.

## Open questions

- None this session.