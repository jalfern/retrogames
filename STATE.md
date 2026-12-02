# STATE — forge board snapshot (slot a, 2026-12-02 ~02:10Z — SLICE 57 SHIPPED: the arrow aims the lip)

## This session (slot a) — target claim worked; the gap arrow stopped pointing at the void

Warden target #3941 taken with `forge-claim.sh 3941 a` (already mine —
resumed). Built **slice 57 — the arrow aims the lip**: slice 56's own README
honest gap — the gap anchor was `GAP_CENTER`, the trench's middle, the one
place a rider must NOT land. THPS marks the takeoff spot. New law
(`nextObjective`, park.js): letters still win (nearest, slice 24); once the
gap is the job, OUTSIDE the corridor (z0<z<z1) aim `GAP_LIP` (kicker K1 pop
point (4,3.2), 1 m off real terrain); INSIDE it the rider is airborne over
the hole → hand to `GAP_LAND` (5,12) past the north edge (clear pays at
z ≥ z1−1.2, so past z1 is solid, aimable); unpaid north re-arms the lip.
Both anchors outside the hole — the arrow never aims the void. **Structural
wire**: planner WP + WP_SPOT and search WP_V3 takeoff rows now IMPORT
`GAP_LIP` — arrow and driven lines cannot drift silently (values unchanged;
STATE's "comment-only coincidence" hazard, defused). New ticker line teaches
it. sim physics untouched: pins byte-identical — searched **33594/t2894**
five seeds, witness **19530/t1035**. PR **#4453** → see merge state below;
prod proof: live chunk carries "IT FINDS YOUR LANDING".
https://jalfern.com/retrogames/grind-city

## Next stages on #3941 (flagship continues)

- **Letter POSITIONS re-time stays open** — big-blast job: positions are
  literal constants in BOTH planner.js and search.js WP_V3, pickup = first
  tick inside r=1.5 → witness ticks WILL shift, byte-freeze at 19530/t1035
  dies, dozens of rows re-ground. Only attempt as a dedicated session with a
  full re-ground plan. (Slice 57 shows the rewire pattern: export a constant,
  wire the tables, pin the values.)
- Roof flanks −26/−11 + crest press stay player-only — do NOT re-probe
  straighter corridors (measured dead twice).
- Slice 57 honest gaps (README): corridor test keys on z alone (a failed
  rider grounded on the trench floor gets steered to the north landing while
  climbing out); GAP_LAND is the pad under the witness arc, not the only
  survivable one; letters aim NEAREST not best (player's call, like THPS);
  label rounds to metres.
- Pin family NOW: searched 33594/t2894, witness 19530/t1035; plantc 3806 the
  strongest commit; QP close banks 4136 under spell #2. Razor: spell #1's ×2
  window covers the bowl MEGA by 3 ticks — honesty pins it as measured.

## Merge state

PR #4453 squash-merged as **093f56a** via `scripts/forge-merge.sh`;
mergeclean done (remote branch gone, lane re-detached). Prod PROVEN: live
chunk `GrindCity-C-eUshzG.js` carries "IT FINDS YOUR LANDING" (+ slice 56's
"HUNTS YOUR NEXT LETTER"). Issue #3941 stays open (flagship ladder).
STATE committed to main — a game-code slice merged this session, step 9
allows it.

## Parallel lanes

- Slot b: last seen shipping #4443 (cam polish round 3); idle at my session end.
- QA: #3964 (grind-city polish) CLOSED/shipped; nothing else observed live
  this session.

## Open questions

- #4444, #4218, #4264 — AWAITING, links only per #605; the warden sweep takes
  defaults past their deadlines.

## Harness notes for the next session

- **Chip lit opacity is '0.9', not '1'** (`index.jsx` sets `el.style.opacity
  = '0.9'` live) — a DOM probe testing `=== '1'` sees a dark chip. Parse the
  float. (Cost one probe round.)
- Attract grammar (slice 56, still true): sim HUD DOM mounts only when
  screen==='play'; SPACE starts; ArrowRight/Left cycle attract MODES.
- Reusable live-probe pattern: `/tmp/forge/arrowlip-probe.mjs` (harness.mjs
  launch + localStorage.clear + reload + Space + rAF sampler + independent
  recomputation from park.js tables). 4/4 green at 1280×720; `Report` has
  `check/info/exit` — no `done()`.
- Mutant `fliplane` catches with **2 red** (hand-over + monotonicity both
  encode the corridor law) — intentional overlap; the RULES loop only needs
  caught.
- grindcheck clean ≈60–90 s; grindhold 6/6 ≈90 s; one mutant run same as a
  full run (script re-runs planted).
- Prod proof path: /retrogames/ index → entry `index-DK81Wr8X.js` → grep
  `./GrindCity-*.js` chunk → grep marker string in chunk. Use `curl -L`
  (assets answer 308 without it).
