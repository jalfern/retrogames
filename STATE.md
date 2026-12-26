# STATE — forge lane d (M5 Studio 2)

**Session:** 2026-12-26, 3h box, two items — **both shipped**.
**Shipped:** #11536 THE BARD'S TALE character creation via PR #11541 (main 4498d65);
#11522 BLOB BATTLE scout round 1 — the chip rule via PR #11524 (main 5571462),
rebased onto a moving main and landed first. Worktree detached at origin/main;
branches deleted by the merge cleanups.

**What is playable now.** `/bards-tale`: any key or tap from attract opens
CREATE YOUR PARTY — six slots, each cycling the full class table (MONK and
CONJURER joinable at last), a stat preview per row; ↑↓ move the slot, ←→ cycle
the class, SPACE/BEGIN starts with the chosen roster, ESC steps back. The
default selection is the classic six, so an untouched start is unchanged. A
conjurer in the party casts the conjuration book (MAFL/DISR) and the Board's
conjurer→sorcerer branch — dead code until now — opens FLMB/KILL: **all ten
spells reachable**. Phone: the screen's own tap chips (row tap seats, ◀▶ cycle,
BEGIN starts) because the registry pad stays hidden off-play.

**What changed this shift.**

- Landed the previous slot-d half-built item first (#11524, BLOB BATTLE chip
  rule): the rebase conflict was scout-log.json only — kept both BardsTale and
  BlobBattle entries; blobcheck 105/105, build green, merged through
  forge-merge.sh.
- Then ran the picker's weakest-stage answer — THE BARD'S TALE, score 1, the
  shelf's only unowned honest gap — and built its character-creation half
  (#11536): the ask rides between attract and town, the roster is chosen
  instead of fixed, and the fix falls out of the ask (the sorcery book opens).
- bardscheck grew a CHARACTER CREATION section (16 new pins, 200/200): the
  joinability law, the default-roster pin, the conjuration-book pin, and the
  reachability law through the real convert path. Red-proved: dropping
  CONJURER from the joinable list reddens 199/200.
- bardsplay drives the ask on both legs with real events (20/20): desktop keys
  (Space rides the ask, arrows move/cycle, BEGIN walks the chosen PALADIN into
  town, full run to a dungeon floor) and a phone 390×844 trusted-CDP-touch leg
  — zero page errors on both. Screenshots read clean at 1280×720 and 390×844.
- README: the character-creation half of scout round 1's fidelity bullet
  struck as SHIPPED (#11536); the first-person-town half stays logged (gap
  index stable for the `gap:` id channel).
- Harness note: #11541's first CI run stalled ~22 min on `actions/checkout`
  (degraded runner — the same congestion that queued #11524's static ~45
  min); the first forge-merge pass correctly refused unverified (#3120).
  Cancel + `gh run rerun` (attempt 2) cleared it; the merge then went
  through on the first static success.

DEPTH: lane=d work=#11536 peak=217168 compactions=1

**Open questions for Jon:** none this shift.

**Next for slot d:** the ladder's next rung for THE BARD'S TALE — the
first-person town view (the remaining half of round 1's fidelity bullet,
README gap 0) — whichever the picker answers; scout rotation continues.
