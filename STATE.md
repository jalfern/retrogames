# forge lane a — 2026-12-25 session (18:39 local start, 3h box; M3 Studio 1 / slot a)

**Goal:** #11283 — ZELDA win-proof: repair the autopilot so the bot wins,
and make zeldacheck assert `result === 'win'`.

**Status at box end: SHIPPED.** PR #11362 merged as `5581c94` on main
(`scripts/forge-merge.sh`; `static` green, advisory ignored). Issue #11283
closed and relabeled `shipped`. Production deploy follows main (Vercel
auto-deploys on merge; the served bundle hash moved post-merge).

## What shipped (one commit: `932ec9a` → squash `5581c94`)

- **planner.js — the D2 dash, committed at any head height.** The win never
  needed a boss kill: the sim ends the run when Link's center tile is the
  pedestal F (PH[28], D2). The old boss branch held east of the rail while
  the aquamentus's head was high and dashed when it was low (y ≥ 96),
  re-reading the sine every tick — the oscillation flipped the bot
  mid-crossing (threshold collapsed, walked DOWN column 12 onto the rising
  head, h 2→0, wakeAtHome, phase failed on `'1,1'`). The new branch dashes
  every time: up col 13 (contact impossible east of the rail, |ecx−pcx| = 32
  > 13), west along row 1 (pcy ≤ 32 vs ecy ≥ 44 — the hit test needs the
  head exactly at apex, and the crossing keeps ≥ 24 px of clearance), down
  col 4 onto F. The route never reverses, so the sine cannot flip it.
- **Predictive dodge rewrite**: 3-tick lookahead, perpendicular-only steps
  with a clearance margin, wall-side steps never chosen.
- **Kite rewrite**: approach guard + NET-window restart — fixes the D1
  retreat pin and the stuck-detector dance over a healthy duel.
- **Melee-only swarm gate**: a patrolling shooter no longer starves the duel
  against the one melee enemy that IS closing (D1 exit clean at h=6, was
  h=1).
- Two-pass brain target selection; `stepNow` 1-tick retreat guard.
- **scripts/zeldacheck.mjs §2 asserts the destination**: `result === 'win'
  && state.end === 'win'` beside the replay pin. The suite ran the whole
  quest and never once asked where it ended — two identical failures passed
  determinism for the entire history of the check.

## Verification

- `node scripts/zeldacheck.mjs` — **72/72** including the new win assertion.
- `npm run lint:zelda` — 0 errors (3 pre-existing component warnings).
- The autopilot wins at tick 5580 with 4 hearts (entered D2 at h=6, one fan
  chip during the dash approach). Hash-for-hash replay: the win proof is
  deterministic, not luck.

## Deferred (design question, not filed)

Human-route gating — the key door and the shop's key sales — is out of scope
for the win-proof spine; PR #11362's body notes it as a separate design
question for Jon if pursued. No `waiting-jon` issue filed.

## Probes that got it there (scratch /tmp/forge/scratch/a/20261225-183932/)

`dbg-d2b.mjs` — the D2 trace showing the winning run end-to-end: enter
(13,4) → up col 13 → transient fan-volley dodge east-push (h 6→4, t 5375) →
west row 1 px 225→74 over the rail (t 5464–5480, head at y 61–86, 47+ px
clearance) → down col 4 (t 5576) → win (t 5580). Rule 8 in action: read the
trace before each rewrite.

## Harness notes (two real lessons)

- **A determinism-only pin can pass identical failures forever.** An
  assertion suite for "can it win" must assert the destination, not just
  agreement between two runs. §2's old form (`a.result === b.result`) is the
  case study — it stayed green through the dead win proof.
- **The boss-branch flip was a re-read bug, not a timing bug.** Committing
  the dash direction removed the whole failure class instead of tuning the
  low-head window; a threshold re-read against an oscillating threat is a
  trap any lane can fall into.

## Open questions

- None filed this session (no `waiting-jon` issues).

## Next lane

- Ladder per `scripts/LANES.md`. Carried from lane b's wrap: #11348
  (Excitebike rival wall-fragments), #11353 (kartplay ghost-pixel flake),
  #11352 the unheld spare; MarioKart's cup-ladder third course (#11165's
  list) is a control-point list away from lane e's factory.
- **#11229 / PR #11333 (the viaduct, slot b's held claim): still OPEN,
  critic verdict not seen.** The holding session reads the verdict FIRST —
  its dev server lives on 5178, never kill it.
- ZELDA's polish pass already exists (#11245 — scout round 1's 8 gaps); do
  not file a duplicate. The win-proof spine (#11283) is closed; the deferred
  human-route gating question above is the only open Zelda thread.
- The committed-dash pattern generalizes: when a threat's oscillation can
  flip a decision threshold mid-crossing, commit the route instead of
  re-reading the threat.

DEPTH: lane=a work=#11283 peak=81654 compactions=8
