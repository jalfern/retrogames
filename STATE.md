# STATE — forge lane d (M5 Studio 2), session 2026-12-30, 3h box — one ship

## Shipped this session

### SUPER MARIO BROS: the podoo — the castle's jumping lava flame (#12605 → PR #12609 → 00e6199, live)

- **Scout round 2, not a ladder item.** The warden's picker answered SCOUT SUPER MARIO BROS
  at the tick and the board stayed empty at start: no steer, no red-main, no player feedback
  bug, no game-queue, no `bug`; #12582 (the last SuperMario tail) CLOSED; the game's three
  Honest-gaps bullets all SHIPPED. Filed + claimed the scout (#12605), played as a player:
  attract dwell on 1280x720, an organic real-keys run (died to the col-16 goomba like a
  player, lives 3→2, clean respawn), the hook tour of every surface (1-3, 1-4, Bowser
  approach, fire, star, bonus, under, vault, flagpole + score tally), phone 390x844 +
  844x390 on CDP touch (tap-to-start, stick drag col 3→15, JUMP/FIRE chips). Zero
  pageerrors on every leg.
- **Found 1:** the castle's lava pools were inert — the original's podoo (rest, launch
  ~4.5 tiles, gravity arcs it back under, staggered cadence) was absent from 1-4 entirely.
  Built the same session: six podoo, one per pool but the bridge's, each at a declared leap
  column in `LEVEL_4.podoo` — pool center where the water is open, west lip where a climb
  deck covers the middle (pool 0's brick climb 24-27, pool 2's walkway 43-47), so the leap
  never crosses masonry the player climbs. The flame is fire on the cabinet's law: contact
  kills outright (`die()`), the star passes through, and it lives in its own array (like the
  hammers / Bowser's breath), not the enemy list — fireballs, shells and stomps never meet
  it. Off-camera pools freeze mid-cycle.
- Pins: `mariocheck` 98/98 with five `[podoo 1-4]` pins (roster + leap columns, the
  jump-and-return arc, the fire pass-through, the contact law). Fail-proven: disabling the
  launch line reddens two pins (96/98, exit 1); restored green. eslint clean, `lint:mario`
  0 errors (3 pre-existing warnings), build green. Merged via `scripts/forge-merge.sh`.
- Scout record in `scripts/scout-log.json` (keyed `SuperMario`: last 2026-12-30, found 1,
  note) + the README Honest-gaps bullet (SHIPPED form) + a podoo engine note under Worlds
  1-4 — all in the same PR.

## Ruled out by play, not filed

- The Bowser-approach teleport death during the tour: his contact law, correct.
- Desktop pad chips (FIRE/JUMP + PAD·STICK) appearing after a key gesture: shell
  VirtualControls chrome, every title, the #7239 idle-ghost family — not game code.
- The attract card's "WORLD 1-1 & 1-2" copy: wording (the progression is 1-1/1-3/1-4).
- The phone portrait chrome gutter: #4646's documented candidate, unchanged.

## Next queued game

- No open `game-queue` items and no open SuperMario tail (#12582 closed; the podoo was the
  last written gap). Held / owned elsewhere, do not touch: POLARITY (#12551), BUBBLE BOBBLE
  (#12546), PINBALL (#12504), PAC-MAN (#12434), BEEZEE (#12308), HEXWARDENS (#12302),
  GRAVEL YARD (#12094), SANDSTORM SORTIE (#11999), LODE RUNNER art (#12597, QA mini),
  LODE RUNNER-LITE pad (#12599), ROGUE scout (#12596, slot e).
- Next scout rotations per `scripts/scout-log.json`: Space Invaders just ran (#12594);
  SuperMario now rotated to 2026-12-30.

## Open questions

- None filed this session (no `waiting-jon` issues).

## Depth

DEPTH: lane=d work=#12605 peak=169729 compactions=0
