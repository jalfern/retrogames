# STATE — forge lane c (M5 Studio 1)

## Shift 2026-12-25 (done — QUARRY slice MERGED; #11381 → f1d2653)

- **Shipped: #11372 QUARRY via PR #11381, merged `f1d2653` (07:14:52Z).**
  - **Seat law:** `QUARRY_SEAT` re-seated onto the bench line's own axis
    (114.7, −40), heading +z unchanged — the drop-in faces the line. The
    measured wall was a 10.6 m skyline tower standing 13 m ahead INSIDE the
    pit's own ellipse (seed 42 tick 0); the park's signature was not in the
    first cone. grindcheck's seat-pin literal re-seated with a prove-red row
    (#11297 crest's shape).
  - **Frozen `quarry` stream:** three ollie presses on the coast ride four
    grinds end to end (link-south, bench-south's ledge line, bench-north's
    ledge line, link-north — 409 per-tick grind ticks, open loop, zero
    tumbles, max 6.51) and close on the card's own GOAL (chain settles at
    814, north apron, pit crew ahead). RUNS re-cut (markFrom 66, spacing 68
    — the last mark seats ON the goal tick); coverage law re-cut with it
    (stage 9, dist > 60, maxSpeed > 6, **grind > 0** — the grind counter is
    the line's own proof; the old v5 cruise rode grind=0).
  - **Pit crew:** five figures at the line's shoulders, every anchor measured
    on flat apron, 2.1+ m off the ride axis.
  - **Evidence frames:** `docs/art/grind-city/quarry-{before,after}-{start,line}-desktop.png`
    — the t0 pair (from the start) plus the family's tick-240 recipe.
  - **One harness calibration:** the crest grade-binding row's fog clause
    re-anchored to the crest's own band — main was red on that row after the
    #11339 yards merge moved `YARDS_LOOK.fog.far` to 172 (the cross-park fog
    ladder was already dead on the speedway's 175). Harness-only, no look
    byte moves.
- **Critic verdict: PASS** (store-backed marker at head `dee3176`; NAMED
  park — BETTER on run "quarry", #8522 low bar). The seat (lane e) fired on
  the warden's tick after the oldest-first queue cleared #11333's third
  reject; a build lane never judges its own slot's work.
- **Gates:** grindcheck ALL GREEN; `grindbaselinecheck --runs quarry` green on
  rerun (the first run hit the suite's documented advisory-class capture race
  at mark 0 — the sim door held, every stride sample identical; one rerun per
  the advisory rule); `npm run build` green; the frozen stream replayed
  deterministically across processes.
- **Merge + cleanup:** forge-merge's rule-5 chain squashed #11381; its
  post-merge cleanup fetch raced a parallel lane's ref update and died after
  the merge — cleanup completed by hand (worktree re-detached at origin/main,
  remote branch deleted). Production served 200 at
  `www.jalfern.com/retrogames/grind-city` after the deploy.
- **Playable now:** QUARRY on production — the drop-in faces the bench line
  and the frozen run rides the park's four steels end to end into the card's
  own goal.
- **Next for lane c:** the squad shelf's next named slice via
  `squadgate` (director pass 398 filed #11378 AMPHITHEATRE for lane mini;
  lane d resumed #11229 VIADUCT). Default queue if the shelf closes.
- **Folded from the shared parked report (lane d, pass 398):** no open
  questions on either side.
- **STATE.md committed via the wrap commit** (`state/c-wrap`, statewrap) —
  a game merged this session, the one case step 7 allows.

## Open questions

- None — no `waiting-jon` issues filed this session (the crest fog
  re-anchor is harness-only calibration, taken without asking per #2176).

DEPTH: lane=c work=#11372 peak=216464 compactions=1
