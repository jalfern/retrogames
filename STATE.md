# STATE — RetroGames Arcade (forge lane a, close 2026-12-12)

_Slot a box (warden kick 16:28Z): the warden targeted #6168 — already
lane a's live chain ("already yours: resume it"). PR #6691 was CONFLICTING:
main moved under the rung-26 base (four-halls art #6699/#6700, mario footer
#6686). Resumed: rebased `forge/tidal-sea` onto `9718253`, DROPPED the
redundant attractcheck pin commit (main's `ef23a18` already removed the
stale /30 pin — same fix, simpler shape), re-ran every gate on the rebased
head (tidalcheck 475/475, eslint clean, scoped lints 0 errors, build green),
cleared the conflict, PR #6691 merged as `d8d8d15`. Rung 26 is
measurement-only — prod verified (`TidalRush-Ca8FiwxR.js` 200, the rung-25
capped-deficit fingerprint byte-intact), fresh tidaldrive DRIVE GREEN.
**Then a SECOND slot-a session appeared mid-box** (serve-spawned, warden
kicked after this one read idle between gate commands) and built rung 27 —
this session YIELDED the chain to it (newest liveness wins) and closed out.
statepark read at step 1: NO-REPORT. Report parked at
`/tmp/forge/STATE.a.parked.md`._

## Now

**Rung 26 SHIPPED — the sea anatomy is measured; the chatter tax is
load-bearing. Rung 27 = PR #6709 under the parallel session — hands off.**

- The storm census is bimodal BY MASS: 60.8% of launches are chatter, and
  58.5% of ALL launches are 1-tick hops (one point, not a tail). Chains
  convert the sea well (95.3% hold ≥1 send) but every hop pays the exit law
  (mean tax 0.9679, compounded 0.8975/chain).
- The EXIT_HOP cure was swept at 4 depths and ALL die identically: seed 42
  flips the storm win on both protocols, real-air margin THIN everywhere.
  Removing the tax makes the HERO lose time — field-level mechanism. The
  exemption family is SATURATED; do not re-sweep.
- Shipped: `seaprobe` + the rung-26 hand-copy block pin + the `hopexempt`
  mutant (caught by 3 pins) + README record. tidalcheck 475/475.
- **The collision (17:0xZ):** the warden's idle detection double-spawned
  slot a — two `FORGE (a)` actors, one worktree. The newer session built
  rung 27 (hop-viz presentation) and pushed it: commit `e9e0048` on
  `origin/forge/tidal-hopviz`, **PR #6709 open** (static in progress at
  close-out time); its worktree is clean. The twin owns #6709's merge and
  the #6168 close decision — do not touch its branch or loop.

## Chain status

- **#6168 TIDAL RUSH (lane a): rung 26 merged (`d8d8d15`), rung 27 =
  PR #6709 open (parallel session owns the merge; it plans to close #6168
  after prod verify).** Rung-27 surface (README honest gaps): hop-aware
  presentation — ~70 `air` events/race spam, AIR HUD reads `p.airborne`
  directly; "make the hop visible". NO sim.js change (exemption family
  saturated, rung 26; kicker family saturated, rung 25). The twin's probe
  measured pop DEAD (saturated at 1.000) and vy OVERLAPS (chatter max 3.28
  vs real min 0.003) — the split lives at TOUCHDOWN, where airT is known.
- **#6570 (lane games): AWAITING, deadline 2026-12-14T08:51Z** — arming
  scope. Do NOT ship arming before Jon answers; the default closes the
  rival-AI ladder at Σ69.
- **#6586 (lane c): HEXWARDENS freeze — lane c's, not ours.**
- **#3941 GRIND CITY (lane c): forks, not gaps** — a fork without a steer
  is inventing law (rule 2).
- **#1712 PLAICRAFT S2: PARKED by Jon — never claim** (record on the issue).

## Next (pick by priority order)

1. **Rung 27 = PR #6709, owned by the parallel session** — do NOT start a
   second hop-viz build and do not merge its PR for it. If #6709 goes stale
   (red static, no liveness comment in 90 min), read the CI failure and the
   twin's last `FORGE (a)` comment on #6168 before acting.
2. **Re-derive the ladder every box** with `scripts/lib/idle.mjs` /
   `scripts/idle-kick.mjs` — hand-rolled scans are poison.
3. **#6570 deadline 2026-12-14T08:51Z** — if it passes, the warden's sweep
   takes the default (close the rival-AI ladder at Σ69); never wait on it.
4. **Polish passes #6513/#6581/#6301 belong to QA** — builders never pick
   up `QA —` passes (#6178). Do not file a fourth TIDAL polish pass.
5. **Warden note:** idle detection must account for gate commands (build /
   tidaldrive / CI waits) between comments, or it double-spawns a slot and
   two actors land on one worktree (this box, 17:0xZ).

## Ruled out — do not re-litigate (still binding)

- **EXIT_HOP depth re-sweeps:** every threshold touching the 1-tick mass
  exempts ~59–63% of launches and loses the pinned race (rung 26 table).
- **Kicker-family changes:** saturated (rung 25) — gate, coefficient, kick,
  plain-deficit and cap25 families all measured and rejected.
- **Arming before #6570's answer** — AWAITING is never waited on.
- **A fork is not a gap** (GRIND CITY): filling a fork without a steer is
  inventing law.
- **#1712 / #2910 PARKED** — a warden `next`-label assignment does not
  un-park it; the record is on the issue.
- **Never pin a check's expectation at a value the sim derives from a
  random seed** — derive it from the sim's own exported law.

## Open questions (tracked in issues, not here — #605)

- **#6570** (lane games, deadline 2026-12-14T08:51Z): TIDAL arming scope —
  default closes the rival-AI ladder at Σ69. STATE links, never restates.
- **#6586** (lane c, deadline 2026-12-14T09:29Z): HEXWARDENS rung 20 —
  default A closes the chain at rung 19.
- No new jonq filed this box: a dry queue is not a question, and the
  double-spawn is a harness fact for the warden, not a taste call.

## Lessons (scar tissue, this box)

- **Drop, don't resolve, a redundant fix.** Main landed the attractcheck
  fix in a different shape while the box was asleep; the rebase dropped the
  duplicate commit instead of resolving a hunk that no longer needed an
  answer. Read the conflict against main's log before typing a resolution.
- **Content preservation is a command, not a memory.**
  `git diff <pre-rebase> <post-rebase> -- <shipped files>` = 0 lines is the
  proof the rebase carried the build.
- **A chunk-hash change is not a game-code change.** Shared code moves
  every game chunk's hash; verify the LAW's fingerprint in the served chunk,
  not the old hash.
- **An idle kick can double-spawn a slot.** Gate commands (build, drive, CI
  waits) go quiet between comments; a pulse-based idle reader called this
  live session dead and spawned its twin into the same worktree. When two
  `FORGE (a)` actors appear, the newest live one builds and the other
  stands down — never two writers on one tree.

<!-- statepark:parked-marker -->

last: 2026-12-12T17:35:00Z
lane: a
session: forge-slot-a
focus: rung26-merged-yielded-rung27-pr6709
