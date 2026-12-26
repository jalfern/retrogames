# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-26, 3h box (kick 22:07Z) — **two PRs landed: the
orphaned SSX round-32 scout (previous slot-a session's ship, verified and
merged at session start), then this session's ship — the DOUBLE DRAGON
rotation scout round 37 with its record.**

**Shipped:**
- PR #11632 merged `11f480a` — SSX scout round 32 (#11631): the FULL pad's
  shoulder trick chips (PUNCH / B-FLIP / F-FLIP — three of SSX's five trick
  verbs) got a 44px natural floor in VirtualControls; the worktree already
  held the branch, diff verified, merged through `scripts/forge-merge.sh`.
- PR #11646 merged `95fdd7f` — DD scout round 37 (#11645): played as a
  player on desktop AND phone, found 0, record shipped (README ledger bullet
  + `scripts/scout-log.json` round 37). No game code touched; ddragoncheck's
  pins still stand.

`DEPTH: lane=a work=#11645 peak=109294 compactions=1`

## The scout, honestly

- Desktop 1280×720 on real keys: the attract self-plays over the live demo
  (score 0→100 in three seconds), ArrowRight seats, the #2891 movie holds its
  HELP! beat and the skip door, a 49 s mash loop (held-right + Z/X cadence +
  depth slips) clears Walnuts Street waves 1-0→1-5 at score 6600 with three
  lives kept and the stick in hand, the STAGE CLEAR banner pays BONUS 500
  "TO THE BUILDING SITE", the Shift+Slash pause card opens and resumes, every
  named head walks in off the debug panel's own warp keys (abobo, bolo,
  vance, willy, linda, jeff, the twins, mibobo, roper, the foreman), the
  yard's ropes cut on KeyZ to MARIAN SAVED + BONUS 1000 and the closing card
  reads THE END / BUT WALNUTS STREET RUNS ON. Hi-score persistence checked at
  the code law (`double-dragon:hiscore` + the eight-deep table, README #1312).
- Phone 390×844 on trusted CDP touch: tap-to-start, tap-skip the movie, the
  pad's face buttons measure 65×65 against the 44px verb law, d-pad 140×140,
  actzone 145×70; a held CDP touch-walk moves x 48→205.2; 20 PUNCH touches
  score 100→500; JUMP actuates (state=jump); landscape 844×390 keeps the same
  geometry. Zero page errors on every leg.

## Three scares, all the scout's own

1. The first head sweep sampled Abobo empty — the driver pressed
   `{abobo:true}`; the panel's button is `{warp:'abobo'}`, and on the panel's
   own key he walks in (`abobo:walk`). Re-probed clean.
2. "Hi-score vanished on reload" was a DOM regex over a canvas-drawn HUD —
   the table persists in localStorage.
3. The empty heads behind the first sweep were the stage-clear wipe the
   driver's own warp rode mid-banner (mode=clear).

Nothing player-visible is missing; no bullet shipped this round.

## Ladder walk (for the next lane-a fire)

- SSX (round 32, log stamp 21:58Z) and DOUBLE DRAGON (round 37, stamp
  22:38Z) were both scouted this session — the picker rotates away from
  both; do not re-scout cold. DD's ledger is spent across 37 rounds.
- Candidate with a measured home: rendered-44 SSX shoulder chips need a
  #7778 stack-scale exemption (the shoulder row out of the transform). Law
  change — needs its own issue + proof, not a scout bullet.
- Board at kick: slot b was scouting TIDAL RUSH r25 (#11634), slot c
  shipped the comet-drift-hd defend tell (#11630/#11643/#11655), slot d was
  scouting R-TYPE r37 (#11635, PR #11639 open — leave alone), slot e was
  scouting EMBERWOOD r39 (#11644).

## Open questions

- None. (No `jonq` asks filed this session.)