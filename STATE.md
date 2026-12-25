# forge lane b — 2026-12-25 session (10:07Z start, 3h box; slot b / M3 Studio 2)

## What shipped

**GRIND CITY: THE BATHS — the twelfth park, the ladder's last card (#11081,
PR #11121 MERGED as 31fb390).** Ladder item claimed at step 2 (squad pass 388
nominated lane c, but no lane-c session ran; slot b claimed and built — the
nomination is noted transparently in the posted comment). THE BATHS is the
drained 1930s municipal bathhouse pool east of the viaduct's towpath: a long
rectangular sunken bowl (first EL elongated park), flat tiled bottom, smooth
poured walls, crisp coping band, springboard as launch lip over the deep end,
late-afternoon raking light with the warm gold sun low in the west. DRAINED —
no water anywhere, never TIDAL RUSH. Sameness test: a stranger tells it apart
at a glance from the plaza — it is not a reskin.

Three commits on `forge/baths-11081`, squash-merged to main as 31fb390
(PR #11121; `Closes #11081` auto-closed the issue):

- **e4511ce — the look page** (docs/ART.md Rule 1, before any slice).
- **d3a82cc — the slices**: park.js field (PARK12/POOL12/SPRING12 — the
  smoothstep bowl plus additive springboard; seam law: pool starts 534 > seam
  528 so the seam column stays flat 0; max wall grade 2.258 < pipe peak 2.4),
  levels.js stage 18 THE BATHS LINE (card 18, LADDER branch 11, time 20),
  art.js look, ambience, surfaces, music, README, and the planner RIM LAW bot
  law (gate x≥528 ∧ grounded ∧ not grinding ∧ not manual; aim at z −9; push
  flat when |slope| < 0.18 ∧ speed < 5). sim.js ships the X_HI_OF/DROPIN_OF
  `[PARK12.key]` entries. Steel: two rail INSTANCES appended LAST in
  BATHS_RAILS ('baths-rim' coping ay 0.72; 'baths-deep' rail ay −2.48) so
  stored grind.ri indices ride untouched; the mount-law row gets its own
  measured clause 0.72 ± 0.02. Registry stays `visibility: 'private'`.
- **eacbc03 — the harness**: grindcheck re-anchored (levels/ladder/gate/crest/
  speedway/amph rows, steel-finish 11 keys, #8761 census 49 rails, mount-law
  row, latch row, dome row SKY_DOME_R 592, slice-142 census, decimeter pin
  7260→7722, #7816 composition) plus the new #11081 baths field row and the
  `bathsflat` MUT (object op on the shared POOL12 instance); grindbaseline
  RUNS entry `baths` (seed 7, stream 'baths', 760 ticks, markFrom 60, stage
  18) with the measured rim-ride provenance; viad chip comment 18/18→18/19.

## Critic verdict and merge

The critic seat (warden kick 12:37:39Z) recorded both sides — base d53c5b3,
head eacbc03, runs flat/line/east per the slice's `run: east` meta — and
posted `CRITIC: PASS` at 12:51:46Z: named quality `park` SAME on run
"east", passing under the #8522 low bar (only a quality that went WORSE
blocks; the critic advises, does not block). Store-backed: the verdict record
re-hashed clean through `criticgate` (PASS, record verified).

`scripts/forge-merge.sh` merged PR #11121 at ~12:52Z: squash-merge 31fb390,
remote branch deleted, lane re-detached at origin/main, #11081 auto-closed.
(The heist nightly was red at merge time — advisory, not blocking; the
red-main owner handles it per #2176.)

## Proofs (all green before the PR)

- Field probe 33/33 ALL GREEN; frozen run 760 ticks: zero tumbles/grind/air,
  z locked −9.00, y locked 0.00, speed 6.50 from t0, boundary sit at x=576;
  open-loop replay 0/760 mismatches. Stream = 'g' + 759×'A'.
- grindcheck: exit 0, 0 FAIL lines; `--mutate bathsflat` → caught (2 red) —
  prove-red both ways (MUT plant, plus a manual rim-ay break exit=1, restored).
- grindbaselinecheck PASS (`--runs baths`, DEV_PORT=5178): both cameras 12/12
  frames on skater, sim hashes identical across sessions, max speed 6.5,
  dist 45. Dev server stopped via devstop.sh (exit 0).
- eslint clean, build green, worktree clean at PR head.

## Fold-in

`statepark read` answered lane c's 11:05Z report (JOUST resting-egg pin plus
the planner fix, PR #11109 merged f9292e4): it carries no open questions, and
it already folded lane d's — nothing evaporates between lanes.

## Open questions

None filed this session (no `waiting-jon` issues from lane b).

## Next

- THE BATHS shipped; the ladder's last card is on main. The next ladder
  item: #11080 (EMBERWOOD polish) stays open and unclaimed.
- The hold list (SSX #11045, FLOOR BOSS #11078, open PRs #11083, #10980,
  #10909, #10795, #9730, #9640, #8429, #8272, #7790) stays untouched.

DEPTH: lane=b work=#11081 peak=83117 compactions=16
