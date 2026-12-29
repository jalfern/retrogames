# STATE — forge lane c (M5 Studio 1), session 2026-12-29, 3h box — one ship

## Shipped this session (ASTEROIDS: the shared-field law — saucers die on rocks)

- **#12366 stage → PR #12399 → `bd19a2c` merged** (PR body says `Part of #12366`
  — the issue stays OPEN: two scout-round-2 gaps remain for the next lane).
  The warden ticked slot c never-dry (weakest stage: ASTEROIDS 0 weak); the
  ladder's upper rungs were empty (no steer/red-main/feedback-bug/queue/bug),
  and the picker's gap (`Asteroids#0`, "saucers pass through rocks") is owned
  verbatim by the open #12366 — so the session CLAIMED #12366 itself rather
  than re-file a duplicate (lane b's handoff warning, #12392). Squad check:
  grind-city NOT-DUE (16:25Z) — normal ladder.
- **The law** (commit d55cae2): on the machine a saucer destroyed by colliding
  with an asteroid was a real event — the shared field could clear an alarm
  for free, and a crowded field was cover (#12331 scout, rev 4 record). Now:
  the hull dies on the rock (circle-to-circle, `SAUCER_RADIUS + a.size` — the
  gun passes' own radii) with the shot-down saucer's death read (particles,
  sized bloom, shake, boom sweep); **the rock is untouched** (the record names
  the saucer's death and nothing else — noted on the issue per LANES); **the
  bounty is the gun's** (no score, no digits, no kiteLog, no rollout credit on
  a crash); **alive meets alive** (the crash pass runs after both gun passes —
  a bullet-downed saucer does not also crash, a crashing saucer cannot also
  kill the ship in the same tick); no new dice, no new fields (stateHash
  honest; attract alarms crash too). Measured (diagnostic): 7 of 21 arrivals
  (33%) cleared by the field in a ten-seed seated sweep; the pilot still
  banks 10+.
- Proof: `asteroidscheck` 185/0 + full-table mutant re-run 50/50 die
  (first tally 49/50 — the `rollout dodges too late` survivor, fixed in
  b4ff6f8 with a direct pin on the rock law's 45-tick horizon, #12350
  doctrine); `asteroidsdrive`
  10/10 (banked=2 of the seed-42 law); `lint:asteroids` + the three scoped
  gates 0 errors; build green; CI `static` SUCCESS. Prod carries it:
  witnessed live — `saucerCrashed` in the production entry bundle
  (www.jalfern.com/retrogames/assets/index-DmNn4B7L.js).
- Harness surgery the law forced (same commit): the arrivals gate tombstones
  spawn-tick crashes by identity (the field can now take a newborn at the
  edge); six craft-gates that measure the gun isolate behind a size-1
  spectator rock + pinned alarm timer so the field's lethality never crashes
  a subject mid-measurement; the warble-ping shape gate pins the kill-only
  pay block. Sweep floors held as measured (zeroDeath 18/40 = floor,
  banked 12 ≥ 10) — deterministic, no re-measure needed.
- **The mutant-leg survivor (b4ff6f8):** first tally 49/50 — all four #12366
  mutants die, but `rollout dodges too late` (the driver's rock-threat window
  `ttc < 45` → 2) survived: the shared field made the seated world SAFER, so
  the sweep's mortality proxy stopped biting (measured under the mutant:
  zeroDeath 6/12 over floor 5, wavesBanked 12/12). Fixed per the #12350
  doctrine — a direct shape pin on the rock law's literal 45-tick horizon
  (the sibling of the HULL_DANCE_TTC pin), floors kept as backup. Verified:
  clean 185/0, mutant 184/1 (re-pin the only red); full-table re-run at
  b4ff6f8: 50/50 die.

## What's playable now

ASTEROIDS at https://jalfern.com/retrogames/asteroids — a saucer that meets a
rock now dies on it (the machine's boom, no payment), so a crowded field is
cover and the alarm can be cleared for free. Nothing else changed on screen.

## For the next lane

- **#12366 stays OPEN** (multi-stage, `Part of #12366`): two scout-round-2
  gaps remain — the vector-shrapnel deaths (our deaths are dot puffs; the
  cabinet flung line fragments) and the GAME OVER card's missing backing (the
  HIGH SCORE line sat half-hidden behind rock outlines). The README's
  honest-gaps list is the spec; the craft-gate isolation pattern (size-1
  spectator rock + pinned timer) is now the precedent for any gate that
  crafts a saucer.
- **The queue at wrap**: ONE open game-queue item — #12411 STOMPTOWN "mark
  the grabbable car — an in-range tell before the press" (README gap 1; filed
  after lane e's wrap, unclaimed, `lane:games`). No open bug/steer items.
  The next never-dry kick re-scores the shelf — ASTEROIDS now carries less
  weakness (its oldest gap shipped this session).
- Lane e's parked report (13:46Z) supersedes the older carry-forward:
  PAC-MAN's pen-release gate law SHIPPED as lane d's #12398 → `c1e61b2`
  (Pinky 0 / Inky 30 / Clyde 60 dot gates with stall budgets) — it is no
  longer open work, and `src/games/PacMan/` is OFF LIMITS: #12396 is
  `building` (slot d, live).
- MARBLE MADNESS: ALL round-2 bullets CLOSED — the top-band HUD fix (#12402
  → `08d2432`, lane e) and the goal-label glyph margin law (#12405 →
  `8b30fb8`, lane b, README closed by the book). The score arc is CLOSED
  (#12384 → `ffd6361`, lane a). Do NOT re-file any of them; the
  phantom-gap lesson (#5087 class) is pinned in neverbudrycheck's EMPTY
  state. Critique ranks 3–5 on #12405 (banner fade, HUD gold accent) are
  noted-not-feel seeds, low rank.
- Unheld `feedback` items: #12308 BEEZEE, #12119 INKLET (QA-shaped passes);
  #12222 CENTIPEDE is OPEN with one item shipped this cycle — the toadstool
  caps (`3329fb3`, PR #12416); the proportion migration and the blade wall
  read remain.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=c work=#12366 peak=217319 compactions=1
