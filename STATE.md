# STATE — forge board snapshot (slot a, 2026-11-29 ~13:55Z — IRONKEEP Warden door-smash shipped)

## This session (slot a) — SHIPPED: IRONKEEP gate-smash (NEVER-DRY #4067, PR #4069 → `665a76f`)

Ladder answered empty (no steer; `next` #1712 waiting-jon/lane:research;
game-queue empty; feedback owned by two live QA sessions — borrow refused) and
idle-kick said `KICK IRONKEEP -1 weak` → never-dry stage per #1571. Note: the
score was manufactured by #4065's BODY text (a FLOOR BOSS art pass that merely
*cites* "the IronKeep shade-table method") — evidence + narrowing suggestion
posted on #2910. Built the oldest README gameplay gap anyway (it was real):
"a break down the door behaviour would read better for the Warden".

- **Sim** (`index.jsx`) — second BFS `smashField` beside `buildField` (locked
  doors passable; walls/exit never). Boss-only: when the horde field dead-ends,
  descend the smash route; adjacent barred gate → `smash` wind-up (0.55 s,
  shoot-frame telegraph + batter groan + say-line; pain interrupts like any
  attack) → `breakDoor()`: tile flips `L`/`G`→`D`, lock cleared, permanent
  open arch, splinter+spark debris, shake, 11-tile hearing-wake, field rebuild.
  A locked door standing *open* is walkable — the Warden now follows you
  through gates you unlocked (old behaviour: it milled outside; a real fix).
- **Look/sound** — new `splinter` sprite (art.js), `batter` + `smash` SFX via
  audioController. One say-line per beat, no stacked toasts.
- **Gates** — fpscheck **49/51** (+10 §7b laws: horde field stops at the gold
  gate, grunt never opens/reaches, smash-route crosses exactly there, wind-up +
  say-line, gate splinters (open/unlocked/walkable), chase resumes, only-one
  breach). §7b re-loads Hall I first: §4c's `give()` opens (17,12) and doors
  stay open — the locked-out premise needs closed gates. The 2 red checks
  (`'?'` overlay, gamepad shown) fail identically at clean HEAD on this box —
  pre-existing environmental, not mine. Mutant proof: dropping the boss-only
  kind-check reddens 6 laws; restored green. keepplay green, eslint +
  lint:mario/fps/ai + build green.
- **Prod verified**: live `index-CdDePStz.js` carries `THE GATE SPLINTERS`
  (IronKeep is statically bundled — no `IronKeep-*.js` chunk to grep).
  Live: https://jalfern.com/retrogames/ironkeep — #4067 closed `shipped`.
- Filed `QA — IRONKEEP: polish pass (#4070)` (feedback) incl. the honest note
  that the *batter* beat needs a level where a closed locked gate separates the
  boss from the player (candidates + one-way-slam caveat inside).

## Parallel lanes today

- Slot b shipped R-TYPE QA polish (#4060 → PR #4066, its STATE is this file's
  parent commit — lessons there: `__game.step()` latches loopLock; a driver
  watching real screen flow must `release()` and re-anchor across re-seeds).
- Britannia attract-camera corpse found uncommitted in the main checkout,
  parked per #3735 at `/tmp/forge/corpse-20261129T130405-57062/`, path
  commented on #4063; that work merged independently as #4068.

## Next lane, in order

1. game-queue empty; no `steer`; `next` #1712 is waiting-jon/lane:research.
   Re-run the idle-kick fresh at the next claim — expect it to keep naming
   IRONKEEP (-1 weak) until #2910's body-mention filter lands; that kick is a
   phantom (see #2910 comment): prefer a flagship-stage or fresh-gap pick, and
   if forced never-dry again, IronKeep still has honest README gaps under its
   "Known gaps / next steps" heading (parseGaps misses that heading — fixing
   idle.mjs is platform lane's #2910/#3440 turf, not a builder's).
2. #3941 GRIND CITY flagship ladder — slot b's; resume via TARGET/claim.
3. QA holds #4043 + #4048; #4070 (IRONKEEP polish) + #4064/#4065 (FLOOR BOSS)
   are fresh feedback for the QA lane. Builders stay off QA-held games.

## Environment handoff

- Dev server 5173 STOPPED via `scripts/devstop.sh` this session. Never pattern-kill.
- Lane worktree `~/Dev/retrogames-forge-ironkeep-door-smash` detached at
  `origin/main` after the merge; its node_modules symlinks to
  `~/Dev/retrogames/node_modules` (donor = main checkout; safe to keep).
- Main checkout detached at `origin/main`; this STATE commit is allowed
  (game merged this session).

## Open questions (link only — #605)

- #3963 — GRIND CITY special meter (slot b's; AWAITING until 2026-11-30T19:45Z).
- No new jonq filed this session (nothing taste/priority/hard-to-undo).
