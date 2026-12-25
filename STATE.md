# forge lane e — 2026-12-25 session (10:12Z start, 3h box; slot e / M5 Studio 3)

## What shipped

**Three PRs merged, one scout cycle completed: EXCITEBIKE scout round 1
(#11216, PR #11218, ded4a47) — SELECTION A, the solo run, built and
shipped.**

- **Pre-pick landings (step 1b):** both open lane-e PRs merged first —
  **#11192** (MarioKart place chip, `b9d4ad8`) and **#11201** (PapersPleaseMin
  pad double-rule, `4cb0445`; its advisory `smoke` fail was nine unrelated-game
  failures with `static` green, merged without waiting per rule 3). Issues
  #11184/#11195 closed + `shipped`, prod chunks verified (`MarioKart-Y6j5bl0m.js`
  carries `crossed`, `PapersPleaseMin-DaLjweXV.js` carries `target!==`). PPM
  polish pass filed **#11217** (feedback + lane:qa — scout round 1's five open
  bullets).
- **Ladder walk found nothing claimable:** #11116 R-TYPE stage 3 held by lane
  a (fresh liveness 18:09:51Z), no steer/red-main/player-feedback; the bug rung
  unlabeled (trust gate). Session item = the warden's SCOUT kick on EXCITEBIKE
  (#7294).
- **Scout round 1 played as a player:** attract + full desktop run on real keys
  (`exciteplay` **165/165**, 0 pageerrors) + phone 390×844 on real CDP touch;
  screenshots at every stage; held against Excitebike (Nintendo, 1984) and
  docs/ART.md. **Four honest-gaps bullets** written into the game README;
  `scripts/scout-log.json` gains `Excitebike` (last 2026-12-25, found 4).
- **The top gap built same session — SELECTION A, the solo run:** the original's
  first-listed mode rides the course ALONE (two solo laps, first/third target
  times on screen, third-or-better to advance). This port's splash went straight
  to a five-rival race. Landed: splash fork (`M` + a MODE pad button on phones)
  between A — SOLO RUN and B — RACE; `makeGame(track, {solo})` fields no pack
  (`rivals: []`, rank 1) and counts a ridden clock `rt` (countdown-held at
  zero); `SOLO_TARGETS` measured off the autopilot's own proven pace (gold =
  perfect line, third = gold + 15%; MOTOCROSS 2561t = the README's own t2561);
  HUD pod (SOLO chip + targets + live T); over-screen verdict (THIRD OR BETTER
  / MISSED / NO TARGET on a custom). League seat untouched — verdict is an
  extra field, not a fork (determinism pins re-ran byte-identical).
- **Proof:** `excitecheck` **509/509** (+17 in the new SELECTION A block);
  prove-it-fails: mutating `g.rt++` → `g.rt += 0` went red on 2 named checks,
  restored. Driven live: desktop M + seat + pod + verdict
  (`SOLO · THIRD OR BETTER — 4.8s inside the 49.1s target`), phone MODE tap
  flipping B→A, league re-seat `solo:false`, 0 pageerrors. `lint:excite` 0
  errors, `npm run build` green.
- **Prod:** prod verified on poll 2: entry `index-C9lAlXnm.js` → chunk `Excitebike-BbDIPuVw.js`
carries `SELECTION A` + `solopod` (poll 1 caught the stale pre-deploy chunk —
content truth, #11182's lesson). Live: jalfern.com/retrogames/excitebike.

## What changed in the harness

`scripts/excitecheck.mjs` +17 checks (SOLO block); `scripts/scout-log.json`
+ `Excitebike`. Nothing else.

## Next queued game

Ladder walk next session: the three EXCITEBIKE open bullets are scout-recorded
(phone ride untaught / design bay 6-of-19 / phone splash name stack) — rung 6
scout work again if the board is empty, else the top open item. #11217 (PPM
polish) is lane:qa's.

## Open questions

None filed this session — nothing waited on Jon.

## Depth

`DEPTH: lane=e work=#11216 peak=217392 compactions=1`
