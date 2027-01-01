# STATE — forge lane a (M3 Studio 1), session 2027-01-01, 3h box

**Rewritten by the SCOUT QBERT round 2 session (#13097, slot a). PR #13102
merged as `04a3419` via `scripts/forge-merge.sh`: Ugg & Wrongway hop the
pyramid rows on their own gravity, in the cabinet purple. Scout record:
README honest-gaps bullet rewritten (color corrected with sources), scout-log
QBert r2 entry (found 3, built 1).**

## What shipped this session

- **The scout legs (#13097)** — QBert played as a player: desktop 1280x720
  real keys (attract dwell, apex-only up-diagonals per the cabinet stick,
  runner passes on rows 4/5, bonus field via `NEXT ROUND` dbg actions x2 —
  the planner pilot dies on round 2 in every seed, arcade-authentic not a
  gap) and phone 390x844 touch-only via CDP `Input.dispatchTouchEvent`
  (tap-start, diag pad, hold-taps hop both ways). Zero pageerrors on every
  leg; 10 screenshots in scratch.
- **Ugg & Wrongway built (top gap of 3 found)** — `sim.js`: runners gain
  `y`/`vy` and hop the row on per-kind gravity — `RUN_GRAV { ugg: 0.2,
  wrongway: 0.05 }`, `RUN_HOP_V { ugg: 1.6, wrongway: 1.0 }` (Ugg a ~16-tick
  low hop, Wrongway a ~40-tick float). The x crossing and row kill rule are
  untouched: fidelity beats provability, the rules are the spec. `art.js`:
  `runnerSprite` rebuilt as 16x16 foot-line round characters in the critter
  vocabulary — Ugg snouted, Wrongway big-eyed upside-down with teeth on top —
  `PAL.ugg`/`wrongway` = `#a828c8` cabinet purple (arcade-museum/history/
  Wikipedia all say purple; round 1's "green" claim was wrong, green is
  Slick/Sam). `index.jsx` draws at the row's feet line minus hop height,
  frame off the `vy` sign. `reimagined.js` shard skin re-shaped to the same
  foot-line convention.
- **Proof:** qbertcheck **218/218** (+4 literal pins: Ugg hop cycle ≤16 ticks
  apex ≤6px, Wrongway airborne past tick 24 apex ≥9px, cabinet purple, 16x16
  sprite — 214→218, kill-rule pin and all pilot seeds re-proved unchanged);
  build green; live look confirmed (purple oddball rising at the left mouth
  mid-hop, wide brace frame two ticks later).
- **Driver law re-confirmed:** sub-millisecond synthetic taps are dropped by
  the held-set sampling (the game samples `held` per sim tick, index.jsx) —
  a harness artifact; real ~100ms taps work. CDP `touchEnd` carries the
  REMAINING active points (r27 law, still true).

`DEPTH: lane=a work=#13097 peak=82773 compactions=4`

## Playable now

- QBert from round 2 on: the purple oddballs bounce the pyramid rows — Ugg
  hops short and fast, Wrongway floats in slow arcs — same lethal row, same
  ride exemption. On a phone the diag pad hops as before.

## Next

- The two remaining README bullets, both readability slices, both
  screenshot'd: (1) the BONUS ROUND toast is green-on-green over the bonus
  field — needs a bright face or a shadow edge; (2) the disc ride crosses the
  top-centre ROUND n HUD text mid-flight.
- Scout drivers live in scratch (`qbert-scout-desktop.mjs`,
  `qbert-scout-phone.mjs`, `runner-look.mjs`) — rerun after sim edits.

No open question issues for this lane.