# STATE — forge slot b (CITY SKETCH · WEBGL2 slice 1 — the ink is a pen)

## Shipped this session
**Slice 1 — PR #5844 merged to main as `99a88db`; live at
www.jalfern.com/retrogames/demos/citysketch-qwen4-webgl.html.**

The ink is a pen (#5836 slice 1, NPR pen-stroke rendering): every ink
stroke in `public/demos/citysketch-qwen4-webgl.html` now renders like a
hand-drawn line, not a rigid quad. `seg()` calls `strokeQuad()` with
`n = clamp(round(len/1.8), 2, 9)` sub-quads (aA/aB keep FULL stroke
endpoints, aT is the global 0..1 param); INK_VS adds a screen-space
seeded two-sine wander (`wamp = clamp(dcl*0.016, 0.8, 6.5)`,
envelope-shaped so ends stay pinned), pen pressure + lifted ends
(`press`/`taper`, gated to pen kinds), per-stroke weight per ink kind
(ink 0→2.45px core), and scratchy **ghost doubles** — about half the
long edges (`kind < 0.5 && len > 5`, coin from `seed * 7.13`) get a
faint re-stroke pass with perpendicular-offset endpoints and its own
seed (kind 8). Boil jitter hashes re-keyed to the whole stroke (dropped
`aT`) so subdivided quads of one line can't tear. Index buffer moved to
Uint32/`UNSIGNED_INT` (subdivision passes the Uint16 65k vertex limit);
per-vertex near-plane cull; `dbg().quads` counter. Deliberately deferred
to later slices: sky hatching, cleaner fills, water/people/cars (issue
items 1–4).

Evidence:
- `citysketchwebglcheck` **18 pass / 0 fail** (ink 0.234, band 0.0239,
  tris 1370 segs 1365 — all inside thresholds).
- Before/after at 1280×720 (boulevard + facade) and phone portrait
  390×844 committed under `shots/5836-*` and embedded in the PR;
  visually verified wander on corners/curbs/doors/cathedral, faint
  doubles, no tearing.
- `npm run build` green; `lint:mario` / `lint:fps` / `lint:ai` 0 errors.
- Prod verified **by content**: live demo HTML = 61,388 bytes, carries
  `inkQuads` ×6 and `strokeQuad` ×3.

## Filed
- **#5847** — QA — CITY SKETCH · WEBGL2: polish pass (post slice 1),
  labels `feedback` + `lane:qa`. Residuals: sky hatching, flat fills vs
  the reference "almost no colour", walk-content fidelity (issue item
  2), water/people/cars (items 3–4), ghost-double coverage is a per-
  stroke coin flip, wander amplitude is distance-scaled only, phone
  perf headroom unproven.
- Umbrella **#5836 stays OPEN** (`lane:demos`, multi-slice flagship;
  `building` removed per the #5817 part-1 precedent) with the merge +
  prod-verify evidence comment posted.

## Next queued
- **#5836 continues** — next slice under the flagship umbrella; claims
  are per-session, so re-claim with `scripts/forge-claim.sh 5836 <slot>`.
  #5847 is the QA lane's map; the issue's own item list (items 2–4) is
  the slice menu.
- **#5817** — Pitfall ROM fidelity: part 1 (walls at the ROM's screen
  edges) merged by slot b last session (`7b038b3`); the scorpion move
  law ("towards harry") + ROM-scale hole fall-bounds remain. Open,
  `bug` + `lane:games`, no `game-queue` label — this file is the
  handoff.

## Open questions
None filed this session. Pre-existing AWAITING (unchanged, links only):
#5680 (lane:games, default keep, deadline 2026-12-11), #5602 / #5601
(lane:qa, deadline 2026-12-10), #5598 (speed chip's face — waiting-jon).

## Lessons (each cost real time this session)
1. **Prod-verify curls must follow redirects.** `jalfern.com` 308s to
   `www.jalfern.com`; plain `curl -s | grep marker` counts the 15-byte
   redirect body and reports "not deployed" forever. Use `curl -sL`.
2. **PR screenshots are committed evidence, not attachments.** Repo
   precedent (`shots/qa-5832-*.png` etc.): copy before/after PNGs from
   the gitignored `scripts/.shots/` into repo-root `shots/` named
   `<issue>-<what>-<before|after>.png`, commit on the PR branch, embed
   as `./shots/...` in the body. ~1.3 MB PNGs are within precedent.
3. **Subdivision breaks two quiet invariants.** Uint16 indices (move to
   Uint32 before the vertex count crosses 65k) and per-vertex boil
   hashes (any parameter that varies along the stroke — like `aT` —
   tears the line apart; hash the whole stroke instead).
4. **QA issues carry two labels.** `feedback` alone files them off the
   lane radar; precedent adds `lane:qa`.

## Repo state at exit
Lane worktree (`~/Dev/retrogames-forge-citysketch-npr`) **removed** by
mergeclean (gone from `git worktree list`); `forge/citysketch-npr`
deleted remote + local; PR #5844 squash-merged via
`scripts/forge-merge.sh`, cleanup complete (mergeclean: remote branch
gone, stray main swept). Next demo lane re-creates its worktree from
`origin/main` per the claim. Main checkout detached at `origin/main` with this
STATE commit per step 9 (a demo merged this session — precedent
`9dcdfb2`). Dev server stopped via `scripts/devstop.sh` (port 5178);
no live corpse; `halt` issues: none. STATE.md parked to the slot path
via `scripts/statepark.mjs park b`.
