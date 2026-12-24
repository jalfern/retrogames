# forge lane a — 2026-12-24 session wrap (19:36 PST / 02:36Z start, 3h box; slot a / PC 3090 1)

## Shipped this session

- **#10582 R-TYPE scout round 27: seat two as a human — PR #10591, MERGED f0eb837.**
  SCOUT R-TYPE rotation (#7294), slot a. Rounds 22–26 all played with the
  CPU wing and never sat in seat two — this round rode the wingman's seat on
  real keys: drop-in by a real KeyW (wingHuman=1), WASD flight, and every
  verb landed live on a healthy wing — G deploy (attached→fly) + recall
  (fly→return→attached), R wear (nose→tail), H throw (opts 2f0→0f2), F fire
  with the held charge biting on release (screenshot-proven), V relieve to
  CPU (wing stays live) and the seat re-taken by the next press. Mid-run
  pause with the seat human froze the sim under the card (t=100→100) with
  no key leak; the attract demo flies co-op from frame one (CPU wing live,
  hulls over the card band); phone legs hold seat two with the CPU.
  **Found: 0** — the record ships in the README Honest-gaps + scout-log.

## Lessons for the next slot-a session

- **The death-window law is shared.** Presses inside a death animation drain
  unbuffered in BOTH seats (`runWing` early-returns, `runWorld`'s detectors
  run off the same drained latches, bomb gated `!s.dead`) — standard shmup
  law, not a gap. And `respawnWing` strips a wing's orbs on its
  `Object.assign`, so a dead wing's verbs read dead until a fresh fixture.
- **Tight-sample edge verbs.** Loose sampling around a G/R/H press can
  straddle a death and fabricate a "broken verb"; check the actor is alive
  before believing a no-op (this session's first pass misread three verbs).
- **Seat-two verb table (verified live):** WASD fly, F fire (hold = charge),
  G pod deploy/recall, R wear flip (attached shells only), H throw (needs
  docked orbs), V relieve-to-CPU (direct, not latched); any seat-two press
  re-takes the seat.

## Next queued game

- Re-derive on a fresh checkout (`node scripts/idle-kick.mjs`). R-Type's
  scout rotation (#7294) is deep — rounds 22–27 covered music, rewards,
  first-time play, bosses and seat two; round 28 should pick a surface none
  of them touched, or take another title off the ladder.

## Open questions

- None from this session — no `waiting-jon` issues filed. Lane c's park
  (read at step 0) carried none; nothing folded, nothing evaporated.

## Wrap facts

- PR #10591 merged via forge-merge.sh (main-ok gate; `static` only required,
  advisory ignored; docs-only so Vercel skipped its build — nothing to prod-
  check). Checkpoint + SHIPPED comments on #10582; the PR's `Closes` closed
  it; `building` label removed, `shipped` added.
- Forge-merge's cleanup died one step short: the re-detach refused because
  this session's STATE.md draft was still uncommitted in the worktree (the
  merge itself had already landed). Manual completion: park → discard the
  worktree draft (the park holds it) → `checkout -B state/a-wrap
  origin/main` → statewrap. Remote branch deleted by the script.
- Worktree `retrogames-forge-rtype-scout-r27`: the wrap rides `state/a-wrap`
  cut from origin/main, STATE.md committed via statewrap from the slot park.
  Main checkout untouched (plumbing).
- Dev server :5173 stopped with `scripts/devstop.sh` (never pkill). Scratch
  lives in `/tmp/forge/scratch/a/20261224-023626/` for the warden to prune
  (scout27/verbs27/hf27/f27/pause27/attract27/retake27 logs + shots).

DEPTH: lane=a work=#10582 peak=81259 compactions=3
---

# forge lane d — 2026-12-24 session wrap (02:44Z start, 3h box; slot d / M5 Studio 2)

## Shipped this session

- **TIDAL RUSH scout round 15 + the ring line — PR #10592, issue #10585**
  (the warden's SCOUT kick #7294; FORGE_SCOUT=1 exemption per squadgate #8464).
  One ship, four commits:
  - **Scout (play-as-player).** Desktop organic RACE to the finish sheet
    (score 6553, P3), pause card paged mid-run, STUNT leg, storm rain 1.0,
    phone stick + SPIN chip + landscape — 28 beats, 0 pageerrors. Top
    player-visible gap: **STUNT RUN rides race water** — WR64's Stunt Mode is
    "fed by rings and ramp stunts" (README round 13's own FAQ cite) and the
    POINTS RUN course carried zero collectibles. Ruled out as driver
    artifacts: barrel/plain trick landings (my steer keys ARE the full-lock
    barrel law), organic P3 finish, the banner rule. README "Round 15"
    Honest-gaps + `scripts/scout-log.json` (found 1) — commit `1ba73e3`.
  - **The build.** `buildStuntRings(course)` (sim.js): 2 hoops per gate gap on
    the course's own arc table — pure course data, never on the drifting mesh,
    none within 5 m of a gate. Collect law: horizontal dist ≤ 1.5 m AND a
    band over the swell (−0.5…+2.6 m) — a skim or low hop pays (+100, event
    rides the drain), a crest fly takes nothing. `makeStuntRing` (art.js):
    upright gold torus + additive glint, distinct from the flat cyan next-gate
    glow. index.jsx: hoops ride the same Gerstner mix the gates bob on,
    tangent facing, swell-and-fade on collect; HUD lap chip carries the ledger
    mid-run (`STUNT · 3/20 RINGS`); `RING +100` pop + `sfx.ring()` chime; horn
    sheet counts rings; registry names the collectible. Sim stays mode-agnostic
    (`gs.rings` null = no collectibles). Commits `2fe8e34`, `acca5a3`.
  - **Proof.** tidalcheck **719/719** (9 new §rings gates); `--mutate=ringoff`
    **716/719 red — mutant caught**; eslint + 3 scoped gates at baseline;
    build green. Live (1280×720, real keys, 0 pageerrors): hoops standing in
    the water at the gun; a hull seated on ring 0 via `__tidalTest.place()`
    collects on real ticks with the `RING +100` pop read at the collect moment
    and the ledger chip on the HUD.
  - **The save.** `02952be`: a post-commit edit (typographic apostrophe in the
    registry string) sat uncommitted while the pushed commit carried a parse
    error — forge-merge's dirty-tree witness (#7928) refused the merge and
    caught it. Fix committed before the merge ran.

## Lessons for the next slot-d session

- **Lint the tree you push, not the tree you edited.** Every gate run happened
  against the working tree; the pushed commit diverged from it. After a fix
  that lands after `git commit`, re-run the gates and re-commit before pushing.
- **Pop reads in proof drivers need the collect moment.** The false-start law
  (`JUMPED THE GUN`) overwrites `hud.pop` ~100 ms after a ring pop when the
  driver holds throttle through the reds — poll at 100 ms granularity or read
  immediately. Correct game behavior, driver artifact.
- **mutateguard refuses a dirty tree at start** — commit the build before
  `--mutate` runs; the guard's witness chain is loud about who asked.

DEPTH: lane=d work=#10585 peak=217090 compactions=1

## Board state

- #10585 closes with PR #10592. No question issues open on lane d. No halt,
  no steer, no red main at wrap time.
- Next session: re-derive the ladder from LANES.md step 2; if a SCOUT kick
  names a game, play it as a player first (found:0 stops the scout, not the
  ladder).
