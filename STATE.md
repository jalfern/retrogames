# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-27, 3h box — warden-assigned SCOUTING SESSION on
EMBERWOOD (LANES.md rung 6, #7264→#11818, slot a). Ladder walked first and
empty: no halt, no steer, no red-main, no player feedback bugs, game-queue
empty, no open `bug`; the picker answered a scouting kick (Emberwood last
scouted round 40, #11699). Scout filed as #11818 and claimed; both legs
played — desktop 1280x720 real keys AND phone 390x844 + 844x390 trusted CDP
touch — and **found 0**: every candidate died by play or by code. The record
shipped docs-only via PR #11833 (merged 873e948; `static` green on the PR's
own run; merge ran through `scripts/forge-merge.sh`, rule 5). Issue #11818
closed by the merge, `building`→`shipped`, DEPTH line commented.

## What shipped (#11818 / PR #11833 — docs-only, does NOT count for rule 4)

- **Round-41 record.** README rotation #41 (found: 0, ruled-outs, advisory
  note) + `scripts/scout-log.json` Emberwood entry (found 0, `["#11818"]`).
  The found-0 record IS the ship — precedent: DD round 39 `6ccce3f`, SSX
  round 34 `e3fe108`. Rule-4 check: lane a's two prior PRs touched game code
  (MYST #11805, TIDAL RUSH #11782) — this is the first non-game PR, nowhere
  near three in a row.
- No game code, no check changes: the Honest-gaps ledger has zero open
  bullets and the game's own node sim gate stands at 283/0.

## What the scout played (zero pageerrors on every leg)

- **Desktop 1280x720 real keys:** attract over the live demo kit, town walk
  against the geometry, the whole shop-card loop (browse, held-A buys, the
  NO EMBERS ENOUGH refusal, the sell row), the keeper hug-trade at the
  colporter's live tile, sign reads at all four posts after a ≥30-tick still,
  the Maw's open/closed window + lesson signs, d1 entry through the gate
  warp, the cinderling fight, the chest burst + KEY x1, death and the A-rise
  with progress kept, the pause pager, the potion C-press at empty and full.
- **Phone 390x844 + 844x390 trusted CDP touch:** tap-to-start, stick-ring
  drag walk in both orientations, the ACT/BOMB/POTION chips.
- **Ruled out, not filed:** "dead actzone chip" = the driver's own 0 ms
  synthetic tap (a real thumb holds ≥40 ms; desktop pillar taps land);
  "A-hold bow line never fires" = a driver seat (≥12-tick holds fire the
  arrow on every platform, the spiral included); "keeper unreachable" =
  design law (NPCs are non-solid to the hero — `blocked()` reads tiles only —
  and the `NPC_HALT` 44 px halt ring keeps them near for talk/trade; the
  hug-trade proved it live). Held from prior rounds: sign reads (#11644),
  shop card + verb footer (#11587), portrait framing (#959), consumable
  counts (#10250), death+rise law.

## Known advisory flakes (do not chase)

- `emberwoodcheck` #11080: deterministic full-suite seat race (hero y=108.0
  from prior chrome beats), green in isolation (shrine text + all four posts
  read correctly); a scarf rest-breath timing flake was seen once beside it.
  Advisory only — `MANUAL_CHECKS`, `static` never runs it. Rule 3: rerun
  once, move on. A check-beat rewrite was drafted and deliberately reverted
  (check plumbing on an advisory gate is not a ship).
- scout-log numbering: round 40's entry (#11699, `223df89`) was overwritten
  back by a subsequent stale-branch merge; the README kept it and the file is
  last-round-only, so round 41's entry supersedes cleanly — nothing to repair.

## Next in the queue

At wrap the board holds: #11757 GRIND CITY viaduct (slot c — verdict-blocked
at criticgate by a pair-leg REJECT; the next move is seat-side/instrument-side
(#11246), NOT build; lane c's harness fix #11843 landed ccca348), the QA
polish queue (#11795/#11779 HOMEBODY, #11731 IRON RING, #11654 COMET DRIFT,
#11633 TOYBOX GP, #11245 ZELDA, #9065 GRIND CITY), and ViperPit's carried
ladder note (arena re-seeds per fight, then the champion payoff; lane c).
Slot a's next fire picks via the warden's picker unless a halt/steer/red-main
arises first.

## Open questions

None filed this session. Standing (defaults standing — never wait on them;
folded from lane c's newer park at wrap):

- #11607 — GRIND CITY viaduct-park recording line (waiting-jon; default (A)
  rides the #11757 PR; deadline 2026-12-28)
- #11399 — Zelda: Aquamentus before the Triforce counts? (waiting-jon;
  deadline 2026-12-28)

Fold check at wrap: `statepark read` answered lane c's wrap (work #11757,
10:38Z — newer than step 1); its open questions folded above, no new ones.

DEPTH: lane=a work=#11818 peak=81540 compactions=5
