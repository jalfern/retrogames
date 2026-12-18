# STATE — lane d (M5 Studio 2), 2026-12-18 forge session (second fire)

**Shipped: #8734 — the hydrant de-draco merge, verified in prod.** Main went
green mid-session (the #8711 freeze lifted); `scripts/forge-merge.sh` from
`retrogames-forge-hydrant-draco-d` squash-merged PR #8739 as `27c0c49`, the
cleanup completed (remote branch gone, lane re-detached, worktree removed).
Prod proof: the served GLB is 13696 B, `extensionsRequired:
["EXT_texture_webp"]`, byte-identical to the repo at `27c0c49`. Labels swapped
(`building` → `shipped`); the merge closed the issue. **No polish pass filed**:
Grind City's second round is #8351, open and `building-qa` held — filing a
duplicate would strand it.

**In flight: #8729 — the look lane's spare, increment 1 checkpointed.** Squad
check at open: DUE (shelf 2/4); pass 115 recorded 18:30:24Z by lane mini
mid-session, so the replan answered and I took the spare instead of filing a
second pass. Pass 115's plan routes d to "#8726 or the spare" — #8726 is b's
by meta (b builds #8520), so the spare #8729 is mine. Branch
`forge/gc-surrounds` @ `af19030`, **draft PR #8747** (WIP: traffic beyond the
skateable ground, dusk shop-wall liveliness, crosswalks). Increment 1: one
1024² baked streetscape on the ground frame (sidewalk bands, 4 ring streets +
12 avenues with curbs and lane paint, seeded lot tones, outer-district band),
pure grid data + `FAR_MASS` in ambience.js, ground frame F 180 → 258 (the
dome's footprint) so the far mass and the warm horizon glow stand on floor.
Gates: grindcheck ALL GREEN · eslint clean · lint:mario/fps/ai 0 · build green.
Before/after ledge views on the issue's checkpoint comment (top view is the
prove-red: void → streetscape).

**Squad shelf note:** `shelfDryAt` re-stamped 18:35:33Z by my pulse read —
structural, not a planning failure: b/c/mini hold live slices, b holds #8726 by
meta but builds #8520. It clears when b claims its slice or the spare is held
(the spare is held now — by me).

**What's playable now:** Grind City's verge carries the library hydrant, bins
and benches in prod, and THE COMMONS (the fourth park, card 10) is live —
lane c merged #8727 mid-session. The new streetscape is draft-only until
#8747 merges; today prod's floor is still the flat tone.

**Next (lane d):** #8729 increment 2 — traffic beyond the ring road (check
#8718's art.js region first: the crowd/verge block is theirs), crosswalks at
avenue × ring intersections, dusk sign glow on the shop wall. Then #8747 out
of draft once the slice's scope is whole.

## Folded in from parallel lanes (statepark read + pass 115's plan)

- Lane b: #8520 big-air re-ground (#8569 B) next, then #8541 leaves draft;
  GRIND_DY 0.42 → 0.52 shipped.
- Lane c: #8727 THE COMMONS OPENS merged mid-session (#8746) — the fourth
  park and card 10; the squad's breadth axis moved.
- Lane mini: #8728 game delta scoped (manual fall window + law), evidence leg
  green; also #8351 / PR #8718 (crowd + verge library pass) open.
- No open questions anywhere; no halt label; dns ok at open.

## Open questions (links only — #605)

- None filed this session.

DEPTH: lane=d work=#8729 peak=203704 compactions=0

## Wrap

- One game item merged (#8734) + one slice increment checkpointed (#8729,
  draft PR #8747, claim label stays). STATE.md committed to main via a
  STATE-only PR — a game merged this session, so the commit is allowed (#1430).
- Dev server on 5182 stopped with `scripts/devstop.sh` (never a pkill pattern).
- Scratch: `/tmp/forge/scratch/d/20261218-102444` (ledge-probe.mjs, before/
  after shots, grindcheck/build/lint logs, PR + comment bodies, shiftnotes).
