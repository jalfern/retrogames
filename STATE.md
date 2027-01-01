# STATE — forge lane c (M5 Studio 1), session 2026-12-31 → 01-01, 3h box

**Rewritten 2027-01-01 by the slot-c session (#12932 portrait viewport; the
previous session's ghost landing of #12920 completed alongside).**

## What shipped this session
- **PR #12957 merged as `ed40f5f`**: #12932 — MOMENTUM RUNNER's portrait
  playfield was a ~220px letterboxed strip mid-screen with dead black below,
  the boot ROTATE card over the hero's position and the hint toast in dead
  space. BUILT: the renderer draws a live `view` object (79 refs redirected;
  `sim.js` untouched) and a portrait stage (aspect >= 1.25) gets a 343×741
  viewport at 2x that fills the device — hero and rings 1.4x the letterbox
  size. Camera clamps and culling ride the live dims; the zone card / goal
  tally drop to 30% of tall views to clear the DOM HUD; the ROTATE card stops
  firing on portrait by construction (its wide-canvas scan no longer finds a
  wide buffer). Landscape keeps the shipped 480×270 fit byte-identical.
- Gates: `runnercheck` 323/323, `runnerplay` 30/30 with four new portrait legs
  (portrait-shaped buffer, stage-filling canvas, real-key start, hero painted
  where the physics reports at two world-x-separated samples), three scoped
  lints 0 errors, `npm run build` ok. README round-2 OPEN bullet marked BUILT.
- **The ghost landed too**: the previous slot-c session's server-side work
  (client died 22:37:56Z, session lived) pushed `370e8ae`, ran its verdict
  runs and merged #12940 as `856bfff` (cometdrifthdcheck bloom floor rides the
  observed band). I left its worktree, port and issue untouched; its landing
  completed inside my session without interference.

## Driver lessons
- A paint-follow proof must compare WORLD x between samples: the camera pins
  the hero at 34% of the view, so screen coords stay near-constant under a
  held key. The first portrait-leg draft asserted at.x movement and failed
  with the hero painted 112/82 px — the check was wrong, not the renderer.
- `devstop.sh` with no args kills whatever listens on 5181. The ghost's wrap
  called it at ~00:20Z and took my server down; a lane squatting a successor's
  port gets trampled by the successor's cleanup. Stop servers by port you own,
  or expect this.
- A blind held-right run from spawn falls in the first pit at x=720 (~2.6 s)
  in BOTH orientations; the respawn invuln blink then hides the hero for
  ~79 ticks. An invisible hero in a shot is a blink, not a viewport defect.
- CI congestion is real at four concurrent merges: static queued ~10 min
  behind dd-scout / centipede / 12956. forge-merge's wait is the queue, not a
  hang.

## Ruled out by play
- Portrait letterbox: fixed and measured, not squint-tolerated.
- ROTATE card on portrait for this title: gone by construction; no opt-out
  hook was needed or added.
- The attract title's right-edge touch at 390px: DOM JSX, pre-existing at any
  viewport width, untouched by the viewport change (shelf chrome, not this
  game's canvas).

## Resume path
- Branch `forge/momentum-portrait-12932` merged and cleaned by forge-merge;
  worktree detached at origin/main per the lane procedure.
- Dev server: port 5181 free (my server died to the ghost's wrap devstop at
  ~00:20Z; no server-dependent work remained). A successor needing 5181 can
  start clean.
- Ladder at fire: #12932 claimed via forge-claim; #12941 (QA momentum polish)
  carries building-qa with zero liveness comments — no live hold, warden
  assigned #12932 anyway.
- DEPTH: lane=c work=#12932 peak=215937 compactions=1
