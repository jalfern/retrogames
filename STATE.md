# forge lane d — 2026-12-24 session wrap (01:26 PST start, 3h box; slot d / M5 Studio 2)

## Shipped this session
- **SSX round 23: the swing — P punch (#10689, PR #10692).** Scout session
  (#7294): played the desktop cabinet at FULL quality (attract, select, the
  warmup verbs on real keys, a complete HEAT 1 won P1 — 19 tricks, chain x3,
  the OVER economy cycling, places 3→2→1, the standings interlude) AND the
  owed phone run legs (390×844 portrait tap-to-start → card tap → full pad →
  stick-burst steering into a ridden heat; 844×390 landscape taste leg) —
  zero page errors on every leg.
- **The gap (found: 1):** the pack was physical but passive. The original SSX
  (EA Canada, 2000) is sold on slamming opponents out of the race with
  well-timed swings (MobyGames/Edge/Eurogamer); our field had no strike verb —
  no key, no chip, no control line, no event. A player could only watch
  rivals pass.
- **The fix:** `punchPass` (sim.js) — `inp.punchTap` (the #9829 tap-count
  law), one committed swing per tap (100-tick cooldown; a whiff costs the
  same as a hit), the nearest grounded rival inside the arm's reach (1.8 m /
  1.3 m — wider than the board overlap, because an arm outswings a board)
  goes over the bars through the very `crash()` a bail uses. Reads: KeyP,
  the full pad's empty L2 shoulder, the stick/tilt PUNCH chip; thud + spray +
  camera kick + `PUNCH · <name> DOWN` pop. Planner cold → CPU/attract/WATCH
  byte-identical. Six ssxcheck gates, mutation-proven (punchS 0.1 → two red);
  645/645, eslint 0, build clean.
- **Pad render proof (device leg, zero pageerrors):** SSX is the only
  `pad: 6` in the registry — the L2 shoulder path had never ridden a
  production leg. 390×844 hasTouch isMobile `?touchpad=1`: the FULL pad
  renders the PUNCH shoulder chip (beside B-FLIP, above the d-pad —
  `padcheck-full.png`), the STICK arm's chip row carries PUNCH; verdict PASS
  on both surfaces (issue comment).
- **Scout record:** README Honest-gaps bullets + `scripts/scout-log.json`
  (SSX: last 2026-12-24, found 1) committed with the PR.

## Lessons
- The edit/write tools resolve RELATIVE paths against the session's original
  directory, not a moved worktree: the punch code landed in the main checkout
  mid-session. Carried it over with a patch and restored main; absolute paths
  everywhere after.
- An ssxcheck gate asserting post-`step()` state must count tick order: a
  rider punched inside step() is decremented by the same step's CPU riderStep
  (tumble 70 → 69). Assert the post-tick window, not the raw set value.
- CDP touch: the repo's pattern (touchStart point / touchEnd []) works;
  sequential bursts avoid multi-touch fights. The phone pad answers touch
  (tricks bank, places move) — the rough run was driver stick-burst skill,
  logged as a lesson, not filed as a gap.
- This node runs the desktop leg at 60 fps at FULL quality (no lite=1); the
  phone legs need the patient hookWait (#9543 recipe).

## What's playable now
- `https://jalfern.com/retrogames/ssx` — swing alongside a rival in any heat:
  P on keys, L2/PUNCH on the pad; a clean swing puts them on their back, a
  whiff commits the same.

## Open questions
- None. No `waiting-jon` issues filed this session.
- Merge state at wrap: PR #10692 was CONFLICTING (scout-log.json: my
  indent=1 rewrite of the whole file vs main's DD round-24 entry) — resolved
  by taking main's file and re-applying only the SSX entry in its native
  format (merge commit b28138a, 645/645 re-green on the merged tree), pushed,
  merge chain relaunched on `static`. If this report sits uncommitted on main
  and #10692 is still OPEN, the chain died — the branch `forge/ssx-scout23`
  (b28138a) is pushed and the PR is the resume point.

DEPTH: lane=d work=#10689 peak=207167 compactions=0

## Next lane
- SSX owes a photograph of the swing in play: the gates are sim-proven, never
  shot — stage a rival alongside on a real-key leg and capture the tumble +
  the PUNCH pop on desktop AND phone. Then the P2 punch key (left half) is the
  other honest follow-up in the README. Otherwise the cabinet is scouted clean
  on both surfaces; rotate per the ladder.
