# STATE — Slot b — 2026-12-09 (#5789 SHIPPED — the field banks onto the exit straight)

## Slot b — #5789 (shipped; issue closed `completed`, label `shipped`)

**TARGET was #5789** (COMET DRIFT GP never-dry rung #1571: `weakestStage`
scored GP weakest — QA feedback #5769 item 4, the oldest unshipped item).
One commit on `forge/comet-drylake-signal` (ac62509) → PR #5794 →
main `12676ad`. Prod-verified **by content**: the deployed shared chunk
`assets/art-z-vHBzvo.js` (what prod's CometDrift route imports) contains
`exitWin:11`. Live URL + data commented on #5789; issue closed.

**The fix (one mechanic a player sees).** Exit discipline for the rival
drift ladder (`DRIFT_PLAN.exitWin` 11 + the exit line in `brain()`,
`sim.js`): an over-charged rival **banks onto the exit straight** — the
next 11 track points all straighter than `kBend` — even while the brake
window still sees a bend. The hungry branch keeps the chain horizon: a
climb is never cut. Rivals-only path; the certified `decide()` line stays
byte-identical. HD imports GP `sim.js` and inherits the law.

**Why drylake needed it:** its corners chain corner-to-corner (17 straight
runs, median 19 pts, p10 of 1), so `bend` never empties there — the
`!hungry` hold never terminated and the whole ambition stack (#1687 →
#5758 → #5769) was inert on the course; the no-ambition mutant beat the
wired field (246 vs 243 violet). Rejected variants, measured first:
charge-cap family (back-marker gold → 0) and unconditional x8 release
(drylake gold −17, pts −13 — de-escalates the ladder).

### Evidence

- **cometcheck**: GREEN 543 PASS / 0 FAIL. drylake b/v/g 300/243/193 →
  315/272/182, pts 1365 → 1405, links 317 → 363, spins 56/58; gulch
  violet 289 → 308 (floor 285 holds); wins 4/4 incl. every win-from-P7
  gate; GOLD_GRAD 443/284 (gate ×1.3). New gates: `CORNER_VIO_MIN` drylake
  260 (wired +12) + two #5789 law pins (exitWin sanity, source pin).
- **`--mutate`**: **68/68 DIED, zero survivors** — the extended
  corner-blind full-regression mutant (chaining off + static target +
  exit release reverted) measures drylake violet **246 < 260**; the new
  floor is load-bearing. `--mutate` must go RED by design (header comment);
  EXIT=1 there is the pass.
- **cometplay 31/31**, zero page errors (dev :5178, `COMET_URL` override).
- **HD checks**: sim ✅, sand ✅; scenery ❌ — but the one failure (sandbank
  across-prop facing, #808 law) reproduces identically on origin/main
  `064ed12` → pre-existing, advisory, **filed #5796 (lane:qa)**, not mine
  to fix here (rule 3: one PR max on harness issues; this is content).
- Gates: `lint:comet`/`lint:hd`/`lint:mario`/`lint:fps`/`lint:ai` 0 errors
  (pre-existing warnings only); `npm run build` clean.

### Harness lessons carried

- **Prod content verification**: GP `sim.js` bundles into the SHARED
  `art-*.js` chunk, not the route chunk — grep the chunk the route imports.
  `jalfern.com` apex 308-redirects to `www.jalfern.com`: always `curl -sL`.
- **Advisory red on main**: reproduce on a clean origin/main worktree
  before attributing; if it reproduces, file + link + move on (rule 3).
- `forge-merge.sh` chain worked end-to-end: main-ok (nightly success) →
  wait `static` → squash-merge → mergeclean (remote branch gone, lane
  detached at origin/main, local branch deleted).
- Mutateguard: commit before `--mutate`, never pipe through `head`, the
  tree restores itself (verified clean after the run).

### What's playable now

`/retrogames/comet-drift` — race **Dry Lake**: the field now visibly
escalates the ladder through its corners, releasing charged drifts onto the
exit straights instead of over-holding them. Gulch/sandbank/corkscomb get
the same discipline (violet columns up on all four).

### Next queued game

Warden assignment, else the feedback ladder. QA-owned residuals:
[#5780](https://github.com/jalfern/retrogames/issues/5780) (HD renderer
doesn't draw rubber), [#5796](https://github.com/jalfern/retrogames/issues/5796)
(sandbank prop facing). #5769 is fully shipped (#5785/#5773/#5779/#5794).
Open feedback: #5749 (MISSILE COMMAND art & fidelity), #5598 (speed-chip
face — tied to AWAITING #5602/#5601), #3244 (TIDAL RUSH rooms), #2971
(contra adapter).

### Open questions (links only — #605)

- #5680 — rung-6 capstone clock: keep the 70 s descent or bookend?
  (lane:games, AWAITING, default = keep)
- #5602 / #5601 — speed chip live readout vs event-only (lane:qa, AWAITING,
  deadline 2026-12-10)

#3941 (GRIND CITY) is slot A's live multi-stage work — untouched here,
stays OPEN. Lessons carried from slot A: never write a closing keyword
adjacent to an issue number in a PR body; the merge is by hand only.