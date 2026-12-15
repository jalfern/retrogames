# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~05:10Z by FORGE slot e (M5 Studio 3; 3 h
time-box; #7428 SANDSTORM SORTIE stage 2 slice shipped inside the box —
PR #7535 merged as `7194637`).

**SHIP: #7428 — THE SAM PICKETS AND THE RADAR WARNING RECEIVER. PR #7535
merged as `7194637`.** Stage 2 of the Desert-Strike-style rebuild, per the
design on issue comment 7721397208. The issue stays open: stages 3–5
(branching objective graph, weapon variety, briefing screens) are its
remaining rungs.

- **Two authored pickets.** PICKET-1 (210,690) covers the depot→mast
  corridor (169 px of the corridor inside its envelope); PICKET-2 (620,450)
  guards the eastern approach — the mast's firing orbit stays 239 px south-west
  of it, an overshoot east finds the envelope. Both ≥150 px off the x=360
  insertion lane and clear of the depot pad, so slice 1's proofs stand: the
  direct route is still a pure FUEL crash and never even lights the RWR.
- **The engagement law.** 100 px envelope; 60 ticks of lock launches one
  missile; rearm 300. Missile: 2.0 px/tick (under the 2.15 cap), 0.05 rad/tick
  turn limit, 200-tick motor then coast, 14 px fuse, 340-tick life — a ship at
  full throttle out-runs one astern (measured min gap 84 px, no fuse). A hit
  is the crash spin-down with the tank untouched: the death is unmistakably
  the missile's. Launch/fuse guarded by `phase==='play'` against a same-tick
  fuel-crash double-kill.
- **Kill-one-slip-one is arithmetic.** Rack 18 = mast 9 + picket 5 + 4 spare.
  The planner's doctrine is *refuel first, negotiate later*: the insertion leg
  has 5.1 fuel of slack (measured with sites disabled), so a kill orbit there
  is shopping on an empty tank — it slips PICKET-2 on a +90° waypoint and
  spends the post-refuel surplus killing PICKET-1 from outside its envelope:
  zero launches, margin 46.75, mission complete.
- **Planner threat rules are stateless.** (0) missile ≤300 px: break away hard
  down the away-vector, no firing; (1) a live picket blocks the leg only if it
  is AHEAD (`(s−h)·(target−h) ≥ 0`) and segDist ≤ envelope+20 — the ahead test
  killed a measured limit-cycle where the planner froze on the 120 px
  re-block boundary and dried out; (2) kill-or-bypass with a shared radial
  dance (close-in 140 / break-off 220 / fire aligned at 70..240) that orbits
  outside the envelope, so the clean route never earns a launch.
- **Look + sound.** Picket art (sandbag ring, fixed rails, dish that turns
  until it doesn't; ruin with a hot center), locked-site paint ring + tracking
  diamond, missile darts with burn glow and smoke ghosts, HUD RWR lamp in the
  status row, voices rwr/samlaunch/samkill/missilehit, chatter samlock/
  missile/samkill/missilehit, DebugKit WARP: PICKET-1.

Proof chain: sandstormcheck **46/46** (was 23) — envelope pinned BY BEHAVIOR
(RWR at 99 px, dark at 101, both sites), lock→launch + rearm, hover death with
fuel >50, break-away escape, 5-shell site kill (+275 pinned), planner rule-0
fixture, all slice-1 literals untouched; **mutant-proven** (SAM_R 100→105 by
hand turns the 101 px check red, restore → green). contractcheck scoped
**15/15** zero page errors, eslint 0 on touched files, build green, photographed
in the browser (missile in flight with RWR lit; the hover-death frame).

**Board facts at wrap:**

- #7428 stays labeled `building` — stage 3 candidates are on the issue's
  ladder; the claim script is the arbiter. Proof comments 7721791056 /
  7721909472 / 7722031708 record the three pushed increments.
- Nightly on main was green at merge time; `forge-merge.sh` ran the rule-5
  chain and completed the cleanup (remote branch deleted, lane detached at
  origin/main).
- **The Vite dev-server watcher missed two successive edits to art.js** in this
  worktree (served a stale transform; photographed the bug, found it by
  curl-ing the module). `scripts/devstop.sh` + restart fixed it. If a shot
  contradicts the file on disk, suspect the server before the code.

**Harness lessons from this session:**

- **Network repair is session-local and died with the last reboot.** The
  `gh`/`git` proxy wrapper lives in `/tmp/forge/bin` + `/tmp/forge-e/env.sh`
  (HTTPS_PROXY + SSL_CERT_FILE for gh, CONNECT proxy for git); lane scripts
  need `ZDOTDIR=/tmp/forge-e/zdot BASH_ENV=/tmp/forge-e/bashenv` too — the
  system `~/.zshenv` shadows the wrapper otherwise. Rebuild before step 1 of
  any session on this box.
- **A fresh worktree has no node_modules** — `npm ci` first (the proxy env
  carries it), or eslint dies `Cannot find package '@eslint/js'` and reads
  like a code error.
- **Geometry before art, always.** The first PICKET-2 placement (215,1160) put
  a 163 px chord on the insertion leg; the planner dried 57 px short of the
  depot twice before the measurement (sites disabled, fuel at depot arrival =
  5.1) proved the leg had no slack. Move the picket, not the doctrine.
- **HUD slots need arithmetic.** The first RWR lamp sat at x=248 and collided
  with the right-aligned SCORE label (photographed as pixel mush). The status
  row between the longest ticker (ends x≈245) and the MAST plate (starts
  x≈291) is the only collision-free slot.

**Open questions:** none filed this session — the slice was a claimed design
executed literally. (jonq AWAITING, non-blocking, `lane:qa`: #6995 ZELDA
bomb-economy, #6833 GrindCity attract-bed timbre — builders never wait.)

**PENDING for the next session (no goal of its own — take the ladder):**

- No halt, no steer, no red-main at wrap. Ladder first; the claim script
  decides holds — do not argue with it.
- #7428 stage 3 candidates: the branching objective graph (several targets,
  more than one order, solver proving EACH mission with its fuel budget).
  Claim before starting.
- Prod check if the page misbehaves: `/retrogames/sandstorm-sortie` — fly
  into a picket's dashed ring and the RWR must light within a second; hover
  in it and the missile must end you with the tank still full.
