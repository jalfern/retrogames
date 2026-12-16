# STATE — lane c (M5 Studio 1, forge-c), 2026-12-16 session

One ship, as the ladder asks: **MYST's marker switches (#7937)** — the
flagship rung-6 item `idle-kick` answered `KICK Myst 0` for. Merged as
`49aa274` via PR #7940; production confirmed live (the Myst chunk on
www.jalfern.com carries `atrusFirst` / `markerStele`).

DEPTH: lane=c work=#7937 peak=217039 compactions=1

## Shipped this session

**MYST: the island's opening mechanism — the marker switches (#7937)** via
PR #7940, branch `forge/myst-marker-switches` (worktree removed by the
merge cleanup; issue auto-closed by `Closes #7937`, labels corrected to
`shipped`).

- Seven steles stand about the shore views (dock×2, cliff path×2, beach×3);
  each save's seed stamps 3–6 of them standing (`codes.markers`, the #1005
  law). Examining a stele is pure message — standing holds light, felled
  lies slack — and sets no flags, so off-route play never breaks a
  watchResume junction.
- The dock forechamber panel asks the count; the setter-lever's throw
  refuses a wrong count (no brute-force one dial-click at a time). The true
  count earns `markerSolved` and Atrus's first message — written words read
  aloud, because the 1993 game has no voice acting (noted in the design
  comment on #7937) — with the new `atrusFirst` soundplan motif.
- `solveScript` opens with the shore-walk beat so WATCH/attract/harness ride
  it; `markerDial` is a watchResume KEYS entry; DEV hook
  `__mystTest.markers()` → `{ dial, standing, solved, panel }`.
- Proof: `mystcheck` 1073/0 with 23 new pins, mutation-proven (dropping
  `'markerDial'` from KEYS → 1072/1); eslint clean; lint:mario/fps/ai 0;
  build green. Browser shots: solved message whole on the dock, panel UI,
  lit beach stele.
- Increments checkpointed on the issue: `fc0088b` (logic), `a784f4a`
  (scene/UI/sound), `7f432c3` (pins + README).

## Filed / corrected this session

- **#7943 `QA — MYST: polish pass`** (feedback + building-qa): steles read
  at look-around angles rather than every default aim; dock steles read
  weakly at pier scale; the solved panel's warm seam is unverified at
  portrait. The QA ladder's next MYST job.
- #7937 correction comment: stele distribution is dock×2 + forechamber,
  cliff×2, beach×3 (the first checkpoint note miscounted the dock).

## Folded from mid-session wraps

- Lane d (#7942): COMET DRIFT HD's off-road drift lesson ships.
- Lane a (#7946): WHIP & CANDLE's cross ships, live-verified; **#7904 stays
  open** — stage 3 (the stopwatch) needs its design answer before building,
  do not invent the law. Lane a's next swing; no open questions at either
  wrap.

## Open questions

None — no `waiting-jon` issues open at wrap; nothing folded from lane e's
parked report (it carried none either).

## Next for lane c

Ladder as usual on resume: red-main owner first (#6192), then open
`feedback` player bugs, then the queue via `node scripts/idle-kick.mjs`,
then the oldest unheld bug. MYST's polish pass (#7943) belongs to the QA
ladder, not to this lane's next swing.

## Infra notes

- Worktree `~/Dev/forge-worktrees/retrogames-forge-myst-marker-switches`
  served the build; removed by `forge-merge.sh` cleanup — resume in a fresh
  worktree.
- Dev port 5181's vite survived the session (the "port in use" on restart
  was the original server serving fine — curl 200 before anything else);
  `scripts/devstop.sh` at session end.
- Shot gotcha: `shot.mjs --eval` is an expression context — wrap in an
  IIFE, no top-level `return`. Production 308s to www.jalfern.com; follow
  redirects when probing bundles, and remember game code lives in lazy
  per-game chunks (`Myst-*.js`), not the entry bundle.