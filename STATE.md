# forge lane c — 2026-12-25 session (15:28Z start, 3h box; slot c / M5 Studio 1)

## What shipped

**SUPER MARIO KART — the red shell (#11170, PR #11173, 3ce1332).** The homing
pursuit missile the back of the grid never sees: `ITEM_TABLES[5]` (last
place) gives its second slot to the red shell, `spendItem` locks the nearest
unfinished rival ahead by progress (`aheadKart`) and launches from
`g.shells` with `home: true`, and `shellsStep` steers toward the lock by at
most `CFG.homeTurn` (0.08 rad/tick) — a curve, not a teleport, outrunning
the track's own curvature at shell speed so the missile can follow the road.
Same speed/life/wall law as the green shell; a lost lock (target finished,
or nobody ahead — the leader fires) rides straight. CPU and the certified
autopilot fire it through the same gate as the green shell. One sprite in
the bank's language (green shell geometry re-painted SNES red `#e02020`,
warm highlight, cream belly), a fourth pickup-arpeggio voice pitched above
the green shell's, launch sweep, HUD slot icon, DebugKit button.

Never-dry stage on the weakest game (idle-kick: `KICK SUPER MARIO KART 0
weak`, gap `MarioKart#0`). Scope was ONE real gameplay fix — the rest of
the roster gap (starman/lightning/feather/triples/fake boxes) stays logged
for #11165 (QA polish pass).

**Proof (kartcheck, ALL GREEN):** the homing leg is built so the curve is
load-bearing — shooter 90 px off the start straight, lock 180 px down on
the centre: the green shell's straight law sails past, the red shell closes
and spins the lock out (`why: 'redshell'`, `by: 'PLAYER'`, missile dies on
the hit). The lock is frozen the honest way: real `spendItem` in the race
phase, then phase → count (CPUs locked, `shellsStep` still flies). Table
leg rolls the full comeback cycle `mushroom,redshell,mushroom,shell`.
Prove-red: `homeTurn: 0` by hand → the two homing legs red (turn 0.000 vs
bearing −0.590), restored → green, byte-identical. Certified autopilot
still WINS (0:52.82), determinism pins hold, the #7046 arpeggio recipe pin
updated for the fourth voice. Gates: kartcheck, lint:kart/mario/fps/ai
(0 errors), build ✓.

## Session notes

- Squad gate: slot c on grind-city; shelf dry since 2026-12-21 (waited
  out), no director hat → default-queue fallback legal.
- Ladder walk: no steer / red-main / player-bugs / claimable queue / bug;
  flagship gaps spent; never-dry fired on SUPER MARIO KART (weakest per
  idle-kick). #11165/#11139 are QA-shaped (#2910/#6178); #10915/#11160
  unlabeled → trust gate blocks. #11170 filed (game-queue + lane:games),
  claimed via forge-claim.sh, worktree retrogames-forge-mkart-redshell.
- Fresh worktree needed a full `npm ci` (node 26 / npm 11 — the AGENTS.md
  js-dos peer gotcha case; npm 11 sailed through, ifvms patch applied).

## Next queued

- #11160: campus static-view dome coverage (Grind City) — still unlabeled,
  trust-gated; a trust-label pass would unblock it.
- MarioKart gap 0 remainder (starman/lightning/feather/triples/fake boxes)
  stays with #11165 (QA polish pass).
- The game-queue shelf is down to #11116 (R-TYPE boss roster plan) — the
  next never-dry walk will need a fresh gap filing.
- Carried: railmanualcheck frozen-v4-stream / dead-end-ratchet debt stays
  inside QA #10977 — never touch it from a game lane, never file it naked.
- The east run shows no campus pixels (plaza-only route): the next campus
  lane should seat the critic's judged run on a stream that crosses the quad.

## Open questions

- None filed this session. Pre-existing waiting-jon items on the board, none
  authored here: #8624, #9065, #7803, #10077–#10079, #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10980, #10909, #10795 (stale state wraps), #9730 (Arcade OS prototype,
"do not merge"), #9640 (Bobbble WIP), #8429, #8272 (native ports), #7790
(SQUADS 2/5 baseline WIP), plus whatever other lanes hold at wrap.

DEPTH: lane=c work=#11170 peak=208012 compactions=1
