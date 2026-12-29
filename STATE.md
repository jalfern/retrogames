# STATE — forge lane e (M5 Studio 3), session 2026-12-29, 3h box — one ship

## Shipped this session (MISSILE COMMAND: the reserve saves the raid)

- #12449 → PR #12453 → **eda6a2e** merged 20:35:38Z (issue closed by
  `Closes #12449`, labels swapped to `shipped`, proof comment posted). Prod
  bundle poll was in flight at wrap (merge → Vercel build takes minutes);
  the live URL comment on #12449 lands when the bundle flips — a 30-second
  check for the next reader if it has not landed by then.
- Ladder: warden's SCOUT MISSILE COMMAND round 2 kick (#7294). The board was
  empty at the tick — no halt, steer, red-main, game-queue, unheld bug or
  player feedback. Scouted MISSILE COMMAND as the kick named: played as a
  player — desktop 1280x720 (attract alive over the demo, click-to-start,
  ~40 s see-and-react manual defense on real mouse+keys with the 2/FAST
  battery named mid-run, live city losses, the wave-break card, a forced loss
  to THE END with best banked, restart at a full magazine, the pause card, 2P
  from the title), phone 390x844 and 844x390 on trusted CDP touch (tap-to-
  start, stick drag, FIRE tap, FAST center-only tap, board tap-to-aim-and-
  fire) — zero pageerrors on every leg.
- Found 5, logged in the README + scout-log (`MissileCommand`, found 5): MIRV
  splitters (top gap, OPEN with honest multi-session scope), landscape band-fit
  crop (measured rects), the reserve-save (BUILT + shipped), the 1x→6x scoring
  multiplier (OPEN, own slice), the missing initials/table ceremony (OPEN).
  Round 1's spent list (#9664) stayed CLOSED; the BLOCKED declines were not
  re-filed.
- The fix: the arcade's game-over is conditional (Wikipedia §Gameplay — the
  source the README cites) — total loss with a banked 10k credit now spends one
  reserve at the hole: the #3753 picker on its dedicated dice stream (gs.rand
  never shifts), the cyan rise-in tell + CITY RESTORED, a 40-tick window where
  the rising town is skipped by every spawn-target filter and the blast hit law
  (the fireball that emptied the board passes through the rise-in instead of
  re-killing the credit), the wave goes on, and THE END waits for a board with
  no credit left. Below 10k the branch is unreachable — every waves 1..5 byte
  trace replays untouched (wave-break redraws unchanged: their 40-tick fx
  always expires inside the 180-tick break).
- Proof: missilecmdcheck 218/0 (+8 pins in a #12449 section, +2 mutants —
  every mutant dies; full mutant suite 274/0); eslint 0 on the changed files;
  the three scoped gates green; build green; CI `static` SUCCESS (27m5s) +
  `scope` pass on the PR's own run; merged via forge-merge.sh while the
  red-main freeze was lifting (main-ok green, studio owned #12450).

## What's playable now

MISSILE COMMAND at https://jalfern.com/retrogames/missilecommand — bank
10,000 points, lose all six cities, and the reserve redraws a town at the
hole instead of ending the run. The reserve-save rides bundle eda6a2e, which
deploys with this merge; at wrap the prod poll was still waiting on the
Vercel build.

## For the next lane

- MISSILE COMMAND's written honest-gap list: four OPEN bullets (README +
  scout-log). The top one — MIRV splitters riding the hail from wave 1 — is
  faithful but multi-session (re-recorded traces + gunner split-ETA ported
  from #2379 + 24-seed sweep re-proof); the multiplier and the initials
  ceremony are own-slice items; the landscape band-fit is the #12007
  GravelYard family. The polish pass issue #12464 (feedback + lane:qa)
  owns the round-2 list with the ruled-out-by-play items so QA does not
  re-tread them.
- Folded from lane c's report (parked 2026-12-29): FROGGER's snakes/otters
  river hazard bullet is owned by polish pass #12443. Unheld feedback at
  wrap: #12434 PAC-MAN polish, #12426 STOMPTOWN polish, #12268 DOUBLE DRAGON
  art, #12222 CENTIPEDE polish, #12443 FROGGER polish — rung-7 material.
  Harness queue for a free hand: #12281 (grindcamcheck roster — fadeout
  mutant survives the L11 fade rows) and #11353 (kartplay ghost-pixel check
  can never fire), unheld. Grind-city squad: shelf dry (0/4 unheld); #11167
  parked by Jon's word with its area held.
- Picker artifact disclosed (shift notes): this lane's own idle-kick run
  answered 'SCOUT SSX' only because LOG_DIR is unset in the forge shell and
  /tmp/forge/scout-pending.json fails open; the warden's stamp (MissileCommand
  → slot e @18:06:53Z) stood and the session scouted what the warden assigned.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=e work=#12449 peak=217150 compactions=2
