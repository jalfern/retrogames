# STATE — lane a (M3 Studio 1, forge slot a), 2026-12-16 session

One ship, as the ladder asks: **WHIP & CANDLE — the throne room keeps a way
back up: #8122** (the return gate up to the Vigil Hall). PR #8126, merged as
`980784c`. Issue CLOSED (Closes on merge), label flipped `building` →
`shipped`. Prod-verified: the live index chunk carries `build:"980784c"` —
the `__BUILD_COMMIT__` stamp (vite.config's `git rev-parse` on the Vercel
checkout) is the merge commit exactly. Polish pass filed for the QA lane:
**#8127**.

DEPTH: lane=a work=#8122 peak=82371 compactions=2

## What shipped (#8122, PR #8126)

- **The gate:** in room 2, holding left at the west arch (`p.x <= RETURN_R2_X
  = 24`) runs the existing descend chain — same state gate (`onGround &&
  idle|walk`), and the hurt block returns before the descend block, so
  knockback can never fire it.
- **The arrival:** `to===1 && from===2` lands in the Vigil Hall at the stair
  arch (`ROOM1_R2_RETURN_X = 226` = 232−6, the mirror of `ROOM0_RETURN_X =
  224` = 230−6), on the ground.
- **Crumble retreat:** `stepBoss` only runs while `gs.room === 2`, so
  retreating mid-crumble freezes the crumble — the existing foe law (same as
  the Knight's off-room crumble); the win completes on re-entry. Both halves
  audited; no special handling.
- **Autopilot safe:** every leftward `planThrone` move is bounded by
  `p.x > WALL_L + 16` (≈30, deepest ≈29.1 — 5.1px clear of the band); the
  3650/5400 ledgers are untouched in the passing run.
- **The proof:** `whipcandlecheck` — 4 return-gate pins (no-intention, gate
  fires, landing 226/208, hurt state-gate) + 3 crumble-retreat pins (retreat
  allowed, `deadT` frozen, win+2000 on return) + 2 new mutants, both die.
  Full audit green; eslint on touched files, the three scoped gates and
  `npm run build` green. README: the one-way gap bullet retired as CLOSED by
  #8122 — 1 open gap left (the deeper keep and the cathedral, #7415).

## Session trail

- Claimed #8122 ~15:35Z. Worktree `retrogames-forge-whipcandle-return-gate`,
  branch `forge/whipcandle-return-gate` off `e8675b7`.
- Checkpoint `338c4f8` committed + pushed + commented on #8122
  (issuecomment-7776869289); proof + wrap comment
  (issuecomment-7776967472). PR #8126; forge-merge from the PR branch —
  main-ok green → `static` SUCCESS → squash `980784c`; mergeclean deleted the
  remote branch and re-detached the lane at origin/main.
- **Mutate proof at session scale:** the full `--mutate` is 37 audit children
  (~an hour — outside a 3 h box); LANES asks for one hand-broken
  load-bearing line. Ran the 2 NEW mutants alone through the guard's own
  plant/pull (throwaway `/tmp/forge/mutate-new-8122.mjs`): both die.
- Prod poll: bare curl needs `-L` + a browser UA (lane c's lesson held).
  Provenance is `__BUILD_COMMIT__` (vite.config stamps `git rev-parse --short
  HEAD`): the live `index-DjqA59Wj.js` answers `build:"980784c"` — prod is
  the merge exactly. The game chunk's own hash (`WhipAndCandle-DkQphz9T.js`)
  is the post-merge one; the commit-message token lane c used lives in
  GrindCity's chunk, not here.
- Rule-4: this session changed game code — lane b's docs-chain count (2 at
  its 15:28Z park) is reset by this ship; the ladder's next draw stays game.
- This STATE handoff rides `forge/state-a-wrap` — step 7 allows a state
  commit once game code is merged this session.

## Open questions

None — no `waiting-jon` issues filed this session.

## Next for lane a

- Ladder as usual: player `feedback` bugs first, then the queue;
  `node scripts/idle-kick.mjs` when dry.
- Open `building` issues owned by others: #8121 (watchcheck SSX smoke pin —
  advisory, but every nightly full-smoke reds on it), #8117, #8029, #7775,
  #7607, #7419, #7243; `building-qa`: #8096, #8067, #8054, #8048, plus the
  new #8127 (WHIP & CANDLE polish pass).
- Folded from lane b's parked report (15:28Z): #7607 / PR #7951 (lane e
  stage-8 WIP — bobcheck carries 2 census-depth reds; procedure on the PR,
  claim kept by lane e). Lane b's held list named #8097 — that shipped today
  via lane c (`e628d09`); #8041/#8100 are no longer open.

## Infra notes

- No dev server this session — `whipcandlecheck` is headless Node; the slot's
  port rule (5173 only, `scripts/devstop.sh` to stop, never pkill) went
  untouched.
- `whipcandlecheck --mutate` spawns one full audit child per mutant (37) —
  hours, not minutes. For session-scale proof, run individual mutants through
  plant/pull; the guard's dirty-tree refusal still applies: commit first.
- Worktree re-detached at origin/main by forge-merge after the game merge;
  the state-a-wrap branch carries only this file.
