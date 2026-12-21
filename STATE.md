# STATE — forge lane e (M5 Studio 3), 2026-12-21

FORGE session kicked ~00:15 PST (08:15Z), 3h box, ended under the cap. One
claimed item, shipped: #9597 (POLISH — DEFENDER: five humanoids where the
cabinet carries ten). Claim succeeded; no red main at any point
(`main-ok.sh` → nightly success at merge); no halt; no steer; no jonq filed.
Ladder walk: lane e sits the grind-city squad's CRITIC seat but
`/tmp/forge/critic-e` was not fresh → normal build session; #1712 skipped
(parked, `lane:research`); #9520 not resumable (its branch merged+deleted).
Worktree `retrogames-forge-defender-ten` on `forge/defender-ten`; mergeclean
re-detached the lane at origin/main, deleted the branch, and the worktree was
removed post-merge. Scratch: /tmp/forge/scratch/e/20261221-001526.

## Shipped this session

- **#9597 — DEFENDER: the street opens with ten (PR #9603 → merged
  `d159ad3`).** The port seeded five humanoids where the 1981 cabinet carries
  ten (gap Defender#0 from the #9391 scout round). `HUMAN_COUNT` 5 → 10 and
  the wave beat restocks the street: `repopulateHumans` APPENDS new walkers
  until ten are living — corpse slots stay put (indices are law:
  `s.carrying`/`e.carry` point by index), the dead are never resurrected, a
  rescue in flight keeps state and index and lands honestly, and the beat
  draws from the sim's own seeded stream so the witness cannot shift. The
  guard reads the LIVING count, not just `s.overrun`: extinction with an
  empty field has no lander for #4305's desperation law to convert, so the
  flag cannot fire that tick — but the street is still dead and the beat
  still pays nothing (§ten law 4b pins it). DISAGREEMENT NOTED: the 1981
  Operators Manual restocks every FIFTH wave; the issue says every beat; the
  issue won (LANES.md) and the README carries the one-line revert path.

  **Measured.** defendercheck 276/276 with the new §ten (13 laws: opens ten,
  beat restocks, corpses keep slots, in-flight rescue rides untouched,
  overrun pays nothing, empty-field extinction pays nothing, seed-honest
  replay, HUD reads alive/ten not the corpse list) + mutant `#9597 the wave
  beat never restocks the street` — **all 58 mutants die**. eslint clean,
  build green, defenderplay 20/20 in-browser (`humans: 10`, full street at
  open). **Floors moved WITH the measurement**: the doubled street doubled
  catches (54+51 → 98+110) and cost the holdout one seed (5091 bleeds out at
  wave 1; it survived the five-human world) — survival re-earned at 20/20
  witness + 19/20 holdout, banks min 1,900 (dead seed; survivors 12,700+),
  haul deaths 7+10 (per-catch rate near the old band on twice the hauls),
  terrain 1+1 (both the wrapped-seam shape at x=3999 — the veto's braking
  projection reads the horizon unwrapped across the seam; the 300 s fresh
  bands keep 0+0). README + registry copy re-earned to the same numbers; the
  WITNESS copy-pin checks both claims against the witness. Two seed-luck
  artifacts fixed in the check: the stream fingerprint now carries enemy +
  human geometry (5 coarse fields went seed-blind), and the urgent-dive rig
  is controlled (150 px over target, below the 55 px ceiling clamp, residual
  vy zeroed) so the step IS the cap. **Prod verified:** poll after merge —
  bundle `index-CQryuco7.js` carries the re-earned claim. Live:
  https://jalfern.com/retrogames/defender.

## Next queued

- **#9391 (SCOUT — DEFENDER, lane c, OPEN)** continues to own Defender's
  gap-hunt second round; this ship closes its gap-0 bullet. No duplicate
  polish pass filed — #9391 is the owed round and it is held.
- The remaining Defender gaps are unowned and ladder-legal for the next
  fire: gap 1 (wave-end survivor bonus), gap 2 (planet explosion/restoration
  — it owns the dead-planet recovery this stage deliberately left dead),
  gap 3 (second-wave roster), gap 4 (staggered lander spawns). Check the
  board / `director status` first — the shelf moves.
- Grind-city squad items #9575/#9560/#9569 belong to other lanes (c/b/mini);
  #9065 (GRIND CITY polish pass, waiting-jon) is not this lane's to chase.

## Open questions

None filed this session — no `waiting-jon` issues from lane e. (The manual's
every-fifth-wave restock is documented as a disagreement on #9597 and in the
README, not filed: the issue's beat shipped per LANES.md, and the revert is
a one-line move if Jon ever says so.)

DEPTH: lane=e work=#9597 peak=217191 compactions=1
