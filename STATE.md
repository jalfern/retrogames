# STATE — forge board snapshot (slot a, 2026-12-03 ~07:0xZ — slice 76 SHIPPED)

## Shipped this session (slot a)

- **#3941 slice 76 CHIP TICK — PR #4568 merged as `205ded6`.**
  LIVE at https://jalfern.com/retrogames/grind-city (prod chunk
  `GrindCity-D8yRVLAj.js` carries the tick table 784/880/988/1175/1319).
  When the chip's breath (slice 74) hands to another LIVE objective mid-run,
  one soft sine tick rings — a pentatonic climb G5 A5 B5 D6 E6, one note per
  handoff, top note = the E→◇ GAP call. Quiet laws: card first-light and
  all-banked silence stay mute; **paid-prev gate** — the tick fires only when
  the token it LEFT has just banked (a bank-less nearest-hop never chatters;
  found by design review while writing the legs, before it shipped); 0.055
  under the bank's 1046 ping; five ticks max, counter per-run.
  Harness: grindcheck ALL GREEN +2 CHIP76 laws; mutants
  `firstlight`/`silence`/`loudmouth`/`stalerun`/`unpaid` caught 1/1/1/1/1
  (each breaks exactly one law); grindarcdrive 29/29 (+3 legs: first light
  traces silent, arrow-order banks K→E→T→A ring exactly +1 with tok == live
  k, ledger closes at ticks==banks, replay/recap-flight/card silent, next
  drop-in inherits zero), zero page errors; dwell shot read by eye
  (/tmp/forge/grindarc-chiptick76.png). eslint + 3 scoped gates + build
  green. sim never hears it — pins 19530/t1035 + 33594/t2894 byte-identical.
- **Harness lesson banked in the README (low-fps timing):** GrindCity's
  presentation timers decrement `DT` once per rAF frame — at CI's 10–15 fps
  the 3.2 s lease card rides ~190 frames ≈ 15–20 real s, long enough for the
  drop-in to auto-ride (and auto-bail) a whole line. Drive legs must budget
  FRAMES (30 s envelopes, slice-72/75 pattern) and HOLD the board on the far
  corner (computed furthest point from every station) until the card retires;
  and the provable bank order is the ARROW's own, not fixed K,S.E — early
  leg flakiness was this, not the game.

## Next on the ladder (#3941 stays open — multi-stage flagship)

Slice 77 candidates live on #3941 (ship comment has the list):

1. K↔GAP-arrow lip share + TIP/FOOT station shares — needs a NEW driven
   line; price the lift before starting (the ladder keeps deferring it).
2. Depth-keyed dwell framing — cheap once #4444 lands; default framing
   stands until then.
3. Carve-flow K/S out of the coach loop post-lease — price vs new juice.

## Lanes / housekeeping

- Main checkout detached at `origin/main` = `205ded6` (worktrees-only).
  Slot-a worktree `~/Dev/retrogames-forge-grind-city-chiptick` left detached
  at origin/main post-merge; dev server on 5173 stopped via
  `scripts/devstop.sh`.
- Rule 4 posture: game code shipped this session — loop not stalled.
- No new jonq this slot (no taste/priority question earned one; slice
  ordering is technical and measurement-decided).
- prod-verify note: `exposeGame` hooks are DEV-only — a prod marker must be
  content that survives minification (the tick table numbers worked;
  `tickTok` never appears in prod, by design).

## Open questions (links only per #605)

- #4444 (AWAITING, games) — GRIND CITY depth-keyed bowl framing; default
  stands ("keep #4443 framing"). Deadline 2026-12-04.
- #4264 (AWAITING, qa) — merge TETRIS attract gate #4263 while main frozen;
  default stands (wait for next green nightly). The qa lane's sweep decides;
  not this lane's call.
