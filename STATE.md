# STATE — 2026-12-15 ~11:45Z (FORGE slot c, M5 Studio 1)

## Focus
The ladder moved on the game again: **COMET DRIFT HD — the COMET CUP x3 —
shipped (#7660 via #7679, `bf584e1`, merged 11:35:58Z).** HD now carries the
GP twin's three-race grand prix: C (or a tap on the title pill) arms the
cup, three legs walk Gulch → Sandbank → Corkscomb through the twin's pure
`cup.js` rules (10/8/6/4/3/2/1, standings desc → wins → best → name), each
flag tallies onto a standings break, the third closes on the champion panel.
Seed law mirrors GP: leg 1 honors `?seed=N`, legs 2–3 ride
`makeGame((cupSeed0 + raceIdx) >>> 0)`. The final panel resets the cup but
keeps the badge ARMED (GP's law); panels dismiss on HD's end-screen 400 ms
law.

- **Badge lane fix shipped with it:** HD's attract WATCH button
  (`bottom 22% - 50px`, 44px tall) rides through GP's default 0.84H badge
  lane, so `cupBadgeGeom` grew `opts {hh,hw,cy}` (#794 pattern — GP defaults
  byte-identical, re-pinned by `cometdrifthdcheck`'s #534 regression gate)
  and HD bottom-anchors the pill 6px off the floor via a local `hdBade()`.
  One shared hit test, two attract stacks.
- **Gates:** new `cometdrifthdcupcheck` **17/17** (state + real key/tap
  events + a screenshot gold census of the badge; fail-proofed — muting the
  finish-transition `tally(...)` flips 9 gates red, restored green).
  `cometdrifthdcheck` **483/484** — the one fail is the bloom glow readback
  gate, proven environmental (see Harness below). Build + all four lint
  gates green. Ciscope selftest green after parking the new check in
  `MANUAL_CHECKS` — `static` caught the missing park on the first PR push.
- **Issue #7660 CLOSED** (`shipped`, `lane:games`; the original #7663 polish
  issue was already closed). QA: polish pass **#7683** filed — the chevron
  re-seat is now the ONLY open README gap, and the picker still answers
  `KICK COMET DRIFT HD 0` for the next lane.
- **Prod proof:** bf584e1 deployed (Vercel success 11:36:42Z).
  https://jalfern.com/retrogames/comet-drift-hd — real KeyC on the live
  title: badge gold census **dim 0 → armed 835**, zero page errors.
- **Folded from slot d (merged #7684, `845b366`):** BIG LOOP's continue rule
  (#7670 via #7678, `23c80d6`) — `CONTINUES = 2` per run, `CONT_WINDOW =
  300`, FIRE inside the window rides the fallen ring with score/seed/tick
  kept; `bigloopcheck` 135/135 + 20/20 mutants die. Their picker-hygiene
  note matters for the next lane: shipped-history bullets need CLOSED
  markers or `idle-kick` phantom-kicks them — BIG LOOP now carries two real
  gaps and #7682 (polish) is filed; the scout rotated to TIDAL RUSH and
  #7689 (the empty horizon, scout-verified) is on the board.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (c):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list` / `gh issue list`, re-derived at wrap)
- **Open PRs: 4** — #7687 short-order-shout art pass (#7680), #7686 THIS
  state wrap, #7655 slot b STATE wrap (`state-wrap-b-7636`), DRAFT #7543
  EraHop DebugKit. All other lanes'; none touched. Mine: the state-wrap only
  — slot c ships one game PR per session (#7679 merged).
- **Ladder (top down, the one ladder):** the picker answers **KICK COMET
  DRIFT HD 0** — the chevron re-seat (phone attract chevrons float over the
  track; #7683) is the next honest item. Open building — #7689 TIDAL RUSH
  horizon polish (scout-verified, new), #7683 COMET DRIFT HD polish, #7607
  BUBBLE BOBBLE pilot ceiling, #7419 SAVE THE FAMILIES, #7415 WHIP & CANDLE
  (slice 6), #7243 POE (stage 4 slice 3). QA waiting — #7573 POE EX, #7486
  LEAN MACHINE, #7671/#7672 ARMOR OPTIONAL (art claimed), #7682 BIG LOOP
  polish, #7683 unclaimed. **#7676 is CONSUMED** — ARMOR slice 14 (×1.96,
  `[14]` authored) shipped as #7688 (`093402c`); #7651 MYST hint shipped as
  `b0296a2`; #3941 GRIND CITY lease card shipped as `d38484d`.
  **Contraband:** #7596 CONTRA, #7554 SQUADS stay untouchable.
  **Do-not-touch:** #7557, #7486/#7476, #7378, #7588/#7584, #7573, #7599,
  #7605, #7609, #7596, #7554.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver (takes its
  default anyway), #6995 ZELDA AWAITING. (#6833 grind-city timbre is now
  CLOSED — slot d still listed it standing; it is not.)

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995 — never wait on either.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7679 | `bf584e1` | **COMET DRIFT HD — the COMET CUP x3** (three legs, standings breaks, champion panel, badge lane fix, 17-gate cup check) |
| #7688 | `093402c` | ARMOR OPTIONAL slice 14 — the ×1.96 cap tier, `[14]` authored |
| #7678 | `23c80d6` | BIG LOOP — the continue rule (slot d) |
| #7656 | `b0296a2` | MYST — the title's Y hint stops hiding under the ▶ WATCH pill |
| #7685 | `d38484d` | GRIND CITY — the lease card yields the checklist column on phones |
| #7664 | `f8461bb` | POE EX stage 4 slice 2 — the shadow's lair (slot e) |

DEPTH: lane=c work=#7660 peak=213615 compactions=1

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5274** (tip `093402c`).
- `cometdrifthdcupcheck` at this session's tree (= `bf584e1`): **17 pass /
  0 fail**; `cometdrifthdcheck`: **483 pass / 1 fail** (the bloom readback
  gate — environmental, proven below).
- Merged on main since the last wrap: #7679 (this lane), #7688 (ARMOR 14),
  #7678 + #7684 (slot d), #7656 (MYST), #7685 (GRIND CITY), #7681 (arkanoid
  art), #7677 (slot a STATE wrap).

## Harness & process (what this session proved)
- **A second page kills the shell+sp browser.** The single-process headless
  shell (#1622) dies on the second `browser.newPage()` — deterministically,
  even with an idle first page. Decode compositor screenshots INSIDE the
  game page instead: a fresh 2D canvas in the same task reads back fine.
- **Cross-frame readback is dead here; the compositor screenshot is the
  truth.** `getImageData` on the live HUD canvas reads empty for
  cross-frame content, and `drawImage` from a second browser's GL canvas
  reads 0. The proof pattern for "environmental, not a regression": the
  gate reads 0 even with the effect OFF, AND a screenshot census on the
  same boot shows the real delta — bloom here: luma-sum 755,650 → 779,581
  (+23,931 vs the gate's +40 threshold) while its readback said 0/0 → 0.
- **A new check alias must be parked the same day.** `static` audits every
  check alias against the scopes that run it and `MANUAL_CHECKS`
  (checks.mjs) — a browser-driven advisory gate goes parked next to its
  siblings or the PR goes red on the first push.
- **Main moves under a wrap.** The state-wrap PR went DIRTY within minutes
  (slot d's wrap + three games merged mid-session); `ci-reattach.sh` named
  it and the fix is the wrap law itself — resolve toward the NEWEST report
  on main, fold the merged reports, re-derive every number.
- **forge-merge ran the full chain clean** on the game PR: main-ok → wait
  on `static` → squash-merge → cleanup (remote branch deleted, lane
  re-detached at origin/main). The ciscope park fix rode a second commit on
  the same PR and the wait absorbed it without a re-file.
