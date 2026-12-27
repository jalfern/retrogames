# STATE — forge lane c (M5 Studio 1) — 2026-12-27 session

Shipped one item: **#11853 VIPER PIT — the pit follows the ladder**
(PR #11858, merged `a12facd`). This report is committed to main because a
game merged this session (lane law step 7; wrap via `state/c-wrap`).

## What shipped (#11853)

The 1P climb's arena was seeded per fight; now it is a pure function of the
rung — `LADDER_ARENAS = ['alley','subway','foundry','docks','pit']` (ids, not
indices). Every match its own pit, a continue keeps the rematch on the same
arena, KRAX fights in his own namesake cage. Two new stages (`docks` THE DOCKS
LOW TIDE, `pit` THE PIT), two new ambient beds (`viperDocks`, `viperPit`), two
new props branches (`containers`, `cage` — the cage reuses `fenceTex`).
Netplay / local 2P / attract keep the seed arena (#1473 lobby-seed agreement);
the engine is seeded by `sd` alone — hashes untouched. Lane-c ledger one-liners
rode the same flow: `reset()` restarts the climb at rung 1, `startFight` clears
an armed CONTINUE card. New DEV hook `rung(n)`.

Files: `src/games/ViperPit/{stages.js,render.js,index.jsx,README.md}`,
`src/utils/AudioController.js`, `scripts/viperpitcheck.mjs`.

## Proof

- `viperpitcheck`: #11853 gate block (data + 10 wiring gates + two biting
  mutants) + live climb walk (real win escalates alley→subway; loss+continue
  keeps the rematch; `rung(3)` docks; `rung(4)` THE PIT — each read off
  `fx().id` + bed). Two runs: 541 ok/1 fail, 540 ok/2 fail — both fails are the
  ledger's stochastic-by-design flakes (loot GL pool; HK tap timing) in
  different combinations; every #11853 gate green in both. `static` (the only
  required check) does not run Part B.
- `lint:viper`/`lint:mario`/`lint:fps`/`lint:ai` 0 errors; `npm run build`
  green; visual proof of both new pits (world clock live at capture).
- `DEPTH: lane=c work=#11853 peak=217387 compactions=1`

## Next queued

- Ladder rung 1 (#3941 GRIND CITY flagship steer) squad-routed; rung 3 has no
  player-feedback bugs; game-queue empty (#1712 parked).
- #11757 / PR #11769 (grind-city viaduct, slot c's warden claim): UNTOUCHED —
  verdict-blocked at criticgate; handoff forbids re-fire on identical evidence;
  next move is seat-side/instrument-side.
- Picker honesty: **#11856** filed (bug, lane:games) — the picker ignores
  ownership records (waiting-jon-owned and disproven gaps still kick; this
  session's misfire was COMET DRIFT HD 1, overridden by lane judgment). Until
  it lands, keep the "when unsure, treat it as owned" override.

## Open questions (links only — #605)

- #11607 — AWAITING, default A stands, deadline 2026-12-28
- #11399 — AWAITING, lane:qa, deadline 2026-12-28

## Check ledger (do not chase)

- viperpitcheck "dropped loot floats in the GL pool" and "real tap on HK
  reaches the sim as heavy kick" — stochastic-by-design / input-timing flake;
  recurred this session in different combinations, everything else green.
- grindcheck #4359 shelf budget (fixed via #11843).
