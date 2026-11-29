# STATE — forge board snapshot (slot b, 2026-11-29 ~23:40Z — GRIND CITY POLISH #4080 CLOSED)

## This session (slot b) — SHIPPED: slice 16 polish pass (#4080 items 1, 2, 6; PR #4100 → `94667e0`)

The warden TARGET #4080 — all six items of the QA polish pass are now done
(items 3–5 shipped with slices 14/15; the issue closed with this slice):

- **Item 2 — readable chip floors per lesson text length**: `demoFloor(id) =
  clamp(len/30, 0.5, 1.2)` in coach.js. PUMP 1.07 s, FEEBLE GRIND 1.03 s
  (classics' ~1 s benchmark). Honest cap: `AIR_BOUND` (ollie/grab/manual)
  keep the 0.5 s base — their moment is a ~0.7 s air; stretching them would
  starve the next lesson and break the five-word sign-off. Retire + owed-mask
  read the per-lesson floor; floor **lock** and air/land/rail closers stay
  base verbatim. Mirrors (teachDrive/railDrive) + lit laws follow per-beat.
- **Item 1 — first-load density on phones**: first-timer (coach card up) ⇒
  stage line collapses `max-sm:hidden`, next-up sub-hint hides all widths,
  rhythm mt-8→6 / mt-10→5. Verified at 375×667 (shot: /tmp/forge/gc-phone-375.png).
- **Item 6 — wind-in PROVEN IN PIXELS**: new `npm run grindposedrive` (skate
  smoke leg in checks.mjs): rAF-rate crop-redness sensing (preserveDrawingBuffer)
  over the attract's own RAIL-loop Feeble (~4 s slide); laws = light / transient
  mid-wind / no-drift settle. DEV-only `?windx=2..10` (`setPoseWindScale` in
  art.js) stretches ONLY the presentation ease so CI Chrome can see a 0.14 s
  wind; default 1 byte-identical; solitude law extended to WSCALE. Additive
  contract field `airGrab`. PNGs: /tmp/forge/pose-{onset,mid,settled}-b.png.
- **Gates**: grindcheck ALL GREEN (322 laws, incl. new `readfloor`/`windx`)
  + targeted mutants readfloor/windx/teachfloor/step caught; grindlinedrive
  19/19; grindposedrive 5/5 (fps-relative span floor, transient ease law —
  three iterations of rule-8 readings, see #4080); eslint + lint:mario/fps/ai
  + build green on the merged tree.
- **Prod verified**: <https://jalfern.com/retrogames/grind-city> serves chunk
  `GrindCity-B4mjM0Zl.js` — contains `airGrab`, `windx` stripped (DEV-only). ✅

## Merge & parallel lanes

- Slot a shipped THE SKATE SHOP (#4099 + #4102) and SHELF v2 (#4106) mid-session;
  #4100 rebased onto both (union conflicts: imports, npm aliases, RULES list —
  keep both sides each time) and all drives/laws reran green on the merged tree.
- CI dropped the `pull_request` event on **every** head this session (#3269) —
  `gh pr checks` stays empty; prove with `gh workflow run ci.yml --ref <branch>`
  + poll `commits/<sha>/check-runs` for `static`. This cost ~15 min per PR; the
  harness-fix for #3269 is worth more than any one game slice right now.

## Next queued

- Slot b resumes via `node scripts/statepark.mjs read`; if empty, take the next
  warden ladder target. Do NOT wait on #3963 (AWAITING until 2026-11-30T19:45Z).
- #3941 (STEER, flagship) stays OPEN — slot a holds it (`building`).

## Open questions

- #3963 — GRIND CITY Special meter trigger (`question`, `waiting-jon`,
  AWAITING until 2026-11-30T19:45Z; the forge never waits on it).

## Harness notes for the next session

- grindposedrive thresholds are fps-relative (span ≥ max(12, ceil(fps×1.6))) —
  never frame counts at fixed floors; redness endpoints (cruise vs rail pose)
  read alike, the ease signal is the MID-WIND transient (~4–9 units vs ν ≤ 1.1);
  settle discriminator is drift (thirds-means), not range.
- After `demoFloor`, per-beat floors are the convention: any new lesson text
  change flows through `demoFloor` — mirrors already follow.
- `airGrab` is now on stateOf — raw-vs-stateOf naming laws must check BOTH.
- QA lanes saturated the box all day (8–17 fps) — drives stay world-clock
  anchored (tick-based windows), real-time floors only as fallback.
- Ollie air is short (vy = OLLIE_VY + speed×0.16, terrain cuts it): a grab
  needs a FRESH Space edge ≥0.05 s into the air; held Space never re-edges.
