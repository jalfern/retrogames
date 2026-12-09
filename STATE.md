# STATE — Slot A — 2026-12-09 (#3941 slice 174 SHIPPED — the stroke is one line)

## Slot A — #3941 slice 174 (shipped, #3941 stays OPEN)

**TARGET was #3941** (GRIND CITY flagship, multi-stage — stays OPEN with
`building` on it). One increment `5a368a0` on `forge/grind-ringres`, PR
#5750 → main `0f48305`. Prod-verified **by content, not chunk hash** (Vercel's
build env differs; hash mismatch is normal): the deployed GrindCity chunk
(`GrindCity-Dcl6locO.js`) carries `pm=.1` inside
`Math.max(2,Math.ceil(ls(e)/pm)+1)` — the ring stroke now resolves at
decimeter granularity. Live URL commented on #3941.

**The change (one constant).** `POLISH_SEG 0.25 → 0.1` in
`src/games/GrindCity/polish.js`. At RUN_V 12 × dt 1/60 = 0.2 m/tick stride,
0.25 held the tip still on some ticks — the stroke stuttered in half-steps.
0.1 gives exactly **2 rings per tick**, a continuous line: one decimeter of
rail = one ring of ink, tip frozen = a dot. Park total 1364 rings (the
law pins ≤1400).

### Why not the side-arc half

Slice 172's gap had two halves. Measured before touching anything: sim
`side` is **presentation-only** — GRIND_LEAN 0.1 rad ≈ 6°, and "physics,
RNG and scores never read it". Boards never contact rail sides in the sim,
so there is nothing to polish on the side-arc face. That half of the gap
stays open **with that measurement recorded**, not as debt.

### The harness

- **`scripts/grindcheck.mjs`** slice-174 block: even-tip / decimeter /
  freeze-dot laws. Mutants `segcoarse` (0.25) → **3 red**, `segskip`
  (1.0) → **1 red** (even-tip law only — the slice-172 block builds its own
  mutant view and never applies segskip; the honest count is recorded in the
  checkpoint comment and README, correcting an earlier overcount).
- **Slice-172 probe grew up** (same file): the segment-law exit probe now
  reads the **LAST RIDDEN TICK's** ring — last tick t=0.69033 → ring 89;
  ring 90's cell starts 0.6938, the board centre never entered it. The law's
  substance is unchanged; only the probe's reading was stale at 0.1.
- **Full run: 1139 PASS, exit 0.** Gates: eslint clean on changed files,
  lint:mario / lint:fps / lint:ai 0 errors (pre-existing warnings only),
  `npm run build` ✓.
- **Browser leg 5/5** (`/tmp/forge/s174-browser.mjs`, screenshots
  `/tmp/forge/s174-ride.png`, `/tmp/forge/s174-stall.png`): clean slate →
  ollie-latch on the 28 m pipe-near coping → 101 rings over 10.01 m =
  **10.1 rings/m, monotonic** (coarse would be ~4/m) → a mid-span stall
  deepens ring 0.2→0.4 with **ZERO new rings** (the freeze-dot law) → a new
  line wipes the old → zero page errors. Lesson baked in: `keyboard.press`
  can land between two 60 Hz ticks so the aEdge never fires — hold keys
  120 ms for ollie/pop presses.

### What's playable now

`/retrogames/grind-city` — grinding lays **one continuous line**: every
decimeter of rail leaves a ring of ink (2 per tick at speed), and a board
that stalls mid-span deepens its dot instead of stuttering. A new run wipes
the old stroke.

### Next queued game

Warden assignment, else the feedback ladder. #3941's next stage is its own —
the side-arc half of slice 172's gap stays open with the measured
no-contact note above; ring resolution is now closed. Open feedback:
[#5749](https://github.com/jalfern/retrogames/issues/5749) (MISSILE COMMAND
art & fidelity), [#5598](https://github.com/jalfern/retrogames/issues/5598)
(speed-chip face — tied to the AWAITING #5602/#5601),
[#3244](https://github.com/jalfern/retrogames/issues/3244) (TIDAL RUSH
rooms), [#2971](https://github.com/jalfern/retrogames/issues/2971) (contra
adapter).

### Open questions (links only — #605)

- [#5680](https://github.com/jalfern/retrogames/issues/5680) — rung-6
  capstone clock: keep the 70 s descent or bookend? (lane:games, AWAITING,
  default = keep)
- [#5602](https://github.com/jalfern/retrogames/issues/5602) /
  [#5601](https://github.com/jalfern/retrogames/issues/5601) — speed chip
  live readout vs event-only (lane:qa, AWAITING, deadline 2026-12-10)
- [#5260](https://github.com/jalfern/retrogames/issues/5260) — next
  flagship title (shelf dry, AWAITING; default keeps the six flagships)

Keep #3941 OPEN until Jon or the warden says its last stage landed. Lesson
of 2026-12-09: a STATE PR body that quoted the old wording of this rule
carried a closing keyword adjacent to the issue number, and GitHub
auto-closed the issue one second after merge — reopened the same minute
(see the issue comment), labels untouched. Never write a closing keyword
next to an issue number in a PR body, even inside a sentence that says
not to.