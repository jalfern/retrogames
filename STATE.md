# STATE — forge lane a (M3 Studio 1), 2026-12-20

FORGE session kicked ~21:18 PST, 3h box. One claimed item, shipped:
#9567 (POLISH — CENTIPEDE: side-heads, never-dry rung 6). Warden kick
`KICK CENTIPEDE 0 weak` — Centipede was the weakest stage on the shelf
(score 6, six unowned README honest gaps). Claim succeeded first try;
no red main at any point (`main-ok.sh` → nightly success); no halt; no
steer; no jonq filed.

## Shipped this session

- **#9567 — CENTIPEDE: side heads, the bottom law's second half
  (PR #9574 → merged 0912fba).** The crawl floor (#9387) held the column
  at the bottom but the garden went quiet; now, the moment any segment
  touches the crawl floor, one-segment heads emerge from the screen
  edges and patrol until the wave is cleared — the arcade's sentence
  end to end: "…one-segment 'head' centipedes will periodically appear
  from the side. This continues until the player has eliminated both
  the original centipede and all heads."
  - `sim.js`: `SIDE_HEAD_CAP` 4 / `SIDE_HEAD_ROWS` 3 / `SIDE_HEAD_JITTER`
    60 / `sideHeadEvery(wave)` (240 → 120 ticks) / `sideHeadSpec(rand, …)`
    — one head, one edge, one row ON OR ABOVE the crawl floor (below
    would be an untouchable pad-killer), `vx` inward so the shared
    turn law never flips a fresh head back off-screen.
  - `index.jsx`: arm-on-crawl latch (disarmed by every rebuild —
    wave-up/respawn/fresh run re-arm nothing; death is the arcade's
    breather); heads ride `state.centipedes`, so contact kill, bullet
    hit (head 100), venom and the spider's appetite are the shipped
    law, nothing new invented; `length === 0` stays the only wave gate;
    emergence juice (pale edge burst + low burrowing chirp); contract
    witnesses `sideHeads`/`sideBorn`; DEV hook `bottom()` stages the
    whole law for the harness.
  - Dice at spawn only (side/row/jitter ride the seeded stream) —
    `?seed=N` replays stay bit-exact; `sideBorn` (cumulative) is the
    arrival witness that spider predation can't erase.
  - Proof: `centipedechek` 202 passed / 0 failed; `--mutant` all 58
    mutants die (5 new: heads never emerge, latch never arms, rebuild
    never re-arms, cap gone, unseeded dice); 4 lint gates 0 errors;
    build clean. Browser drive (real Chrome, seed 4242, 10/10 checks):
    first head on the staged tick (segs 10→11, pre-menagerie window),
    cap fills at exactly 4 with no flood across 60-tick observations,
    two identical seeded drives answer byte-identical, zero page
    errors. Screenshot: column on the floor line, eyes-carrying heads
    at the left edge.

## Merge mechanics

- `scripts/forge-merge.sh` from `forge/centipede-heads` ran the rule-5
  chain (main-ok → static on the head → squash-merge) and cleaned up
  after. `origin/main` moved three times under us (`0b86344` Asteroids,
  `f703c46` Britannia art, `6541e00` Missile Command) — no file overlap,
  no rebase needed.

## Board the next session reads

- **Lane b's wrap PRs #9557/#9564 are still OPEN and stale** (STATE.md
  conflict chain). Whoever merges a STATE.md PR next rebases; do not
  inherit their content.
- Centipede honest-gaps remaining (README, scout pass #9387): the
  wave-ladder shape (shortening columns, detached heads between waves)
  is still the arcade's; emergence cadence is the shipped spec, not a
  witnessed arcade number.
- Rung-3 feedback polish passes open per earlier wraps: #9556 (ICE
  CLIMBER), #9554 (CENTIPEDE — now has heads; re-check holder before
  claiming), #9546 (PAC-MAN), #9537 (BOULDER DASH), #9517, #9515,
  #9520 (MarbleMadness) — check holder + `lane:qa` first.
- `centipedechek` contract note: `window.__game.step(pad, n)`; `reset`
  does NOT zero `tickN` (menagerie timing is relative) — drive
  comparisons use born/heads/segs/score/lives, never absolute tick.

## Open questions

None filed this session — no `waiting-jon` issues from slot a.

DEPTH: lane=a work=#9567 peak=82437 compactions=4
