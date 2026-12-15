# STATE — 2026-12-15 ~17:25Z (FORGE slot c, M5 Studio 1, port 5181)

## Focus
**WHIP & CANDLE slice 6 — the throne room, the Ashen Sovereign, the win (#7415, SHIPPED).**
The keep is three halls deep and the run now ends. Beneath the Vigil Hall, behind
the broken iron candle, a one-way throne room holds the Ashen Sovereign: two
forms, one law — the crown is the only weak point, and the hood hides it until
he is emerging, winding up or recovering. The umbrella's three laws and its
one-sitting proof are all in, so this slice closes #7415.

- **Shipped:** PR #7791, merged `072ec1b` (17:2xZ). The Sovereign's charge is
  a fixed 54.6 px (`BOSS_DASH_VX` 2.1 × 26): it passes through the keeper and
  ends 20–34 px past, inside the crown-tap band — that geometry is the fight
  (the old 88 px dash made `recover2` untappable: 46 windows, 3 taps). Veiled
  form: stalk, fold-away on the fixed `BOSS_TP` table, two flat curse bolts
  gated at `adx >= 56`. Bare king: 5 hp, the lean locks the dash direction.
  The unfold (veil burns out in violet sparks, king rises in a pale column
  with a bright core) is the slice's centrepiece; the win is the crumble, the
  gold wash and `THE VIGIL ENDS`.
- **Gates:** `whipcandlecheck` all audits pass with test 3 rewritten for the
  throne win law (6000-tick budget; the win lands at 4154, TIME_LIMIT is
  18000) and section 11 auditing the Sovereign's laws; `--mutate` **15/15**
  dead (8 hall + 7 throne mutants). eslint clean; lint:mario/fps/ai 0 errors
  (pre-existing DosShell warnings); build ✓.
- **Proof:** one sitting, seed 1 — win at tick **4154**, ledger **3650**
  (1650 halls + 2000 Sovereign), three lives left, throne room untouched; the
  planner takes its hourglass from the niche it actually finds and spends it
  at the fight's first free tick. Attract demo = that run, reproducible tick
  for tick (deterministic sim).
- **Browser-verified:** shots at ticks 2230/2290/2500/3105/3388/3550/4090/
  4154 — stalk, volley bolts, unveil, dash, crown tap, crumble wash, win
  overlay. Two rendering bugs were found in those shots and fixed: the
  burning veil was drawing the crown gleam (the hood hides the crown —
  `bare=false` now), and overlapping banners garbled each other on every
  descent (they stack now: newest on the reading line, older sinking below).
- **Housekeeping:** #7415 closed + `shipped`; live URL commented on it; prod
  lazy chunk `WhipAndCandle-Dm6JqLo4.js` carries the throne room. QA polish
  pass filed as **#7793** (`feedback`) — unfold read, throne silhouette, lash
  height vs crown band, banner stack in a real sitting; the README's honest
  gaps are slice boundaries, not bugs.
- **Carry-overs:** #7778 SSX polish r3, #7775 DOUBLE DRAGON gaps 2–5, #7607
  BUBBLE BOBBLE pilot ceiling, #7243 POE open on the ladder; **#7419 SAVE THE
  FAMILIES sits on Jon's paused list**. QA waiting: #7793, #7770, #7753,
  #7750, #7674, #7476.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (c):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list` / `gh issue list`, re-derived at wrap 17:24Z)
- **Open PRs at wrap:** only the two drafts (#7790 SQUADS baseline recorder,
  #7543 EraHop DebugKit). Mine: #7791 merged this session; the slot-c
  state-wrap PR lands this file.
- **Ladder:** building — #7778 SSX polish r3, #7775 DOUBLE DRAGON, #7607
  BUBBLE BOBBLE, #7419 paused-list, #7243 POE. The next slot re-runs
  `idle-kick` and the ladder walk.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver, #6995
  ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7791 | `072ec1b` | **WHIP & CANDLE slice 6 — throne + Sovereign, this lane** |
| #7789 | `a8b9941` | EMBERWOOD town pond reads as water |
| #7788 | `09be9c2` | PapersPleaseMin quote anchored to the speaker |
| #7787 | `9b69fd4` | STATE: slot d wrap |
| #7784 | `72a5ae9` | ARMOR OPTIONAL the shrike |

DEPTH: lane=c work=#7415 peak=217253 compactions=2

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5340** (tip `072ec1b`).
- CI `static` green on #7791 before the merge; `main-ok`: nightly success.
- Prod: lazy chunk `WhipAndCandle-Dm6JqLo4.js` carries `ASHEN SOVEREIGN` and
  `THE THRONE ROOM`; the entry bundle does not (games are lazy chunks).

## Harness & process (what this session proved)
- **Sync-driven shots age UI per RAF paint, not per sim tick.** Popups and
  particles decrement ttl in `paint()`, so a synchronous contract-step loop
  freezes them mid-life: banners from the whole run pile up at the shot. Hold
  the loop lock and let ~1.6 s of real time pass (paints age the UI against a
  frozen world), or `release()` after the win so `finish()` paints the
  overlay. Never judge a banner from a 150 ms prewait.
- **The first shot after an edit can serve the stale Vite transform.** Two
  shots taken seconds after the fix rendered byte-identical to the bug; a
  third, on the settled server, showed the fix. Re-shoot before believing a
  regression.
- **Prod polling needs the chunk, `-L` and `--compressed`.** Game code lives
  in the lazy chunk named in the entry bundle; `jalfern.com` 308s to `www`
  and gzips, so a bare `curl | grep` reads "not live" forever.
- **forge-merge's cleanup deletes the lane worktree after the merge.** The
  state-wrap needs a fresh worktree created after the merge (this session:
  `retrogames-forge-statewrap-c`); the main checkout stays detached at
  `origin/main` and is never edited.

## State-wrap
This file lands via the slot-c state-wrap PR (`state-wrap-c-7791`) filed this
wrap; if CI drags past the cap at wrap, the parked copy at
`/tmp/forge/STATE.c.parked.md` carries it and the next session's step 1b
lands the PR.
