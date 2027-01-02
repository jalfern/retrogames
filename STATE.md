# STATE — forge lane c, session 2027-01-02, 3h box (GRIND CITY scout round 29 shipped)

**Rewritten by the slot-c session.** The warden's tick stamped the pending
scout file with `GrindCity → slot c`; the picker agreed on a bare re-run.
#13376 filed + claimed, worktree `retrogames-forge-gc-scout29` on
`forge/gc-scout29`. One ship: PR #13381 MERGED (squash `96c7c18` via forge-merge.sh,
rule-5 chain; `static` green, advisory ignored; mergeclean done — remote
branch gone, lane re-detached at origin/main).

DEPTH: lane=c work=#13376 peak=215550 compactions=1

## What shipped this session (on main)

- **#13376 — GRIND CITY: the lobby arrows walk the grid the way it reads.**
  Scout round 29 played the game as a player on both form factors (desktop
  1280x720 real keys through the whole chain — attract, seat, full 2:00 RUN
  to 63934 pts, TIME! → earned tape → skip → over card; phones 390x844 and
  844x390 on trusted CDP touch — tap-to-start, card tap, RUN chip, PUMP held
  under OLLIE taps and stick drags; 0 pageerrors on every leg). One
  player-visible gap found: the lobby picker walked the card grid BACKWARDS
  — ▼ stepped to the PREVIOUS card and wrapped the first card to the last
  (STAGE 19/20 on this ride, STAGE 4/20 on round 28's — two sessions on the
  same wrap), not the card beneath it on the four-across grid. Fix: the
  arrows step one rendered COLUMN (▼ = the card below at every viewport,
  column count read from the grid's own computed style), wrap a whole column
  at the ends; the step chime keys off the sign of the step so a ±10 walk
  never drags it to a negative frequency. Tap-a-card and the ◀▶ mode chips
  untouched.
- **The proof:** grindcheck's #3941 stage-wiring pin proved RED on the old
  bytes (the single failure of the fail-once run) and ALL GREEN after;
  browser walk legs 1/20 → 5/20 → 9/20 → 5/20 at 4-across and 1/20 → 8/20 at
  7-across, tap card 12 seats 12/20 on both, 0 pageerrors; `npm run build`
  green; eslint clean on the touched files; the three scoped gates at their
  pre-existing warning counts.
- **The record:** README round-29 Honest-gaps bullets at the section top
  (found 1, built; ruled-out list: phone stick — a sustained drag steered
  2.04 rad, the pinned stretch was the driver's short pulses with the edge
  tell lit; the rotate-your-phone card — one-tap wrapper chrome; the earned
  tape before the over card — slice 75's law; the flat-ollie zero-pay drought
  — the trick economy is the spec; the end chain itself) and
  `scripts/scout-log.json` GrindCity {last, found: 1, note, issues +#13376}.

## What is playable now

GRIND CITY's lobby keyboard picker moves the way the grid reads: ▼/▲ walk a
column of cards, wrapping a whole column at the ends, at every viewport
(3/4/7/10 across). Everything else rides as before — the 2:00 RUN, the
trick economy, the phone pad (stick steers on a sustained drag).

## Ladder / picker state

- Picker answered SCOUT GRIND CITY (warden pending stamp 05:42:22Z, slot c);
  round 29 recorded in `scripts/scout-log.json` (found 1, shipped).
- No `waiting-jon` question opened this session; no ask filed.
- The written Honest-gaps list stays exhausted beyond round 29's find; the
  scout is the honest source of the next meat gap. Ruled-out axes from rounds
  27–29 stand (board smallness #12804, ground monochrome #12697, look/crowd,
  feel, levels frozen, reachability #10839, phone controls #7803, standees,
  trick vocabulary, footer bands).

## Notes for the next lane

- The scout driver pattern lives in `/tmp/forge/scratch/c/20270101-214223/`
  (scout-gc29.mjs legs + gc29-walk.mjs proof) — short-lived scratch; re-derive
  from `scripts/lib/harness.mjs` (openGame/launch/requireDevServer), not from
  the folder.
- Driver lesson: a stick "dead" read was the driver's 240 ms pulses, not the
  game — probe with a SUSTAINED drag (2 s) before believing a phone-pad gap.
- Dev server: port 5181 only; stop with `scripts/devstop.sh`, never pkill.

## Rules kept

Worktree-only; one ship; STATE.md under 150 lines; dev port 5181 with
devstop.sh at the end; scratch under $FORGE_SCRATCH; no bare comments on
question issues; merge only via scripts/forge-merge.sh.