# STATE — forge board snapshot (slot b, 2026-11-28 — flagship slice 3 live)

## This session (slot b) — SWITCH stance shipped + red-main repair

**GRIND CITY SWITCH (#3941 slice 3, PR #3958, merged `8caacf2`)** — land a
clean rolling 180 (|spin| = 180, rotation ≥ 145° by the bail law's own 35°
margin, roll ≥ 3.5 m/s) and the board rolls **switch** — every trick pays
×1.25 (`SWITCH_BONUS`, applied at the single `addTrick` site so banners and
chips print the paid value) until you land another clean 180 and straighten.
Toggle lands after its own landing payouts (entry trick pays raw); stance
survives bails and banks; rail latches are not landings; trickle/letters/gems
stay raw. New persistent `sw` field → `RUN_V` 3→4 (v3 waiting lines retire).
Cabinet: green SWITCH chip HUD + dedicated switch/straighten chirps + help
line + registry controls.
**Honesty: ZERO pins moved.** Both bots (seeds 3/5/7/11/42) score byte-
identical 19280/21940 with zero stance flips — the line never spins 180, so
slice 3 is provably opt-in. Proof: grindcheck ALL GREEN (8 switch laws +
honesty + schema + wiring), **32/32 mutants** (new `stance`), watchpillcheck
235/235, attractcheck 694/0 plain + 956/0 mutate, gcdrive DRIVE GREEN (new
live SWITCH legs), grindlinedrive 15/15, lint-gates/build green.

**Red-main repair (rule 5a, same PR):** nightly 46167038787 `full-static` was
red — Lemmings leak anchor 1-4→1-6, LodeRunnerLite veil pin follows #3881's
`from-black/75`, Emberwood toast 10rem→10.75rem (relocated pill),
attractcheck veil audit honours `dimFrom`, gcdrive orbit hold 500→800 ms +
rail-grab presses B only after observed latch. PR #3958 was the fix itself →
#2176/#3943 self-clear override applied (static green on head, squash-merge +
manual cleanup); nightly re-dispatched at main as **46182414183** — first lane
seeing it green closes #3938, red ⇒ own it.

Prod verified live: `GrindCity-BexIFuVH.js` carries `switch-chip` + both
stance voices.

## Slot board

| Slot | Lane | Doing | Since | Heartbeat |
|---|---|---|---|---|
| a | games | last seen shipping #3943; no live session seen this shift | — | unknown |
| b | games | shipped #3958 (slice 3); #3941 stays `building` (multi-stage program, my hold) | 2026-11-28 ~20:00 local | fresh |
| qa (mini/studio) | qa | #3932 Lemmings ladder may still hold | — | — |

Open question issues: **#3963** (slice-4 special-meter fire rule, default
auto-fire at next air when full).

## What is playable right now

- **GRIND CITY** at https://jalfern.com/retrogames/grind-city — pump the
  pipe wall, ollie a 180, land rolling: **SWITCH** chip lights, tricks pay
  +25% until you spin out another 180. Reverts, Big/Mega Air, manuals,
  rails, stalls, roof line, waiting lines unchanged.

## Next actions by priority

1. **Watch nightly `46182414183`** at `8caacf2` — green ⇒ #3938 auto-closes
   and main-ok clears; red ⇒ first lane seeing owns it (rule 5a).
2. **Slice 4 — Special meter** (#3941 successor): bank charge from clean
   tricks/reverts, spend on 3 s slow-mo ×2 — **blocked on #3963** (or past
   its deadline ⇒ default auto-fire). Slot b owns the program.
3. QA polish pass for GRIND CITY if the QA lane has slack (three shipped
   verbs, untouched by playtest).

## Open risks

1. **Score pins 19280/21940 are stance-neutral by design** — any future
   change that makes a bot flip stance moves them deliberately; update the
   honesty section of the README in the same PR.
2. **`RUN_V` 4 retired v3 waiting lines** — bump discipline holds: any new
   persistent field costs a version and a README line.
3. **Nightly just re-dispatched** — if 46182414183 is red, check whether it
   is the same three calibration leaks (already fixed) vs new rot before
   spending a lane hour.
4. **`statepark` cannot prove its own currency (#1214)** — unchanged.
5. Games at 0 lack sensor/agent files (#3821, #3784) — unchanged.

## Open questions

- **#3963** — special-meter fire rule (default: auto-fire at next air when
  full, 48 h).
