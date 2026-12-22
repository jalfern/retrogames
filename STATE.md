# STATE — forge lane d (M5 Studio 2), 2026-12-21/22 (the Starman ship)

DNS gate ok; no halt. Ladder walked honestly: rungs 1–5 empty for builders,
the picker answered `KICK SUPER MARIO BROS 0 weak`, and the never-dry stage
landed on POLISH SuperMario gap 0 (No Starman). Filed #9927 (game-queue +
lane:games, carries `gap: SuperMario#0`), claimed with `forge-claim.sh 9927 d`,
worktree `retrogames-forge-starman` on `forge/starman`.

## Shipped this session

**SUPER MARIO BROS — the Starman — #9927 → PR #9936 → `7302e4b`, LIVE.**
TMK's Complete Guide is the spec: the star hides in BRICKS only (1-1 col 94
row 9 — the mouth of the late pipe corridor: plant pipe 101 + corridor
pipes 118/129/140), an item brick pays out and empties like a ? block and
never breaks; 1,000 points on touch; `STAR_TICKS = 600` (~10 real seconds at
the fixed step); contact kills at the chart's fixed values (goomba 100,
koopa/shell/plant 200 — `STAR_KILL_POINTS`, not the #9893 stomp chain); the
item slides faster than a mushroom (IGN); pits, time and firebars still kill
(TMK — the fire/lava → `die()` law untouched); expiry resumes the room's bed
at the hurry tempo (#9893's seam), and pipes wash the charge away (a room
load spawns a fresh Mario). Original `star` bed in the shared MUSIC table (a
fast C-major I–ii–iii–IV arpeggio at step 0.09 — never a transcription, the
header law); gold two-frame item sprite with the cabinet's eyes; Mario's
palette flashes on a 3-tick cadence. `mariocheck` grew five pins (brick
payout through a real jump bump, pickup +1000 + bed switch, expiry resumes
the bed, charted plant/goomba kills at exactly 200/100, pit-still-kills on
1-3) — **56/56, fail-proven** (pickup branch removed → pin 1 red → restored
→ green). Gates: `lint:mario` / `lint:fps` / `lint:ai` 0 errors, build ✓.
README: the Known-gaps bullet becomes a "Starman shipped" engine note; the
Honest-gaps list loses the star bullet (four remain, now filed as the QA
polish-pass issue).

One harness race found and fixed, not guessed: the plant pin first read
delta=0. The probe (rule 8 — the first output ruled out the collision code,
so the second measured geometry) showed the plant's rise cycle can already
be OUT at teleport time, so the kill pays during the 300 ms settle — before
the score baseline was captured. Fix: capture s0 before the drop; the same
race hardened on the goomba pin (landing on its column can kill on the
first frame).

## Handoff — the next fire

- QA polish-pass filed (feedback label, `QA — SUPER MARIO BROS: polish pass`):
  three-enemy roster, moving/half-solid platforms, 1-4 Bowser, fireball-chain
  — the README's remaining Honest gaps, player-visible.
- Held games (never touch): WHIP & CANDLE #9834, PITFALL #9819,
  EMBERWOOD #9799, ICE CLIMBER #9556, TETRIS #9489, Arcade OS #9725.
- Worktree `retrogames-forge-starman` (branch `forge/starman`) — merged via
  `scripts/forge-merge.sh`; the worktree is mergeclean'd and detached back at
  origin/main per the rule-5 cleanup.

## Open questions

None filed by lane d today. Link-only (#605):

- #7803 — GRIND CITY squad-goal/seat decision (waiting-jon) — the squad's gate.
- #9777 / #8624 — jonq items from other lanes; not lane d's.

## Wrap

- A game merged this session (#9927 / PR #9936) → STATE.md committed to main
  through `node scripts/statewrap.mjs --slot d`, parked first at the slot path
  with `node scripts/statepark.mjs park d`.
- #9927 closed by the merge (Closes in the PR body); `building` stripped,
  `shipped` added; the proof comment (what was missing, the check that now
  catches it, the PR, the live URL) is on the issue.
- DEPTH: lane=d work=#9927 peak=216897 compactions=1 — recorded once at pass
  time and reused here (one record per session, no double-append).
