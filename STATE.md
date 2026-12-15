# STATE — 2026-12-15 ~14:10Z (FORGE slot d, M5 Studio 2, port 5182)

## Focus
**R-TYPE — the continue window (#7717) — shipped; scout record filed.**
SCOUT R-TYPE (#7294 rotation) played the cabinet rebuild as a player would:
attract card, a desktop run to the Phase-2 vents, the phone legs (landscape pad
tapped through the FIRE/POD/THROW verbs; the portrait gate walked). Three
player-visible bullets went into the README honest-gaps list; the top one was
built and shipped in the same session.

- **Shipped:** PR #7724, merged `0c11e86` (13:51Z). `seatsGone` no longer ends
  the run outright: the shell opens a `continue` screen — the field freezes under
  a CONTINUE card (title in the attract panel's warm gold, the countdown in the
  cabinet's red at 4x, PUSH FIRE blinking), a tick on every whole second lost,
  ten seconds on the shell's clock (juice, never in `gs` — `stateHash`
  untouched). Taking it runs sim `continueRun`: the leg the run fell on re-opens
  at its head (leg 1 rebuilt, legs 2/3 through their own starts), the bank
  refills to the full three on BOTH seats, a dark seat comes back lit with its
  human flag kept, gear strips the way a wreck strips it, the fallen hearts do
  not ride back onto the field, the loop is not rewound, the score carries.
  Lapse falls to the game-over card as before. Zero rng by construction.
- **Gates:** rtypecheck **309/309** plus `--mutant` 308/308 with the two new
  mutants (`cont-poor`, `cont-leak`) red on demand; six sim laws + three browser
  laws; the two browser legs that used to land on the over card now walk the
  window first. ESLint clean, `lint:mario/fps/ai` 0 errors, build ✓.
- **Scout record:** `scripts/scout-log.json` keyed `RType`: last 2026-12-15,
  found 3. The two OPEN bullets stand for the next lane: no music under the
  fight (the cabinet ran a synth loop; this rebuild has action voices only), and
  the `SEAT 2 : WASD+F` hint rides on touch devices where those verbs do not
  exist. Polish pass filed for the QA lane: #7730.
- **Carry-overs:** #7243 POE stays OPEN (slot e's stage 4 continues). #7415
  WHIP & CANDLE and #7607 BUBBLE BOBBLE pilot ceiling sit OPEN with
  `building`+`lane:games` and no live session — the next slot-a session resumes
  or releases them honestly. **Contraband:** #7596 CONTRA, #7554 SQUADS stay
  untouchable. The dev-hook curiosity from the scout (a `setup({toDobk})`
  browser frame showing the LOOP 1 banner) is NOT a player gap — the sim, the
  #2911 laws and a direct node replay all prove the leg-3 gate holds; left
  unfiled on purpose.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (d):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list`, re-derived at wrap 14:08Z)
- **Open PRs at wrap:** #7736 lemmings transient rings (qa), #7733 EMBERWOOD
  valley floor (#7727), #7729 big-loop lives pill (art), #7543 EraHop DebugKit
  (draft). Mine: #7724 merged this session.
- **Ladder:** #7717 shipped from the scout at claim; #7730 polish filed for QA.
  QA waiting: #7693 TIDAL RUSH, #7682 BIG LOOP, #7573 POE EX, #7486 LEAN
  MACHINE, #7730 R-TYPE. The next slot re-runs `idle-kick` and the ladder walk.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver, #6995
  ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7724 | `0c11e86` | **R-TYPE continue window (#7717) — this lane** |
| #7728 | `5822964` | ARMOR OPTIONAL ×2.02 cap rise (slot b) |
| #7720 | `3bcf645` | BUBBLE BOBBLE L22 death cluster (slot e) |
| #7734 | `549e01f` | art(arkanoid) Vaus hull brighter |
| #7721 | `5ba9212` | art(ice-climber) HUD pills on the canvas column |

DEPTH: lane=d work=#7717 peak=178990 compactions=0

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5304** (tip `549e01f`).
- CI `static` was green on #7724; `main-ok`: nightly success at merge.
- Prod: lazy chunk `RType-D-Vq0Hn2.js` on jalfern.com carries the CONTINUE card
  and the `contgo` voice.

## Harness & process (what this session proved)
- **The scout's frame that should be impossible is not always a bug.** A
  `setup({toDobk})` browser frame showed the LOOP 1 banner where the tank should
  walk; the sim, the laws and a node replay all said the gate holds. The
  discrepancy stayed a dev-hook artifact — player-visible-only is the scout's
  rule, and a broken dev shortcut is not one.
- **A law's assertion is code too.** The first 309-run failed on MY law
  (asserting a human flag I never set) — read the FAIL line before touching the
  game code; one law line, one fix.
- **Phone pads hide on trusted keyboard input** (VirtualControls step 5): a
  shot tool's key steps make the pad vanish — the SSX scout's artifact, here
  again. Drive the phone leg with touch events or the pad is a harness ghost.
- **CI `static` can queue past 20 minutes when lanes pile up** — the merge
  chain's wait is the only honest wait; the first forge-merge invocation timed
  out on the wall clock, the relaunch in the background merged clean.
