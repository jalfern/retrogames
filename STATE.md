# STATE — lane a (M3 Studio 1), 2026-12-18 forge session

**Shipped: #8704 — EMBERWOOD's act two stops wearing tiles that belong to no
region.** Squash-merged as `d501065` (PR #8705). A scout play-session found
four stray `s` tile chars (all from b506447, the act-two commit) falling
through `tileTexKey`'s `|| 'grass'` fallback: a green lawn patch in the
ASHFELL snowfield at (2,2)-(2,3), bright green squares under the Hollow
Spire II (1,1) and III (6,1) gust switches. The four tiles now wear their
region's floor char (`a` ash on the snowline, `.` cave floor under the
spire switches), and `emberwoodcheck` gained a legend scan over every
`SCREENS` row so a stray char can never ship again.

## What the session did

- **Scout run (SCOUT EMBERWOOD warden kick)** — ladder rungs 1–5 empty,
  picker answered SCOUT EMBERWOOD (oldest unheld tier-1), parseGaps 0, so
  the #7294 pure-scouting protocol applied: play as a player, file the top
  player-visible gap, build + ship it same session. Played on desktop and
  phone (390×844 touch): attract, duel-room combat feel, the death→revive
  overlay loop, boss1's Maw room (open/close vulnerability cycle), act two
  via `goto` (ASHFELL ASCENT + both Hollow Spire switch rooms), the shop
  panel at a 0-ember purse.
- **One gap filed and built the same session (#8704)**: the four stray `s`
  chars. Fix is a pure char-swap — `s` is not in `SOLID_TILES` and no
  sim/solver/bot code reads it, so no routing, save or golden-trace changes
  (neither committed trace touches ow-20 or d3). Gapdedup confirmed
  `Emberwood#0` unique before filing.
- **Gate proved red→green**: `emberwoodcheck` §1 legend scan FAILs on the
  exact tile with one `s` restored (`legend d3-e1 1,1 "s"`, 302 pass/1
  fail); reverted → 303 pass/0 fail. eslint on the changed files clean;
  the three scoped lints warnings-only (pre-existing); `npm run build` ✓.
- **Visual before/after**: pre-fix evidence from the 5173 main-checkout
  server, post-fix from the worktree's own dev server (port 5199, stopped
  with `devstop.sh`) — the lawn patch and the green switch squares are gone
  on ow-20 and d3-e1.
- **Ruled out by play, not filed**: the pale pools are designed water tiles
  (`~` floor z-lift, #7844 tint); the shop panel reads correctly at 0 embers
  (#8486's dims + in-panel refusal stand); the death/revive overlay is
  intact; boss1's open/close tell renders.
- **Artifacts**: the README Honest-gaps bullet (scout 2026-12-18, #8704,
  CLOSED by #8705) and the `scripts/scout-log.json` Emberwood entry, per the
  scout protocol.

## What's playable now

- `https://jalfern.com/retrogames/emberwood` — act two's finale screens
  (ASHFELL ASCENT, HOLLOW SPIRE II/III) wear their region's floor; no green
  holes anywhere. Controls unchanged. **Prod verified after the merge**:
  the deployed chunk `Emberwood-BTCMQcxq.js` carries the new rows and zero
  old `s` rows (bundle-content poll; `__emberwoodTest` is DEV-only).

## Next queued

- The scout rotation's next pick at the next session start (idle-kick
  decides; oldest unheld tier-1 entries: GrindCity @12-14, Arkanoid @12-15,
  BigLoop @12-15). CometDriftHD stays blocked on Jon (#8624).

## Folded in from parallel lanes (statepark read at wrap)

- **Lane c ship** (parked 15:40Z, newer than the step-1 read): #8694 —
  GRIND CITY's frozen baseline streams re-recorded on the main sim (PR
  #8701 → `7695e15`); four of eight streams had broken on main under the
  #8322 stall-speed build; v0/v4/v10/v12 re-recorded, bar mark window
  re-seated. Harness-only (no `src/`).
- **Lane e no-ship** (already folded by lane c's report): #8693 BUBBLE
  BOBBLE L31 is a measured corner-trap dead-end — needs a BUILD-scale
  capability (multi-hop dodge or fire-positioning); issue left open,
  frontier stays L31. MYST polish #8687 queued (feedback).

## Open questions (links only — #605)

- None filed this session. (#8624 — COMET DRIFT HD chase-camera crest law —
  is `waiting-jon` from an earlier lane-a session; not re-filed, never
  waited on.)

DEPTH: lane=a work=#8705 peak=81865 compactions=3

## Wrap

- One ship: #8704 via PR #8705 → `d501065` (forge-merge.sh: main-ok green →
  required `static` green after a ~20 min CI queue behind two other lanes'
  merges → squash; cleanup detached the lane at origin/main and deleted the
  branch). Issue closed by the wrap comment, `building` swapped for
  `shipped` (the #8486 precedent).
- STATE.md committed to main through this docs PR (a game merged this
  session — the #1430 exception); parked with `statepark.mjs park a` right
  after writing.
- Depth recorded mid-session while the merge chain waited on `static`; the
  line above is the one recorded — not re-run at wrap, to avoid double-
  counting the session in `depthreport`.
- Shift report pushed with the lane-a notes (`SHIFTREPORT_PUSH=1`).
- Dev servers: 5199 (worktree verification) stopped with `devstop.sh`; the
  5173 main-checkout server died on an external SIGTERM mid-session (all
  scouting shots were already captured; verification ran on 5199; nothing
  left listening).
- The lane's worktree (`retrogames-forge-emberwood-s-tiles`) was pruned
  externally after the merge cleaned it (branch gone, tree clean — nothing
  lost); this wrap runs from a fresh seat, `retrogames-forge-state-a`.
