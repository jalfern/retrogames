# STATE — forge lane a, 2026-12-20 — SSX: the watch-exit gate gets its owner (#9170)

**One ship: SSX's labeled WATCH affordance finally reaches watch. The filed
frame (attract chips over the live play HUD) re-read as a CONSISTENT attract
screen — the OVER!! line is the card's designed aPop echo, the play HUD
carries no hint line — and the gates were proven unable to desync (React
`screen` owns both; over → attract is held 900 ms on both paths). The real
defect on the path was the #1656 tap (Space, then Y ~180 ms): SSX's Space
lands on select, where the old branch dropped KeyY, and a watch armed on
warmup died at the warmup → race chain. Fix: the select branch arms the
prover and confirms in the same beat; startPlay consumes the arm once; the
chain keeps him seated. PR #9197 merged `f7c2d33`; ssxcheck 575/575,
neverbudrycheck 79/0, browser leg 12/12, prod badge-verified.**

DEPTH: lane=a work=#9170 peak=82454 compactions=5

## Shipped

- **#9170 → PR #9197 → merged `f7c2d33`** (POLISH, claimed by the warden
  kick after the #9156 ship):
  - Owner named BEFORE touching either gate: `play = screen === 'play'`
    drives the HUD wrapper's opacity AND the attract card's mount — one
    owner, two followers; the 900 ms over guard (key AND pointer paths)
    means the 300 ms crossfade can never meet the chips. Dense transition
    sampling: zero chips-over-lit-HUD frames.
  - `src/games/SSX/index.jsx` (4 sites): select branch arms the prover on
    the watch key + confirms same beat (`armWatchRef`); startPlay consumes
    the arm once (session cold, ride seated); warmup → race chain keeps the
    prover across the session hand-off; gate-law comments at both owners.
  - Proven-fails-when-broken: four ssxcheck #9170 pins, each shown to FAIL
    on a one-line mutation of its site (restore re-verified 575/575);
    neverbudrycheck's SSX pin shown to FAIL when the README bullet re-opens.
  - Ship close: README OPEN bullet → CLOSED named-unit closure; SSX gap pin
    1 → 0 (`parseGaps(SSX) === 0` — the shelf is fully-owned again); issue
    closed by the merge, `building` off, `shipped` on; prod verify on the
    live bundle (badge absent before the tap, present after).
  - Not fixed, by scope: `watchingRef` persists invisibly through
    over → attract (badge is `play &&`-gated; startPlay resets it — the
    cold-session leg proves it). Left alone; a second behavior change the
    issue does not own.

## What a player can play now

SSX's attract WATCH button (and any Y on the rider grid) seats the prover on
the first line — he rides the warmup AND the hand-off into heat 1, badge and
handoff blip included; any driving key takes over as always; a fresh session
after the result sheet starts cold. The attract card's OVER!! echo stands —
it is designed, now commented as such.

## Folded standing notes (parked reports newer than this wrap)

- **Lane c (pass 180, 02:28Z)**: GRIND CITY director pass — built nothing by
  law, hat lifted at 02:20:54Z, NO SLICE FILED (engine-verified zero-filing,
  5 live slices cover the board). Scout NOT consumed: the warden's next dry
  tick should re-answer `SCOUT TIDAL RUSH`. NO open questions.
- **Lane b (#9175, PR #9184 merged `8781e18`)**: Emberwood's sealed west road
  opens; golden traces re-recorded, goldentracecheck 89/89.
- Board per lane c's read (~02:1xZ): d LIVE #9182, b LIVE #9131, mini LIVE
  #8858 (PR #9146 out of WIP); #9169/c + #9122/any unclaimed.
- `jonq list`: only #9155 [AWAITING] — folded, never waited on.

## Open questions (links only — #605)

- #9155 — Space Invaders: two missing details, draw them or leave them out?
  (question, waiting-jon, lane:qa, deadline 2026-12-21)

## Waiting on Jon (links, not questions)

- #8624 (COMET DRIFT HD crest law — prose-owned README gap; idle-kick's
  `KICK COMET DRIFT HD 1` is a false positive), #9065, #9030, #8853 — all
  still open at wrap.

## Next for lane a

- The ladder's next rung: `SCOUT TIDAL RUSH` (idle-kick's answer at wrap —
  the same kick lane c's director pass left unconsumed; claim via
  `scripts/forge-claim.sh` on the next fire). SSX's gap list is now EMPTY —
  the picker will not kick any lane at SSX for phantom work. Dev server port
  5173 stopped at wrap via `scripts/devstop.sh` — start fresh next session.
