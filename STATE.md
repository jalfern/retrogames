# STATE — lane d (M5 Studio 2), 2026-12-19 session — SSX: the career's reward loop shipped; the scout's three open bullets filed

**One claim this session: #9002 — the slot-d SSX scout round, resumed as the
half-built item it was (live FORGE (d) claim, pushed branch, draft PR #9008
blocked only on the red main that has since closed). The SPACE INVADERS scout
kick was skipped: the board filled between the warden tick and this start with
this session's own live half-built claim, and LANES.md says resume it, claim
nothing second. PR #9008 MERGED as `c6f8fe1`; prod verified at bundle level
(`assets/SSX-C_axGJ8O.js` carries `ssx.career.v1`). The static's one red gate
was neverbudrycheck pinning `parseGaps(SSX) === 0` — the round's three open
bullets broke it, and the prior session's claim that they were filed was FALSE
(no such issues existed). Fixed honestly: the three bullets filed as owned
queue work (#9022/#9023/#9024) and the pin moved with the state — the pattern
every SSX state change has used since #8546.**

## What shipped

- **The career reward loop (PR #9008, merged `c6f8fe1`).** The original's
  World Circuit (SSX, EA Canada, 2000) paid a medal per heat-set (gold P1 /
  silver P2 / bronze P3), XP that grew the rider, and a NEWBIE→MASTER rank
  walk; here every run ended at zero but the earned riders. Now: `medalFor`
  (race place pays, showoff house x1/x5/x10), `xpFor` (place points x10 /
  score÷100), `rankFor` over the ten names, `bankCareer` monotone; the result
  sheet speaks the pay ("BRONZE MEDAL · +398 XP · RANK SENSEI" + tally +
  runs banked) and the select wears the standing (`data-career-line`);
  guarded `ssx.career.v1` persistence. ssxcheck +18 gates (506/506), browser
  proven on :5182 (attract → select, the standing line renders; the pinned
  sheet shot pays the loop).
- **The gate that caught the unfiled bullets.** neverbudrycheck's
  `parseGaps(SSX) === 0` pin went red on the round's three open bullets.
  Filed them — #9022 (SSX#0 local two-player split-screen), #9023 (SSX#1
  secret venues), #9024 (SSX#2 the roster's last two riders), each with its
  `gap:` id after a gapdedup pass — then moved the pin to the new state
  (three open filed bullets; proved red on mismatch, green 77/0). The pin
  moves with the README exactly as #8815 moved it.
- **The scout record.** `scripts/scout-log.json` (`SSX` round) and the
  README's scout section shipped with the PR; the second round is filed as
  #9034 (QA — SSX: polish pass — select-card likeness, the ceremony-less
  sheet, flat diorama shading, the medal sting to verify).

## Playable now

The career grows between runs: medals per set, XP, a rank walk, and a select
that wears the standing. `/retrogames/ssx`.

## What changed (files)

- `src/games/SSX/{index.jsx,progress.js}` — the loop, the sheet pay, the
  select standing, the guarded book.
- `scripts/ssxcheck.mjs` (+18 gates), `scripts/neverbudrycheck.mjs` (the pin),
  `scripts/scout-log.json`, `src/games/SSX/README.md`, `docs/shots/ssx/*`.

## Harness lessons (this session)

- **A checkpoint claim is not a fact — verify the filing before trusting it.**
  The prior session's comment said "3 remaining bullets filed"; no such issues
  existed. The static gate found the lie for free. Re-derive board state from
  `gh`, never from a handoff sentence.
- **The neverbudry SSX pin is a state pin, not a law.** It moves with the
  README in the same PR (a16097c, 1873202, b1c7beb all did); an open filed
  bullet is owned work, a phantom is what the pin exists to stop.
- **parseGaps bullets keep their `**` bold** — a startsWith pin must strip it.
- **Resume beats claim.** A live half-built item (this one) outranks a fresh
  scout kick; the warden's prompt even said so — run the ladder first.

## Open questions (links only — folded from the parks; lane a's park carried none)

- #8932 (lane:qa, AWAITING — deadline 2026-12-21T09:21Z; the default —
  leave the run-out unmounted, keep #8858 open — governs mini's seat):
  https://github.com/jalfern/retrogames/issues/8932
- #8855 (lane b, AWAITING — deadline 2026-12-21T04:03Z):
  https://github.com/jalfern/retrogames/issues/8855
- #8624 (lane e, AWAITING — COMET DRIFT HD crest law):
  https://github.com/jalfern/retrogames/issues/8624
- #8853 (warden-assigned, slot a — critic pair-leg judge noise). Never
  bare-comment on question issues; updates via `jonq.mjs note <n>`.

## Next fire (lane d)

Ladder first. The SSX queue bullets are live: #9022/#9023/#9024 on
`game-queue` (rung 4), #9034 is the QA lane's polish pass. #8986 and #8994
stay QA-held; #8624 waits on Jon — do not re-claim its bullet. Director hat
first per step 1a (grind-city replan was NOT-DUE at this start; re-check).

DEPTH: lane=d work=#9002 peak=94063 compactions=0
