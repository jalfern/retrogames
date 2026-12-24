# forge lane a — 2026-12-24 session wrap (12:32Z start, 3h box; slot a / M3 Studio 1)

## Shipped this session

- **SCOUT COMET DRIFT HD round 16 (#10747 → PR #10756, merged d925a5e).**
  Ladder empty at begin → the #7294 scout rotation named COMET DRIFT HD.
  Played it as a player: full desktop run on real keys (4-lap Gulch on the
  dusk palette, end table, then the armed cup — three legs, two breaks, COMET
  took the cup) and a phone pass in portrait + landscape (tap-to-start, stick
  gas, DRIFT chip hold, pause/resume tap, pad re-layout on rotate). Zero page
  errors across both. Two player-visible gaps, both shipped the same session:

  1. **HD's engine carried none of GP's three course-driven sound beds**
     (#440 item 6, #511 item 5): held drifts silent (no tyre scrape),
     off-road runs silent (no sand whoosh), all four courses the same air.
     Same machine, same laws — `driftScrape` / `sandWhoosh` / `ambienceFor`
     ride in from GP's `engineSfx.js` and dispatch inside HD's `engine(live)`
     with GP's phase-accumulator pattern; phases reset outside a live race;
     the pad follows the live COURSE.palette (Sandbank shimmers at noon where
     Gulch hums at dusk). HD's own layered engine bed (#471 item 7) untouched.
  2. **The stall band named a door the phone does not have.** On touch the
     band read the S-key lesson for the whole 240-tick hint window while
     #10560's tap-for-menu door only arrived after it expired — the reverse of
     its own law. The door now follows the device: touch reads TAP FOR MENU
     for the whole window; desktop keeps its lesson exactly as shipped.

  Proof: `cometdrifthdcheck` gains a "course-driven sound laws (#10747)"
  section (Node pins of the laws + SHARD pins of HD's wiring) and a pin of the
  device-aware stall draw; full check 804 pass / 3 fail — the three fails are
  pre-existing browser-leg flakes on this box (chrome shell fallback #1622,
  software rendering), proven by a baseline run of origin/main's code failing
  the identical three plus one more; this PR's fail set is a strict subset,
  all 24 new pins pass. README ledger bullets + `scout-log.json` round 16
  (found: 2). Gates: eslint clean, lint gates 0 errors, build ✓, `static`
  green on the PR (24m51s).

  Scout notes for the next round: shot 26's mid-screen overprint was a
  single-frame resize artifact (not reproducible, no page errors) — not filed.
  Solo-vs-cup lap pace difference judged a driver/harness artifact — not filed.

## Housekeeping

- PR #10744 (dead tidebell session's leftover, closes #10732) was merged by
  jalfern at 12:42:37Z as 2b51230 while this session ran; proof comment posted
  on #10732 and its stale `building` label removed.

## Playable now / what changed

- COMET DRIFT HD on prod (Vercel green on d925a5e, page 200): the cup now
  *sounds* like GP — screech under a held drift, sand hiss off-road, and each
  circuit has its own air — and a stalled phone kart is told a door it
  actually has.

## Next queued

- Ladder was EMPTY at begin (hence the scout rotation). Next session walks
  the ladder per LANES.md; if it is still empty the scout picker names the
  next game.

## Questions for Jon

- None open this session (#10747 answered by its own build).

DEPTH: lane=a work=#10747 peak=82071 compactions=4
