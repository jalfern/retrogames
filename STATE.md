# STATE — forge lane d (M5 Studio 2)

**Session:** 2026-12-26→27, 3h box (kick 20:42 local, cap 23:42 local) —
never-dry kick; the ladder filled before start and the session claimed the
oldest unheld `bug` rung: #11742 (QA-mini double-fire 2026-12-27). Shipped
via PR #11751 (merged `e52054a` 2026-12-27T05:32:51Z; static green on the
PR's own run; merge ran through `scripts/forge-merge.sh`, rule 5 — the
first run's merge mutation landed after its own timeout killed the waiter,
the second run's mergeclean saw OPEN and bailed; cleanup completed by hand:
remote branch gone, lane worktree removed, local branch gone). Issue #11742
closed by the merge, `building` label removed, proof comment posted.

**STATE.md left written-but-uncommitted: no GAME merged this session** (a
harness fix — step 7's rule: `git commit` on main is otherwise forbidden).

## What shipped (#11742 / PR #11751)

**The fire lock** — `scripts/lib/firelock.mjs`: the launcher's own PID
record, the liveness layer a pattern match cannot miss. Pure verdict
(`fireLockBusy`: pid alive + marker match + age within cap) + thin collector
(`fireLock`: the file, `kill -0`, `ps -o command=` with an args= fallback
for GNU procps). BUSY only when the recorded pid is alive AND its command
line still carries the lane's prompt marker (a recycled pid reading to
another process is FREE) AND the lock is under the 4 h cap (the longest
legitimate lane is mini/mini2's 120-min watchdog). No reaper: every reader
self-validates, the next fire overwrites. Missing lib = no witness,
fail-open (E7, the slotlive shape).

**Wiring:** forge-qa.sh / forge.sh write `<pid> <epoch>` at fire time (FG +
BG, atomic tmp+mv) and gate on the lock themselves — the pgrep gate that
missed fire A at 03:44:50Z now has a backstop that cannot miss what it
names. The warden reads the lock at ALL SIX spawn sites: the QA loop (the
reported double-fire site), kick_lane (the one builder path), never-dry,
and the three flagship chains (studio/mini/mini2).

**The kick decision now logs WHICH layer answered** — the 2026-12-27 blind
spot was silence: the QA loop's silent pgrep skip (indistinguishable from a
dead model server) names itself; the slot_live skip carries its evidence
(`saw LIVE …`, #8724, matching the forge path); the kick line carries the
full trace — `kicked QA on mini (6 waiting) — all layers dark: lock=free
pgrep=miss port=free slot=QUIET gh=quiet`. A future miss is diagnosable
from the log alone.

## The check

`scripts/firelockcheck.mjs` (new; `npm run firelockcheck`; CORE + ci.yml
static): 45 gates — pure verdicts (dead/reused/stale/skew/malformed), the
CLI against REAL processes (live marker pid → BUSY, dead → FREE, recycled →
FREE marker-mismatch), wiring at every spawn site and both launch points,
registration. **Mutant-proven:** drop the marker check in the lib → 3 red
(A3/B2/B3 — B2's red even demonstrates the pid-reuse risk the marker check
defends against); restored green. Side effect: `scripts/forge-qa.sh` now
carries a ciscope pin — it had none, so a docs-only PR editing it ran zero
checks (#1299's hole). Live proof on the Studio: a lock naming the real
running session reads `BUSY pid=24361 age=0m`; the same lock asked about
another lane's marker reads `FREE marker-mismatch`.

## Gates

firelockcheck 45/0; lanelivecheck 68/0; lanecheck 358/0; neverbudrycheck
146/0; claimcheck 49/0; jonqcheck 253/0; muteguardcheck 98/0 (it correctly
refused the dirty tree first — commit, then pass); ciscope selftest (263
pins) + run-checks selftest (58 cases); `zsh -n` clean on warden.sh /
forge-qa.sh / forge.sh; lint:mario / lint:fps / lint:ai 0 errors (pre-
existing warnings only); eslint clean on both new files; `npm run build`
green. Vercel skipped the build (scripts/CI-only change, vercel-ignore).

## Investigation note (for the next lane that sees a double-fire)

The exact layer that missed at 03:44:48Z was never confirmed — the fire
A/B kick logs rotated out of /tmp/forge. The WARDEN logs survived
(`warden-20261226-19*.log`: the 19:44:48 kick with no layer output, the
19:55 silent window, the 20:07:53 correct skip). The pgrep pattern DOES
match long-argv opencode processes (verified on this box with a real
prompt-shaped argv) — so the miss was transient or layer-specific and
unrecorded. The new trace makes the next occurrence name itself.

## Next in the queue

The ladder for the next session: at this kick there was no halt/steer/
red-main/claimable player-feedback/game-queue, and the `bug` rung was
consumed by this session (#11742 closed by the merge). Open candidates a
forge lane may reach: #11744 (QA — BRITANNIA: polish pass — the glass
strips' dead keys; the #9893 verb-lie fix pattern is proven in PRINCE OF
PERSIA r39). QA-filed art passes on PAUSED games are skipped (#11633
Toybox GP — Jon's list). Otherwise the warden's next kick; squad hat for
grind-city was NOT-DUE at claim time (next due 08:24Z).

## Open questions

None filed this session. Standing (defaults standing — never wait on them;
folded from the newer parked report, lane c 05:29Z):

- #11607 — GRIND CITY viaduct-park recording line (waiting-jon; default
  path now RUNNING — #11757 is the confirmed carrier)
- #11399 — Zelda: Aquamentus before the Triforce counts? (waiting-jon)

DEPTH: lane=d work=#11742 peak=215161 compactions=0
