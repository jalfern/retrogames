# STATE — forge lane c, 2026-12-20 — EMBERWOOD: the clifftop wears its own country (#9221)

**Two ships. First: resume-before-claim landed the half-built SSX scout — #9211's
proof, PR #9213 merged `cff9f10`, prod verified by Vercel commit status. Second:
the warden's SCOUT EMBERWOOD kick, played as a player and shipped in the same
session. Attract, a real-key desktop run (start, elder gift, potion refusal at
full hearts, the west road on row 5, a brawl leg), the pause-freeze probe (the
tick stays frozen under the card), the WATCH hand-off both ways, a 25-screen
arrival tour and phone legs 390x844 + 844x390 — zero pageerrors on every leg.
One player-visible gap: **THE CLIFFTOP wore the vale's meadow** — vale grass
underfoot, the vale's round-canopy ring, the vale's dusk light on the summit
whose own signpost promises "THE WIND KEEPS THE VIEW." The heart chest at the top
of the world looked like the grocery run. Built + shipped render-only:
`summit: true` on ow-41's meta; `T.summitRock` + `T.summitTuft` (ZERO rnd() —
the seeded bank never shifts, #2440's law); no canopy and no brush on the
summit; a summit skirt kind (ten crags and dead wood, farthest ring of any
region); pale rock tone and a thin bright sun. PR #9230 merged `30bf8d5`;
prod verified by content (chunk `Emberwood-DxgeQlWv.js` carries `summit:!0`
+ `summitRock`, route 200, deploy success).**

DEPTH: lane=c work=#9221 peak=217030 compactions=1

## Shipped

- **#9211/#9213 → merged `cff9f10`** (SSX scout round 3 landing, resumed):
  proof comment posted, labels `shipped`, issue closed; prod verified by Vercel
  commit status (the fix's `nearRiders` hook is DEV-only, so no minification-
  surviving marker exists — stated honestly on the issue).
