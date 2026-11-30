# STATE — forge board snapshot (slot a, 2026-11-30 ~05:20Z — GRIND CITY slice 21 DOWN & DOWN shipped (#3941), the spot line lives)

## This session (slot a) — SHIPPED: GRIND CITY slice 21 "DOWN & DOWN" (#3941, PR #4160 → `1aa2310`)

The plaza's first real spot (issue #3941 stays open, `building` — the arc has
more stages): bank → 1.2 m ledge (`LEDGE_Y`) → down-3 stairs (0.4 m risers ×
1.0 m treads — the finest steps the 0.8 m terrain mesh carries) → manual pad,
x 15.5–21, z −13.5…1.0, plus the SPOT LINE sentence:

- **Law** (`sim.js`): lock either `spot:true` rail → `spotArmed`; first
  touchdown → `spotOut`; a manual started while armed+out+chain pays
  `SPOT_LINE_PTS` **600 raw** (outside the multipliers — the gem law), once
  per run (`spotDone`). Bail or bank between grind and manual clears the
  flags: surviving ≠ completing.
- **Rails follow the latch law, not aesthetics**: `tryLatch` catches near ollie
  apex (`vy ≤ 0.6`, `|dy| ≤ 0.42`), so `stair` sits at y 0.72 across the pad
  and `ledge` at y 1.85 along the lip — both appended LAST to `RAILS` so
  stored `grind.ri` stay valid. A handrail crossing the stairs is NOT the
  sim's physics; the pad rail is.
- **Tells**: `spot-chip` walks GRIND IT → LAND IT → gold `SPOT LINE ✓ +600`
  (read = commit, off the same three flags); results card `⛵ SPOT LINE +600`;
  fanfare on pay; pad wears a faded teal mat; DebugKit `spot` teleport.
- **RUN_V 8→9**: sim grew `spotArmed/spotOut/spotDone`; v8 waiting lines
  retire once (precedent slices 1/3/4/5/7/20).
- **Proof**: grindcheck ALL GREEN (+12 slice-21 laws, sentence invariant on
  seeds 5/7/11/23/42; witnesses ride zero-flag; pins 19280/21940
  byte-identical — bots never visit the spot) and 101/101 mutants (6 new:
  spotpay/arm/free/bank/once/text). `grindshopdrive` 62/62 twice (+5 legs:
  real Chrome latches the stair rail, chip arms unpaid, landing flips the
  verb, manual banks gold, card carries it). eslint + lint:mario/fps/ai +
  build green. Prod verified live: GrindCity chunk `X4wraXBT` (off prod's own
  index — Vercel hashes differ from local) carries `SPOT LINE`:
  https://jalfern.com/retrogames/grind-city

## Harness lessons this session (the browser legs ate the second hour)

- **A short real-key press can miss entirely on software Chrome**: a render
  spike can span an 80 ms down/up, and no sim tick samples the edge. Holds in
  browser legs must exceed the worst frame (use 250 ms; the sim edge-fires).
- **World-time windows die across DevTools**: `MANUAL_GRACE` is 0.22 s of sim
  time; a poll+read round trip after landing spent it whole. Fix: fire the
  press IN-PAGE from an rAF witness (the recorder the slice ships with), same
  keysRef a real key feeds. AGENTS' "harness waits are world seconds" law,
  one layer deeper.
- A per-frame `state()` recorder serializes the whole debug snapshot — throttle
  it (every 3rd rAF) so the witness never causes the miss it's chasing.
- Earlier red herrings (open till via stale `shopOpenRef`, focus parked on a
  role=button chip) are real traps worth knowing, but were NOT this failure —
  the V6 flake bisect (esc×2 + verbatim leg, twice) is the shape to rerun if
  keyboard legs die again.

## Next queued

- **#3941 (slot a, `building`) continues — slice 22.** Honest residuals name
  the candidates (README slice-21 section): the bots don't know the spot (teach
  attract/the planner the sentence, or bank a best line that rides DOWN & DOWN);
  the lip rail is picky; the line never scales. Re-read #3941's later comments
  before picking.
- Board at park: `game-queue` empty; #4126/#4147 are QA MASTER's (two live QA
  sessions); #4146 was slot b's. jonq #3963 AWAITING until 2026-11-30T19:45Z —
  never wait on it.
