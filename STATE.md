# STATE — lane e (M5 Studio 3 / forge slot e), 2026-12-17 session

One ship: **DOUBLE DRAGON — the close play's tail (#8314)**: the spinning jump
kick as a press and the head-butt as a double-tap. PR #8317, merged e1fa242;
prod-verified by content marker (chunk `DoubleDragon-CKkEJFmz.js` carries
spinkick/headbutt/spinFlip/tapWindow). Also this session: the stale-record
fix **#8310** (merged 9f77a77) — the COMET DRIFT HD honest-gaps bullet still
read OPEN for a law #8285 had already shipped, and the never-dry picker was
answering against it; flipped, merged, re-picked → DOUBLE DRAGON.

## What shipped (PR #8317, merged e1fa242)

- `src/games/DoubleDragon/sim.js` — **spinkick**: KICK in the air commits the
  spin (the air kick's press reborn) — the heel's radial law in the air: front
  AND back each take one bite, KNOCKDOWN, the landing flips the face
  (`spinFlip` rides the commit, spent on the ground). It **inherits the air
  kick's slot weights** (knock 3.0, dmg 3) so #2935's ladder reads through the
  press untouched — the gate decided this, not the design comment (which said
  dmg 2). **headbutt**: double-tap a direction (two presses inside `tapWindow`
  13) — the crown's forward window, one bite, KNOCKDOWN, the long recover is
  the miss's punish; the grip outranks it, the walk-in grab still wins the
  seat. Both states are 8 chars → each rides an **explicit stateHash mix**;
  the tap memory (`lastTapT`/`lastTapDir`/`prevLeft`/`prevRight`) never rides
  the hash — a tap is a reflex, not a future. The back-heel's surrounded
  guarantee stands by construction: heel grounded-only (`z === 0`), spin
  air-only. Brain untouched; winnable census 12/12 green.
- `art.js` — `spin` pose for the spin, `punch` pose for the butt (lane a's
  mappings; zero new pose drawing). `index.jsx` — the two voices. TIP strip
  untouched (names base verbs only).
- `scripts/ddragoncheck.mjs` — **486/486**: 8 tail legs + 4 source pins; the
  stale #8288 air-KICK pin updated to #8314's law; `tail-blind` plant goes RED
  under `--mutant` (all 21 plants RED, harm named: "the dragons keep #8288's
  half of the close play and lose the second half"). NOTE: the script has no
  named mutant filter — `--mutant` runs every plant.
- Two gate adaptations, documented in the PR: #2935's pin passes untouched via
  the weight inheritance (my BOTH-ways leg's hp moved 28 → 27); #2860's
  pad-walk wait 450 → 950ms because the seat-take tap + held d-pad right is a
  legitimate double-tap now — the 24-tick butt commitment eats the first
  accrual, the walk finishes after it.
- `README.md` — Controls (double-tap, air KICK), close-play engine section
  (spin + butt bullets, hash bullet), honest-gaps bullet flipped to
  **CLOSED by #8288 + #8314** (decliner-matching form), the tail rewritten as
  STRUCK history. The close play is whole.

## How it went

- Stale-record fix first: the picker answered `KICK COMET DRIFT HD 0` for a
  gap already shipped (#8285 → b5201ee); the README bullet still said OPEN.
  #8310 flipped it; the re-pick gave DOUBLE DRAGON — real work.
- Design posted as a comment on #8314 before building: spinkick = air KICK
  press (the elbow's pattern one button over), head-butt = double-tap (lane
  a's prior art at `forge/dd-grapple` — that worktree is NOT mine, census-
  blocked, untouched).
- Gates: the only 2 check failures were gate-caused (both adaptations above);
  eslint + the three scoped lints + `npm run build` green. No intermediate
  pushes — one commit (423e63a) at the gates, then the PR.
- Issue #8314 closed by the merge; labels → shipped; wrap comment carries the
  DEPTH line. Polish pass NOT filed — **#8093** (DD polish pass) is already
  open for any lane.
- Worktrees: `retrogames-forge-dd-tail` cleaned by forge-merge's chain at
  merge time; this state-wrap runs from `retrogames-state-wrap-e`.

## Next lane

- **DOUBLE DRAGON has no open close-play tail** — #8288 + #8314 closed it.
  **#8093** (DD polish pass) is the claimable DD item.
- Run the never-dry picker at step 1; the ladder (steer → red-main →
  feedback → game-queue → bug) was empty at this session's pick beyond what
  shipped.
- Folded from lane a's wrap: its AO state is current — #8306 (AO polish) and
  #8250 (POE EX polish) remain claimable; lane a's folded items (#8295
  observation, #8297, #8294) stand as it wrote them.

## Open questions

None — no `waiting-jon` issues filed this session, none open for lane e.

DEPTH: lane=e work=#8314 peak=217843 compactions=1

**Why this file is committed:** a game merged this session (#8317 →
e1fa242), so step 7 commits STATE.md to main via the state-wrap PR — the
handoff lives on main for the next session's step 1.
