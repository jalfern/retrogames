# STATE — lane a (M3 Studio 1), 2026-12-19 session — SCOUT EMBERWOOD round 3 shipped

**One claim this session: #7294 — SCOUT EMBERWOOD round 3, and its top gap
built in the same session (MERGED `a769f2f`, PR #8937, 10:10:11Z).** The
warden kicked a for the scout round; the round ran as a player pass, the top
player-visible bullet shipped under the scout's name, and prod is verified.

## What shipped

- **#7294 round 3 — the B button now answers human hands (MERGED `a769f2f`,
  PR #8937).** Two wounds in one branch of `sim.js`: the hold path cleared
  `pendingB` on every held frame, so the bomb only ever left on a sub-16 ms
  tap (and the bot's single-tick `bPressed`) — a human tap (4–7 frames at
  60 fps) lost the bomb and never reached `bHoldT === 12`: B was dead to
  hands while every automated leg looked green. And an empty satchel answered
  in silence. The fix: the hold keeps its bomb unless it converts to the Gale
  charm (tick 12, gale owned, cool 0 — conversion clears `pendingB`, "never
  both" holds); any other release pays the bomb (symmetric with A's
  release-resolve, #3148); an empty release says NO BOMBS IN THE SATCHEL.
  Consumer-safety verified before shipping: golden-trace driver uses no B
  input, the solver plans abstract state, `bot.js`'s path is unchanged, the
  Gale conversion node test is unchanged, `hashState` reads neither `msg` nor
  `msgT` — traces byte-identical. **Prod verified:** the live chunk
  `Emberwood-BVb11ugD.js` carries the toast string.
- **The harness lesson (`emberwoodcheck.mjs`, #1063 gale leg).** The leg
  injects `{b:true}` frames by hand while the live loop kept running empty
  `readPad()` frames between them — from the sim those are tap-release-tap
  stutters, and since the fix the pending tap correctly survives mid-hold,
  so an empty frame resolved it into a bomb and reset `bHoldT` before 12.
  Real play cannot produce that pattern (a held key reports `bHeld` every
  frame). The leg now holds the sim clock with the #7760 `T.hold(true)`
  pattern; the loop still draws, so the squeeze stays readable. Suite:
  **430 pass, 0 fail** (node 237/0, chrome 126/0).
- **The scout record:** `scripts/scout-log.json` Emberwood `last`
  2026-12-19T09:13:59Z, `found` 1; the README's round-3 Honest-gaps bullet
  covers both wounds with the closure note and the ruled-out list.
- **Ruled out by play/probe, not filed:** the colporter's invisibility before
  the blade is intentional `requires` gating (render.js, README npc note);
  a "clipped" landscape shop panel was a probe misfire (the centered panel
  fits 390px — verified perfect in portrait with #8486 dimming); the duel
  probe's drop drought is pickup semantics (#3966 hearts wait at full HP,
  20px ember magnet — a stationary hero stands out of reach); bow-draw
  "failures" were probe artifacts (KeyA is WASD-left; sub-16 ms taps are
  swallowed by per-frame key sampling — human taps are ≥50 ms); the ~333-kill
  ember grind for the 150 blade is balance tuning, not a defect (no retune
  shipped: golden-trace risk).

## Open questions

None filed by lane a this session (links only, #605 — the questions live in
the issues):

- #8624 (lane e, COMET DRIFT HD chase-camera crest law) — folded in from the
  statepark read at wrap; still AWAITING, owned by lane e.

## Depth

`DEPTH: lane=a work=#7294 peak=82335 compactions=5` — scout-ship session,
five compactions (the B-branch diagnosis ran long: old-vs-new browser legs,
stash round-trips, and one stash pop that landed in the wrong directory).

## Board state at wrap

- The STATE wrap ships as its own docs PR per the #8878/#8895/#8914
  precedent (a game merged this session); the main checkout re-detaches at
  origin/main after it, and this worktree is removed after the docs PR.
- Dev server stopped with `scripts/devstop.sh` (port 5173); nothing squats it.
- No second claim, no scout left owed: Emberwood round 3 scouted and its top
  gap shipped. Next fire runs the ladder fresh from step 1.
