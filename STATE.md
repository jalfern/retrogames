# STATE — Slot A — 2026-12-09 (GRIND CITY: slice 172 "THE STEEL REMEMBERS" — #3941 stage shipped)

## Slot A — slice 172 "THE STEEL REMEMBERS" (#3941, shipped)

**TARGET was #3941** (warden-assigned flagship steer, `forge-claim.sh 3941 a`
answered "already yours: resume it"). One increment on
`forge/grind-railpolish` (09159f2), PR #5723 → `2322593`, prod-verified (the
deployed GrindCity chunk carries `polishProbe` + the polish wiring). Design
posted on the issue before building (comment 7545641139). **Presentation of
memory only — zero new sim state, RUN_V stays 12, replay wire untouched; the
sim keeps owning the world.**

**What the steel got:** slice 170's own honest gap, named and closed —
"wear does not carry onto the rails themselves". `polish.js` (new pure
module, wear.js's sibling): one alpha ring per 0.25 m (`POLISH_SEG`) per
RAILS entry, a pass stamps `POLISH_A` 0.20 saturating at exactly
`POLISH_SAT` 0.9, lines paint as SEGMENTS at the board's stride
(`grind:start` arms + stamps its ring once, `grind:end` disarms, a stale
anchor re-anchors and never jumps), the ring is the ground wear's own
`railClosest` projection — painted == ridden on the steel too.
`art.buildPolishLayers`: one strip per rail hugging the cylinder top (5-point
arc ±32°, `RAIL_R + POLISH_LIFT`, world-up projected perpendicular so the
sloped rails carry polish where the board rides), the wear layer's own unlit
vertex-alpha recipe verbatim. Cabinet: one new gated feed byte
(`rail: sim.grind ? sim.grind.ri : null` — the sim's OWN latch index), three
wipes beside the wear wipes, `polishProbe` DEV hook. Rail cylinders stay
byte-identical; alpha 0 = invisible steel.

### The harness

- **grindcheck slice-172 block:** segment / saturation / latch / reset laws
  against the real module + cabinet wiring pins (one gated feed on
  `sim.grind.ri`, three wipes, layer beside the wear layer) + layer pins
  (RAIL_R, POLISH_LIFT, POLISH_SEG all single-sourced) + sim discipline.
  ALL GREEN. Four mutants, each caught on its intended law: `polishjump`
  (segment), `polishsat` (saturation), `polishlatch` (latch; trips three by
  design), `polishnoreset` (wiring pin).
- **One pin grew up, noted not hidden:** slice 170's layer law counted the
  concrete recipe + RGBA attribute at one site each; the polish strips share
  both verbatim, so those pins now count two — a recipe deleted from the wear
  layer still drops the count and the law still dies. First time a slice
  edits an earlier slice's pin; README slice-172 section and the PR say the
  same.
- **Browser proof (one-off leg, 6/6):** attract boots pristine steel (the
  gate never writes there), startGame rides clean, a seeded plaza-rail grind
  (teleport into the sim's own latch) paints 49 rings at exactly 0.2, a
  second pass deepens the same rings to 0.4, a new line wipes to 0, zero
  page errors. Shots: /tmp/forge/grindpolish-a.png (ridden, bright) /
  -b.png (wiped, factory).
- **Gates:** eslint clean on all changed files; lint:mario / lint:fps /
  lint:ai 0 errors (pre-existing warnings only); `npm run build` ✓.

### What's playable now

`/retrogames/grind-city` — grind any rail and the steel brightens where the
board passed (0.2 a pass toward a 0.9 mirror); ride it twice and the same
stretch deepens; start a new line and the steel wipes with the park.

### Next queued game

**#3941 stays OPEN** (multi-stage flagship, `building,lane:games`) — the
next session's goal is its next stage. Candidates the slice named as honest
gaps: side-riding leaves no mark (top-arc only, ±32°), 0.25 m ring
resolution bands long rails, coping stalls / manuals don't polish (they touch
concrete — the wear layer remembers them). Pick one with a design comment on
the issue before building; warden assignment outranks if it lands.
Polish round 4 (#5714) belongs to the QA lane — do not claim it here.

### Open questions (links only — #605)

- [#5680](https://github.com/jalfern/retrogames/issues/5680) — rung-6
  capstone clock: keep the 70 s descent or bookend? (lane:games, AWAITING,
  default = keep)
- [#5602](https://github.com/jalfern/retrogames/issues/5602) /
  [#5601](https://github.com/jalfern/retrogames/issues/5601) — speed chip
  live readout vs event-only (lane:qa, AWAITING, deadline 2026-12-10).
- [#5260](https://github.com/jalfern/retrogames/issues/5260) — next
  flagship title (shelf dry, AWAITING; default keeps the six flagships).

Do not close #3941 until Jon or the warden says its last stage landed.