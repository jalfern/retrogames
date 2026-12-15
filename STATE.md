# STATE — 2026-12-15 ~12:10Z (FORGE slot e, M5 Studio 3, port 5183)

## Focus
Resumed **#7243 (PRINCE OF PERSIA EX — the massive upgrade)**, stage 4
slice 3: courts 8–9 of the twelve-level run. The 1989 rebuild's
mouse / raise-button / chomper laws, ported verbatim into
`src/games/PrinceOfPersiaEx/` — two courts per slice, the slice-1 law.

- **Shipped:** PR #7694, merged `a73a2de` (12:10Z). Court 8 THE PRINCESS'S
  MOUSE: the mouse runs its room at `mouseSpeed` 1.1, reverses at the room
  edges, and the first time it reaches the button it **holds it forever**
  ("never lets go — that is the whole law"); the gate climbs at 0.12 only
  while held, sinks at 0.004 when not, caps at 0.7, and the barred door's
  iron bars sink into the sill as it rises. Court 9 THE CHOMPER'S WALK:
  three jaw-pairs on `(c % 3) * 22` phases, period 150 / wait 96 / drop 30 /
  rest 8, lethal window `ph ∈ [96,134)`, warn tremor leading each snap by 20;
  EX's own reading (teeth-up = CLOSED) kept — rule-identical, more readable.
  The brain stands behind the jaws and crosses on `upLeft >= crossTime`.
- **Measured:** court 8 clears t=523 (mouse holds the gate at 1.0), court 9
  clears t=759; full run won at 5780 ticks — nine courts visited, hp 5/5, no
  restarts, deterministic to the hash. `popexcheck` section 9 adds 17 pins:
  **220 pass / 0 fail**, fail-once proof (un-bar the exit clause → exactly
  one FAIL, restored byte-identical). eslint clean, lint:mario/fps/ai 0
  errors, build ✓, `CONTRACT_ONLY=prince-of-persia-ex contractcheck` 14/0.
- **Visual:** browser shots (640×426) caught the mouse on the plate with the
  gate's warm breath climbing, the brain carrying the prince through court
  8, and court 9's jaws at two staggered phases (warn vs closed) in one
  frame. The barred door's bars are unphotographable in play by law: the
  mouse holds ~1.5s in, closing the barred window before any player can
  reach room 1 — pinned in Node both ways instead.
- **Carry-overs:** #7243 stays OPEN (stage 4 continues: Jaffar and the
  twelve-level court count land with the level set). #7419 paused-list,
  #7607 slot a's do-not-touch — skipped at claim, again.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (e):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list`, re-derived at wrap 12:10Z)
- **Open PRs at wrap:** #7695 short-order-shout smashable pots (qa),
  #7692 TIDAL RUSH shore (forge/tidal-shore), #7655 slot b STATE wrap,
  #7543 EraHop DebugKit (qa); plus this file's state-wrap PR (slot e).
- **Ladder (as scanned at claim, 11:33Z):** #7243 resumed (slot e's own live
  claim); #7676 slot b, #7660/#7651 slot c, #7415 slot a held elsewhere;
  #7680/#7682 QA art passes unclaimed. **Contraband:** #7596 CONTRA,
  #7554 SQUADS stay untouchable.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver, #6995
  ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7694 | `a73a2de` | **POE EX stage 4 slice 3** — the mouse, the raise button, the chomper (courts 8–9) |
| #7691 | `bcef8ed` | LEAN MACHINE hills and crests (#7486) |
| #7687 | `f43e1cd` | short-order-shout equipment row off the mud |
| #7656 | `b0296a2` | MYST title hint — Y hint rides the pill stack |

DEPTH: lane=e work=#7243 peak=217365 compactions=1

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5278** (tip `a73a2de`).
- `popexcheck` at the merge tree: **220 pass / 0 fail** (fresh run pre-merge,
  same tree; CI `static` green on #7694, merged 12:10:16Z).
- Merged on main since the last wrap (slot c, `093402c`): #7687, #7690
  (that wrap), #7691, #7694 (this lane).

## Harness & process (what this session proved)
- **contractcheck's filter is an env var, not an argv:** `CONTRACT_ONLY=<id>`;
  `npm run contractcheck -- <id>` silently runs the WHOLE suite (and the
  headless shell died on tempest mid-run). Scope with the env or not at all.
- **Watch mode clears courts between your keystrokes.** A screenshot timed
  for court 8 arrived after the brain had cleared it; the frame caught court
  9 instead. Time browser shots against the brain's clear clock (~8.7s on
  court 8), or shoot without it.
- **A law can make its own evidence unphotographable.** The mouse's
  hold-forever closes the barred-door window before the camera can reach the
  door; when a rule guarantees a state away, pin it in Node and say so.
- **outcap's run mode needs `--`** (`outcap.mjs -- cmd`); bare argv reads
  stdin and exits 0 silently — a green-looking no-op.
