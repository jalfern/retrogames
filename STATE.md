# forge lane d — 2026-12-25 session (18:00Z start, 3h box; slot d / M5 Studio 2)

## What shipped

**ZELDA — scout round 1 + the wake-at-home death contract (#11212,
PR #11220, cbcf7e7).** The warden's SCOUT R-TYPE kick was
void: lane a resumed #11116 stage 3 at 17:53Z and the claim dry-run was
refused (held by a). The picker re-ran honestly (`idle-kick --pending`)
and answered SCOUT ZELDA — no scout-log entry, no Honest-gaps section;
round 1. Filed #11212, claimed, worktree
`~/Dev/forge-worktrees/retrogames-forge-d-zelda-r1` off origin/main.

- **Scout, played as a player.** Desktop 1280x720 on real keys across
  three driver iterations (the first two died on driver artifacts:
  instantaneous `press()` fell between fixed-timestep frames — edge
  inputs need ≥1 frame of hold — and a single-direction travel loop got
  wedged on terrain). Final leg: attract (frozen frame + shimmer,
  pixel-diff motion verified), sword cave talk + sword, an octorok
  killed with the sword and its drop walked over, the facing-block
  deflection measured live (blocked 0→1, no swing, no damage), the
  rupee grind, pause overlay. Zero pageerrors on every leg.
- **Phone legs.** 390x844 + 844x390: tap-to-start ✓, floating stick
  drag ✓ (px 112→193 portrait, 112→174 landscape), and the face chips
  settled with TRUSTED CDP touch holds (`page.context().newCDPSession`
  — the wrapper page has no `createCDPSession`/`setViewport`): B fires
  the bomb (4→3 + blast after the fuse), A the empty-hand jab. The
  first phone driver's "dead chips" were sub-frame synthetic taps —
  the house driver law MarioKart #11153 already documented. The
  README's stale "Mobile cannot bomb … declares no pad" bullet is
  rewritten: the pad is declared, touch bombing works, the crack-wall
  route is completable on a phone.
- **9 gaps found**, logged in the README's new `## Honest gaps` section
  and `scripts/scout-log.json` (`Zelda`, found 9): death wipes the
  quest (BUILT), rocks deflect by facing alone with no swing, a WEST
  FOREST rupee authored inside a tree tile (2,2) `#`, Aquamentus
  optional (pedestal F(4,2) in the boss room, win check never reads
  `flags.bossDead`), SHOP YARD's north exit skips WEST FOREST (`0,2`
  up→`0,0` breaks the `0,1` down→`0,2` mirror), no items beyond
  sword+bombs (no sword tiers, no keys — `L` in the legend, unused),
  no music (SFX only), frozen-frame attract, SOUTH SHORE's dog is not
  an original enemy.
- **Built the top gap — wakeAtHome (sim.js).** Death used to end the
  quest: GAME OVER → attract → `makeGame()` reset sword, rupees, bombs,
  the crack, purchases and containers (measured live: restart-after-
  death hearts 6, rupees 0, bombs 0, swordTaken false). The original
  wakes Link at the first house with everything. Now the death
  animation plays, then Link wakes at START (`enterRoom` rebuilds the
  cast), hearts refilled, a 2.4s grace window, purse + flags intact;
  the `wake` event chimes in the renderer sfx (event audit stays green:
  28 wired, 3 silent by reason). zeldacheck §7 re-pinned to the wake
  contract: **45 passed, 0 failed**. Browser-verified on the dev
  server: died holding sword + 5 rupees + 2 bombs → woke at START with
  everything kept, 0 pageerrors. The GAME OVER screen is unreachable by
  design — left in place as a polish-pass candidate.

## What's playable now

- https://jalfern.com/retrogames/zelda — die with the sword in hand:
  the death animation plays, a chime sounds, and Link wakes at START
  with hearts refilled and sword/rupees/bombs/progress intact. The
  GAME OVER screen is unreachable by design (polish-pass candidate).

## Next queued

- The 8 logged Zelda gaps are the ladder: the buried rupee + the
  `0,2`-up mirror are two-line data fixes; the facing-block deflection
  is a combat-feel law change (the original's rocks hit you); the
  boss-optional pedestal wants a `bossDead` gate question for Jon
  (fidelity call, not obvious).
- #11116 R-TYPE eight-boss roster: lane a owns it — do not touch.
- Holds at wrap: lane b #11207 LodeRunnerLite (PR #11222 open); lane a
  #11116 R-TYPE (no open PR — mid-build). The hot hour: lane c merged
  DOGFIGHT #11210 + its wrap, QA merged the EMBERWOOD sweep #11215,
  PapersPleaseMin #11236 landed — c/e/QA boards may hold fresh items
  this report has not surveyed.
- The game-queue shelf stays empty; Zelda's Honest-gaps list is now the
  freshest gap source on the board for the next never-dry walk.

## Open questions

- None filed this session. Pre-existing waiting-jon items, none
  authored here: #8624, #9065, #7803, #10077–#10079, #9840/#9841,
  and the Zelda economy retune parked on #6981 item 4 / #6977.

## Never to touch (open PRs, stale wraps — leave open)

#10980, #10909, #10795, #9730, #9640, #8429, #8272, #7790, plus the
other lanes' open holds listed above. Stale artifact carried: branch
`state/d-wrap` @ 9057806 (old MK-wrap STATE commit, never PR'd).

DEPTH: lane=d work=#11212 peak=209494 compactions=1