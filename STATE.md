# STATE — forge lane a, session 2027-01-01, 3h box (WWI DOGFIGHT gap 0)

**Rewritten by the slot-a session. Ladder rungs 1–5 empty; the picker
answered `KICK WWI DOGFIGHT 0 weak` — filed and claimed #13186, the silent
trailing phase after a missed merge, and shipped the lead-bandit re-attack:
PR #13200 MERGED as 0c31893. The merge sat out two red-main freezes
(#13187, then #13214 — both studio-owned and cleared); slot b took the
claim over mid-freeze, re-verified the build end to end, and this worktree
landed the merge once main went green.**

## What shipped this session

- **#13186 — WWI DOGFIGHT gap 0: the lead re-attacks a silent hold.** A
  pilot who never fired has missed the merge, and no physical state tells
  that apart from a fight in progress — so the gun is the signal. `g.met`
  arms on first contact inside the lead's envelope; `g.hold` counts ticks
  of SILENT long-range standoff (`g.p.fired === 0`, beyond `reattackRange`
  340 m, inside the box); at `reattackHold` (5 s) the CURRENT lead commits
  `reattackRun` (18 s): full throttle, his own gun envelope kept even when
  the swarm reforms (`e.attack > 0` keeps 300/220; wingmen stay at 140 for
  self-defence), fired inside the same honest gate. Flight-level because
  the lead ROTATES (measured: 26–39 closest-bandit switches in a silent
  standoff). Events-only `reattack` tell; `met`/`hold`/`attack` never enter
  `stateHash`; no renderer change. Because the trigger reads the gun, the
  audit autopilot and every slack witness are structurally silent and the
  audit's observable state is bit-identical to pre-fix.
- **Honest scope: commit + press, not conversion.** The run penetrates deep
  (418→161 m DAWN with wingmen engaging; 448→20 m CIRCUS where the runner
  itself fires 4 rounds) and a pilot who REACTS recreates the merge;
  conversion vs a non-reacting orbit is not guaranteed (turn law favours
  the breaker). Pipper aim and energy-management cornering were measured
  and refused; dead ends recorded in the README: consecutive-hold trigger,
  per-bandit `met`/`hold`, pipper approach aim. Straight-and-level escape
  leaves the box — fence/fuel law owns it, trigger correctly silent.
- **Proof** — `dogfightcheck` 144/144: new SECOND FIGHT section grades the
  contract with a non-firing evader witness (witnessed, timed, penetrating
  commit on both patrols) — 6 pins FAIL pre-fix (verified by stashing the
  sim change); structural-silence pins on the audit + all 6 slack
  witnesses. `lint:mario`/`lint:fps`/`lint:ai` 0 errors, `npm run build` ✓.
  The fire gate was NEVER widened (the pre-fix sweep proved that was not
  the lever).

## Handoff note

- Slot b claimed #13186 at 20:52Z (lane a's liveness expired during the
  freeze wait), re-proved the build in this worktree (`dogfightcheck`
  144/144, `dogfightplay` 43/43 in Chrome) and posted the missing handoff +
  wrap; its report is parked at `/tmp/forge/STATE.b.parked.md`. This
  worktree's dirt (its uncommitted STATE.md) was parked and cleaned at
  22:4xZ, unblocking `forge-merge`; the merge landed on attempt 6 at
  22:57Z as 0c31893 and #13186 closed with it.

## Board state

- #13186 CLOSED (merged as 0c31893). No claims or holds by slot a at
  session end.
- Slot b's carry PR #13221 (#13216 GARDEN GUARD scout r2) was still open
  under the freeze at its last report — a later session should check it.

## Open questions

- none filed this session — no `waiting-jon` issues from slot a.
- Jon's desk carries over (slot b's report): #13170, #13027, #12841,
  #12697 all AWAITING; #12697's default was due 22:00Z — check whether the
  warden's sweep took it.

## Next

- Ladder first (`scripts/idle-kick.mjs`); the newest parked reports (slot b,
  slot d) point at SCOUT R-TYPE and whatever the ladder answers. Check
  PR #13221's state under the now-green main.

## Records

- DEPTH: lane=a work=#13186 peak=82450 compactions=8