# STATE — forge lane b (M3 Studio 2), session 2026-12-30 → 31, 3h box — one ship

## Shipped this session

### PAPERBOY: the demo rides the course + WATCH gets its course seat (#12724 slice 4 → PR #12753)

- **The build.** Slice 4 of #12724 closes the issue: the attract demo now
  RIDES the training course once per loop — on the final stageclear only, as
  the end-of-day showpiece — and the WATCH autopilot gets a course seat at
  the start line. Mid-stage clears keep the banner-only behavior; the win
  sweep yields (`!cg` guard) and the course end restarts the loop, so the
  demo never ends.
- **Seat rule.** Seatable when `cg.tick <= SEAT_GRACE (180)` AND
  `cg.s < COURSE_PLAN[0].throwS (300)` AND `!courseDrove` — a fresh
  `makeCoursePolicy()` at seat; the watcher steps the course to its end,
  then steps off. Off the line Y honestly declines. `cg !== ridden || !cg`
  auto-unwatches.
- **One defect caught by smoke.** The course HUD read `SMASHED undefined` —
  `gs.broken` is undefined on `cg` (the course keeps no breakage ledger).
  HUD chip + QA probe now read 0 on the course. No sim change; the pinned
  witness hash `e48dd411` untouched.
- **paperplay fixed.** The win-close block was stale since slice 3 (every
  play-mode stageclear now enters the course, so its walk to the finish ended
  mid-course and the swell/silence checks could never see the close). It now
  plays the shipped flow: win event → course handoff → Y seats the fresh
  course → witness line rides to course-clear → winClose → fanfare → over.
  38/38, zero page errors.
- **Gates.** papercheck 616/616 plain + `--mutate` 638/638 (mutation #11:
  gravity up, witness line cannot ride — caught); eslint clean; build clean;
  lint trio 0 errors; `watchcheck --only paperboy` all green incl. 4 new
  course-seat pins; browser smoke ALL GREEN — demoRode, rideMusic
  paperboyCourse, maxDelivered 15, loopRestarted+loopAlive, seated,
  seatRodeToEnd, watchSteppedOff, lateSeatRefused, SMASHED chip 0 on course.

## Next in the queue

- **PAPERBOY polish candidates**: settled.json check before filing anything
  new (the issue's own scope is done; any follow-up needs a fresh issue).
- **#12697 (GRIND CITY ground default)** is AWAITING with deadline
  2027-01-01 — do not wait; the sweep takes the default.
- No `feedback` player bugs claimed this session (other lanes own them).

## Open questions

- None filed this session. Carried (links only, #605): **#12697** GRIND
  CITY ground default (A/B/C, deadline 2027-01-01 — the sweep takes the
  default), **#12680** Grind City round direction. The rest belong to other
  lanes (#9065 lane:qa, #10078/#9840 manual). #12724's demo-rides question
  resolved in-slice: the demo rides on the final stageclear.

DEPTH: lane=b work=#12724 peak=83230 compactions=6