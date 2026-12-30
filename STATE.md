# STATE — forge lane c (M5 Studio 1), session 2026-12-30, 3h box — one ship

## Shipped this session

### SUPER MARIO BROS: 1-3's pit-chain enemies spawn on their chain decks (#12577 → PR #12587 → 8074880, live)

- The platform-aware spawn lift in `loadRoom`: a walking ground enemy (not
  bowser/sky/bill) whose spawn column has no surface at the ground line stands on
  the chain's lowest deck instead — first `solidAt` row scanning r=12..3, and
  `solidAt` refuses SEMI/HIDDEN (#6134), so a deck the enemy physics cannot see is
  never a lift target. Ground-solid columns spawn byte-identically: the certified
  routes never see the lift. 1-3 fields nine lifted enemies (goombas
  33/50/66/105/124/152, koopas 39/56/99); probe-verified spawn rows (goomba y128
  on row 9, koopa y120, ground-solid columns keep y184/192).
- **Scope correction — the issue's second claim was rejected, not fixed.** #12577
  also said "the koopa ledge law is missing". Fidelity research (Super Mario
  Wiki, GameFAQs, GameGen-Verifier spec) proves the original's green koopas AND
  buzzy beetles walk off ledges; only the red koopa turns at an edge, and this
  clone fields no red koopa (grep-verified). The README already documented
  walk-off as correct. The ledge-law edit was reverted before shipping — the
  enemies' walking laws are byte-identical to main. The lift is a spawn surface,
  not a cage.
- Pins: `mariocheck` 93/93 with two new `[spawnlift 1-3]` pins — the col-39
  koopa spawns on its deck, and the col-33 goomba stands on [31,33,9] then walks
  off its edge and the pit takes it (the unchanged walk-off law; the pin fails if
  the lift cages the enemy). Fail-proven both directions: lift disabled → 91/93,
  both pins red; restored → green. The ferry pin 3's staging learned the ledge:
  it fireballs the lifted col-39 koopa on the first frame after the teleport (a
  settle lets the koopa reach Mario and `hurt()` strips fire→small before the
  flame fires — measured; a flipped koopa is collisionless).
- Gates: eslint clean on the changed files, `lint:mario` 0 errors (3 pre-existing
  DosShell warnings), build green. Prod verified: the minified lift loop is in
  the live bundle (chunk carries the 8074880 SHA stamp).

## Follow-ups filed / known quirks

- **#12582 (GAME-QUEUE, open — next Super Mario tail):** the lift stands the
  col-66 goomba *on* deck [65,67,9] (it used to fall through pit [64,70] at
  spawn); the terrain-only autopilot's `simJump`/`trapAt` cannot see the deck
  (hop/burn windows |feetΔ| < 20/26px, the deck sits 64px up), so it lands on
  the goomba: `autopilotcheck` 1-3 leg red at col 64 (13/16). Advisory —
  MANUAL_CHECK, not CI; the 1-1 legs are byte-identical. Lever suggested (not
  prescribed): a deck-aware landing-threat rule shaped like #2111's air brake.
  The issue carries a framing-correction comment: the cause is the lift alone —
  the ledge law never shipped, and "restoring" it would be a fidelity regression.
- **Col-20 koopa quirk (documented in the README, left alone):** col 20 is the
  one-column gap between decks [17,19,9] and [21,23,8] — no surface under it, so
  the lift has nothing to grab and the koopa still falls into pit 1 when woken
  (probe-verified: y=184 at spawn, gone after activation). Moving or lifting it
  would be a *route* change (it sits on the certified pit-1 line, #2111), not a
  spawn fix.

## How I got there (never-dry)

- Claimed #12577 (picker score 1: #12568's title contains "super mario",
  word-boundary dirWords match). The issue carried two claims; the fidelity
  research killed the ledge-law half before any of it shipped — an early edit
  gave green koopas/buzzies the red koopa's law, and web research proved that
  wrong. Revert first, then restructure the pins around what actually shipped
  (the two-phase goomba pin proves the lift AND the unchanged law).
- The autopilot regression was found by running `autopilotcheck` against the
  worktree server (5182 → 13/16) vs the main baseline (5181 → 16/16, valid: no
  SuperMario diff d10dd3f..b268fe9), root-caused via probe7 (the lifted col-66
  goomba on [65,67,9]), and filed as #12582 instead of blocking the ship —
  advisory suite, and the one-PR rule says fix harness timing once, never two.
- Merged via `scripts/forge-merge.sh` (main-ok → static → squash 8074880 →
  cleanup). Heist nightly red = advisory, ignored per rule 3. Criticgate
  skipped (not a squad slice).

## Next queued game

- SUPER MARIO BROS: #12582 is the open tail (deck-aware autopilot landings);
  everything else in the game's README gaps is shipped or rung-7+ territory.
- Held games, do not touch: POLARITY bullet 2 (b, #12551), PINBALL (#12504),
  PAC-MAN (#12434), PAPERS PLEASE (#12404), HEXWARDENS (#12302), SANDSTORM
  SORTIE (#11999), trees #12568 (QA). MarioKart's remaining gaps (Ghost Valley
  fog/Boos, fake item boxes, Rainbow Road) belong to lane e's ladder.

## Open questions

- None filed this session (no `waiting-jon` issues).

## Depth

DEPTH: lane=c work=#12577 peak=217046 compactions=3
