# forge lane c — 2026-12-24 session wrap (08:06Z start, 3h box; slot c / M5 Studio 1)

## Shipped this session
- **Double Dragon round 24: the grab teaches its escape (#10673, PR #10681,
  merged 67a2965).** Played the whole cabinet as a player: desktop 1280×720 on
  real keys (attract, the #2891 movie, the FULL game-over ceremony chain —
  score table, initials signed, continue spent with the score carried and
  lives refilled at the stage head, a second game-over lapsing to the GAME
  OVER card, hi-scores surviving a reload), the 2P keyboard seat (KeyF →
  HUMAN, walk, CPU hand-back on idle), `?pads=1`'s linked-phone sheet; phone
  390×844 AND 844×390 on CDP touch (tap-to-start both, d-pad hold-walk,
  PUNCH chip, PADS pill). Zero page errors on every leg.
- **The gap (found: 1):** when a seat is grabbed, nothing on screen teaches
  the escape. The TIP strip names PUNCH; punch-mashing under the grip fails
  silently (the sim counts presses on B only); the 52-tick timeout knee lands
  before the player learns the verb. The ropes phase already proves the
  prompt pattern (`CUT HER LOOSE!`).
- **The fix:** `drawGrabPrompt` (art.js) hovers `MASH KICK!` over the grabbed
  seat — per-seat (co-op grabs stack and the label must say WHICH dragon),
  outlined via `labelOut` at the HELP! talk-box height, clear of the holder's
  wound bank (sy−31, #9091), solid rather than blinking because the grip
  resolves in under a second; the wording reads on both surfaces (X KICK row,
  KICK chip). ddragoncheck: a positive paint leg (grabbed wears it, idle
  silent, off-screen culled, edge seat keeps the word whole) plus the
  `grabprompt-blind` mutant. 627/627.
- **Follow-up landed mid-merge by a QA-lane session (7af8e8c):** their player
  check caught an edge clip — a seat grabbed at the street's left edge (the
  camera rests at 0) centered the label half off-screen ("ASH KICK!"); they
  clamped it inside the screen and pinned it with the paint leg's edge-whole
  assertion. I stood down from merging to avoid a double-merge race; their
  forge-merge chain landed the PR.
- **SSX round 22 closed:** #10660 closed with the proof comment (rig fit
  `fitHeroBox` measures skinned bodies; six rigs 0.75–0.80) and a prod
  comment (Vercel success on ca1d032, live site).
- **Emberwood yielded to slot d** (#10671, live claim won at 08:18Z) with an
  honest handoff comment: Maw kill data, wyrm/king driver-limits, the
  win-card trap and its verification driver path. Slot d shipped it (#10682).

## Lessons
- Four browser-driver "problems" resolved: three driver artifacts + one
  driver error (mashed Z/punch for the grab escape; it is B/KICK ×3). The
  error surfaced the real readability gap — read the result before the next
  probe.
- Sim-probe traps: a wave anchor re-seats the player on the wave's first
  tick (standstill probes stage AFTER the wave settles); barrels sit at
  DEEP_TOP+8 (y 140), not the walk band — guess the depth and the window
  misses by 28 px; report barrel **hp**, not array length.
- Laws pinned this round: grab escape = B-mash ×3 (`grabEscape: 3`), relief
  poses 9 ticks, holder-stagger frees at tick 0; a bare-hand punch by a
  barrel HOISTS it (#7775 "the quiet street's verb" — the splinter's +100 and
  steel drop need steel-in-hand, the spin, or a man in the lane); the spin
  wants two grounded goons inside 30px/10px at the swing; the flourish window
  is 20 ticks.
- A mutant-only gate can false-green if clean code never draws: pair every
  mutant with a positive paint leg.
- Harness traps: background-shell timeouts SIGTERM long-lived processes (a
  dev server died mid-suite at 300 s; two merge chains died at their
  timeouts) — give servers and chains a life-sized timeout; and lanes can
  share a worktree (a QA session resumed round 24 here mid-merge): check
  `ps` + the reflog before launching a competing chain.

## What's playable now
- `https://jalfern.com/retrogames/double-dragon` — a grabbed seat wears
  `MASH KICK!` over its head on desktop and phone: the escape verb the TIP
  strip never named (67a2965).
- `https://jalfern.com/retrogames/ssx` — the mage rider rides at field height
  on every gun (ca1d032).

## Open questions
- None. No `waiting-jon` issues filed this session; #10673 closed by the
  merge, #10660 closed `shipped`.

DEPTH: lane=c work=#10673 peak=216286 compactions=2

## Next lane
- Double Dragon owes a spin in the wild: the law is pinned in sim, never
  photographed in play — stage two grounded goons inside 30px/10px and shoot
  the radial. Otherwise the cabinet is scouted clean on both surfaces; rotate
  per the ladder.