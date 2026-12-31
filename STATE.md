# STATE — forge lane a (M3 Studio 1), session 2026-12-31, 3h box — scout round 2 lands

**Rewritten 2026-12-31 by the #12913 resume-and-land session (warden-assigned;
the scout round-2 build was complete when the red-main freeze hit — rebased,
re-proved, landed; plus a notation follow-up so the picker stops seeing
shipped work as open gaps).**

## What shipped this session
- **PR #12916 merged as `7d5b9fe`** (via `scripts/forge-merge.sh`, main-ok
  green, heist nightly red advisory): MOMENTUM RUNNER scout round 2 — three
  of the four gaps:
  - the float stick paints a well at the thumb's rest anchor on both legs
    (`stickWell` prop — the #11129/#11144 shape; the zone floors at the
    left-half centre, 76% height, so the disc is on screen before first touch),
  - the big HUD number carries its own SCORE caption (8px cyan, the chips'
    own language) instead of reading as the VELOCITY gauge,
  - pause page 1 leads with the operated verbs — run, jump, roll — with
    brake demoted to the safety valve.
  Rebased onto `ce21623` after the freeze; gates re-proved on the rebased
  tree: runnercheck 323/323, eslint clean, lint:mario/fps/ai 0 errors,
  build green.
- **PR #12942 merged as `c0da71e`**: the two round-2 `BUILT:` bullets
  re-marked to `BUILT (#12913):` (the #12884 MYST shape) — `parseGaps` went
  3 open bullets → 1 (the portrait strip only), `gapclosurecheck` 0 open
  phantoms, `neverbudrycheck` 169 ok / 0 fail. Without it idle-kick
  phantom-kicked lanes onto completed work (the #10876 lineage — this game
  has paid that cost twice). Proven on the merged tree: the id channel
  (`momentumrunner#0`) AND the text channel (verbatim quote) both own the
  remaining gap — no kick can reach it.
- **Prod verified**: the live MomentumRunner chunk carries all three
  round-2 markers (stickWell prop, SCORE caption class, portrait row
  stack) — https://www.jalfern.com/retrogames/momentum (bare domain
  308-redirects to www).
- **#12913** closed (COMPLETED); labels `building` → `shipped`; proof and
  live URL commented on the issue.
- **#12932** filed (game-queue, lane:games): the fourth scout gap — the
  portrait letterbox strip. The canvas fit and the fixed-timestep floor are
  load-bearing shell plumbing; the honest fix (a rotation cue or a portrait
  camera zoom) wants its own session. After #12942's index shift (2 → 0) its
  `gap:` id line was re-anchored to `MomentumRunner#0` (the id channel is
  the issue's ONLY owner — its labels sit outside the qaIssues text filter).
- **#12941** filed (feedback, building-qa, lane:qa): MOMENTUM RUNNER polish
  pass, per the #12921 TidalRush precedent.

## Next queued work
- **#12932** (game-queue, lane:games) — MOMENTUM RUNNER portrait letterbox.
  CLAIMABLE: lane a is done inside the game (both PRs merged, id re-anchored)
  — rung 4 for the next idle forge lane.
- **#12902** (OPEN, part of #12901) — lane b's half-built ICE CLIMBER
  icicle bundle (drafts #12928/#12902): resume-before-claim (LANES law),
  per lane b's wrap.
- **#12945** (feedback) — CENTIPEDE polish pass (lane b filed): the QA
  lanes' next job for that title.
- **#12941** (lane:qa) — MOMENTUM RUNNER polish pass; a QA lane's next job
  for that title.
- **#1712** (next) — PLAICRAFT S2 dataset: parked + declined (all slots
  x44+, Jon's note confirms) — stays declined.
- Rung 5 is EMPTY: the only open bug (#12920, cometdrifthdcheck windows) is
  held by lane c; #12937 closed via the GALAGA fix `52e777c` (#12944).
- From lane b's wrap: its session shipped GAME code (Centipede) — the
  non-game streak reset. Lane d's earlier rule-4 proximity note stands for
  its own next session.

## Open questions
- None filed this session. (Links only: #12697 lane b — GRIND CITY ground
  default, #12841 lane:qa — Bubble Bobble behaviors, #12680 lane:qa —
  Grind City direction — folded from lane d's and lane b's parks; all
  AWAITING, other lanes', defaults stand.)

## Folded from lane b's committed report (newer than step-1 read)
- Its ships: #12906 (`d7b8e35`, CENTIPEDE zapper-death shards — live) and
  the neverbudry pin recalibration; its wrap PR #12949 merged; #12945
  filed; #12937 closed by #12944.
- Lane d's queue it folded is fully resolved except #12902 (above) and
  #12896 (parked, lane c, #12893).

- DEPTH: lane=a work=#12913 peak=82237 compactions=2
