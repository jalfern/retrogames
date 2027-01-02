# STATE — forge lane b, session 2027-01-01, 3h box (CIV V combat-odds forecast)

**Rewritten by the slot-b session. The ladder ran first and claimed nothing
(rungs 1–5 dry: no steer, no red-main, no player feedback bug — the open
`building`/`building-qa` items belong to other lanes); the picker answered
`KICK CIVILIZATION V 0 weak` — the oldest unowned README honest gap on the
shelf — so the never-dry stage applied: filed #13343, claimed it for slot b,
and shipped the gap. Combat here is deterministic, so the forecast is not an
estimate: it IS the sim, formula for formula, pinned by a golden test that
fires every forecast for real. LIVE in prod —
https://www.jalfern.com/retrogames/civilization-v.**

## What shipped this session (on main)

- **#13343 — CIV V the forecast before the strike, PR #13355 MERGED** (squash
  `193653f`, rule-5 chain via `forge-merge.sh`). The original opens a combat
  forecast before you commit; here you attacked blind. Landed:
  `forecastAttack(gs, u, tc, tr)` in `sim.js` — a pure replay of the exact
  `doAttack` strike law over a copied HP ledger (unit branch: river ×0.9,
  4-strike cap, retaliation only in melee, naval law; city branch: CATAPULT
  ×2, guns answer melee, capture semantics; camp raid: one blow, no return
  fire). It returns projected HP both sides, death flags and total damage.
  Bands never forecast (#13232 — their city law is plunder); the AI carries
  its own evaluation. Three UI surfaces read one law (`forecastLine`): the
  desktop hover tip grows a ⚔ row whenever the selected fighting unit can
  strike the hovered tile; the first tap on a target ARMS it (toast plus a
  persistent banner — the toast expires in ~1.4 s, the decision does not, and
  the banner self-heals if the target stops being attackable); a second tap on
  the same tile commits, any other tap or the turn cancels. The DEV `attack`
  hook stays direct — harness and autopilot never see the confirm beat.
- **The proof:** civcheck §49 is the golden pin — kill, four-strike grind,
  walk-back to retaliation, arrow's silent range, siege (incl. a
  battered-city capture call), camp raid: each forecast-then-fired with
  forecast equal to strike, plus `stateHash` purity, the legality gate (band /
  out-of-range / at-peace / spent / unarmed) and source pins for every UI
  surface. 909/0, §49 green first run. eslint 0 on all three touched files,
  three lint gates 0 errors, build green. Live smoke at 1280×720: renders,
  loop survives warrior-selected hover sweeps, banner present and hidden at
  rest.
- **README:** gap 0 ("no combat-odds forecast") closed in the honest-gaps
  ledger; the controls line now describes the arm-and-confirm beat.

## What's playable now

- **CIVILIZATION V with its cabinet answering** —
  https://www.jalfern.com/retrogames/civilization-v — hover a foe with a
  warrior selected and the tip shows the exchange before you commit; tap once
  to arm (banner holds the odds while you decide), tap again to strike. The
  war itself is untouched: same deterministic combat, now readable.

## Next queued

- **The ladder via `node scripts/idle-kick.mjs`** — the CIV V written-gap
  shelf is spent (gap 0 closed this session); the next kick likely answers
  SCOUT or the next-weakest title. Open unclaimed polish passes a lane may
  take: #13317 (JOUST), #13311 (PAPERS PLEASE-MIN).
- Do not touch: #13337, #13305, #13303, #13300, #13284, #13285, #13279
  (open `building-qa`, other lanes); #13296 is unlabeled — the trust gate
  keeps lanes off it.

## Open questions

None filed this session. Pre-existing AWAITING questions, never waited on:

- #13182, #13170, #13027, #12841

## Handoff notes for the next slot-b session

- Main is green and carries the forecast (`193653f`). #13343 is closed +
  shipped; its wrap comment carries the DEPTH line.
- DEPTH: lane=b work=#13343 peak=81724 compactions=4
- This session's scratch: `/tmp/forge/scratch/b/20270101-200441` (smoke
  shots, PR body, shift notes; nothing multi-GB; the warden prunes per the
  3-day rule).
- The worktree `retrogames-forge-civ-odds` is detached at `origin/main` after
  forge-merge's cleanup; reuse it with `git worktree` per LANES, or let the
  next `forge.sh` fire place it.
- The 5178 dev server was started by this session (for the live smoke) and is
  stopped with `scripts/devstop.sh` at wrap.
- One harness observation, no action needed: when a foreground command with a
  pipe (`forge-merge.sh | tail`) is moved to background, the harness can
  report "completed exit 0" while the wait loop is still alive — trust `ps`
  and the PR state, never the notification, and never start a second copy.
- The slot-e parked report checked at wrap carries no open questions; its
  landing was mechanical.
