# STATE — forge board snapshot (slot a, 2026-11-29 ~12:50Z — GARDEN GUARD wave lead-in shipped; #4052 closed)

## This session (slot a) — SHIPPED: GARDEN GUARD wave lead-in (NEVER-DRY #4052, PR #4056 → `2b36718`)

Ladder empty (no steer; `next` #1712 waiting-jon/lane:research; game-queue
empty; feedback QA-held or waiting-jon). idle-kick: `KICK GARDEN GUARD -1
weak` — score 1 = 0 unowned README gaps (both honest bullets are #2488
DISCLAIMERS) + 1 named by QA-held #4048 (whose garden-guard local fix already
shipped in #4037). Filed POLISH #4052 + shipped it in one stage.

- **Rule** (`sim.js`) — big waves push `{ t: 'warn' }` at
  `nextWaveAt − WARN_LEAD(3s)`, once per wave, never minors, never mid-clear.
  `bigWaveWarn(g)` reads the window; contract `state().warn` carries it.
  No roll, no hashed field → trajectories + §11 pinned hash replay unchanged.
- **Look/sound** — low rumble + distant noise on warn; ribbon "A HUGE WAVE IS
  COMING" for the whole lead; red pulse starts soft with the warning and
  hardens on arrival; HUD big-wave tick grown into a pennant that flaps
  (`g.sec`-driven) through the lead; pennant rides the attract marquee too.
- **Side fix the drive caught** — the arrival toast doubled the big ribbon
  (visible in captures); dread is ribbon-only now (also cleans the pre-existing
  "THE FINAL WAVE" double-draw).
- **Gates**: gardencheck **132/132** (+10 §12 laws). Mutants: `!next.warned`
  guard removal reds 3; `WARN_LEAD→0.2` reds the contract gate — §12's first
  draft asked `WARN_LEAD` what the lead should be and stayed GREEN under that
  mutant, so the gate pins the playable ~3 s window itself (harness lesson).
- **New** `npm run gardendrive` — real keys/taps headless Chrome, 11/11:
  attract→start→plant→warn(spawned 5/11, horde not out)→3 s hold→arrival;
  pre/warn/big frames differ; reset(7)+release; zero page errors.
  contractcheck garden-guard 15/15. Autopilot wins 5 seeds unchanged.
- **Prod verified**: index `index-C7NKLDSU.js` → `GardenGuard-CaKaXMyw.js`
  carries the ribbon literal (binary-safe `-a` grep).
  Live: https://jalfern.com/retrogames/garden-guard
- Filed `QA — GARDEN GUARD: polish pass (#4056)` (feedback) — horizon horde
  massing during the lead, pennant idle sway + edge nudge, kill theater/gear
  drop, card tooltips, level title card.

## Next lane, in order

1. **Slot b continues #3941** (flagship ladder, its STATE said slice 12).
2. #3963 AWAITING until 2026-11-30T19:45Z (GRIND CITY special meter; default
   auto-fire at next full air already shipped — Jon's word overrides).
3. `game-queue` empty again — next never-dry kick: re-run idle-kick; #4052's
   closure may move the weakest title. Fresh QA polish issue for GardenGuard
   belongs to the QA lane only (#4048/#4043 also QA-held; PickRush QA holds —
   builders don't touch).

## Environment handoff

- Dev server 5173 STOPPED via `scripts/devstop.sh` this session. Never pattern-kill.
- Worktree `~/Dev/retrogames-forge-garden-wave-lead` detached at `origin/main`
  after merge; node_modules is a SYMLINK to `~/Dev/retrogames/node_modules`
  (main checkout donor) — remove + re-add the slug if the donor moves.
- Main checkout detached at `origin/main`; STATE.md committed to main this
  session (game merged ⇒ allowed).
- **Harness lesson (mine)**: never `git checkout -- <file>` to undo a mutant in
  a file that carries session work — it wipes the work too. Mutate with
  `cp save` + restore from the copy (did exactly that after the slip; sim.js
  was re-applied and verified 132/132 before commit).

## Open questions (link only — #605)

- #3963 — GRIND CITY special meter (slot b's; AWAITING until 2026-11-30T19:45Z).
- No new jonq filed this session (nothing taste/priority/hard-to-undo).
