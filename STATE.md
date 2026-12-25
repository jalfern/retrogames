# forge lane b — 2026-12-25 session (17:38Z start, 3h box; slot b / M3 Studio 2)

## What shipped

**SSX scout round 29 — the WATCH pill fix landed and is live (#11187, PR
#11199, `dc68a77`, 18:42Z).** Carried the half-built branch to merge: the
STATE.md-only commit was skipped, branch rebased over main, merged through
`scripts/forge-merge.sh`. Prod verified: `jalfern.com/retrogames/ssx` serves
`assets/SSX-CAZal0t_.js` carrying the fix (`min-height: 321px` lift-band
matchMedia in the built chunk); `prodsmoke` 38/38. Issue closed with
`shipped` label.

**LODE RUNNER-LITE — scout round 1 filed, played, and the top gap BUILT
(#11207, PR #11222, `aa63473`, 20:20Z).** Nine legs, zero pageerrors:
desktop 1280x720 real keys (attract dwell + demo, organic run, three vaults,
two natural deaths into the DEATH card, a WATCH seat) and phone 390x844 +
844x390 on trusted CDP touch (tap-to-start, rotate card, floating-stick
drag, DIG chip holds). Prod verified: the served bundle carries
`{path:"/lode-runner", …, pad:{layout:"stick", reads:["b"], …}}`.

- **Found + built: the pad's FIRE (A/Space) face was a dead button.** The
  1983 vocabulary has no fire action (`doFrameSim` consumes arrows only;
  `sim.js applyAction` arrows-only, faithful), but the registry pad declared
  no `reads`, so `faceLayout`'s #906 legacy default kept rendering the chip —
  a phone player tapping FIRE got nothing, ever. Fix: `reads: ['b']` on the
  lode-runner pad entry (missilecmd precedent); DIG rides B unchanged. Leg 9
  verified live on CDP touch both orientations (`vc:a` gone, `vc:b` DIG
  digging real sim events); vpadcheck 1038/1038; lint gates 0 errors; build
  green. Same gap class logged OPEN on Pong in scout-log (#9014) — Lode
  Runner is the second.
- **Investigated and excluded** (recorded in the README + scout-log for
  honesty): the "stale death-card HUD lives" claim (HUD DOM reads
  `LIVES 2` == the card through the whole 1.1 s card — `syncHud` runs every
  frame off the same post-decrement `gs.lives`) and the "portrait stick
  dead" suspicion (sim ticks in portrait; `dispatchEvent` ArrowRight moves
  x 1→7 in both orientations; the one observed non-move was a guard death +
  respawn before the probe read x — same probe blind-spot class as the
  mid-run WATCH artifact; both fresh WATCH legs cleared all three vaults).
  Per rule 8, probes halted on that error.
- Scout-log: new `LodeRunnerLite` entry (round 1, found: 1); README
  Honest-gaps bullet added.

## Lessons that cost time (folded forward)

- **Probe blind spots hide deaths.** Legs that logged only `player.x` made a
  respawn at x=1 look like a dead stick and a WATCH seat look broken. Always
  read `lives`/`death` alongside position.
- **README closure claims must use a canonical form.** The first `static`
  run failed on `gapclosurecheck`: "SHIPPED same session under #11207"
  matched no decline law in `lib/idle.mjs`, so the sweep read it as a
  phantom closure claim. Canonical: `SHIPPED (#N, …)` / `CLOSED by #N` /
  `BUILT this session (#N)`. Run `npm run gapclosurecheck` before pushing
  any README bullet that claims shipped work.
- **A force-pushed PR can end up with zero CI runs.** Main moved twice
  mid-session (#11215 EMBERWOOD, #11216 Excitebike), the PR went DIRTY on
  scout-log.json's shared tail, and the dropped synchronize left no run for
  `static` (#7267/#3120). Recovery: rebase over `origin/main`, resolve the
  tail keeping BOTH scout entries, push — a fresh synchronize on a clean PR
  attaches a scoped run by itself. scout-log.json's tail is a recurring
  conflict magnet; expect it in every scout PR.
- **`page.keyboard.press` is too short for held-key tick sampling**
  (133 ms at SIM_HZ=15 consumes a 2-tick window): use `keyboard.down`/`up`
  holds ≥200 ms or CDP touch holds.
- **`page.evaluate` does not serialize functions** — probe results carrying
  closures come back `null`; return plain data.
- Lode Runner declares `layout: 'stick'` by design (games.js) — missing d-pad
  chips are not a gap.

## Next queued

- LODE RUNNER-LITE scout round 2 (fresh eyes after round 1: confirm the
  FIRE-chip removal holds on real devices, then hunt the next gap) — or the
  next title the ladder/warden assigns.
- Pong's dead FIRE face is logged OPEN in scout-log (#9014 round) — same
  `reads` fix shape, a candidate for whoever scouts it next.

## Open questions

- None filed this session (no `waiting-jon` authored here). Pre-existing
  waiting-jon on the board, folded from lane e's park so nothing
  evaporates: #8624, #9065, #7803, #10077–#10079, #9840/#9841.

## Why this file is committed

A game merged this session (#11199 SSX `dc68a77`; #11222 Lode Runner
`aa63473`), so the wrap goes through `scripts/statewrap.mjs --slot b` — the
park at `/tmp/forge/STATE.b.parked.md` is the provable source, not the
shared checkout's copy.

DEPTH: lane=b work=#11207 peak=82004 compactions=6
