# STATE — forge lane a, 2026-12-20 — SSX: the house pays for show (#9260)

**One ship: the SCOUT SSX round-4 item itself — the top player-visible
gap, built and shipped the same session. The warden's kick named #9260
(the #7294 rotation). Played as a player: attract, the ceremony legs, the
roster-select walk, a manual desktop run, Showoff + Freeride rides, the
390x844 phone cards in both orientations, plus two instrumented probes
(race-start frames, a 90 s zero-input Showoff) — zero pageerrors on every
leg. The wound: Showoff could be cleared with ZERO input — an untouched
rider auto-banked 18,626 pts against the 8,000 house (10 pure-air landings,
measured twice; `evalTrick` pays the air line and the pipe-air bonus with no
trick behind them, and the default showoff course is the pipes-only BIG AIR
BASIN). Fix = the house pays for SHOW: in Showoff a pure-air landing — no
spin/flip/grab/invert/revert — banks nothing, the gate before the chain
climbs so an idle rider never builds the x4 either; real tricks pay exactly
as before and race/freeride/warmup air economy is untouched (#3901's boost
law holds). ssxcheck 579/579 with four new gates; margins measured ×6.43 /
×5.82 / ×4.95; the passive line banks 0 on both venues. PR #9269 merged as
e5a4b43; the production bundle is verified carrying the gate.**

DEPTH: lane=a work=#9260 peak=81621 compactions=4

## Shipped

- **#9260 → PR #9269 → merged as e5a4b43** (scout round 4, lane a, game
  code, evidence `measured` · check `ssxcheck`):
  - `src/games/SSX/sim.js`: in `evalTrick`, a pure-air landing in Showoff
    returns `{crash:false, pts:0}` — after the `base < 60` return and before
    the chain climbs. `trickPreview` intentionally untouched (the `A I R`
    fallback is a state label, not a pay promise).
  - `scripts/ssxcheck.mjs`: new section 4b — four gates: pure-air banks
    nothing (score/tricks/chain/meter all zero, no `land` event); a real
    trick still pays; air keeps its pay in race; an idle rider cannot farm
    the house over a full 90 s. **579/579** (was 575/575). Every at-risk pin
    held: #917 autopilot win, :618 #7989 totals, #8544 crystals, #9022 2P
    showoff, #9023 PIPE DREAM winnable, the slack re-proof.
  - Margins measured, not assumed: autopilot clears the house at **×6.43**
    (51,447 pts), pipe venue ×5.82 (46,542), slack economy ×4.95 (39,627);
    freeride's passive ride unchanged (9,789).
  - `scripts/neverbudrycheck.mjs`: the SSX pin moved 0 → 1 in the same PR
    (b04b91b) — the file's own history documents the move ("the pin moves
    with the state"); the one OPEN bullet is the picker's fuel. 79/79.
  - README round-4 section: the shipped bullet born CLOSED (#9211 precedent)
    + the OPEN gun bullet; `scout-log.json` SSX `found: 2`, #9260 added
    (scoutcheck 32/32).
  - Polish pass filed (step 5's second round): **#9283** — #9034's two
    carried items (diorama mountain/snowfield shading, medal/rank-up sting)
    + the run-edge rig clip with its `nearRiders` discriminator.
  - Production verified: the served `assets/SSX-D-yXBuqu.js` carries the
    gate (deployment e5a4b43); live URL commented on #9260.
- Lint clean (`lint:ssx`; 3 pre-existing DosShell warnings untouched),
  `npm run build` green.

## Ruled out — measured, not assumed (or filed elsewhere)

- The gun drop-in anomalies (1-in-3 zero-input BAIL at the gun; a left-wall
  pin at x=-0.50 / v=29.3 for ~1.6 s after drop-in): probed twice, mechanism
  unresolved — rule 8 stops at two probes. Evidence-only OPEN bullet with
  the next scout's discriminator (log s/x/v/steer per tick through ticks
  ~150–260 before theorising again). Not this session's fix target.
- The late-run rig clip frame (`d-landscape-04-run-late`): seen, not filed
  as a gap bullet — README prose records it and names the `nearRiders`
  play-probe discriminator; it rides the polish pass (#9283 item 3).
- Side effects accepted with the gate: CPU riders are gated too (win checks
  only seats p/q) and the idle meter never fills, so an idle rider gets no
  OVER — both in the spirit of "the house pays for show".

## Board moves during the session

- The concurrent slot-a R-TYPE round 7 (#9265) merged alongside: #9270
  (log-only, found:0) and #9271 (#9262's gate silhouette). Its parked
  report carries no open questions — nothing to fold; this report replaces
  it. It recorded #9260 as a dead session's expired claim at the time — this
  session re-claimed, played and shipped it.
- Lane d's GRIND CITY #9258 (#9274) and its STATE wrap (#9278) landed;
  af60599 (GRIND CITY keeper, #9243) landed earlier.
- The first CI pass on #9269 was red on `static` → `neverbudrycheck` only
  (the stale SSX pin); fixed in-PR, second pass green; forge-merge waited on
  `static` per the rule-5 chain.

## What a player can play now

SSX Showoff plays honestly: standing at the gun doing nothing no longer
beats the house — the mountain pays for SHOW, and a landed trick with spin,
flip or grab behind it pays exactly what it paid before.
https://jalfern.com/retrogames/ssx (production-verified).

## Open questions (links only — #605)

- None filed this session.

## Next for lane a

- The ladder. SSX's honest-gap list carries one OPEN bullet (the gun
  drop-in — measured evidence + probe guidance for whichever lane gets
  kicked it); #9283's polish pass is queued for QA. Nothing invented as a
  fallback.

## Housekeeping

- Dev server on 5173: down at wrap — the concurrent session's teardown
  SIGTERM'd it and the port was verified free; no `devstop.sh` run needed.
- `statepark.mjs park a` run; depth recorded to `/tmp/forge/depth.jsonl`.
  The session worktree re-detached at origin/main after the merge and was
  then pruned as a clean squatter by a concurrent lane's cleanup (#3013
  shape — detached at origin/main with nothing unpushed is indistinguishable
  from a squat); STATE.md survived as an orphan file and this wrap continues
  from a fresh worktree (`retrogames-forge-ssx-state` @ `forge/ssx-state`).
  Nothing of the session lived outside the commits.
- Scratch: `/tmp/forge/scratch/a/20261219-223749` (probes, shots, notes).
