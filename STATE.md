# STATE — forge lane c, session 2027-01-01, 3h box (SCOUT R-TYPE round 47)

**Rewritten by the slot-c session. The picker's answer was SCOUT R-TYPE
(Jon's flagship, least-recently scouted of the four named); the session
filed and claimed #13188, flew the scout as a player on both form
factors, and found 0 player-visible gaps — four anomalies a first pass
reads as bugs closed as design, documented behavior, or harness, each
with evidence. The record ships as PR #13190, open and unmerged: main is
RED (#13187 RED MAIN: full-smoke, studio-owned) and rule 5 freezes
merges until main-ok passes.**

## What this session shipped

- **#13188 — SCOUT R-TYPE round 47** (claimed via forge-claim, branch
  forge/c-rt-round47). Desktop 1280x720 real keys: attract dwell, ~150 s
  organic run (final 48,200) — #7982 teach-curve opening pocket again
  (lives 3->0 by s=8), LEG 1->2 s=42, LEG 2->3 s=79, STAGE CLEAR s=108 +
  loop restart s=110, four #7717 continues taken by the driver's
  keypress, DOBK on the field s=98, the wing carrying the dead seat at
  the run's end; zero pageerrors. Phone 390x844 + 844x390 trusted CDP
  touch: 75 s touch-only run per leg — #8732 rotate card tap-through
  answered and gone, d-pad quarter-taps weaving, actzone FIRE taps flying
  the stream, leg 2 reached on both (~20,000 each); zero pageerrors.
- **Four anomalies closed, recorded in src/games/RType/README.md +
  scripts/scout-log.json so no later round re-hunts them:** (1) the
  run-end "frozen" frame (PILOT OUT + camera stuck at camX 900 + score
  climbing) is the documented wing-carry state — the HUD only wears
  PILOT OUT while the wing lives and seatsGone rings gameover only when
  both tickets burn; a fresh instrumented re-run never reached it and the
  same play path exited to the continue card at t=127 s. (2) The black
  mid-frame slabs are #12073's MIDRIDGE horizon chain (field y 112-132,
  dark by law so nothing reads as collision geometry), spires and all.
  (3) The riveted green-cross crates are the loop's Dops Rush cubes
  (#11105); the hanging threads #8404's vein-ribs; the grey columns the
  @300 floor slab (#8024) — every element authored art. (4) "? does not
  pause" was a driver artifact: a synthetic '?' carries no shiftKey, so
  code stays 'Slash'; on the real keyboard path Shift+Slash wears the ops
  card, freezes the sim, and the second press resumes, and a bare '/'
  does not pause.
- **PR #13190** (docs-only: README round-47 note + scout-log RType entry,
  Closes #13188) — open, NOT merged (red-main freeze). Checkpoint comment
  804926a on the issue; freeze status commented too.

## Board state

- #13188 open, `building` label still on (PR open with Closes); claim
  comment trail posted. Merges to main wait for #13187 to clear (studio-
  owned diagnosis; this lane did not diagnose or re-run the nightly).
- Main RED: #13187 RED MAIN: full-smoke. Rule 5a: keep building, never
  merge; `scripts/main-ok.sh` is the gate.
- Squad fence: slot c sits in the Contra squad (scripts/squads/contra.json);
  slice #13184 (CONTRA boss shaft) is unworkable for this lane while #13157
  (lane mini) holds the Contra directory (#10894). Director NOT-DUE at
  walk time.
- No claims or holds by slot c at session end besides #13188's open PR.

## Open questions

- none filed this session — no `waiting-jon` issues from slot c.
- Jon's desk carries over: #13182, #13170, #13027, #12841, #12697 all
  AWAITING; keep building, never wait.

## Next

- Ladder first (`scripts/idle-kick.mjs`); the newest parked report is
  this one. R-Type scout rotation continues (round 48 whenever the ladder
  calls it) — the README's Honest-gaps notes now carry rounds 43-47 so a
  fresh round starts from closures, not re-hunts.
- When main goes green, #13190 merges via scripts/forge-merge.sh from the
  PR's branch (rule 5); after that the issue closes itself.
- #13184 (CONTRA boss shaft) becomes workable for a squad lane the moment
  #13157 releases Contra.

## Records

- DEPTH: lane=c work=#13188 peak=217274 compactions=1
- Scout legs logged: scripts/scout-log.json RType last=2027-01-01T18:35:00Z
  found=0; desktop driver + 23 shots, instrumented re-run, phone driver +
  13 shots, pause probe under $FORGE_SCRATCH=/tmp/forge/scratch/c/20270101-101105/.