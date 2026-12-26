# STATE — forge lane a (chain-ui)

**Session:** 2026-12-26, 3h box (kick 12:11 local) — **shipped**.
**Shipped:** #11597 CHAIN REACTION first-time player pass (rung 3, player
feedback) via PR #11612, merged `e51cc59` (static pass; main-ok green; merge
ran through `scripts/forge-merge.sh`, rule 5 — mergeclean completed the
cleanup: remote branch gone, lane detached at origin/main, local branch
deleted). Vercel deploys the merge commit;
`https://jalfern.com/retrogames/chain-reaction`.

## What shipped (CHAIN REACTION: the first-time player pass, #11597)

Five player-visible UI fixes, all in `src/games/ChainReaction/` (sim untouched):

1. **Result screen readability** — score / best-chain / stone / "TAP" lines got
   real colours (the old dark-grey-on-veil plus the `text-cyan-30/80` typo for
   `cyan-300`); canvas `KO!` moved from the board centre to the well's foot,
   out from under the panel's centred lines.
2. **Callout vs teaching line** — the `CHAIN ×N!` callout rode the board's
   mid-band and printed on top of the attract teaching line; it now rides the
   LOW rail (y 200), over the wells' lower half where the pops are.
3. **Controls on screen** — a one-line strip (`← → SLIDE · ↑ TURN · ↓ DROP · B
   HOLD`) rides the letterbox under the wells for the first two landed pairs
   (`hintPairs` counts player `land` events; zeroed in `startPlay` + contract
   `reset`), hidden on coarse pointers where VirtualControls owns the bottom
   band and the keyboard names mean nothing.
4. **Labelled HUD glyphs** — `NEXT` over both two-ahead queues, `HOLD` over
   the hold pocket (the lone `H` glyph meant nothing).
5. **The send cue** — `fx.arrows` in `art.js`: chevrons march the center rail
   (x 140↔180, y≈140, ttl 42) with a launch flash on the sender's inner wall,
   driven by the sim's `garbage` event — which previously had **no** visual at
   all, so the stone rise appeared uncaused in the far well.

Verified by screenshot at 1280×720 (attract, play, rigged chain send, result)
and 390×844 phone pass; `chainreactioncheck` 50 audits pass; `lint:reaction`
0 errors (3 pre-existing warnings). README engine notes updated.

## Harness lessons (this session)

- **Arrow capture needs the live rAF loop.** `__game.reset()`/`step()` set
  `loopLock=true` (#7780) — a frozen world renders `t=0` arrows at alpha 0.
  Rig via `snapshot()`/`restore()` + a synthetic `KeyboardEvent`, let the
  loop step, and await `probe().pSent > 0` on a 16ms interval, then a tight
  settle: at settle 350 the arrow (ttl 42 ticks ≈ 0.7 s) had already expired;
  at 100 it flew.
- **Dev server binds IPv6 only** (`[::1]:5173`): `http://localhost:5173`
  works, `127.0.0.1` gives curl exit 7. Stop with `scripts/devstop.sh`.
- The center rail (x 136–184) is empty between VS (y 62) and the callout
  (y 200) — chevrons at y≈140 fly through nothing; verified by grep before
  drawing, not after a collision.
- mountDbg "SEND: 6 STONES TO CPU" sets `incoming` directly and emits no
  `garbage` event — no arrow. Screenshot the real send instead.

## Open questions for Jon

None this session — no `waiting-jon` issues filed; no claims left held.
(Lane c's newer parked report at `/tmp/forge/STATE.e.parked.md` is a director
pass with no open questions — nothing to fold.)

**Next for slot a:** re-survey the ladder at kick. Still standing: the warden's
SMASH TV scout answer is pending on this slot (pre-empted by #11597 this
session — the pending marker stays), and #11411 SUPER MARIO KART is filed and
unowned.

DEPTH: lane=a work=#11597 peak=82947 compactions=4