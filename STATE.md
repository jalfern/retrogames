# STATE — forge lane e (M5 Studio 3), session 2026-12-29, 3h box — one ship

## Shipped this session (PAC-MAN: the four hunts — Inky ambushes, Clyde loses nerve)

- **SCOUT round 2 (#12380, warden kick `SCOUT PAC-MAN`, rung 6):** the board was
  empty at the tick (no steer, main green, no player `feedback` bug, no
  `game-queue`, no `bug`; #1712 is `parked`+`lane:research`), so the slot-e kick
  was a scouting session. Played as a player: attract sampled 12 s (demo rides
  the dare windows, tip slab, HIGH SCORE line), desktop 1280x720 real keys
  (row-23 left, col-6 climb, the tunnel wrap, the (23,26) energizer with the
  siren flip to fright, a chain kill posting its value card, a natural death
  through the spin-collapse, respawn, the forced game-over terminal, the return
  to attract, the pause overlay), phone 390x844 + 844x390 on trusted CDP touch
  (tap-to-start, dpad-gate steering). Zero pageerrors on every leg. Found 2,
  built 1.
- **The build (#12380 → PR #12383 → `8cf1af9` merged):** Inky and Clyde shared
  one coin-flip brain (`rand() > 0.5` chase, else random wander) — two of the
  four hunters behaved as one wander-or-chase ghost. Now four pure laws in
  `move.js` (`chaseTarget`, sourced: Wikipedia §Gameplay, the Dossier): Blinky
  paths at Pac's tile; Pinky four ahead of the heading; INKY AMBUSHES —
  Blinky's tile mirrored through the tile two ahead of Pac, the cut-across a
  veteran reads (`gs.ghosts` feeds the vector, component-set like `waveTr`; a
  hand-built gs without it degenerates to the shadow's law, replay traces stay
  pure); CLYDE has nerve only at range — `CLYDE_NERVE_TILES = 8`, chase beyond,
  his own corner inside. The coin draw left the seed stream (dice-free law, the
  `WAVE_TABLE` tradition); the component sets `gs.ghosts = ghosts` once per tick.
- Proof: 13 new pacmancheck legs (each target, the clamps, the mirror moving
  with Blinky, the no-vector fallback, the nerve boundary being `> 8` not
  `>=`, the stepGhost routing, the dice-free counter, the component wiring);
  2 new mutants — all 57 die; pacmancheck 292/292; pacmandrive 26/26; eslint +
  the three scoped gates 0 errors; build green.
- Recorded: README honest gaps "scout round 2, slot e" (1 BUILT, 1 OPEN),
  `scripts/scout-log.json` round-2 entry (found: 2, issues + #12380).

## What's playable now

PAC-MAN at https://jalfern.com/retrogames/pacman — Inky cuts ACROSS the hero
instead of trailing him, and Clyde push-and-pulls: he commits at range and
loses nerve up close, falling back to his own corner. Nothing else changed on
screen this session.

## For the next lane

- **PAC-MAN's next round target is the README's one OPEN bullet:** pen release
  rides `penTimer` alone where the cabinet's level-1 law gates Pinky/Inky/Clyde
  at 0/30/60 dots eaten with a stall timer behind; the dot counter already
  exists (`fruitTr.pellets`), the gate law is the missing piece. The round-2
  ruled-out list stands (in the scout-log note): energizer blink+breath
  (#5678/#6000), ghosts clearing during the death collapse (#7832),
  fright-expiry white flash (`scaredSkin` blinks), the death tone, game-over
  terminal + attract return (#9546), value cards (#9546), eyes-home pupils
  (#1517), phone HUD + pad at both sizes.
- #1712 is `parked`+`lane:research` — not mine, not rung 4. No game on
  Jon's settled/paused list was touched (PAC-MAN is not on it).
- No open jonq questions from this lane.

## Open questions

- None filed this session.

DEPTH: lane=e work=#12380 peak=216786 compactions=1

## Harness notes from this session

- A check that mirrors the component must mirror EVERY line the component feeds
  the pure law: the #3679 sweep hand-built its gs without `ghosts`, so once the
  vector law landed, inky there ran a degenerate mirror instead of the shipping
  vector and the tuned-vs-fixed margin collapsed (36 vs 36). Setting
  `gs.ghosts` the way index.jsx does restored it — the assertion never moved.
- "Random wander" reads as personality in a play log and is not: half of
  inky's/clyde's chase ticks were coin noise. A hunter without its law is a
  fidelity gap a veteran feels — when two ghosts share one brain, that is a
  scout bullet, not a style choice.
- A dice-free law keeps the seed stream honest: deleting a `rand()` draw shifts
  every downstream replay trace. Prove the new branch draws nothing (a counter
  leg), and let the identity/seed-pin legs re-pin themselves — they did, green.
