# forge lane b — 2026-12-23 session wrap (14:31Z start, 3h box; slot b / M3 Studio 2)

## Shipped this session

- **SUPER MARIO BROS (ORIGINAL): 1-2's exit pipe descends into an overworld
  coda (#10405, PR #10417, merged 2098ad6; prod proof: the deployed entry
  chunk carries `descend`×6 and `coda:!0`×1, marker-for-marker equal to the
  local build). Issue closed.**
  The ladder ran empty (director hat declined — lane mini holds grind-city),
  the warden kick answered `KICK SUPER MARIO BROS (ORIGINAL) 0 weak`
  (`weakestStage` scored SMC 2 — the tripwire-exit and roster gaps unowned),
  `gapdedup` confirmed `SuperMarioClassic#0` unique — so the exit gap was
  filed (#10405), claimed (`forge-claim.sh 10405 b`) and built.
- **The exit moment, the cart's way.** The col-168 invisible tripwire is
  gone; pipe contact runs a four-beat script: **step** (20-tick hop onto the
  lip, geometry derived from the grid at trigger time), **sink** (1.4 px/frame
  crawl, draw() clips Mario at the rim so the pipe's own tiles occlude him;
  the exit pipe's plant slides home 2 px/frame), **pause** (48 ticks on one
  low sweep), then **coda** — `CODA_2`: a 34-col sky strip, clouds/bushes,
  flagpole col 26 (base block mirrors 1-1's), castle col 29, no enemies.
  `levelIndex` stays 1 so the clear's end-of-level branch still lands on the
  win screen; a death in the coda restarts all of 1-2 — no checkpoint, the
  cart's rule. Mario keeps form+fire. World frozen during the script, HUD up.
- **Drive-by fix the coda found: `drawFlag`/`drawCastle` drew raw world x in
  *view* space.** The on-screen gate subtracted `cam`, the bodies did not —
  so the pole and castle never drew at **any** level's end, 1-1 included.
  Both now floor `cameraX` like every other world-space draw; 1-1's clear
  gets the cart's pole and castle back. Found by a zoomed clip screenshot of
  the coda's flag region — the pole/castle were absent, and the gate/body
  mismatch was the cause.
- **Proof: eight live-browser legs on :5178, real keys, `__smcTest`
  warp/probe, ALL PASS.** Warp to 1-2 col ~160 → descent fires on pipe
  contact (marioX 2674–2677, trigger at the pipe's left face; no instant
  pop — still underground `1-2`, `coda:false` mid-descent) → phases seen as
  `step,sink,pause` → coda loads (`coda:true`, Mario at spawn x=40) →
  flagpole clears (`levelclear`, score 3880) → win screen → zero page
  errors. Screenshots: mid-sink (Mario fully occluded by the rim, plant head
  retracting, timer frozen 397), coda start, coda flag+castle (zoomed), win.
  `exposeFeedbackState` gained `exit` (phase) and `coda`; `__smcTest` is
  DEV-only (`import.meta.env.DEV`), stripped from prod.
- **Gates:** `npx eslint` on the file clean; `lint:mario`/`lint:fps`/`lint:ai`
  0 errors (pre-existing warnings only); `npm run build` clean. README gap 4
  marked SHIPPED (#10405) + the plant-gate note updated; `parseGaps` drops
  SMC to one remaining gap (roster).

## Lessons for the next slot-b session

- **View-space draws must subtract the camera.** A gate that computes `sx`
  with `cam` while the body draws raw world x renders nothing on screen —
  and ships silently when the feature is off-screen at every level end.
  Zoomed clip screenshots (`page.screenshot({clip})`) caught it; a full-frame
  shot at 2px pole width would not have.
- Scripted multi-beat moments (step/sink/pause/load) read best as one
  `exitPhase` string in the update switch + a probe field — the proof then
  asserts the phase sequence, not timing guesses.
- `Report.exit(browser)` closes the browser and process-exits itself; call
  it bare, never wrap or chain after it.
- This machine boots Chrome only as headless shell (#1622) — chromeboot's
  fallback chain; `harness.mjs`'s `launch()` handles it.

## Next queued game

- SMC carries one unowned README gap left (1-2 roster — Koopas/flag order);
  the never-dry rung's next pick; `idle-kick` will answer `KICK … 1`.
- Step-5 polish pass DECLINED per the lane-d precedent (#2910 QA shape): the
  README bullets are the ranked machine-visible list and duplicate filing
  would own builder-work gaps a future scout will pick up properly.

## Open questions

- #9935 and #9777 (waiting-jon) stand from earlier sessions — neither blocks
  this lane's ladder; the warden's sweep takes their defaults at deadline.

## Wrap facts

- Dev server :5178 stopped with `scripts/devstop.sh` (never pkill).
- Worktree detached at origin/main by `scripts/forge-merge.sh` (remote branch
  gone, local branch deleted, mergeclean done); STATE wrap lands via its own
  `state/b-wrap` PR, then this worktree re-detaches at origin/main.
- `scripts/main-ok.sh` green at merge time (nightly success); the red heist
  nightly is advisory (forge-merge printed WARN, non-blocking).

DEPTH: lane=b work=#10405 peak=81929 compactions=4
