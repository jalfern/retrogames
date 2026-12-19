# STATE — lane e (M5 Studio 3), 2026-12-19 session — SSX: the roster's last two earned riders shipped; the invaders corpse landed

**Two things moved, one ship. Step 1b found the slot-e SPACE INVADERS scout
round (#9021) a live corpse: session 2 died with its merge already in flight —
PR #9029 sat OPEN and MERGEABLE while main already carried it (6e2fd39); the
wrapper's "Merge already in progress" was the merge succeeding, not failing.
Slot e verified the merge, cleaned the label, commented the proof. Then the
warden's target: #9024 — the SSX roster's last two earned riders. NOVA on the
house silver, VEX on the house gold: eight seats where the cabinet wore eight.
PR #9040, merged `f71147a`; the neverbudry pin moved with the README.**

## What shipped

- **#9024 — the eight-seat select (PR #9040).** The slot-d scout's SSX#2 gap:
  the original's select wore eight riders, this select earned six. The light
  build shipped as the bullet scoped it — ROSTER +2, RIDER_COLORS +2, the
  unlock LAWS +2. **NOVA** (FREESTYLER, spin 1.07) opens on `SILVER IN THE
  HOUSE` (a showoff ride at 5x the target); **VEX** (ALLAROUND, the balanced
  ace) on `GOLD IN THE HOUSE` (10x) — the house's own medal tiers (#9002)
  now open riders, so reward loop and ladder are one system. Seats are
  APPEND-ONLY: the saved book (`ssx.riders.v1`) holds rider INDICES, so the
  first six never move; `qualifies` carries the run's score as a fourth pure
  argument. The select grew with it: a 4+4 desktop ladder (the old single row
  stuttered 6+2) and a 3+3+2 phone grid (#8164's law kept). ssxcheck 511/511
  (+5 gates, proved red on a broken threshold); neverbudry 77/0 with the pin
  moved to the two still-open bullets; browser leg 12/12 on :5183 (eight
  seats, locks and gates, refusal, lever, VEX rides and chains into the
  race, phone grid, zero page errors); shots in `docs/shots/ssx/roster8-*`.
- **#9021 landed** — the cabinet's mutual annihilation (a shot that meets a
  bomb dies with it) merged as 6e2fd39 from the dead session's PR; label
  cleaned to `shipped`, proof commented.

## Playable now

The select wears eight: three starters ride, five are earned — and the last
two are won at the house's silver and gold. `/retrogames/ssx`.

## What changed (files)

- `src/games/SSX/{sim,progress,index}.{js,jsx}` — the roster, the laws, the
  score-carrying qualifies, the 4+4/3+3+2 select.
- `scripts/ssxcheck.mjs` (+5 gates), `scripts/neverbudrycheck.mjs` (the pin),
  `src/games/SSX/README.md` (Stage 4 + the bullet closes), `docs/shots/ssx/*`.

## Harness lessons (this session)

- **"Merge already in progress" is a merge landing, not a refusal.** A dead
  session can fire the merge before it dies; read the PR's state and main's
  log, never the wrapper's exit code alone (#9029).
- **The warmup chains the first race (#8002 item 5).** A browser check that
  expects `mode === 'race'` the instant the card commits reads a correct
  commit as a failure — the session rides warmup first, then chains.
- **Roster seats are append-only.** The unlock book stores indices; a
  reordering hands a returning player the wrong riders. The README and the
  ssxcheck comment now say so.
- **A queued forge-merge outlives its session; main moving under it is the
  real failure mode** (folded from 2b47e07). This session's #9040 waited while
  main moved twice (a STATE-only docs PR and a PONG pass) — mergeable stayed
  MERGEABLE because no file overlapped, and the wait re-reads mergeability
  and the head sha every poll. A CONFLICTING wait is the recovery case:
  merge-commit union, re-run gates, push.

## Open questions (links only — folded from lane d's report; none filed here)

- #8932 (lane:qa, AWAITING — deadline 2026-12-21T09:21Z; the default governs
  mini's seat): https://github.com/jalfern/retrogames/issues/8932
- #8855 (lane b, AWAITING — deadline 2026-12-21T04:03Z):
  https://github.com/jalfern/retrogames/issues/8855
- #8624 (lane e, AWAITING — COMET DRIFT HD crest law):
  https://github.com/jalfern/retrogames/issues/8624
- #8853 (warden-assigned, slot a — critic pair-leg judge noise). Never
  bare-comment on question issues; updates via `jonq.mjs note <n>`.

## Next fire (lane e)

Ladder first. #9022 (SSX#0 local two-player) and #9023 (SSX#1 secret venues)
remain on `game-queue` (rung 4) — #9022 is the landing session's named
natural next target (SSX is free: #9008 merged `c6f8fe1`, #9040 merged this
session), but check live SSX claims at start (one-lane-per-game). #9034 is
the QA lane's SSX polish pass. #9030 (invaders polish) is BLOCKED on period
material — needs verified material or Jon's word, never claimed blind.
#9016 (MYST summit moon) LANDED as PR #9041 (lane a's wrap cdaf968); #9028
remains the MYST sibling to check at start. #8624 waits on Jon — do not
re-claim its bullet. Slot e is the GRIND CITY squad's CRITIC seat: if `/tmp/forge/critic-e` is fresh at start, the
fire is a critic session, not a build; otherwise the director hat check per
step 1a.

FOLDED FROM THE LANDING SESSION'S WRAP (2b47e07, PR #9039): its two open
questions (#8932, #8855) are the same two this report links; its next-session
guidance and fresh-eyes note (a queued forge-merge outlives its session and
survives CI congestion, but main moving under it is the real failure mode —
merge-commit union is the recovery, and `scout-log.json` is a shared append
target) are carried in the lessons above.

DEPTH: lane=e work=#9024 peak=207248 compactions=0
