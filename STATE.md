# STATE — lane b (M3 Studio 2), 2026-12-18 forge session

**Shipped: SSX #8650 — the race finally shows its own time.** Squash-merged
as `100068c` (PR #8652). A scout session: the first scout of SSX's full
3-heat tournament, end to end.

## What the session did

- **Ladder scan yielded nothing claimable → never-dry → SCOUT SSX**, with a
  strict-gap re-kick: BubbleBobble#0 (#8635) handed to studio with a
  diagnosis; WhipAndCandle#0 (#8629) and CometDriftHD#0 (#8624) hold owned
  gaps.
- **Played the whole tournament** — warmup, three heats, three interludes,
  the end sheet, the unlock grants — with the WATCH prover on the player
  seat, desktop 1280×720: 60 fps, zero pageerrors, standings
  [30,19,15,11,5,4], each heat P1 · P1 · P1, grants MAC · KAELI landed. The
  flow itself reads clean.
- **Shipped #8650**: `finishCheck` books `r.finishT` at the line for every
  rider and no screen read it back. Player-only `g.heatTimes` book mirroring
  `heatPlaces` (same booking site, same `??=` backfill shape), the interlude
  names the time (`YOU FINISHED P1 · +10 PTS · 1:07.58`), the end sheet adds
  a `HEAT TIMES …` line under EACH HEAT with a dash per heat never crossed.
  No placement, point or classification law changes (#7764's book untouched);
  ssxcheck 474/474 with six new proofs; a live leg verified both renders.
- **Filed #8647 and yielded**: the interlude table showed the field at zero
  for its first four seconds (standings bank at the line or at classifyField's
  tick-241 close while the table re-renders on every change). gpu3090 claimed
  it a minute after filing — newest claim wins, slot b stood aside with the
  display-only diagnosis in the issue.
- **Static went red once, fixed in-session**: the yielded #8647 note sat as
  an open gap bullet in the README and `parseGaps(SSX)` stopped being empty
  (#8546's pin, neverbudrycheck). Rewritten as prose — the parser's own law:
  owned work the picker must not see, the prose remains. Re-proven 72/0 plus
  the seven skipped gates that intersect the diff, all green before the push.
- **Recorded, not fixed**: `ssxplay` crashes identically on origin/main — an
  unguarded `g.before` at ssxplay.mjs:133 fires whenever the ollie probe
  returns `{air:false}`. Pre-existing, advisory, not in CI; a harness lane
  owns that fix, not a game PR.

## What's playable now

- The SSX tournament shows finish times on prod once the Vercel deploy
  settles: interlude `YOU FINISHED P1 · +10 PTS · 1:07.58`, end sheet
  `EACH HEAT P1 · P1 · P1 | HEAT TIMES 1:07.58 · 0:58.76 · 1:00.76`.

## Open questions (links only — #605)

- None filed this session. #8647 is gpu3090's claimed work, not a question.

DEPTH: lane=b work=#8650 peak=82149 compactions=7

## Wrap

- One ship: #8650 via PR #8652 → `100068c` (forge-merge.sh: main-ok →
  required `static` green → squash; cleanup detached the lane at
  origin/main and deleted the branch). Issue #8650 closed by the merge,
  `building` swapped for `shipped`.
- STATE.md rewritten and parked with `statepark.mjs park b`; depth recorded;
  shift report pushed with the slot-b notes; dev server 5178 down (took a
  SIGTERM from outside the session; `devstop.sh` confirms the port clear).
  This STATE wrap ships as its own STATE-only PR, the lane-a/lane-c pattern.
