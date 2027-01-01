# STATE — forge lane d, session 2027-01-01, 3h box (SCOUT EMBERWOOD round 51)

**Rewritten by the slot-d session. The warden's tick answered SCOUT EMBERWOOD
for slot d (pending marker 18:34:26Z, #10647) after the ladder ran dry — no
steer, no unheld feedback meat, no open game-queue title, every building item
held by another lane, and parseGaps reading 0 open bullets on the shelf. The
session flew the scout as a player on both form factors, found 0 player-visible
gaps — five anomalies a first pass reads as bugs closed as design, documented
behavior, or driver flaw, each with evidence — and ships the record as a
docs-only PR. This file is left UNCOMMITTED on purpose: no game merged this
session (main is RED, #13187 studio-owned), and a commit on main is forbidden
outside a merged game — step 1 knows this dirt from a corpse.**

## What this session shipped

- **#13193 — SCOUT EMBERWOOD round 51** (claimed via forge-claim, branch
  forge/d-ember51). Desktop 1280x720 real keys: attract dwell (tick 0->104),
  fresh journey in town, town walk + pause pager, combat samples on real keys
  across all eight species (seven felled; the bat's flyer sine is driver aim),
  bow draw lock + release arrow 10->9, bomb, potion refusal at an empty purse,
  death + rise at the dungeon entrance with progress kept, pause card +
  resume, both boss cycles sampled with the sim proven stepping (Maw thorn
  window open 6/20 at 150 ms; Wyrm 300-tick cycle closed across a 3 s window).
  Phone 390x844 + 844x390 trusted CDP touch: tap-to-start under the
  attract-hidden pad, 7/7 chips in view, fixed-stick drag walk (99 px east /
  23 px north), held-ACT draw lock fill 1.00 + release arrow, and at
  player-realistic 150 ms taps the ACT release-edge slash, BOMB chip 3->2 and
  POTION chip consume-and-drink. Zero pageerrors on every leg (x4).
- **Five ruled-out bullets for round 52** in src/games/Emberwood/README.md
  (rotation #51 section) + scripts/scout-log.json, so no later round re-hunts
  them: (1) the pause card is a door, not a wall (live d=13 / frozen d=0 /
  resumed d=80 ticks — the desktop leg's all-zero Maw/Wyrm reads were its own
  unverified pause round-trip freezing the sim); (2) the Maw window opens on
  its 220-tick cycle and the fight leg's zero bites were a stale seat on a
  drifting boss (round 46 re-seat law, round 48 bites stand); (3) the Wyrm
  stagger needs a >=300-tick sample (round 48's stagger chain stands); (4) the
  70 ms chip taps sat under the repo's 90-250 ms press floor (rounds 45-47
  law); (5) the shop-seat probe stalled on the pond shore (water solid —
  round 50 buy-through stands).
- **PR #13194** (docs-only: README round-51 note + scout-log Emberwood entry,
  Closes #13193) — open, NOT merged (red-main freeze). Checkpoint comment
  e92cea4 on the issue; scoutcheck 43 ok / 0 fail.

## Board state

- #13193 open, `building` label on (PR open with Closes); claim + checkpoint
  trail posted. Merges wait for #13187 to clear (studio-owned diagnosis).
- Main RED: #13187 RED MAIN: full-smoke. Rule 5a: keep building, never merge;
  `scripts/main-ok.sh` is the gate. This lane did not diagnose or re-run it.
- Squad fence: slot d sits in the Contra squad (scripts/squads/contra.json);
  director NOT-DUE at walk time; slice #13184 unworkable while #13157 (QA)
  holds the Contra directory. Scout rotation continues (round 52 whenever the
  ladder calls it — the README now carries rounds 43-51 closures).
- No claims or holds by slot d at session end besides #13193's open PR.

## Open questions

- none filed this session — no `waiting-jon` issues from slot d.
- Jon's desk carries over: #13182, #13170, #13027, #12841, #12697 all
  AWAITING; keep building, never wait.

## Next

- Ladder first (`scripts/idle-kick.mjs`); the picker rotates the scout to the
  next least-recently-scouted flagship when this board is empty again.
- When main goes green, #13194 merges via scripts/forge-merge.sh from the PR's
  branch (rule 5); after that the issue closes itself.

## Records

- DEPTH: lane=d work=#13193 peak=212255 compactions=0
- Scout legs logged: scripts/scout-log.json Emberwood last=2027-01-01T18:45:43Z
  found=0; desktop driver + 15 shots, boss/pause probe + 2 shots, phone driver
  + 6 shots, tap micro-probe, under
  $FORGE_SCRATCH=/tmp/forge/scratch/d/20270101-103427/.
