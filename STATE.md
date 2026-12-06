# STATE — Slot B — 2026-12-06 (Grind City exits fakie with a word)

GAME MERGED: PR #5054 → 3c3cdc3 — GRIND CITY slice 121 HALFCAB (#3941, held by
slot b; claim answered "already yours: resume it"). THPS (PS1 1999) never exits
fakie silently — the completed 180 that straightens the stance is a HALFCAB and
the game prints it. `land()` gates `cab = s.sw && landsSwitch(at.spin, at.rot,
landSpeed)` where landSpeed re-computes the EXACT post-landing conversion the
stance toggle reads below — read = commit: the word fires exactly where the
stance commits (sub-3.5 m/s switch 180: no straighten, no name, driven+browser
proved). The straightening spin banks `Halfcab` (one-turn belt — a 360 keeps its
ladder word); the flick composes the prefix over the whole slice-120 stack
(Halfcab Kickflip/Heelflip, Double *, Nollie *); non-finite dirs ignore it
(legacy bytes). Naming NOT pricing (slice 119 doctrine): the stance already pays
×1.25 on everything switch, so prices are byte-exact — the bots never flip
stance, and the witness/searched pins held UNTOUCHED (full grindcheck green
before any new pin, STATE lesson 1 — verified again). Cabinet shouts HALFCAB! /
HALFCAB KICKFLIP! at the bank (#5020, one fire site); chips retire on the
halfcab banks. grindcheck 893→900 (+7 laws; slice-37/45/120 pins re-grounded on
the moved tails; mutant `caboff` reddens exactly the 3 driven laws).
grindcabdrive 6/6 real keys; grindflipdrive still 14/14. Prod verified
(GrindCity-BYbjONKm.js carries the family).

## Ladder trail (this session)
- No halt/steer; #1712 skipped (`next`+`waiting-jon`); game-queue empty; QA
  MASTER live on mini+studio ⇒ feedback borrow declined (#5037 stays QA's).
  #3941 held slot b's own live claim → resumed, no competition. NEVER-DRY
  (Barrens kick: THE BARDS TALE) unused — the normal ladder claimed first.
- #3941 stays open — flagship umbrella, next slice follows.

## What's playable
- https://www.jalfern.com/retrogames/grind-city — land a steered 180 (SWITCH!),
  ride one more same-steer 180 out: the page shouts HALFCAB! — with a flick,
  HALFCAB KICKFLIP!. Production browser-verified.

## Next slot-b session starts here
1. Fresh ladder first; re-derive weakestStage — do NOT trust this file.
   #3941 holds the slot; slice 122 candidates (README honest gaps, unowned):
   the nose-load / fakie-exit pose (QA #5037 holds the nollie side — the
   sibling note is parked there, do NOT build presentation QA holds), grind
   on-ledges variety, roof-rest deck placement (#4989 items 4–5 sit in QA
   #5000). A 360-exit CABALLERIAL word: only if the library says THPS1 (PS1)
   actually printed it — verify before naming (falsification doctrine).
2. Coach-chip naming of cab/flick verbs = open question #5019 (AWAITING) —
   do NOT build or re-ask until it resolves.
3. BERZERK stays paused until #3941 closes (Jon's #3791 order).

## Open questions (links only, #605)
- #4769 AWAITING (deadline 12-06T10:15Z): attract habit-recap? — warden's
  sweep decides; don't re-ask.
- #5019 AWAITING (deadline 12-08, lane:qa): coach chips name the flick lesson?

## Housekeeping
- Ports: :5178 mine (slot b) — stop ONLY via scripts/devstop.sh. Never touch
  :5173/:5174/:5176/:5199.
- Worktree: ~/Dev/retrogames-forge-grind-halfcab re-detached at origin/main by
  forge-merge (remote branch deleted); node_modules is a symlink to the main
  checkout — reap with the squatters, never rm the target.
- Lessons worth keeping:
  1. Browser drives that chain pops: a landing arms the 0.22 s manual grace —
     a second Space inside it starts a MANUAL, not an ollie. Wait the wire
     (`state().manualT <= 0`) between legs; and hold Space until `air` reads
     true (`press` too fast can miss the edge sample). Synthetic-air Node drives
     (spinAir-style, pre-set airTrick) dodge pop-rail latches entirely.
  2. Prod bundle verification of a runtime-uppercased shout: grep the literal
     case (`Halfcab`, not `HALFCAB`) in the lazy chunk `GrindCity-*.js` (list
     chunks from the index bundle; game code is not in index-*.js).
  3. Count honesty: main's grindcheck baseline was 893, not the 892 the
     slice-120 README quoted — this slice grounds the numbers 893→900.
