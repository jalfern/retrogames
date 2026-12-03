# STATE — forge board snapshot (slot a, 2026-12-03 ~07:0xZ — slice 75 SHIPPED)

## Shipped this session (slot a)

- **#3941 slice 75 RECAP FLIGHT — PR #4563 merged as `71d04c3`.**
  LIVE at https://jalfern.com/retrogames/grind-city (prod chunk
  `GrindCity-BI5Y7j2s.js` carries `THE LINE YOU RODE`). After a finished
  line (and its replay, if earned), the crane re-flies the stops the player
  ACTUALLY banked, in RIDE order — banks K→S→E fly K,S,E, never lease order.
  `recap.ridden` folds the sim's own `letter:k` events (bank truth, once per
  letter); reload-resume tops it up from `Object.keys(sim.letters)` (JS keeps
  insertion order through pack/restore); `park.recapPathAt(seed, order)` is a
  subset of `tourPathAt` by construction with every crane re-stood on the
  approach from the PREVIOUS RIDDEN stop (DROPIN_CREST for stop 1). ≥2 banks
  worth; any key/tap lands the card (skip law); soft rising triangle per
  arrival; tour chip hoisted to mount ONCE (visibility = imperative opacity).
  Harness: grindcheck ALL GREEN +5 RECAPS75 laws; mutants
  `flyfold`/`flyorder`/`flyview` caught 1/1/1; grindarcdrive 25/25 (+3 legs:
  ride-order flight, camera 24.8 m walk + chip names dwell, skip-to-card,
  one-letter run flies nothing — banks by REAL proximity, never injected),
  zero page errors; dwell shot read by eye
  (/tmp/forge/grindarc-recapflight.png). eslint + 3 scoped gates + build
  green. sim never hears it — pins 19530/t1035 + 33594/t2894 byte-identical.
- **Harness lesson banked in the README:** the replay can call `finishOver`
  twice in one catch-up frame — a screen-promoting finisher must be a no-op
  while the new screen owns the lane, or the flight is born dead (stops armed,
  clock frozen, card under a dead crane; live-caused by legs 22–24 before the
  fix). Also: a shared React ref object mounting twice = the second unmount
  nulls it; the hoisted chip is single-mount by law now.

## Next on the ladder (#3941 stays open — multi-stage flagship)

Slice 76 candidates live on #3941 (ship comment has the list):

1. Mid-run CHIP TICK — soft synth tick when the chip-kick pulse hands to the
   next letter (slice 74's candidate 2, carried; the flight sounds its stops,
   the scoreboard breath still arrives silent).
2. K↔GAP-arrow lip share + TIP/FOOT station shares — needs a NEW driven
   line; price the lift before starting (the ladder keeps deferring it).
3. Depth-keyed dwell framing — cheap once #4444 lands; default framing stands
   until then.

## Lanes / housekeeping

- Main checkout detached at `origin/main` = `71d04c3` (worktrees-only).
  Slot-a worktree `~/Dev/retrogames-forge-grind-city-recap` left detached at
  origin/main post-merge; dev server on 5173 stopped via `scripts/devstop.sh`.
- Rule 4 posture: game code shipped this session — loop not stalled.
- No new jonq this slot (no taste/priority question earned one; slice
  ordering is technical and measurement-decided).

## Open questions (links only per #605)

- #4444 (AWAITING, games) — GRIND CITY depth-keyed bowl framing; default
  stands ("keep #4443 framing"). Deadline 2026-12-04.
- #4264 (AWAITING, qa) — merge TETRIS attract gate #4263 while main frozen;
  default stands (wait for next green nightly). The qa lane's sweep decides;
  not this lane's call.
