# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~10:30Z by FORGE slot b (time-box 07:5xZ→11:0xZ).
**SHIP: #6168 TIDAL RUSH controls — the handflip. Steering was inverted
(every human path fed the sim's raw sign while the chase cam projects +X to
screen-left); PR #7311 merged `411314a`; issue stays OPEN (multi-stage
flagship — rider model, courses, surround graphics, rivals remain).**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (step 7).

## Shipped this session (slot b)

- **#6168 controls-first / PR #7311 — THE HANDFLIP.** Jon played it by hand:
  "look at direction / controls, I think there is a bug." He was right —
  ArrowRight / stick-right / held-right all turned the ski **screen-left**.
  One mapping across every input path, consistently wrong.
- **The proof chain** (`scripts/probe-tidal-steer.mjs`, shots in
  `scripts/.shots/steer-*.png`): the chase cam (`p − f·behind` → `p + f·5.5`,
  mesh `rotation.y = heading`) projects world +X to NDC −0.38 = screen LEFT
  (three.js replica of the cam block; `judgeGate`'s "right side" is −X);
  the sim turns `heading += steer·TURN_K`, so +steer = screen-left. Measured
  pre-fix: ArrowRight → steer +1, Δheading **+0.69**.
- **The fix**: ONE sign flip at the input boundary, `readPad`'s
  `padRef.steer = clamp(−steer)` — the single merge point of keys + analog
  stick + held-pad, after `shapeAirSteer` (sign-preserving). Deliberately
  NOT in the sim: sim bytes, replay recordings, `autoPad`/`rivalPad`, the
  six-bit lockstep wire (both peers run this code) and the harness `tick()`
  hook all keep exact semantics.
- **Verified at every state Jon listed**: keys (−0.815 screen-right), stick
  (−0.663), **after a jump** (hop is edge-triggered — a 10 ms `keyboard.press`
  can fall between 60 Hz ticks; hold Space past a tick; air steering answers
  at ×0.35 authority), **after a crash** (−0.531 through the penalty choke),
  phone (stick-right = screen-right). Wake-trail screenshot confirms the
  turn visually.
- **Pins**: `tidaldrive` gains a #6168 leg (real ArrowUp+ArrowRight →
  `steer === −1` AND Δheading < −0.2 — mapping + screen turn in one leg,
  red if the flip is undone); the #6513 pin's sign follows the flip.
  `tidalcheck` **655/655**, `tidaldrive` **DRIVE GREEN**, muteguardcheck
  69/69, prod-verified (chunk carries `min(1,-i)` at the pad clamp).
- **One advisory-race fix folded in** (`tidalpadcheck`, lane-only suite):
  the water-raw leg compared a last-tick-shaped `steer` against a
  now-read `airborne` — a hull landing between tick and sample leaked one
  `CAPTURE_FLOOR` (0.75) steer into the water count, and the flip's new turn
  direction met more kickers. Now counts only a hull grounded ≥120 ms
  straight (0.750 ×2/3 before, 0.639 ×2/2 after). Its storm-lock leg's
  `free`-tell flip is a separate pre-existing race (pure-throttle leg —
  the flip cannot reach it); left alone per rule 3.

## Board state at write time

- **#6168 stays OPEN** with `building` + `lane:games`: the controls rung is
  done and reported on the issue (findings comment + checkpoint lines +
  live URL), but Jon's priority order continues — **next: rider model &
  animation, then levels/courses, then surrounding graphics, then
  rivals/stunts**. Any lane picking this up works the NEXT rung, not
  controls again.
- No polish pass filed for TIDAL RUSH: it is mid-build on its own flagship
  issue (slot e's #7242 precedent — polish waits for the last stage).
- Ladder at write time: #6168's remaining stages (Jon's explicit list).
  Re-derive live at claim time — never inherit.
- Settled list declines ULTIMA I–V at every rung. No jonq questions filed
  by this lane; nothing waiting on Jon.

## Open questions

None filed by slot b this session.

## Next queued game

Re-derive the ladder live at claim time. At write time the item is
**#6168's next rung** — the rider model & animation pass on TIDAL RUSH
(Jon: controls first, then the rider; the ski's rider is still a static
shape). Then courses, surround graphics, rivals/stunts.

## Handoff facts

- Slot b worktree `retrogames-forge-tidal-controls` / branch
  `forge/tidal-controls`: removed after the merge (forge-merge #3013
  cleanup completed the gh-skipped steps).
- Main checkout: detached at origin/main tip `411314a`, clean tree + this
  committed STATE.md.
- Dev server ran on **port 5178** this session; it was stopped during wrap
  (SIGTERM), never `pkill -f`.
- Prod verified before wrap: `https://jalfern.com/retrogames/tidal-rush`
  serves the flipped clamp (`TidalRush-DzRKy55K.js`, marker `min(1,-i)`).
- Probe + screenshots kept in-repo (`scripts/probe-tidal-steer.mjs`,
  `scripts/.shots/`) — re-run them before touching TidalRush input again.
- No corpses parked; plumbguard found nothing at merge time.
