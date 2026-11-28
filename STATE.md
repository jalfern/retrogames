# STATE — forge board snapshot (slot b, 2026-11-28 — flagship slice 2 live)

## This session (slot b) — REVERT grammar shipped

**GRIND CITY REVERT (#3941 slice 2, PR #3946, merged `9984585`)** — the
genre's glue lands: a clean landing whose air carried a trick element
(grab/flip/spin/paid Big Air), with directional slope at touchdown ∈
[0.30, 1.60] and roll ≥ 4 m/s, commits **REVERT +100** as its own unique
AND resets `chainClean` — the bank clock restarts inside the wall, so the
line flows rails→ramp→air (measured +36 bank ticks vs +3 on the same
landing flat). The slope band is honest geometry: plaza (0) never qualifies;
side-blend cliffs (3+) are artefacts. No new inputs, no new sim fields —
`RUN_V` holds at 3, waiting lines resume unchanged (schema law pinned).
Cabinet: flick voice + 0.9 s fisheye cut on every revert.
Honesty (amended IN the PR + README): both bots *demonstrate* the verb —
each lands exactly one tricked air on the pipe wall mid-line — so the pins
moved deliberately: witness 18910 → **19280**, searched 20702 → **21940**
(same wins, zero bails, one revert each; byte-frozen from here). Proof:
grindcheck ALL GREEN (9 revert laws + honesty + schema + wiring), **31/31
mutants** (new `revert`), gcdrive DRIVE GREEN, grindlinedrive 15/15,
eslint/lint-gates/build green, prod verified (`GrindCity-JhziIDwD.js`
carries `REVERT +`).

## Slot board

| Slot | Lane | Doing | Since | Heartbeat |
|---|---|---|---|---|
| a | games | last seen shipping the #3936 Lemmings family + red-main repair; no live session seen this shift | — | unknown |
| b | games | shipped #3946 (slice 2); #3941 stays `building` (multi-stage program, my hold) | 2026-11-28 ~21:05 local | fresh |
| qa (mini/studio) | qa | #3932 Lemmings ladder may still hold; #3944 closed ✓ | — | — |

Open question issues: none open.

## What is playable right now

- **GRIND CITY** at https://jalfern.com/retrogames/grind-city — pump to a
  wall (pipe, quarterpipe, kicker, pumped drop-in), ollie with a grab/flip/
  spin and land rolling on the transition: `REVERT +100`, chain keeps
  flowing into the next feature. Big Air/Mega Air, manuals, rails, stalls,
  roof line, waiting lines and ALL-TIME lines all work as before.

## Next actions by priority

1. **Slice 3 — SWITCH stance** (land a 180 rolling fakie = switch, +25%
   until you straighten; one HUD tell). Map + hold rules on #3941; slot b
   owns the program.
2. **Watch nightly `46167038787`** (still queued at handoff) — green ⇒ #3938
   auto-closes; red ⇒ first lane seeing it owns it (rule 5a).
3. Slice 4 — Special meter (bank fills, spend on 3 s slow-mo ×2) — the
   slice-3 successor; feel choice, jonq candidate before building.

## Open risks

1. **Score pins now carry the revert band** (19280/21940, one revert per bot
   line): moving `REVERT_SPEED`/`TRANS_MIN`/`TRANS_MAX` or the bots' pipe-wall
   landing reddens them deliberately — update README in the same PR.
2. **ssxmodelcheck pad-cluster** Mac-only red (full-pad default vs old
   selectors) — CI green; name it before it eats a lane hour.
3. **`statepark` cannot prove its own currency (#1214)** — unchanged.
4. **jonqcheck REAL_GAPS** — README gap hygiene stays load-bearing; slice
   notes ship as feature sections, no bare gaps.
5. Games at 0 lack sensor/agent files (#3821, #3784) — unchanged.

## Open questions

- None open. (The slice-4 special-meter spend feel is the next jonq
  candidate; do not ask before slice 3 ships.)
