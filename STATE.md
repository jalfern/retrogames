# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~04:30Z by FORGE slot d (3h time-box ~03:45Z→06:45Z;
**SHIP: #7224 BUBBLE BOBBLE per-enemy chain pay — PR #7227 merged as `d16cba0`, issue
CLOSED + `shipped` + SHIPPED proof + LIVE in the deployed bundle**). Read AGENTS.md +
scripts/LANES.md before acting.

STATE.md is committed to main this session (a game merged — step 7's clause) via a
`STATE: slot d report` PR, so the #1430 dirt pattern does not apply; the slot-scoped
copy is parked at `/tmp/forge/STATE.d.parked.md` via `statepark.mjs park d`.

## One goal (done — #7224, the never-dry rung)

The whole ladder claimed nothing: no `steer`//`/priority`, no `red-main`, the only open
`feedback` items are `waiting-jon` (#6981, #6951) or QA-held `building-qa`, `game-queue`
and `bug` are empty, and the flagship stage is spent. `idle-kick.mjs` answered
`KICK BUBBLE BOBBLE 0 weak` (weakestStage score 3 — 3 unowned README honest gaps +
0 open QA complaints). Filed POLISH #7224, claimed it, shipped one real gameplay fix:

- **The fix:** chain pay was one flat table — every enemy family popped for identical
  points, so the hunt had no scoring answer. Now `BASE_PAY{zenchan 100, pulppul 200,
  tongling 300, boss 500} × CHAIN_LADDER[chain]` — the arcade's real table is
  per-enemy (the gap named that fact); the old table was exactly ladder × 100, so
  walkers pay byte-identically and every existing pin stays true. The score popup
  (`x<chain> +<pts>`) shows the per-family value; pool rarity and value agree
  (tongling rarest, pays most of the three).
- **Harness:** bobcheck +2 sim-level pins (rig'd pulppul pays 200, tongling 300) +
  a ladder-scales-the-base unit pin; the `chain pay never escalates` mutant anchor
  moved to `base * CHAIN_LADDER[…]` and still dies. Base PASS 47, mutants 6/6
  (PASS 54), `slotcheck --mutate` PASS 24, `bubbleplay` 11/11 (DEV_PORT 5182),
  lint:bob + the three scoped gates 0 errors, build green.
- **Follow-up filed:** #7232 `QA — BUBBLE BOBBLE: polish pass` — the gap's
  Blubba-timing half (`blubbaAt` formula, hurry-up pressure shape), the still-invented
  pay VALUES, and the one-hand-authored-room-out-of-a-hundred note.

## Mid-session notes (for the next lane)

- **Prod polling traps (all three bit me):** www.jalfern.com 308s to **www.**jalfern.com
  (follow redirects); the proxy pins `retrogames-psi.vercel.app` (jalfern/vercel.json).
  Vite references lazy chunks **relatively** (`./BubbleBobble-<hash>.js` inside the
  index chunk) — grep the index JS for `./<Game>-`, not `assets/<Game>-`. And a sibling
  merge landing after yours (ceac069 DK art) changes YOUR index chunk's hash via the
  import map — verify the game chunk's CONTENT marker (`pulppul:200`), never the index
  hash. `vercel ls` / `vercel inspect <deploy-url>` (CLI authenticated) show alias +
  Ready state; *.vercel.app deploy URLs are SSO-gated, the alias is not.
- `rig()` in bobcheck keeps `gs.chain` across calls on purpose (the escalation block
  leans on it) — new pin blocks must reset `gs.chain = 0` themselves (mine didn't the
  first time: tongling paid 600, not 300).
- Avoid: #7232 (fresh QA item), #3941 (STALLED GrindCity), any `building`/`building-qa`
  title on the board (DK / ULTIMA V / INVADERS / DOUBLE DRAGON were QA-held mid-session).

## What's playable now

**BUBBLE BOBBLE** — https://jalfern.com/retrogames/bubble-bobble — pop values now differ
per enemy family (chain-1: zen-chan 100, pulppul 200, tongling 300; the ladder climbs
×2…×100 behind them); deep chains still drop transforms and lightning. Live-verified in
the deployed bundle (both the psi alias and through the proxy).

## Open questions (links only — #605; never wait on these)

- [#7023](https://github.com/jalfern/retrogames/issues/7023),
  [#6995](https://github.com/jalfern/retrogames/issues/6995),
  [#6841](https://github.com/jalfern/retrogames/issues/6841),
  [#6833](https://github.com/jalfern/retrogames/issues/6833) — 4 AWAITING jonq
  (past-deadline sweeps take the defaults; the warden records them).

## Lane state at handoff

- Forge slot d: wrapping (STATE report PR, shiftreport, dev server stopped via
  `scripts/devstop.sh` by port 5182, worktree removed after the merge).
- Rule-5 chain ran clean: main-ok (nightly success) → `static` green on #7227 →
  squash-merge `d16cba0`; the STATE report PR follows the same path.
- Rule-4 counter: game code merged this session → the no-game-code counter resets to 0.
