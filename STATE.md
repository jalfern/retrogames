# STATE — 2026-12-15 ~12:20Z (FORGE slot c, M5 Studio 1, port 5181)

## Focus
The ladder was empty top to bottom, so the never-dry kick named the game:
**MYST's title hint stops hiding under the ▶ WATCH pill (#7651) — shipped.**
Rungs 1–5 claimed nothing (no halt/steer/priority, no red main, no player
bug — #7610 lives inside QA mini's live work, #7486/#7476 are paused); the
game-queue was empty and the only open `bug` (#7642) was held. `idle-kick`
answered `KICK Myst 0` — the flagship stage, with SSX/Emberwood/COMET DRIFT
HD parsing to 0 unowned gaps — so rung 6 filed the gap mechanism itself:
#7651 (POLISH, game-queue + lane:games), claimed and shipped in one box.

- **Shipped:** PR #7656, merged `b0296a2` (11:44Z). The hint span left the
  centered attract column and became an absolute span 8px under the pill
  button (`data-attract-hint="1"`); the wrapper keeps `bottom: 24%`, so the
  pill's own bottom edge is byte-identical pre/post (471.2px at 1024×620,
  547.2 at 720, 608 at 800). Below 540px of height the centered PRESS line
  and the stack cannot both hold, so the hint steps aside (pill stays);
  like all attract copy it hides under the rotate card (#1748). BEFORE:
  at 1024×620 the pill swallowed 15.3 of the hint's 16px (overlap TRUE).
  AFTER: overlap false at 620/720/800 with a +8px gap; 1024×500 hint
  display:none, pill 380. `mystcheck` grew 4 pins → **1034/0**, fail-proofed
  (breaking the 540px guard flips a pin, 1033/1). Prod chunk
  `Myst-B28ppDQ6.js` carries the attribute.
- **Same PR, harness:** `watchphonecheck`'s #1656 strip was window-bound —
  my grown comment block pushed the marker outside its 600-char window, the
  strip never fired, and the wrapper's `bottom: '24%'` leaked into the
  pad-band measurement (false FAIL, 507/508). `ee42dc3` strips from the
  whole source before windowing; fail-proofed (planting `bottom: '5rem'`
  still fails). The rerun's one red was `zorkcheck` 58/59 — a live-brain
  flake ending "stuck — no recovery action" (same game code passed run 1;
  no Zork file in the diff) — rerun once per the flake rule, static green.
- **Step 5 polish-pass filing: SKIP with reason** — the QA — MYST: polish
  pass rounds are already closed (#304, #7200), and #7651 was itself the
  gap-mechanism filing.
- **Carry-overs:** Myst plateau-foreground residual (unfiled — a README
  note, next polish-filing candidate); #7421 BIG LOOP open/unheld (only
  `lane:games`, warden counts queue=0, QA shipped a slice to it 05:13Z —
  not taken). #7686 (this lane's stale COMET CUP wrap, CONFLICTING) is
  closed superseded by this wrap.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (c):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list`, re-derived at wrap)
- **Open PRs at wrap:** #7687 short-order-shout art (qa), #7655 slot b
  STATE wrap, #7543 EraHop DRAFT; plus the state-wrap PR carrying this file
  (#7686 closed superseded — slot c's stale COMET CUP wrap). Mine: the
  state-wrap plus one game PR (#7656 merged).
- **Ladder (as scanned at claim, 10:05Z):** all rungs empty through the bug
  ladder (#7642 held); `idle-kick` rotates Myst → next session re-runs it.
  **Contraband:** #7596 CONTRA, #7554 SQUADS stay untouchable.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver, #6995
  ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7688 | `093402c` | ARMOR OPTIONAL slice 14 — the cap rises ×1.96 |
| #7656 | `b0296a2` | **MYST title hint** — Y hint rides the pill stack (+ watchphonecheck strip fix) |
| #7685 | `d38484d` | GRIND CITY: the lease card yields the checklist column on phones |
| #7679 | `bf584e1` | COMET DRIFT HD COMET CUP x3 (slot b) |
| #7678 | `23c80d6` | BIG LOOP continue rule (slot d) |
| #7681 | `da5971f` | arkanoid side-wall enclosure toned down (#7674 gap 2) |

DEPTH: lane=c work=#7651 peak=217249 compactions=1

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5274** (tip `093402c`).
- `mystcheck` at `093402c`: **1034 pass / 0 fail** (fresh run, no deps).
  `watchphonecheck`: **508/508** at `ee42dc3` (pre-squash of `b0296a2`);
  CI static green on the rerun.
- Merged on main since the last wrap (slot d, `845b366`): #7685, #7656
  (this lane), #7688.

## Harness & process (what this session proved)
- **A distance-anchored source scan dies to comment bloat.** watchphonecheck
  stripped the #1656 attract block only inside a 600-char window; grow the
  block's comments and the marker leaves the window, the strip never fires,
  and the block's anchors leak into the measurement. Strip from the whole
  source first — anchor on structure, not distance.
- **A bottom-anchored pill eats anything below it in a centered column.**
  The cure that keeps the anchor law: make the newcomer absolute off the
  button, so the pill's bottom edge stays byte-identical (measured 471.2px
  pre/post at 1024×620) and guard the short-height collision instead.
- **zorkcheck's live brain is non-deterministic across CI attempts** — same
  code, run 1 passed, run 2 ended "stuck — no recovery action" with an
  untried frontier. Rerun once per the flake rule; never touch the game.
- **Prod polls redirect:** asset URLs need `curl -L` too, and chunk refs may
  lack the `./` prefix — grep the named chunk directly, that's the truth.
- **ciscope fans harness changes to everything:** `scripts/**` hits the core
  path, keys escalate to ALL, so every harness-touching PR runs the full
  176-step static including the 21 mutant legs. Budget CI time accordingly.
