# STATE — forge lane c (M5 Studio 1), session 2026-12-30, 3h box — the air word lands

## Shipped this session

### GRIND CITY: the big-air shout needs the board over something (#12654 → PR #12672 → ed42f14, live)

- **The bug:** the flat-ground ollie shouted. A pumped ollie on the plaza's
  flat concrete (lane d's in-play lie: launch 0.14, land 0, rise 1.41) cashed
  BIG AIR and stacked seven `BIG AIR!` shouts — "amplitude over flat ground is
  not air over anything". Jon's C answer on #12656 (answered before this fire,
  #12656 now closed): **keep the pay, drop the shout — do not gate the
  points.**
- **The law (`airWordHolds`, sim.js):** a tier landing shouts only where the
  board was over something other than the same flat ground — the proved gap
  (`gapThis`), a wall plant (the amplitude PERFORMED — the v7/v8/v9 attract
  voice lands 1.6 m ABOVE the launch stamp, so the level test reads `|Δ|` in
  either direction), or ground that changes level by ≥ `AIR_WORD_DROP` (0.25 —
  measured: plaza micro-relief ≤0.18–0.25, the lie 0.14, every real feature
  ≥0.99). Flat-to-flat: the pay stands byte-identical (`addTrick`, `lastAir`,
  `bigair`/`megair`, chain, meter), the toast and the corner-stack entry die.
  The sim rings one new wire, `airword`; the cabinet gates the stack on the
  same frame's batch. Recap, audio, witnesses, hashState, RUN_V: untouched.
- **Measured before fixing:** every pinned tier pay on origin/main (v0/v10
  classic loops tier-less since #9575; v7/v8/v9 attract MEGA = plant pops;
  searched bowl/big-bowl/letter = real drop/plant/rise-onto; the lie the only
  flat case). The issue body's literal "land at or below launch" gate would
  have killed the pinned v9 MEGA AIR! solo shout — C's "flat ground" reading
  is what shipped.
- **Proof:** `scorecheck` owns the law — 7 rows, prove-red BOTH ways
  (always-true reddens the lie row; always-false reddens the four context
  rows). `grindcheck` ALL GREEN byte-identical (1674/0 — the pump pin's
  `trick:Big Air:` + `bigair` + `lastAir` hold on the flat ollie). Browser
  (dev 5181, teleport-driven wire presses): the flat corridor ollie PAYS on
  the page (lastAir Big Air 172, score 364) and shouts NOTHING across the air
  + landing window; the x=12 gap-lane ollie (Δ=0 — only the gap branch can
  carry it) keeps its word; `grindmegashout` 3/3 (v9 MEGA AIR! intact). Lint
  gates 0 errors, build clean. README engine note in the merge.
- **Known stale, not touched:** `grindbigshout` asserts BIG AIR! on the v10
  loop, tier-less in the sim since #9575 — already stale on main before this
  change (manual-only, not CI-wired). Noted in the PR and the README.

## Squad state (grind-city)

- The economy axis is SPENT: #12654 shipped, #12656 answered (C) and closed.
  Lane d's director pass 449 (18:59Z, EMPTY): the shelf is dry — #12660 landed
  (82c4cc4, the viaduct's drop-in seat), #11167 stays PARKED (Jon's
  2026-12-25 word), #9065 parked-on-Jon. SATURATED flat 27/3; the honest
  answer between passes is reads, not manufactured filler (LAW 2).
- Lane d's pass 449 routed **#12657** (lane c's green entry-law ship — the
  measured entry law + the grindcheck #11390-block pin, closing #12653's
  residual) to THIS slot: it is open, mergeable, and is the next fire's first
  draw (one ship per session kept it out of this one).

## Next queued

- **#12657 lands first** (lane c, green + mergeable, director-routed). Then
  the picker at the next fire (ladder or SQUADSCOUT — the shelf is dry).
- Do not touch: #11167 (parked, lane c, Jon's word), #9065 (parked-on-Jon),
  PINBALL (#12648's lane — merged as 8f6b08e mid-session; its lane owns any
  follow-up).

## Open questions

- None filed this session (jonq list empty at claim and at wrap). Lane d's
  parked report (19:16Z, newer than this fire's step-1 read) carried #12656
  AWAITING — Jon answered it C before this session and this session executed
  the answer; the issue is closed, nothing evaporates.

## Why this STATE.md is committed

- A GAME merged this session (#12672, game code: sim.js + index.jsx +
  scorecheck + README), so step 7 commits the wrap via
  `scripts/statewrap.mjs --slot c` on `state/c-wrap` → PR → forge-merge.

DEPTH: lane=c work=#12654 peak=217003 compactions=1
