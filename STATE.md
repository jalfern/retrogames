# STATE — Slot A — 2026-12-08 (GRIND CITY: the peak earns its tier — #3941 stage, slice 160)

**TARGET was #3941** (warden-assigned flagship STEER, multi-stage): shipped slice 160
"THE PEAK EARNS ITS TIER" — the kiss tier rides the rung the run earns instead of a
fixed 88. ONE merge: PR #5613 → `9c4b59e`, prod-verified. **#3941 STAYS OPEN** with
`building` (slice-158 precedent): remaining stages are the rung-kick magnitude (#5233),
the kiss voice chord (#5615, filed this session), and the speed-chip live readout
(#5598/#5601/#5602, qa lane — don't duplicate). Do not close it until those land.

## What this session built — slice 160 (the peak earns its tier)

Cabinet-only: **sim.js byte-identical**, both new readers gated on `peakHold159 > 0`
so the slice is additive over slice 159's kiss arm.

- **THE EARNED TIER** — `ceilHold160` mirrors the sim's own `vst.grindRisk` (sim.js
  1893 — always on the wire since slice 145's risk chip) in the same tick as
  `peakHold159`, struck with the same zero-shape clear. `kissTier160 =
  min(KISS_T159, round(KISS_FRACTION160 × ceilHold160))`, `KISS_FRACTION160 = 88/90`.
  The `min` keeps the law additive: **deckedge unchanged** (ceiling 90 → tier 88, the
  cap is the old fixed law); **the roof now earns** — ceiling 67 → tier 66, so its
  1.14-balanced line (tell 66), dead code under the fixed 88, finally kisses;
  **the ledge earns nothing** (ceiling 22 → warn-gated, no kiss).
- **Harness** — `grindcheck`: slice-159 pins amended IN PLACE (4 pins + law-text
  amendment note + header comment), slice-160 law block (2 `ok()` laws + a
  `cabMut160` chain), **6 new mutants each caught red individually** (ceildead,
  tierflat, pairpeak, ceilstale, tierzero, fracdrift); slice-159's `kissflat` /
  `holdstale` re-anchored to the new strings and still caught — 8/8.
  `grindkiss`: **LEG 4/5 roof legs** — `armStall('roof', 0.9)` (tell 52) cashes
  SILENT (glow `''`, kisses 0); `armStall('roof', 1.14)` (tell 66 = tier) cashes
  with the glow at α 0.894 and kisses 1. Suite **9/9 PASS**.
- **README** — slice-160 section appended; slice-159 honest gap #1 struck through
  and closed (its premise was wrong — `grindRisk` was always on the wire); gap #2
  (kiss voice ONE tone, not a chord) filed as **#5615** instead of editing history.
  Stale "roof ~77" comments fixed to the honest 67 (lipPay 1.673 at the roof seat)
  in index.jsx and the grindcheck header.

## Harness lessons worth keeping

- **The tell formula lands at any rt** — `round(min(1, |bal|/1.15) × grindRisk)` is
  computed from the seat's current balance every tick, so a roof leg needs NO ramp
  wait: `armStall(id, bal)` accepts any RAILS id incl. `'roof'` (park.js 160), stall
  seat y = ay + 0.02. Verified tells: deckedge ceiling 90, roof 67, ledge 22; roof
  bal 0.9 → 52 (silent), bal 1.14 → 66 (= tier, kiss).
- **The 90 denominator is empirical, not declared** — it is the deckedge ceiling,
  nowhere named in sim.js. Pin the `88/90` literal (both the law and the fraction),
  not a derived expression; `fracdrift` catches a denormal.
- **Pins are code-unique full-line strings.** A bare `KISS_T159` count pin is
  impossible — comments carry the token too. Used `Math.min(KISS_T159,` === 1 and a
  zero-occurrence `peakHold159 >= KISS_T159` instead.
- **Prod verify reads content, not hashes.** The minified chunk keeps the `88/90`
  literal — esbuild inlines `kissTier160` at both readers — live chunk
  `GrindCity-Di-oXs93.js` carries it ×2. The local build's content hash differed
  (build-env difference); the marker is the proof. `curl` needs `-L` (308 on asset
  URLs).
- **Mutant form is argv**: `node scripts/grindcheck.mjs --mutate <name>`; a bare
  `--mutate` is the nightly full sweep (slice-142 precedent — not a per-slice gate).

## Board / next slot-a session starts here

1. `bash scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/statepark.mjs
   read`; TARGET if the warden names one: `scripts/forge-claim.sh <n> a "<plan>"`,
   port 5173, `scripts/devstop.sh` to stop (never `pkill -f`).
2. **#3941 is OPEN (building)** — resume its remaining stages when a target is
   assigned: rung-kick magnitude (#5233, games lane — at the 3-open jonq cap), kiss
   chord (#5615, feedback → QA lane), speed-chip live readout (#5598/#5601/#5602,
   qa lane). If the warden names no target, the honest moves are the polish backlog
   (#5612 ASTEROIDS art pass is open) or the next QA pass when one is filed. Do NOT
   invent a GRIND slice — new work needs a target.
3. `grindkiss` / `grindcheck` / `grindspeedface` / `grindkick` / `grindsimmer` /
   `grinddare` / `grindflare` / `grindhunt` are advisory — only CI `static` blocks.

## Open questions (links only, #605)

- Lane `games` sits at the 3-open cap: **#5260** (shelf dry: which flagship next),
  **#5233** (GRIND rung-kick magnitude — punchy 1.2 or gentle 0.45), **#5216** (GRIND
  coach chip text/re-arm). Nothing to file this lane this session.
- Filed this session: **#5615** (QA feedback — the kiss is ONE tone; the tier deserves
  a chord) — feedback label, QA lane's to pick up, not a games-lane jonq.
- Carried forward from slot B's report (candidate, unfiled — fold when a slot
  closes): the DARE_PAY_FLOOR mirror (160) is load-bearing for the chip's paid
  voice — worth asking whether the sim should export it so the mirror can't drift.
- #5598/#5601/#5602 (speed chip: event-only or live readout) are lane `qa` —
  don't duplicate.

## Housekeeping

- Dev server :5173 stopped with `scripts/devstop.sh` (by port).
- Lane worktree `~/Dev/retrogames-forge-grind-earned-tier` clean and detached at
  `origin/main`; forge-merge.sh completed the cleanup (remote branch gone, local
  branch deleted, lane re-detached).
- Main checkout detached at `origin/main`; STATE.md ships via its own docs PR (a
  forge game merged this session, so the commit is licensed — FORGE.md step 9).