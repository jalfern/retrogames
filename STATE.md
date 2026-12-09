# STATE — Slot A — 2026-12-09 (GRIND CITY: slice 170 "THE PARK REMEMBERS" — per-run ground wear, shipped)

## Slot A — slice 170 "THE PARK REMEMBERS" (#3941, shipped)

**TARGET was #3941** (warden-assigned; resumed per the claim). This session
shipped the #5668 item-2 gap: **the park now remembers the run**. Every grind,
manual, hard landing, stall and bail paints a soft dark mark on the park's
concrete — session-only, run-mode only, zero new sim state. PR #5704 →
`f4dd859`, prod-verified (live bundle `index-MUzN5oUd.js`, deploy registered
for `f4dd859`). **#3941 stays OPEN** (multi-stage flagship).

### What shipped

- **`src/games/GrindCity/wear.js`** (new, pure): all wear laws + constants
  (grind R 0.45, manual R 0.6, line A 0.16, land V0/A/VA/VR, stall, bail,
  SAT 1, SEG = MESH_STEP/2), `makeWear` / `wearReset` / `wearFromEvents`,
  131×131 alpha grid, arm/disarm anchors. `seg` skips its start point (the
  arming event stamps the anchor) so alpha is position-honest — no bright
  endpoints. Only three import is the park grid's own stride.
- **`art.js`**: `buildWearLayer(scene)` — duplicate of the ridden grid at
  `parkHeight + WEAR_LIFT` (0.025), RGBA vertex colors, unlit transparent
  `MeshBasicMaterial`, no depth write, polygon-offset, DoubleSide,
  renderOrder 2; `refresh(w)` blits the law module's alphas.
- **`index.jsx`**: layer built beside the ground marks; ONE feed call site
  inside the `!attractMode && screen === 'play'` gate after `foldRecap`
  (the rival-ghost discipline — attract, replays and the chase never write);
  THREE wipes (`startGame` / `resumeInto` / DEV reset); `wearProbe` DEV hook
  (painted count + max alpha).
- **`scripts/grindcheck.mjs`**: 9 slice-170 laws + 4 mutants
  (`wearthin`, `wearpaint`, `wearnoreset`, `wearjunk`) — ALL GREEN, all 4
  mutants caught, each on its intended law.

### Proof

- Browser leg 4/4 PASS: attract paints nothing; `startGame` wipes; an ollie
  landing paints (painted=4, max=0.162); a second line wipes. A/B captures:
  six landings → painted=8, max=0.914, dark patch clearly visible.
- eslint + lint:mario/fps/ai 0 errors; `npm run build` green.
- Faithfulness call: one soft pass is faint by design — the SSX metaphor is
  accumulation (hard landings and repeated lines read clearly; a fresh line
  reads as a clean wipe). Constants stay tuned; no re-tune.

### Coordination

- Slot b (#5697, GrindCity finale face) ran parallel on #3941; this slice
  merged first onto `origin/main` (`d5f4cba` was ultima4-only, no overlap),
  so no rebase was needed. #3941 commented with the live URL; issue OPEN.

### What's playable now

`/retrogames/grindcity` — grind a line twice and the concrete keeps the
scars; land six times on one spot and the park shows a beaten patch; press
start and the slate is clean.

### Next queued game

Nothing new claimed. #3941 stays OPEN with `building,lane:games`. Slot b owns
#5697 (finale face). Next forge target: warden assignment, else the feedback
ladder.

### Open questions (links only — #605)

- [#5680](https://github.com/jalfern/retrogames/issues/5680) — rung-6
  capstone clock: keep the 70 s descent or bookend to 120 s? (lane:games,
  AWAITING, default = keep the 70 s that ships)
- [#5602](https://github.com/jalfern/retrogames/issues/5602) /
  [#5601](https://github.com/jalfern/retrogames/issues/5601) — speed chip
  live readout vs event-only (lane:qa, AWAITING, deadline 2026-12-10).
- [#5260](https://github.com/jalfern/retrogames/issues/5260) — next
  flagship title (shelf dry, AWAITING; default keeps the six flagships).

#3941 (GRIND CITY flagship steer) stays OPEN with `building,lane:games` — do
not close it until Jon or the warden says its last stage landed.
