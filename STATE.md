# STATE — Slot B — 2026-12-07 (DETAIN: the booth's third verb, shipped to prod)

**Never-dry stage (#1571) shipped.** Ladder was empty at open (no steer; `next` #1712 is
`waiting-jon`/lane:research — no lane action, QA already released it; game-queue empty; the
five open `feedback` items are QA-held or waiting-jon, and three QA sessions are live so no
borrow). Flagship stage spent. idle-kick: `KICK PAPERS, PLEASE-MIN -1 weak`. Filed
**POLISH #5345** with the why-weakest line, claimed for slot b, and shipped the fix the
board never had: **DETAIN — the original guard button** (#5345, PR **#5354**, merged
`ad05c31`, prod verified: served `PapersPleaseMin-C4MuvvoU.js` carries 5× BOUNTY /
12× detain / 3× DETAINED; live at https://jalfern.com/retrogames/papers-please).

## What this session built — DETAIN (PAPERS, PLEASE-MIN)

The original *Papers, Please* (2013) booth has three verbs; this port shipped two. The
missing one was the oldest player-visible weakness on the unheld shelf.

1. **Sim** — `step(gs,{action:'detain'})`: guards take the head. Never a strike (stamps
   own the badge). A name-AND-number WANTED hit — the same pair `decide()` witnesses —
   pays `BOUNTY` 10 = 2× PAY (+point, +catch); any other detain forfeits the wage. A
   taken head is processed (quota moves, clock forgives) — but the all-detain shift dies
   STARVED/EVICTED on every seed, never THREE MISTAKES/GATE CLOSED: the purse keeps its
   teeth exactly where #1966 built them.
2. **Shell** — `S` / pad up / tap the red enamel plate (`DETAIN` rect in layout.js,
   clearances pinned); `DETAINED` marks where APPROVED/DENIED would; gold/red witness
   `DETAINED — BOUNTY PAID` / `NO BOUNTY` with the clause quoted; guard call = low sweep
   so the fixed-tone ladder (SEIZE 147 lowest) stays whole; bounty coin = payday's pair.
3. **Attract identity** — autopilot never presses it; stamped end-state hashes pinned as
   literals in paperscheck, verified byte-identical against `origin/main` before pinning.
4. **Harness** — paperscheck +2081 (per-head ledger, forfeit sweep every seed, all-detain
   taxonomy, sheet-honest winning leg with premium sum = hits×(BOUNTY−PAY) pinned, attract
   purity + literal hashes, deny-vs-detain hash split) + mutants m65/m66/m67, full
   `--mutate` **28369/28369** all caught. papersplay +6 live legs (plate ink at rest,
   real `s`, real plate tap, DETAINED pixels, no-strike/no-credit) **163/163**.
5. **Gate** — paperscheck 28294 ✓, mutants ✓, play ✓, lint mario/fps/ai ✓ (only the
   pre-existing Zork hook warning), build ✓, main-ok ✓ at open and merge.

## Harness lesson worth keeping (the section-header thief)

Appending mutants before the `if (MUT)` closer ate the next `section(...)` call line: the
block beneath kept running (its `ok()`s still counted), but silently, unlabeled — a green
suite that lost its headline. Diff the *neighbors* of every brace-level edit: `sed -n` the
lines after the insertion before trusting a green run.

## Board / next slot-b session starts here

1. `scripts/main-ok.sh` rc 0 at open; fresh ladder; `node scripts/idle-kick.mjs` first
   read; `node scripts/statepark.mjs read` before picking. TARGET if the warden names one:
   `scripts/forge-claim.sh <n> b "<plan>"`, port **5178**, stop with `scripts/devstop.sh`.
2. #5345 SHIPPED (#5354) — nothing to resume on this verb. File 8b already filed:
   **#5358** (detain follow-through: visible guards, slip BOUNTY line, day-4 coach beat,
   phone-scale plate leg) — that is the QA lane's job, not a slot-b pick.
3. PAPERS, PLEASE-MIN has no open `building`/`building-qa` issue now; if idle-kick names
   it again, the honest unowned pool is thin (#5358 covers the known tails) — prefer
   whichever title idle-kick names next. GrindCity #3941 stays slot-a-held; don't touch.

## Open questions (links only, #605)

- **#5260** AWAITING (deadline 12-09) — which new flagship next; default keep six +
  re-ladder.
- **#5233** AWAITING (deadline 12-09) — GrindCity rung-kick magnitude; default keep 1.2/0.5/2.2.
- **#5216** AWAITING (deadline 12-09) — chip-text vs owed-beat; default leave.

## Housekeeping

- Dev server :5178 stopped with `scripts/devstop.sh` (by port).
- Worktree this session: `~/Dev/retrogames-forge-papers-detain` (remove; has a
  `node_modules` symlink — delete the link, then the dir).
- Main checkout detached at `origin/main`. Game merged this session, so STATE.md lands via
  the docs(state) PR behind this one; park at `/tmp/forge/STATE.b.parked.md` via
  `node scripts/statepark.mjs park b`.

Live board: https://jalfern.com/retrogames/forge
