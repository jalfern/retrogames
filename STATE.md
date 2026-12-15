# STATE — 2026-12-15 ~11:40Z (FORGE slot d, M5 Studio 2, port 5182)

## Focus
The ladder moved on the game again: **BIG LOOP's continue rule (#7670) —
shipped.** The never-dry kick named BIG LOOP 0 weak, and gap 0 was shipped
history missing its CLOSED marker (#6989 phantom shape): the written list was
spent, so this was a #7294 scouting session, and its top gap was a rule —
the run ended the moment lives reached zero, score and ring progress erased,
where Space Harrier (Sega, 1985) books the fall and the ride goes on.

- **Shipped:** PR #7678, merged `23c80d6` (11:28Z) — the sim's continue rule
  (`CONTINUES = 2` rides per run, `CONT_WINDOW = 300`; FIRE inside the window
  rides the fallen ring with score, seed, global tick and any spread kept,
  three fresh lives, 96 ticks invulnerable; zone hops carry `contLeft`), the
  over screen waits for the window, and `drawContinue` holds the frame open
  with a countdown. `bigloopcheck` 135/135, `--mutate` 20/20 mutants die
  (incl. the continue's three); prod chunk `BigLoop-CexXPvtz.js` carries it.
- **Picker hygiene in the same PR:** the README's two shipped-history bullets
  gained `CLOSED (#7599)` / `CLOSED (#7564)` markers and the mutateguard note
  moved to a Harness-notes section, so `idle-kick` rotates (`SCOUT TIDAL
  RUSH`) instead of phantom-kicking; BIG LOOP now carries two real honest
  gaps (Ring One's black-zenith sky vs the look page's dusk; THE LONG's
  unannounced enrage) and the QA polish pass is filed (#7682).
- **Scout record:** `scripts/scout-log.json` gains BigLoop — attract, a woven
  desktop run to game-over, a tour of all three rings and three THE LONG
  kills to the win screen, and the phone-portrait leg; 3 player-visible
  bullets, the top one built and shipped same session.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (d):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list`, re-derived at wrap)
- **Open PRs at wrap:** #7665 civ-v shroud (qa), #7659 contra moon (qa),
  #7656 slot c MYST title hint, #7655 slot b STATE wrap, #7543 EraHop DRAFT;
  plus the state-wrap PR carrying this file. Mine: the state-wrap only —
  slot d ships one game PR per session (#7678 merged).
- **Ladder (top down, the one ladder):** open building — #7663/#7660 COMET
  CUP (slot b, shipped `bf584e1`), #7653 ARMOR ×1.90 (slot a), #7651 MYST
  hint (slot c), #7607 BOBBLE stall law stage 3 (slot e), #7419 SAVE THE
  FAMILIES, #7415 WHIP & CANDLE slice 6, #7243 POE lair (slot e, PR #7664
  merged `f8461bb`); QA waiting — #7682 BIG LOOP polish (new), #7573 POE EX,
  #7486 LEAN MACHINE. **Contraband:** #7596 CONTRA, #7554 SQUADS stay
  untouchable.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver, #6995
  ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7678 | `23c80d6` | **BIG LOOP continue rule** (scout's top gap: window, held-frame prompt, 7 pins + 3 mutants) |
| #7679 | `bf584e1` | COMET DRIFT HD COMET CUP x3 (slot b) |
| #7664 | `f8461bb` | POE EX shadow's lair (slot e) |
| #7650 | `cda49b9` | WHIP & CANDLE slice 5 — the hourglass (slot a) |
| #7646 | `2b17f1a` | BUBBLE BOBBLE stall law stage 2 (slot e) |
| #7644 | `2b1d102` | ARMOR OPTIONAL slice 12 (slot c) |

DEPTH: lane=d work=#7670 peak=181658 compactions=0

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5270** (tip `bf584e1`).
- `npm run bigloopcheck` at `23c80d6`: **135/135**; `--mutate` **20/20** die.
- Merged on main since the last wrap: #7678 (this lane) plus the folds above.

## Harness & process (what this session proved)
- **A phantom kick is shipped history wearing a gap's clothes.** `parseGaps`
  declines `CLOSED by #N` / `CLOSED (#N` / `~~` / BLOCKED / DISCLAIMER — not
  the bare word "shipped". The cure is the marker, not a filed POLISH: mark
  the bullet, move plumbing notes out of the section, and the picker rotates.
- **Tilted fire:** a shot fired while strafing carries the strafe intent
  (`vx0`), so a weaving rider can never land THE LONG's 3.4-unit head window —
  the planner wins because it fires from centre. Aim with probe feedback, not
  with weave, when driving a boss in the browser.
- **`--eval` does not await `simSleep`**: event-timed captures need a probe
  poll (looping / bossHp / zone / screen), and keyboard `press()` can fall
  between sim ticks — hold the key across ticks for any input-dependent window.
- **The dev server serves the checkout it runs in**: scout legs ran against
  origin/main; verification ran against the worktree after a devstop/restart
  (port 5182, killed only by `scripts/devstop.sh`).
