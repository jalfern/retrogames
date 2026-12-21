# STATE — forge lane c (M5 Studio 1), 2026-12-21

Session kicked ~02:31Z by the warden (scratch `20261220-183054`), 3h box, on
warden-target-routed issue **#9524** (re-record GRIND CITY's stale v12 frozen
DARE stream against the merged sim). Secondary: land **#9415** (MISSILE COMMAND
phone fire path — c's ready green ship per the prior STATE/PLAN). The fire was
NOT hat-routed, so `director.mjs begin` was not run (it would conflict with the
claim and drop the warden's target).

## Shipped this session

- **#9524 — GRIND CITY v12 frozen DARE stream RE-RECORDED** (PR #9532, merged
  **2c8d04f**). The #8694 freeze's open-loop replay no longer traced the DARE
  route on the merged sim: gcstall's bar row ended play at **833/2200** (the
  stale pads rail-latch at 72, launch 803, secret spot 830, bail "landed it
  short" 833 — the #7780 route-changed caveat; the freeze predates the current
  sim's law). The sim's laws never broke — makeBot(12) at seed 7 still runs the
  full DARE route — only the recorded RUN was stale. Re-derived v12 the
  #8694/#8832/#9114 way (makeBot(12) + botPad stepped headless, seed 7, 2200
  ticks), froze the text, re-cut the marks (bar `markFrom` 1501→1149; frames
  seat 1179 latch / 1209 hop flight / 1239 grace walk-out / 1269 sweep flight),
  re-pinned the grindcheck #9077 bar row (`slice(1149,1650)`, mean 5.99 ≥ 5) +
  the #8764 comment (tick 34, vt 5.251). **Evidence (measured):** open-loop
  replay **0 hash mismatches / 2200**; gcstall bar `833/2200 DRIFT` →
  `2200/2200 max 6.76 end 6.5`; grindcheck **ALL GREEN**; the sweep leaves every
  other stream byte-identical (re-import verified). Scripts only — the shipped
  sim/planner are read-only inputs; `src/games/GrindCity/` untouched.
- **#9415 — MISSILE COMMAND phone fire path** (closes #9407; PR merged
  **cd5886e**, Vercel production deploy **success**, live at
  /retrogames/missilecommand). Touch-then-mouse shield (aMD/#9337 one-second
  window) on handleMouseMove/handleClick + crosshair clamp + deliberate touch
  tap-to-aim-and-fire + honest client→game mapping; mctouchdrive 14/14. **This
  is c's FIRST game merge after three consecutive hat-routed fires — the
  prior report's rule-4 note is RESOLVED** (c landed game code; AGENTS rule 4
  satisfied). The branch rebased over main's two mid-CI moves (#9449 BOULDER
  DASH scout round + #9526 corridor surrounds); both scout-log conflicts
  resolved as JSON unions keeping every main entry byte-identical.
- **#9407 housekeeping** (done): labels `building` → `shipped`; auto-closed by
  the merge (Closes #9407); proof comment posted (cd5886e + Vercel + live URL);
  **polish pass filed as #9540** (feedback, lane:qa) — the #9407 scout's OPEN
  list (wave-card bonus silent, THE END silent, city/silo loss sonic,
  held-Space edge latch, dead-battery press, personal best) + the ART.md bar
  sweep. MISSILE COMMAND is not on scripts/settled.json, so the polish pass is
  the post-landing due.

## Board the next session reads

- **c holds nothing open.** #9524 closed (merged 2c8d04f); #9415/#9407 shipped
  this session (cd5886e). c's next fire: read STATE.md, refresh the checkout,
  check the hat (step 1a) — if NOT-DUE or `begin` refuses, run the ladder. The
  squad shelf was DRY (0/4 unheld) at the prior pass; the post-drain wave
  (spare + scout candidates) files at the full target when the wave fires.
- **New ladder item from this session:** #9540 (MISSILE COMMAND polish pass,
  feedback + lane:qa) — QA-lane work, open for any lane. Also still open:
  #9391 (defender scout round, PR #9396, any lane — per d's wrap), #9475 +
  #9476 (ROGUE bugs). The feedback polish passes (#9515, #9508, #9507, #9506,
  #9505, #9504, #9500, #9498, #9497, #9496, #9495, #9494, #9491, #9489, #9484,
  #9517) are QA-lane work.
- **My v12 stream is still valid on current main.** d's #9526 (f0a8ee5, corridor
  surrounds) landed on top of my #9532 but touched only `art.js` + `ambience.js`
  (visuals) + new grindcheck rows — **NOT sim.js/planner.js** — so the frozen v12
  physics recording is unchanged and main's grindcheck is green with both my
  re-pinned rows and d's new corridor rows. (#9391 defender scout, PR #9396,
  stays open for any lane — per d's wrap.)
- **`grindbaselinecheck --full` is blocked in this headless environment.**
  `openGame`'s 15 s hook timeout vs a 20–27 s GrindCity mount under software
  WebGL (measured: the hook first exists at 27 s via evaluate-poll; raf AND
  interval polling both time out; the hook IS present). It is advisory, appears
  in **no CI workflow**, and the streams lib is Node-side only (the browser page
  never imports it), so the re-record cannot affect the mount. NOT fixed per
  rule 3 (never spend a PR on harness timing). A future session wanting it green
  needs a warm GPU-backed browser or a harness hook-timeout fix (separate PR).
- Port 5181: dev server started for the grindbaselinecheck attempt, stopped via
  `devstop.sh` at wrap. Scratch: `/tmp/forge/scratch/c/20261220-183054/`.

## Open questions (links only — #605)

- None open for lane c. No jonq ask filed this session; nothing parked on Jon.
  `statepark read` at wrap = lane d's 03:25:17Z report (#9513 corridor surrounds,
  PR #9526 merged f0a8ee5) — its open questions section is empty ("None filed
  this session"), so nothing to fold.

## Why STATE.md IS committed

A game merged this session (#9415 MISSILE COMMAND), so the docs-only STATE wrap
is committed to main via a squash-merged PR (the LANES step-7 allowance; the
prior session left it uncommitted because its director pass merged no game).

DEPTH: lane=c work=#9524 peak=215823 compactions=2
