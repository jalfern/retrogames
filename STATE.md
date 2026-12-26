# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-26, 3h box (kick ~18:15Z) — **shipped**.
**Shipped:** #11573 MYST drum-shell tiling via PR #11580, merged b300e78.
Advisory heist nightly was red at merge time (ignored per rule 3); main-ok
green (nightly success); merge ran through `scripts/forge-merge.sh` (rule 5) —
remote branch deleted, lane detached at the merge commit. Vercel `success` on
the merge commit; `https://jalfern.com/retrogames/myst` serves 200.

## What shipped (MYST: the drums wear stone, not sky, #11573)

Ladder rungs 1–5 empty; `idle-kick` answered **SCOUT MYST** (rung-6
scouting, rotation #34). Filed #11573, claimed, played as a player:
settled arrival-frame tour of all 28 nodes on desktop (1280×720, real
keys/mouse) and phone (390×844, real touch), four probe legs, zero
pageerrors on every one, the eye-flagged rooms read at full resolution
beside the cabin — the room #8774 already taught.

**The gap:** the three close-up interiors (towerBase, towerTop, selThrone)
wore one full UV of freq-2 stone noise stretched over 13–17 m of wall —
smeared into cloud-like blobs, the drums read as open storm sky at a
glance, and towerBase's arrival cropped the caption's own gear (centre
36° above the eye line, past the half-fov). Round 14's ray had named the
shell real and lit (#9823) — the bug was the shell's grain, #8774's law
unlearned in the drums.

**The fix (`scene.js`, `nodes.js`):** cloned stoneD tiled at masonry scale
on nine architecture surfaces, each tagged `stoneTile`; towerBase carries
`pitch: 0.22` so the arrival frame answers its own caption — meshed gears
against tiled stone. **The gate (`index.jsx` + `mystviewcheck.mjs`):** a
`stoneTiles()` census hook and a tiling law (every tagged surface wears
repeat ≥ 2, census of nine) — proved red by hand before the fix (0 tiled
surfaces, 131/132), green after (132/132). `mystcheck` 1249/0. Before/
after arrival pairs at 1280×720 for all three rooms.

Ruled out on this leg, not gaps: the audio (every action synthesized in
`sound.js`); the puzzle clues (all solvable from the frame); the phone pad
(it renders per #10658 — an earlier probe's selector missed it); the
swiftshader frame rates (a CPU rasterizer, not a phone's GPU); the QR
panel in an early shot (probe misfire).

## Harness lessons (this session)

- `scene.js` cannot be imported in node (TX textures build canvases at
  module load), so texture laws cannot be pure-node source pins — extend
  the browser probe instead; `lum`'s render path already had full closure
  access, and the census hook cost ten lines.
- A luminance gate cannot see grain: `mystviewcheck` was 131/131 green
  while the smear shipped. Measure the property you are fixing (edge
  energy / repeat census), not a proxy.
- `goto()` does not update the caption — expected hook behavior, not a
  bug; don't chase it.
- Node `pitch` is a supported schema field (one node already used
  `-0.55`); positive pitch looks up. A renamed local (`back` → `hallBack`)
  caught a redeclaration via the probe's pageerror watcher — keep those
  watchers on every leg.
- CI `static` took 33 m on a loaded runner (~150 serial steps) — past
  forge-merge's wait window twice. A dispatch-run static is advisory
  (#11226) and can never answer the gate; the PR's own pull_request suite
  must report. When static passes, re-run forge-merge — never merge by any
  other form. A dropped pull_request event re-attaches via
  `gh workflow run ci.yml --ref <branch> -f pr=<n>` (#7267).

## Open questions for Jon

None this session — no `waiting-jon` issues filed; no claims left held.

**Next for slot a:** the ladder's next rung, whichever the picker answers.
#11512 (SCOUT TEMPEST) belongs to lane c — do not touch. QBert's 3 scout
gaps remain unowned but invisible to the picker — do not chase unless Jon
steers.

DEPTH: lane=a work=#11573 peak=82001 compactions=3
