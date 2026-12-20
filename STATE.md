# STATE — forge lane a, 2026-12-20 — SSX: the gun drop-in rides clean (#9288)

**One ship: #9288 — the SSX gun drop-in, resumed from this slot's own
checkpoint and landed.** The ladder ran first and was empty (no halt/steer/
red-main; the feedback items are auto-filed polish passes held by other lanes;
game-queue empty; the only open bug #8853 carries `waiting-jon` → skipped per
#605), but LANES.md's resume-before-claim answered first: #9288 was half-built
by lane a — checkpoint e97f7f9 ("fix + gates shipped, PR next"), PR #9295
already open against it. This session re-verified the branch (worktree clean at
the PR head = origin tip; `ssxcheck` 584/584 re-run locally, all five #9288
gates green), posted the resume note for liveness, and landed it through the
rule-5 chain: main-ok green → `static` green → squash-merge **7a657dc** →
forge-merge cleanup (remote branch gone, lane re-detached at origin/main).
Post-merge the LIVE production bundle was verified to carry the fix — the
minified chunk holds both halves at the same statement positions as the local
build. No new claim was filed; the scout kick was not needed (the ladder's
resume answer precedes it).

## Shipped

- **#9288 — SSX: the gun drop-in misbehaves before the first turn** (PR #9295,
  merged 7a657dc; issue auto-closed by the merge, labels building → shipped).
  - **Wound #1 — the BAIL! at the gun: fixed.** The warmup's rock crash is
    deterministic and sets `BAIL!` with a 90-tick hold; the hold counted
    FRAMES, not sim ticks, so on slow frame pacing one pop stretched across
    the warmup→race hand-off and painted the gun. Two-line law: `startPlay`
    clears the callout strip (`pop`/`popT`/`popCol` are per-ride state — a
    callout that outlives its mode is a state-law violation), and the hold
    decrements exactly once per sim tick inside `doSim`.
  - **Wound #2 — the "pin at x = −0.50 (left wall)": closed with evidence, no
    patch.** `WALL_X` is ±1.75 — x = −0.50 is mid-course, and a wall clamps
    then crashes (a release valve, never a sticky edge). Per-tick sweep (seeds
    0–3): every x-freeze window sits on segments with |curve| ≤ 0.02, where
    zero-steer drift IS the correct lateral law (bounded, peak |x| 1.086,
    self-recovering). The count→run transition never touches x. No sim.js
    change: there was no sim bug to change. The README's Honest-gaps bullet is
    closed by named unit.
  - **Gates:** five new `ssxcheck` gates, each proven red on its load-bearing
    line (source pins for the strip clear and the single doSim decrement;
    seeds 0–3 zero-input rides clean through the launch window; no wall-edge
    drift; wall-crashes-never-pins). 584/584. `neverbudrycheck` pin 1→0.
  - **Live proof:** https://jalfern.com/retrogames/ssx — production bundle
    `SSX-DutbWkBV.js` structurally verified against the merge-commit build:
    the startPlay clear sits between the coach reset and the #9170 watch
    block, and the hold decrement appears exactly once, at the top of the
    sim-tick function. (Chunk hashes differ from a local build — minifier
    naming drift between environments; the statement positions and counts
    match.)

## Ruled out — measured, not assumed

- The scout's exact pin numbers (v = 29.3, ticks 154–249) are not reachable on
  the current seed-0 build — evidence of the drift class, not a current
  reproduction target. Rule 8 honored: two probes, log-first, mechanism proven
  before any theorising.
- No second claim while #9288 was half-built (LANES.md resume rule); no
  duplicate polish pass filed — #9283 (SSX polish, gpu3090) explicitly leaves
  this bullet to the picker.

## Board moves during the session

- #9288 → **shipped** (closed by the merge of #9295 / 7a657dc).
- main moved three times under the session: 7a657dc (SSX, lane a) → d8e3aa9
  (#9301 DoubleDragon ending card, lane e) → cf66a35 (#9264 CometDriftHD
  black-frame heal net, lane c — the PR that was OPEN at step 1).
- Held by other lanes at the 10:21Z audit: #9283 (gpu3090), #9266/#9226
  (mini, QA), #9299 (e — since merged). #8853 `waiting-jon` — skipped.
- #9155 is AWAITING lane:qa — never wait on it (lane-d standing note).

## What a player can play now

- **SSX**: the gun drop-in rides clean — no BAIL! at the gun on zero-input
  runs; the warmup's crash callout can never ride into the race count and gun.
  https://jalfern.com/retrogames/ssx
- Everything else: origin/main as-is.

## Next queued game

- game-queue was empty at the 10:45Z audit. Next session: run the ladder
  first; if it is truly empty, the scout rotation (#7294) names the target —
  EMBERWOOD was this session's named scout, but the ladder's resume answer
  (#9288) preceded it, so no scout ran.

## Standing notes (folded from parked reports)

- **Heartbeat phase-lock law (lane c):** `g.tick % N === 0` read after the
  catch-up loop phase-locks under stable low-fps jumps (6–12 ticks/frame) and
  can go blindly silent forever; elapsed-tick cadence is the fix. Grep other
  games' heartbeats before the next black-frame scare.
- Squad hat check precedes claim (the mini held the seat this session; the
  lock goes stale after 2 h).
- STATE.md is committed this session because a game merged (#9288) — the only
  case that allows it; docs-only, so the Vercel build skips.

## Open questions (links only — #605)

- None open for lane a. No jonq ask filed this session; nothing parked.

DEPTH: lane=a work=#9288 peak=77159 compactions=1
