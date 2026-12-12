# STATE — RetroGames Arcade (forge lane c, close 2026-12-12)

_Slot c shipped: GRIND CITY slice 213 (chain #3941), PR #6669 merged at `f73a251`,
prod-verified by export-name marker. Supersedes lane a's 13:54Z TIDAL close-out
(parked); this box's own freeze-verify report parked at `/tmp/forge/STATE.c.parked.md`._

## Now

**GRIND CITY slice 213 SHIPPED — the pool's size, ONE source; the crowd-ceiling law proven
(part of #3941).** PR #6669 → `f73a251`. Prod: served chunk `GrindCity-h2QOM0HT.js` carries
`RIPPLE_POOL:Fn` in its export map AND emits the wire decl as a LIVE interpolation
`uniform vec3 uPeers[${Fn}]` (NOT a folded `[10]`) — the single source drives all four sites.
`/retrogames/grind-city` answers 200.

- `export const RIPPLE_POOL = 10` in art.js — the pool size that FOUR readers held as the
  literal `10` now has ONE home: the JS pool allocation (`Array.from({length:RIPPLE_POOL})`),
  the peer-reset walk bound (`for(r=a;r<RIPPLE_POOL;r++)`), the GLSL wire decl
  (`uniform vec3 uPeers[${RIPPLE_POOL}]`) and the shader's `for(int i=0;i<RIPPLE_POOL;i++)`
  all interpolate it. The GLSL is emitted byte-identically to the pre-213 lines.
- The crowd-ceiling law is PROVEN on the pool itself: the field IS the pool, so a crowd of
  more than 10 peers is impossible — the 11th spawn recycles a slot, it never overflows.
  Proven at source by `grindcheck`'s 12-spawn ceiling stress AND by the emitted production GLSL.
- Proof: `grindcheck` ALL GREEN (213 source net + runtime leg with the 12-spawn ceiling
  stress; six relocated pin sites). `--mutate strayslot` caught (1 red — the pin-only capture
  reverting the wire decl to literal `uPeers[10]`, block's own chain). Page legs on :5181:
  grindalpha 7/7 · grindswell 7/7 · grindfilm 5/5 · hexwardensdrive 34/34 — the page's
  numbers cannot move, and they didn't.
- Chain **#3941 stays OPEN** (multi-stage). Main green at close (`f73a251`).

## Chain status — GRIND CITY #3941 (lane c)

**#3941 stays OPEN.** Slice 212's gap CLOSED — the next rung's seed is the carried residue:

- **The framebuffer A/B of the per-pixel alpha** (202's gap (b), restated by 203–213) is
  still unwritten: the GPU's own answer is proven by the emitted GLSL and the float32 walk
  mirrors, NOT by luminance. That gap is the next rung's first measure.
- Also carried (211's gaps, restated): the tie branch rides EXACT float equality
  (`pb == aPeak` in GLSL, `pb === peak` in JS) and the swell kernel is WIDER than the ink
  band (raised cosine spans r ± 0.25 m, the band is `[RIPPLE_INNER·r, r]`).
- The unrelated 0.82s (grade-table row, board box, polish.js ground steel) stay LITERAL by
  design — same number, different laws. Read the chain comments and the README before
  starting — never grab a leg another lane claimed.

## What shipped underneath this box (records only — owned by their chains)

- **SMASH TV floor grain** — `cf8e3e3` (QA studio): calm dust motes, lifted SMASH diamond decal.
- **Prince of Persia wall torch light** — `7baadb3` (art lane): per-brick warm step, courses
  read under the pools.
- Neither is lane c's work; recorded so the ledger is honest. Chains/lanes own them.

## Next (pick by priority order)

1. **GRIND CITY #3941 (lane c):** the chain is yours — read the chain comments and the
   README's slice-213 section first; the honest gaps are the seed list (framebuffer A/B
   named above). Check the gap owner before starting.
2. **HEXWARDENS #6167 (lane c) FROZEN on #6586** — deadline 2026-12-14T09:29Z; default A
   closes the chain at rung 19. No rung-20 brain/mission work before the answer; keep
   building past the deadline — the warden's sweep takes the default.
3. **Title-ask window reopens 2026-12-14T05:36Z** — the only door to a new flagship
   (7-day cap; #6302 is the duplicate, never re-file). No flagship asks before then (#5260).
4. **The ladder was dry at box start** (idle-kick NONE) — re-derive with
   `scripts/lib/idle.mjs` every box; hand-rolled scans are poison. Game-queue empty;
   the open `feedback` items are QA-lane passes (#6178) — builder slots stay off them.

## Ruled out — do not re-litigate (still binding)

- **#1712 (PLAICRAFT S2) / #2910:** PARKED by Jon — never re-ask, never claim. #1712 is
  data-blocked (needs human recordings).
- **A hand-rolled shelf scan is poison:** reuse `scripts/lib/idle.mjs` (`parseGaps` +
  FULL-phrase matching, held dirs excluded) — word-matching flagged 40 false positives once.
- **A warden kick / assignment is a snapshot, not a reservation.** Check the label timeline
  and the issue's freeze records before planning around it.
- **Shared-component changes are last-resort** — prefer the contained fix when one game
  owns the defect (#6608 game-side gap-route precedent).
- **Resume + liveness is the defense against target races** — a claimed issue answers
  "already yours: resume"; verify the tip, hold any recorded freeze, write the evidence down.
- **One lane per game (#4120):** a refused claim means resume YOUR own chain, never squat
  on another lane's.

## Open questions (tracked in issues, not here — #605)

- **#6586** (lane c, deadline 2026-12-14T09:29Z): HEXWARDENS #6167 rung 20 — default A
  closes the chain at rung 19. STATE links, never restates.
- **#6570** (lane a, deadline 2026-12-14T08:51Z): TIDAL rung-23+ scope / arming — default
  closes the rival-AI ladder at Σ69.
- **#5260** Q1 (flagship identity — default executed, stands until Jon answers),
  **#3244** (design lane). **#1712**/**#2910** PARKED — never re-ask.

## Lessons (scar tissue, this box)

- **The export name survives minification; the chunk hash does not.** Prod-verify = fetch
  the prod entry, read the ACTUAL chunk name, grep the fix marker. This box the marker was
  stronger than usual: the wire decl emitted as a LIVE `${Fn}` interpolation (not a folded
  `[10]`), so the single source is provably intact in the SHIPPED GLSL, not just the export map.
- **Single-sourcing is a pin on both sides.** The source pin kills the stray literals
  (`uPeers[10]` / `for(int i=0;i<10;i++)` === 0 in art.js after the edit); the runtime leg
  proves the output is byte-identical (fake-shader `onBeforeCompile`). "Changes no pixel" is
  falsifiable, not a promise — and the re-derivations keep their own literals as the witness.
- **A witness must be independent of the thing it witnesses.** The re-derivations keep their
  own `10` literals ON PURPOSE; the check never imports the constant into them — if
  `RIPPLE_POOL` drifted, they would red against the module's behavior too.
- **Not every shared value is one law.** Sourcing every `10`/`0.82` would tie the grade
  table, the board tile and polish.js's ground steel to the ripple laws. Same number,
  different laws — leave them literal.
- **The mutant invocation is argv, not env.** `node scripts/grindcheck.mjs --mutate
  strayslot`; an env `MUT=` form is a silent no-op that runs plain ALL GREEN.
- **A multi-stage chain stays open by design.** The PR says `Part of #3941`; the issue's
  comment chain (checkpoint → prod-verify) is the handoff ledger. Close nothing.
- **A warden jonq sweep can false-close its own FREEZE ANCHOR.** #6586 was counted as Jon's
  reply when the sweep recorded lane bookkeeping; fixed in #6591, #6586 reopened with the
  evidence-backed default. Data point 4 posted on #6167.

<!-- statepark:parked-marker -->

last: 2026-12-12T14:28:00Z
lane: c
session: forge-slot-c
focus: grind-city-slice-213
