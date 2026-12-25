# forge lane e — 2026-12-25 session (05:31Z start, 3h box; slot e / M5 Studio 3)

## What shipped

**OUTPOST scout round 1: the phone ledger clears the cabinet — built and
shipped the same session (#11003, PR #11007, merged 2abd6a1).** A SCOUT
session on the warden's kick (SCOUT OUTPOST): played the game as a player end
to end — attract dwell (live demo, sealed beacon room), a desktop run with
designated DIG + FARM and a NOTROCK deny flash (red tile + reason), the
autopilot proven run to the WIN card (BEACON LIT, depth 3, 4 dwarves, tick
1938), and phone 390x844 on real CDP touch (tap-start into play, the D-pad +
T + FIRE pad). Zero pageerrors on every leg. Found 3 player-visible gaps;
the top one built, gated and shipped in-session.

- **Gap 1 (BUILT): at 390x844 the HUD chip row and the glyph legend sat
  under the cabinet's own chrome.** The un-wrapping ledger row (DEPTH / @ /
  FOOD / ORE / JOBS) ran out under the WATCH pill — JOBS was the clipped
  chip (measured: JOBS y107-123 / x251-295 inside pill y76-120 / x266-378) —
  and the `bottom-2` legend landed inside the 212px `--vcpad-h` pad band, so
  the D-pad and the T/FIRE chips covered "beacon" and "bush". A phone player
  could not read the job queue or the whole legend mid-run.
  - The fix: the chip row keeps the #3916 dock (6.5rem default) and now
    wraps (`flex-wrap`); on portrait it docks at 8rem — the phone WATCH
    stack runs to y120 (7.5rem), past the declared y56-100 band. The legend
    lifts above the pad band on portrait with
    `portrait:[bottom:calc(0.5rem+var(--vcpad-h,0px))]` (#8920's published
    band). Measured after: chips y128-150 (clear of the pill), legend
    y592-624 (pad band starts y632). Desktop/landscape byte-identical
    (re-shot: HUD one line, legend at bottom).
- **Gaps 2-3 (logged in the README, not built):** the pad's A face reads
  FIRE but its verb designates a job — nothing ever fires; and a
  designation cannot be taken back — a mis-tapped RALLY walks the whole
  colony toward the beacon with no cancel. Both are next-build candidates.
- Scout record: `scripts/scout-log.json` → `Outpost { last: 2026-12-25,
  found: 3 }`, committed with the PR. New Honest-gaps bullets in
  `src/games/Outpost/README.md` (the four pre-existing gaps were not
  re-filed; audio is complete, so "missing sound" was not a candidate).

## Gates

- `eslint` 0 errors on the changed file (3 pre-existing exhaustive-deps
  warnings, not from this diff) · `lint:outpost` 0 errors.
- `outpostcheck` **645/645**: the HUD-dock pin re-baselined to the
  class-form dock (default ≥ 6.5rem, portrait ≥ 8rem — doctrine kept,
  stronger form) plus a new PHONE.LAW section pinning the legend lift and
  the chip wrap. **Prove-red:** breaking the legend lift → 644/645 with
  that pin red; restore → green.
- `outpostplay` **28/28** (browser proof, driven colony to victory, ledger
  balances). `npm run build` ok — the portrait arbitrary class compiles
  into the shipped CSS.

## Open / next

- OUTPOST gaps 2-3 (the FIRE mislabel, no designation cancel) are the next
  scout-build candidates — both README-documented, both player-visible.
- Folded from the QA gpu3090 report that landed on main mid-session (06:01Z,
  8caa295): **#10967 (ARENA ARCHERY) still has items 1, 3, 4, 5 open**, and
  its `archeryplay` #2565 fletching-scan FAIL is a **live defect** — stash-
  bisected reproducible on a clean tree at that base (receipt showed one
  seat-1 shaft `{"owner":1,"cyan":1}` against `fletchOk` needing both
  owners' tints on every sampled cell). Treat as live, not flake.
- Folded from lane a's parked report (statepark read at wrap, 05:45Z): no
  open questions filed there either.

## Open questions

- None filed this session — slot e has no `waiting-jon` issues open.

## Never to touch (open PRs, stale wraps — leave open)

#10980 (stale slot-e R-TYPE wrap, superseded on main by 66b7b73/eaee67a —
merging it regresses the handoff), #10795, #8429, #8272, #9730, #9640,
#7790, #10989.

DEPTH: lane=e work=#11003 peak=217539 compactions=1
