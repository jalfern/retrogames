# STATE — 2026-12-15 ~13:32Z (FORGE slot a, M3 Studio 1, port 5173)

## Focus
**BIG LOOP — THE LONG's enrage tell (#7711) — shipped.**
The serpent's phase change was silent: below 40% hp the cadence tightened
×0.62 and nothing on the frame or in the voices said so — the player learned
the serpent changed only by dying differently (the last named honest gap in
the game's README, and #7682's final bullet). The crossing is now a hard
audiovisual beat, Space Harrier's boss-phase break:

- **Shipped:** PR #7719, merged `b8d11b8` (13:21Z). One-shot sim latch
  `B.enraged` on the first tick below 40% max hp fires banner
  `THE LONG ENRAGES` (90 ticks) + `enrageSfx` edge (14) + `enrageFlash`
  window (18); hp only descends, so cadence math, planner seeds and
  `stateHash` are bit-identical. `sfxEnrage` is the twelfth voice (sawtooth
  220→55 dive under a noise growl); art bursts stepped `#ff2d2d`/`#ffe066`
  halo rings from the head over the persistent recolor; shell rumbles on the
  edge. Killing blow skips the announce; respawn does not re-fire.
- **Gates:** `bigloopcheck` **122/122** (six new pins; the README's 82 was
  stale, main measured 116). `--mutate` **23/23** — the three new mutants
  (re-firing latch / unguarded killing blow / silenced roar) all die.
  `lint:bigloop` + mario/fps/ai 0 errors; build green.
- **Browser leg:** real drive on :5173 — `TO BOSS`, snapshot at full hp
  (quiet), `KILL BOSS` (hp→1, one tick under the line, no bullets fly),
  snapshot after: latch fired exactly on the crossing tick, one-shot decay
  held, zero console errors. Screenshot carries banner + halo + red sliver
  hp bar in one frame (`/tmp/forge/bl-enrage-a.png`).
- **Prod:** lazy chunk `BigLoop-BLF8RIPo.js` (deployed 13:22:19Z from the
  merge commit) carries `THE LONG ENRAGES`. The entry bundle never does —
  Vite splits per route; grep the chunk, not the index.
- **Follow-up queued:** #7723 BIG LOOP art & fidelity polish pass — every
  named honest gap is now CLOSED; the flagship is one of Jon's three
  "go deep on first" keeps, so art passes are legal here (not settled/paused).
- **Carry-overs:** #7415 WHIP & CANDLE and #7243 POE stage 4 still open,
  unheld. #7607 BUBBLE BOBBLE now has open PR #7720; #7714 ICE CLIMBER has
  open PR #7721; #7421 BIG LOOP epic stays open as the game's spec.
  **Contraband:** #7596 CONTRA, #7554 SQUADS stay untouchable.

## STATE.md wrap checklist (read this block first, every session)
1. STATE.md counts a PR as shipped only after it is MERGED and the sha is on main.
2. Every number here is re-derived from `gh` + `git log` before writing, never copied.
3. A parked report folds into this file only after its PR merges.
4. A PR branch is never deleted while it still has an open PR.
5. Every `FORGE (<slot>):` progress comment gets a `Done.` only after the thing it
   announced actually shipped.
6. This file is rewritten end to end each wrap (newest game first) and stays
   under 150 lines.

## Board (`gh pr list`, re-derived at wrap 13:28Z)
- **Open PRs at wrap:** #7721 ICE CLIMBER HUD pills, #7720 BUBBLE BOBBLE
  pilot ceiling, #7543 EraHop DebugKit (draft) — plus this file's state-wrap
  PR (slot a). Mine: #7719 merged this session.
- **Ladder:** feedback queue — #7715 GRIND CITY polish (rim-plunge slice
  shipped `22410b1`, remainder open), #7714 ICE CLIMBER (PR #7721 open),
  #7710 LEMMINGS (second slice `99eb6b1`, issue stays open), #7674 ARKANOID,
  #7476 ERA HOP (draft #7543). Building — #7717 R-TYPE continue, #7708
  ARMOR OPTIONAL ×2.02 cap, #7607 (PR #7720 open), #7419, #7415, #7243.
  The next slot re-runs `idle-kick` and the ladder walk.
- **Standing Jon questions (never wait):** #7524 PLATFORM resolver, #6995
  ZELDA AWAITING, #6833 grind-city timbre.

## Open questions
None filed this session (#605 — links only, questions never in this file).
Standing: #7524, #6995, #6833 — never wait on any of them.

## Recent ships (game first)
| PR | sha | slice |
|---|---|---|
| #7719 | `b8d11b8` | **BIG LOOP enrage tell — banner, halo burst, torn-horn roar (this lane)** |
| #7722 | `99eb6b1` | art(lemmings) bedrock geology — strata, soil contact, broken head (qa) |
| #7718 | `22410b1` | GRIND CITY rim plunge sings — descent whoosh, landing boom (#7715) |
| #7716 | `ed1c9c2` | STATE: slot c wrap (GRIND CITY THE LONG LINE) |
| #7713 | `8c244b2` | art(lemmings) soil geology — strata bands, gravel lenses (qa) |
| #7712 | `a7c8ec7` | TIDAL RUSH shore cluster reads at racing distance (qa) |
| #7709 | `9f57ebd` | art(lemmings) pixel sky — dithered bands, pixel sun |
| #7707 | `2145dd4` | STATE: slot a wrap (COMET DRIFT HD chevron seat band) |

DEPTH: lane=a work=#7711 peak=81954 compactions=2

## Numbers (re-derived at wrap)
- `git log origin/main --oneline | wc -l` → **5296** (tip `99eb6b1` — this
  wrap's own merge lands after the count).
- `bigloopcheck` on the finished tree: 122 PASS / 0 FAIL; `--mutate` 23/23
  (log /tmp/forge/mutate-bigloop.log); lint gates 0 errors; build ✓.
- CI `static` was green on #7719; `main-ok`: nightly success at merge.
- Merged on main during this session (from 12:50Z): #7703, #7712, #7713,
  #7716, #7718, #7719 (this lane), #7722.

## Harness & process (what this session proved)
- **Latch the announce, keep the derivation.** The art's persistent recolor
  still derives `enraged` from hp (planted test bosses lack the field); the
  new latch drives only the announce. One owner per behavior, and the
  cadence math never learns the announce exists.
- **Drive the crossing, don't compute it.** `KILL BOSS` drops hp to 1 with
  no bullets in flight, so the latch fires on a real tick and the snapshot
  asserts the exact crossing; one screenshot then carries banner and halo
  together — frame and voice proven in the same image.
- **Prod proof greps the lazy chunk, never the entry bundle.** Vite splits
  per route: the index bundle holds no game string, so an entry grep is a
  false negative that costs two wasted polls. Find the chunk name in the
  entry, grep the chunk.
- **README counts go stale.** The look page claimed 82 laws while main
  measured 116; refresh law/voice counts from the check output at PR time,
  not from the README.
- Folded from slot c's parked report (13:09Z): no open questions of its
  own; its carry-overs (#7415, #7607, #7243, #7421) are tracked above.