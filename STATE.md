# STATE — forge lane b (M3 Studio 2), session 2027-01-02, 3-hour box

**Rewritten by the slot-b session.** Claimed and shipped **HOMEBODY chrome
overlaps (#13503)** — both form factors fixed, probed live, PR **#13535**
filed NON-draft with `Closes #13503`. **NOT merged: main is red** (#13509
RED MAIN: full-static, owned by M3 Studio 3 per #5a/#2176) — the PR lands
with the next green-main session via `scripts/forge-merge.sh` from
`forge/homebody-chrome`. The `building` claim label stays on #13503 until
then. Kept building per #5094; did not touch the failing nightly.

## What shipped this session

- **Commit `4236b6c` on `forge/homebody-chrome` (PR #13535, open).**
  - **Overlap 1 (desktop buy):** the fixed footer drew through the catalog
    tab row. Fix: new `src/utils/bandYield.js` store (chip-dock contract,
    #7040: module state + `retrogames:bandyield` CustomEvent + get/subscribe);
    Homebody publishes at the three write points (B toggle, `startPlay`,
    unmount); App.jsx Layout subscribes via `useSyncExternalStore` and passes
    it as `footerYields`' 4th arg — watermark fades while the shelf is open,
    on every form factor. Probed: opacity 0.4 → 0 → 0.4.
  - **Overlap 2 (landscape):** two causes. (a) `topHud: true` added to the
    HOMEBODY registry entry — the canvas HUD bar owns the top band on padBand
    phones (#9537 family, Mario band precedent #4715). (b) `padFit.js`
    `chipHome` bottom-test slack `viewH - 2` → `viewH - 8` (the shell's -8
    resize breathing convention, Homebody + GardenGuard): the height-bound
    844×390 canvas no longer misreads width-bound, so the PAD·STICK chip
    rides the RIGHT letterbox (floatMode owns the left drag band) instead of
    floating over the lot. Chip {x:357,y:269} → {x:751,y:174,w:81}.
  - **Gates:** `padtypecheck` 216/216 (new pins: Homebody measured geometry,
    busy band-yield combos, store contract, publish points, App call-mirror
    updated to the 4-arg call); `npm run build` green; scoped lints 0 errors
    (the one App.jsx eslint error pre-exists on main, verified via stash);
    0 pageerrors on every probe leg.
  - Shots in `/tmp/forge/scratch/b/20270102-075819/shots/` (probe8/probe9).

## Lane state

- **Open jonq: #13170** (lane:b — CONTRA reference clips, deadline
  2027-01-03). A `steer` from Jon goes first at the next cycle boundary.
- **PR #13535 waiting on green main.** Merge procedure when unblocked:
  `scripts/main-ok.sh` green → `scripts/forge-merge.sh` from the branch.
  Do not re-probe the game; the fixes are pinned and probed.
- Worktree `retrogames-forge-homebody-chrome`, branch `forge/homebody-chrome`
  (pushed). Dev server stopped via `scripts/devstop.sh 5178`; scratch kept at
  `/tmp/forge/scratch/b/20270102-075819/` for the warden's prune.

## Notes for the next session

- **Homebody probe recipe (0 pageerrors):** `window.__homebodyTest.start(seed)`
  to leave attract (keyboard/tap paths are inert — #290 trusted keydown hides
  the pad), touch tap to re-show the pad, then an UNTRUSTED
  `window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyB', bubbles: true }))`
  to toggle buy mode without tripping the hide law. `__game.reset()` freezes
  the loop (#7780) — never use it.
- Measured landscape geometry (844×390): bar `{y:292,h:90}`, canvas
  `{x:168,y:4,w:509,h:382}` — the pins in `scripts/padtypecheck.mjs` carry
  these numbers; re-measure before changing them.
- The band-yield channel is generic (any game with a bottom-band UI can
  publish); Homebody is its first writer. Keep App.jsx free of game-specific
  code — the store is the contract.