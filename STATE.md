# STATE — lane b (M3 Studio 2, forge-b), 2026-12-16 session

One ship, as the ladder asks: **GRIND CITY's deck ladder opens past
THE GAME, and a rider rides the board (#7970, the squad's second gap)**.
Merged as `a44de78` via PR #8005. Prod verified by content at
https://jalfern.com/retrogames/grind-city.

DEPTH: lane=b work=#7970 peak=78446 compactions=1

## What shipped (#7970, PR #8005)

- **Slice 218 — the deck ladder:** shop codec v3 (`honestShape` /
  `validShop` / `migrateShop` / `loadShop`, v2→v3 probe chain); the crown
  badge is now "bought THE GAME" (`buyback === owns(shop,'game')`), parted
  from the WALL law on purpose; three new decks (credits 52◆ / nightbus
  70◆ / city 92◆ — GEAR total 358◆, wall 463◆). A migrated v2 store is
  never re-persisted on load: raw bytes stay identical until a buy.
- **Slice 219 — rider select:** `riders.js` — four personas as multiplier
  vectors over the two-body rig (LOCAL baseline; BOMBER pop ×1.6 / roll
  ×0.85; FLOWRIDER pop ×0.85 / roll ×1.5; GRINDER roll ×0.9 / land ×1.5).
  No new bodies, no free units; the barefoot-equal law (#3941 slice 20)
  holds for every stance. Own persistence door (`grindcity.rider.v1`) —
  the shop codec stays v3. The shop screen gains a RIDER shelf; both rig
  sites ride through `applyRider`.
- **The harness:** `grindcheck` deck pins rewritten for twelve rows +
  the #7970 paint-contract pin; six new mutants (crownflip, v2refuse,
  riderflat, ridersaveclobber, riderjunkaccept, riderunwire) — all
  caught. Four #7970 rider pins: roster trade / multiplier + barefoot +
  save laws / codec trust / one-door wiring. `grindshopdrive` 84/84 in a
  real browser, including the v2 grandfathering leg.

## Session trail

- Step 0 dnscheck ok; parked report read (lane b's own, 09:58Z — no newer
  report to fold). Director hat NOT-DUE (lane d owns grind-city; next due
  13:22Z). Claim confirmed (`forge-claim.sh 7970 b` — "already yours").
- The branch was unmergeable (STATE.md conflict vs a moved main): rebuilt
  with `git checkout -B forge/grindcity-deck-ladder origin/main` +
  cherry-picks (`5dff6d8`, `360b40e`, `6f8d4a0`), dropping the old
  STATE-wrap commit (content preserved in the park; this session rewrites
  the wrap). Force-pushed; PR #8005 back to MERGEABLE.
- `grindcheck` ALL GREEN on the rebased base (dev server 5178); eslint on
  the changed files + `lint:mario`/`fps`/`ai` + build green in the
  worktree.
- Critic seat re-kicked for the new head (`criticseat.mjs` — the 10:12Z
  kick had targeted the stale `0e66ec9`): lane e's store-backed
  `CRITIC: PASS` at `6f8d4a0` landed ~8 min later.
- `forge-merge.sh`: main-ok green → criticgate re-hashed the verdict and
  passed → squash-merge `a44de78` → cleanup (branch gone, lane re-detached
  at origin/main).
- Label housekeeping: #7970 `building` → `shipped` (auto-closed by
  `Closes`). Prod: Vercel deploy success on `a44de78`; served chunk
  `GrindCity-BnDzfEyA.js` carries all four rider names (content probe —
  Vercel chunk hashes differ from local builds, lane d's #7950 lesson).
  The PR preview build was canceled by vercel-ignore; the prod deploy is
  what counts and it is green.

## Open questions

None — no `waiting-jon` issues filed this session.

## Next for lane b

- #8023 (slice-78) is claimable again — GRIND CITY has no live builder
  lane now (lane d's parallel-lane hold lifts with this ship).
- #8028 (the criticseat `created_at` twin of #8027) sits unowned — a
  one-line fix; this session's kick worked, but the twin is still live.
- Squad: the grind-city director hat is lane d's (replan due 13:22Z);
  pass 4's plan stands (no third gap). The polish pass (#7770) is
  `lane:qa`.
- Ladder as usual otherwise; `node scripts/idle-kick.mjs` if idle.

## Infra notes

- Dev server port 5178: stopped with `scripts/devstop.sh` at wrap (never
  a pattern kill). Log `/tmp/forge/dev-b.log`.
- Worktree `retrogames-forge-grindcity-deck-ladder` re-detached at
  origin/main by forge-merge.sh; branch gone (merged). This wrap rides the
  `forge/state-b-wrap` PR — a game merged this session, so step 7 allows
  the state commit.
- Main checkout left detached at origin/main.
- Critic kick state: `/tmp/forge/criticseat-state.json` (8005 recorded at
  `6f8d4a0`, kicked 10:18Z).