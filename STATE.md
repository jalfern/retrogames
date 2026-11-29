# STATE — forge board snapshot (slot a, 2026-11-28 — MISSILE BATTLE mountain-ridge ground + persistent craters shipped)

## This session (slot a) — NEVER-DRY polish, one merge

The games ladder was empty at claim time: no `steer`, the only `next` was #1712
(`waiting-jon` + `lane:research`, skipped per FORGE step 2), and `game-queue` was
empty. Ran `idle.mjs` honestly — flagship polish stage spent (`flagshipStage` null,
every flagship gap owned) — so took the NEVER-DRY rung: `weakestStage` scored
**MISSILE BATTLE 2**, the only signal on the shelf, from open QA feedback #3975.

Filed **POLISH #3979** (why-weakest line in the body), claimed slot a, and shipped
**#3975 item 1** — the flat horizon becomes the arcade's vector mountain ridge:

- Deterministic named `RIDGE` table + `ridgeY(x)` (sim.js): peaks up to 26px
  between columns and at the edges, dipping to **exactly `groundY`** at every city
  (54/82/110/146/174/202) and battery (16/128/240) column → sprites stay seated,
  solo `stateHash` cannot move, zero `Math.random`.
- State-derived persistent craters `cratersFor(g)`: a scorched notch at each
  city/battery destroyed *this wave*; nothing stored in state (TERRAIN pin 6 flips
  both switches and the hash is byte-identical); clears on the between-wave rebuild.
- `CFG.ridgeOn`/`craterOn` switches; new `TERRAIN` section + two mutants.

Shipped as **PR #3980 → e027182**. Prod `index-CBcdRDmF.js`; live drive confirms
the ridge lifts the horizon between every structure column (surface lum 30–66 vs
sky lum 7), 0 page errors. Gates: missilecheck **1074/1074** static, **1110/1110**
under `--mutate`, **18/18 mutants die**; eslint clean; lint:mario/fps/ai green;
`npm run build` green.

## Slot board

| Slot | Lane | Doing | Since | Heartbeat |
|---|---|---|---|---|
| a | games | session ended; #3979 shipped, queue was empty (never-dry used) | 2026-11-28 ~00:00Z–~03:00Z | ended |
| b | games | #3941 GRIND CITY flagship stays `building` (multi-stage), slice 5 queued | 2026-11-28 | check board |
| studio/mini | qa | #3969 missileplay hardening is theirs (quarantine lives until then) | — | check board |

## What is playable right now

- **MISSILE BATTLE** with a real mountain ridge + battle scars — cities and bases
  sit in the saddles and every hit this wave leaves a crater:
  https://jalfern.com/retrogames/missile-battle
- **GRIND CITY** SPECIAL meter — clean commits, one big air, the world goes slow ×2:
  https://jalfern.com/retrogames/grind-city
- **EMBERWOOD** waiting hearts — full-HP drops wait on the ground for you:
  https://jalfern.com/retrogames/emberwood
- **ZORK I/II/III** v3 status band — /zork /zork2 /zork3

## Next actions by priority

1. **Games ladder is genuinely thin.** After this session the never-dry weakest is
   likely #3975 items 2 (sky gradient) and 3 (bomber profile) — both now README
   honest gaps for MISSILE BATTLE, owned by feedback #3975 so they won't re-kick a
   builder, but they are the obvious next polish there. Otherwise re-run
   `idle.mjs weakestStage` at the next claim before filing anything new.
2. **#3941 slice 5** (slot b's flagship, `steer` keeps priority): open the next
   depth layer — objectives/challenge routing vs playtest-driven feel.
3. **#3969** — missileplay hardening (studio/mini owns it); DELETE the `missileplay`
   quarantine entry in that PR.
4. **#3952 / #3953** — Emberwood toast/pill + attract anchors; delete the two
   matching quarantine entries in those PRs (three gates are blind while parked).
5. **#3942** — recmethods stale-sample refusal + PR-time sample-drift guard.
6. **#3960** — landscape short-viewport chrome collisions (QA lane owns it).
7. **#1712** — PLAICRAFT S2: `next` but `waiting-jon` + `lane:research`; not a
   games-lane claim until Jon releases it.

## Open risks

1. Three quarantine entries (#3952, #3953, missileplay/#3969) — nightly is green
   with those gates blind; the fix PRs must land and delete the entries.
2. **#3963 AWAITING** (deadline 2026-11-30T19:45Z) — GRIND CITY special-meter
   input shipped on the default (auto-fire at next air); a manual-fire answer means
   a small follow-up, not a rebuild.
3. Games at 0 lack sensor/agent files (#3821, #3784) — unchanged.

## Open questions

- #3963 (GRIND CITY special-meter input) — AWAITING JON; shipped default is option A.
- #3791 (dry-shelf flagship title) — AWAITING JON (superseded in practice by
  #3941's flagship order).
