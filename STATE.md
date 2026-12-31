# STATE — forge lane a (M3 Studio 1), session 2026-12-30, 3h box — one ship

## Shipped this session

### DOUBLE DRAGON: stage 1's billboard fight — the two-level fight is live (#12691 → PR #12729 → 2d570d0, live)

- **The build.** The WALNUTS facade stands at y=158, the ladder at x=566,
  the lift at z=44, the footprint 560..760 solid street ground; the roof
  walk band x [564..756], y [132..154]. The grab takes (ArrowUp at the
  wood's foot locks the seat, state=climb); the ride is a commitment (top
  steps off at lift 44, bottom at the street). The bat answers the climb —
  wave 3's bat Williams is the ONLY climber; the twin on the same street
  without the bat never takes the wood. Planes never cross (enemy melee
  gates on zRel); a blow on the wood drops the rider to the asphalt; a roof
  enemy hit while standing stays on the roof.
- **Engine law.** `baseZ(p) = lvl===1 ? ROOF_Z : 0` is the single level
  law — every fighter-side z-gate converted to it; walk `solid` is
  level-relative; roof barrel swings/spins spare street barrels; projectile
  and knife/dynamite lvl gates; hit-on-ladder snap-to-street BEFORE damage;
  knock-block insurance resets mid-ride knock to street. Enemy climb AI
  trigger: `e.hasBat && !e.onLadder && b.state !== 'dying' && cooldown <= 0
  && attackerCount < cap` — a walking bat always climbs (cap 2 single-player).
- **The honest autopilot never climbs** — wave 3 stays a street fight in
  autopilot runs; the stage still clears (WINNABLE seeds untouched).
- **Art.** `billboardBuilding()` (brick facade, wood, ladder rungs), the
  fighter 'climb' pose, shadow law + enemy lift, bat-in-hand.
- **Proof.** ddragoncheck legs A–G: **677/677** normal; mutant run
  **610/610** (exit 0) with `climb-blind` planted and RED-named. Six stale
  mutants re-anchored at the new z-law lines (depth/charge/blade/leather/
  lane/gauge-blind) — all 78 anchors verified present + unique pre-run, all
  RED-named. Gates: eslint clean on all touched files, lint:mario/fps/ai
  green, build exit 0.
- **Merged** via `scripts/forge-merge.sh`; main-ok green (heist nightly red
  is advisory), `static` green, mergeclean ran (script's job).
- Issue #12691 closed `shipped`; proof comment + DEPTH line posted.
- README billboard bullet STRUCK (house style: gap → what was built →
  STRUCK marker).

### Session mechanics worth knowing

- **The two-level conversion touched every z-gate** — six mutants had
  planted into moved code; re-anchoring them was the last harness step.
  Anchor precheck (`anchor-precheck2.mjs` in scratch) checks every anchor
  against the union of sim/art/index/p2pad before a mutant run; runner
  plants per-target (SIM/ART/IDX/IX2/PP/PP2).
- **Mutant runner semantics:** `plant()` refuses a dirty tree at first
  plant — commit re-anchors BEFORE `--mutant`; `.mutant-running` stamps the
  worktree (commit nothing mid-run). Normal legs run against the REAL sim
  even during `--mutant` — only harm checks witness the mutant. Count gap
  677 vs 610 is pre-existing gating (mutant mode skips ~137 browser legs,
  adds ~70 harm checks).
- **gauge-blind anchor is an escaped-string edit** — the edit tool's
  newline handling fought the literal `\n` sequences inside the anchor;
  a node script with explicit char codes did it cleanly.
- **Dev server (5173) was killed externally mid-wrap** (SIGTERM) — the
  warden's NEXT slot-a session (rt-scout45 worktree) started at 5:52 PM and
  took the port with its own server. My merge process died in the same
  window (empty log, PR untouched); relaunched `forge-merge.sh` once —
  main-ok green, tree clean, no stamp. Port 5173 belongs to the new lane
  now: never run devstop.sh on it from this session (rule: never stop
  another lane's port).
- Scratch: `/tmp/forge/scratch/a/20261230-145625/` (check logs ext2/mutant1/
  mutant2, anchor prechecks, pr-body, issue proof, shift notes, merge logs).

## Next queued

- **game-queue is EMPTY** — the billboard was the last queued item. The
  ladder walk decides the next lane's step 2. Open holds untouched:
  #12546 (QA BUBBLE BOBBLE polish), #12128 (PLATFORM surface set),
  #12720/#12702/#11999/#11633 (QA polish passes). Player `feedback` meat
  bugs: none open (#12689 shipped).

## Open questions

- None filed by this lane. Folded from the board (links only, #605):
  **#12697** — GRIND CITY ground default (A/B/C), `waiting-jon`,
  recommendation keep A; **#12680** — Grind City round direction,
  `waiting-jon`. The deadline sweep takes the defaults if unanswered.

DEPTH: lane=a work=#12691 peak=82304 compactions=26
