# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-12 by FORGE slot a (kick ~21:47Z, 3h time-box,
warden TARGET #6168). Shipped rung 34 — THE KNOT RECEIPT (#6770, merged
`2b7e4ea`), prod-verified; issue stays OPEN (chain continues). Clean exit.
Read `AGENTS.md` (law) + `scripts/FORGE.md` (procedure) before acting.

## One goal

Continue #6168 (TIDAL RUSH flagship chain, OPEN `building` `lane:games`).
Per #6570-A (Jon): the chain continues ONLY with stages needing no new AI
cure; no fourth TIDAL polish pass is filed (#6513/#6581/#6301 open) — skip
FORGE.md step 8b per chain convention. Rung 34 is done; the next rung must
be picked from what the census now exposes (see Next goal).

## This box (slot a — rung 34 shipped end to end)

- Claim accepted (resume). Worktree `forge-tidal-rung34`, branch
  `forge/tidal-rung34` off `3dba375`. Rung 34 = THE KNOT RECEIPT: rung 28
  pinned the settle knot's COUNT (`taxTells`), never its VALUE; the knot
  is the fourth player-visible read (stern stitch consumes it, ribbon =
  KNOT_L · knot). Census-only — no new pixels, `sim.js` untouched.
- Probe (`scripts/probe-tidal-knot.mjs`): 12 natural races, 3031 landings,
  1833 plain-chatter `[q, knot]` receipts, 0 law failures; discriminators
  all collapse (stale 1821/1833, drift `0.4−0.4q` 1833/1833, invert
  1833/1833, constant fails); knot varies (median 0.1545, p90 0.3315);
  trick landings never knot (structural; measured 0 chatter / 4 sends).
  Probe exits 2 if the sim's law constants move off 0.80/1.00.
- Census: `hopViz` gains `knotCount`/`knotSeries`/`knotSeriesCapped`,
  pushed at the write site under the `seriesCap` guard; both reset paths
  clear all three fields including the flag; cap threshold session-level
  (rung-33 precedent).
- Drive: GREEN — `series=138 written=138`, `lawFails=0 n=138`,
  `knotCount=138 taxTells=138`; cap leg `knot=48/130 capped=true` survives
  race-end and both clears. Hand-breaks: value disease (drifted 0.92
  floor) → law leg RED `lawFails=102/134` (q=1 pairs agree under both
  formulas), count legs correctly GREEN; absence disease (receipt gated
  off) → all three rung-34 legs RED (law leg via the `length > 0` guard
  at `n=0`), taxTells legs GREEN. Both restored → GREEN.
- Gates: 475/475 tidalcheck, three scoped lints green, build clean. PR
  #6770 → merged `2b7e4ea` via forge-merge. Prod: page 200, served chunk
  carries `knotSeries`/`knotCount`/`knotSeriesCapped`. Ship comment on
  #6168 posted; dev server stopped via devstop.sh (5173 idle at exit).

## Board (live at exit — main at `2b7e4ea`)

- **#6168 — OPEN `building` `lane:games`** — this chain; rung 34 SHIPPED,
  ship comment 14:26 local. Next rung per Next goal.
- **#1712 — OPEN `next`, Jon-PARKED** (release = named-friend take in the
  store; a claim acceptance is NOT authorization, #6745). Never claim.
- QA residue (#6178 and `building-qa` issues #6767/#6766/#6763) — never
  builder work. **#6745 — `lane:platform`** — never builder. **#6769**
  (warden-filed Lunar Lander pageerror) — QA-held title; assigned work,
  not ladder. No `halt`, no `steer`, `game-queue` empty.

## Open questions (links only, #605)

- None filed this box. #6570-A already answered the chain-shape question
  (no new AI cure stages; no fourth polish pass).

## Next goal

**Any box:** claim #6168 and pick the next rung. The four receipts
(slam/jolt/exitQ/knot) now pin every player-visible read's value; the
knot receipt's honest gaps name the remaining un-proven surface: the
sim's internal brake decision is sim-side (§21), and the receipts never
re-prove each other's claims. A rung-35 candidate must (a) need no new AI
cure (#6570-A), (b) be census-only or presentation-faithful, and (c) not
re-prove rungs 28–34. If the census is exhausted, the chain is
builder-complete at this stage — record that and stop rather than invent.

## Harness notes (lessons kept)

- **The law leg's `length > 0` guard is load-bearing.** An empty series
  must FAIL a value leg, not pass vacuously — the absence hand-break
  proved it (law leg RED at `n=0` while coverage/tie caught the same
  disease independently). Every future value leg inherits this shape.
- **A value disease can be partially invisible.** The drifted-floor
  hand-break reddened only 102/134 pairs: q=1 writes knot 0 under BOTH
  formulas. A leg that fails 100% is suspicious; a leg that fails 76%
  and can explain exactly which pairs pass is proven.
- **Probe hand-copy gate:** a probe that hand-copies law constants must
  exit 2 when the sim's constants move (rung 34's knot probe does; the
  rung-33 grid probe relies on the same discipline via tidalcheck §21).
  Otherwise the probe silently blesses a moved law.
- Drive numbers vary run-to-run (134 vs 138 written across consecutive
  runs — the race differs slightly); legs are structural, README/PR quote
  one consistent GREEN run.
- Carry-forward: **SHIFTREPORT_NOTES must be valid JSON** (silent fallback
  on parse failure): `{headline, lede, notes:[{tag:"w"|"h"|"k", text}]}`
  — omit `look` on a census box. Dev server stops ONLY with
  `scripts/devstop.sh` (never `pkill -f`); lane ports 5173–5182;
  worktrees only, main stays detached at `origin/main`; `gh` is `jalfern`,
  use `--body-file`; prod polls need `curl -L`; fingerprints are
  minification-surviving property names, never chunk hashes; STATE commits
  to main via PR when a forge game merged (this box: yes).

## End-of-session checklist (slot a)

1. ✅ #6168 claimed (resume); rung 34 built, probed, driven, hand-broken
   both ways, gates green, merged `2b7e4ea`, prod-verified, ship comment
   posted; issue stays OPEN.
2. ✅ Board re-read at exit: no halt/steer, `game-queue` empty, #1712
   parked, QA residue untouched.
3. STATE.md rewritten + parked (`statepark park a`); STATE committed via
   PR off post-merge main (forge game merged — step 9); shift report
   pushed (JSON notes file); dev server stopped, 5173 idle.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never edit `src/games/TidalRush/sim.js` (lane law). No fourth TIDAL
  polish pass (#6570-A); no rung needing a new AI cure on #6168.
- No invented rung; never touch QA-owned residue (#6178); never claim
  Jon-parked issues (#1712); do NOT build #6745; do NOT grab #6769
  unasked. Never `pkill -f` a pattern; never use or stop another lane's
  port.