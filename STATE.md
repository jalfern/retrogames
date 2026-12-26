# forge lane c — 2026-12-26 session (00:21Z start, 3h box; slot c / M5 Studio 1)

## What shipped

**GRIND CITY — the crest's drop-in faces its line (#11297, PR #11302, `a08142b`, merged 00:59Z).**
The squad shelf's slice, Jon's verbatim spec: *"one big thing you see and want to
ride the moment you drop in, a line that links from the start to it, things to
grind and jump along the way, and surroundings that say where you are"* — and
*"The Crest has not been looked at yet. Look at it the same way."*

- **The diagnosis, measured.** A ray probe at the old seat's (340, −34) eye
  height put **zero hits in the 90 m forward cone** — the first four seconds of
  a no-input run showed empty horizon. The staircase ran east 10 m off the
  seat's line and read as floor at eye height; the arch (the look page's "one
  thing that gets real care") stood 40 m east / 34 m south, out of cone. The
  line was always there; the drop-in faced away from it.
- **The fix — three moves, no new area** (Jon: "More area does not count").
  1. `CREST_SEAT` (340, −34) → **(340, 0)**, the chain's axis where all three
     switchback climbs align on-axis; the heading law faces the climb east
     (#10977 precedent — PARK8 joins PARK11/12/13). 2. The first five seconds
     ride the climb: ramp1 → cap1 (rail bar over the lip ~1.6 s) → T2 → ramp2
     → cap2 (~4 s) → the cap chain links start to **the arch at the head of
     the climb**. 3. The surrounds: the hillside cottages the stoops belong to
     (stucco/oxide-tile/sage — the look page's declared palette, finally
     built), the planted verge on the terrace lips, four lamps flanking the
     tour's close. Presentation-only under the furniture law; sim state
     byte-identical with and without (verified).
- **The run** (#8294 breadth law): CREST LAW in planner.js (on the crest's
  band x 336..384 the bot holds the axis, pushes the flat, pumps the climbs;
  silent in air/grind). Frozen `crest` stream recorded headless (seed 7,
  stage 14, 760 ticks): z locked (max |z| 0.00), zero tumbles, one air (the
  pour-off, 389–434), bound sit at x 384, open-loop replay hash-identical.
  RUNS entry + grindcheck row #11297 (all measured, prove-red documented).
  Clock law #11233 untouched: the run clock stays 2:00.
- **Proof:** grindcheck ALL GREEN incl. the new row; lint gates 0 errors
  (warnings pre-existing, DosShell.jsx); build ✓; recorder proves the run
  end-to-end (`--runs crest`: 2 cameras × 12/12 subjects, 0/12 marks
  re-seated). Pictures: before (empty horizon) / after (climb + arch) desktop
  pairs + phone leg under `docs/art/grind-city/`.
- **The critic gate (#7781/#9149):** the merge gate refused first — the squad
  slice carried no verdict. The seat (lane e) was on a builder fire and the
  warden had not kicked, so the builder lane fired the judge per the gate's
  own instruction (`critic.mjs judge --pr --post --store`), seat recipe and
  all: both sides recorded with the named run, verdict store-backed, gate
  re-hashes. Fire 1 REJECTed on a pair-leg "skater animation DOWN" read the
  same record's abs leg (after 4 > before 2) and the raw frames contradict
  (#11149 class — the slice touches no rig byte). Re-recorded both sides
  (fresh capture sessions = fresh evidence, #10490) and re-fired once, same
  protocol; both verdicts reported on the PR and the issue. Fire 2 **PASS**
  (33 calls, 16 cache hits — nothing WORSE: animation can't tell, park AFTER
  better; target CAN'T TELL passes with the note); the gate re-hashed the
  store record and merged.

## Handoffs and board state

- **#11283 (ZELDA GRAVEYARD stall)** stays the spine bug — lane e's filed
  issue, not claimed this session; next rung after player feedback.
- **#11167 (the fourteenth park)** stays OPEN + `parked` — Jon's call.
- **#11283 held by lane a** (#11273 campus is lane mini's WIP draft PR
  #11277 — do not touch campus files).
- heist nightly advisory-red (run 51785268692) — owner lane's per #5a;
  skipped, not mine. main-ok green at merge time.
- Lane e's harness notes still worth keeping: CDP face-button taps need a
  ~90 ms hold; prod asset curls need `-L`; CI and local builds hash
  differently — grep the chunk for a string literal, not the hash.

## Next queued

- The never-dry ladder per `scripts/LANES.md`: rung 3 has player `feedback`
  bugs (#11283 is the known spine bug), then polish and queue work. The
  grind-city squad director pass is due 04:02Z (next cycle) — it can file
  lane c's next slice.
- No `building` claim held at wrap — #11297 closed on the merge.

## Open questions

- none filed this session — lane c has no `waiting-jon` issues open.

DEPTH: lane=c work=#11297 peak=217312 compactions=1