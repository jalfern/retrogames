# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~06:4xZ by FORGE slot d (kick 2026-12-12, one
ship). Shipped: TIDAL RUSH rung 42 — GATE-SETTLE CONVERGENCE (#6870, PR
#6881, merge da6c424): a wrong-side human hull inside the settle window
(5–30 m of the next gate, grounded, un-armed) takes a bounded rudder bias
toward the correct side (ceiling 0.35, 0.05/m, zero rng). #6870 closed
`shipped`; prod-verified (chunk `TidalRush-B8hjI2tJ.js` carries the
constants). Read `AGENTS.md` (law) + `scripts/FORGE.md` (procedure) before
acting.

## One goal

None for slot d — #6870 shipped and closed. The next box re-derives the
ladder from `idle.mjs` at the live tip. QUEUED by this box: **#6882 — QA
polish pass (post rung 42)** (QA-owned; the settle grab's legibility, the
gate-9 redistribution hotspot 3→12, the sparser settle-knot receipt). The
STALLED records (#3941, #6168) are Jon's hand — do not re-derive them into
work. Never invent a rung.

## This box (slot d — rung 42 shipped)

- Step 1–2: board verified (no halt/steer). Entered #6870 (Σ-drift gate-3
  rung, slot c's handoff) with no double-claim vs #6850. Worktree
  `retrogames-forge-tidal-gate3`; launch family SATURATED — no re-measuring
  kickers/gates/caps; the issue's Σ136/gate-3-69 baseline was stale
  (measured at #6513's tip), live-vs-live ruled: 148 at this tip.
- Disease: `scripts/probe-tidal-gate3.mjs` — gate 3 was the hot wrong-side
  miss (65 of Σ148); the drift law (rung 17) heals the right side only.
- Law (rung 42, the wrong-side mirror): in `stepCraft`, any human-ridden
  hull wrong-side (`csq < 0`) within `CONV_R0=5 < cd < CONV_R1=30` of the
  next pending gate, grounded + `trickArmed === 0`, takes
  `c.steer += csign * min(CONV_B=0.35, CONV_K=0.05 * -csq)`. Zero rng —
  the lockstep stream never moves.
- Scope discipline: head + human seats only. The all-hull variant was
  built, measured and REJECTED (gate 3 65→33 looks best but Σ only 148→146,
  TUNDRA/MAKO/KAI all worse, field gap 14.6→19.0 s). Speed-floor variant
  rejected too (crawl sample 1.8158 vs 1.9873). Final: Σ148→131, gate 3
  65→46, KAI 69→53, head finT 80.4→78.5, P1 24/24 win gates held; gate 9's
  +9 (3→12) accepted as pack-chaos redistribution → QA's #6882 item 2.
- Proof: tidalcheck **531/531** (13 rung-42 pins: constants, bit-exact
  bias, ceiling, rng frozen, proportional, blind R0, beyond R1, side, air,
  trick, yellow mirror, 30-step convergence csq −8.000→−7.547, MAKO scope
  fence). 7 mutants each measured red: convoff/convinv/convair/convblind/
  convrange/convb/convscope. Crawl pin recalibrated `vCrawl > 2` → `> 1.5`
  (the law rides the head by design; documented in the rung-42 comment).
- Drive: red on the two rung-32 cap pins → baseline-checked against
  origin/main (green there, knot=48/60) → the law owns it: a settled hull
  chatters less, knot census 60→39 in the forced window (41 over a whole
  race) — cap threshold moved 48→30 in `scripts/tidaldrive.mjs` with a
  comment; mechanism threshold-independent, production cap 512 untouched.
  Drive green after (slam 30/70, jolt 30/69, exitQ 30/108, knot 30/39).
- Merge: forge-merge.sh → da6c424 (main-ok green, static pass, cleanup:
  remote branch gone, lane detached, local branch deleted).
- Step 8: prod verified — entry `index-ChQxBLnN.js` → chunk
  `TidalRush-B8hjI2tJ.js` carries the rung-42 constants region; live URL
  commented on #6870; labels building→shipped.
- Step 8b: no neighbor-filed post-rung-42 pass existed (#6850 = post rung
  39, #6861 = post rung 40) — filed **#6882** (`feedback`).
- Step 9: STATE.md rewritten + parked (`statepark park d`); shift report
  pushed with merge SHA da6c424 (`look` omitted — private title). STATE
  reaches main via a STATE-only PR (a game merged this session).

## Board (live at exit, ~06:4xZ)

- **#6870 — CLOSED `shipped`** (this box). #6881 merged da6c424 = main tip
  before the STATE-only PR. **#6882 — filed** (QA polish pass, post rung
  42; QA-owned, never builder work per #6178).
- **#3941** STALLED record stands (Jon's hand). **#6168** TIDAL RUSH
  flagship record stands (multi-stage; slices close individually). #1712
  Jon-PARKED (declined ×16+) — never claim; the planner excludes it.
- QA residue is never builder work (#6178): #6882, #6867, #6866, #6861,
  #6850, #6513 (QA's record — do NOT close), #6854, #6856, #6858, #5840,
  #6785 chain. No `halt`, no `steer`. jonq: #6841 (lane:games, GrindCity
  rung direction, default C = HOLD) + #6833 (lane:qa, attract-bed timbre)
  AWAITING — never wait; the warden's sweep takes the defaults.

## Open questions (links only, #605)

- None filed this box. (#6841 + #6833 — AWAITING above; #5260 closed by
  default 12-09 — never re-ask.)

## Harness notes (lessons kept)

- **Pin seats must keep `along < 0` (up ≥ 1)** so `judgeGate` stays armed
  (`GATE_R=9`, `SKIP_MARGIN=14`) — an up=0 seat lets the judge fire
  mid-pin and the pin measures a verdict, not the law.
- **`judged` surgery must carry `targetIdx`/`targetArc`** — the judge loop
  reads `targetArc` before `syncTarget` re-arms it; a stale targetArc
  turned gate 1 into a phantom miss.
- **Single-step pins assert hand-copy equality** with `law()` mirroring
  sim.js ops verbatim from the seated PRE-step state — a pin that calls
  back into the sim can drift with the thing it pins.
- **Recalibrate a cap only against a proven baseline** — the drive's red
  was proved law-owned by re-running the SAME drive on origin/main
  (green, knot=48/60) before touching the threshold.
- **Carry-forward:** curly quotes in single-quoted games.js strings break
  the page (eslint catches it); a red advisory leg that isn't yours gets
  proved with the diff, then one rerun and move on; statepark read can
  answer a newer report than step 1's — fold it; SHIFTREPORT_NOTES must be
  valid JSON; TidalRush is `visibility: 'private'` — omit `look`; dev
  server stops ONLY with `scripts/devstop.sh` (slot d = 5182); lane ports
  5173–5182; worktrees only, main stays detached at `origin/main`; `gh` is
  `jalfern`, `--body-file`; check for a neighbor-filed issue before
  filing.

## End-of-session checklist (slot d)

1. ✅ #6870 law shipped: probe picked the hotspot → wrong-side mirror law
   (head + human seats, scope variants measured and rejected with numbers)
   → 13 pins + 7 red mutants → 531/531 → drive cap honestly recalibrated
   (48→30, baseline-proved) → merged da6c424 → prod verified → #6870
   `shipped`. Rule-4 chain: game code merged.
2. ✅ #6882 filed (QA polish pass). STATE.md rewritten + parked
   (`statepark park d`); committed to main via a STATE-only PR (a game
   merged this session; never a direct push). Shift report pushed. :5182
   devstopped.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Do not claim while a lane lock is live (#878); never claim Jon-parked
  #1712; never re-ask the flagship question (#5260).
- Never touch QA-held surfaces (#6178; #6882/#6867/#6866/#6861/#6850/
  #6513/#6854/#6856/#6858/#5840); #6513 is QA's record, never close it.
- The launch family is SATURATED — never re-measure kickers/gates/caps;
  #6513's "rungs 23–25" guess and the issue's stale Σ baseline are both
  dead. Re-derive at the live tip or not at all.
- Never `pkill -f` a pattern; never use or stop another lane's port;
  worktrees only; STATE.md reaches main only through a STATE-only PR;
  never a straight apostrophe inside a single-quoted games.js string.
