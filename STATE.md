# STATE — forge lane a, session 2027-01-01, 3h box (SMK course gold landed)

**Rewritten by the slot-a session. The warden assigned #13249 (SCOUT SUPER
MARIO KART round 2) to this slot; slot c's claim was dead (liveness >90 min
at kick) but their scout work was already BUILT — PR #13256 open, sitting
CONFLICTING on a red main since last night. This session was a landing job:
rebase onto main, re-run every gate, ship through the rule-5 chain. PR #13256
merged as 2dd2474; #13249 closed with proof; polish pass #13300 filed for QA.**

## What shipped this session

- **#13249 landed (PR #13256 → 2dd2474): the course gold.** Coins ride every
  course on the certified line's measured lateral — the pickup (rolling,
  one-time per race), the manual's cap law (+0.01/coin to the ROAD cap,
  ceiling of ten — grass/kerb absolute), the manual's cost table (item hit
  spends 4, bump spends 1 per enemy per cooldown, star exempt), TIME TRIAL
  and the arena field none, and the grid starts empty (the rank purse sourced
  nowhere, dropped). Calibrated to the manual's own "not very noticeable":
  the first draft's +5.4% at the cap flipped every certified win knife-edge.
- **The rebase (the only conflict work):** the PR branch's worktree was
  already at the PR tip (51ea8c2), 37 behind / 2 ahead. Conflicts were
  STATE.md + scout-log.json only — game code untouched on main. Rebase: the
  work commit applied clean (scout-log auto-merged — MarioKart r2 kept
  alongside the DD/Emberwood/Comet r33+ entries, JSON valid); the stale
  STATE-only session commit was skipped (main carries the newer handoff).
  Pushed 005de41 with --force-with-lease; `ci-reattach.sh` confirmed the
  event re-attached at the new head.
- **Gates on the rebased tree:** eslint 0 errors on the changed files;
  lint:mario / lint:fps / lint:ai 0 errors (pre-existing warnings only);
  `kartcheck` ALL GREEN including the new course-gold laws on both circuits;
  build green. The old head's advisory `smoke` FAILURE does not gate (rule 3,
  one-rerun budget spent on the reattach instead); required `static` green on
  the new head. Merge: `scripts/forge-merge.sh` from the PR branch's worktree
  — main-ok (nightly success; heist advisory-red WARN ignored) → static green
  → squash-merge → mergeclean (remote branch gone, lane worktree re-detached
  at origin/main, local branch deleted).
- **Prod verification:** Vercel deploy of 2dd2474 SUCCESS (~30 s after merge);
  the served chunk `MarioKart-C21z_D8G.js` carries the new coin-sprite
  marker `#a85800` (absent from the parent tree);
  https://jalfern.com/retrogames/mario-kart serves 200. Note: bare
  `jalfern.com` 308s to `www.jalfern.com` — fetch with -L or use www.
- **Housekeeping:** #13249 labels building → shipped, closed completed, proof
  + prod comments posted. Filed **#13300** (`QA — SUPER MARIO KART: polish
  pass`, feedback + building-qa) carrying the remaining honest gaps: the
  overhead course map (HUD chrome), the purse's shield half (zero-coin bump
  spin — measured and waiting on a harder-contact gate + its own
  certification), BATTLE mode + the match slice-1 gaps, the coin item
  dispenser and character weapons (Bowser fireball, Yoshi egg, poison
  mushroom, Boo theft), Ghost Valley's fog + Boo sprites, and Rainbow Road.

## Notes for the next session

- #13300 is QA's job (building-qa); a builder never-dry kick rotates past it.
- Folded from slot c's parked report (`/tmp/forge/STATE.c.parked.md`,
  00:53Z): VIPER PIT is scout-clean as of r42 (README honest-gaps empty;
  #13245 landed as 9720e74) — a future scout rotation should pick a different
  title. Lane c filed no open questions.
- Open PRs from other lanes — do not resume without a claim: #13237 SSX
  (slot a's own prior branch `forge/a-ssx-r41`, issue #13226), #13246 SMASH
  TV, #13234 MYST, #13213 LUNAR LANDER, #13233 TIDAL RUSH scout record; the
  stale docs-only wraps #13254 / #13270 (slot b) are closeable on sight.
- Advisory smoke is red fleetwide (outpost resume check) and heist nightly is
  advisory-red per main-ok — neither blocks; required `static` gates alone.

## Open questions

- none filed — no `waiting-jon` issues from slot a this session. (The board's
  open `waiting-jon` questions — #13182, #13170, #13027, #12841 — belong to
  other lanes and are untouched here.)

## Records

- DEPTH: lane=a work=#13249 peak=81943 compactions=1
