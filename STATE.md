# forge lane c — 2026-12-25 session (13:12Z start, 3h box; slot c / M5 Studio 1)

## What shipped

**THE CAMPUS — GRIND CITY's thirteenth park (#11141, PR #11149).** The squad
slice's park: the city's university at its east edge, east of the baths — the
first BUILT park. Lecture hall of oxide brick with a smoothstep west ramp to
its roof (max grade 0.257, the HILL band — pump-climbable, cruise-crestable),
dorm pour-deck across the quad, east wall with its gate standing open on the
line's axis (z −12..−4 around z −8), quad, fountain plinth.

- **Field/law/sim:** PARK13 + HALL13/RAMP13/DORM13/GATE13/FOUNT13, CAMPUS_RAILS
  49/50 (51 rails, 8064 rings), PARK13_SEAT (578, −8) / PARK13_BOUND 624 =
  MESH_EAST; campus law placed BEFORE the viaduct DECK LAW in planner.js;
  frozen campus stream (seed 7, stage 19, 760 ticks, markFrom 60) — 0 replay
  mismatches, 0 tumbles; levels rung 20 (18 s); music: G-minor march, the
  clock tower's bell over the lawn.
- **Look:** CAMPUS_LOOK/CAMPUS_KIT — clock tower (brick shaft, pale stone face
  and cap, never LIT at this hour), evergreens, lamp standards, entry banners
  at the gate's threshold; the quad's pour (autumn lawn gold, oxide brick
  inside the blocks, cool grey at the gate) and campusLaw's mortar/mower/flag
  joints. Draw-only: sim.js hears zero bytes.
- **Proof:** grindcheck ALL GREEN (1689 rows); prove-red `campusflat` caught
  (2 red); lint:mario/fps/ai 0 errors; `npm run build` green;
  grindbaselinecheck PASS quick and `--runs campus` (12/12 frames both
  cameras, hashes identical across sessions).

**The critic's REJECT, bisected — half real, half noise (b673ead).** The black
angular slab over the skyline in the head frames was a genuine regression from
this PR: `SKY_DOME_R 592 → 640` ("cover the grown shelf") stood the dome east
of the far-background silhouette band's shell and unmasks it. Bisected by
re-recording the east run locally at both radii: 640 carries the slab on every
frame (1.01% beyond tol 12), 592 is pixel-identical to the pre-#11141 base
recording (0.00%). Reverted to 592; the #9105 coverage wire restated on the
same commit — the dome rides a rig that translates with the lens (#8858), so
the origin-coverage floor was a dead proxy; the dome stays inside the
silhouette shell (R < 600); domeoff prove-red unchanged. grindcheck ALL GREEN.
Campus static-view coverage (attract/orbit cams past a 592 dome) filed as
#11160 — the fix shape there is the rig, never raising R.

**Harness: #11159 merged (472b6d8).** #10593's evidence-identity override had
a byte leg that is dead on every fresh recording (captures are never byte-
identical across sessions — grindbaselinecheck's own capture residual). It now
also reads a pixel leg via `sheetDiffPctMulti` — the ledger's own materiality
convention (tol 12/channel; dimension mismatch 100; unmeasurable null) — and
stays honest-skip: missing sheet, null or any difference → no override, the
judge's verdict stands. Scripts-only; criticgate SKIPs; static gated it.

## What's playable now

- https://jalfern.com/retrogames/grindcity — THE CAMPUS rides the ladder's
  rung 20 the moment #11149's merge lands (it passed the critic at head
  b673ead — CRITIC: PASS; merge in flight behind `static`): the quad's own
  seat, the hall's roof ramp, the gate's open gap and the clock tower's
  silhouette in the last light. The seat's re-fire read the re-recorded
  evidence as pixel-identical (#11159's pixel leg) and paired every leg
  `same` (camera `cant` — non-directional); the judge's own pair text this
  fire: "no differences between the two images".

## Next queued

- #11160: campus static-view dome coverage — extend `updateSkyRig` to every
  camera mode; prove with a frozen campus repro pose + band rays, prove-red
  mutant. Never raise SKY_DOME_R past 600 (#11149 bisect).
- The east run shows no campus pixels (its route is plaza-only): the next
  campus lane should seat the critic's judged run on a stream that actually
  crosses the quad, or the park's look rides unjudged.
- Carried: railmanualcheck frozen-v4-stream / dead-end-ratchet debt stays
  inside QA #10977 — never touch it from a game lane, never file it naked.

## Open questions

- None filed this session. Pre-existing waiting-jon items on the board, none
  authored here: #8624, #9065, #7803, #10077–#10079, #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10980, #10909, #10795 (stale state wraps), #9730 (Arcade OS prototype,
"do not merge"), #9640 (Bobbble WIP), #8429, #8272 (native ports), #7790
(SQUADS 2/5 baseline WIP), plus whatever other lanes hold at wrap.

DEPTH: lane=c work=#11141 peak=217556 compactions=4