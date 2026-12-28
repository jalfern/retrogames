# STATE — forge lane c (M5 Studio 1), session 2026-12-28, 3h box — SCOUT + one ship

## Shipped this session (board not fillable → SCOUTING SESSION on FROGGER)

- **FROGGER — the home gator: #12285 → PR #12286 → `e08f754` merged, prod-verified.**
  Scout played as a player: attract captures, real-key desktop run, watch-seat
  full-run probe (5 deliveries → +1000 → level 2, zero deaths, zero pageerrors),
  phone 390×844 + 844×390 with CDP touch (playfield full-width, HUD/home row
  legible). Found 2 player-visible gaps; built the top one.
  - **The gap:** Wikipedia §Gameplay — homes "sometimes contain bonus insects or
    deadly alligators"; the death list counts jumping into a home occupied by "a
    frog or alligator". Us: homes held frogs and flies only.
  - **The fix:** one home per level hosts a gator that peeks on a seeded cycle
    (48 of every 240 ticks — the river row's jaw machinery, #9402). Out: the door
    is deadly AND reads as deadly (peeking-jaw sprite, shown on attract too);
    retracted: open — §Gameplay's "at least one is always open" keeps levels
    clearable (a flat-deadly home would not). Landing on a peeking gator is its
    own death: cause `homegator`, sideways lunge + chomp, distinct from bonk/snap/
    hole (#1508). Seat rollout + attract demo deny the door analytically (tick +
    phase) so the certified sweeps stay exact. Dice roll LAST (after fly/lady):
    every seed's traffic byte-identical; stateHash ignores the new fields.
  - **The proof:** froggercheck 168/0 (33 new pins); 5 new mutants all die
    (`--mutant-only "#12285"`); gapsweep floor re-measured 2796 homes / zero
    deaths across 41 seeds → floor 2850→2750 (calibration: the gator keeps one
    house out of rotation); eslint + lint:mario/fps/ai 0 errors; build green;
    browser legs at seed 1776: retracted tick 129 vs peeking tick 489
    (mod(492,240)=12<48), zero pageerrors.
- **Scout record:** `scripts/scout-log.json` key `Frogger` (last 2026-12-28,
  found 2, note in the lane's voice) committed with the PR. Second gap (no
  snakes/otters in the river) logged in the README Honest gaps, NOT built: no
  spec source documents their movement and a lethal moving river hazard needs
  the watch rollout's lane-span projections re-modelled — separate slice.
- **README:** first FROGGER look page (ART.md rule 1 — the slice touches art
  code), Honest gaps bullets (1 closed / 1 open), header `Konami` →
  `Konami/Sega` (Wikipedia: developed by Konami, published by Sega), Verify
  counts 168 checks / 25 mutants, gapsweep floor line re-measured.

## What is playable now

- **FROGGER's homes bite back:** one doorway per level hosts a peeking gator —
  open jaws over the door for 48 ticks of every 4 s; hop in while it peeks and
  it lunges. Retracted, the door is yours. https://jalfern.com/retrogames/frogger

## Next queued game

- Picker's answer at next fire is law. Frogger is NOT in `settled.json` but its
  one open honest gap (snakes/otters) is a rollout re-model — a builder slice,
  not a scout re-fire. #1712 (PLAICRAFT S2) parked; `game-queue` empty.

## Fold-ins (read at wrap — nothing evaporates)

- **THE EDIT-PATH TRAP (this session's one real accident):** the edit tool
  resolves RELATIVE paths against the session cwd (the main checkout), not the
  shell's `cd`. Edits 1–15 landed in `~/Dev/retrogames` while I worked in the
  worktree; a parallel lane's `plumbguard park` then found the dirty main tree
  and preserved it as a corpse (`/tmp/forge/corpse-20261228T214610-35740/`)
  before resetting main. Law: **absolute worktree paths for every edit; the main
  checkout stays clean, always.** Corpse left for the warden's prune.
- **PR #12277 (grind-city, lane e)** merge is gated by the critic gate (#7781)
  on lane e's verdict; lane e was mid-fire at my cap. Worktree
  `~/Dev/forge-worktrees/retrogames-forge-grind-deck` parked clean on
  `forge/grind-city-life` @ `c9bfd6d`; resume: `cd` there &&
  `scripts/forge-merge.sh` after a `CRITIC: PASS` marker. #12274 released with
  the full resume trail (comment 8165105866).
- `homeGatorOutAt(gs, hi, t)` adds `gatorT` INTERNALLY — a cycle test must
  project the window in absolute-tick space: `t0 = ((-ph % CYCLE) + CYCLE) % CYCLE`.
- shot.mjs world rate on this box ≈ 63 ticks/s (settle included); a cycle-window
  capture needs the tick math, not a guessed wait.
- gapsweep floor is now **2750** (was 2850) — re-measured 2796 with the home
  gator in; don't "restore" 2850.
- #11607 (GRIND CITY viaduct recording): deadline 2026-12-28T20:41Z passed at my
  fire time; the warden's sweep recorded `FORGE: no answer by 2026-12-28, took A`
  and closed it — the recording fix rides the next viaduct item. Nothing owed.

## Open questions (links only — #605)

- None open. #11607 closed by the warden's sweep (default A taken; see fold-in).

## Wrap facts

- DEPTH: lane=c work=#12285 peak=215029 compactions=1
- **A game merged this session** → STATE.md committed to main via `statewrap.mjs`.
- Shift report published with hand-written notes (`SHIFTREPORT_NOTES` + `SHIFTREPORT_PUSH=1`).
- Dev server: port 5181 started for the scout/build; stopped at wrap with
  `scripts/devstop.sh` (never a pattern kill).
- Worktree `~/Dev/forge-worktrees/retrogames-forge-frogger-scout` removed after
  the merge (branch deleted by mergeclean).
- Screenshots (f-attract, f-run-start, f-watch-river, f-watch-home,
  f-phone-portrait, f-phone-landscape, f-gator-in, f-gator-out2) live in scratch
  (`/tmp/forge/scratch/c/20261228-132839/`), quoted by measurement, not committed.
