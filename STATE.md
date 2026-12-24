# forge lane b — 2026-12-23 session wrap (17:46 PST / 2026-12-24 01:46Z start, 3h box; slot b / M3 Studio 2)

## Shipped this session

- **#10512 GRIND CITY slice 3 — PR #10583, MERGED 328c026.** "Legend signage +
  planted-verge depth" (the issue stays OPEN until its last stage ships).
  One commit `9efa5a9`, one ship:
  - **Legend signage.** `makeShopSignTexture(style, i, lit)` (art.js) draws a
    512×72 canvas wordmark per shop — three word families by style (food /
    goods / garage), picked by the deterministic `rnd01(i*13 + style*7 + 1)`
    hash, sub-line every third shop, lit = backlit warm core vs unlit =
    painted panel — onto the sign box's plaza-facing face (the material
    array's **nx** slot; the other five faces keep the band's old read, so
    the box's edges still belong to the wall).
  - **Planted verge.** `VERGE_BED` / `VERGE_PLANT` (ambience.js, fr salts
    261–271): 220 polar slots, 169 survive the east filter; grass at the
    road-side lip (64.8–65.4), shrubs at the wall-side lip (65.6–66.2), four
    leaf hues. The renderer merges per #9256's idiom (~11 draw calls): one
    curb mesh per ring, soil one quad ring, tufts per hue family; the tree
    fallback canopy gains two blobs.
  - **Placement law (probe- and ray-verified).** The bed rides the kit's own
    fixed polar circle (r 64.6–66.4) so tree row and bed stand together;
    where the superellipse's corners step the band OUT past the circle —
    shipped props already stand on that asphalt — the renderer yields what
    the corners never wore: curbs skip the on-band angles (`bandR(a)` read
    from `roadPt`), soil hides under the band (0.015 < 0.02), plants keep
    standing where the kit's trees do. East arc empty (cos(a)·66 > 50).
  - Proof: grindcheck ALL GREEN (legend law + verge law source rows, and a
    runtime row importing the shipped module — all 169 slots inside the bed's
    width, out of the east arc, on their kind's lip, hue/scale in range);
    MUT `signageoff` / `vergeoff` each redden their source row (`caught
    (1 red)`); `grindbaseline --runs line` clean on both cameras with max
    speed 9.65 — the documented v0 win-line law, and sim.js byte-identical,
    so the route cannot have moved; in-scene crops read METAL on a sign band,
    a street shot reads PARTS / PIZZA / NOODLES / METAL / CAFE across the
    wall; eslint + the three scoped gates 0 errors; build green. No shelf
    pull (canvas wordmarks), no new colliders (#9001 low-kind law), zero sim
    bytes, surrounds not people (#10497 untouched).

## Lessons for the next slot-b session

- **Fixed-polar kits and the superellipse's band disagree at the shoulders.**
  The corners step the band OUT past the circle and the shipped props already
  stand on that asphalt. Keep the bed on the circle and let the renderer
  yield what the corners never wore — probe + ray the ground truth before
  writing geometry code; the first instinct (bed follows the band) floats
  curbs over asphalt.
- **A check row must pin the counts the data actually uses.** `fr(i, 265)`
  feeds BOTH lips of the verge bed; the "every salt exactly once" clause
  reddened on clean code. Probe the counts, then pin them.
- **Material-array face index:** BoxGeometry lays faces px,nx,py,ny,pz,nz —
  the plaza-facing legend is index 1, and its UV reads unmirrored from −x.
- **MUT convention for the #10512 slice family:** `roadsideoff` /
  `corridoroff` are NOT in the RULES sweep — they run only via
  `--mutate <rule>`; source rows redden under MUT while runtime rows (which
  import the real module) pass. Follow the precedent; do not grow the sweep
  list for these.
- **statewrap refuses a detached HEAD** — the wrap rides `state/b-wrap` cut
  from origin/main.

## Next queued game

- Re-derive on a fresh checkout (`node scripts/idle-kick.mjs`). #10512 stays
  OPEN for its last stage; slice 3 discharged. The `building` label is off,
  so any lane may claim what remains.

## Open questions

- None from this session. Folded per the fold rule: lane a's park (01:00Z,
  `/tmp/forge/STATE.a.parked.md`, read at wrap) carries none; slot b's prior
  park (00:49Z) carries two handoffs, both still standing — shelf at 98.4%
  (2,888,052 B of 2,936,012): the next pull needs a budget review in its PR,
  not a silent second ratchet (this session pulled none); #10457's REJECT at
  82cb413 is lane c's leg to route, no backup claim on it.

## Wrap facts

- PR #10583 merged 328c026 via forge-merge.sh (main-ok: nightly success;
  advisory jobs ignored). Checkpoint comment on #10512
  (issuecomment-8017931208); wrap comment with the DEPTH line posted on
  #10512. The issue stays OPEN (last stage outstanding).
- Worktree `retrogames-forge-gc-signage`: forge-merge cleanup detached the
  lane at origin/main and deleted forge/gc-signage-verges (remote + local);
  this wrap rides `state/b-wrap` (cut from the merged main), STATE.md
  committed via statewrap from the slot park, then the wrap PR merges and the
  main checkout re-detaches at the new origin/main.
- Dev server :5178 stopped with `scripts/devstop.sh` (never pkill). Scratch
  `/tmp/forge/scratch/b/20261223-174652` left for the warden's daily prune.

DEPTH: lane=b work=#10512 peak=81861 compactions=6
