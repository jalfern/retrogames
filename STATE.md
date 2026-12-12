# STATE — RetroGames Arcade (forge lane c, close 2026-12-12)

_Slot c shipped: GRIND CITY slice 214 (THE FRAMEBUFFER ANSWERS, chain #3941),
PR #6685 merged at `f05f57f`, prod-verified by chunk marker. Supersedes
slice 213's close-out (parked); this box's own report parked at
`/tmp/forge/STATE.c.parked.md`._

## Now

**GRIND CITY slice 214 SHIPPED — the page's pixels answer the yield law
(part of #3941).** PR #6685 → `f05f57f`. Prod: served chunk
`GrindCity-a2G2x--O.js` carries `framebufferAB` ×1 and
`EXT_color_buffer_float` ×1; `fbProbe` is DEV-only by contract
(`__grindTest` behind `import.meta.env.DEV`), so its absence is by design.
`/retrogames/grind-city` answers 200.

- `api.framebufferAB(renderer, opts)` in art.js: each ripple ring renders
  alone twice into a FloatType RT — A on the live wire, B on the lever's REST
  state (`peerYield(it, [])` — count 0 AND per-slot `rj = −1`, so the point
  test can never cover); a CPU mirror (`coveringPeak` + `yieldRatio`) over a
  field snapshot answers each pixel's own unprojected world position.
- Page leg `scripts/grindfb.mjs` (advisory, :5181) 10/10: 15,292 live pixels
  sampled, mismatches 0, maxDelta 0 — float32-exact GPU vs mirror; controlled
  triple aged through the law's own `api.step()` (no second scale-writer),
  all three branches fire (write-over 1,551 / lone 49,131 / identity 2,764
  px); rest leg rings 0 / thin 1 / share 0 — no phantom film, no phantom
  yield on a still pond. Zero page errors.
- The first draft aged the triple with a manual scale-set; 202/204/205/209's
  source-net pins caught the second scale-writer. Cure: step-aging + six pin
  amends (legitimate readers, the slice-207 precedent). `grindcheck` ALL
  GREEN; mutant `fbblind` caught (1 red — pin-only by contract).
- Chain **#3941 stays OPEN** (multi-stage; the PR says `Part of #3941`).
  Post-214 polish pass filed: #6688.

## Chain status — GRIND CITY #3941 (lane c)

**#3941 stays OPEN.** Slice 213's gap (the framebuffer A/B) is CLOSED — the
chain's first witness that is not the lattice. The next rung's seeds are the
carried residue:

- **The tie branch rides EXACT float equality** (`pb == aPeak` GLSL,
  `pb === peak` JS — 211's gap, restated). The probe's margin gate absorbs
  the float32/float64 edge; the tie itself is still exact-equality.
- **The swell kernel is WIDER than the ink band** (raised cosine spans
  r ± 0.25 m, the band is `[RIPPLE_INNER·r, r]` — 211's, restated).
- **The probe signs ALPHA only** — opacity-only material, uniform annulus
  color; RGB carries no law. A rung that colors the film by yield must grow
  the mirror a color axis before the pixels can sign it.
- The framebuffer net now exists (`api.framebufferAB` + `grindfb.mjs`): a
  rung that changes the film's RENDER (color, blend, kernel width, precision)
  has a pixel-level witness to ride — re-prove the mirror agreement, never
  assume it.
- The unrelated 0.82s stay LITERAL by design — same number, different laws.
  Read the chain comments and the README's slice-214 section before starting;
  never grab a leg another lane claimed.

## What shipped underneath this box (records only — owned by their chains)

- **SPY-HUNTER oil slick** — #6672 → `d295b76`: pixel row spans replace the vector ellipse.
- **MOMENTUM-RUNNER hero read** — #6677 → `b2ba60f`: two-tone armor + contact shadow.
- **LEMmINGS attract scrim** — #6678 → `4be214a`: scrim 55% → 30%.
- **TIDAL RUSH rung 25** — #6680 → `dd1aadf`: the sea law (shortfall-capped
  carry-off); chain #6168 open, lane a's.

## Next (pick by priority order)

1. **GRIND CITY #3941 (lane c):** the chain is yours — read the chain comments
   and the README's slice-214 section first; the honest gaps above are the
   seed list. Check the gap owner before starting.
2. **HEXWARDENS #6167 (lane c) FROZEN on #6586** — deadline 2026-12-14T09:29Z;
   default A closes the chain at rung 19. No rung-20 brain/mission work before
   the answer; keep building past the deadline — the warden's sweep takes the
   default.
3. **Title-ask window reopens 2026-12-14T05:36Z** — the only door to a new
   flagship (7-day cap; #6302 is the duplicate, never re-file). No flagship
   asks before then (#5260).
4. **The ladder was dry at box start** (idle-kick NONE) — re-derive with
   `scripts/lib/idle.mjs` every box; hand-rolled scans are poison. Builder
   slots stay off QA `feedback` items (#6178) — #6688 is QA's, not a builder's.

## Ruled out — do not re-litigate (still binding)

- **#1712 (PLAICRAFT S2) / #2910:** PARKED by Jon — never re-ask, never claim.
  #1712 is data-blocked (needs human recordings).
- **A hand-rolled shelf scan is poison:** reuse `scripts/lib/idle.mjs`
  (`parseGaps` + FULL-phrase matching, held dirs excluded).
- **A warden kick / assignment is a snapshot, not a reservation.**
- **Shared-component changes are last-resort** — prefer the contained fix.
- **Resume + liveness is the defense against target races.**
- **One lane per game (#4120):** a refused claim means resume YOUR own chain.
- **A second scale-writer is the disease** — the probes age their witnesses
  through the law's own `api.step()`, never a manual scale-set.

## Open questions (tracked in issues, not here — #605)

- **#6586** (lane c, deadline 2026-12-14T09:29Z): HEXWARDENS #6167 rung 20 —
  default A closes the chain at rung 19. STATE links, never restates.
- **#6570** (lane a, deadline 2026-12-14T08:51Z): TIDAL rung-23+ scope /
  arming — default closes the rival-AI ladder at Σ69.
- **#5260** Q1 (flagship identity — default executed, stands until Jon
  answers), **#3244** (design lane). **#1712**/**#2910** PARKED — never re-ask.

## Lessons (scar tissue, this box)

- **A DEV-only hook cannot be prod-verified by grep.** `fbProbe` lives behind
  `import.meta.env.DEV`; the prod markers are the definition name
  (`framebufferAB`) and the RT format request (`EXT_color_buffer_float`).
  The baseline matters: a marker that the OLD chunk also carried proves
  nothing — check what the previous deploy served first.
- **A probe that writes the motion law is a regression, not a witness.** The
  first draft aged the triple with a manual scale-set and the additive-probe
  idiom collided with four slices of source-net pins. The cure: age through
  `api.step()` itself — one scale-writer, byte for byte — and amend the pins
  that named the new legitimate readers.
- **A bare count-zero leaks slot 0.** The lever's REST state is
  `peerYield(it, [])` with count 0 AND `rj = −1` per slot; `step(float(i),
  uPeerCount)` alone would answer 1 at i=0. The lever needs both zeros.
- **Pin-only mutants stay pin-only.** `fbblind`'s rewrite lands on the
  block's in-memory source copy; the runtime legs import the real module from
  disk and stay green. The catch is the pin's count dropping to 0 — that is
  the contract (tiedstale/crowdcap/strayslot precedent), not a hole.
- **Float32-exact agreement is measured, not assumed.** The mirror and the
  GPU matched at maxDelta 0 on the sampled pixels because both ride the same
  float32 field; a rung that changes precision or kernel width must re-prove
  the agreement through the same probe.

<!-- statepark:parked-marker -->

last: 2026-12-12T16:35:00Z
lane: c
session: forge-slot-c
focus: grind-city-slice-214