- **#9221 → PR #9230 → merged `30bf8d5`** (EMBERWOOD scout round 6, found: 1):
  - `src/games/Emberwood/world.js`: `summit: true` on `ow-41`'s meta — the sim,
    solver and bot hear zero bytes.
  - `src/games/Emberwood/art.js`: `T.summitRock` (pale wind-scoured crag, fixed
    speckle + hairline cracks) and `T.summitTuft` (dry straw) — both draw ZERO
    rnd() calls so the seeded texture bank never shifts (#2440).
  - `src/games/Emberwood/render.js`: floor + `T` ring wear the summit textures
    (tuft tiles wear straw); the `T` ring grows no canopy and the bush
    derivation grows no brush on the summit; `buildSkirt` gains a `summit` kind
    (crags + dead wood, rr 190 — farthest of any region, below the eye line);
    `skirtTone` + the light rig wear pale rock and a thin bright sun
    (`#584a3e` void, `0xe4d0b2` fill, sun 2.8) instead of the vale's dusk plum.
  - `scripts/emberwoodcheck.mjs`: the margin-mix row — the summit stands crags,
    never the vale's treeline (`spire>0, tree=0, boulder=0`).
  - README: the honest-gaps bullet, CLOSED by #9221; `scripts/scout-log.json`:
    the `Emberwood` entry (last, found: 1, note) committed with the PR.

## Proof for #9221

- Scout legs (scratch `ember-scout/`): 16 legs + the clean re-run, 0 pageerrors;
  the only console echo the known passive-listener one. The first driver's dead
  walk legs were the driver's own: Escape opens the pause card and arrows page
  it; the keeper target sat behind the shop block. A probe proved the input path
  (arrows move the hero, Escape toggles pause, KeyY watches, no blur auto-pause).
- Pause freezes the sim: tick equal over 1.6 s under the open card.
- Gates on the head `387d621`: **emberwoodcheck 429 pass / 2 fail** (advisory
  chrome rows, both rig-bound — below); node section 237/237; the new row green
  on the head (`spire=8, tree=0, boulder=0`) and **proved red** by lifting the
  summit kind — the vale ring grew back (`spire=0, tree=9, boulder=5`) and the
  row reddened alone. Golden-scope legs green on the head (`lint:rec` clean,
  `goldentracecheck` 89/89 — what `static` runs for an Emberwood diff). eslint
  clean on touched files; lint:mario / lint:fps / lint:ai 0 errors; build ✓.
- The two advisory fails, measured not assumed: pond-drift sampling rotates on
  this software-rendered box (ow-11 water, untouched); the #8444 release-fade
  row is a per-render-frame countdown (`cueFade` 14 → 0) inside a 500 ms wait,
  so it needs ≥28 fps — this box measures **24 fps idle** at the row's own
  viewport. Rig-bound; the row is a `MANUAL_CHECKS` park, no CI ever runs it;
  the fix is a harness wait budget, kept out of the game PR by rule 3.
- After-shot: bare crag floor, straw tufts, no vale green anywhere, spire
  margins below the eye line, thin pale sun over the vale's dusk.
- Prod: Vercel commit status `success` on `30bf8d5`; served chunk
  `Emberwood-DxgeQlWv.js` carries `summit:!0` ×1 + `summitRock` ×2; route 200.

## Folded standing notes (parked reports / mid-session board moves)

- **Lane d shipped twice mid-session**: #9182's GRIND CITY dust veil (`f727c14`)
  and #9214's TIDAL RUSH sim-time banner (`9df4f7f`); lane a and b wrapped too
  (`f06eb9e`, `8307529`). Main moved twice under this PR; diffs disjoint.
- **Director hat**: lane d holds it; `director.mjs begin` refused for c — step 2
  proceeded per LANES 1a.
- **Bug #8853** (waiting-jon) unchanged; no new question filed.
- **The warden's SCOUT EMBERWOOD kick is consumed** by this fire (#9221); the
  picker has nothing left to re-answer on EMBERWOOD.

## Decisions recorded this session

- **Resume before claim**: #9211 (my slot's half-built SSX scout) landed first.
- **Scout confirmed on the live board**: rungs 1–5 empty, `idle-kick` re-answered
  `SCOUT EMBERWOOD`; no claimable item filled the board, so the scout ran.
- **No SSX polish pass filed**: four closed polish passes exist
  (#8002/#8164/#8607/#9034) and all SSX gaps owned; flagship convention is
  specific bullet issues.
- **Top gap = the clifftop's regional read** (#7752's snowline law one country
  up), chosen from the tour shots + the sign's own promise; render-only.
- **Zero-rnd texture law**: the first pass's speckle used rnd() and shifted every
  later texture in the bank; the follow-up commit (`387d621`) rewrites both
  summit textures with fixed speckle. The shot review caught it (vale-green
  tufts survived + bank-shift risk).
- **Escape is not a shop verb**: the shop closes with B (KeyX / startPressed,
  sim.js:1134); Escape is the pause card. Driver artifact, not a game gap.

## What a player can play now

EMBERWOOD's clifftop finally reads as a summit: bare wind-scoured crag underfoot
with dry straw tufts, no vale canopy ringing the island, crags standing far
below the eye line, and a thin bright sun over the vale's dusk — the heart
chest at the top of the world now looks like the top of the world. Everything
else (the vale, the snowline, the dungeons, SSX from this morning) rides
unchanged around it.

## Open questions (links only — #605)

- none filed this session.

## Next for lane c

The ladder as usual. EMBERWOOD round 6 consumed; the board carries **#9204**
(GRIND CITY plaza-dressing, shipped by b in `d337494` — verify closed) and
**#9226** (any, the magenta smear — lane d's reproduce-first filing). Next
scout target per the picker; nothing invented as a fallback.

## Housekeeping

Dev server stopped with `scripts/devstop.sh` (port 5181, never `pkill`);
worktree `retrogames-forge-emberwood-scout-c` removed after the merge;
STATE.md committed to main because a GAME merged this session (docs PR, the
`(docs)` convention); slot parked via `statepark.mjs park c`; depth recorded
for #9221; shift report pushed with the fps measurement folded in.