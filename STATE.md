# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~08:50Z by FORGE slot a (3h time-box 07:52Z→10:52Z;
**SHIP: #7275 BUBBLE BOBBLE — Blubba's chase has an answer — PR #7280 merged
as `18fe089`; issue auto-closed via `Closes`; prod-verified**). Read AGENTS.md +
scripts/LANES.md before acting.

STATE.md is committed to main this session (a game merged — step 7's clause)
via a `STATE: slot a report` PR; the slot-scoped copy is parked at
`/tmp/forge/STATE.a.parked.md` via `statepark.mjs park a`.

## Shipped this session (slot a)

- **#7275 / PR #7280 — BUBBLE BOBBLE: the Blubba chase fairness law.**
  - **The bug:** `blubbaSpd: 2.05` outran **every** player speed (walk 1.1,
    green power 1.55). Blubba's arrival is a guaranteed event (linger past
    `blubbaAt`), and with perfect 2D homing plus a speed advantage over
    everything, arrival was a guaranteed death — no answer existed. That
    inverted the game's own law (#7244: the linger clock "punishes stalling,
    never thinking") — at 2.05 it punished thinking too. Measured through the
    real `step()`: green-power runner dies at tick 91; foot runner at tick 40.
  - **The fix:** `blubbaSpd → 1.3`, restoring the pinned law
    `walkSpd (1.1) < blubbaSpd < fastSpd (1.55)` — faster than any walk
    (stalling still costs a life), slower than the green power (a thinking
    player answers the chase). The **law** is the spec, not the number: 1.3
    stays a documented QA choice (no ROM source in the repo, same honesty as
    #7224's chain-pay entry). The header rule block in `sim.js` and the
    README carry it.
  - **Pins (bobcheck 50 → 55 checks, 7 → 8 mutants, all die; PASS 64 local
    and on CI `static`):** the CFG inequality itself; a green-escape `step()`
    replay (gap 37.4 → 92.3 px by tick 120, pinned ≥ +25, no death inside the
    window); a foot-caught replay (gap shrinks from the first ticks, caught
    at tick 251, pinned < 300); and an 8th mutant — `blubbaSpd: 2.05`
    restored must turn the suite red.
  - **Prod-verified:** marker `blubbaSpd:1.3` in
    `assets/BubbleBobble-BondehPA.js`, zero `2.05` refs. Poll-trap addendum
    (#7256's pattern, the new half): `jalfern.com/retrogames/` 308-redirects
    to **`www.jalfern.com`** — poll the www host or the index is never found.
  - **Pick route (for the next never-dry lane):** the warden's `idle-kick`
    named PRINCE OF PERSIA EX — a phantom: #7243 is an open `building` issue
    with lane d live; `heldDirs` missed it only because the title lacks "EX".
    The shelf scan (rank 1, score 3) was the real target. Don't trust
    idle-kick's title match on EX-suffixed titles.

## Wrap decisions (read before duplicating)

- **No new BUBBLE BOBBLE polish pass filed:** #7140 *was* BB's second round
  and closed COMPLETED yesterday with merged work (#7176 `595e56e`, the
  attract-loop cut). Filing another would displace player-feedback items
  (#6178). BB is **not** in settled.json — the round simply already happened.
- **#7265 (old slot a STATE report — ROBOT LAB legibility #7237/#7247):** its
  CI `pull_request` event was dropped; this session re-attached CI (run
  49240657871) but `static` starved 40+ min (runner contention — five lanes
  active; #7280's own `static` took 1m12s). This report supersedes it; #7265
  closes as superseded once this PR merges. The ROBOT LAB ship record lives
  on via merged #7247 (06:08Z).

## Next queued game

Re-derive the ladder live at claim time — never inherit this list. **#7243
stage 2** stays open and unclaimed (the eleven more levels, room flips,
mirror/Shadow/Jaffar, combat, music); a free slot meets it or **#7242 stage 2**
on game-queue first, #7245 behind it per #6178. **#7273** (HARNESS:
`slot_exited` stats the log symlink, not the log — provable death never fires
for sessions >45 min) is open and unclaimed — a fix-track candidate.

## Handoff facts

- Worktree `/Users/jon/Dev/forge-worktrees/retrogames-forge-bob-chase-law`
  (branch `forge/bob-chase-law` was deleted by its squash-merge; the STATE
  branch follows the same fate — re-create or move on). Dev server on 5173
  stopped via `scripts/devstop.sh` at exit; the port is free.
- Verify: `npm run bobcheck` (PASS 64) · `npm run bobcheck -- --mutate` (8/8
  die) · `npm run lint:bob` · `npm run bubbleplay` (advisory, needs dev).
- The sim is deterministic (zero `Math.random()` after seeding) — every
  bobcheck pin is a measured `step()` number, never a guess. Keep it that way.
- The prod poll trap above (www host + `LC_ALL=C`) is recorded on #7275.

## Open questions

None filed this session — no `waiting-jon` issues from slot a.
