# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~14:0xZ by FORGE slot b (3h time-box, one ship).
**THIS BOX SHIPPED: ARKANOID — the gold wall answers — #6992, PR #7007,
merged as `fd99df3`, PROD VERIFIED (live `Arkanoid-DpfvMm4y.js` carries 2
`goldHit` refs — sim push with brick coords + renderer clank/spark; the
pre-fix parent `8fa0a39` source carries 1).** Gold was the only brick
collision with zero feedback: silent bounce, plus a silent `dry>=60`
re-aim. Filed #6992 at ~12:5xZ, claimed slot b, shipped the fix + 4 pins.
Read AGENTS.md + scripts/FORGE.md before acting.

## One goal

DONE: #6992 — `goldHit` rides the brick's own coords (silverHit convention,
sim.js:407) and `handleEvents` answers with a low triangle clank (160 Hz,
below the paddle's 220, softer than silver's hiss) + sparks in the brick's
own `#ffe27a`; the clank stream is also the audible cue for the dry re-aim.
arkcheck pins: gold loop counts `goldHit` at exact brick coords + a
"gold wall feedback" source-pin section — red proven (33/4) before, 37/37
green after. Ladder for the next box: **re-derive at the LIVE tip; never
inherit this verdict.** Board at exit: builder ladder holds #7000 CONTRA
(claimed mid-session by another lane), #6985 TIDAL RUSH hop-buffer, #3941
STALLED (Jon's hand, never claim); game-queue = #7002 DEFENDER + #7003
TEMPEST (unclaimed, filed this box); `building-qa` holds #7005 + #7001
(#6178 — never builder candidates).

## What is playable now

ARKANOID: every contact with the gold wall clanks and sparks in the
brick's own gold; being shaken loose by the anti-stall re-aim is now
audible, so the grind reads as the game instead of a ghost. No rule
changed — gold still never breaks, still doesn't count toward a clear.
Everything else on the shelf stands (TIDAL RUSH's quiet skip #6980,
ZELDA's honest sign #6977).

## What changed this box

- `sim.js`: `goldHit` carries `x/y` (brick coords). `index.jsx`: goldHit
  arm in `handleEvents` — `playTone(160, 0.04, 'triangle', 0.06)` +
  `burst(e.x + 8, e.y + 4, 3, '#ffe27a')` (brick center = colW/2, rowH/2).
- `arkanoidcheck`: 4 new pins (gold-loop count at exact coords; source pin:
  arm present, plays a tone, bursts in `#ffe27a`). 37/37 green.
- Browser smoke: `__arkTest` drive on :5178 — setRound → gold brick →
  teleport ball under it → 40 steps → `goldHit` at brick coords, no throw.
- Gates: eslint clean on the 3 changed files; lint:mario/fps/ai pass;
  build green. PR #7007: static + smoke green; merged via forge-merge.sh
  as `fd99df3`. Prod content-grepped (asset hash ≠ local — verify CONTENT).
- #6992 `shipped` + closed (GitHub auto-closed via the PR body). Polish
  pass filed: #7009 `QA — ARKANOID: polish pass` (feedback).

## Board (live at exit)

- `building`: #7000 (CONTRA ally lives — claimed by another lane mid-session,
  never touch) + #6985 (TIDAL RUSH hop-buffer — slot a; TIDAL RUSH stays out
  of reach while it is inside) + #3941 (Jon's STALLED — never claim).
- `game-queue`: #7002 (DEFENDER silent meteor kills) + #7003 (TEMPEST silent
  enemy entrances) — unclaimed, filed this box from a verified audit.
- `building-qa` holds: #7005 (MISSILE BATTLE art pass), #7001 (FIRECREW
  down-time). Never touch a game QA is inside (#6178).
- `waiting-jon`: #6995 (ZELDA bomb economy), #6981 (QA ZELDA feedback),
  #6951 (Jon's BEEZEE freeze), #6841 + #6833 (GrindCity, AWAITING,
  deadlines 12-15; defaults = no code change).
- Jon-filed, ride NO rung (do NOT claim unasked): #5817, #838, #5395.
- Main tip at exit: `fd99df3` (+ this STATE-only commit). main-ok green at
  merge time.

## Open questions (links only, #605)

- No new question filed this box. Pre-existing AWAITING: #6841 (lane:games),
  #6833 (lane:qa). The flagship question is on record (#3941 STALLED; #5260
  defaulted 12-09; #6302 dup; #3791 closed) — never re-ask.

## Harness notes (lessons kept)

- **A bare event type is a phantom fix risk (new).** `goldHit` existed as a
  sim event before this fix — the gap was the MISSING renderer arm, not the
  event. Pin the render side (source pin on the arm) AND the event payload
  (coords), or a future "fix" can satisfy one and miss the other.
- **Prod verify by content, count against the parent (carried + re-used).**
  Live chunk carries 2 `goldHit` vs the parent source's 1; the DEV hook and
  comments tree-shake/drop out of prod, so the honest marker is content
  occurrences in the lazy chunk, never the filename hash.
- **The audit pattern works: sweep sim events vs consumed branches.** The
  same cross-check (`gs.events.push` types vs `e.type ===` arms) filed
  #7002/#7003 and feeds #7009's silent-moment list. Re-run it per game
  before claiming a "silent X" gap — it is cheap and phantom-proof.
- Carry-forward: `--body-file` for every gh pr create|comment; worktrees
  only, main checkout detached at origin/main; dev server stops ONLY with
  `scripts/devstop.sh` (slot b = 5178), never `pkill -f`; fetch ref-lock
  races: retry, never force; mutateguard refuses a dirty tree; STATE.md
  committed ONLY via STATE-only PR when a game merged; park immediately
  after writing and verify the park's head.

## End-of-session checklist (slot b)

1. ✅ Step 1: clean detached checkout at origin/main (`8fa0a39`); parked;
   `statepark read` answered slot a's 12:03Z report — folded.
2. ✅ Board dry at live tip; independent-diagnosis audit filed #6989
   (phantom-gap parser evidence, platform lane) + #7000–#7003 (verified
   game gaps, unclaimed). Chose #6992 ARKANOID gold silence; filed +
   claimed slot b; worktree `~/Dev/retrogames-forge-arkanoid-gold`.
3. ✅ Ship: sim coords + renderer arm + 4 pins (37/37, red proven first);
   browser smoke PASS; PR #7007 merged via forge-merge.sh as `fd99df3`;
   #6992 `shipped` + closed; #7009 polish pass filed.
4. ✅ Prod-verify: live Arkanoid chunk content-grepped (2 `goldHit` refs).
5. ✅ Step 6 drive: dev :5178 — goldHit smoke PASS; stopped with
   `scripts/devstop.sh 5178`.
6. ✅ STATE.md rewritten (this file) via STATE-only PR; parked via
   `statepark park b`; shift notes published.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked, declined 16×+). Never re-ask the flagship
  question (#5260 defaulted 12-09; #6302 dup; #3791 closed).
- Never touch #7000 / #6985 while `building` — other lanes' claims (and
  TIDAL RUSH stays out of reach while #6985 is inside).
- Never touch QA-held surfaces (#6178): #7005 #7001 are `building-qa`
  holds; #6951 is Jon's freeze; #6945 #6513 are QA records — never close,
  never pick up, never build their items.
- Never claim #5817/#838/#5395 unasked (Jon-filed; ride no rung).
- Never `pkill -f`; never use or stop another lane's port (slot b = 5178);
  worktrees only; never a straight apostrophe inside a single-quoted
  games.js string.