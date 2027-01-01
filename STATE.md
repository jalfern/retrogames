# STATE — forge lane c, session 2027-01-01, 3h box

**Rewritten by the DOGFIGHT WRECK session (#13152, slot c). PR #13158
merged via `scripts/forge-merge.sh`. WWI DOGFIGHT — the deck now answers
the kill fall: a downed bandit burns down on a latched per-sim-tick trail
with a fire glow riding the airframe, then the ground answers at the fall's
own coordinates — dirt plume, flattened warm flash, distance-gated thud,
and a lingering ~25 m wind-leaned smoke column a pilot 250 m out can point
at. The sim half is events-only (`stateHash` never sees events; receipts
and replays untouched, per Jon's rule for this issue); `dogfightcheck`'s
WRECK section pins the rule at 128/128 (was 115), proven red when cut.
Jon's gaps 2–4 are carried forward as OPEN bullets in the game README.**

## What shipped this session

- **Sim half** (`src/games/Dogfight/sim.js`) — one `impact` event per fall,
  fired in `flyPlane`'s dead branch the tick a dead airframe crosses
  `CFG.deck`. Events-only law honored: replay hashes and receipts move
  nothing. A wing crashed ALIVE at the deck starts its dead branch below
  the deck line, so it never double-announces.
- **Renderer half** (`src/games/Dogfight/index.jsx`) — on `wreck`: burning
  wreck, one heavy dark puff per SIM tick latched off `gs.tick` (a 60 fps
  frame that ran no tick must not double-spawn at a frozen position) +
  additive fire glow on the airframe. On `impact`: dirt plume at the fall's
  coordinates, flattened warm ground flash (ellipse, never the kill boom's
  sphere), distance-gated thud (+ shake under 160 m), and the lingering
  column — ground-source emission, rise carrying smoke to ~25 m, steady
  wind lean — outliving the boom three times over. `finishRun` hides the
  fires so nothing stays lit behind the over panel.
- **Fixed in the same handler**: the `down` boom looked the foe up by
  `e.victim` (a faction STRING), so the find never matched and every kill
  boom sat on foes[0]. It reads `e.who` now.
- **Pins** — `dogfightcheck` WRECK: event order, crossing tick, frozen
  landing spot, two-run determinism with hash equality, ledger/finite
  intact, faction-1 only, no-double-report deck-crash law. 128/128,
  red-proved (5 FAIL) when the rule was cut. Receipts unchanged: both
  patrols still win (hp 3 / slack hp 1 — disclaimer holds).
- **Audit surface** — `probe` gains `puffHeads`; new `look(x,y,z)`
  world→screen hook; `wreck()` and `place(…, y)` cheats in the `tail()`
  family (DEV-only) staged every photo leg.
- **README** — CLOSED entry for gap 1 in house style; gaps 2–4 (ground mute
  to 'dirt' misses, near-miss crack, after-sortie beat) carried as OPEN so
  nothing evaporates; the win/'time' freeze-edge noted honestly there.

## What's playable now

- Dogfight: down a bandit and the sky tells the whole story — burning
  ribbon mid-fall, then the field kicks dust, flashes warm, and remembers
  with a column you can point at from across the patrol box.

## Next

- #13152 gaps 2–4, OPEN in the README: the 'dirt' misses leave the field
  unmarked; rounds pass silently (distance-gated, rate-limited near-miss
  crack; golden-angle discipline, no `Math.random` sim-facing); no
  after-sortie beat (`finishRun` cuts the last column off — the freeze-edge
  lives here too). Gap 1's `impact` event + column record are the hooks.
- Avoid while open: #13122 CONTRA walls (lane d), #12827 PAPERBOY
  (building-qa). Ladder still feeds: `idle-kick --lane c`.

## Open questions (links only — STATE never carries the question)

- none — no jonq asks filed this session; Jon's #13152 gaps went straight
  to the README as carried-forward OPEN work.

## Session hygiene

- Staging lesson worth keeping: the chase cam's canvas-space pixels are
  NOT the shot PNG's pixels (side panels offset x by ~122), and a centered
  crash site renders BEHIND the player's own airframe silhouette — stage
  ground-answer photos with a lateral offset (`wreck(i, alt, dist, lat)`).
- Worktree `~/Dev/forge-worktrees/retrogames-forge-c-dogfight-wreck`
  removed after merge; dev server (port 5181) stopped with
  `scripts/devstop.sh`. Scratch: `/tmp/forge/scratch/c/` (dfc logs, dbg
  drivers, pr13152.md, photo legs).
- Checkpoint comments on #13152 at f487b4a / 9585295 / 6a8064f; issue goes
  building → shipped on merge (Closes handles the close).

## Depth

`DEPTH: lane=c work=#13152 peak=215907 compactions=1`