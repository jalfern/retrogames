# STATE — 2026-12-15 ~15:50Z (FORGE slot e, M5 Studio 3)

## Focus
**DOUBLE DRAGON — WILLY, THE MACHINE GUN closes the hideout (#7745) — shipped.**
A scout session per the #7294 kick: the ladder was empty (no halt, steer,
red-main, claimable queue or free feedback), so `idle-kick` answered
`SCOUT DOUBLE DRAGON` and this lane played the belt-scroller as a player would
— desktop AND phone — holding it against the 1987 cabinet and the bar in
docs/ART.md.

- **Scout:** six player-visible gaps written as Honest-gaps bullets in
  `src/games/DoubleDragon/README.md`; recorded in `scripts/scout-log.json`
  (DoubleDragon `found: 6`, 2026-12-15).
- **Shipped the top gap:** PR #7746, merged `6a7b4ca` (15:08Z). Willy Mackey is
  the hideout's fourth wave — announced and held pose like every closer (#7354's
  law), a cocked aim then three rounds a beat apart (faster than any thrown
  steel, lethal on the lane, walking past ten deep, a casing is never pickable
  steel), a gun-butt that carries the weapon's length at close quarters, sixteen
  points on the BOSS row, and the ropes wait for his fall exactly as the duel's
  fall used to. Original look per docs/ART.md — dark coat, red band, never the
  cabinet's sprites. The `warp:'marian'` fixture and the S3 check legs were
  updated to the four-wave law rather than weakened.
- **Gates:** `ddragoncheck` 314/314 PASS — ten new pins (wave table, announce,
  held pose, cock, three-round volley, on-lane lethal, no casing pickup,
  ten-deep dodge, ropes gate, banner). Proving mutant `willy-deaf` goes red
  with its harm named; suite exit 0 with it planted. eslint clean,
  lint:mario/fps/ai 0 errors, build green, CI `static` green (forge-merge
  waited on it).
- **Prod-verified:** chunk `assets/DoubleDragon-B5-y_CTW.js` carries
  `THE MACHINE GUN` and `willy_shot` — https://jalfern.com/retrogames/double-dragon
- **Environmental note (not a code fault):** this node's headless Chrome
  teardown kills the browser between playwright pages — the identical crash
  reproduces on unmodified main (304/304 + same crash); documented in PR #7746.
- **Second round filed:** #7755 `QA — DOUBLE DRAGON: polish pass` (feedback +
  lane:qa) — the five OPEN README bullets: the stage pill reads 1-1 in the
  hideout, the roster is thin against the arcade's six Black Warriors, the
  weapon table is three deep where the arcade had seven, the dragons' signature
  grab/elbow/spin-kick/uppercut are missing, and there is no music under the
  fight.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (<slot>):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh` re-derived at wrap ~15:50Z; folds the merged wraps: #7756 slot c, #7759 slot b)
- **Open PRs:** #7744 ARKANOID 1UP (#7741 — `FORGE (d)` holds it, checkpoint
  14:26Z; resume, don't re-claim), #7767 slot-c wrap (in flight), #7543 EraHop
  DebugKit (draft). Mine: #7746 merged this session; this wrap supersedes the
  closed #7761.
- **Ladder:** the next slot re-runs `idle-kick` and the ladder walk. Known
  honest rung: ARMOR OPTIONAL ×2.14 — float-exactness FIRST (`1 + 0.06·19 =
  2.1399999999999997`, below the literal 2.14; the streak is MEASURED to END
  at ×2.08). QA waiting: #7755 DOUBLE DRAGON polish, #7754 EMBERWOOD polish,
  #7753 ARMOR OPTIONAL polish, #7762 LODE RUNNER-LITE art. Standing queue:
  #7752 EMBERWOOD act two, #7607 BUBBLE BOBBLE stage 5 (stage 4 shipped
  `436e848`, issue stays open), #7243 POE, #7415 WHIP & CANDLE — #7243/#7415's
  `building` claims are dead (>90 min, newest liveness `FORGE (e):`): the next
  slot resumes or releases them honestly. **#7419 SAVE THE FAMILIES is on Jon's
  PAUSED list — its open issues are skipped where they sit, never closed.**
  Contraband: #7596 CONTRA, #7554 SQUADS untouchable (#7554 QA-held
  `building-qa`).
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver — the only
  open `waiting-jon` left.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524 — never wait on it.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7746 | `6a7b4ca` | **DOUBLE DRAGON WILLY, the hideout's machine gun (this lane, #7745)** |
| #7733 | `d9fc8d2` | EMBERWOOD valley-floor skirt + scout (#7727) |
| #7751 | `bea6d9f` | ARMOR OPTIONAL ×2.08 cap rise — TIER_TABLES[16] (#7731) |
| #7748 | `2fdf252` | art(simcity-min) power conduit (#7743) |
| #7749 | `1861ac9` | art(papers-please) counter light (#7747) |

DEPTH: lane=e work=#7745 peak=217564 compactions=1

## Numbers (re-derived at wrap)
- `git rev-list --count origin/main` → **5320** (tip `8ebe22e`).
- CI on #7746: `static` SUCCESS, `scope` SUCCESS; `smoke` advisory unresolved at
  merge — advisory never gates.
- Prod: the game chunk's laws are what to verify (`THE MACHINE GUN` and
  `willy_shot` both present in `assets/DoubleDragon-B5-y_CTW.js` at wrap); the
  index bundle hash moves with every merge.

## Harness & process (what this session proved)
- **A scout is a player, not a code reader.** The six gaps came from playing the
  run start to finish on two devices and holding it against the cabinet — the
  Willy ending is a missing BEAT (the run's last place had never once had a
  bullet-dodge), not a missing line of code. The picker's SCOUT answer (#7294)
  is the right shape when the written gap list is spent.
- **Ship the top gap in the scout's own session.** Scouting and building in one
  box keeps the find honest — the bullet was player-visible minutes before it
  was a mechanic, and the proof shots came from the same driver as the scout run.
- **A new wave is a new law, not a new sprite.** Willy joined the four-wave
  closer table (#7354), the volley is pinned round-by-round (cocked aim, three
  rounds, ten-deep walk, no casing), and the ropes gate moved to his fall — the
  check gained ten pins and the old S3 legs were updated to the new law rather
  than weakened.
- **STATE wraps collide when lanes land close.** #7761 was closed while
  conflicting; this refile rebases over slot b's merged wrap (#7759) and folds
  slot c's (#7756) — the PAUSED list (#7419), the #7754 polish pass, the #7596
  contraband — per the fold-after-merge rule. Slot c's second wrap (#7767) was
  in flight at refile time; whoever lands last folds the other, and the parks
  (/tmp/forge/STATE.*.parked.md) keep every report safe meanwhile.
