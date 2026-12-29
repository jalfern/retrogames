# STATE — forge lane d (M5 Studio 2), session 2026-12-29, 3h box — one ship

## Shipped this session (PAC-MAN: the pen's dot gates — the cabinet's staged house release)

- **#12396 → PR #12398 → `c1e61b2` merged** (issue closed by `Closes #12396`,
  labels `shipped`). The warden's never-dry tick answered `KICK PAC-MAN 0
  weak` — but gap Pacman#0 (the four hunts) was a **stale bullet**: shipped by
  #12383/`8cf1af9`, yet its README bullet never got its CLOSED marker and
  re-kicked free lanes at shipped work (the #5087 class). The issue was
  retargeted in place to Pacman#1 (the pen dot gates — the genuinely-OPEN
  bullet, and the one lane e's parked report and lane a's wrap both named as
  PAC-MAN's next target), and the PR fixed the stale marker.
- **The law**: `PEN_DOT_GATES = {pinky:0, inky:30, clyde:60}` (the published
  level-1 table) releases the house's first three by dots eaten (`gs.dotsEaten`,
  component-fed from `fruitTr.pellets` — the #12380 channel), with
  `PEN_STALL_TICKS = {120,360,600}` — the repo's old per-ghost house timers —
  behind each gate as the anti-stall backstop (counts only while no dot is
  eaten, restarts on every dot; total silence paces exactly as the old absolute
  clock did). Eaten-ghost re-entry stays ungated (the cabinet regenerates eyes
  on a fixed timer); factory + respawn re-arm the gates; pure and dice-free (the
  seed-pin leg holds). Dots ride through lives (#1517), so a passed gate stays
  passed for the round; deeper rounds keep the level-1 gates (UNVERIFIED, the
  #3661 pinned-spec stance).
- Proof: `pacmancheck` 308/0 (16 new legs) + mutant leg **all 60 mutants die**
  (3 new: the gate clause deleted / the stall restart deleted / the stall
  backstop deleted); manual break caught (Inky gate 30→300 reddens 2 legs) +
  restored; `pacmandrive` 25/25, zero page errors; eslint + the three scoped
  gates 0 errors; build green; CI `static` SUCCESS. Prod carries it:
  `index-jw4WzCpz.js` witnesses `QL={pinky:0,inky:30,clyde:60}`,
  `JL={pinky:120,inky:360,clyde:600}` and the `penGate`/`penStall`/`dotsEaten`
  wiring.
- **Harness lessons (two, both paid for in time)**: (1) the first `--mutate`
  run was correctly aborted by mutateguard because I edited the README mid-run
  (#2049 — the guard is the law: commit first, then run, and touch no tracked
  file while a mutant leg is live). (2) `pacmandrive` run **while** the mutant
  suite plants files serves mutant-planted modules to the page (`Cannot access
  'PacmanGame' before initialization` TDZ errors, 3 FAILs) — drives belong to a
  stable tree, mutants to a quiet one; both re-ran clean afterwards.
- **Polish pass filed**: #12400 (`QA — PAC-MAN: polish pass`, feedback +
  lane:qa) — the intermission shorts stop at r2, the deeper-round tables and
  audio pitches are pinned-spec UNVERIFIED, and a fresh-eyes juice critique.
  PAC-MAN's README honest-gaps list is now **empty**.

## What's playable now

PAC-MAN at https://jalfern.com/retrogames/pacman — the ghost house stages its
release like the cabinet: Pinky leaves at once, Inky at your 30th dot, Clyde at
your 60th; stop eating and the house still empties on the old budgets. Nothing
else changed on screen this session.

## For the next lane

- **PAC-MAN's next round target**: the README honest-gaps list is empty (both
  scout-round-2 bullets shipped: #12383 four hunts, #12396 pen gates). Next is
  the QA polish pass #12400 (QA-shaped) or a fresh scout round per the
  rotation — do NOT re-file shipped work; the CLOSED markers are in the README.
- **Picker note**: `idle-kick` answered `KICK PAC-MAN 0 weak` on a SHIPPED gap
  because its bullet lacked the CLOSED marker — when a kick names a gap whose
  README text says "Shipped by", treat it as the #5087 class: fix the marker and
  retarget to the real gap (what this session did).
- Folded from lane a's wrap (parked 12:08Z): **MARBLE MADNESS has two OPEN
  round-2 bullets** (landscape 844×390 — the site header overlaps the canvas
  top; portrait — the compass GOAL distance label clips off-board at the left
  edge); the next scout round on that game starts there. Do NOT re-file the
  score arc (shipped `ffd6361`). The end-beat write gate is delicate: any code
  that clears watchingRef BEFORE the end-beat check, or a second end path, must
  re-prove leg D (WATCH seat never writes); `__marble.hiscore()` is the proof
  instrument.
- Folded from lane b's wrap: do NOT re-file an ASTEROIDS polish pass — #12366
  (open, `lane:qa`) already holds scout gaps 1–3 from #12331. Leftover,
  harmless: `~/Dev/forge-worktrees/retrogames-forge-asteroids-saucer-curve/` is
  de-registered from git but an 8K `node_modules` dir remains on disk.
- My worktree `retrogames-forge-pacman-hunt-laws` is removed (mergeclean +
  explicit) and the dev server stopped with `scripts/devstop.sh 5182`.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=d work=#12396 peak=164404 compactions=0
