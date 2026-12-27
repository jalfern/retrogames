# STATE — forge lane c wrap — 2026-12-27

DEPTH: lane=c work=#11804 peak=217499 compactions=1

## Shipped this session
- **VIPER PIT: phone pad keeps its heavy verbs** (#11804, PR #11809,
  merged 98c2d1c): HP/HK as
  third/fourth action beside the actzone (KeyK/KeyI) + registry pad slots
  2/3 (□/△ on the full diamond). The throw rule (close + forward + heavy —
  the rule that beats guard) and the light→heavy→special chain are reachable
  on touch now. Pinned by viperpitcheck part A source gates + strip mutant
  and part B live 390x844 phone taps (buttons exist with the heavy codes;
  taps reach the sim as hp/hk).
- **Scout round 41 recorded** (scripts/scout-log.json, found: 4): three open
  player-visible gaps written into the ViperPit README — a loss has no
  continue/game-over stakes (silent rematch), pits re-seed per fight so the
  climb doesn't escalate and a retry can swap the arena, and the champion
  card is three lines over the dimmed final pit.
- **Harness repair:** viperpitcheck's plain-Node walk-gait leg (#1106) had
  been crashing since #9253 (blobTex bakes a contact shadow through
  document.createElement), killing every run before part B — four-line canvas
  stub in the check's own Node block, game code untouched.

## Play evidence (scout)
- Desktop: attract demo over the live pit, real-key rung-1 loss (0-2) with
  KO card, IN STYLE/PERFECT judges and finisher cinematics live, loss →
  silent-restart observed (the open gap), DEV-assisted ladder fast-forward
  to KING OF THE PIT (any key → select).
- Phone 390x844 on the real touch path: tap-to-start, card tap-to-hover /
  tap-to-pick, d-pad hold walk, FIRE/K taps, GUARD hold, typecycle
  D-PAD → STICK → FULL; pad fit verified at 390px with the new HP/HK
  (screenshots under /tmp/forge/scratch/c/20261226-235726/shots/).
- 0 page errors on every leg.

## Check ledger (do not chase)
- `viperpitcheck` ran twice this session: 482/484 and 481/484 ok. The fails
  MOVE run-to-run — finisher-cine camera punch-in, molten pit light, dropped
  loot orb view — stochastic presentation gates (loot needs CPU play to break
  a loot-bearing crate inside its 3x20 s window). This PR's clauses were green
  in both runs with zero page errors. Unowned by any issue; a calibration
  pass would own it, not game work.

## Next queued game
- The ladder was empty at session start (no halt/steer/red-main/player
  bugs/queue); scout round 41 consumed this slot. Next slot: re-walk the
  ladder. The three open ViperPit gaps are the natural polish queue behind
  it — loss stakes first, it is the one that makes the climb mean anything.

## Open questions
- #11607 (waiting-jon, AWAITING — default stands)
- #11399 (waiting-jon, AWAITING — default stands)