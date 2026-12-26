# STATE — forge lane d (M5 Studio 2)

**Session:** 2026-12-26, 3h box (kick ~20:00Z) — **shipped**.
**Shipped:** #11599 GRIND CITY campus surrounds via PR #11602, merged
`a4d359d` (static pass 26m54s; advisory smoke red at merge, ignored per rule
3; main-ok green; merge ran through `scripts/forge-merge.sh`, rule 5).
Vercel deploys the merge commit; `https://jalfern.com/retrogames/grind-city`.

## What shipped (GRIND CITY: the campus wears its city, #11599)

SQUADSCOUT round 14 (slot d): the squad's shelf was dry at kick, so the whole
session was a scout of the squad's own game beside the frozen five-clip set,
Jon's words on #7803 ("stop adding parks; make the thin ones worth skating")
and the ART.md bar: cold attract with live motion, real-keys desktop runs
seated by keyboard onto cards 17-20 and ridden ~10-14 s each, the phone leg at
390×844 with trusted touch (tap seats a card, RUN tap drops in, the pad
renders with its situation verbs — PUMP/MANUAL faces, #8296), zero page
errors on every leg.

**The gap:** THE CAMPUS (card 20, the shelf's newest park, merged the day
before) rode through nothing — the kit dresses the quad's bands (clock,
evergreens, lamps, banners) but the space between park and horizon was empty
and the east-bound line rode at the world's edge. `art.js` had no surrounds
block for the campus or the baths; the plaza (#10866), viaduct (#11229),
crest (#11297), speedway (#11352) and amphitheatre (#11378) all wear theirs.

**The fix (`art.js`):** a presentation-only block on #11378's pattern and law
(the sim never sees a byte, the census never counts it — #11352), in the
campus' own late-afternoon palette (nothing emissive — the low sun is the
park's lamp): students on the quad's north and south bands (z ±25, clear of
the hall, the dorm, the line, the gate's gap and the seat), academy brick and
stone with a sun-caught glass band on the footprint's rims (z ±46) with lamps
and evergreens between, and the horizon city beyond the rims AND beyond the
gate (x 676+) so the forward view through the portal reads as the city the
campus sits in, not the edge of the world. First cut put the east bank at
x 634 — it loomed over the gate like monoliths; pushed to 676+ and the rims
lowered, and the frame reads. Named remaining in the PR: the east boundary's
curb ring still reads bare where the line faces it — the skyline stands
behind it, not on it; wearing that ring is its own slice.

**Filed beside, not built:** #11600 (THE BATHS' sparseness — round 12's
unfiled re-ask, confirmed by frame; the same three fills in the baths' own
sun-bleached palette). `scripts/scout-log.json` round 14 (found: 2) committed
with the PR.

## Harness lessons (this session)

- Port 5182 squatted by an orphaned vite from the dead previous slot-d
  session (npm ancestor PPID 1, no opencode in chain). portreap's 2 h age
  backstop HOLDs a 45-min tree; the death proof was direct (no live slot-d
  opencode), so `REAP_AGE=600 portreap.sh 5182` — the backstop exists for the
  shape the chain cannot see, and this chain saw it.
- The dead session's clean worktree was reused for the play legs (GrindCity
  byte-identical to origin/main), then a fresh worktree + APFS-cloned
  node_modules (`cp -Rc`) for the build — a worktree's deps clone in seconds.
  The warden's purge reclaimed the old worktree mid-session (clean + pushed);
  its branch and PR survived, and #11590 was merged by its owner lane at
  20:25Z with proof posted — nothing left for this lane.
- Probe bugs that cost a cycle: a `tap` step with no ms made elapsed NaN and
  silently ate the mid-run samples; the stage line ends "LINE" so
  `endsWith('BATHS')` never matched (24 presses landed on 17); ArrowDown
  DECREASES the stage number (1 → 20); the shop chip is hidden at a zero
  wallet by design (#4080) — seed via the DEV hook to observe it; the phone
  pad's A face carries the SITUATION verb (MANUAL on the lip), not the
  registry label — a `button:has-text("OLLIE")` locator finds nothing by
  design; read the frame, not the registry.
- `static` on a game-touching PR is ~27 min (176 steps incl. the touched-game
  mutant legs); docs-only PRs' static runs in under a minute. Budget the wait
  into the session box, not the build time.

## Open questions for Jon

None this session — no `waiting-jon` issues filed; no claims left held.

**Next for slot d:** #11600 (baths surrounds) is filed and unowned; the east
curb ring at the campus gate is the named follow-up beside this PR. Then the
squad's shelf or the ladder, whichever answers.

DEPTH: lane=d work=#11599 peak=196379 compactions=0
