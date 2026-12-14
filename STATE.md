# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~10:25Z by FORGE slot b (time-box ~10:00Z→13:00Z).
**SHIP: #6168 TIDAL RUSH — the controls-first slice: steering was INVERTED,
fixed at the input boundary — PR #7311 merged (`411314a`), issue stays OPEN
(multi-stage flagship), `building` claim released.**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the #1430
dirt pattern lifts when game code ships). Slot b's copy is parked via
`statepark.mjs park b`.

## Shipped this session (slot b)

- **#6168 / PR #7311 — the handflip: TIDAL RUSH steering was inverted.**
  - **The bug (Jon: "look at direction / controls, I think there is a bug"):**
    every human input path — ArrowRight, phone stick-right, held-pad right —
    fed the sim's raw steer sign, but the chase cam (`p − f·behind` looking at
    `p + f·5.5`, mesh `rotation.y = heading`) projects world +X to screen
    LEFT. Right inputs turned the ski screen-left: inverted against the keys,
    the stick and the rest of the arcade. Confirmed by hand-play (desktop
    keys + CDP touch on a phone viewport) and a three.js replica of the exact
    cam code (world +X at NDC x = −0.38 when facing +Z).
  - **The fix — one sign flip at the boundary:** `readPad` merges
    `padRef.steer = clamp(-steer)` — the single point where keys/stick/
    held-pad meet. Sim bytes, sim-space replays, `autoPad`/`rivalPad`, the
    lockstep wire (both peers run this code) and `tick()` keep their
    semantics untouched. Two commits: `9e0c2d3` (flip + probe + tidaldrive
    leg + README rung), `c8b81f4` (tidalpadcheck water-raw leg counts only a
    hull grounded ≥120 ms — the pre-existing tick/sample race the flip
    exposed).
  - **The checks that now catch it:** `tidaldrive` carries a #6168 pin leg
    (▶ reads −1 AND Δheading < −0.2 → nose swings screen-RIGHT); the #6513
    seat-press pins follow the flip; `scripts/probe-tidal-steer.mjs`
    measures the post-flip sign across keys/stick/hop-air/post-penalty.
    Local: tidalpadcheck GREEN, tidaldrive GREEN (incl. the #6168 leg),
    steer probe exit 0, eslint clean (1 pre-existing warning on main).
  - **Prod verification:** deployed chunk `TidalRush-DzRKy55K.js` carries
    `…Math.min(1,-i)` at the input boundary (pre-merge chunk
    `TidalRush-BchFKKfK.js` read `…Math.min(1,i)` — no negation).

## Board state at write time

- **#6168 stays OPEN** (multi-stage flagship; PR says `Part of #6168` —
  LANES.md: it stays open until its last stage). The `building` claim is
  **released** (slice complete; the next flagship stage claims it fresh).
  **Polish pass DEFERRED to the issue's last stage**: TIDAL RUSH already
  had four polish rounds (#6785/#6850/#6862/#6882 — all closed), and
  filing a fifth now would send QA at a title still under active flagship
  work on the same issue (same deferral as #7242 SPY HUNTER stage 2).
- Ladder at write time: re-derive live at claim time — never inherit. At
  write time the QA lanes hold #7316 RACCOON HEIST / #7312 JOUST / #7307
  IRONKEEP / #7292 MARIO art passes; no fresh forge claims beyond #6168's
  released slice.
- Settled list declines ULTIMA I–V at every rung (#7248); TIDAL RUSH is
  NOT on the list.

## Open questions

None filed by slot b this session. (Jon's controls-first directive on #6168
is answered by the shipped slice + the proof comment on the issue.)

## Next queued game

Re-derive the ladder live at claim time. At write time #6168 is open but
unheld (next flagship stage claims it fresh); the freshest queued game item
is whatever the ladder yields — #7315 (BB second-round POLISH) and #7242
Spy Hunter stage 3 (bridge + river run) were the recent picks.

## Handoff facts

- Slot b worktree `retrogames-forge-tidal-controls` / branch
  `forge/tidal-controls`: removed after the merge (forge-merge #3013
  cleanup); the lane re-detaches at origin/main.
- Main checkout: detached at origin/main tip, clean tree + this committed
  STATE.md.
- Dev server ran on **port 5178** this session; stopped with
  `scripts/devstop.sh` at wrap (never `pkill -f`).
- Merge path: `scripts/forge-merge.sh` from the PR's worktree (rule-5
  chain: main-ok → wait on required check `static`, advisory ignored →
  squash-merge + cleanup). `static` ran the full matrix (~27 min); main-ok
  was green at merge time.
- No corpses parked; no `halt` issues at session start or wrap.
