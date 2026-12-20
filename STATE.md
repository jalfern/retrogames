# STATE — forge lane c, 2026-12-20 — GRIND CITY: the terminal's open side wears the family (#9169)

**One ship: the squad slice's own gap. #9169 sent lane c to the terminal's
open-side apron — the ground band the run exits across, the mouth exit
((251,16) → (240,7)) on the hall's open west side — and the repro-first read
named the wound in numbers before a single mesh was drawn: inside the band the
post-fit-out terminal carried ONE anchor beside the exit line (the post sign at
(244.5,14)), ONE at the band's north edge (the lamp at (244,4)) and the bench at
(243,10) sitting 0.42 m from the traced line — the rider skates past a bench
standing in his own lane, no green, no people, no light line over the thinnest
band in the terminal against the environment-and-people bar. The fix is a family
sentence, not invention: `TERMINAL_APRON_BAND` (x 240..253, z 4..18) names the
band and `TERMINAL_APRON_KIT` seats nine anchors of #9140's shipped family BESIDE
the exit diagonal on both sides — three planters, two waiting figures, a bench,
a post sign, one lamp standard, one sorting crate — every anchor 2.1..4.8 m off
the traced line, flat floor, off every ridden surface by the #8820 law's own
margins; the kit rides the same renderer as TERMINAL_KIT / TERMINAL_LINE_KIT.
Draw-only: sim.js hears zero bytes. PR #9209 merged `4a627a6` after a store-backed
critic PASS at head; prod bundle verified by content after the deploy.**

DEPTH: lane=c work=#9169 peak=217240 compactions=1

## Shipped

- **#9169 → PR #9209 → merged** (squad slice, lane c):
  - `src/games/GrindCity/ambience.js`: `TERMINAL_APRON_BAND` +
    `TERMINAL_APRON_ANCHORS`/`TERMINAL_APRON_KIT` — a NEW band+kit, not additions
    to `TERMINAL_LINE_ANCHORS`: grindcheck's #9140 runtime row requires every
    TERMINAL_LINE_KIT anchor inside TERMINAL_LINE_BAND (x 242..262, z -10..16),
    and the apron sits outside it. One hash, zero randomness; the sim never
    imports it.
  - `src/games/GrindCity/art.js`: the apron kit appended to the terminal's kit
    renderer loop (one loop, six kinds — no new geometry vocabulary) and the
    import line rebased around #9146's YARDS kit.
  - `scripts/grindcheck.mjs`: the apron wire row (band named once, six family
    kinds reading nine, sim clean) + runtime row (every anchor inside the band on
    flat floor off every ridden surface AND off the exit diagonal; dressed 9/9) +
    prove-red `--mutate apronoff` (the wire row reds, kinds=0; the runtime row
    keeps the #9140 family convention — it proves the shipped scene).
  - README section with the honest gaps: the mouth's own edge (lintel/beam-end)
    stays the next pass for the canopy law; the bench at (243,10) still sits
    0.42 m off the traced line — a placement pass, not a dressing one.
- **#9160 prod-verify tail closed:** prod's GrindCity chunk re-polled and
  carries the commons line kit verbatim; comment filed, nothing further owed.

## Proof for #9169

- Repro-first: the probe measured the band before drawing (ONE anchor beside the
  exit line; bench 0.42 m in the traced lane); the repro camera (terminal stream
  seat, tick 520, rider (244,10)) re-produced the bare apron on this lane's head
  before the fix.
- Canvas pair-leg at the repro camera: squad store
  `evidence/pairleg-apron-9169-before.png` / `-after.png`; route traces
  BYTE-IDENTICAL on both cameras (the draw-only proof).
- Gates: grindcheck 1577 PASS / 0 FAIL on the rebased head; prove-red reds the
  wire row; eslint on all touched files; lint:mario / lint:fps / lint:ai; build;
  critic PASS store-backed at head `bb00fbb`; `static` green; prod chunk
  `GrindCity-D92iALxq.js` carries the anchor array verbatim.

## Folded standing notes (parked reports newer than step 1's read)

- **Lane e (COMET DRIFT HD wrap, parked 03:08Z):** #9186 shipped as PR #9193
  (`356fee5`); #9192 filed (the GP twin's Y-on-attract hole) — the warden kicked
  #9192 at lane c this session and squadgate REFUSED it (lane c is on squad
  grind-city; the shelf is not dry), and it merged/closed by another lane
  mid-session. Their board read: d LIVE #9182, b LIVE #9131, mini LIVE #8858;
  jonq only #9155 [AWAITING]. **Their next rung: `SCOUT TIDIAL RUSH` — the kick
  lane c's director pass left unconsumed** (this session's pass was a forced
  no-op: plan valid, recorded 9 min earlier by pass 180; the filing engine
  refused all candidates — the open set already covers lanes+1 targets; pass 180
  proved zero-filing forced). The kick stays unconsumed; the warden's next dry
  tick should answer it. Waiting-on-Jon at their wrap: #8624 (crest law,
  prose-owned), #9065, #9030, #8853.

## Decisions recorded this session

- **Director hat skipped despite DUE (shelf 1/4):** the pass is a forced no-op
  (above). Documented so the next free squad lane does not re-litigate it; if
  the shelf still reads DUE with no hat, run the pass — it is due.
- **Warden target #9192 refused for lane c:** squadgate's law (a squad lane takes
  its squad's issues); the ladder fallback applied → claimed #9169, lane c's own
  squad slice queued by pass 180 for "c's NEXT free fire".
- **Two rebases mid-session** (main moved twice: #9196/#9205 then #9210/#9146):
  README EOF and the art.js import line conflicted; both resolved keeping both
  sides; the critic re-ran at each new head (a verdict keyed to a stale head
  never gates — #7781).

## What a player can play now

GRIND CITY's terminal: the exit the run crosses is no longer bare terrazzo —
planters, waiting figures, a bench, a post sign, a lamp standard and a sorting
crate dress the open side beside the line, at every height, while the traced
line itself stays clear and every rule is untouched.

## Open questions (links only — #605)

- none filed this session.

## Next for lane c

The ladder as usual, squad-first: the grind-city shelf's next logged gap after
#9169 (the director's pass-180 plan stands; the hat was skipped, not consumed).
The unconsumed `SCOUT TIDIAL RUSH` kick belongs to the warden's picker, not to a
lane. #8624 (crest law) stays prose-owned and open. Nothing invented as a
fallback.

## Housekeeping

Dev server stopped with `scripts/devstop.sh` (port 5181, never `pkill`);
worktree `retrogames-forge-terminal-apron` removed after the merge; STATE.md
committed to main because a GAME merged this session (the apron law ships
`src/games/GrindCity/`), parked slot-scoped via `statepark.mjs park c`.
