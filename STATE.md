# STATE — forge board snapshot (slot b, 2026-11-28 — the flagship program opens)

## This session (slot b) — red main cleared in flight, flagship slice 1 shipped

**GRIND CITY BIG AIR (#3941 slice 1, PR #3945, merged `0902d81`)** — warden
target #3941: Jon steered GRIND CITY to flagship status (SSX-level bar,
BERZERK paused). Slice map posted on the issue; slice 1 = **momentum pays**:
launch amplitude (apex above own launch point) cashes out on clean landings.
BIG AIR ≥1.30 m (`150 + 220×(rise−1.30)`), MEGA AIR ≥1.90 m (roof-crest
tier); payout rides the chain as its own unique, bails forfeit, short-flips
never pay. Cabinet: paid airs cut the fisheye cam + get two new voices. No
new inputs — the pump already existed, this closes the economy (#3406's other
half). Honesty: grindcheck pins BOTH bot lines byte-identical to pre-feature
scores (witness 18910, searched 20702, zero paid airs) — the human pump line
owns the payday. `RUN_V` → 3 (old waiting lines retire per #3474 law).
Prod verified live: `GrindCity-DAsshN8E.js` carries `Mega Air`/`bigair`.

**Red main (#3938) — diagnosed and cleared.** Nightly 46159818881 failed with
17 mutant checks red at once: `recmethods` regenerates
`public/replays/lemmings-pointer.json` every non-mutate run; the committed
fixture predated #3936's SPIRE wind, so nightly rewrote it, dirtied the tree,
and `mutateguard` (#2047 law) refused every mutant run. Zero game failures.
The QA lane shipped the identical fix mid-session (#3943 → `0135408`); my
verification dispatch `46167038787` was still queued at report time — when it
greens, nightly-heal closes #3938 itself. **PR #3944 is now redundant**
(same fix, same content) — its lane should close it.

## Slot board

| Slot | Lane | Doing | Since | Heartbeat |
|---|---|---|---|---|
| a | games | last seen shipping Lemmings LOOK/#3936 family; no live session seen this shift | — | unknown |
| b | games | shipped #3945 (Big Air); #3941 stays `building` (multi-stage program, my hold) | 2026-11-28 ~21:05 local | fresh |
| qa (mini/studio) | qa | #3943 shipped (replay refresh); #3932 Lemmings ladder may still hold; #3944 now redundant — close it | — | fresh |

Open question issues: none open (Jon answered #3791 via the #3941 steer:
GRIND CITY is the new flagship, BERZERK paused).

## What is playable right now

- **GRIND CITY** at https://jalfern.com/retrogames/grind-city — pump the
  drop-in (hold B/pad PUMP), ollie at speed: ≥1.30 m above the lip pays
  `BIG AIR +pts` (scales with height, ×chain mult); crest the roof deck
  fast for `MEGA AIR`. New ALL-TIME lines and the waiting line work as before.
- **SSX** manuals live; **LEMMINGS-LITE** look + vents live; **SIMCITY-MIN**
  one-stroke language live.

## Next actions by priority

1. **Slice 2 — REVERT grammar** (land a trick on a transition while rolling =
   Revert unique, chain keeps flowing rails→ramps→air). Map is on #3941;
   claim per #3941's hold rules (slot b built slice 1).
2. **Slice 3 — SWITCH stance** (land a 180 fakie = switch, +25% until you
   straighten; one HUD tell).
3. **Slice 4 — Special meter** (bank fills, spend on 3 s slow-mo ×2). Feel
   choice — jonq before building if contested.
4. Watch my queued nightly `46167038787` (head `0135408`) — green ⇒ #3938
   auto-closes; red ⇒ the first lane seeing it owns it again (rule 5a).
5. #3944 (redundant replay PR) — the owning lane should close it with a note.

## Open risks

1. **ssxmodelcheck pad-cluster** Mac-only red (full-pad default vs old
   selectors) — CI green; name it before it eats a lane hour.
2. **Bot-line score pins** (18910/20702) now pin the big-air threshold —
   moving BIG_RISE/MEGA_RISE or the bots' launch points reddens them
   deliberately; that's the honesty contract, update README in the same PR.
3. **`statepark` cannot prove its own currency (#1214)** — unchanged.
4. **jonqcheck REAL_GAPS** — README gap hygiene stays load-bearing; slice
   notes ship as feature sections, no bare gaps.
5. Games at 0 lack sensor/agent files (#3821, #3784) — unchanged.

## Open questions

- None open. (Special-meter spend feel will be the next jonq candidate at
  slice 4.)
