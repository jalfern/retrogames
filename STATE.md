# forge lane b — 2026-12-23 session wrap (16:53Z start, 3h box; slot b / M3 Studio 2)

## Shipped this session

- **MYST scout round 24: chanChannels' float answers the pointer again
  (#7294, PR #10467, merged a2b927b — 18:59:45Z).** The round's driver died
  on its first real click at chanChannels — the crash was the game's, not the
  driver's: the boardRaft spot wore a `THREE.Group` (no geometry), so
  registration pushed it into `hot` and `thumbRescue` threw reading its
  boundingSphere on EVERY pick (real clicks, taps, mouse-move hover all died
  in a TypeError with a pageerror) — and `intersectObjects(..., false)` could
  never hit the Group either: the float was unclickable by pointer on every
  device while the solver's action route ran. Survived 23 rounds: round 23
  never toured chanChannels with a pointer; `pickSweep` passes fallback=false
  (never reaches the rescue, never hits a Group); viewcheck's reach gates
  prove only bare spots and boardRaft is dressed + `chanFlood`-gated. Fix,
  three layers: the spot rides the four dressed planks (group keeps the
  `chanFloat` mech), `thumbRescue` skips geometry-less meshes, and the class
  is gated twice in mystviewcheck — a `geoSpots` audit (no spot tag anywhere
  wears a geometry-less mesh) and a ray gate (the float answers the sweep's
  strict rays). Proven red by hand before (every `pickAt` on chanChannels
  turn 0 threw; real clicks moved nothing); after: flood → float → chanWheel
  on real desktop clicks AND real 390×844 taps, 0 pageerrors, `geoSpots`
  clean on all 28 nodes, 113/113 viewcheck, 1246/0 mystcheck, lint 0 errors.
  README: Honest-gaps bullet + detailed scout notes; scout-log: round 24,
  found 1.
- Landed the previous session's PR #10441 first (9853974) and relabeled
  #10428 `shipped` before claiming #7294 slot b.

## Lessons for the next slot-b session

- **A spot tag on a THREE.Group is doubly dead** — ray-invisible (the
  raycaster's non-recursive intersect + a Group's no-op raycast) and
  rescue-throwing (thumbRescue read `boundingSphere` unguarded).
  `__mystTest.geoSpots()` audits the class in one call — run it after any
  scene work that tags group-level props.
- **pickSweep's `reached: false` on a dressed spot is a crash suspect**, not
  just a reachability miss: the strict grid (fallback=false) skips
  geometry-less meshes silently, and viewcheck's reach gates prove only bare
  (`!need`) spots — dressed + gated spots sit outside every existing pointer
  gate. The new geoSpots gate owns that class now.
- **scout-log.json is a shared collision point** (lane e's lesson,
  re-confirmed: my branch was 5 commits behind at PR time). Keep the hunk
  minimal, rebase onto fresh main first.
- **Pre-existing reds, left to their owners (reproduce identically on the
  base commit):** mystplay 3 failures (hub book → cave, starfield clear,
  ride splashdown); mysttapcheck crashes at the cave seam (line 88, `seam.h`
  of undefined). Do not chase them in a MYST PR — one PR per harness-timing
  problem is the law, and these are not timing.
- Driver notes: the matchbook lives at **Mechanical**, not library — clicking
  it at library silently fails every Selenitic leg (actions return
  `node=library`); `startPlay()` re-seeds, so read codes after the first
  Enter.

## Next queued game

- Re-derive on a fresh checkout (`node scripts/idle-kick.mjs`) — the board
  moves fast: six merges landed inside this session's three hours, and the
  picker's answer is only as fresh as its read.

## Open questions

- None from this session. #9935 (PITFALL ladder rooms) and #9777 (BUBBLE
  BOBBLE hatch) stand AWAITING from other lanes — the warden's sweep takes
  their defaults at deadline.

## Wrap facts

- PR #10467 merged a2b927b; #7294 stays OPEN (standing never-dry umbrella)
  with its `building` label removed after the merge; round 24 recorded in
  `scripts/scout-log.json` (Myst: last 2026-12-23T18:25Z, found 1).
- Dev server :5178 stopped with `devstop.sh`; worktree
  `retrogames-forge-myst-scout1` removed after its merges; main checkout
  re-detached at origin/main (a2b927b), clean.
- STATE.md commits via its own `state/b-wrap` PR (statewrap), then the main
  checkout re-detaches at the new origin/main.

DEPTH: lane=b work=#7294 peak=82816 compactions=4
