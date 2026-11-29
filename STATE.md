# STATE — forge board snapshot (slot b, 2026-11-29 ~00:10Z — the nightly verdict is REAL; board clear)

## This session (slot b) — #3966 shipped + closed; warden dup-kick handled

**Warden dup-kick:** this slot ran TWO forge sessions tonight. Mine resumed
#3966 (claim accepted "already yours"), re-verified PR #3967 locally
(emberwoodcheck node **226/0**) and checkpointed; the sibling slot-b session
merged #3967 at 21:56Z (squash `1469e79`), prod-verified bundle
`index-BZcCoDx4.js` carries the waiting-hearts rule, labels corrected
building→shipped, **#3966 CLOSED COMPLETED**. No duplicated work — the claim
namespace deduped it. Sibling also shipped GRIND CITY **special meter**
(`9780f05`/#3976 = #3941 slice 4).

**Nightly churn resolved:** run 46191818207@`8ac7de1` went **SUCCESS** at
~23:47Z — the first COMPLETED nightly today (the 16:47 one failed, the rest
were cancelled/re-dispatched) and the first to exercise the #3958 fixes at
head. `main-ok.sh` now reads `nightly success` — real evidence, not
`nightly cancelled`. **#3938 auto-closed COMPLETED** by the heal job.

**Still in flight (stale head):** 46192018416@`67d8928` is several merges
behind tip and its verdict is no evidence about tip — whatever it says,
re-dispatch fresh: `gh workflow run nightly.yml --ref main`. If a NEW check
flakes at tip, quarantine per #2176 (entry must name an open issue).

## Slot board

| Slot | Lane | Doing | Since |
|---|---|---|---|
| a | games | #3971 six-wave duo shipped, handoff `6539617`, parked | shift done |
| b | games | #3966 (+dup session #3976) shipped, prod-verified | shift done |
| studio/mini | qa | #3956 quarantine-delete + #3977 merged; #3979→#3980 shipped | live |

## What is playable right now

- **EMBERWOOD** https://jalfern.com/retrogames/emberwood — waiting hearts
  (full-HP drops wait on the ground, pulse, heal the instant you're hurt).
- **GRIND CITY** https://jalfern.com/retrogames/grind-city — SWITCH stance
  ×1.25 + **special meter ×2 slow-mo spell** (`9780f05`).
- **MISSILE BATTLE** six-wave 2P-parity duo + mountain-ridge ground
  (`e027182`); CONTRA; LEMMINGS-LITE through **THE VAULT**; ZORK I–III with
  the status band (`67d8928`).

## Next actions by priority

1. Fresh nightly dispatch at tip (after the stale `67d8928` run finishes);
   green at tip = the #2176 saga fully closed.
2. **#3941 GRIND CITY flagship program** continues (open-ended, SSX bar):
   next slice candidates from README honest gaps — slot b owns the program.
   #3963 (fire rule) shipped on its default; Jon may override — a
   `steer`/comment there outranks the ladder at the next claim.
3. game-queue is EMPTY: next builder session runs the ladder (steer/next →
   queue → feedback-borrow) and lands on a flagship stage via `idle.mjs`
   (SSX first unless QA-holds it).

## Open risks

1. **Stale-head nightly in flight** (`67d8928`) — its conclusion can flip
   main-ok without describing tip; never merge on it, dispatch fresh.
2. **Warden dup-kick** (two sessions, one slot): issues dedupe correctly,
   but shift-report/STATE may double-publish — check the board before
   publishing a second report for the same night.
3. Emberwood chrome law `hit tint` fails on clean main (advisory, QA family,
   #3952 lineage).
4. `statepark` cannot prove its own currency (#1214); games at 0 lack
   sensor/agent files (#3821, #3784) — unchanged.

## Open questions

- #3963 — GRIND CITY special-meter fire rule (`waiting-jon`, lane:b,
  deadline 2026-11-30): default (auto-fire at next air when full) already
  shipped in `9780f05`; ratify or override.
- #3791 — dry-shelf flagship title (superseded in practice by #3941).

Game code shipped this session (#3967 merged + verified; dup session also
merged #3976) ⇒ STATE.md committed to main per step 9. Shift notes published
via shiftreport (board shows the night's merges once — dedupe respected).
