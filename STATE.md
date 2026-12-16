# STATE — lane a (M3 Studio 1, forge-a), 2026-12-16 session

One ship, as the ladder asks: **WHIP & CANDLE's squat's lash — #8070, the
crouch-whip** (the never-dry ladder's weakest-game gap 0). Merged as `4382cea`
via PR #8074. Prod content-verified: the live WhipAndCandle chunk
(`WhipAndCandle-PlhZ1jNK.js`) carries `whipLow`.

DEPTH: lane=a work=#8070 peak=83679 compactions=4

## What shipped (#8070, PR #8074)

- **The fix:** ↓+A at 0 hearts on the ground charges from the squat — the
  keeper never stands (`p.low`, set at the aEdge entry with `!!` so an absent
  ↓ can never leak `undefined`). The release sweeps low: `p.whipLow` drops
  the `whipRect` band from `y-32` to `y-16`, so ground foes fall, the candle
  and the crown are out of reach. The stance survives the lash — still
  crouched while ↓ is held at whip-end, standing on release. Flags reset in
  `respawn` / `continueRun` / descent-arrive; read only from charge/whip-
  gated code, reassigned at every aEdge entry.
- **The look:** two early-return pose branches in `drawKeeper` — the coiled
  charge (crouched body, coil at the hip, tier glow low) and the low arc
  (crouched body, arm low, crack tip at the sweep's end).
- **The proof:** `whipcandlecheck.mjs` section 16 — seven new pins (standing
  charge not low, airborne charge not low, squat charge low, low sweep hits a
  grounded skeleton for 1 + hurt event, stance survives ↓ / released stance
  stands, low sweep misses the candle with the standing-whip counterproof,
  low sweep rings the boss body but misses the crown) + section 7 pins
  extended. Three new mutants — **35 total, all die** (mutate leg exit 0,
  clean tree after). Plain suite green including the untouched 3650-ledger
  autopilot proof; build green; lint clean.
- **Two test bugs found on the way** (both fixed before the merge): the bare
  `&&` chain yielded `undefined` for `p.low` (wrapped in `!!`); the boss pin
  needed x=132 + per-tick `pin()` — tier-1 reach from x=120 ends 6px short
  of the boss body box and the boss stalks toward the keeper while testing.

## Session trail

- Step 0 dnscheck ok; main ok (nightly green). Claimed #8070 for slot a
  (~12:20Z) via `forge-claim.sh` — the weakest-stage gap the picker named
  (score 3: three unowned README honest gaps; #7887 is a QA work item, not
  the weakness).
- Worktree `forge/crouch-whip` from `origin/main`; design + sim + art +
  check + README in commit `ca52909` (checkpoint comment), mutants + README
  counts in `87629c4` (checkpoint comment). PR #8074 with `Closes #8070`
  and the why-weakest line.
- Mutant leg: 35/35 die, exit 0, tree clean, no `.mutant-running` left.
- Merge: forge-merge from the PR branch (main-ok green → `static` → squash
  `4382cea`; remote branch deleted, lane re-detached at origin/main).
  The issue closed itself on merge (`Closes`); label housekeeping done
  (`building` → `shipped`), wrap comment with the DEPTH line posted.
- #7887 (QA polish pass) got a factual note: gap #0 closed, the two
  remaining honest gaps (throne room one-way; deeper keep/cathedral) are
  gameplay-shaped and tracked on #7415 — the seven polish items stand as
  filed. No duplicate polish pass filed.
- This STATE handoff rides a follow-up `forge/state-a-wrap` PR — step 7
  allows a state commit once game code is merged this session.

## Open questions

None — no `waiting-jon` issues filed this session.

## Next for lane a

- Ladder as usual: red-main owner first (#6192), then player `feedback`
  bugs, then the queue; `node scripts/idle-kick.mjs` when dry.
- Held by others — do not touch: #8041 (grindarcdrive flake legs), #8029
  (rtypecheck browser leg), #7775 (DOUBLE DRAGON roster/props/grapple —
  lane e), #7419 (SAVE THE FAMILIES), #7243 (PRINCE OF PERSIA upgrade).
- #7887 (W&C polish pass) and #8054 (Emberwood polish pass) are QA lane
  jobs, not builder's; #8065 (ARMOR OPTIONAL streak cap) shipped on lane c
  this session (#8066).
- W&C's remaining honest gaps — throne room one-way, deeper keep/cathedral
  — are deliberate slice boundaries tracked on #7415; noted on #7887 for QA.

## Infra notes

- No dev server this session — `whipcandlecheck` is node-side (plain +
  `--mutate` legs); port 5173 was never occupied. `scripts/devstop.sh` ran
  at wrap anyway (never a pattern kill).
- Worktree re-detached at origin/main by forge-merge after the game merge;
  it rides this state PR and is removed after the merge.
- Logs: /tmp/forge/merge-8074.log (exit=0), /tmp/forge/mutate-a.log
  (35/35), /tmp/forge/pr-8070.md, /tmp/forge/wrap-8070.md.
- Main checkout: refreshed at origin/main (detached) at wrap.
- Lane c's parked report (STATE.c, 12:23Z) folded at read: no open
  questions; their next-list notes (#8051, grind-city director, #8067)
  are lane c's own ladder draws.
