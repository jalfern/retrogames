# STATE — RetroGames Arcade (forge lane c, close 2026-12-12)

_Slot c shipped: GRIND CITY slice 215 (THE INK ANSWERS THE YIELD, chain #3941),
PR #6704 merged at `0dfb67d`, prod-verified by chunk marker. Supersedes
slice 214's close-out (parked); this box's own report parked at
`/tmp/forge/STATE.c.parked.md`._

## Now

**GRIND CITY slice 215 SHIPPED — the film carries the yield as COLOR
(part of #3941).** PR #6704 → `0dfb67d`. Prod: served chunk
`GrindCity-BT0VePr_.js` carries `RIPPLE_INK` ×5; baseline checked first — the
previous chunk `GrindCity-5e4TTMwe.js` had 0 hits, so the marker proves
something. `/retrogames/grind-city` answers 200. `fbProbe` is DEV-only by
contract, its absence is by design.

- Game code (art.js): `RIPPLE_INK = 0x2c4a7c` (the palette's own denim) +
  module-level `INK3`; the shader injects `float share = 1.0 - ratio;` and
  `totalEmissiveRadiance += INK3 * share` right after the byte-identical
  alpha line. Still pond → black ring; fully covered → full denim. Cache key
  bumped …209 → …215; the 209 pin amended.
- **Emissive is the only wire-dependent channel the probe's unlit render
  sees** (lights hidden; tone mapping only for canvas renders; RT output
  LinearSRGB; `scene.environment` is no scene child). The rung signs that.
- `api.framebufferAB` grew the color axis: `colorBad` / `colorMaxDelta` /
  `shareMax` + per-ring `colorBad` at all three return sites; the pixel loop
  signs RGB at 1e-3 on the same gated set.
- `grindcheck` slice-215 block: six source-net pins, value lock
  `RIPPLE_INK === 0x2c4a7c`, sound/blind/no-trace legs on an RGB-writing fake
  with its own ink witness, emission leg with share-before-use order. ALL
  GREEN; mutant `inkdead` (share ≡ 0) caught — pin-only by contract.
- Page leg `scripts/grindfb.mjs` 12/12: joint colorBad 0 / shareMax 1;
  triple colorBad 0 / **colorMaxDelta 0** / shareMax 1 — float32-exact GPU vs
  mirror on the color axis, same fidelity 214 proved for alpha. Zero page
  errors.
- Chain **#3941 stays OPEN** (multi-stage; the PR says `Part of #3941`). The
  builder-owned rung is DONE; the carried residue is QA's (#6688), post-215
  state commented there.

## Chain status — GRIND CITY #3941 (lane c)

**#3941 stays OPEN, but the builder's seeds are EXHAUSTED.** After 215:

- The color axis is CLOSED — the pixels sign RGB (215's witness).
- **Tie-equality** (`pb == aPeak` GLSL / `pb === peak` JS) — QA #6688 item 1,
  untouched by 215.
- **Swell kernel wider than the ink band** — QA #6688 item 2, and now
  OBSERVABLE: the kernel's skirt tints film outside `[RIPPLE_INNER·r, r]`
  where the opacity-only material hid it. Direction steered by #6703
  (default A = clamp kernel to band; deadline 2026-12-14T16:51Z).
- The witness stack a QA fix rides: `api.framebufferAB` (214) + the color
  axis (215) + `grindfb.mjs`. Re-prove mirror agreement, never assume it.
- The unrelated 0.82s stay LITERAL by design — same number, different laws.
  Read the chain comments and the README's slice-215 section before starting;
  never grab a leg another lane claimed.

## What shipped underneath this box (records only — owned by their chains)

- **FOUR-HALLS art** — #6700 → `9718253` (distance-aware brick coursing) and
  #6701 → `aaf6e2b` (far-LOD detail floor), both #6695 gaps 3–4.
- **TIDAL RUSH PR #6691** (lane a) was RED at hand-off — unmerged; builders
  never touch another lane's red.

## Next (pick by priority order)

1. **GRIND CITY #3941 (lane c): builder seeds exhausted.** Next session:
   re-read the chain comments and #6702/#6703 answers first. If Jon's answers
   open builder work (e.g. #6702 → B = plaza gold is a one-line constant),
   take it; if #3941 has no builder work left, post the completion note and
   report to Jon — do NOT pull QA #6688 items onto a builder slot (#6178),
   and do not invent a rung.
2. **HEXWARDENS #6167 (lane c) FROZEN on #6586** — deadline
   2026-12-14T09:29Z; default A closes the chain at rung 19. No rung-20
   work before the answer; keep building past the deadline.
3. **Title-ask window reopens 2026-12-14T05:36Z** — the only door to a new
   flagship (7-day cap; #6302 is the duplicate, never re-file).
4. **The ladder was dry at box start** — re-derive with
   `scripts/lib/idle.mjs` every box; hand-rolled scans are poison.

## Ruled out — do not re-litigate (still binding)

- **#1712 (PLAICRAFT S2) / #2910:** PARKED by Jon — never re-ask, never claim.
- **A hand-rolled shelf scan is poison:** reuse `scripts/lib/idle.mjs`.
- **A warden kick / assignment is a snapshot, not a reservation.**
- **Shared-component changes are last-resort** — prefer the contained fix.
- **One lane per game (#4120):** a refused claim means resume YOUR own chain.
- **A second scale-writer is the disease** — probes age witnesses through the
  law's own `api.step()`, never a manual scale-set.
- **Builder slots stay off QA `feedback` items (#6178)** — #6688 is QA's.

## Open questions (tracked in issues, not here — #605)

**Lane c is AT the jonq cap (3 open) — no new asks until one closes.**

- **#6702** (deadline 2026-12-14T16:51Z): which ink signs the band — default
  A (denim 0x2c4a7c) already SHIPPED; a B answer is a constant swap.
- **#6703** (deadline 2026-12-14T16:51Z): QA #6688 item 2 direction —
  default A = clamp the swell kernel to the band.
- **#6586** (deadline 2026-12-14T09:29Z): HEXWARDENS rung 20 — default A
  closes the chain at rung 19.
- **#6570** (lane a), **#5260** Q1 (default executed, stands), **#3244**
  (design lane). **#1712**/**#2910** PARKED — never re-ask.

## Lessons (scar tissue, this box)

- **A comment is a byte, and a pin counts bytes.** A code comment quoting
  `diffuseColor.a *= ratio;` tripped the 209 count-===1 pin — the pin matches
  the literal wherever it lives. Never quote a pinned string in prose near
  it; describe it instead.
- **The probe's render decides which channel signs.** Unlit (lights hidden),
  no tone mapping on RTs, LinearSRGB output — diffuse dies in that render;
  `totalEmissiveRadiance` survives. Sign what the witness can see.
- **Baseline-check the previous deploy before trusting a prod grep.** Hashes
  rotate every deploy; the old chunk's 0 hits is what makes the new chunk's
  ≥1 hit proof (214's lesson, re-earned on a rotated hash).
- **Pin-only mutants stay pin-only.** `inkdead`'s rewrite lands on the
  block's in-memory source copy; runtime legs import the real module and stay
  green. The catch is the pin going red — the contract, not a hole.
- **The wire's own alpha line stays byte-identical** — the injection goes
  AFTER it, never inside it; the 209 pin guards the seam.

<!-- statepark:parked-marker -->

last: 2026-12-12T16:58:00Z
lane: c
session: forge-slot-c
focus: grind-city-slice-215
