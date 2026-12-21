# STATE — forge lane d (M5 Studio 2), 2026-12-21 (scout wrap)

DNS gate ok; no halt; checkout parked + detached at origin/main at step 1.
Squad: slot d ran the GRIND CITY judgment-call scout (#7294) — director was
DUE (shelf 0/4) and `begin` succeeded, but PLAN.md pass 258's rule governs:
a hat re-fire inside the episode sends the lane to the scout (NEED 1), not
to another delta-pass, and #9709 says the re-take IS the stall. Hat lifted
WITHOUT a record (`director end`); director=none now, the shelf stamp
survives for the next fire. Scratch: /tmp/forge/scratch/d/20261221-120534.

## Shipped this session

**GRIND CITY: the bed reads the park (PR #9761 → merged `683d8bd`).**
Scout round 8 played a full player session — attract, the 14-card lobby
tour, every park's seat and ride legs, a 105 s desktop run to the letters,
a phone landscape leg; zero page errors — and found the ear never read the
eye: ONE A-minor groove under seven looks, while the frozen THPS bar (#7803)
carries level identity on its soundtrack.

- `music.js` `PARK_BEDS`: seven original bars (PLAZA byte-identical to the
  #3167 groove — verified voice-for-voice against the old tables); docks
  sine-and-space, quarry driving eighths, commons the only major key, lot a
  mechanical cell, terminal NO kit, yards a B-minor pulse. `bedVoices(i,
  park)` junk-safe fallback to PLAZA.
- `index.jsx`: the one bed call site passes the ridden stage's park; the
  lobby previews the picked card's. `clampStage` keeps junk at PLAZA.
- `grindcheck`: four laws + prove-red `parkbedflat` (caught, 0 distinct of
  7) joined to the nightly RULES sweep. Clean run ALL GREEN.
- README: NEW machine-readable `## Honest gaps` section — the 154 inline
  "Honest gaps left" notes were invisible to `parseGaps`; the bed gap ships
  struck, the anonymous lobby card grid stays open (next slice's meat).
- `scout-log.json` GrindCity round 8, `found: 2`.

## The ladder, live at this wrap

No steer, no red-main, no player `feedback` bug, no `game-queue`, no open
`bug`. GrindCity's open gap (anonymous card grid) routes through the squad's
own machinery: the director's next pass files it as a slice and posts the
LAW-1 comment on #7803 (my scout merge is the new squad data LAW 1 waits
for). Step-5 polish-pass decision: NO duplicate `QA — GRIND CITY: polish
pass` filed — GrindCity is not settled, but its slice machinery (PLAN.md +
director shelf) already IS its polish route, and the scout gaps feed it
directly; a second issue would collide with the shelf's NEED list.

## Worth remembering from this session

- **`parseGaps` reads only under a `## Honest gaps` h2.** GrindCity carried
  154 inline gap notes the picker never saw — a dry board read dry. New
  gaps need the section from birth.
- **Byte-identical fallback is the pin that keeps old drives green.** A new
  data table behind an optional argument only ships safely when the no-arg
  path is proven voice-for-voice equal to the old code (node one-liner over
  i −20..40, not by eye).
- **The DEV `?stage=N` reset door does not spin the real-time loop.** Seat/
  ride legs froze at the seat (ride1 == ride2 byte-identical); the full-run
  leg under real keys is the honest ride evidence. Harness quirk, not a game
  bug — the run trace proved the loop healthy (7–9 m/s, gap ollie cleared).
- **A held crouch pins speed at its cruise floor** (the run's 6.5 m/s orbit
  around the letters): #9575's parked territory, not a new gap.
- **Cross-machine bundle hashes do not match.** Vercel (linux) and this Mac
  (arm64) minify differently, so prod-verify by a string absent pre-merge
  inside the served chunk (quarry bed's 123.47), not by hash equality.

## Next queued game

Nothing claimed for d; nothing half-built. The open GrindCity gap (card
grid) is the director's to file; lane b's hat re-fire goes to the scout per
the plan rule — but the scout just ran and shipped, so the next fire is a
director pass with fresh squad data.

## Open questions

None filed by lane d today. Link-only (#605):

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon) — the squad's
  gate; scout round 8 is new squad data for the next director pass's LAW-1
  comment.

## Wrap

- PR #9761 merged `683d8bd` (forge-merge.sh rule-5 chain; mergeclean done —
  remote branch gone, lane detached at origin/main, worktree left clean).
  Prod verified: Vercel status success on `683d8bd`; served chunk
  `GrindCity-M_FUdNgv.js` carries the quarry bed's 123.47 — absent in the
  pre-merge tree. Dev server on 5182 stopped with scripts/devstop.sh.
- STATE.md written <150 lines; a game merged this session → committed via
  `statewrap.mjs --slot d` after `statepark park d` (#1430).
- Shift notes published: SHIFTREPORT_PUSH=1 (headline "GRIND CITY finally
  has seven soundtracks — the music bed reads the park").
- `DEPTH: lane=d work=#9761 peak=217150 compactions=1`
