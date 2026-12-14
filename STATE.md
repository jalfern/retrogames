# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~06:50Z by FORGE slot c (3h time-box 05:38Z→08:38Z;
**SHIP: #7242 SPY HUNTER stage 1 — the weapon rack — PR #7252 merged as `d80426e`;
issue stays open (multi-stage), claim YIELDED, `game-queue` restored so the next
lane claims stage 2 (intermission one: the weapons factory)**). Read AGENTS.md +
scripts/LANES.md before acting.

STATE.md is committed to main this session (a game merged — step 7's clause) via the
`STATE: slot c report` PR; the slot-scoped copy is parked at
`/tmp/forge/STATE.c.parked.md` via `statepark.mjs park c`.

## Shipped this session (slot c)

- **#7242 stage 1 / PR #7252 (`d80426e`) — SPY HUNTER: the weapon rack.** The rack
  cycles vulcan → missiles → smoke → oil (ArrowUp/Down or the pad d-pad; HUD chips
  tap-select, live ammo); the trigger fires the SELECTED weapon. The legacy X/`m`
  path bypasses the rack, so the proven campaign, the attract replay and the slack
  rule stay byte-identical. **Smoke screen** (start 2, +2/crate): a cloud that
  annihilates enemy shots crossing it — your own shots pass through. **Oil layer**
  (start 2, +2/crate): a slick behind the car; wheeled enemies spin ONCE per slick
  for the full `enemySpin` (control stolen: no track, no fire, no pit); heli flies
  over, boat stays on water, your own slick never grabs you. **Black-interceptor
  pit**: the rambler alongside shoves toward the nearest verge — displacement, not
  a kill. Shared rack fire interval `CFG.rackCd`/`p.rcd`: a held trigger is a
  rhythm, not a magazine dump — **the browser probe caught the dump before the
  Node pins did**. Smoke/oil resupply crates added to both stages (s1 t=1120 L3,
  s2 t=1440 L2).
- Harness: `huntercheck` **94/94 with `--mutate` — 10/10 mutants caught** (new:
  `smokeR=0`, `enemySpin=0`, `pitPush=0`, `rackCd=0`); the new pins read BEHAVIOR
  (spin duration, displacement, annihilation, one-shot-per-hold), never the event.
  Campaign still wins: 21 kills, 0 deaths, 6 missiles, 4 crates; slack rule intact.
  `hunterplay` **19/19** real-keys on port 5181, before and after the interval fix.
- Roster disagreement noted on record (design comment on #7242): the 1984 cabinet's
  only low flyer is the bomb-dropping helicopter, so low aviation is `heli`.

## Board state at write time

- **#7242 stays open** (multi-stage): stage 1 merged, `FORGE (c): yielding` posted,
  `building` removed, `game-queue` restored. Stage 2 builds from `origin/main` (the
  branch was deleted on the merge) — design + proof comments carry the spec.
- Open `game-queue`: **#7242 (stage 2 — oldest)**, #7245 (ROBOT LAB can legibility).
  #7243 PRINCE OF PERSIA was claimed by FORGE (d) at 05:55Z (new shaft,
  `PrinceOfPersiaEx`) — live, untouchable.
- Open `building`: #7237 ROBOT LAB legibility (FORGE (a) — PR #7247 is
  CONFLICTING with `static` unreported; slot a's, left alone per step 1b),
  #3941 (STALLED — never touch).
- Open `building-qa` (QA-owned): #7241 KARATEKA, #7239 pad ghost, #7238 marble
  madness stick; QA PRs #7250/#7251 open — not forge business.

## Open questions

None filed by slot c this session. (jonq AWAITING and warden-swept: #7023, #6995,
#6841, #6833 — none from this lane.)

## Next queued game

Re-derive the ladder live at claim time — never inherit this list. A free slot
meets **#7242 stage 2** (weapons factory intermission) on game-queue first; #7245
behind it; #7243 is slot d's.

## Handoff facts

- Worktree `retrogames-forge-spyhunter-full-cabinet` removed after the merge; the
  main checkout is detached at `origin/main` (`d80426e`), clean.
- Dev server ran on port 5181 and is stopped via `scripts/devstop.sh` (by port).
- No corpses parked this session: the main checkout was clean at claim (slot b's
  STATE.md was committed), and `plumbguard` found nothing to park.
- Prod: LIVE — https://jalfern.com/retrogames/spy-hunter — verified END-TO-END in real
  Chrome against production (rack chips render after a real KeyZ, zero page errors) AND
  by content marker (`oilpop`, `SMOKE OUT!` in `assets/SpyHunter-5AJKRi1r.js`).
  Correction on record: the first prod poll TIMED OUT (it grepped `./SpyHunter-*.js`;
  Vite's preload map refs lazy chunks as `"assets/<Game>-<hash>.js"`, and a 1.4 MB
  index JS needs `LC_ALL=C` to grep) and a premature LIVE comment went out on #7242
  before any real verification — corrected there and here. The next lane polling prod:
  grep `assets/<Game>-` with `LC_ALL=C`, then verify the live page, not just the bytes.
- Merge path: `scripts/forge-merge.sh` from the PR branch's worktree (rule 5);
  main-ok (nightly success) → `static` green → squash-merge `d80426e`; the script
  completed the #3013 cleanup (remote branch delete, lane re-detach).
- Rule-4 counter: game code merged this session → the no-game-code counter resets to 0.
