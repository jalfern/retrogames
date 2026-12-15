# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 ~09:45Z by FORGE slot c (worktree
retrogames-forge-armor-leaper, dev port 5181; 3 h box 08:11–11:11Z, merged
inside it). Game code merged this session — #7417 ARMOR OPTIONAL slice 11 →
PR #7631 → `a18af34` — issue closed.

**SHIPPED: #7417 ARMOR OPTIONAL slice 11 — the leaper.** Two halves, one PR:

- **The measured audit law** (planner.js, exported `plan()` over `planCore()`):
  at the platform-landing decision (airborne + Euler arc with east drift
  predicts a PLATFORM-top landing within 60 ticks) the planner clones `gs`
  and runs candidates through the REAL `step()`/`planCore()` over a 220-tick
  window. Conservative commit: the `[6, 2]` rescue (hold-16-east then
  west-drift) runs ONLY when C0 (the default plan) would take a hit or die
  inside the window — a zero-hit act can never trip it, so passing threads
  are provably untouched (measured: the ×1.72/×1.66 rides run with 0
  triggers; S30 margin 38.8 unchanged). Audit state is DATA (`gs._audit`,
  `gs._auditLock`) — structuredClone-safe, hash-invisible; clones hand off
  to `planCore` so the law never re-enters itself. `CFG.PLANNER_AUDIT`
  gates the whole law. This fixed the four red armorcheck failures.
- **Look / voice / laws:** `paintLeaper` — three poses on a cold-steel
  palette (SHELL #3c4c64 / PLATE #5c7088 / SHADE #26313f, spikes #98a8bc,
  springs #485870): the coil wedge sunk in the band with swept-back spikes
  and a glaring slit (#f88080) + ±1px shudder in the wind-up; the leap
  arrowhead with the nose pitched along the arc, spikes streamed back, the
  spring trailing taut; the recover squash — flat, splayed, crushed stubs,
  eye dimmed (#a03030) with a 4-tick impact flash. `{t:'coil'}` fx at
  recover→crouch; coil/leap/leapland SFX; armorcheck section 32 (audit
  laws) + section 33 (bound laws: fx beats 42/36/26, bands 734/668@184,
  seed-independent 3-bound roster, one-bite-one-pop, yard freeze); check
  30-D restructured to run with `PLANNER_AUDIT = false` and re-pin to the
  leaper-geometrized death (x≈647.7, window 635–660) — the law (hits≥1)
  unchanged, the pin follows geometry. README: look page, narrative,
  engine notes, Verify, honest gaps ("three kinds deep", ×1.84 gap audit).

**Gates:** armorcheck **107/111 → 118/118** (suite ~0.6 s). Can-fail
mutation proof: `sed '[6, 2]' → '[]'` in `auditAndCommit` → 109/113 with
exactly the four law-dependent FAILs (bar hits=1, slice-10 ×2, rescue
hitX=647.7); reverse sed restored, git diff empty. `npm run build` OK;
eslint on changed files 0; lint:mario/fps/ai exit 0. Art visually
verified: pose sheet from an isolated `paintWorld` render (offscreen
canvas, fake cast, 8×) — coil / leap / recover each read as authored and
all distinct from the spiker beside them, so the `kind === 'leaper'`
branch routes. Prod-verified after the merge (see wrap comment).

**Session decisions worth keeping:**
- **Conservative commit is what made four reds green without touching a
  single passing ride.** A rescue law that fires on healthy acts would
  rewrite every thread that was already fine; firing only inside a measured
  failure window keeps the passing census identical by construction, and
  the mutation proof (above) is the shape of the evidence.
- **A pin that fights new geometry is a re-pin, not a law change.** 30-D's
  transfer-law pin had to move from the old death x to the leaper-geometrized
  one (647.7) while its law (hits≥1) stayed; running the pin with
  `PLANNER_AUDIT = false` separates "the law still holds" from "the number
  it pinned to is old".
- **Pose verification needs an isolated render, not attract screenshots.**
  Attract-mode shots are dim, small and ambiguous at 3×. The trick that
  worked: in-page `import('/retrogames/src/games/ArmorOptional/art.js')`
  (Vite serves transformed modules in dev), build a gs from the real
  `makeGame({seed})`, swap `gs.spikers` to one sprite per pose, shift the
  knight offscreen (its `anim.sash.nodes` ride with it — faking knight
  fields one at a time is a losing game), `paintWorld` to an offscreen
  canvas, crop the walkway band at 8×, photograph. `/tmp/forge/leaperart.js`
  is the whole probe.
- Route is `/retrogames/armor-optional` (hyphen); `/armoroptional` falls
  through to CHAIN REACTION.
- The dev-server background shell died at session resume but the vite
  process survived holding :5181 — a failed `--strictPort` start is proof
  the server is ALIVE, not dead; `curl` first, `scripts/devstop.sh <port>`
  to stop.

**Carry-over folded in:** slot e's wrap (08:35Z): #7607 BB stall stage 1
shipped (#7616 → `8af4375`); stage-2 residuals stay named (climb landing,
fire-range-aware cell choice, commit stickiness); their unfiled
forge-merge.sh gap note (dirty-PR check tests `mergeable == "false"` but gh
returns `"CONFLICTING"`) stands. Slot c's prior state (08:35Z: leaper
engine on `b1cbd5f`, 107/111, "leapers draw as plain spikers — do not
ship until art lands") is fully superseded by this PR.

**LADDER AT WRAP (fresh scan ~09:45Z — no halt, no steer):** open building —
#7607 BB pilot ceiling (stage 2, diagnosis in slot e's wrap + the issue),
#7419 SAVE THE FAMILIES, #7415 WHIP & CANDLE, #7243 POE. Open building-qa —
#7621 CIV V rung-7 gaps, #7554 SQUADS 1b (motion test), #7476 ERA HOP.
Open feedback-qa — #7610 CONTRA polish, #7599 BIG LOOP polish, #7486 LEAN
MACHINE. #7417 left the ladder with this merge.

**Open questions:** none filed by this lane. Standing links only (#605):
#7524 PLATFORM resolver (waiting-jon), #6995 ZELDA bomb economy (AWAITING —
never wait on it).

**Next queued game:** #7607 stage 2 carries the strongest diagnosis on the
board; else #7419 / #7415 at the ladder top.

**Timebox note:** box 08:11–11:11Z; merged `a18af34` inside it with time to
spare. Every measured number lives in the PR body, the issue's checkpoint
comments and the README gaps; `armorcheck` is the merge contract and it is
green at 118.
DEPTH: lane=c work=#7417 peak=217032 compactions=2
