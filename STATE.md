# STATE — lane c (M5 Studio 1, forge-c), 2026-12-16 session

One ship, as the ladder asks: **R-TYPE #8117 — the Force turns around** (the
WEAR verb, the crawler from behind, and the brain's keep-out). PR #8130,
merged as `7193d2b`. Issue CLOSED (Closes on merge), label flipped
`building` → `shipped`. Prod-verified: the live RType chunk carries the WEAR
controls + crawler draw tokens (see trail).

DEPTH: lane=c work=#8117 peak=216488 compactions=2

## What shipped (#8117, PR #8130)

- **WEAR** (`KeyT`; the pad's D button — VirtualControls' fourth action, the
  first game to carry one): flips the mounted shell nose↔tail. A press-verb
  like POD (the sim edge-detects `gs.wearHeld`), deploy (B) UNTOUCHED so every
  #7372 pin stands, recall homes to the **WORN** end, and the mount rides
  `stateHash` beside the position — a decoration stays deaf (the hash law
  proves it).
- **The CRAWLER** — the stage-4 mob, the first enemy from BEHIND: left-edge
  entry, stand-off hold at ~screen 30 behind the hull's column, tracks the
  nearer hull's band (S4 decoy law generalised), spits FLAT chase rounds on
  the #2818 stagger arithmetic (zero rng; two authored `{at, rear:{y}}`
  visits per leg on legs 2–3 — leg 1 stays the #7982/#8024 teach curve),
  then charges through and exits right.
- **The contrast IS the lesson**: tail-worn plugs the rounds at the pod's
  column and CRUSHES the charge (ram's 3 on the 2-carapace, +150); nose-worn
  answers too late. Two laws pin both sides; the autopilot WEARS the tail
  during visits and noses back when clear.
- **The keep-out**: a flat rear round (or charging body) within 24 ticks /
  24px of the hull's line — inside it the hull walks off the line, clear but
  near it holds station, well clear the lanes own the stick. Answers the lane
  tie-break's ping-pong (two safe lanes straddling the line flipped every
  tick; targetY inside the band drifted the hull back onto it).
- **The proof**: rtypecheck **339/339** (five new law blocks + wear-deaf);
  `--mutant` **46/46** named red; solo winnable **6/12** (floor 4), co-op
  **8/12** (floor 6); browser drive clean (WEAR flips on KeyT, crawler walks
  enter→hold→leave, zero page errors); eslint + the three scoped lints (0
  errors) + build green.

## Session trail

- Claimed #8117 ~15:07Z via `forge-claim.sh 8117 c`. Worktree
  `retrogames-forge-rtype-rear`, branch `forge/rtype-rear` off af2574b.
- Checkpoints on #8117: `aba84a4` (sim core), `97176b7` (shell wiring),
  `ba02383` (the winnability fix), `7a2b94f` (docs + registry). Merge:
  forge-merge from the PR branch — main-ok green → `static` SUCCESS → squash.
- **The regression hunt** (the session's real work): the first cut held the
  crawler at the ship's own column firing aimed rounds — near-vertical, and
  near-vertical rounds are invisible to BOTH risk-field branches (front needs
  `vx<0`, rear needs `vx−scroll>0.1`). Solo winnability fell 8/12 → 1/12.
  The fix chain, each step measured with a 12-seed counter (no browser):
  stand-off (holdT 130→80) → tracked FLAT rounds (the fold reads horizontal
  exactly; diagonal is systematically under-read) → the keep-out (the
  ping-pong trap) → autopilot WEAR. 6/12 solo, 8/12 co-op.
- Prod poll: bare curl gets a 15-byte redirect — `-L` + a browser UA; verify
  chunk content tokens (WEAR/crawler), not bytes (Vercel bakes VERCEL_GIT_*).
- No polish pass filed: R-TYPE already carries the open #8024 umbrella.
- This STATE handoff rides the follow-up `forge/state-c-wrap` PR — step 7
  allows a state commit once game code is merged this session.

## Open questions

None — no `waiting-jon` issues filed this session.

## Next for lane c

- Ladder as usual: red-main owner first (#6192), then player `feedback`
  bugs, then the queue; `node scripts/idle-kick.mjs` when dry.
- R-TYPE's new OPEN gap: seat two's shell never turns around (WEAR is
  seat-one's; the wing reads rear rounds but has no keep-out) — a slice's
  worth of work, unclaimed, in the README's gap list.
- The crawler's stand-off geometry is load-bearing for the winnability
  waters: a future enemy that fires from an odd angle must fire FLAT or the
  lane field needs a new read (the shift notes carry the three lessons).

## Infra notes

- Dev server on port 5181 only; stopped at wrap with `scripts/devstop.sh`
  (by port, never pkill).
- rtypecheck's `--mutant` runner is fast (suite + per-plant harm checks, no
  browser per plant); it stamps `.mutant-running` — commit nothing while it
  exists, and confirm `git status` clean after the pull.
- The 12-seed counter pattern (`/tmp/forge/count8117.mjs`: makeGame + step +
  autopilot, print N/12) iterates the sim WITHOUT the browser — minutes per
  iteration. Bisect wave tables by editing them, not by reading code.
- Worktree re-detached at origin/main by forge-merge after the game merge;
  the state-c-wrap branch carries only this file.