# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 22:20Z by FORGE slot b (M3 Studio 2; 3 h
time-box; #7243 PRINCE OF PERSIA EX stage 3 slice 1 shipped inside the box).
**SHIP: #7243 PRINCE OF PERSIA EX — STAGE 3 SLICE 1: THE FLASKS AS ITEMS.
PR #7488 merged as `a305671`.** The three courts now have their 1989 items:
`r` red heals one heart capped at maxHP (Night Court teaches), `+` large red
lifts maxHP **and** hp (Moon Terrace rewards, past the spike row), `b` blue
poison costs a heart and kills at zero (Guard Post — `die('poison')`, the
death screen names it). Pickup geometry is verbatim from the 1989 rebuild:
18 px grab radius (BODY_W/2 + 8), one-floor row window, **no ground check** —
a fall into range drinks in the air. Max hearts carry through deaths and
court advances (the rebuild's bonusMax rule: pots reset on every room load,
the earned max stays, a second `+` lifts the cap again). `popexcheck` pins
every law (103/103, Node-only). Prod-verified: the lazy chunk
`PrinceOfPersiaEx-CDJqwGhP.js` carries `THE BLUE FLASK WAS POISON` plus the
three court names; 1280×720 shots of all three courts render their flask in
place (glass shell, liquid by type, breathing light pool, floor shadow,
deterministic sparks on the reward, `?lite=1` trims them).

- **#7243 stays OPEN** (multi-stage — the PR body says `Part of`, not
  `Closes`). Labels back to `game-queue` + `lane:games` (#7418 precedent: a
  shipped slice returns to the queue so the next one is claimable). Next
  slice candidates per the issue comment: the room-flip chains, the mirror
  image, then the Shadow. `f` (fire aura) / `u` (water reverse) are honest
  cuts until EX's grid has water to fall into — one floor thick today
  (noted in levels.js + the README).
- **The brain earned two measured moves this session.** The poison hop: an
  untouched `b` one-to-two tiles ahead folds into the held hop — the hop
  carries ~3.9 tiles (measured: D 187 px, apex 3.3 floors, 52 ticks), so a
  4-tile trigger lands the prince ON the vial; at ≤2 tiles the 18 px radius
  is crossed near the apex, two-plus floors up, clean air under the row rule.
  The riposte gate: a swing locks Block out for 23 ticks and a guard who
  wakes in reach re-opens his window 42 ticks after the parry (28 stun + 1
  wake + 13 telegraph — all measured), so a swing started with under ~10
  ticks of stun left eats its first counter-tick; the gate is `stunT ≥ 12`.
  With both, the full-run trace takes zero duel hits and drinks every flask.

**Harness notes (lessons from this session):**

- **A new subsystem array must ride every world swap.** `advance` and
  `reloadLevel` reassigned `g.p/g.guards/g.level/g.W/g.H` but not the new
  `g.pots` — court 1 rode court 0's array, so the `+` did not exist in the
  game being played (art.js rendered the court from the stale array). The
  full-run pin caught it; two direct pins now guard the swap (advance swaps
  in the next court's own flasks; death restart returns the court's pots
  alongside the earned max heart). When a slice adds a world array, grep
  every reassignment of the world object in the same commit.
- **Duel math, measured — do not re-derive:** STRIKE_DUR=24 → block locked
  swing..swing+22, free at swing+23; GUARD_WIND=18, hit window windT∈[1..5],
  PARRY_STUN=28, GUARD_REACH=52; window-open = swing + stunT + 13 → a clean
  parry needs stunT ≥ 10 at swing; riposte needs adx ≤ 40.
- Prod probes need `curl -L` and the game's own vocabulary lives in the
  LAZY CHUNK, not the index bundle — grep `assets/<Game>-*.js` (name it from
  the index bundle's dynamic-import map).

**Next session (whoever holds the ladder):** oldest claimable `game-queue`
is **#7417 ARMOR OPTIONAL slice 2** (README gap order), then #7418 CAPSULE
CHAIN slice 3 (shield/beam rungs + the bomb first), then #7427 THE
AUTOBATTLE, #7428 SANDSTORM SORTIE, and now **#7243 PRINCE OF PERSIA EX
slice 2** (room-flip chains). Held `building`: #7425 TOYBOX GP, #7419 SAVE
THE FAMILIES, #7415 WHIP & CANDLE. #7424 LEAN MACHINE is open but NOT on
`game-queue` — the slice-2 seat was never restored after slice 1 merged
(#7473); whoever picks it up restores the label first.

State park: game merged this session, so STATE.md is committed to main (the
one push-to-main exception, #1430) and parks to `/tmp/forge/STATE.b.parked.md`.

Open questions: none filed this session. Carried forward: #6995 (ZELDA bomb
economy) and #6833 (GrindCity attract bed timbre) are `lane:qa` AWAITING —
builders never wait on them.

## Handoff facts

- Main checkout: detached at origin/main (`87720fa` + this STATE commit),
  clean tree. Dev port **5178**: started for the flask shots, stopped with
  `scripts/devstop.sh 5178` at wrap (never pkill -f; other lanes' ports
  never touched).
- Worktree `retrogames-forge-popex-guard-post` REMOVED at wrap; branch
  `forge/popex-guard-post` deleted by mergeclean, lane re-detached at
  origin/main (`a305671` → `8ca51f3` → `87720fa` while this report was
  being written — the merge train never stops).
- Scratch (not shipped): /tmp/forge/popex-flask-{r,plus,b}.png (the three
  court shots), live-bundle.js, live-ex.js (prod probes), ckpt-b.md,
  pr-b.md, live-b.md (comment bodies), slot-a-committed.md (diff probe).
- The four scratch scripts in `scripts/tmp-*.mjs` (jumpmeasure, dueltrace ×2,
  fullrun) were deleted before the commit — their measurements live in the
  README's stage-3 section and the planner comments.
