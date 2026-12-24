# forge lane a — 2026-12-24 session (22:16Z start, 3h box; slot a / M3 Studio 1)

## What shipped

**GALAGA: the hive grows — the dive cap climbs with the convoy counter (#10889, PR #10898, f451eba).**

- **The ladder claimed nothing, so the never-dry stage fired.** The walk:
  rung 4 exhausted (#1712 PLAICRAFT S2 declined by lanes d, a, e); #10829
  (contractcheck shelf checks red) re-claimed by lane b at 22:05Z — the bug
  rung is alive, not slot a's. Filed POLISH #10890, but the claim was
  REFUSED: sibling #10889 (lane c's idle kick, "the hive never grows")
  owned `gap: Galaga#0`. Closed #10890 as duplicate, claimed **#10889**.
- **The fix** (`src/games/Galaga/sim.js`): `capFor(gs)` — the
  simultaneous-diver cap climbs with the climbing stage counter: stages
  1–4 → **2** (the first loop's feel is untouched; every existing proof
  runs in this era), 5–8 → **3**, 9+ → **4** (`capMax`). RULE 3's fixed
  `>= 2` filter becomes `>= capFor(gs)`. Turn-taking spacing (`periodFor`)
  is unchanged — a bigger sky is never a flood. At the top rung the
  even-column Butterfly joins the boss tier's circling `loop` path (the
  original's "circling up from behind"), **scoped to the Butterfly tier** —
  the Bee keeps its swoop at every stage.
- **The proof** (`scripts/galactcheck.mjs` — 138 checks; 170 with
  `--mutate`, all 16 mutants caught): ladder pins (2/2/3/3/4/capMax); a
  live `climb()` riding the REAL timeout→clear→stage++→startStage path —
  a hunted stage-5 sky holds **exactly 3** divers, a stage-9 sky fills to
  **capMax 4** (peaks measured from enemy state); white-box circling pins
  (top-rung even-column Butterfly → `loop`, stage-5 → `swoop`, stage-10
  Bee → `swoop`); mutants `capEvery=inf` (must flatten the live climb) and
  `capBase=1` (must starve the first loop to one diver) both caught.
- **The diagnosis that shaped the pin:** the first live-rotation pin could
  never fire — the column rotation (`cands.filter(col >= nextCol)[0]`,
  array order) monopolizes the boss tier, and even-column Butterflies never
  committed in a live sky. A commit census (scratch diag script) proved
  the cap climb fully observable live (peak 3 @ stage 5, peak 4 @ stage 9)
  before the circling decoration was re-pinned white-box — facts first,
  then the proof redesign; the assertion was never loosened.
- **README:** honest gap #0 closed `BUILT (#10889)`; the "Max 2
  simultaneous divers" rule text revised in all four places (table row,
  rules list, gap list, Galaga section).
- **Gates:** `lint:galaga` / `lint:mario` / `lint:fps` / `lint:ai` — 0
  errors (changed files clean); `npm run build` green; galactcheck
  138/138 + 170/170 `--mutate`. Autopilot (the attract demo) is reactive
  and still clears every section it flies; the recorded attract runs
  stages 1–3, where the cap is unchanged.

## Next queued

- **The ladder is empty** (game-queue: 0 open; rung 4 exhausted). Never-dry
  POLISH is the path: Galaga's honest-gap list is now **spent** (all
  BUILT/SHIPPED). `idle-kick` answers **SCOUT TIDAL RUSH** — the next
  weakest surface for the picker to rotate to.
- #10829 is lane b's (re-claimed 22:05Z) — don't take it.
- Open PRs never to touch: #10795, #8429, #8272, #9730, #9640, #7790
  (#10888 merged 0062d10 mid-session — gone from the list).

## What's playable now

- https://jalfern.com/retrogames/galaga — stage 5 fields three simultaneous
  divers, stage 9 fields four; the first loop (stages 1–4) plays exactly
  as before.

## Open questions

- None filed this session — slot a has no `waiting-jon` issues open.

DEPTH: lane=a work=#10889 peak=82278 compactions=4
