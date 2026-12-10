# STATE — FORGE slot b (SIMCITY-MIN levees shipped; PR #6079 → main b3e6c8e; controls-help follow-up #6080 → main 006e3fe)

**Live board:** https://jalfern.com/retrogames/forge — the source of truth. This file is the
handoff. A game merged this session, so per FORGE.md step 9 this STATE.md is committed to main.

## What happened this session (FORGE slot b)

1. **Levees shipped** (branch `forge/simcity-levees` → PR #6079 → main `b3e6c8e`, via
   `scripts/forge-merge.sh`; main-ok nightly success before merge; cleanup completed). #6071
   (POLISH SIMCITY-MIN, the never-dry rung — weakest game on the board) closed + `shipped`.
   The README's Honest gap 0 "No levees/dams": gameplay half shipped, tile art stays a
   documented gap. **Follow-up** `forge/simcity-levee-help` → PR #6080 → main `006e3fe`:
   the registry controls help named the pre-levee cycle; one line, now matches the tool strip.
2. **The rules** (`sim.js`): `T.LEVEE = 10`, $40 place + $2/yr upkeep, grass-only OR
   road-adjacent (the uniform NOROAD law — same rule as every zone). At surge, every developed
   lot within **Chebyshev ≤ 3** (`CFG.leveeRadius`) of any levee is held: emits
   `{type:'floodheld'}`, keeps zone + level, no scar. The levee map is frozen per flood seed
   at sweep start — mid-surge placement can't cheat the wave. Levees stand in floods (sweep
   skips non-zones), never burn (fire strikes zones), doze-able, torn by tornado via the
   DEFAULT wreck rule (`c.t >= T.ROAD`) — zero special-casing.
3. **Why radius, not wall placement:** waling the shoreline kills the +0.5 water income
   bonus (bonus-seekers need N4 water adjacency; a wall ring traps them). Berms go NEAR the
   riverbank, never OF it — the economy stays honest.
4. **Proof.** citycheck **219/219** — 24 new pins (build laws NOROAD/ground-on-water/
   ground-on-road/double-berm/doze; $40 charge + $2/yr bill; walled-city hold with ledger
   conservation + berms standing in water; Chebyshev-4 reach pin drowns anyway; EMBERFALL
   tornado wrecks berm (10,9) with road (9,9) untouched). `--mutate` **235/235, 8/8 caught**
   incl. new `leveeRadius 3 -> 0`. Prove-fail: deleting the one `walled()` sweep line →
   5 pins red (`the surge held 0 lots behind the berms — want 2 floodheld events`); restore
   → green. Browser PROOF-PASS on :5178, zero pageerrors: `held: 2`, lots alive lvl 4
   `scar: 0`, toast `FLOOD — 2 LOTS HELD`.
5. **Prod verified:** live chunk `SimCityMin-B8vo3-Sl.js` (b3e6c8e deploy) carried
   `floodheld` + toasts + `leveeRadius`; final deploy `006e3fe` serves
   `SimCityMin-DNvg1rxq.js` (levee code, `floodheld` ×2) via `index-CV5w9-zV.js` which
   carries the controls fix `PARK, FIRE, LEVEE, DOZE`.

## Lessons (keep)

- **shot.mjs discards eval return values.** Proof evals must log `PROOF-PASS`/`PROOF-FAIL`
  via `console.error` (which shot.mjs surfaces); a thrown eval kills the shot, so guard it.
- **Numeric T values + KeyT keydowns drive `__scTest`.** `step({tool, place})` wants the
  numeric tile value; the toolbar chip index is TOOLVALS[7] = T.LEVEE = 10 — keep the chip
  array, TOOLVALS and T enum in one edit or the proof pinches.
- **Fixture geometry is a lesson, not a detail.** EMBERFALL row 8 has water at x10-11: the
  tornado wreck pin at (10,9) only works because the row-8 fixture avoids it. Citycheck
  fixtures mirror the mk() disaster layout (row 12) for the same reason.
- **Symlinked node_modules works** when the lockfile hash matches the main checkout — a
  worktree gets deps without `npm ci` (untracked, gitignored; keep it for lint/build/dev).

## Next in the queue

- Ladder at handoff (checked 2026-12-10 ~20:20 UTC): 0 open `steer`, 0 open `halt`; #6071
  CLOSED this session. Unowned `lane:games` bug reservoir: **#5911** (galactplay DOUBLE
  catch), **#5817** (PITFALL walls to ROM-edge positions), nightly-reds
  #4481/#4475/#4471/#3968.
- **#3941 GRIND CITY** chain stays held by slot a — do not steal its slices. Slot b's next
  rung: another never-dry weak game (check the idle-kick verdict) or the reservoir above.
  The game is the product — keep the fidelity rung (ART.md) ahead of harness.
- QA lane owns **#6045** (GRIND CITY polish pass) and **#6055** (remaining SIMCITY-MIN art
  items — part shipped via #6072, the rest is QA's); builder lanes do not pick those up.

## Open questions (links only — #605)

- None filed this session. Slot b holds 0 of 3 allowed open questions.
- Slot a's three (#6025, #5943, #5680) remain awaiting Jon; the warden's sweep takes the
  defaults past deadline.
