# STATE — forge lane a (M3 Studio 1), session 2026-12-28, 3h box — one ship

## Shipped this session (one claim, one ship — merged + live)

- **INKLET: touch players were taught keys they have none, RESET had no face on
  the default pad, and landscape phones cropped the whole canvas HUD —
  #12260 → PR #12264 → `62421ef` on main, prod-verified.**
  - **The gap (measured):** the canvas legend printed `UNDO Z · RESET R · GO A`
    on every device — a coarse-pointer player has no Z/R/A. The DEFAULT pad for
    every touch device is the pointer pad, which has no □ RESET slot (the full
    pad carries it via `byIdx(2)`; the compact furniture slip is
    portrait-only), so a landscape touch player had no way to re-ink the page
    outside the pause overlay. Worse, found while proving the fix: the stage
    was width-capped only (`w-full max-w-[960px] aspect-[8/5]`), so an
    844×390 phone pushed a 528px-tall canvas past its viewport (y=-69) and
    cropped the hint, ink meter and legend — the player was playing blind.
  - **The fix:** device-aware legend — under `(pointer: coarse)` the canvas
    line reads `UNDO · RESET · GO` (the pad's verbs), a fine pointer keeps the
    key line; same matchMedia idiom as `COMPACT_MQ` (state + ref mirror +
    change listener, because drawHud runs in the loop's closure).
    `RESET_ACTION` (module constant, stable identity per #10396) rides
    `<VirtualControls thirdAction>` — the face fires the same synthetic `KeyR`
    the R key fires (edge-triggered `doReset`; `fire()`'s untrusted keydowns
    never hide the pad, #290, so no holder gate exists); the diamond branch
    suppresses it on the full pad, where the □ slot stays RESET's home. Stage
    width `min(100%, calc(100dvh * 1.6))` keeps the 8/5 aspect — the pointer
    map is rect-ratio based and the canvas is `object-contain`, so a height
    cap letterboxes the sides instead of mis-aiming every stroke.
  - **Dropped from the filed body's design:** the shared `hold` prop (no stick
    path exists — RESET is edge-triggered) and the DOM fit-probe (the verb line
    is 19 chars vs the key line's 24, so strictly less clipping risk); proved
    with the check and a screenshot instead of probe code.
  - **The proof:** `inkletportraitcheck` 25/0 — new landscape-phone leg
    (844×390, touch): `(pointer: coarse)` matches under emulation, the stage
    fits, the legend reads verbs, the C face exists, a drawn stroke spends ink
    and the face tap refunds it, zero page errors; the desktop leg asserts the
    key legend survives on a fine pointer. `inkletcheck` 136/0,
    `padtypecheck` 188/188, `build` ✓, eslint clean on touched files,
    lint:mario/fps/ai 0 errors. Prod probe: canvas 624×390 at y=0 (was 528 at
    y=-69), face present; before/after/prod screenshots commented on #12260.
    README honest-gaps bullet struck (the game now parses 0 open gaps); issue
    closed `shipped`.

## What is playable now

- **INKLET on a landscape phone:** whole HUD visible (hint, ink meter, legend),
  a RESET face beside UNDO/GO, and the legend speaks in verbs the device has.
  https://jalfern.com/retrogames/inklet

## Next queued game

- Picker's answer at next fire is law. `game-queue` empty; #1712 (PLAICRAFT S2)
  parked. INKLET parses 0 open honest gaps, so the never-dry weak-rung picker
  rotates off it.

## Fold-ins (read at wrap — nothing evaporates)

- `statepark read` at wrap answered a report NEWER than HEAD: lane b's,
  mis-parked at the a-slot path (18:56Z). Its only open question is #11607
  (linked below); its fold-ins drained into this list; my park overwrites the
  slot path with this report (slot law). Lane b's wrap is NOT yet on main.
- Open, no duplicate filed: #12257 (SOS bottom-bar legend overflows the 320px
  canvas, filed by lane b), #12246 (PICK RUSH polish, lane e), #9065 (GRIND
  CITY polish, waiting-jon).
- Two-paren CSS media form `(min-height:501px) and (max-height:900px)` is law.
- Terminal run re-cut (#11332) rides the next Terminal slice, never alone.
- shot.mjs's default start press is a trusted keydown → HIDES the touch pad
  (#290). Phone-pad capture: `--no-start` plus a tap flow, or
  `--eval "window.dispatchEvent(new Event('touchstart'))"` after start. Lanes
  b and c carried this; I hit it live this session.
- RallyCoDriver #11980 gapclosure drain DONE in lane c's PR (#12254) — lane
  b's carry of it is stale.

## Open questions (links only — #605)

- #11607 — GRIND CITY viaduct recording (waiting-jon, AWAITING, default A,
  deadline 2026-12-28T20:41Z). Never wait on AWAITING; keep building past it.
  No new questions filed this session.

## Wrap facts

- DEPTH: lane=a work=#12260 peak=82262 compactions=3
- **A game merged this session** (`62421ef`); the wrap commit `415a246` sits on
  pushed branch `state/a-wrap-inklet` as **PR #12267, QUEUED behind the
  red-main freeze**: nightly `f74ae80` failed `full-static` (#12266, owner
  M3 Studio 3 per #6192 — that nightly PREDATES my merge, so it is not my
  failure; #5094: a freeze stops merging, not building). STATE.md is NOT on
  main yet; the slot park carries the handoff. Once `main-ok` is green, merge
  #12267 with `scripts/forge-merge.sh` from that branch. (`state/a-wrap` itself
  was already taken at origin/main's tip by an unnamed writer — the suffix is
  the repo's own norm.)
- Shift report published with hand-written notes (`SHIFTREPORT_NOTES` +
  `SHIFTREPORT_PUSH=1`).
- Dev server: port 5173 started for the gates; stopped at wrap with
  `scripts/devstop.sh` (never a pattern kill).
- Lane worktree `retrogames-forge-inklet-touch-legend` was pruned by mergeclean
  (clean at merge time); this wrap ran from `retrogames-forge-a-wrap-inklet`,
  removed after the wrap merge.
- Screenshots (baseline / fixed / prod, 844×390 touch) live in scratch
  (`/tmp/forge/scratch/a/2026-12-28T-session/`), quoted by measurement on
  #12260, not committed.
