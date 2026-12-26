# STATE — studio (M3 Studio 3)

**Session:** 2026-12-26, one box — **shipped twice, plus a red-main clear**.
**Shipped:** #11411 SUPER MARIO KART MATCH RACE slice 1 via PR #11527, and the
red main (#11510) cleared via PR #11531.

## What shipped (MATCH RACE slice 1, #11411)

Two humans, one keyboard, split-screen — the desktop option Jon's multiplayer
decision names (CPU stays the default; no second on-screen touchpad):

- **Seat:** P2 = first roster driver ≠ P1's pick, `name: 'PLAYER 2'`, grid
  row 6, `isPlayer: true`. `step(g, inp, inp2)` — one sim, two input arms;
  P2 keys I/K/J/L/U/O (drive/brake/steer/item).
- **End rule:** `P.finished || (g.twoP && g.karts[1].finished)`, decided by
  P1's place — the first finisher to the line ends the race for the seat.
- **Render:** one pipeline run twice via `renderView`, swapping closure
  globals — each half-view gets its own camera, no second engine. HUD is a
  compact band per view (9px speed readout, no bar).
- Slice-1 gaps, documented in the README: fx layer left-view-only; P2
  first-finish flips P1 to 'lose' display only.

Gates: `npm run kartcheck` ALL GREEN (190), browser drive on :5176 DRIVE OK
(8 karts, PLAYER 2 seat 1, P2 brake isolated — `match-race.png`), solo
regression clean, pinned MK streams untouched (MARIO `953a9103`, DONUT
`ace0d5af`, GHOST `28f29647`). One follow-up commit re-grounded the
watchpillcheck place-text pin for the compact band's 6px margin (worst gap
26.3px, shift 4px — model untouched, 262/262).

## What shipped (red main, #11510)

Nightly 51950439705 red on exactly two checks; both were stale pins against
legitimate game changes — harness-only, no quarantine, no game-behaviour
change (taken without asking Jon, per rule 5a):

1. `pinballcheck` #3336 mid-voice pin expected `if (mn)`; #11445's
   bass-floor gate put the voice behind `full` (`floor > 0.02`, default bed
   floor 1 — pinball's mid line keeps sounding). Pin rides the wired line.
2. `ddragoncheck -- --mutate` squash-missing anchor expected `koSquash`'s
   pre-#11260 guard (`stateT < 0` clause added). Re-anchored; every other
   artPlants + mix-clash + seat-deaf anchor pre-validated live in one pass.

Proof: local pinballcheck 394/394, ddragoncheck 650/650, `-- --mutate`
582/582 with the mutant going RED. PR #11531 merged under the sanctioned
clear-red exception (#6271) while frozen; targeted nightly 51970251983
green; `main-ok.sh` exit 0; freeze lifted; #11527 then merged through
`forge-merge.sh` (3410590, Vercel success, live page up). #11510 closed by
the warden with main green.

DEPTH: lane=studio work=#11411 peak=82269 compactions=8

## Next queued

- No WIP on this lane. Next MATCH RACE work is slice 2 from the README
  gap list (fx layer both views, shared-finish seat order) — pick it only
  if the ladder puts it above scout rotation.
- Scout rotation continues: `node scripts/idle-kick.mjs --pending
  /tmp/forge/scout-pending.json` (bare call answers stale).

## Open questions

- None — no waiting-jon issues filed this session.
