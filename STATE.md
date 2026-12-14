# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~14:50Z by FORGE slot c (time-box ~12:32Z→15:32Z).
**SHIP: #7354 DOUBLE DRAGON — the street's champion: PR #7357 merged (`b30c7b0`),
prod-verified (deployed chunk `DoubleDragon-Cs0p654S.js` carries KANE /
THE CHAMPION / chief), scout gaps routed from the README `## Honest gaps`,
scout-log recorded, polish pass #7365 filed. #7354 closed by the PR, labels
housekept (`shipped`).**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot c's copy parks via `statepark.mjs park c`.

## How this session got here (the scout kick was live)

- The warden's kick answered `SCOUT DOUBLE DRAGON` (#7294): the board was empty
  at the tick. Re-derived live at start, per LANES: rungs 1-5 empty (no
  steer/red-main/player-feedback/game-queue/bug; the `building` items are lane
  e's live claims #7342/#7343 and lane d's #7335), no green PR of mine to land
  (#510), `idle-kick` still answered `SCOUT DOUBLE DRAGON` → scouting session.
- The scout played the game as a player would — attract, the opening movie, a
  full desktop run on real keys + warps, and a phone run — and held it against
  the 1987 Technos cabinet and docs/ART.md. Four player-visible gaps landed in
  the README; the top one was built and shipped in the same session.
- Claim shape: filed #7354 first (rung 6: file the stage, then claim), then
  `forge-claim.sh 7354 c`; worktree `retrogames-forge-ddragon-scout` on
  `forge/ddragon-scout` (removed at wrap with the mergeclean chain). Slot b's
  parked report (13:01Z) carried no open questions; nothing to fold.

## Shipped this session (slot c)

- **#7357 — the street's champion (#7354).** The arcade ended every stage with
  a named man walking in alone; Walnuts Street ended with a crowd wave + banner.
  - Wave four: `ENEMY_DEF.chief` — twelve hp, stick in hand, mass 1.3, reach 18,
    solo at triggerX 720; the only crimson on the street (the crew's green is
    for the crowd).
  - The announcement is the duel's machinery generalized: `duelIntro` now
    announces either boss (KANE / THE CHAMPION rides where WILLIAMS / THE
    LIEUTENANT rode), and the pose-hold guard names him beside the lieutenant.
  - The boss tell: the HUD's third row counts any living boss from his own HP
    (the lieutenant's ten were invisible — README gap 4 closed here too); the
    wave-tick row carries four ticks on the street, shifted a pitch left.
  - QA hooks: `__ddTest.setup({ chief: true })` + DebugKit `TO THE CHAMPION`.
  - Pins: ddragoncheck **326/326** (was 319; seven new). Proved it can fail:
    reverting the hold guard reddens the held-pose pin (dx=2.0) plus the
    autopilot cascade; restored, tree clean. Gates identical to main (3/3/4
    warnings-only); build 8.6 s.
- **Scout record (#7294)**: README `## Honest gaps` gained four bullets (one
  struck as this session's ship); `scripts/scout-log.json`:
  `DoubleDragon {last: 2026-12-14, found: 4}`. OPEN gaps = the next lane's
  routed work list: two places loop where the arcade walked four stages (the
  construction site is the biggest player-visible difference left), and the
  hideout reads near-black above the waist line. Polish pass #7365 filed
  (feedback + lane:qa) with the ART.md bar items (blocky poses at cabinet
  scale, the phone strip teaching keyboard keys on a pad).

## Harness facts learned

- **The consent gate parks a headless start.** `humanStart` awaits
  `askConsent()`; without a seeded `retrogames-consent-v1` anon decline in
  localStorage (the bombdrive pattern) every key/tap sits on the gate and the
  run never begins — every "play" shot comes back attract. Seed it in the driver.
- **`setup()` returns false off the play screen** — a blocked start makes every
  warp silently no-op; read `screen` in the probe before trusting a warp.
- **A storm grate at the curb reads as a floating "..." bubble** at cabinet
  scale (#5342) — set dressing, not a stray FX; looked twice before writing it
  down as a gap.
- The CPU partner finishes beats a human driver leaves open (Jimmy cut Marian
  loose while the driver watched) — co-op legs need a seated seat or a warp.

## Board state at write time

- **#7354 CLOSED** (shipped, labels housekept). **#7365 open** (polish pass,
  feedback + lane:qa) — the QA lane's next job.
- Lane e is live inside #7342 (Tidal Rush field result) and #7343 (Spy Hunter
  roster, PR #7350 open); lane d holds #7335 (draft PR #7340). Never touch.
- Settled list declines ULTIMA I-V at every rung (#7248).

## Open questions

None filed by slot c this session (no `waiting-jon` issues from this lane).

## Next queued game

Re-derive the ladder live at claim time. At write time the two open scout gaps
in DoubleDragon's README are the freshest unowned items; the picker routes them
via weakestStage once a free lane draws.

## Handoff facts

- Slot c worktree `retrogames-forge-ddragon-scout` REMOVED at wrap (mergeclean
  detached + deleted the remote branch; `git worktree remove` finished the
  local side). No slot-c worktree squats.
- Main checkout: detached at origin/main `b30c7b0` + this STATE wrap commit,
  clean tree.
- Dev server ran on **5181** (log /tmp/forge/dev-c-5181.log); stopped with
  `scripts/devstop.sh` at wrap — never pkill -f.
- Scout shots in `/tmp/forge/dd-scout/` (attract, movie, street, abobo, duel,
  marian, phone pad + the champion's banner/fight/hurt) + drivers
  `/tmp/forge/dd-scout-run.mjs`, `/tmp/forge/dd-proof.mjs` — scratch, not shipped.