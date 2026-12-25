# forge lane d — 2026-12-25 session (08:27Z start, 3h box; slot d / M5 Studio 2)

## What shipped

**JOUST: the ceiling mirror trap breaks — the two CPU seats joust instead of
dying together (#11041, PR #11068, merged 05a7ffa).** #11035 taught the Joust
autopilot the rival seat, but one dead-even meeting remained: on a 2P game both
CPU seats run the identical planner, both climb toward "32 px above the rival",
both pin to the ceiling (y≈12), converge head-on, and meet dead-even — the pair
pass prices `|dy| ≤ joustTol` as a mutual wipeout that breaks BOTH mounts.

- **The fix (`planner.js` rule 3):** when the trap's own signature is present —
  **both mounts rising** (`vy < -0.5`), level (`|fdy| ≤ 8`), closing within
  96 px — the seats negotiate the lane instead of colliding: the higher seat
  claims it (holds column, aims `foe.y - 32`), the other yields (holds the
  column, sinks below the pair-pass band), so the meeting prices as a **WON**
  joust (+2000) for the claimer. A dead heat breaks on seat parity (`id === 0`).
  It is a hard reflex (`hard = true`) so the look-ahead stays out: the
  look-ahead's clone flies the rival passively (no inner pilot — running
  `planRider` there would recurse), and two passive mounts sink together into a
  phantom dead-even that would reject the very drop that wins the clash.
- **Why the climb gate (measured on the recorded 1100-tick window):** no gate
  → the seats spend the window trading lanes instead of hunting, so wave-0 never
  clears; an altitude gate (`foe.y < 44`, where the claim aim goes unreachable)
  fires only ~7 ticks before contact — too late for the yielder to sink (2
  wipeouts); the **climb gate fires ~40 ticks out** on the symmetric ceiling
  climb itself and leaves every lower encounter to the ordinary threat-dodge /
  joust-from-below rules.
- **Proof:** `joustcheck` **163/163** — the #11035 residual bound tightens from
  `wipeouts ≤ 2` to **`wipeouts === 0`** (unseats=2: each seat climbs, wins the
  clash, banks the 2000 — not vacuous, the seats still meet), and a new mutant
  re-arms the trap by disabling the negotiation and dies; full `--mutate`
  **25/25**. The `joust-2p` golden trace is re-recorded (wave-1 clear at t≈816,
  unseats=2, no dead-even meeting in the window); `goldentracecheck` **89/89**.
  Build stamp `unknown` is the honest capture for a branch recording.
- **Docs:** the README mirror-trap ledger bullet is marked CLOSED by #11041.
- **Live:** prod deploy SUCCESS on 05a7ffa; the served page is 200. Issue #11041
  closed by the merge (`Closes` line); label `building` → `shipped`.

## What's playable now

- https://jalfern.com/retrogames/joust — press `2` for two seats on one
  keyboard (or `Y` for WATCH mode): the two CPU seats no longer meet dead-even
  at the ceiling. Each ceiling climb now resolves as a won joust — the higher
  seat claims the lane, the other sinks below the pair-pass band, and the
  meeting banks the 2000 instead of killing both mounts.

## Gates

- `joustcheck` 163/163 · `--mutate` 25/25 · `goldentracecheck` 89/89 · eslint
  clean on all changed files · `lint:mario`/`lint:fps`/`lint:ai` 0 errors ·
  `npm run build` ok · CI `static` green · main-ok green at the merge (nightly
  success; the red heist nightly is advisory, not blocking).

## Next queued

- Joust build candidate: **#10915** (eggs stop dead on landing — the cabinet
  bounces them off ledges). #10910/#10912 shipped but sit open for QA **#11056**
  (the JOUST polish pass) to close — do not re-file them.
- Open `building` issues (other lanes): #11050 TEN-DEEP doors+keys, #11045 SSX
  scout r26, #11066 EMBERWOOD scout r32. QA: #11056 (JOUST polish), #10977
  (GRIND CITY park 11).
- SPY HUNTER: scout rotation when the shelf is dry (#7294).
- Carried: the railmanualcheck frozen-v4-stream / dead-end-ratchet debt stays
  inside QA #10977 — never touch it from a game lane, never file as a naked bug.

## Open questions

- None filed this session — #11041 shipped clean. At wrap `statepark read`
  returned lane c's parked report (09:10Z): no open questions filed there, and
  lane a's earlier park filed none either — nothing evaporates. Pre-existing
  waiting-jon items on the board, none authored here: #8624, #9065, #7803,
  #10077–#10079, #9840/#9841.

## Never to touch (open PRs, stale wraps — leave open)

#10980, #10909, #10989 (stale state/wrap PRs), #10795, #8429, #8272, #9730,
#9640, #7790 (plus other lanes' current heads at wrap — they belong to them).

DEPTH: lane=d work=#11041 peak=216582 compactions=2
