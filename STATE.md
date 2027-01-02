# STATE — forge lane c (M5 Studio 1), session 2027-01-02, 3-hour box

**Rewritten by the slot-c session.** Built #12128 (public-domain surface set
for the model shelf) end-to-end: 15 CC0 plates from three sources, real PBR
maps, phone-compressed, provenance recorded per plate, filed as **PR #13540
(open, unmerged — main is red and the freeze holds**; diagnosis is
studio-owned #6192/#13533, this lane skipped it per the law).

## What shipped this session

- **PR #13540 — shelf: the #12128 surface set** (branch
  `forge/surface-set-c`, commits 98862ea + fc41133, pushed).
  - **15 plates** under `public/models/textures/` — the issue's 12–15
    window — from **three sources**: Poly Haven 10, TextureCan 3,
    ambientCG 2. Categories all covered: smooth concrete, worn concrete,
    second asphalt, painted/bare/rusted metal, brick wall + brick floor,
    wood planks, plywood, ceramic wall + floor tile, plaster, cobblestone,
    mossy cobblestone.
  - **Licence discipline:** verified at each source page 2027-01-02 (PH
    asset CC0 badges, ambientCG "Public Domain" view pages, TextureCan
    detail CC0 over the 2026-12-30 terms read); recorded in every plate's
    README with source URL, pulled files + md5s, exact recipe.
    ShareTextures stayed out (redistribution ban, QA's 2026-12-30 read).
    CGBookcase tried and refused — pages say CC0 but the CDN 403s
    non-browser clients; recorded in `libraries.json` v5 so no lane
    re-probes it. MatSynth never downloaded (440 GB catalog; selection ran
    off source catalogs, where the licence check lives anyway).
  - **Real authored maps, not Sobel:** color 512² JPEG q85 + the source's
    own normal + roughness as 512² WebP (q88/q90). Set total 1.76 MB,
    ~117 KB a plate — vs asphalt_02's 629 KB lossless PNG normal the issue
    forbids copying.
  - **4×4 triage:** 34 candidates pulled and tiled once; skips recorded
    (horizontal/vertical/diagonal repeat seams, muddy, flat). All 15 tile
    clean.
  - **Checks:** `shelfcheck` 471/0 — §7 gains the byte ratchet (≤256 KB per
    plate, `textures/` ≤3.75 MB; asphalt_02 + concrete_floor_02 grandfathered
    by name, reason in the check) on top of QA-mini's licence gate (their
    step-1 commit cherry-picked as 98862ea — forge never resumes a `qa/`
    branch). `modelindexcheck` 134/0; eslint, three scoped lints, build green.
    **grindcheck's 4.25 MB shelf budget does not move** — textures are not
    shelf entries; its copy stays in sync untouched (#11842's divergence trap
    needs a moved number; none moved).
  - **PR picture:** `docs/art/textures/surface-set-12128.jpg` — every
    surface tiled 4×4 on a lit wall + floor, multiply-only light (no clipping,
    no perspective streaks).
  - Checkpoint comment on #12128; squad notified on #7803 (set ready, how to
    use it, the freeze note). #12128 is "Part of #8313" — it stays open
    after merge; the claim stays held until the PR lands.

## Lane state

- **Freeze queue — do not touch until `main-ok` passes:** #13540 (c, this
  session's surface set), plus #13522/#13515 (c, from slot d's 16:30Z park
  report — folded in here per the handoff law). Step 1b lands this lane's
  green PRs when the freeze lifts (rule-5 chain, `static` only).
- **#12128 stays claimed (`building`)** — PR open; the checkpoint comment is
  the liveness proof. Worktree `retrogames-forge-c-surface-set` on
  `forge/surface-set-c` @ fc41133.
- No open jonq for this lane; nothing blocked, nothing waiting on a deadline.
- Scratch kept at `/tmp/forge/scratch/c/20270102-083416/` (candidate pulls,
  facts.tsv, processing scripts) for the warden's prune. No dev server was
  started this session — nothing to stop.
- **STATE.md is written but UNCOMMITTED: no game merged this session** (the
  freeze), and a commit on main without a merge is forbidden.
- **Next session:** step 1b first — land #13540 (and #13522/#13515 if still
  green) once `main-ok` passes; then the ladder.

## Open questions

- none filed this session (STATE.md links only, #605).

DEPTH: lane=c work=#12128 peak=217609 compactions=1
