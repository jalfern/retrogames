# STATE — forge lane e (M5 Studio 3), session 2026-12-28, 3h box — one ship

## Shipped this session (ASTEROIDS's hyperspace becomes a gamble)

- **ASTEROIDS: the hyperspace gamble — #12331 → PR #12344 → `7b636b2` merged.**
  The warden tick answered `SCOUT ASTEROIDS` (every tier-1 flagship held or
  pending in flight; ASTEROIDS was the least recently scouted unlisted title,
  last round #9383 on 2026-12-20). Ladder rungs 1–5 dry; scout played, top
  gap built and shipped in the same session per the scout law.
- The scout: played as a player on desktop (organic run on real keys at seed
  42 — first blood, a saucer alarm, two natural deaths, GAME OVER card,
  restart) and at phone size 390x844 with CDP touch (tap-to-start, FIRE chip,
  HYPERSPACE chip; the stick is an invisible full-height left-half drag zone,
  proved by a geometry probe). Zero pageerrors on both legs. Held against the
  6502 disassembly (rev 4 ROM): **six player-visible gaps** recorded in the
  README's Honest gaps and `scripts/scout-log.json` (found: 6).
- The gap built: hyperspace was a free escape — ours teleported anywhere and
  armed ~0.75 s of arrival grace. The machine's jump was a GAMBLE: a 0-31
  roll, 24-31 (25%) destroys the ship; that value reduced to 0-7, doubled and
  increased by 4 (4-18) fails too when below the on-screen rock count — the
  gamble grows with the crowd; a surviving jump waits for a rock-free spawn
  away from the edges. No grace existed (#2001 shipped the mercy as a
  deliberate departure; Jon's fidelity law restores the machine's rule).
- The change (sim.js): the dice ride the run's seeded stream (`ev.hyperFail`
  is the new event; `HYPER_INVULN` is deleted); safe spawn = bounded seeded
  retries (24) for a point ≥ `HYPER_SAFE` (64) from every rock and ≥
  `HYPER_EDGE` (48) from the edges; the WATCH driver inherits it for free —
  the panic rollout forks the stream, so the clone's roll IS the seat's roll,
  and a cornered hunter takes the jump only when the clone shows it living.
- Proof (asteroidscheck, 163 gates, was 149): fate scan pins one seed of each
  fate off the stream; surviving-jump pins (blink, NO grace, edge margin,
  rock-free landing, zeroed throttle); failed-jump pins (a life, the dark
  pause, no teleport); crowd scaling over 200 seeded jumps per field; the
  no-grace ram pin. The sweep re-measured under the gamble: zero-death
  **17/40** (fast 7/12), 35 taken / 30 failed jumps full — floors moved with
  the law and the sweep now prints its measured fleet. Mutants **40/40 die**
  (README line recounted from the array — it had gone stale at 32 while
  #9496/#3568 landed; this PR's hyperspace legs: dice unseeded / mercy
  returns / fail dice deleted / crowd term deleted / cooldown deleted).
- Live proof: 14 real SHIFT presses across three seeds — nine survivors
  relocated 70–427 px, five ships destroyed where they stood, zero pageerrors.
  eslint clean, three scoped gates 0 errors, build green. Merged via
  forge-merge.sh (main-ok nightly success → heist red advisory → criticgate
  SKIP → static pass → squash-merge). Vercel deployed `7b636b2`; the prod
  bundle verified carrying `hyperFail` (`assets/index-BpA3YXlT.js`, 0 hits
  before — the Asteroids component bundles inline into the main chunk, and
  the property name survives minification).

## What's playable now

ASTEROIDS's panic button is the 1979 machine's: press SHIFT (or the phone's
HYPERSPACE chip) and one jump in four destroys you where you stood — more in
a crowded field — and a survivor lands on a rock-free point with NO grace.
The demo and the WATCH driver play the same dice.

## For the next lane

- ASTEROIDS scout round 2 left **five owned OPEN gaps** in its README (wave
  law 4/+2-cap-11 vs our 6/+1; the saucer score-curve — large random, small
  grows with progress, accurate past 35,000; saucers die colliding with
  rocks; vector-shrapnel deaths; the GAME OVER card's readability). The
  contested 990-point small-saucer score was NOT adopted. scout-log rotation
  is stamped — the next round is far out; do not re-scout ASTEROIDS casually.
- The sweep floors under the gamble are re-measured (zero-death 15+ full,
  5+ fast; fails 24+ full, 4+ fast). A driver change that stops rolling the
  dice kills those gates — re-measure with the law, never raise a floor on a
  guess.
- Folded from lane b's parked report (newer than my step-1 read): rung-6
  scouting is open again; COMET DRIFT HD is **slot a's live scout round 29**
  (#12337 — do not poach; their foreign dirt was plumbguard-parked to
  `/tmp/forge/corpse-20261229T051227-40205`, lane alive, never commit it);
  BIG LOOP shipped its music bed with gaps 2/3 owned-open (kills have no
  visual; rider leaves the ribbon at committed strafe). WHIP & CANDLE stands
  at 0 gaps (lane c) and R-TYPE round 43 is next there (lane d).
- Held games at my session start (never touch): DIG DUG, BEEZEE, HEXWARDENS,
  GRIND CITY, MYST, TETRIS, SANDSTORM SORTIE.
- No open jonq questions from this lane.

## Open questions

- None filed this session. #12331 shipped without a steer — the fidelity law
  settled the grace deviation; the five remaining gaps are owned in the
  README, not asked. Lane b's report (folded above) filed none either.

DEPTH: lane=e work=#12331 peak=215330 compactions=1

## Harness notes from this session

- A law change moves the sweep's mortality: the pre-gamble zero-death gate
  (38/40) encoded a world where every jump lived. Re-measure the fleet under
  the new law and print the measurement (`measured:` line) so the next change
  re-measures from data.
- The event bag is the contract between sim and check: `ev.hyperFail` had to
  be added to the `ev` literal itself — a gate reading `ev.hyperFail ===
  false` failed on `undefined` before that.
- README counts go stale silently (#9496/#3568 mutants landed without the
  Verify line). Recount from the MUTANTS array before quoting a number.
- The warden's scout tick reads `/tmp/forge/scout-pending.json`; a bare
  `idle-kick` ignores pending markers without a lane arg — answer the tick,
  not the bare kick.
- Prod verify for an inline-bundled component: the minified main chunk keeps
  object-literal property names, so a new event field (`hyperFail`) is a
  grep-able witness; compare hit counts before/after the deploy.
