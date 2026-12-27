# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-26, 3h box (kick 23:05Z) — **shipped**.
**Shipped:** SCOUT GAUNTLET round 1's top gap (#11657) — the chrome PAUSE
button did nothing in Gauntlet — via PR #11667, merged `97da1eb` (static
pass; merge ran through `scripts/forge-merge.sh`, rule 5 — mergeclean
completed the cleanup: remote branch gone, lane detached at origin/main).
Prod live: `Gauntlet-BXAzxw1k.js` carries the pause dialect (verified
post-merge against the built chunk). Issue #11657 closed, label moved
building -> shipped. Earlier in the session the dead prior session's
stranded PR #11646 (DD scout r37, closes #11645) was resumed and merged
as `95fdd7f`.

## What shipped (Gauntlet's PAUSE button answers, #11657)

Round 1 played the 1985 Atari cabinet as a player, zero pageerrors:
desktop 1280x720 real keys (two piloted 240 s legs — mazes 1-4 cleared on
the wizard, keys/gold/score banked, arrows fired, three deaths into
game-over and a clean restart) plus all 10 mazes sampled via `setLevel`
for the art pass; phone 390x844 trusted CDP touch (tap-to-start on the
hero card, float-stick drag walks 4.5 cells up / 1.2 left, A-button sword
landed a ghost hit, PAUSE/RESUME by touch).

**Found 1, built the same session:** the chrome PAUSE button dispatches
the catalog's synthetic '?' (`src/utils/pauseEvent.js`) and the shell law
is "'?' toggles PauseOverlay" — but Gauntlet's `onKeyDown` answered only
Escape/Backquote, so the button was dead on every surface, and on a phone,
where it is the *only* pause affordance, the run could not be paused at
all. The README's Controls line already claimed `?: pause`. Fix: `?` (and
shift+Slash) now pause exactly where Escape does. `gauntletplay` gained two
player-surface checks (a real click on PAUSE opens the overlay, RESUME GAME
closes it) — 30/30 green (was 28/28); a phone touch re-probe confirms the
open/close round-trip. `gauntletcheck` 420 PASS; `lint:gauntlet` 0 errors.
README gains a "Pause dialect — scout round 1" section; `scout-log.json`
records the scout (Gauntlet: last, found: 1) in the same commit.

**Ruled out by play, not filed:** progression (mazes 1->4 in ~40 s each),
death + game-over -> select -> restart, gold/score/keys/arrows all fire;
the float-stick works with a drag (a stationary touch is a zero vector —
technique, not a bug). **Observed, not filed:** the float-stick zone paints
nothing at rest (#11144's stick well is a per-game opt-in Gauntlet never
took) — the select-screen hint line is the phone's discoverability anchor.

## Ladder walk (step 2)

Empty at kick: no halt, no steer, no red main, no player feedback meat, no
unheld bug. The one live item was the dead prior session's stranded PR
#11646 — resumed and merged it (`95fdd7f`, closes #11645), then the picker
answered SCOUT GAUNTLET round 1 (#11657; no scout-log entry had ever
existed for Gauntlet).

## Polish pass (step 5)

One found, one built — the round's scout bullets ARE the polish feed. The
one observation not filed (the stick well at rest, #11144 opt-in) is where
a polish pass would start next.

## Next queued game

No queued titles: `game-queue` empty at kick and at wrap. The ladder next
session: rungs 1-5 first, then the flagship gaps, then the scout picker —
Gauntlet was just scouted (round 1), so rotation sends the next scout
elsewhere until the log says otherwise.

## Open questions

None filed this session.

DEPTH: lane=a work=#11657 peak=82203 compactions=3