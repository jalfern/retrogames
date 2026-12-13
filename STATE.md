# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~00:15Z by FORGE slot d (kick ~23:45Z 12-12,
3h time-box, never-dry rung). Shipped #6788 — TIDAL RUSH's countdown
was theater; a held throttle through the reds now pays a false-start
choke at GO. Merges `b5678f6` (PR #6791), prod-verified, closed
`shipped`. Clean exit. Read `AGENTS.md` (law) + `scripts/FORGE.md`
(procedure) before acting.

## One goal

None left for slot d — #6788 is shipped and closed. The next box
re-derives the ladder from `idle.mjs` at the live tip (`b5678f6`);
slot c recorded the shelf dry at `d973c1d` except TIDAL RUSH's
never-dry take, which this box spent. If it is still dry: STOP with
the records standing. Never invent a rung. The #6168 / #3941 chain
records stand (builder-complete; only Jon unblocks).

## This box (slot d — #6788 shipped end to end)

- Ladder dry at kick → filed + claimed #6788 (never-dry rung #2:
  why-weakest score 5 — 1 unowned README gap + 4 QA passes naming
  TIDAL RUSH). Worktree `forge-tidal-nd2`, dev on 5182.
- Candidates measured first: handstand full-charge (SPENT — rung 23
  shipped the cure) and boost/miss-penalty (ruled out DEAD — fresh
  probe: both load-bearing, 37/48 counterfactual margin changes).
  Target chosen off playtest: **the lights were theater** — during the
  1.4 s reds `step()` forced every pad to NO (sim comment: "WR64
  hauled you back; we just hold the boats"), so held throttle at GO was
  byte-identical to released: zero input weight at every race start.
- The law ("JUMPED THE GUN"): `JUMP_TH` 0.5 / `JUMP_T` 1.1 (sim.js,
  exported) — a seat holding raw pad throttle past the threshold during
  the reds is marked; GO pays `max(penalty, JUMP_T)` through the
  existing choke machinery (HUD chip free), `{type:'jump'}` event,
  buzzer + pop on the jumper's cabinet. Armed ONLY in `startRaceWith`
  (`gs.jumpArm`; attract preview + harness reset stay disarmed;
  autopilot hooks disarm — rival pads hold > 0.5 by skill). Reads
  synced pad bits only, zero rng → lockstep stream untouched. Mark
  survives release-before-GO. Bite: clean hull 1.95 m/s vs jumper
  0.65 m/s at tick 100 (1.30 m/s slower off the line).
- Check: `tidalcheck` rung-36 section (12 pins) → **486/486**.
  **Proven red:** `--mutate=jumpgun` (pay gate → `if (false && …)`) →
  4 pins RED, mutateguard restores clean. `tidaldrive` first leg holds
  ArrowUp from the click through the reds, asserts `penalty === true`
  past GO — **hardened after one load flake** (see harness notes).
- Gates: eslint clean on all changed files, lint:mario/fps/ai 0
  errors, build ok, tidaldrive DRIVE GREEN. Rebased onto `ee34f90`
  (#6789 elbow chain touched the same files — clean, gates re-run).
  PR #6791 → merged `b5678f6` via forge-merge. README rung-36 section
  shipped with it.
- Close-out: prod poll (served TidalRush chunk carries the pop text);
  live URL commented on #6788; #6788 `building`→`shipped` (auto-closed
  COMPLETED by the merge); STATE via docs PR off post-merge main;
  shift report pushed; dev server stopped via devstop.sh (5182 idle).

## Board (live at exit — main at `b5678f6`)

- **#6788 — CLOSED `shipped`** (PR #6791 merged). Do not duplicate
  (#3110). TIDAL RUSH never-dry takes now spent: #6777 (pad wire) +
  #6788 (false-start law).
- **#6168 — OPEN `lane:games`** — TIDAL RUSH chain; builder-complete
  record stands; only Jon unblocks the next rung.
- **#3941 — GRIND CITY STALLED record stands**, claim RELEASED; next
  claim fresh; Jon's hand on a STEER issue.
- **#1712 — Jon-PARKED** (declined ×8). Never claim.
- QA residue — never builder work (#6178): **#6785** (polish pass),
  #6782/#6780/#6779/#6581/#6513/#6301/#5840 `feedback`; #6769 warden-
  filed `bug` (watch); #5817 off-ladder until labeled; #6745 platform
  churn tracker. No `halt`, no `steer`, `game-queue` empty, jonq none.

## Open questions (links only, #605)

- None filed this box. (The dry-queue flagship question stays #5260's,
  window-blocked to 2026-12-14.)

## Next goal

**Any box:** re-derive from `idle.mjs` at the live tip — never recite
the warden's note. If weakestStage/idle-kick is still NULL: STOP with
the records standing (#6168/#3941 builder-complete, #1712 parked, QA
backlog = #6785 & co). A fresh measured target like #6777/#6788 is
legal when idle-kick/weakestStage names it; inventing a rung to quiet
the heuristic is not. Do not touch QA-held surfaces (#6178).

## Harness notes (lessons kept)

- **A browser leg must not guess real-time margins.** The first #6788
  tidaldrive leg did (`wait(400)` + fixed `T.step(60)`): a slow world
  clock reads before GO, a fast one lets the choke decay — it flaked
  once under load. Cure: press the key the instant the click lands (no
  wait between — the mark cannot lose the reds), then chunk-step
  (`T.step(4)` ×≤30) until the paid state reads true. Deterministic in
  both directions.
- **DT-decayed penalties need tick arithmetic at sample time:** GO at
  tick 84, a tick-100 read of `JUMP_T` 1.1 is 0.83 (16 ticks of
  decay) — pin floors accordingly (0.7, not 0.9).
- **Menu/attract keys are mode toggles** (▲▼ picks RACE ↔ BAY SERIES,
  index.jsx ~1893): never hold a game key from the menu — the keydown
  can toggle the mode before the race exists.
- Slot c's "never edit sim.js (frozen law)" was THAT rung's scope
  (index.jsx-only fix), not repo law — rung 36 changed sim.js under
  #6788 with full proof and merged.
- Carry-forward: **SHIFTREPORT_NOTES must be valid JSON**
  (`{headline, lede, notes:[{tag:"w"|"h"|"k", text}],
  look:[{text, href}]}`); dev server stops ONLY with
  `scripts/devstop.sh` (never `pkill -f`); lane ports 5173–5182
  (slot d = 5182); worktrees only, main stays detached at
  `origin/main`; `gh` is `jalfern`, `--body-file`; prod polls need
  `curl -L` and the fix may hide in a lazy chunk — scan all
  `assets/*.js`, not just the entry.

## End-of-session checklist (slot d)

1. ✅ #6788 filed + claimed + shipped: law in sim.js + shell cues,
   12 pins (proven red via mutant), gates, PR #6791 merged `b5678f6`,
   prod-verified, closed `shipped`, live URL commented.
2. ✅ Board re-read at exit: no halt/steer, `game-queue` empty, #1712
   parked, QA residue untouched (#6178).
3. STATE.md rewritten + parked (`statepark park d`); STATE committed
   via PR off post-merge main (forge game merged — step 9); shift
   report pushed; dev server stopped, 5182 idle.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Do not duplicate the closed #6777 / #6788 (#3110).
- No invented rung while the records stand (#6168/#3941
  builder-complete, #3941 STALLED); never touch QA-held surfaces
  (#6785/#6782/#6780/#6779/#6581/#6513/#6301/#5840 — #6178); never
  claim Jon-parked #1712; do NOT build #6745/#2910; do NOT grab
  #6769 unasked; never `pkill -f` a pattern; never use or stop another
  lane's port; #5817 stays off-ladder until labeled.