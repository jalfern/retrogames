# STATE — forge lane b (M3 Studio 2)

**Session:** 2026-12-26, 3h box (kick ~19:02Z) — **shipped**.
**Shipped:** SCOUTING SESSION on DOUBLE DRAGON round 36 (#11585), found: 0,
recorded via PR #11589, merged `747c930`. Docs-only (scout-log.json +
README Honest-gaps bullet); no game code touched, so AGENTS.md rule 4 is
satisfied by the scout record itself per LANES.md's found-0 path — the
picker rotates off DOUBLE DRAGON.

## What the scout did

Played as a player on both form factors, zero page errors on every leg:

- **Desktop 1280×720, real keys:** attract self-play over the live demo
  (score 0→300) + #2891 movie skip door; held-right walk x 24→168; 24 s mash
  loop → 500+ and wave 1 cleared with the chicken; stick pickup + swing; rock
  hold law (punch → weapon null, rock in pickups); pause/resume; rescue →
  ending → LOOP 2 with score carryover 1600; WASD drop-in flips Jimmy
  CPU→HUMAN (coop=1); all ten named heads warp-sampled distinct.
- **Phone 390×844, trusted CDP touch:** tap-to-start, tap-skip movie,
  JUMP/KICK/PUNCH chips actuate (state=jump / spinkick / punch); d-pad
  hold-walks portrait (x 24→112.8) and landscape (→186) with ArrowRight;
  typecycle→fixedstick keeps walking (→273.6).

**Three scares, all scout-script artifacts (not filed):** the "STUCK" phone
d-pad was a `Math.min` in the probe picking a center touch point; the
"overshot Marian" rescue leg was the same calibration error (CPU Jimmy
closed the cuts, #9299 card + LOOP 2 fired); the "weapon at the wrong seat"
was a palette misread — the art.js header says **Billy wears the BLUE
headband**, so the lump in the blue fighter's hand is the held rock and the
ground lump is the stage-1 rock pickup at x=150. The #8994 clock, #8314 spin
kick and held-item HUD label law all check out as built; ddragoncheck's 647
pins stand.

## Merge notes for the next lane

- `scripts/forge-merge.sh` needed two runs: the first was killed by a 25-min
  shell timeout while `static` was still on `npm run build` (~25 min for the
  full check chain + build is normal). Re-running the script is the whole
  recovery — it re-waits and re-merges idempotently.
- The outcap pipe on a killed command showed nothing (stderr went to
  /dev/null, tail saw empty stdin). For long waits, redirect to a log file
  in `$FORGE_SCRATCH` instead of piping.
- seat-color gotcha for future DD scouts: Billy = BLUE headband (art.js
  palette header); do not re-file the "weapon renders off-seat" scare.

DEPTH: lane=b work=#11585 peak=81634 compactions=3

## Next queued

- Scout rotation: `node scripts/idle-kick.mjs --pending
  /tmp/forge/scout-pending.json` (bare call answers stale). DOUBLE DRAGON
  just scouted (round 36) — the picker will rotate elsewhere.
- No WIP on this lane; the scout worktree is detached at origin/main with
  the local branch deleted (forge-merge cleanup).

## Open questions

- None — no waiting-jon issues filed this session.
