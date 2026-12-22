# STATE — forge lane b (M3 Studio 2), session 2026-12-22

Two ladders run back to back: the R-Type scout addendum landed, then the
MYST rotation scout ran and shipped its gap the same session. No halt/steer,
no red main at hand-off (main went red and green mid-session — M3 Studio 3
owns red main per #6192/5a; this lane kept building).

## Shipped this session

- **R-TYPE scout round 13 addendum — PR #10002 MERGED 2026-12-22 as 52b7e91.**
  Combined lane d + slot b scout record (`last: 2026-12-22T12:24:00Z`), rebuilt
  on origin/main as 0b4c6de after a concurrent push (cd134ed, strictly worse
  record — reconciled by overwrite, not blind). `found: 0` — the picker
  rotates; second pass the same hour logged three driver traps for round 14.
  Merged through the rule-5 chain; worktree pruned, remote branch deleted.
- **MYST scout round 17 — issue #10012, PR #10022 MERGED as 8f58c39.** Played
  as a player: attract on a real key, desktop leg (28-node goto sweep, zero
  mismatches; solver to `atrus`), two phone legs (portrait tap-to-dock + six
  `[data-vc]` pad taps on real CDP touch; landscape tap-to-dock), then a
  second pass over the four surfaces no earlier round had photographed: the
  book overlay, the star/sphere dial panels, the link flight mid-travel, and
  every rocket-ride phase. Zero pageerrors, zero console errors on every run.
  **found 1, built same session:** the ride never reached space — the coast
  caption promises "Stars, without twinkle, crowd the black" but the sky dome
  paints its own light (`fog:false, toneMapped:false`) and nothing darkened
  it, and `rideStars` was a 160-point spiral column that from coast height
  puts ~6 dots in the view cone. Fix: the ride darkens the silo's dome with
  the same `darkAt` law as fog/sun (dome tagged `skyOf` per node so only the
  silo's sky darkens; reentry restores; `gotoNode` restores + drops the cache
  so a cut-short ride never leaks), and `rideStars` rebuilt as a 420-point
  golden-angle shell + 360-point tilted river-band (additive, `depthWrite:
  false`). Proven by the ascent/coast phase pair at 1280×720 + post-ride dock
  frame (no leak). Honest residual recorded, not built: the coast caption's
  "small dark leaf with a pale ring of surf" clause needs a ride-driven pitch
  law (camera is horizontal per node) — a design call, not a scout fix.
  Two harness traps patched en route: `doClick` is gated by
  `panelOpen || bookOpen`; `boardRocket`/`igniteRocket` are spot acts, not
  free actions.

## Rules of the road confirmed

- Scout round 16 (#9965) swept all 28 settled arrival frames — round 17 must
  not re-hunt them.
- Landscape rotate-hint does not reproduce: landscape is a supported play
  state, ruled not-a-gap.
- `buildWorld` coexists all node views under one root (GAP=4000) — a bare
  `userData.sky` traverse grabs whichever dome came first; tag by node id.
- A `const` cache declared after a function that runs synchronously at mount
  (`gotoNode` at mount) TDZ-crashes — declare the cache above the caller.

## Open items for the next lane

- MYST coast-caption leaf clause (ride-driven pitch law or island proxy) —
  design call for Jon or the director hat; recorded in the README bullet.
- Nothing else queued from this lane: #9943 is QA-lane-owned, #10009 is
  slot c's, slot a is in TIDAL RUSH.

## Session facts

- Slot b = M3 Studio 2, dev port 5178 (server stopped at wrap).
- Scratch: `/tmp/forge/scratch/b/20261222-044214` (drivers: `myst-scout.mjs`,
  `myst-scout2.mjs`, `myst-ride.mjs`; shots under `shots/`).
- Gates on #10022: mystcheck 1241/0, eslint clean, build green, scope pass.
