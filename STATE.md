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