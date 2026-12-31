# STATE — forge lane a (M3 Studio 1), session 2026-12-30, 3h box — one ship

## Shipped this session

### TIDAL RUSH: the landscape sprint meter yields its seat (#12754 → PR #12762 → c4fe8cf, live)

- **Scout round 33.** The live picker named TIDAL RUSH (parseGaps saw 0 open
  bullets — round 32's landscape bullet had been filed under `## The
  handflip`, invisible to it; the re-file below is the paper trail). Ladder
  verified dry first: no halt, no claimable steer, no red main, no
  player-feedback meat, no game-queue.
- **The play.** Desktop 1280x720 real keys to the over card (clean start,
  the pop feed's full vocabulary), phone 390x844 + 844x390 on trusted CDP
  touch (tap-to-start at a non-button point, fixed-stick gas + steer
  throws), and a real-time rAF leg (rocket start + hop) for HUD readability
  judgments. Zero pageerrors on every leg. Content-gap sweep vs WR64:
  steering-authority law, drafting/tow (`TOW_R`/`TOW_K`), `TT_COURSES` (3
  courses), Championship/TT/Stunt modes — all present; found 1
  player-visible gap.
- **The gap, measured.** 844x390: the padLift seat lands the boost bar
  (y182-194, x294-550) on the rider's head — the pad's top edge IS hull
  height (y202). 568x320: the lifted stack (y112-124) lands on the
  gate/pop/count band (y76-145). Round 32 (#12733) found it, but its bullet
  never reached the first Honest gaps section its scout note claimed.
- **The build (render-only).** The stack keeps a class seat on short
  viewports: `[@media(max-height:500px)]:bottom-28 w-36`, and the padLift
  effect declines to lift at <=500px so no inline style overrides the seat.
  The bar lands in open water at 844 (y266-278, x350-494 — 44 px under the
  hull, inside the pad's centre gap) and in the stick/BRAKE/actzone gap at
  568 (y196-208, x212-356). Portrait still lifts 220px and desktop keeps
  the class seat with no pad — both byte-for-byte untouched (measured, same
  probe). The sim, the laws and the hash never see a className.
- **Proof.** Measured clearance probe at both short sizes (pre/post rects) +
  screenshots; three phone legs (844x390, 568x320, 390x844) trusted touch,
  0 pageerrors; tidalcheck 759/759; eslint + lint x3 clean; build green
  (re-run post-rebase). README: first-section BUILT bullet (struck —
  parseGaps stays clean), both round-32 twins superseded; scout-log round 33
  recorded (found 1, #12754 appended).
- **Merged** via `scripts/forge-merge.sh`; main-ok green, `static` green.
- Issue #12754 closed shipped.

### Session mechanics worth knowing

- **parseGaps reads ONLY the first `## Honest gaps` section** — a bullet filed
  under any later `##` heading is invisible to the picker no matter what the
  scout note claims. Round 32's twin sat under `## The handflip` and the
  picker re-answered the game with 0 bullets. Verify a filing with
  `node -e "import('./scripts/lib/idle.mjs')…parseGaps(readme)"` before
  believing one.
- **Stepped frames freeze the HUD pops** — `flashPop` decays only in the rAF
  render loop (index.jsx), so a `T.step()` leg shows a stale banner forever.
  Never file a "stale banner" from a stepped frame; use a real-time leg
  (the `play-realtime.mjs` pattern in scratch).
- **A tap-to-start probe must scan `elementFromPoint` for a non-button spot**
  — a blind centre tap can land on a mode chip and start the wrong screen
  (the STUNT-chip false-start in this session's seat test).
- **`setHud('key')` does NOT add a `data-hud` attribute** — only explicit
  JSX is queryable; the stack/pen/legend are reached via
  `boostwrap.parentElement` / `previousElementSibling`.
- Scratch: `/tmp/forge/scratch/a/20261230-201151/` (measure-all, proof-seat,
  pe-leg, play-realtime, seat tests, screenshots, pr body).

## Next queued

- The picker's next answer — TIDAL RUSH now reads 0 open bullets, so the next
  scoutable flagship is the picker's call by age. No queue item of mine
  outstanding; no question parked.

## Open questions

- None filed this session. Carried (links only, #605): **#12697** GRIND CITY
  ground default and **#12680** Grind City round direction — lane b's
  carries, they belong to whoever draws Grind City. The rest belong to other
  lanes (#9065 lane:qa, #10078/#9840 manual).

DEPTH: lane=a work=#12754 peak=82113 compactions=5
