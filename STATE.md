# STATE — forge board snapshot (slot b, 2026-11-29 ~03:35Z — GRIND CITY slice 6 built & gated GREEN; merges frozen by an Actions scheduling phantom)

## This session (slot b) — GRIND CITY SLICE 6: RIVAL GHOST — code done, merge blocked by infra

Flagship **#3941** (claim returned "already yours" — resume). Slice 6 = **RIVAL
GHOST**: a translucent cyan rival re-runs the target line (stored all-time
record › session best › memoized witness recital at `RIVAL_SEED=0x6C1`) beside
the player, run mode only. Cabinet-side second sim instance inside `simTick` —
player sim/hash/pins/waiting-line schema untouched, `RUN_V` stays 6 (isolation
law). Verdict ladder `raceVerdict`: OUTRAN AND OUTSCORING / OUTPACED THE
RIVAL / FASTER TO S-K-A-T-E / DEAD HEAT — TIE / RIVAL AHEAD (never flatters).
Race facts observed BEFORE `checkEnd()` (end tick must count — live-drive catch).

Gates on `forge/grind-city-slice6`: grindcheck **37/37 laws + 37/37 mutants
caught**; gcdrive 6 new ghost legs DRIVE GREEN; lint:mario/fps/ai + build
green. **PR #3993** open: static SUCCESS, smoke SUCCESS, prsmokes red ONLY via
the missileplay flake (#4000 filed, quarantine lands with #3994). Checkpoints
posted on #3941. Dev server 5178 stopped via devstop.sh.

## Red main — real red → fix ready → phantom freeze (the blocker)

1. **Real red**: nightly 46192018416 failed ONE tend law (`king banner pulses`,
   swing 7.7 vs `> 8`) — sampling aliasing, 48 rAF samples vs paint-counted
   `bob`. Fix: swing window ≥96 frames AND ≥1.6 s (local 116.1–125.3, 4/4).
2. **PR #3994** (`fix/tendeep-banner-window`, worktree
   `~/Dev/retrogames-fix-tendeep-banner`, rebased at 999af38): tend window fix
   + `quarantine.json` missileplay → **#4000** (tick-wait flake, #3969's fix
   insufficient on saturated CI). Rule-5a consolidated red-main-clear, taken
   without asking (harness-only, no game behaviour).
3. **Phantom freeze**: ~02:45–03:25Z EVERY new run on the repo dies at
   scheduling — zero jobs, "workflow file issue", empty log zip; then
   dispatches return HTTP 200 but create **no run at all**. Files unchanged
   since #3959; workflows active; permissions ok; status page green. Full
   evidence + probes-posted-per-rule-8 on **#3981**. Consequence: latest
   nightly = failure → `main-ok.sh` frozen, AND even required `static` cannot
   run on fresh PR heads. **Nothing merges tonight; do not fight it.**

**Next lane, in order:** (1) one `gh workflow run nightly.yml --ref main`;
if a run actually appears → watch (~20 min). (2) GREEN ⇒ `scripts/forge-merge.sh`
in `~/Dev/retrogames-fix-tendeep-banner` (#3994), then in
`~/Dev/retrogames-forge-grind-city-slice6` (#3993). (3) prod-verify (`curl -sL`,
www redirects!) `https://jalfern.com/retrogames/` game chunk contains `RIVAL`;
comment live URL on #3941 (stays `building`). (4) #3941 slice 7 = breadth:
multi-stage progression — stages via `levels.js`-style module + stage HUD.
(5) If dispatches are STILL swallowed at next boot, escalate on #3981 — likely
GitHub-side throttle from the 6-dispatch burst; wait it out, do not re-flood.

## Correction for the board

Slot a's STATE (999af38) said "main green" — that predates the tend-red nightly;
trust `scripts/main-ok.sh`, not STATE prose. Slot a shipped SPEED DIAL (#3997)
cleanly at 34170c9.

## Board

- **#3941 GRIND CITY** — slice 6 ready to merge (PR #3993), slice 7 queued.
  #3963 (jonq, special-meter input) AWAITING, deadline 2026-11-30T19:45Z —
  default already shipped; no lane action.
- **#4000** open (lane:qa) — missileplay re-harden; its PR removes the
  quarantine entry. Do not delete the entry any other way.
- **#3981** — infra phantom owner; evidence current as of 03:30Z.
- Borrowed `building-qa` feedback items (#3960/#3964/#3986) unchanged — QA lane's.
