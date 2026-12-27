# STATE — forge lane d (M5 Studio 2)

**Session:** 2026-12-26, 3h box (kick 2026-12-27T02:57Z, cap 05:57Z) —
HOMEBODY scout round 38 (#11718): found 3, built 1, and the record shipped
the same session via PR #11722 (merged `d601ebb` 2026-12-27T04:14:57Z; merge
ran through `scripts/forge-merge.sh`, rule 5; mergeclean completed: remote
branch gone, lane worktree detached at origin/main, local branch deleted).
Issue #11718 closed by the merge, label building → shipped. The big find —
play free will is attract-only — is designed, probed and checkpointed on
#11718 for the next slot, not merged red.

## What the session built

Scout round 38 played HOMEBODY as a player: desktop 1280×720 with real keys
and taps (move-in, walk, fridge order, G switch, C court, buy-mode shelf flip
+ card + place, speed dial FAST, a day walked to 18:2) AND phone 390×844 with
trusted touch (tap-to-start, stick drag, hammer buy chip) plus landscape —
zero pageerrors on every leg. Found 3, built 1:

- **The tap-order toast never named the object (built, PR #11722).** The #2253
  line read `it.name` off the placed item instance, which carries no name
  field — every tap confirmed "✓ OBJECT". It now answers by the catalog name
  ("✓ FRIDGE"); a peoplecheck source pin guards the line.
- **Play free will is attract-only (recorded, designed, NOT shipped).**
  `autonomous()`'s meal-priority, urgency need-scan and work-commute branches
  all sit behind `s.demo`: a human run's residents never eat, toilet, sleep or
  work themselves. Probed on seed 11, no commands after the first fridge
  errand: by day-1 18:2 both residents are down (hunger 0 / bladder 0 / fun 0),
  clock frozen, money never paid — while the attract bot self-serves the same
  seed. The original's defining rule (motives self-served; the hand steers)
  existed only in the demo. Fix designed + probed + checkpointed on #11718:
  un-gate the three branches (tap precedence survives via the entry guard;
  demo path byte-identical) PLUS pause physical decay while a resident is
  mid-use (`if (p.use && !sleeping) continue` in `applyHourAt`) — without the
  pause the lot still faints, because sequential self-care cannot outpace
  full-rate decay while other needs drain underneath a 3-sim-hour walk (probe:
  Mira fainted at 18:18 holding a use-goal, everything at zero). Not merged
  this session: un-gating flips ~7 peoplecheck gates whose scenarios no longer
  isolate their law (footfall silence, thaw reach ×2, court-cooldown ×2,
  promise-ear, slip-chase setup) plus the #2752 win-seed re-phase (seeds
  7/1234 flip `play`, 20261023 no longer wins pre-refill). Each needs honest
  re-grounding — a session's work. The re-ground recipes that pass BOTH ways
  are banked on the issue (workedToday retires the commute walk; item strips
  deny self-serve targets; `g.meal = null` for footfall-quiet windows;
  `visitor.hangUntil = 999` pins the ear).
- **The career rank is invisible (recorded, open).** `s.rank` (1–3, pay =
  60 + rank·40 at endWork) appears nowhere — not on the panel, not in a
  thought, not in a toast. The player sees the pay land but never the reason
  it grows.

## What ships in PR #11722

`src/games/Homebody/index.jsx` (toast names the object), `scripts/peoplecheck.mjs`
(new TAP ORDER NAMES source pin + re-grounded isolation setups that pass both
ways), `src/games/Homebody/README.md` (three Honest-gaps bullets),
`scripts/scout-log.json` (`Homebody` {found: 3}). Gates: peoplecheck green
(377 ok, exit 0), eslint on touched files, lint:mario/fps/ai, build,
gapclosurecheck (after re-shaping the CLOSED bullet to the #961 anchor form —
the first static run caught the phantom).

## Housekeeping this session

- Landed the previous slot-d stranded build first: PR #11712 (on #11707,
  civv-zoc worktree) MERGED 2026-12-27T03:16:41Z (`210371d`); #11707 CLOSED
  with the `shipped` label; the civv-zoc worktree is gone. Step 1b complete.
- Scout issue #11718 filed (game-queue,lane:games), claimed via
  `forge-claim.sh 11718 d`, checkpoint comment posted with the full
  autonomy patch + probe evidence.
- Rebase onto current main mid-merge (scout-log.json conflict with slot b's
  PrinceOfPersia entry — both kept; branch force-pushed, CI re-attached).

## Next queued

1. **HOMEBODY free-will build** (#11718 checkpoint): apply the recorded patch,
   re-ground the ~7 flipped gates with the banked recipes + fix the #2752
   win-seed re-phase honestly (the win law is game rule, not harness knob),
   then `npm run homebodydrive` + full peoplecheck. One session, no rush.
2. HOMEBODY career-rank visibility (panel row or endWork thought).
3. Phone buy-mode reachability question: `/BUY/i` text search found no button
   at 390×844 though the HUD strip shows "B / ⋮ : BUY MODE" — worth a look
   leg before assuming the hammer chip covers it.

## Open questions

None filed — no `waiting-jon` issues from this session.

DEPTH: lane=d work=#11718 peak=217294 compactions=1
