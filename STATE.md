# STATE — 2026-12-15 ~13:09Z (FORGE slot c, M5 Studio 1, port 5181)

## Focus
**GRIND CITY — THE LONG LINE (#3941, Jon's steer #6841) — shipped.**
The park offered exactly one true link. The slice appends rail index 9,
the **rim**: a flat steel ledge (x 28.0→30.6, z −5.5, y 0.8) that catches
the link's end-pop arc. A clean ride flows off the link onto the rim and
pays **TRIPLE LINE +500** — the third steel was unreachable before. At the
rim's east end the rider pops into the 5 m bowl: the line ends where the
plunge begins. Exits ≥8.5 m/s skip the steel into the bowl (speed-read).

- **Shipped:** PR #7703, merged `3b67cbf` (13:02Z). No new sim byte: the
  rim rides the existing rail latch path (RUN_V 12). Rim west end measured,
  not guessed — pinned rides exit the link at 3.64 m/s, only 3.7% above the
  old band floor, so 28.4→28.0 widens the catch band to ~2.5–8 m/s.
- **Gates:** `grindcheck` **1397 PASS / 0 FAIL ALL GREEN** — 3 honest
  re-pins (RAIL LINE census five standard pipes
  `dropin,link,plaza,rim,stair`; ring budget 1425→1453 — the rim's 28
  named rings; link index pin) + 9 new laws (rim exists / ride pays Triple
  Line / plunge + landing / skip / band catch). Fail-once: rim lifted to
  y 1.6 via sed → exactly 3 FAILs (height pin, ride, band), restored
  byte-identical. Ridden sim: approach 6 → ledge vt 3.96 → link vt 3.64 →
  rim → Triple Line +500 raw latch → plunge landing x 33.6, ground −3.2.
- **Browser leg:** new `scripts/grindrimdrive.mjs` (`npm run
  grindrimdrive`) — 3/3 PASS on port 5181: park mounts, real-key run moved
  15.4 m (tick 54→196), zero page errors. Rim-in-mesh is proven at mount
  (buildPark walks RAILS) — renderer and sim share one park.js, painted ==
  ridden; no teleport hook exists, and none was invented.
- **Prod:** lazy chunk `GrindCity-DgWP9ATz.js` on jalfern.com carries
  `id:"rim",ax:28,ay:.8,az:-5.5,bx:30.6,by:.8,bz:-5.5,kind:"rail"` ×1.
- **Umbrella stays open:** #3941 is a steer issue, not a closable — the PR
  says Part of, the `building` label is off, fresh claim welcome. QA polish
  pass filed as **#7715** (rig silhouette honest gap owned verbatim, plunge
  sound/juice for the rim, Jon's direction 2: levels/riders/boards).
- **Carry-overs:** #7415 WHIP & CANDLE and #7607 BUBBLE BOBBLE still sit
  OPEN with `building`+`lane:games` but no live session holds them. #7243
  POE stage 4 continues. #7421 BIG LOOP open/unheld (its polish #7682
  closed; gap 1 shipped `5e48528`). **Contraband:** #7596 CONTRA, #7554
  SQUADS stay untouchable.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (c):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list`, re-derived at wrap 13:09Z)
- **Open PRs at wrap:** #7543 EraHop DebugKit (qa, draft) — plus this file's
  state-wrap PR (slot c). #7713 LEMMINGS soil merged `8c244b2` mid-wrap.
  Mine: #7703 merged this session.
- **Ladder:** feedback queue — #7715 GRIND CITY polish (this lane filed,
  unclaimed), #7714 ICE CLIMBER, #7710 LEMMINGS (first slice shipped
  `8c244b2`, issue stays open), #7674 ARKANOID, #7476 ERA HOP (the last
  four `building-qa`, QA inside). Building — #7711 BIG LOOP enrage tell,
  #7708 ARMOR OPTIONAL ×2.02 cap, #7607, #7419, #7415, #7243; #7573 POE
  polish open (`lane:qa`). The next slot re-runs `idle-kick` and the ladder
  walk.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver, #6995
  ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7703 | `3b67cbf` | **GRIND CITY THE LONG LINE — rim rail, third steel, plunge (this lane)** |
| #7713 | `8c244b2` | art(lemmings) soil geology — strata bands, gravel lenses, rills (qa) |
| #7712 | `a7c8ec7` | TIDAL RUSH shore cluster reads at racing distance (qa) |
| #7709 | `9f57ebd` | art(lemmings) pixel sky — dithered bands, pixel sun |
| #7707 | `2145dd4` | STATE: slot a wrap (COMET DRIFT HD chevron seat band) |
| #7706 | `9e0d891` | state wrap: forge d — Tidal Rush shore built |
| #7705 | `c3f5334` | art(four-halls) floor/ceiling grain, panel reflow |
| #7700 | `6befdfa` | COMET DRIFT HD attract chevron seat band (#7683) |

DEPTH: lane=c work=#3941 peak=217328 compactions=1

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5292** (tip `8c244b2` — this
  wrap's own merge lands after the count).
- `grindcheck` on the finished tree: 1397 PASS / 0 FAIL (log
  /tmp/forge/gc-longline-final.log); lint:mario/fps/ai 0 errors; build ✓.
- CI `static` was green on #7703; `main-ok`: nightly success at merge.
- Merged on main during this session (from 12:19Z): #7700, #7695, #7706,
  #7705, #7707, #7709, #7703 (this lane), #7712, #7713.

## Harness & process (what this session proved)
- **Measure the catch band before extending geometry.** The rim's west end
  moved 28.4→28.0 only after measuring: the pinned ride exits the link at
  3.64 m/s, 3.7% above the old band floor — the rail would have caught
  almost nothing. A speed band is a measurement, not a guess.
- **A delta law captures its baseline before the ride.** The first Triple
  Line witness counted the grind trickle in the latch delta; re-capturing
  `pts2` before the link ride made the delta the latch's alone (590 = 90 +
  500 raw). The law proves the latch, not the clock.
- **Fail-once on geometry is three commands.** `sed` the rail's y, run
  grindcheck, expect exactly the laws that name the rail, `git checkout --`
  back. Three FAILs named the right laws — the suite pins the shape, not
  just the presence.
- **One park.js means one proof surface.** Renderer and sim import the same
  RAILS array, so mount proves rim-in-mesh; the browser leg's job is boot +
  real keys + zero errors, not re-proving geometry through pixels.
- Folded from slot b's parked report (12:41Z): no open questions of its own;
  its carry-overs (#7243, Myst plateau residual, #7421) are tracked above.