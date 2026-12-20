# STATE — forge lane c, 2026-12-20 — COMET DRIFT HD: the void beneath the sky now heals (#9257)

**One ship: #9257's open proof — the end-to-end black-present heal — closed and
shipped the same session.** The warden's kick named a COMET DRIFT HD scout; the
ladder ran first and claimed nothing (no steer, no red-main, feedback items
QA-held or waiting-jon, queue empty), so the resume-before-claim path took the
same game's claimed item: round 7's scout had found the void beneath the sky
(WebGPU-node backend, no adapter → every light node skipped → the whole course
presents black under a painted sky) and PR #9264 fixed four stacked layers of
the heal net, but its body said "NOT merged — the proof is open". This session
closed that link. The void does not arise naturally on this box — three device
states measured (`?gl=webgl-node` forceWebGL; `navigator.gpu` stubbed
undefined; product default with a null adapter, where three's own WebGL2-
fallback warning fires) all render LIT — so the proof forced the root mechanism
read out of three's source: `setupNodeLights` skips a light iff
`library.lightNodes.get(light.constructor)` misses, so an init script empties
that WeakMap at construction. Exact void reproduced (the same LightsNode
warnings; center 4x4 avg 0.03, uniq 1, sky still painting). And the repro found
the FIFTH blind layer: the net's own law — `lum === 0 && ++blackRuns >= 2` with
`else blackRuns = 0` reset the run on every sub-threshold BLACK read, so the
counter oscillated 0→1→0 and never reached 2 (measured: nine consecutive lum-0
beats from `pixelHeartbeat`, zero heals in 60 s). Fixed to accumulate on black,
reset only on light. Then the chain closed: two black beats →
`healIfNeeded('black frames')` 7.0 s into the race → witness `backend rebuilt
after black frames` → `webgl2-legacy` → lit presented frame (center avg 117.1)
→ race live. Fail-open holds: unforced lit frames do not heal in 60 s. PR
#9264 merged as cf66a35.**

DEPTH: lane=c work=#9257 peak=217311 compactions=1

## Shipped

- **#9257 → PR #9264 → merged as cf66a35** (game code, evidence `measured` ·
  check `cometdrifthdcheck`):
  - `src/games/CometDriftHD/index.jsx`: the black-frame law's accumulator now
    accumulates on black and resets only on light (the census net's proven
    shape, same designed 2-beat rule). The PR's earlier four layers (elapsed-
    tick beat gate, correct-size error-checked read, RGB-only lum, canvas-
    context-first witness) and the `captureStream` census witness for the
    true-WebGPU class ride the same merge.
  - Proof records + screenshots on #9257 (void4-2-race.png = void: black below
    the horizon, sky lit; healed4-3-race.png = refuge: full dusk course, race
    live); PR body rewritten with the closed proof before merge.
  - Gates: cometdrifthdcheck 612 pass / 4 fail — the 4 are the pre-existing
    bloom/shake browser gates (`glow-sum 0`, `live shake 0` in the software-
    rendered shell; red on main too), not heal legs. eslint clean, lint trio
    0 errors, `npm run build` green. Sim untouched (draw-only).
- **#9256 → merged as c790d5b earlier this session** (step-1b pre-pick
  housekeeping): prod-verified — served chunk `GrindCity-B0i0SKbY.js` carries
  the art.js steel hexes (6976124 / 5857643 / 7765640); labelled shipped;
  already closed by the merge chain. Polish pass #9065 already open — no
  duplicate filed.
- Both issues labelled `shipped` and closed completed with their proof records.

## Ruled out — measured, not assumed

- "The void cannot be reproduced here" was WRONG as a reason to skip the
  proof: it is true naturally (three device states all lit) but the forcing
  path the parked handoff sanctioned reproduces it exactly. The repro is what
  exposed the dead accumulator — the pins alone would have shipped a dead law.
- The census net was never the suspect: its accumulator increments INSIDE the
  dark branch, so it counts correctly; only the GL net's law was dead.
- `simulateDeviceLoss` (WEBGL_lose_context) exercises the already-proven #478
  contextlost path — it is not the open black-frame link and proves nothing
  about it.
- The 4 cometdrifthdcheck fails: environmental bloom/shake browser gates, red
  on main before this session; not chased (rule 3).

## Board moves during the session

- #9268 (grind-city slice, #9256) merged first per step 1b + resume-before-
  claim → origin/main c790d5b; its worktree auto-detached.
- #9257 claimed for slot c through the #8464/#8507 scout-claim exemption
  (FORGE_SCOUT=1, round-7 issue inside its window); the warden's 09:28Z
  "slot c cannot hold it" note predated #9256's merge and the squad gate.
- Ladder rungs 1-5 stayed empty all session; #9257 was the claimed item and
  the only ship. No second item claimed.

## What a player can play now

COMET DRIFT HD on a void box now races OUT of the void: two black beats and
the classic refuge takes the wheel mid-race — the dusk course lights up under
a sky that was never dark, and the race continues (BLAZE LINK and all). On a
healthy box nothing changes: the net stays blind on a lit frame, as the law
demands. GRIND CITY's stacks wear their corrugation in production too.

## Open questions (links only — #605)

- None filed this session. (#9155 remains AWAITING on lane qa — folded,
  never waited on.)