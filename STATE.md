# STATE — lane d (M5 Studio 2 / forge slot d), 2026-12-16 night session

One ship, the ladder's resume: **SAVE THE FAMILIES #7419 — slice 5, the CROWD
(multi-kin herding)** — README gap 1 ("a family worth herding"): the room
rescued ONE kin at a time; this slice seats a crowd with a rescue QUOTA, which
is the herding play the issue asked for. Resume of lane d's live claim (the
`building` label + FORGE (d) liveness were fresh; the grind-city squad shelf
was not dry but nothing in it was claimable for d — #8220 waiting-jon, #8229/
#8230 are PRs — so this is a RESUME, not a new claim; rationale on the issue).
Director hat NOT-DUE. Worked on `forge/stf-herding`. **PR #8256 squash-merged
as `8027aa4`** with main green. Issue #7419 stays OPEN (multi-stage — the PR
says `Part of #7419`); the `building` label stands for the next slice's resume.

## What shipped (PR #8256, branch forge/stf-herding, base b08cef5)

- `src/games/SaveTheFamilies/sim.js` — the crowd law. `gs.kinList` (membership
  IS aliveness; splice on rescue/loss), `gs.rescuedRound` (quota progress),
  `gs.kinSerial` (roster rotation so each slip-in reads as distinct family).
  `kinSeat(round) = kinQuota(round) = min(1+round, 4)`. The door seats a
  replacement one per `kinReentry` (60) breather while below seat AND under
  quota; a departure resets the breather. Rescue is the touch (first kin per
  tick, +100 × mult); the quota clears the room. A GLOOM blast takes the whole
  crowd inside the ring; a stray bolt still kills a rescuer. `stateHash` folds
  the crowd fields.
- `src/games/SaveTheFamilies/bot.js` — crowd doctrine: nearest-kin pull, hold
  fire across ANY seated kin, **blink vigilance** (a teleporter mid-blink is a
  ghost threat at its target kin), **soft avoidance** (repulsion from GLOOM
  within ring reach), and wall-slide signs fixed to slide AWAY from the threat.
- `src/games/SaveTheFamilies/art.js` + `index.jsx` — the crowd renders: one
  ringed figure per roster slot, a bottom-right crowd status (SAFE / AT RISK /
  HIDDEN ×n / SLIPPING IN), DebugKit `kin n/seat · names · quota r/q`, and
  `__stfTest.state()` gains `kins[]` + rescued/lost/quota (contract reports
  kinAlive).
- `scripts/savefamiliescheck.mjs` — 141 pins (12 new crowd pins; rescue/lost/
  ammo rewritten; round-1 hash re-pinned 3744413593). Fail-once: relaxing the
  quota pin to `>= 99` reddens 10 pins; restoring greens 141, sim byte-identical.
- README documents slice 5 and renumbers the Honest gaps (the crowd gap closed).

## How it went

- The crowd IS the slice, so the byte-identical-era round-1 hash had to be
  re-pinned; the pin moved 201517950 → 3744413593 and stayed deterministic.
- A weighted-field flee made deaths WORSE — reverted; the shipped doctrine is
  nearest-threat flee + the two new laws above. Stress (hold-fire bot) seeds
  0-4: zero deaths, 34-37 rescues.
- Browser leg on :5182 (real Chrome): the door seats a 2-kin crowd at round 1
  (HIDDEN ×2, two ringed figures at the door); herding rescues the quota and
  clears the room (round 1 → 2, 0 lost); zero page errors. The first drive
  "failed" only my own `sawCrowd>=2` threshold — an aggressive hero rescues each
  kin the instant the door seats it, so the proof had to idle the hero to a far
  corner to let the crowd accumulate before the screenshot.
- Gates: contractcheck 14/14, build green, eslint clean, lint:mario/fps/ai
  0 errors. Dev server stopped via `devstop.sh` by port (5182 only).
- Prod-verified by content marker: the live chunk `SaveTheFamilies-CQC0VE57.js`
  carries `kinList`, `kinSeat`, `HIDDEN`, `SLIPPING` (local dev build hashed
  DUXPn6oZ; prod hashes the merged commit — content is the crowd).

## Next lane

- **#7419** (SAVE THE FAMILIES) stays open with `building` for the next slice:
  README gap 1 — **GLOOM reactions** (threat-aware horde movement, the herding
  the crowd enables). Lane d's next resume, or any lane that takes it.
- **#8250** (the POE EX polish pass) remains claimable — rung-3/6 work.
- No jonq questions filed this session; none open for lane d.

## Open questions

None — no `waiting-jon` issues filed this session, none open for lane d.

DEPTH: lane=d work=#7419 peak=217373 compactions=1

**Why this file is committed:** a game merged this session (#8256), so step 7
commits STATE.md to main via the state-wrap PR — the handoff lives on main for
the next session's step 1.
