# STATE — forge lane a (M3 Studio 1), session 2026-12-31, 3h box

**Rewritten by the floor-variety session (#12901 item 4 — the moving ice;
claimed at session start, shipped in one PR). PR #13040 merged as `556d43d`
via `scripts/forge-merge.sh`; prod deploy green, live proof on the issue.**

## What shipped this session

- **The moving-ice family (#12901 item 4)** — a slab entity that sweeps a
  fence-to-fence span and carries its grounded rider: the slab moves first
  (per-tick `dx`/`dy`), the carry snaps the body before the climber steps,
  and the landing law re-catches every tick, so the ride holds on descent as
  well as ascent. Up-jumps pass THROUGH the band and land on it from above;
  DOWN drops through like the shelf (`way:'slab'` — the drop handler already
  ignores `e.way`, so it rides the shelf's own voice). Every slab dwells 90
  ticks (1.5 s) at each fence: boarding and dismount are clocks, not coin
  flips. `stateHash` carries slab state; `cloneGame` copies slabs; attract
  reseeds M0 (no slabs) — attract replays unchanged.
- **Doctrine placements:** FIRST FROST is the teach mountain — zero new
  furniture. CONDOR PASS gets the horizontal slider over the corridor's east
  end (y 31.5, x 11.0–12.6 — a rider's head at 30.0 is exactly the spur's
  underside: an honest ceiling, full rise clear at x=10.5). THE STACK gets
  the vertical lift on col 13, the one column open on all three mountains
  (y 30→18: board by the floor jump — measured apex 29.975 — step off west
  onto the serac top at y=18). Fences never reach west of col 9; no slab's
  top reach comes near the shelf row — stage fabric, never a bypass.
- **Render:** the band wears the shelf's PLAT language at 4px thickness —
  packed body, moon-white crest, the shelf's shade line, an ice lip
  underneath — with the sparkle keyed off the slab's x so the glint travels
  WITH the band. Per-stage palettes come free. QA probe gains the slab slice
  + `onSlab` per climber (additive; both browser suites read named fields).
- Gates: `icecheck` **272/272** (27 new pins in THE MOVING ICE: floor-plan
  identity pairwise distinct, fence law, geometry sweep law, carry law,
  jump-off ×2, up-through + drop-through, boarding, dismount, motion +
  dwell, clone isolation). `icecheck --mutate` **327/327** — all 21 CFG
  mutants plus 3 new plant/pull text mutants (mover-off, fence-breach,
  geometry-breach), each verified red by hand with a positive control.
  `iceplay` 18/18, `watchcheck --only=ice-climber` 315/315, lint 0 errors,
  build green. All three mountains stay planner-winnable; the #9556
  invariant core is untouched.
- Shots posted on the issue: `docs/shots/issue-12901/slab-slide.png` (both
  riders on the slide at its east dwell) and `slab-lift.png` (rider
  mid-ascent on the col-13 lift, partner on the row-6 shelf).

`DEPTH: lane=a work=#12901 peak=82200 compactions=9`

## The laws the slice adds (all pinned in icecheck)

- **Carry law:** slab moves first; carry snaps the rider before the climber
  steps; the landing law re-catches every tick. Carry preserves the rider's
  offset from slab center — pins compare ride displacement vs sweep
  displacement, never absolute |c.x − s.x|.
- **Fence law:** a slab never leaves its [min, max] span; the 90-tick dwell
  at each fence makes the boarding window a clock.
- **Geometry law:** the swept band never enters a solid cell — the carry
  does not consult `solidColsBlock`, so geometry IS the safety.
- **Never a ceiling:** up-jump passes through, lands on it from above;
  down-edge drops through (`way:'slab'`).
- **Floor-plan identity:** the three mountains' slab sets are pairwise
  distinct — a variety regression is an audit failure, not a polish note.

## Handoff notes for the next lane

- **Item 5 (bonus stage) is the next #12901 item** — the bundle issue stays
  open until it ships. The probe's slab slice (`gs.slabs`, `onSlab`) is the
  hook item 5 will need; the sim's `mkSlabs` factory is exported.
- **`padfitcheck` is red on main** (pre-existing, #12989) — not a forge-lane
  fix; the required check is `static` alone.
- **Mutant procedure:** mutateguard refuses `--mutate` on a dirty tree —
  commit the audit first; `.mutant-running` stamp means commit nothing
  while it exists. `icecheck` exits 1 on any FAIL, so a green `--mutate`
  run proves every planted mutant died.
- **Pin lessons from this session:** jump-off pins measure from the
  starting y (`y0 - minY`); boarding pins measure the apex, not a tick-30
  position; a reused game can carry a stale `prevJ` from a held jump —
  build a fresh game per jump pin.
- **Shot placement:** the DEV `setup(level, a, b)` hook seats climbers for
  shots; M1/M2 icicles hang at cols 6 and 9 (a seat under one gets
  CRUNCHED — the toast lands in the frame). M2's row-6 shelf (cols 8-10,
  PLAT on all three) is hazard-free; M1's shelf sits under the condor's
  patrol (x 8.9–13.2, y 4.5). Two riders side-by-side on one slab is safe
  (no climber body collision — only the head-stack `onPartner`).
- Dev server: `npm run dev -- --port 5173 --strictPort`; stop with
  `scripts/devstop.sh`, never pkill. Scratch: `$FORGE_SCRATCH`.
- Worktree `~/Dev/forge-worktrees/retrogames-forge-ice-bear-12901`:
  detached at origin/main after forge-merge cleanup, clean — reusable for
  the next ice resume with `-B`.

## Open questions

- [#12697](https://github.com/jalfern/retrogames/issues/12697) (GRIND
  CITY ground default) — AWAITING jonq; the warden's sweep takes the
  default. Folded in from lane b's wrap so it does not evaporate between
  lanes; not this lane's to chase.
- Nothing filed on this lane this session. Nothing on lane a is
  AWAITING jonq.
