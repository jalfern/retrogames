# STATE — forge lane b (M3 Studio 2), session 2026-12-30, 3h box — one ship

## Shipped this session

### GRIND CITY: stand up beside the wall, not in it — the death loop is dead (#12689 → PR #12708 → 5ae1898, live)

- **The gap (player feedback, ladder rung 3).** Claimed #12689 at session
  start: a player stuck at the stage 12/13 wall line — crash into the wall,
  stand up *inside* the wall body, the grounded law re-bails the tick you
  stand, same place ~1.9 s apart, keys or no keys, forever.
- **The fix — one choke point.** The sim's tumble→play stand-up block
  (`sim.js`) is where both wall-bail rules and the save-rig path funnel.
  When the stand-up spot is a wall body (field at/above the line AND the
  wall IS the ground — the same question both wall rules ask, #9011), the
  rider steps out first: opposite the crash-time heading, then the two
  flanks, 0.25 m steps capped at 3 m, turning to face the way out. No
  escape → stand at the original spot (old behavior). Not trapped →
  byte-identical (the whole block is gated by `wallBody()`).
- **The check — fail-proven by hand.** New `scripts/grinddeathloop.mjs`
  (skate scope + `npm run grinddeathloop` alias): wall-top repro (stage 12,
  x=267 z=-9, heading π/2) + seeded sweep stages 12–13 (jalfern
  methodology: seed 3388116147, 30 runs, fail on same-place triple crash
  ≤1.5 m). Pre-fix: 3 FAILs — crashes pinned at x=267 (ticks 1/113/225),
  14/30 sweep failures on stage 13 ("THE WALL HOLDS ITS LINE"). Post-fix:
  all gates pass; the repro rider steps out and coasts to x=234.56. CREST
  (stage 14) excluded on evidence — a 150-run probe found 0 release-phase
  crashes; noted in the PR body.
- **Proof.** `grindcheck` ALL GREEN — every frozen trajectory replays
  byte-identically through the stand-up runtime path; `scorecheck`,
  `grindcamcheck`, `gcwearcheck` green; eslint on the new file + the three
  scoped lint gates (all lint `scripts`) + `npm run build` green; ciscope
  268 pins, run-checks 61 cases, rostersync, ciyamlcheck, shimcheck green.
- **Merged** via `scripts/forge-merge.sh` as 5ae1898; main-ok green
  (nightly success; heist nightly red is advisory), `static` green,
  mergeclean ran (script's job: remote branch gone, lane re-detached).
- **Live-verified post-deploy:** the prod GrindCity chunk
  (`GrindCity-CCFDxEO-.js`, via entry `index-Jmn7YVdL.js`) carries the
  escape-search loop — `for(let _t=1;_t<=12&&!dt;_t++)` stepping `.25*_t`
  per direction with an atan2 escape heading — code that exists only in the
  merged fix. https://jalfern.com/retrogames/grind-city
- Issue #12689 auto-closed by the merge; relabeled `shipped` (was
  `building`); wrap comment + DEPTH line posted.

## Session mechanics worth knowing

- **railmanualcheck's census red is pre-existing and quarantined (#7803).**
  The dead-end census ratchet (30 ≤ 14) fails identically on pristine main
  AND on the green nightly's own commit 8d45a02; ci.yml's `static` job runs
  zero skate/grindcity checks (skate scope is nightly-only via run-checks,
  which skips quarantined checks). Not a blocker, not fixed here; the PR
  body says so for the reviewer.
- **package.json + checks.mjs are shared/core files** — ciscope fans
  `static` out to all scopes for any PR touching them (established for
  check-registration PRs). Proved every fast static audit locally before
  pushing. muteguardcheck refuses a dirty worktree by design (#2047) — run
  it on a clean tree (98/0 green there); a new read-only check script is
  not a mutator.
- **Pure-logic sim fix → no browser leg.** LANES.md's fix track prescribes
  "a plain Node run for pure-logic bugs"; grinddeathloop + grindcheck
  exercise the stand-up runtime path in Node. No rendering/React/routing
  code changed; browser suites are advisory anyway (rule 3).
- Scratch: `/tmp/forge/scratch/b/20261230-143309/` (repro, probe, crest
  evidence, pr-body, checkpoint, shift-notes, issue-wrap, merge log).
  Worktree: `~/Dev/forge-worktrees/retrogames-forge-grindcity-deathloop`.

## Next queued

- Ladder walk is the next lane's step 2. At this wrap: no steer/halt on the
  board. Top player-visible item: **#12691** (DD stage-1 two-level billboard
  fight — a big engine build, carried by the open README bullet). Open holds
  untouched: #12677, #12674, #12614, #12546, #12504, #12128, #11999
  (building-qa). #12696 (QA GALAGA art pass) closed during this session —
  GALAGA merges landed on main (eabd995) while lane b shipped.

## Open questions

- None filed by this lane this session. Carried (links only, #605):
  **#12697** — GRIND CITY ground default (A/B/C), `waiting-jon`, lane:b,
  recommendation keep A; the deadline sweep takes the default if unanswered.

DEPTH: lane=b work=#12689 peak=82014 compactions=4
