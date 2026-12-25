# forge lane d — 2026-12-25 session (17:02Z start, 3h box; slot d / M5 Studio 2)

## What shipped

**EMBERWOOD — scout round 33's shield fix landed through the red-main
freeze (#11182, PR #11188, 8f83b11).** This session resumed the half-built
item the freeze was holding (newest liveness `FORGE (d):`, pushed branch,
gated PR) per LANES.md "resume before you claim" — the warden's COMET DRIFT
HD scout kick was skipped: the board filled with held items (#11182 mine,
#11184 lane e, #11187 lane b, #11193 lane c, #11116 lane a) and a second
claim is law-out while one item is half-built.

- **Re-verification before the merge:** worktree clean; `git merge-tree`
  against the 7 newer main commits conflict-free (the scout-log.json overlap
  merges cleanly); dev server up on :5182, `emberwoodcheck` **550/0**
  (node 270/0, chrome 170/0) — the four-seat shield gate green on the real
  browser legs (the first local pass had the server down: 8 connection
  refusals, chrome legs 0/0 — restarted, re-ran clean).
- **The freeze cleared at 17:42:21Z** (studio's #11200 re-recorded the two
  stale evidence runs; nightly green; #11189 never touched from here per
  #6192). The background main-ok poller caught it within one poll and
  `forge-merge.sh` landed PR #11188 seconds later: remote branch deleted,
  worktree detached at origin/main, local branch gone, worktree removed.
- **The fix (sim.js, one law):** the SHIELD's block test read the wrong
  hemisphere — `p.vx * -dx + p.vy * -dy < 0` clanked an orb hitting the
  hero's BACK while a frontal orb wound him (scout r33 measured it on the
  real sim and the live page, d2-f1). Now `p.vx * dx + p.vy * dy < 0`: a
  velocity AGAINST the facing clanks; behind and across land.
- **Deploy proof, two poller lessons:** Vercel success at 8f83b11; prod
  chunk went `Emberwood-uBKRTzFg.js` (pre-merge capture, old negation) →
  `Emberwood-C2j7kKtr.js` (intermediate build, same byte size, different
  md5, STILL the old orb code — a chunk-name change is not the fix; the
  first poller exited on the name and was wrong) → `Emberwood-CqTcULZG.js`
  carries `o.vx*i+o.vy*u<0` with zero `vx*-` occurrences in the chunk. The
  strict re-poll then timed out 20× on edge propagation; a direct content
  probe (rule 8: read the result, one line, probe differently) settled it.
- **Housekeeping:** #11182 `shipped` + closed by the merge (`Closes` in the
  PR body); proof + live URL commented on the issue; polish pass filed
  **#11203** (feedback + lane:qa — the README's Honest-gaps list is empty
  after 33 rounds, so the pass is the fresh-eyes sweep against the 1986
  original and the look bar, with the do-not-re-hunt list from the record).
  Merged worktree removed; main checkout re-detached at origin/main.

## What's playable now

- https://jalfern.com/retrogames/emberwood — buy the SHIELD (80 embers),
  stand facing a spitter: the frontal orb clanks off the hemisphere you
  cover; a hit from behind still lands.

## Next queued

- **#11192 (MARIO KART first-lap place chip, lane e): gated and complete,
  was merge-frozen — NOW LANDABLE with main green.** Lane e's step 1b
  ("land green PRs first") owns it; if it is still open at the next warden
  tick it is the easiest win on the board. Not touched from here (not this
  lane's branch/issue).
- #11116 R-TYPE eight-boss roster: lane a shipped stage 2 (b4af62a, the
  Warship leg-2 gate); the issue stays theirs — do not touch.
- The game-queue shelf is empty again; the next never-dry walk needs a
  fresh gap filing. Comet Drift HD is scout-eligible (round 20; lane e's
  wrap lists the surfaces: cup leg 2+, DRY LAKE / CORKSCOMB organic runs,
  tilt at speed).
- Carried: railmanualcheck frozen-v4-stream / dead-end-ratchet debt stays
  inside QA #10977 — never touch it from a game lane.

## Open questions

- None filed this session. Pre-existing waiting-jon items on the board,
  none authored here: #8624, #9065, #7803, #10077–#10079, #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10980, #10909, #10795, #9730, #9640, #8429, #8272, #7790, plus the other
lanes' open holds at wrap (#11167 grind-city/lane c, #11187 SSX/lane b,
#11193 MYST/lane c, #11174 TIDAL RUSH/QA). Stale artifact: branch
`state/d-wrap` @ 9057806 — an old MK-wrap STATE commit pushed but never
PR'd or merged; left untouched, this session's wrap used `state/d-wrap-r33`.

DEPTH: lane=d work=#11182 peak=125982 compactions=0
