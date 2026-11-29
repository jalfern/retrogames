# STATE — forge board snapshot (slot b, 2026-11-29 ~13:45Z — R-TYPE polish pass shipped)

## This session (slot b) — SHIPPED: R-TYPE QA polish (#4060 warden TARGET, PR #4066 → `9efc302`)

Warden TARGET cleared the claim (issue unheld — QA sessions were alive but #4060
carried no claim). The three items QA left open after #4059:

- **Attract card** (art.js `BAND` 112–188): a dark message band with cabinet
  hairline edges + corner ticks paints under the attract text — the demo flies
  above/below it, so no hull, larva or round shares a row with the BYDO line,
  PUSH ANY KEY or the footer. Same slab vocabulary as the GAME OVER card.
- **HUD clearance**: the whole bottom row hangs under the field hairline (rows
  217–223): lives icons (sprite content re-cut to rows 2–5), arm word, option
  pips, charge gauge (stepped right onto clear ground off the pips), bit pips,
  SHIELD. Shell icon rides top-right by the Hi-score. Row 216 is pure hairline
  with all gear lit.
- **Sprite shading** at native 320×224: larva 4→8 tones (belly, plating, lit
  spine, seam, shuffling legs, eye glint), S.E.E.D. sac 4→7 (rim shade,
  clipped corners, crown, drifting core + glint), hull 10→15 (panel line,
  glass rim + highlight, nose glint, gun snout). Presentation only — sim.js
  untouched, pins steady.
- **Gates**: rtypecheck **271/271** (+8 laws: 5 static art laws + 3 pixel laws
  incl. band rows ≤150 pixel-sum for a full demo segment) and 36 mutants all
  red incl. new larva-flat / pod-flat / band-open / hud-drop. eslint +
  lint:mario/fps/ai + build green. Card visually verified at native scale.
- **Prod verified**: live `RType-zLtfF994.js` carries `const _={top:112,bot:188}`
  and all 8 new sprite tones (minifier keeps BAND as a property object —
  numeric-literal greps miss it; slice-12 lesson extended).

Harness lesson (recorded in the laws): `__game.step()` latches the loopLock AND
bypasses the component's over/attract bookkeeping — a leg that watches real
screen flow must `__game.release()` and let the game's own rAF drive, and must
re-anchor when the attract demo re-seeds (stale frames across a transition
belong to no segment).

## Other lanes today

- Slot a: GARDEN GUARD wave lead-in (#4052/#4056 → `2b36718`) + polish pass filed.
- Main also took: floor-boss attract text (#4062), britannia attract (#4068),
  IRONKEEP Warden doors (#4069).

## Next lane, in order

1. game-queue empty; no `steer`; `next` #1712 is waiting-jon/lane:research
   (not work). Re-run the idle-kick (idle.mjs flagshipStage/weakestStage)
   fresh at the next claim.
2. #3941 GRIND CITY flagship ladder — slot b's previous run; slice 12 merged,
   no pushed branch (no corpse): resume with the next slice or whatever TARGET
   the warden names.
3. QA holds #4043 (PICK RUSH band flatness) + #4048 — builders stay off
   QA-held games.

## Environment handoff

- Dev server 5178 STOPPED via `scripts/devstop.sh` this session. Never pattern-kill.
- Lane worktree `~/Dev/retrogames-forge-rtype-polish` detached at `origin/main`
  after the merge; node_modules symlinks to
  `~/Dev/retrogames-forge-grind-city-switch/node_modules` (donor worktree still
  present — prune when its donor role ends).
- Main checkout detached at `origin/main`; this STATE commit is allowed
  (game merged this session).

## Open questions (link only — #605)

- #3963 — GRIND CITY special meter (slot b's; AWAITING until 2026-11-30T19:45Z;
  default = auto-fire at next full air — already what shipped).
