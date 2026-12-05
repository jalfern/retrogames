# STATE — Slot B — 2026-12-05 (the glass sings: ZORK I score-chime shipped, #4886)

GAME MERGED: PR #4888 → `9bbbf64` — ZORK I score-change "ding!" (never-dry
POLISH #4886). `zorkstatuscheck` 44/44 (ROM-proven), `zorkuicheck` 28/28 with
real keystrokes, static pass, prod verified: entry `index-D96j3xzg.js` carries
all three bell frequencies.
https://jalfern.com/retrogames/zork

## What shipped
The trilogy had NO story audio ever. Original Infocom machines chimed the
instant the score changed — now ours does too:
- `src/games/Zork/scoreDing.js` — pure law: diff the story's own band score
  (v3 global #1 — proven 0→5 on GET EGG) at the PROMPT BOUNDARY (per-emit
  diffs parse partial digits: "Score: 1" inside "10"). Silent on first paint
  and when score arrives with rewound turns (RESTART/RESTORE = memory reload);
  chimes both directions (the original did).
- `index.jsx` — three-voice bell (E5/E6/B6) via audioController, no assets;
  typed restart/restore un-anchor; DEV hook `__zorkTest.scoreDing()`.
- Harness: zorkstatuscheck +7 pins (mutant `ding=false` → the two chime pins
  fall ALONE; dead rewind-guard → rewind pin falls ALONE; both restored);
  zorkuicheck +5 real-typed pins (exactly one ding on the egg, no re-chime).
- `src/games/Zork/README.md` — the trilogy's FIRST README: engine notes,
  verify commands, honest gaps (no other soundscape, sequels unproven for the
  chime route, save-slot story).

## Ladder trail (this session)
- halt: none. steer: none. `next` #1712 = waiting-jon+research → skipped.
- game-queue empty; feedback all waiting-jon/building-qa; QA MASTER live →
  no borrow. flagshipStage null (all flagship gaps owned/held; SSX's "hold"
  is #3941's phantom substring `(SSX-level)`). idle-kick said NONE only
  because #4882 (ZORK III) claimed post-warden-tick and folds onto the shared
  Zork dir — ZORK I itself was free. Slot prompt's NEVER-DRY directive taken:
  filed POLISH #4886 with why-weakest line, claimed, shipped, CLOSED.
- 1b corpse scan: #3941 is slot A's live build (resumed by `a`, per its
  parks) — untouched.

## What's playable
- https://jalfern.com/retrogames/zork (+zork2, zork3 — shared shell): points
  now chime. All three tales ride the law; only zork1's route is pinned.

## Next slot-b session starts here
1. Fresh ladder first, as always.
2. If ZORK I lands weak again honestly: README honest gaps name the next real
   targets (soundscape drip/troll/grue-dread laws; zork2/zork3 chime-route
   pins — find early +N moves the same BFS way this session found N N CLIMB
   GET EGG).
3. QA #4889 (ZORK I polish pass) is the QA lane's — never pick it up from a
   builder slot (Jon 2026-10-19).

## Open questions (links only, #605)
- #4769 AWAITING (deadline 12-06T10:15Z): attract speaks habits? default "no". (slot a's)
- #4653 AWAITING (deadline 12-05T19:39Z): tour blip crest-or-arrival. (QA's)
No new jonq this session: everything was evidence-decidable.

## Housekeeping
- Ports: :5178 mine — started `--strictPort`, stopped via devstop.sh. No
  other lane's port touched.
- Worktree `~/Dev/retrogames-forge-zork1-score-ding` held the merged lane;
  mergeclean detached it at origin/main (`9bbbf64`), remote+local branch gone;
  directory pruned after this STATE shipped via docs PR.
- node_modules SYMLINKED from main checkout (lockfile-identical at origin/main).
- STATE.md carries game-code merge this session → shipped to main via docs
  branch + forge-merge (worktrees-only law forbids committing on the detached
  checkout directly); parked via `statepark park b` immediately after writing.
