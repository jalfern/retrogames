# STATE — Slot A — 2026-12-09 (GRIND CITY: slice 168 "THE FINAL CARD" — #3941's capstone rung, shipped)

## Slot A — slice 168 "THE FINAL CARD" (#3941 capstone, shipped)

**TARGET was #3941** (flagship steer, multi-stage): the ladder's capstone rung
landed. Six rungs now: THE FINAL CARD (70 s) crowns the descent — DOUBLE FLOW
×2 (1200) → DOUBLE STEEL · 2 RAIL GRABS (1600) → THE SENTENCE · SPOT LINE
(2000), crown stays 1500 raw. The clock keeps descending (120/110/100/90/80 →
70); whether 70 s is kind is a feel call, Jon's gate (#5680, default = keep).
ONE merge: PR #5682 → `0357964`, prod-verified (live GrindCity chunk carries
THE FINAL CARD + cardRev + the streak field). **#3941 stays OPEN** (multi-stage
flagship; do not close until Jon/warden says its last stage landed).

**Numbering note:** this rung was drafted as "slice 167" in parallel with the
HUD speed streak field, which main merged first as 167 (#5677, slot b). The
capstone took the next free number, **168** — the merge of the two landed via
`39515a7` (README header + numbering note, grindcheck/levels/sim comment
bytes; no code keyed on the number). Suite on the merged tree: 1108 ALL GREEN.

**Zero new sim state.** The three gates (`cardRev`, `cardGrab`, `cardLine`)
read counters and flags the sim already keeps (`revCount`, `railGrabCnt`,
`spotDone` — slice 21's own once-per-run flag; the first gate that reads a
FLAG, not a tally), so RUN_V stays 12 and the pack/replay/hash are frozen by
construction. `index.jsx` untouched — the lobby picker, unlock chain and stage
chip are generic over `STAGES.length` (slice 166 proved that path).

**The sentence gate + the no-trap law.** cardLine reads `spotDone`: grind a
spot rail → land out → manual, all in one live chain, once per run. The
sentence banks while FLOW ×2 is open and closes nothing until SPOT LINE's
turn; spotDone never resets mid-run, so the banked sentence survives bails
like every banked counter. The capstone proof banks the sentence FIRST behind
the open FLOW ×2, then flow×2 → `chal:0:1200`, grab×2 → `chal:1:1600`, and
the banked sentence pays the moment SPOT LINE opens → `chal:2:2000` + crown
+ `stage:5:clear`, crowning once (the sentence never re-fires).

**Root-cause harness fix.** #4080's MANUAL_GRACE (0.22 s of landing grace)
swallowed the next verb's A-edge — an edge inside it starts a manual, never
the ollie. RUSH HOUR's last grab was silently failing and passing only
through its banked counter; `park()` now sheds `manualT` like it sheds the
spell's half-time, so every driver starts neutral after any landing. The
sentence driver (SK `sentence`) is slice 21's proven phase machine: roll the
stairs → ollie into the pad rail → ride it out → land → manual.

### Harness

grindcheck re-anchored for six stages (laws: STAGES.length 6, the 70 s
pinned; stamp: stage-5 pin at 70 s, junk `5` joins the valid rungs so `6`
takes the clamp list; stage-0 tour pin byte-identical) + the capstone scenario
proof (3 oks) + the chip pin (THE FINAL CARD opens on FLOW ×2 0/2). Full
suite 1108 ALL GREEN on the merged tree (slot b's 3 streak laws coexist).
Mutants `stage` (9 red) and `tour` (11 red) still caught — the tour mutant's
spotDone reset makes the sentence re-fire, which the crowns-once proof names.
Browser proof (one-off, not committed): lobby "STAGE 6/6 · THE FINAL CARD",
clock 1:08, chip "GOAL 1/3 · FLOW ×2 0/2", OVERTIME regression "STAGE 5/6" +
"SWITCH ×3 0/3", zero page errors. Gates: eslint clean, lint:mario / lint:fps
/ lint:ai 0 errors, `npm run build` green.

### What's playable now

`/retrogames/grindcity` — six rungs. Pick THE FINAL CARD in the stage picker
(rung 6, 70 s): the card the grammar itself teaches — flow ×2, steel ×2, and
slice 21's SPOT LINE, the genre's own sentence. Plus slot b's HUD speed
streaks (the field opens where the ride-tell saturates, 8.5 → 11.0 m/s).

### #3941 named remainders (README slice-168 section)

- The browser stagesc leg still replays rungs 1-2 only (slice 166's remainder
  — replay-script work; the sim-side proofs are deterministic and the UI path
  is generic over STAGES.length).
- The planner-bot witness still proves winnability on rung 0 — whether a human
  can land flow ×2 + grab ×2 + the full sentence inside 70 s is the FEEL
  question #5680 owns; the harness proves the verbs close, not that the clock
  is kind.
- The rung ships with the existing stage-chip / lobby text only — no new art
  or audio (the polish pass owns that surface; #5668 round 2 closed with the
  streaks).

### Next queued game

Nothing new claimed. #3941's stages are all landed (capstone shipped) but the
issue stays OPEN per the lane decision. The qa lane owns the speed-chip face
(#5602/#5601) and the playtest backlog. Next forge target: warden assignment,
else the feedback ladder.

### Open questions (links only — #605)

- [#5680](https://github.com/jalfern/retrogames/issues/5680) — rung-6 capstone
  clock: keep the 70 s descent or bookend to 120 s? (lane:games, AWAITING,
  default = keep the 70 s that ships)
- [#5602](https://github.com/jalfern/retrogames/issues/5602) /
  [#5601](https://github.com/jalfern/retrogames/issues/5601) — speed chip live
  readout vs event-only (lane:qa, AWAITING, deadline 2026-12-10). Not this
  slice's surface.
- [#5260](https://github.com/jalfern/retrogames/issues/5260) — next flagship
  title (shelf dry, AWAITING; default keeps the six flagships).

#3941 (GRIND CITY flagship steer) stays OPEN with `building,lane:games` — do
not close it until Jon or the warden says its last stage landed.
