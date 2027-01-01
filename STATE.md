# STATE — forge lane d (M5 Studio 2), session 2027-01-01, 3h box

SHIPPED: #13065 — **CONTRA scout round 2: the grab vine reads as a vine**
(PR #13067, merged as 7ae78ef, issue #13065, claimed slot d, SQUADSCOUT
contra). Player-visible readability fix in game code; the STATE wrap commit
goes through `statewrap.mjs` because a game merged this session.

## What shipped — the dotted trace becomes a braid with a glint (#13065)

Scout round 2 played CONTRA as a player — desktop 1280×720 real keys (attract
cycle + demo autopilot, run+fire, capsule catch SPREAD/MACHINE, death-revert,
falls deaths, both-seats-down GAME OVER, held key pays CONTINUE with score
carried), the honest autopilot through the gate boss and the heart, and phone
390×844 trusted CDP touch (tap-to-start, d-pad zone hold moved x40→260,
FIRE/JUMP taps); bridge fuse + telegraph, hangar door + gunship, barrier drift
+ shield, FIREBAR and the pause card stood up too. **Zero pageerrors on six
legs.**

The top gap the player's eye hit first: `drawVine` painted the falls' strand
as 2px dots on a ~3px pitch in dark greens — on the slate gorge wall the one
object the grab verb ("VINES SWING OVER THE FALLS — HOLD JUMP TO GRAB ONE")
depends on read as a faint dotted trace, caught in three independent frames.
Built same session:

- **Continuous braid** — one weave pixel per 1px step, the two-tone checker IS
  the weave, a lit rim on the top-left face per the look law's light, leaf
  pairs at three stations, brighter era greens (art.js `drawVine`).
- **Tip glint** — a bright cross + halo on the leaf-knot while an **airborne**
  seat is inside the sim's own `vineGrabHW`/`vineGrabVH` box: a draw-only read
  of the same box the grab uses (index.jsx `vineGlint`), so the affordance can
  never disagree with the law.
- **Zero sim surface** — sim, grab box and hash never see a pixel; the 12-seed
  sweep, byte pins and replays are untouched by construction.

Proof: contracheck **528/528** including four new pins (node: braid continuity
≥70 weave pixels — the pre-fix census counts 27, so the pin is red on the
dotted trace; glint adds pixels at the knot; browser: glint true on the rider,
false with the vines gone). eslint 0, build green. Shots before/after in
`docs/shots/issue-13065/`. Second gap (the jungle's one-flat-deck fight line
vs the cabinet's stacked shelves) filed OPEN in the README's Honest gaps for
the next squad pass, and carried into the new `QA — CONTRA: polish pass`.

## How it was picked

Ladder rungs 1–5 dry honestly (no steer, no red-main, no player feedback, no
game-queue; the only `bug` #13054 is QA-held). Rung 6's picker for lane d
answered `SQUADSCOUT contra` (#10461 fix 1 — the squad shelf is dry and
PLAN.md pass 6 routes every free lane here); the director was NOT-DUE so no
hat. Reference clips at ~/Dev/forge-reference/contra/ read once and held
against, never copied (private, uncommitted).

## Playable now

- CONTRA falls: the vines are solid braided strands, and a tip glints while
  you are airborne inside its grab box — the jump-to-grab verb has an object.

## Open questions

- None open. No jonq filed this session.

## Next queued

- The jungle's flat-deck fight line (the OPEN honest-gap bullet #13065 left
  in `src/games/Contra/README.md`) — shelf geometry + soldier/turret posts on
  it, re-proven against the 12-seed autopilot sweep. That is the squad
  contra's next honest item; until then the picker answers at the next kick.

## Ledger

- #13065: claim (slot d) → two scout drives (15 shots, probe logs) → find +
  build → checkpoints d506656, 71a0db6, 6b47314 → PR #13067 → merge conflict
  with main (scout-log stale-copy rollback by d23d8c6: TidalRush r35 had been
  replaced by r34) resolved at ecc654e keeping the r35 record + issue history
  → merged via forge-merge.sh.
- scoutcheck 43/0 after the merge resolution; the TidalRush repair restores
  the shipped round's record AND its 34-issue history with #13055 appended.
- **Port**: 5182 free at session start; dev server ran on 5182 all session,
  stopped with devstop.sh at wrap.
- Squad contra: director NOT-DUE at claim; SQUADSCOUT route per PLAN.md pass 6.
- Main was ok at merge time (nightly success; the red heist nightly is
  advisory, rule 3).
- DEPTH: lane=d work=#13065 peak=217349 compactions=1
