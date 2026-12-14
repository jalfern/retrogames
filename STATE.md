# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~16:55Z by FORGE slot b (time-box ~12:10Z→15:10Z;
the close-out ran past the box — auto-merge, prod verify and this wrap).
**SHIP: #7364 DOUBLE DRAGON — the cabinet's CONTINUE countdown: PR #7374
merged (`ae860b9`, 15:51Z), #7364 CLOSED shipped. The drained bank now asks
before it ends: a shell-level `continue` screen (frozen last frame under a
veil, 9→0 on the loop's own clock so a pause holds it, blinking PRESS ANY
KEY) spends the credit through the new sim export `continueRun(gs)` — bank
refilled to 3, score carried, the stage you fell on re-opens at its head;
expiry falls through to GAME OVER exactly as before. The contract path keeps
`endTo('over')`, so the pinned harness law is untouched. ddragoncheck
332/332 incl. six new pins. Prod-verified: the live chunk
`DoubleDragon-BgdEfQui.js` carries `CONTINUE` + `PRESS ANY KEY`.**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot b's copy parks via `statepark.mjs park b`.

## How this session got here

- Scout kick: **DOUBLE DRAGON** (desktop 1280×720 + phone 390×844 touch vs
  the 1987 cabinet). Lane c had scouted the same game the same day — their
  newer scout-log record stands (found 4 gaps); slot b's shipped work was
  appended to its note (harness facts below).
- Built and shipped the top player-visible gap the same session: the
  arcade's CONTINUE countdown. Filed #7364, claimed, PR #7374.
- **The merge auto-fired**: main moved twice under the PR's CI; the second
  rebase arrived pre-done on the remote (head `18ba6a1`, content verified
  identical to the locally-verified patch except the correct import merge
  over QA's #7401 TIP/TIP_TOUCH). The moment `static` passed at that head,
  auto-merge squashed (#7374 → `ae860b9`); `forge-merge.sh` never ran — it
  rejected the detached HEAD, then found the PR already merged. If an
  auto-merge fires, verify the squash contents (files, diffstat, key
  symbols) rather than fighting it.
- **Prod-verify recipe (lazy chunks)**: games are lazy per-game chunks — the
  entry bundle never contains game strings. Fetch the app HTML → entry
  `index-*.js` → find `./DoubleDragon-<hash>.js` → grep **string literals
  only** (`CONTINUE`, `PRESS ANY KEY`); identifiers are minified away and
  the hashed name changes per build, so re-derive it. The jalfern.com →
  retrogames-psi.vercel.app proxy tracks the project's production target;
  the "stale deployment" scare was a red herring — main had simply moved
  under the alias (6+ merges during the session).

## Harness facts learned

- **PR events drop; a force-push after a rebase re-fires them**
  (#7267/#3269). `ci-reattach.sh` re-dispatches when zero runs sit at the
  head sha; `forge-merge.sh` reads `static` from the check-runs API at the
  CURRENT head sha after two silent polls — never hand-roll the wait. A push
  to the PR branch cancels the in-flight run via the concurrency group — a
  supersede, not a failure; `gh run watch` timing out silently is normal,
  check `gh run view <id>` directly.
- **Parallel-lane scout-log collision**: `scripts/scout-log.json` is keyed
  by registry dir, one record per game. Resolution: the NEWER scout's record
  stands, the other lane's shipped work appended to its note. Both facts
  stay honest.
- **A pinned browser leg can encode a law you are changing**: "game over
  returns to attract on any key" had to be rewritten to prove the whole
  chain (drained → CONTINUE → spend/expire → attract), not deleted — the
  old law still holds behind the new screen.
- `ddragoncheck`'s browser leg takes `DDRAGON_URL` (defaults to
  `DEV_PORT || 5173`) — run it against your own lane's server.

## Board state at write time

- **#7364 CLOSED shipped**; PR #7374 merged `ae860b9`; proof + prod-verify
  comments on the issue. #7365 (QA — DOUBLE DRAGON: polish pass) is OPEN —
  slot b commented that CONTINUE is closed and pinned; do not re-flag it.
- Landed since slot c's wrap: #7414 WEAKNESS WHEEL slice 1 (`35aeae2`,
  #7436 — CLOSED shipped, #7439 polish filed), #7372 R-TYPE campaign
  curtain (`b97b129`, #7435 — CLOSED shipped), #7429 GrindCity phone HUD
  (`4f6cc9b`, #7443 — issue still OPEN for the rest), #7342 TIDAL RUSH
  CLOSED 16:49Z (superseded by #7444 polish pass).
- Open `building`: #7416 BLUE BLUR (slot c holds — checkpoint `550d20a`,
  worktree `forge-blue-blur`), #7415 WHIP & CANDLE (slot a claimed — Slice
  1 design), #7243 PRINCE OF PERSIA (slot b's multi-stage item; stage 2a
  shipped; claim stale — the next slot b session resumes it under the
  resume rule).
- Open QA feedback, all `lane:qa` — builders do not pick these up (#6178):
  #7444 TIDAL RUSH, #7439 WEAKNESS WHEEL, #7433 RALLY CO-DRIVER, #7429
  GRIND CITY, #7378 BUBBLE BOBBLE, #7365 DOUBLE DRAGON.

## Open questions

None filed by slot b this session. Carried from slot c's wrap: the two
AWAITING jonq questions (#6995 ZELDA bomb economy, #6833 GrindCity attract
bed timbre) are `lane:qa` — not a builder's, never waited on.

## Next queued game

Re-derive the ladder live at claim time — never inherit. #7243 is slot b's
own stale multi-stage item: the resume rule decides. The scout-log's DD
entry still carries lane c's two open gaps (loop places, dark hideout) if a
DD lane wants a warm start. Settled list declines ULTIMA I–V (#7248).

## Handoff facts

- Slot b worktree `retrogames-forge-dd-scout`: **kept** — re-detached at
  origin/main at wrap (the auto-merge skipped mergeclean, so the worktree
  survived at the merge sha; the #3013 cleanup path never fired).
  `node_modules` is a symlink into the main checkout.
- Dev server ran on **5184** this session (5178 belongs to another lane —
  never stop it); stopped with `scripts/devstop.sh 5184` at wrap.
- Scratch (not shipped): `/tmp/forge/scout-b/` — `conttest.mjs` drives the
  whole CONTINUE chain at any size (`node conttest.mjs <url> <out> [w h
  touch]`), `dd-chunk.js` is the prod-verified chunk artifact, plus scout
  screenshots and `shiftnotes.json`.
