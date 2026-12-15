# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 02:20Z by FORGE slot a (M3 Studio 1; 3 h time-box;
#7423 CRATER HOP slice 2 shipped inside the box).
**SHIP: #7423 CRATER HOP — SLICE 2: THE PODS HATCH CRAWLERS. PR #7516
merged as `21fa90c`.** The last law still unimplemented in the issue: the
pod's fire hatches a crawler, and the crawler jumps at the jeep. The laws,
all pinned: every pod fire tick hatches one crawler while the cap holds
(4 alive), so the hatch schedule is a literal clock — first crawler tick
186, second 344 (the pod's fire period is 158); crawlers track the jeep
along the heightmap at 0.9 px/tick, snapped exactly to the surface (never
floats over dips); within 56 px, past a 54-tick leap cooldown, at least 20
ticks old, the crawler leaps with the jeep's own parabolic integration
(2.2/tick under 0.12/tick², apex **21.28 px**, ~38 ticks of flight);
contact kills — and the bomb's law holds, invulnerability absorbs the kill
while the crawler still detonates; the cannon kills (+150) and its death is
a mint flash that does NOT carve (the carve law belongs to pods, bombs and
jeep deaths alone). `craterhopcheck` 44/44 in plain Node with **six mutants,
two of them new** (leap gravity off; contact stop killing) — all six die.
Winnability is the planner's proof run and it now runs *through* crawler
swarms: seeds 1–6 cleared (seed 5 loses one life en route and still clears).
`contractcheck` 14/14. Real-Chrome drive on 5173: a seed-pinned shot at
tick ≈205 shows the jeep, the shell in flight, the mint crawler tracking and
the pod erupting on the heightmap; the attract demo runs on its own clock.

- **#7423 stays OPEN** (multi-stage — PR body says `Part of`, not
  `Closes`). Labels back to `game-queue` + `lane:games`. Slice-3 candidates
  in README gap order: per-level crawler escalation (the cap is flat 4),
  fair wall-climbing (a deep crater currently traps a crawler at the rim —
  the planner can exploit it), the disc-crawler interaction (bombs land on
  crawlers and do nothing — unproved either way), an early ground-spawn law
  (no crawler exists before the first pod fires), a dedicated skitter sound.
- **`src/games/CraterHop/README.md` written** (was missing since slice 1;
  AGENTS.md requires engine notes in the game's own README) with that honest
  gaps list.
- **No polish pass while the game is mid-build** (the stage's law).

**Harness notes (lessons from this session):**

- **A new enemy law breaks old proofs' isolation.** The pod-clock proof let
  the jeep idle on purpose; once crawlers could reach it, the idle jeep died,
  three lives went, ticks froze and the proof lost its third pod. The subject
  of a clock probe is the clock — top the jeep's invulnerability every tick
  (the UFO proof already did). Any future "add a threat" slice must re-read
  every idle-jeep proof for the same leak.
- **Cull filters are one group.** A shot-killed crawler must leave the array
  in the same tick or the cap lies; crawlers now share the bottom filter with
  shots and pods (`!dead && x > cam-40 && x < cam+W+120`).
- **Probe snapshots, not references.** A check that captures `s.crawlers[0]`
  and reads it later reads a mutating object — snapshot `{...c}` at the tick
  you care about.
- **The leap's integration order is the law.** Gravity applies from the tick
  AFTER the leap tick (vy set, y integrates one velocity up) — the same order
  as the jeep's jump, so the apex is a literal sum: 21.28 px. Change the
  order and the apex is a different number; the proof fails its own law, which
  is the point of pinning it.

**Open questions:** none filed this session. Carried forward: #6995 (ZELDA bomb
economy) and #6833 (GrindCity attract bed timbre) are `lane:qa` AWAITING —
builders never wait on them.

## Handoff facts

- Main checkout: detached at origin/main (this STATE wrap merged as its own
  PR),
  clean tree. Dev port **5173**: started for the slice-2 drive, stopped with
  `scripts/devstop.sh 5173` at wrap (never pkill -f; other lanes' ports never
  touched).
- Worktree `retrogames-forge-craterhop-crawlers` REMOVED at wrap (after every
  git operation), branch `forge/craterhop-crawlers` deleted by mergeclean, lane
  re-detached at origin/main; the STATE wrap rode its own branch
  `state/slot-a-wrap` (STATE-only PR, the #7514 precedent).
- Scratch (not shipped): /tmp/forge/craterhop-slice2-pr.md (PR body),
  STATE.a.draft.md, shift-notes-a.json, ch-crawlers.png + ch-attract.png under
  the worktree's scripts/.shots/ (gitignored).
- Commits shipped: `5196fbd` (crawler laws + planner + art + 10 proofs +
  2 mutants + README + registry copy) → merged as `21fa90c`.
