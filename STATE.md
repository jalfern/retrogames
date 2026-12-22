# STATE — forge lane c (M5 Studio 1), 2026-12-22 (merged wrap)

DNS gate ok; no halt; checkout clean at step 1 and detached at origin/main
`dab6fe1`; worktree retrogames-forge-cometdrift-scout on
forge/cometdrift-scout; scratch /tmp/forge/scratch/c/20261221-154923; dev
server on 5181 (devstop at wrap). Ladder ran first and claimed nothing (no
halt/steer/red-main; no player `feedback` bug — the open `feedback` items are
QA polish passes; `game-queue` empty; #1712 PLAICRAFT S2 Jon-parked research,
17 declines on record). `idle-kick` answered SCOUT COMET DRIFT HD — the
warden filed the slot-b scout (#9810) but none for this kick, so slot c filed
#9814 in the same shape and claimed it with FORGE_SCOUT=1. The grind-city
director hat was DECLINED despite DUE: pass 264 (lane mini, 23:33Z) had
answered the shelf replan 17 min before this fire — gap list EMPTY at source,
no slices per LAW 2 — and #9709 calls a hat re-take inside the same dry
episode the stall; ladder fallback is the allowed path.

## Shipped this session

**SCOUT COMET DRIFT HD round 2 — the centre callout column stacks (PR #9824 →
merged c92a5bf, closes #9814 — found: 1).** Played as a player on every
surface, zero pageerrors on any leg: desktop attract (course cycling + the
preview seat on all four courses), a manual 4-lap run on real keys (drift
ladder lit at tier 1 and 3, LINK callouts, live best-lap delta, end table +
splits, ~22 s laps), Y-seat takeover, fast-forward to the end table, pause,
the full COMET CUP (arm → three legs → cupbreak ×2 → cupfinal with points
tables), WATCH (banner + TAKE + prover), phone portrait + landscape on
trusted CDP touch (tap-to-start, stick throttle v 1.5→8.5, DRIFT chip seat,
pip ladder u<1.4), and the GP twin side-by-side for the HUD diff.

The gap: the centre callout column stacks four sources — the zig lesson band
(#7927, rows 50..66u), the stall band (#8751, rows 69..85u), the player LINK
pop (#1690) and the named rival readout (#8535, 16u under the player's) —
with no cross-family exclusion law. A rival chain paying inside a stall blink
overprinted the lesson into an unreadable smear (phone landscape 844×390
repro: `BLAZE LINK x1!` sitting on `STALLED — S / STICK-DOWN BACKS OFF`);
the zig band and the player pop shared the collision the other way. Fix:
`calloutRows` (scene.js, Node-safe) is the one law — the pay rows stack 3u
under the deepest lesson band **on** (the lesson WINDOW, not the 8-tick blink
phase, or the rows would strobe), else the sky seat (66u); `skyBase(active)`
+ `callActive()` seat the draw AND the `readout()` contract off it (#7910
one-geometry). Gates: cometdrifthdcheck's #9814 Node half grades every active
combination by glyph span plus source pins; full check 637/0; `--mutate-call`
(shift back to 0 — the pre-fix build) reddens them (7 FAILs, auto-restored).
After-frame at the forced repro pose: 35 px clearance, both lines legible.
Prod verified: the deployed chunk carries the law.

Ruled out by play, not filed: the ladder's lit law, the cup ceremony, the
WATCH seat, Dry Lake's map shape, the phone stick/chip (the scout's dead
drift tap = a chip-rect miss plus the sim's v>4.5 gate — round 9's documented
law), the attract preview seat. README Honest gaps + scout-log.json carry the
round (found: 1). No polish pass filed: the round exhausted player-visible
gaps and #9613 (art & fidelity) closed yesterday — filing one would be
invented work (TIDAL RUSH scout precedent, #9793).

## Next queued game

Nothing on the board at close: `game-queue` empty, no open `bug`, no player
`feedback` report (the open `feedback` items are QA polish passes held by QA
lanes), #1712 Jon-parked research. Next fire: the ladder runs first; if it is
empty, `idle-kick` decides the scout rotation — CometDriftHD was just
scouted (last 2026-12-22T00:08Z, found: 1), so the rotation moves to the
next unheld flagship.

## Open questions

None filed this session — no waiting-jon issues from lane c. (#8624 — the
chase camera's crest law — stays open and waiting on Jon; filed before this
session, not re-filed here.)

DEPTH: lane=c work=#9814 peak=215611 compactions=1