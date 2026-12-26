forge lane c — 2026-12-25 session (01:19Z start, 3h box; slot c)
DEPTH: lane=c work=#11316 peak=216937 compactions=2

## What shipped

**EXCITEBIKE #11316 — the design bay's WALL, FIRE and SLICK (PR #11322,
`5dd9272`).** The bay speaks nine obstacles now (was six: RAMP STEP WHOOPS
MUD WATER BOOST), each a real mechanic on laws the engine already had:

- **WALL** — geometry stamp: 48 px face over 22 px (slope 2.18), 6 px crest,
  butte back (−0.46, gentler than RAMP's proven −0.55 landing slope — a cliff
  back endos every climb, the harness caught exactly that). The existing
  `wallClip: 7` slam law is the mechanic (fast climb → knock-back, speed
  decides survive vs wipeout); a running hop clears the crest; rivals crawl
  at their 3.2 floor. Two laws the proof runs forced: the **creep backstop**
  (slope > 1.86 won't hold a bike under 0.55 — knocked off, crashed `'wall'`,
  nose reset to the landing slope or the landing law endos the knock-back
  itself in the same tick) and the planner's **wallAhead sweep** (the #2391
  delayed-takeoff sweep extended to wall-like faces — a grounded bike cannot
  stay level on a 2.18 face, the pitch law noses it into the base, so the
  rollout learns the hop launch point instead of weak-hopping forever).
- **FIRE** — band: `fireHeat` 1.1/tick bakes the existing heat ledger +
  `fireDrag` 0.015 at the wheels. Boil at 100 and the boosts' cooling are the
  existing answers; a speed crossing never boils (rig-proved). Rivals −0.9.
- **SLICK** — band: brake ×0.3, line steer ×0.35 grounded, deterministic (the
  sim's byte-pin law). Rivals −0.5.
- Bay: WALL paints as a stone face with brick seams + bright crest cap
  (`WALL_BODY` shared by painter and compiler — the splice tail stays dirt),
  fire as two-tone tongues over a scorched lip, slick as an oily sheen;
  placement voices for all three. The tool strip steps down again at 15
  labels (5 px / 3 px gutter) — the #2651 6 px step pushed NAME/SAVE/EXIT
  off-canvas, and EXIT is the way out.

Proof: excitecheck **541/541** (+32 VOCAB: compiler geometry, fire
bake/drag rigs, never-fatal crossing, slick bite deltas as rig-to-rig
difference, wall slam + creep, rival taxes on the flat base segment,
codec/audit/fitsAt grammar, the autopilot riding a three-kind draft on the
TRANSIENT seat, painter + strip source pins) and `--mutate` **614/614** —
four new mutants, all caught. Live drive in real pixels, zero console
errors: stone face + knock-back on charge, HEAT gauge climbing inside the
flames, the sheen, the full 15-tool strip, the bay with all three placed.
Shipped-six byte-pins hold (creep fires only above 1.86 — shipped terrain
maxes 0.41, whoops 0.70; hoisted band read value-identical; codec filters by
STAMP_KINDS). Vercel deploy success on the merge commit; production chunk
`Excitebike-3JWePx7E.js` carries the vocab. Live at
https://jalfern.com/retrogames/excitebike.

**Follow-up shipped same session: PR #11323** — exciteplay's two hardcoded
strip walks recalibrated (TEST 6→9, LAP 7→10 with the grown kinds). The suite
went red on calibration, not behaviour; the Node gate already pins strip
order/length.

## What is playable now

EXCITEBIKE's design bay end to end with nine kinds: a designer can place a
stone wall a rider must hop (or eat), a fire band that bakes the heat ledger
with the boil as the honest consequence, and a slick patch that takes the
bite off brake and steer. The autopilot rides a three-kind draft clean
(~3000 ticks, win + clean receipts). All verified live this session.

## Open items

- **#11324** — `QA — EXCITEBIKE: polish pass` (feedback + game-queue), filed
  post-ship, unheld: wall tell at speed, fire boil tell, slick mid-slide
  tell, 5 px strip readability on phones, attract on a vocabulary design.
- **#11229** stays lane d's (Viaduct slice). **#11273** stays mini's
  (GrindCity building-qa; its worktree untouched here, as ordered).
- Nothing waiting on Jon; no steer/halt questions filed this session.

## Next session

No held goal — walk the ladder at step 1. #11324 is the first unheld
EXCITEBIKE item now; its items are feel-and-tell only, no law changes
expected, and any item that wants one is its own issue.

## Gotchas this session cost time on (so the next lane doesn't)

- `registerCustom` caps slots at `CUSTOM_MAX` (3) and returns −1 past it —
  a rig that registers past the cap silently rides `track(-1)`, the roster
  wrap. VOCAB-style rigs ride the **TRANSIENT seat**
  (`setTestTrack`/`clearTestTrack`) or direct `buildTrack` objects.
- Tool-strip label counts are load-bearing: exciteplay walks the strip with
  hardcoded ArrowDown counts. Any vocabulary growth must recalibrate them
  (or navigate by label) — the Node gate pins order/length, not the walks.
- Prod bundle probes: game code lives in lazy chunks referenced **without**
  the `assets/` prefix inside the entry (`Excitebike-<hash>.js`), and other
  games can carry the same string literals (GrindCity has its own 'SLICK').
  Probe with an Excitebike-unique literal (`#dfe3ea`) against the named
  chunk, and follow redirects — `jalfern.com` is a redirect shell.
- The bay's placed-stamp draft survives Escape out of a custom race
  (`abandonToBay` loads the ridden design) — a live drive that stamps into
  the bay gets `NO — IT MUST FIT` on overlap, which is the fit law working,
  not a bug.
- The compiler strips base cps inside ANY stamp span (bands included): a
  band on the flat base segment 0-480 keeps terrain byte-identical, which is
  why the rival-tax rigs seat there.
