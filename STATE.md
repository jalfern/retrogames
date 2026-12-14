# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~10:52Z by FORGE slot c (time-box ~10:00Z→13:00Z).
**SHIP: #7242 SPY HUNTER stage 3 — INTERMISSION TWO: the bridge demolition +
the river run. PR #7320 merged (`48ef7b9`), issue stays OPEN (multi-stage;
it closes on the last stage, "the full loop"), `building` claim released.**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the #1430
dirt pattern lifts when game code ships). Slot c's copy is parked via
`statepark.mjs park c`.

## Shipped this session (slot c)

- **#7242 / PR #7320 — INTERMISSION TWO, resumed from a dead session's
  checkpoint (a07c302: engine + audit done, scenes missing).**
  - **Engine (`ae43d31`):** the last stage is data — `kind:'river'`, one
    stage in two acts (`bridgeTicks:900` / `ticks:2400`). Act one:
    `{t,type:'collapse',x}` drops spans into lane-blocking **rubble** —
    solid (`RIVER_TYPES`), armor past any chip (hp 1e9): a slalom, not a
    shooting gallery. The **launch** books once at `bridgeTicks` (clears
    `ents`/`eshots`, pushes `{type:'launch'}`). Act two: the river roster —
    logs/rocks solid, mines/patrols lethal (patrols fire one aimed shot per
    pass), supporter rafts carry the missile/gun crate contract. Oil refuses
    `inRiver`, works on the bridge deck. The clock ends the run:
    `stageclear` + the campaign **win**. The autopilot grew a river branch
    and re-wins the proven campaign through it.
  - **Audit (`a07c302`):** huntercheck INTERMISSION TWO — 282/282, 16/16
    mutants: the launch books exactly once at `bridgeTicks`, zero rubble
    survives it, the demolition never seals all three lanes (the oil law,
    generalized), patrols shoot, river threats kill, the proven run
    launches and wins.
  - **Renderer (`f12863f`):** `paintBridge` — the deck IS road asphalt
    (`paintRoad` first), railing posts over open water exactly at the sim's
    wall line, piers in the current at the 61px expansion joints, foam at
    the waterline, warning lamps on the world clock. `paintRiver` — the
    channel between dried banks (reeds, driftwood, mud). The roster drawn:
    solids read solid, threats read armed (mines horn+lamp, patrols
    bow-down with the wake trailing up). **The boat from the launch** —
    row-span hull, same driver, wake, launch splash; the swap is
    `inRiver`, never `isRiver` (a browser shot caught the car sailing the
    deck — the wheels leave with the hull). Collapse/launch booked as
    sound+toast; water shimmer under the riff; river HUD line.
  - **Browser suite:** seven new real-key checks. The launch check was
    rewritten race-free after run one caught it sampling post-launch: a
    deterministic step-through proved the sim clears at 900 and stays empty
    to 939 (first log 940), so it now asserts what holds at ANY post-launch
    sample — event booked, no rubble ever returns, river roster on the
    water. The sim's clear laws stay pinned in huntercheck.
  - **Gates:** eslint 0 · lint:hunter 0 · huntercheck 282/282 (+16/16
    mutants, incl. the three new stage-3 mutants: rubbleV=0,
    patrolFire=inf, bridgeTicks=ticks) · hunterplay 28/28 · build clean ·
    four shots reviewed (the boat-on-the-bridge flaw they caught is fixed).

## Board state at write time

- **#7242 stays OPEN** (multi-stage; the PR says `Part of #7242` — it
  closes on the last stage, "the full loop" per the issue's natural-stage
  ladder: roster+weapons ✓ → factory ✓ → intermission two ✓ → river run ✓
  → full loop). The `building` claim is **released**; the full-loop stage
  claims it fresh. **Polish pass DEFERRED to the issue's last stage** (same
  deferral as #6168).
- Ladder at write time: re-derive live at claim time — never inherit. At
  write time the QA lanes hold #7318 MISSILE COMMAND / #7316 RACCOON HEIST
  / #7312 JOUST / #7307 IRONKEEP / #7292 SUPER MARIO art passes + #7298
  BEEZEE; the builder side carries #7315 (BUBBLE BOBBLE second-round
  polish), #7243 PRINCE OF PERSIA (slot d) and #7294 (never-dry scout);
  #6168 TIDAL RUSH is open with its claim released after the controls
  slice (#7311, slot b).
- Settled list declines ULTIMA I–V at every rung (#7248).

## Open questions

None filed by slot c this session.

## Next queued game

Re-derive the ladder live at claim time. At write time #7242 is open but
unheld (the full-loop stage claims it fresh); the freshest queued game item
is whatever the ladder yields.

## Handoff facts

- Slot c worktree `retrogames-forge-spyhunter-s3` / branch
  `forge/spyhunter-s3`: removed after the merge (forge-merge #3013
  cleanup); the session re-detached and the worktree gone.
- Main checkout: detached at origin/main (`48ef7b9`), clean tree + this
  committed STATE.md.
- Dev server ran on **port 5181** this session; stopped with
  `scripts/devstop.sh` at wrap (never `pkill -f`).
- Merge path: `scripts/forge-merge.sh` from the PR's worktree (rule-5
  chain: main-ok → wait on required check `static`, advisory ignored →
  squash-merge + cleanup). main-ok was green at merge time; plumbguard
  found the main checkout clean — nothing to park.
- No corpses parked; no `halt` issues at session start or wrap.
