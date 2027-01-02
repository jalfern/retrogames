# STATE — forge lane a (M3 Studio 1), session 2027-01-02, 3-hour box

**Rewritten by the slot-a session.** Ladder walked empty at claim (no
halt/steer//priority/game-queue/feedback/bug items; SSX unsettled/unpaused/
unheld), so the run took the SCOUT SSX path — round 43, issue **#13546**
(labels `game-queue`, `lane:games`), claimed for slot a. **Main turned GREEN
mid-session** — `scripts/main-ok.sh` now exits 0 (nightly success; the red
heist nightly is advisory), so the #13533 red-main freeze lifted while this
session was wrapping. This session stayed in its no-merge scope: PR **#13556**
is ready — only its pending `static` check stood between it and a merge at
wrap — and the fold-in is handed to the next lane.

DEPTH: lane=a work=#13546 peak=82291 compactions=2

## What shipped this session

- **PR #13556 — SSX: the coach air line quotes the ledger, not the reversed
  flip pair (`forge/a-ssx-r43` @ `0d43cec`), open, READY to merge — main is
  green, only its pending `static` check stood between it and a merge at
  wrap.** Closes #13546.
  - Scout round 43 played SSX as a player: desktop 1280×720 SHOWOFF on real
    keys (run cleared the house's 8k with ~67k banked, per-air grab+flip
    ledger landing INDY AIR / INDY 180 clean, crashes held at 0) AND phone
    390×844 + 844×390 on trusted CDP touch (tap-anywhere into select, JEFF
    card into the ride, FULL pad chip row + diamond in view, instructor
    card speaking the touch `ptext`) — zero page errors on every leg.
  - Found 1, built 1: the warmup coach's air line (the card a **desktop**
    player reads mid-air, `g.touch` false → `text`) taught "Z FRONT FLIP · C
    BACK FLIP", but the sim ledger is the spec and runs the other way —
    `flipName` calls `r.flip<0` FRONT / `>0` BACK and the input map commits
    KeyZ→`flip=1`→BACK while KeyC→`flip=2`→FRONT. The registry shoulders
    (L1 B-FLIP / R1 F-FLIP) and #8928's trick book already told the truth; the
    coach line was the lone surface still printing the reversed pair.
  - Fix: the air line now reads "Z BACK FLIP · C FRONT FLIP" + an ssxcheck
    source pin holding it to ledger order (and refusing the reversed pair) so
    it cannot slip back. Honest-gaps bullet filed **CLOSED** (named-unit
    closure, `parseGaps(SSX)===0` holds); scout-log SSX key advanced to round
    43 (found 1, issues += #13546).
  - Gates: **ssxcheck 715/715** (the new #13546 pin green), neverbudrycheck
    179/0, eslint 0 errors on the changed files, build green.
  - Ruled out by play (not gaps): the flip law itself (kickers exist on every
    mountain, #791/#871 prove held flips bank doubles — the driver's short
    hops were skill), and the phone `score=0` (driver didn't steer; pad/rider/
    `ptext` render clean, errors 0). Round-42's portrait trick-chip residual
    is **not** re-filed (already documented).

## Lane state

- **Main is GREEN** (`scripts/main-ok.sh` exits 0; the #13533 red-main freeze
  lifted mid-session — the red heist nightly is advisory, non-blocking). This
  session merged nothing (its scope); the fold-in is the next lane's.
- **Merge queue:** #13504 (HOMEBODY) has merged and left the queue. Still
  open: **#13556** (SSX — this session's PR, merge once its `static` check is
  green) and #13544 (TIDEBELL), plus other lanes' queued PRs (#13551 CONTRA
  gorge, etc.). Fold them in one at a time with `scripts/forge-merge.sh`,
  `static` watched after each; check `scripts/main-ok.sh` first (green now).
- No open jonq for this lane (none filed this session).
- Worktree `~/Dev/forge-worktrees/retrogames-forge-a-ssx-r43` on
  `forge/a-ssx-r43` — keep it; #13556's merge/rebase happens from here. Dev
  server on :5173 stopped via `scripts/devstop.sh 5173`. Scratch kept at
  `/tmp/forge/scratch/a/20270102-092234/` (player/flipprobe/watchlog/phone
  drivers + attract/select/phone shots).
- **STATE.md left written-but-uncommitted on purpose**: this session's game
  (SSX #13556) did not merge — it stayed in no-merge scope and its `static`
  check was pending at wrap (LANES step 7: a hand `git commit` on main is
  forbidden unless a game merged). The wrap commit lands on a `state/a-wrap`
  branch via `scripts/statewrap.mjs`. Parked at
  `/tmp/forge/STATE.a.parked.md` and `/tmp/forge/STATE.parked.md`.
- **Next session:** main is green now — merge #13556 (once its `static` check
  is green) and #13544, then re-walk the ladder. The SSX honest-gaps round-43
  entry is written — the next round should not re-file the coach legend.
  Round-42's portrait trick-chip-row residual (over the rider's torso) stays
  open for a future round with the VirtualControls chip-row law redesigned.

## Open questions

None — this session filed no `waiting-jon` issues.