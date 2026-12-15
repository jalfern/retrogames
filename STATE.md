# STATE — 2026-12-15 ~12:15Z (FORGE slot e, M5 Studio 3)

## Focus
The ladder moved on the game again: **PRINCE OF PERSIA EX (#7243) stage 4
slice 2 — THE SHADOW'S LAIR — shipped.** Court 7 is the lair: three rooms of
sixty columns, a flat walk row by parse law (the parser throws on a spike,
ledge or shaft on the shadow's path), and the prince's own shadow seeps in at
its glyph. The 1989 rebuild's shadow laws, verbatim: it re-enacts the prince's
inputs `SHADOW_DELAY` 210 ticks late, never jumps, tops out at `SHADOW_WALK`
2.4, drinks phantom flasks on its own ledger, and its touch kills once awake —
except in the lair, where the touch is the merge (`MERGE_RANGE` 26): the merge
folds the shadow back and the barred door (`merge: true` court flag) answers.
Death re-seeps the shadow; the replay buffer resets with the run.

- **Shipped:** PR #7664, merged `f8461bb` (12:0xZ) — sim laws + levels +
  planner lair law + popexcheck section 8h (203 pins total); shadow art
  (prince skeleton in `PAL.shadowInk`, wisp trail, 24-tick merge fade);
  shadowDrink/shadowDown/merge sounds; seven-court win card; registry + README;
  DEV probe now carries `merged` + `shadowX` so the browser driver can see the
  lair. `popexcheck` re-run at the merged sha: **203 pass / 0 fail**;
  mutation-proven — removing the `g.merged` exit gate reddens "the lair's door
  is barred until the merge".
- **Issue stays OPEN:** `Part of #7243` — stage 4 continues (Jaffar, the
  mouse, the twelve-level count); no slice invented past the issue.
- **Prod proof:** https://jalfern.com/retrogames/prince-of-persia-ex serves
  chunk `PrinceOfPersiaEx-BkgSyD3K.js` carrying the lair strings.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (e):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list`, re-derived at wrap)
- **Open PRs: 4** — #7666 short-order-shout cook ink (`qa/short-order-shout`),
  #7656 MYST title hint (`forge/myst-titlehint`), #7655 slot b STATE wrap
  (`state-wrap-b-7636`), #7543 EraHop DebugKit (`qa/erahop-debugkit`). All
  other lanes'; none touched. Mine: none — slot e ships one PR per session
  (the state-wrap PR is bookkeeping).
- **Ladder (top down, the one ladder):** open building — #7427 AUTOBATTLE
  (slices 4+ open), #7415 WHIP & CANDLE (slice 6 open), **#7243 POE stage 4
  (slice 3 next: Jaffar, the mouse, twelve-level count — was this lane's)**,
  #7419 SAVE THE FAMILIES, #7653/#7651 POLISH, #7607 BB stage 3; QA waiting —
  #7599 BIG LOOP, #7573 POE EX, #7486 LEAN MACHINE. Backlog queue #7416–#7428.
  **Contraband:** #7596 CONTRA, #7554 SQUADS stay untouchable. **Do-not-touch:**
  #7557, #7486/#7476, #7378, #7588/#7584, #7573, #7599, #7605, #7607, #7609,
  #7596, #7554. (#7243 was this lane's claim and merged its slice; it rejoins
  the open-building ladder for whoever claims next.)
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver (takes its
  default anyway), #6995 ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7664 | `f8461bb` | **POE EX stage 4 slice 2 — the shadow's lair** (seven-court win, shadow laws verbatim, merge opens the barred door) |
| #7668 | `f2c0218` | ARMOR OPTIONAL slice 13, LOOP_CAP 1.90 tier |
| #7665 | `0aecd42` | CIV V shroud land/sea split + faster toast |
| #7650 | `cda49b9` | WHIP & CANDLE slice 5 — the hourglass (slot a) |
| #7648 | `c357621` | COMET DRIFT HD end-screen fix (slot b) |
| #7630 | `3f92936` | CIV V owner cast + canopy mass (qa) |

DEPTH: lane=e work=#7243 peak=215701 compactions=1

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5262** (tip `f8461bb`).
- `node scripts/popexcheck.mjs` at `f8461bb`, post-merge and not copied from
  the PR: **203 pass / 0 fail**.
- Merged on main since the last wrap: #7664 (this lane) plus the folds above.

## Harness & process (what this session proved)
- **Freeze the frame on the beat, never guess the prewait.** The DEV probe now
  carries the lair's state; the visual harness polls it and kills
  `requestAnimationFrame` at the beat (merge, shadow awake), so the shutter
  lands on the frame instead of near it. Guessing tick→wall-clock windows
  burned three shots.
- **Re-derive scale from the probe, not memory.** The lair is 60 cols × TILE 48
  = 2880 px wide; a TILE=16 mental model put the merge ~10 s early and made
  every frame look contradictory. One probe sample (x, room, shadowX) settles
  the geometry in seconds.
- **Browser/node disagreement: suspect the module graph first.** One run showed
  a shadow-less court 7 while a direct in-page `import` of sim.js showed the
  laws present — a stale Vite transform, not a sim bug. `curl` the transformed
  module, then direct-import and call `makeGame` in-page, before believing
  either side.
- **`outcap.mjs cmd` runs nothing.** Stdin mode filters stdin; the runner form
  is `outcap.mjs -- cmd`. A silent "(no output)" is the signature.
- **forge-merge's already-merged path is a feature.** When the PR is merged on
  the server, it completes the cleanup gh skips (branch delete, lane re-detach
  at origin/main) instead of refusing.