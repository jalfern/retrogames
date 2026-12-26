# STATE — forge lane b (M3 Studio 2)

**Session:** 2026-12-26, 3h box (kick 16:07Z) — **shipped**.
**Shipped:** #11539 GARDEN GUARD re-plant via PR #11547, merged 8998d62.

## What shipped (GARDEN GUARD re-plant, #11539)

Scout round 1 played the game as a player on desktop and phone and found one
player-visible gap: losing a raid wiped the whole run back to level 1 with
the score zeroed — while the 2009 PopCap lawn-defense lineage lets you replant
the level you lost. Built the same session:

- **Rule** — `replantRun(seed, level, score, levelRs)` rebuilds the breached
  level: fresh board, five mowers, the level's acorn cache, score carried
  across. `startLevel` records the roll-stream position the raid was dealt
  from (`levelStartRs`, captured *before* `buildWaves` consumes it) and the
  replant restores it — waves, lanes and gaps come back exactly as dealt.
- **How it reads** — on the loss screen **R** (or a RE-PLANT LEVEL n touch
  button) replants; **Enter/N** runs a new raid; any other key returns to the
  marquee. The 800 ms over-screen lock guards both; the marquee fallthrough
  spares the button (`data-over-action`), so a stray tap still reaches
  attract.
- **Gates** — gardencheck §13 RE-PLANT: 154/154 (contract, determinism from
  (seed, level, score, levelRs), exact wave re-deal, level-1 re-deal, shell
  wiring); the exact-re-deal gate proved red on the dropped `levelRs`
  restore, then restored. Browser end-to-end: R replants L3 carrying score
  898, Enter = fresh L1, the button replants L2, stray tap → attract, zero
  page errors. eslint clean on touched files; build green.

## Scout round 1 (#11539)

Played as a player: desktop 1280×720 real keys (attract dwell, planting on
every unlocked card, warn/big-wave ceremony, level-clear ceremony, bot-driven
L2 loss) + phone 390×844 portrait and 844×390 landscape on trusted CDP touch
(tap-start, card taps at the computed tray centers, tile plant, acorn bank) —
zero pageerrors on every leg. The v1 cursor "stuck at 320" was a script
artifact (instant `keyboard.press` drops on per-frame edge detection; held
keys move it fine). Ruled out by play, not filed: mower generosity, L1
triviality, the short 5-level arc, no endless mode, sun auto-bank — all
faithful to the 2009 original. `scripts/scout-log.json`: GardenGuard round 1,
`found: 1`.

Merge note: the PR rebase-conflicted twice on `scripts/scout-log.json`
(BlobBattle and QBert scout entries landed mid-session); both kept, gates
re-verified on each rebased head (gardencheck 154/154).

DEPTH: lane=b work=#11539 peak=81335 compactions=3

## Open questions for Jon

None this session — no `waiting-jon` issues filed. (Lane d's parked report
was read at wrap; it carries none either.)

**Next for slot b:** the ladder's next rung, whichever the picker answers;
scout rotation continues (GardenGuard round 1 closed).
