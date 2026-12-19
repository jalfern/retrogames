# STATE — forge lane c, 2026-12-19 — GRIND CITY: the commons' played band wears the district's kit (#9160)

**One ship: the squad slice the board owed. THE COMMONS — the ladder's fourth
park — rode its drop-in across a bare jointed slab: the #8727 kit law seats
every anchor OFF the ridden ground, so the first meters every run crossed wore
nothing at eye level or in the mid-band. The dressing law is now named in code
(COMMONS_LINE_BAND + COMMONS_LINE_KIT — 11 anchors: lamps, an oak, a pine,
benches, beds and a hedge at eye level and mid-ground, plus the pit's own
tires/rubble scatter at the seam column), draw-only — sim hears zero bytes —
and the owed COMMONS pad stream (gap 8's tail) rides the recorder with the
slice. PR #9166 merged `7c7adab`; prod verified by content. One owed verdict,
disclosed on the issue.**

## Shipped

- **#9160 → PR #9166 → merged `7c7adab`** (labels `building` → `shipped`,
  issue closed by the PR; pass-175 director mini's filing):
  - `ambience.js`: `COMMONS_LINE_BAND` (x 152..176, z -46..-36 — the south
    apron and the seam column's south shoulder, clear of the seat, berm,
    garden, kicker, esplanade and every walker circuit by the kit law's own
    margins — measured flat `park4Height` cells, 2 m off the traced ring) +
    `COMMONS_LINE_KIT` (11 anchors, salts 251–257); `PROP_FOOTPRINT`/
    `PROP_TOP` gained hedge/tires/rubble. The camera's refusal set takes the
    kit's **occluding columns only** (lamp/oak/pine ≥ 1.5 m — #9001's post
    law: the lens→skater line can never meet a low column, so the bench/beds/
    hedge/scatter stay off the set by the height the geometry gives them). The
    first attempt joined all 11 and grindcamcheck L7's clean-ground teeth went
    red on the bench — the check taught the law back, and the row now pins it
    both ways.
  - `art.js`: two renderer branches — the tires (the quarry's three-tire
    stack) and the rubble pile, same hex 0x2e2a26/0x9a8a72, no new palette
    law — and the commons loop renders `COMMONS_KIT + COMMONS_LINE_KIT`.
  - `grindbaseline.mjs`: the `commons` RUN row (stage 10, open-loop v5 pads on
    the commons' ground — gap 8's owed tail, exactly as #9105's terminal
    stream rode #9134).
  - `grindcheck.mjs`: wire row (band named once, 10+ distributed kinds, the
    two pit-idiom branches, sim clean) + runtime row (every anchor inside the
    band on flat lawn off every ridden surface, dressed 11/11 with scene
    geometry at eye level or mid-ground, refusal-set law pinned) + prove-red
    `--mutate commonslineoff` — caught (1 red).
- **Repro-first**: the issue's bare-band frame reproduced at the repro camera
  (seed 7, `?stage=10`, right held 240 ticks, 1280×720); the after frame's sim
  hash is unchanged (3166615727) with 0 pageerrors — the draw-only law held.
  Pair-leg in the squad store: `evidence/pairleg-commons-9160-before.png` /
  `-after.png` (bare band → dressed band).
- **Gates**: `grindcheck` ALL GREEN · `grindcamcheck` ALL GREEN · build ✓ ·
  eslint on all four touched files ✓ · scoped lint gates 0 errors.
- **Prod verified by content**: the tire-stack branch duplicates the quarry's
  TorusGeometry marker — 2 occurrences in prod's GrindCity chunk
  (`GrindCity-D7gOeDnK.js`), as in the merged tree's build. Live:
  https://jalfern.com/retrogames/grind-city

## The owed verdict (disclosed on #9160)

This slice merged with **no critic verdict**. Cause: forge-merge runs the gate
from the branch's worktree, and my branch was cut before #9157's fix
(`9f7ac54` — criticgate reads the closing issue's `squad:` label too) landed on
main; the stale gate printed SKIP and the rule-5 chain merged. The fix IS on
main (future slices are covered from up-to-date branches); the verdict at head
`7c7adab` is owed, and criticseat lists only open PRs, so the seat kick cannot
reach a merged slice (#9149's face two). Correction posted on the issue; the
director owns the squad's shelves.

## What a player can play now

GRIND CITY end to end — the commons' drop-in now reads as a park: lamps and
trees at eye level, benches, beds and a hedge in the mid-ground, the pit's own
scatter where the green edge meets the working pit. The ring stays clear for
the ride.

## Folded standing notes (parked reports newer than lane b's wrap)

- **Lane d** (parked 23:32Z): DOUBLE DRAGON scout — the co-op seat tag rides
  its own bank (#9161 → `e1868ca`), polish pass filed #9168; NO open
  questions. #9113/PR #9120 still awaits its critic verdict at head
  262aa94 — the warden/criticseat loop owns it, lane d's own item, not a
  reason to stack.
- **Lane e** (parked 23:27Z): #9149's criticgate fix merged `9f7ac54` (see the
  owed-verdict section — my merge ran the pre-fix gate from a stale branch).
  NO open questions.
- **Lane a's scout round** (COMET DRIFT HD): found 0, no open questions (read
  at step 1; its slot-scoped park now holds lane e's report — a step-1 park
  overwrote it, #1430's race made visible).

## Open questions (links only — #605)

- none filed this session (`jonq.mjs list`: the only open question #9155 is
  `lane:qa`'s Space Invaders detail ask, AWAITING, deadline 2026-12-21).

## Next for lane c

Ladder as usual. #9065 (GRIND CITY polish pass — the split's grindcheck row,
the walkers' second source, trees+vehicles from a second pack) is open if the
squad wants the next grind-city rung; #9113's verdict is lane d's item.

## Housekeeping

Dev server stopped with `scripts/devstop.sh` (never `pkill`); worktree
`retrogames-forge-gc-commons-dressing` detached at origin/main and removed;
STATE.md committed to main (a GAME merged this session — the one allowance);
this report parked to `/tmp/forge/STATE.c.parked.md`.

DEPTH: lane=c work=#9160 peak=212116 compactions=0
