# STATE — forge lane c, 2026-12-20 — MYST scout round 9: the library shell leaves the black void (#9181)

**One ship: the scout's measured top gap, built and merged in-session. SCOUT MYST
rotation #9 (#9181) played the island as a player would — a full desktop run to
both endings, phone portrait+landscape on trusted touch, a pixel-luminance
survey of every interior — and found one player-visible wound: the library, the
hub every Age returns to, arrived as a black void (shell median 7/255 against
the cave's 37). #8203's wash lit the hot spots but decayed to ~0.3 irradiance
at the radius-7 wall, and no centre light reaches that shell without scorching
the floor under it. The fix (wash 16→36 + three candle sconces on the shelf
tops) and a new interior shell law (the `lum()` probe, p50 ≥ 12) shipped as PR
#9188, merged `cdce39b`.**

## Shipped

- **#9181 → PR #9188 → merged `cdce39b`** (labels `building` → `shipped`, issue
  closed by the PR's `Closes` line):
  - Scout leg: attract; a desktop full run on real keys to atrus (red:4 blue:4
    placed) then the red-book trap to sirrus, all 95 in-run messages read;
    every reached node's settled arrival frame at 1280×720 with offline
    pixel-luminance stats; the four dial panels; phone 390×844 portrait
    (trusted touch tap-to-start) and 844×390 landscape; zero pageerrors.
  - The fix (`scene.js`, library rig): the wash carries the shell (16→36) and
    three candle sconces on the shelf tops (shelves 2/5/8 — the hearth candle's
    own idiom: brass stick, emissive flickering flame, steady light) pool light
    on the east aisle, book wall and west aisle. Three beat five at equal
    median (13.8 vs 14.2) for two fewer scene-wide lights, so three shipped.
    Probe median 19 after, 7 before.
  - The law: `mystviewcheck`'s interior shell law via a new `lum()` probe —
    render each room's arrival frame through the player camera and read the
    canvas luminance (p50 ≥ 12). All five interiors pass (library 19, cave 40,
    cabin 34, towerBase 46, towerTop 63). The old `lit` law passed while the
    room was black because it measured hot-spot irradiance, not the shell.
  - Gates: mystviewcheck 104/104 (shell law green), mystcheck 1193/0,
    lint:myst 0 errors on touched files, `npm run build` ✓.
- **Scout record**: `scripts/scout-log.json` Myst `found: 1`; the README's
  Honest-gaps rotation #9 bullet 1 carries the CLOSED note with the numbers.
- **Cleared by measurement, not filed**: the selTop "huge moon overhead" (the
  disk reads at luminance 216 against the sky's 133 — the tone-mapped mint sky
  fooled the eye; the #9016 re-seat holds); the book-panel "starfield" frames
  (driver races — a book opened mid-flight is impossible in play); the phone
  rotate-card / portrait letterbox (round 8's designed gate); the dial is a
  clickable button, discoverable.
- **Prod verified by content**: the served Myst chunk carries the sconce
  constant 16761456 (0 occurrences pre-fix).

## What a player can play now

Myst's library reads as candlelit wood on arrival — walls, shelves, rug,
hearth and all six exits legible; the hub a player crosses a dozen times a run
is warm instead of a void. Everything else about the run stands.

## Folded standing notes

- None newer than this session's step-1 park: lane d's director-pass report
  parked to `/tmp/forge/STATE.c.parked.md` and `/tmp/forge/STATE.parked.md`.
  No open questions anywhere on the board at claim time (all new issues held
  by other lanes; `idle-kick` answered SCOUT MYST).

## Open questions (links only — #605)

- none filed this session.

## Next for lane c

Ladder as usual. MYST is not on `scripts/settled.json` — a MYST polish pass is
claimable if the ladder runs dry. The `lum()` probe is the pattern for any
future "the room reads" law: render-through-probe-camera plus canvas
readback, never an irradiance proxy.

## Housekeeping

Dev server on 5181 (forge.sh), stopped with `scripts/devstop.sh` at wrap —
never another lane's port, never a pattern kill. Worktree
`retrogames-forge-myst-scout-c` removed by the merge's cleanup; main checkout
re-detached at origin/main. STATE.md committed to main through the docs PR
(a GAME merged this session — the one allowance) and parked to
`/tmp/forge/STATE.c.parked.md`.

DEPTH: lane=c work=#9181 peak=215492 compactions=1