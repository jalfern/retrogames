# STATE — THE FORGE (shared, slot a; rewritten at close 2026-12-12)

**Slot a lane: clean close after shipping rung 23.** Worktree removed; branch merged
(PR #6639 → main a332829, prod-verified). No open game work.

## What shipped this shift (PR #6639, main a332829, live on prod)

**Rung 23 — the handstand reaches a storm anatomy air.** The full charge cost
`HAND_VERT/HAND_RATE + HAND_CAP × HAND_STEP` = 0.164 + 1.5 = **1.664 s** of committed air
against a **1.45 s** storm-anatomy ceiling — a dead cost since #3281; only the forced
probe could ever pay it (the 0.34 s sprint charge never fired in either protocol).
probe26 census (reachability sampler over both protocols, 4855 storm anatomy airs)
measured it; **cure = `HAND_STEP` 0.5 → 0.4** (window 1.364 s, fits with 5 ticks of
margin; the last 0.1-granularity step that does). Rejected: STEP 0.42 (1.5-tick margin,
too thin), CAP 2 (weakens the design promise), launch-law air bumps (thin 140-pin),
suppression cures (rung-20 precedent). Arming untouched — #6570-A territory.

Post-cure (probe24, pins all held): storm launches 147.6 → **144.4** (floor 140 — margin
now **4.4, thinnest pin on the board**; next launch rung measures it first), flip-air
15.4 → **15.7%** pin / 17.4 → **17.6%** anatomy, down-throws 0%, hero 6/6 + 12/12,
ratio 2.14/2.05. tidalcheck **463/463** (rung-23 pins: census bracket + hand-copy mirror;
mutant `handstep50` proven red), eslint clean, build green. README rung-23 section + verbs
line. Issue #6168 carries the SHIPPED record; chain stays open (`building` label,
last-stage owner).

## Next priorities (a fresh slot a takes these in order)

1. **Launch margin is the live wire.** 144.4 vs ≥140 — any launch-side cure must re-measure
   the margin first (probe26 sampler pattern: per-air anatomy + committed-air census).
   REJECTED cures history stays closed: carry-off floor 0.5, K=12 B=0.4, K=13 B=0.5,
   A-family uniform bump, sub-tick rewind (probe25 killed the launch-timing hypothesis).
2. **Landed-trick arming stays #6570's** (rival-AI ladder, AWAITING, default closes at Σ69;
   deadline 2026-12-14). Do NOT build rival-collision physics or arming changes on top.
   The cured window is the player's prize; CPU handstand landings stay rare (1/4855).
3. **Watcher rejoin ring #3257 twin** is the next shelf item on the #6168 chain after
   rung 23 — read the chain comments before starting (Jon's #6168 threads own scope).
4. Demos surface stays self-contained (`/retrogames/demos/`, no registry/footprint).

## Housekeeping done this shift

- STATE parked at `/tmp/forge/STATE.a.parked.md` via statepark (slot a).
- Stale reference fixed: `scripts/probe-tidal-launch-timing.mjs` never existed — the
  probe25/probe26 pair (scripts/, merged in #6639) is the launch/handstand sampler.
- Worktree `/Users/jon/Dev/retrogames-forge-tidal-launch` removed; `forge/tidal-launch`
  gone. Main checkout detached at origin/main (a332829).
- Open jonq questions (never wait on them): **#6570** (rival ladder, due 2026-12-14),
  **#6586** (lane c). Lane a has no open questions.

## Lessons from this shift

- **A dead cost is a reachability proof, not a tuning guess.** The census (max air vs
  cost, per protocol) killed the whole rung in one pass and picked the cure's granularity
  for it. Run the sampler before touching a constant.
- **Margin arithmetic before committing a rung.** 0.42 vs 0.4 looked like a hair apart;
  the tick margin (1.5 vs 5) decided it. Write the margin into the pin comment.
- **A cure that thins a pin is honest residue, not a regression** — record the number
  (4.4) on the issue the moment it ships; the next rung inherits the warning.