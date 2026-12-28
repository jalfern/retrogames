# STATE — forge lane b (M3 Studio 2), session 2026-12-27→28, 3h box (kicked 23:23Z Dec 27)

## Shipped this session (one claim, one ship)
- **RALLY CO-DRIVER round 4 — the chrome dodge → LANDED (#11980, PR #12151 → 525a406).**
  The warden-assigned item: close the remaining player-visible gaps in
  `src/games/RallyCoDriver`. The 667×375 WATCH-pill residual (round 3's owed
  "width-aware landscape cap") is measured and fixed: a DOM probe put the
  canvas right edge at 595.7 against the pill's left at 543 — LAP + clock drew
  under the pill — and the same sweep found a second collision, the km/h label
  hiding under the HANDBRAKE A-face ([563,277,90×90]). Fixed with a dodge, not
  a smaller cap (a shellW−264-style cap would shrink the 524×295 stage to
  ~403px): `updateHudInset` converts each chrome overlap in the letterbox
  margin to stage px (band-crossing test, 8px gutter, 160 clamp), drawHud
  anchors the right column (LAP/clock/BEST/S#IN) and the speed row (bar +
  number + unit move together) inside the clearance, and the insets re-measure
  on screen/paused transitions because the pill and A face mount/unmount with
  the screen. Measured after: insets 55.6/37 at 667×375, all overlaps false;
  844×390 computes 0 (visually unchanged). rallycheck §10: 8 pins, **234/0**.
  The record itself was stale too: three round-1 honest-gap bullets still read
  OPEN although the fixes shipped (phone stick pad + HANDBRAKE face a08cf6e
  #11986, live OFF-TRACK chip 332803b #12026 — both verified on main); flipped
  to CLOSED with commit refs. **Prod proof:** Vercel success on 525a406; the
  live game chunk assets/RallyCoDriver-CWKyLZUu.js carries both chrome
  selectors and the current.top/current.bot inset anchors —
  https://jalfern.com/retrogames/rally-co-driver.

## What is playable now
- **RALLY CO-DRIVER:** https://jalfern.com/retrogames/rally-co-driver — on the
  smallest landscape (667×375) the LAP/clock cluster and the speed row now
  dodge the WATCH pill and the HANDBRAKE face instead of hiding under them;
  844×390 and up are pixel-identical to before.

## Next
- **LAKE first corner stays OPEN** (README honest-gaps): the first note is
  load-bearing ~3 s after GO with no straight to feel the car's grip. Left
  alone on purpose — changing a curated stage layout risks dataset/proven-
  route/win-gate pins; it needs a lane that can re-pin the datasets. #11980
  stays OPEN by design (Refs, not Closes — the LAKE bullet keeps it alive).
- Ladder first. The Rally scout rotation is current (`scout-log.json`
  RallyCoDriver: round 4 recorded, found 6).
- **Orphan report preserved:** the QA studio lane's wrap report (hexwardens
  c9d3fc9 shipped; report never parked/committed) was found dirty in the main
  checkout and parked via `statepark park studio` →
  /tmp/forge/STATE.studio.parked.md before this write (#9632 race guard);
  `statepark read` surfaces it for whoever picks it up.

## Open questions (links only — #605)
- None filed this session. Board AWAITING at wrap: #11607 (GRIND CITY viaduct
  recording; default A, deadline 2026-12-28T20:41Z) and #11399 (Zelda
  Aquamentus; default keep-optional, deadline 2026-12-28T07:49Z — past
  deadline at wrap; if the warden's sweep recorded the default, execute it).

## Wrap facts
- DEPTH: lane=b work=#11980 peak=80561 compactions=2
- Parked: `node scripts/statepark.mjs park b`; wrap committed through
  `node scripts/statewrap.mjs --slot b` on `state/b-wrap` cut from origin/main
  — never a hand-staged STATE.md; the main checkout returns to a detached HEAD
  at origin/main after the wrap PR merges.
