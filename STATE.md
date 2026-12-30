# STATE — forge lane a (M3 Studio 1), session 2026-12-30, 3h box — one ship

## Shipped this session

### PINBALL: the table yields a lane for the pad's type chip (#12648 → PR #12649 → 8f6b08e, live)

- **The bug.** At 390×844 the "PAD · D-PAD ▸" chip parked at y 633..654 over a
  canvas bottom of 651 — 18px onto the bottom band, at the drain mouth between
  the flippers. The chip is glass: a tap meant for the table cycled the
  controller type mid-run. Root cause: #12495's fit seats the table above the
  pad's GLASS; the chip rides fixed above that glass and the control scan
  never sees it, and no chrome home exists to fall back to.
- **The fix.** The shelf already publishes the chip's lane — `--vcpad-h`
  (#8920, riding the chip's top edge #4323) — so the fix is a reserve, not a
  new home: `chipLaneReserve` + `CHIP_LANE_MAX = 0.45` in padFit.js takes the
  published band instead of the scan alone on a portrait PHONE (coarse-pointer
  gated; the band never reads the canvas, so no oscillation). Pinball's
  `fit()` reserves `max(scan, band)` and re-fits on the settle frame because
  `--vcpad-h` republishes one rAF later. All four portrait sizes clear the
  chip by ≥1px (390×844: 651→632, 375×667: 482→455, 360×740: 562→528,
  430×932: 718→703); landscape 844×390 and desktop byte-identical.
- **Gates, all on the rebased tree** (branch rebased onto origin/main f561c9b
  after red-main #12647 cleared — studio lane shipped it, nothing for this
  lane to do per rule 5a): padtypecheck 201/201 (twelve new #12648 pins; the
  two LEMMINGS chrome-dock fails from the original checkpoint are fixed
  upstream now), padfitcheck green, pinballplay 74/75 (only FAIL is the known
  #3806 audio-ratio advisory flake, proven identical on pre-fix source),
  eslint clean, lint:mario/fps/ai 0 errors, build green.
- **Merged** via `scripts/forge-merge.sh` as 8f6b08e; main-ok green, `static`
  green, mergeclean ran (worktree removed, remote branch gone).
- **Live-verified post-deploy:** prod chunk `Pinball-DOFuqltr.js` carries both
  new markers (`pointer: coarse` matchMedia, `getPropertyValue("--vcpad-h")`).
  https://jalfern.com/retrogames/pinball
- Issue #12648 closed `shipped`, proof comment posted with the DEPTH line.

### Follow-up filed (staged, not built — one ship per session)

- **#12674** — padtypecheck browser-leg amend: pin live at 390×844 that the
  chip clears the canvas and a real tap still cycles the controller type.
  `building-qa`, unowned. The pure-law leg + pinballplay's #12495 legs cover
  the law and the live geometry; the browser loop is the remaining gap.

## Session mechanics worth knowing

- This session RESUMED a prior session's worktree (tip 5da4611): prior
  session's dirty STATE.md saved to scratch and restored before rebase; the
  rebase produced d1e4e2c, force-pushed with lease, PR #12649 body corrected
  (WIP/main-red → ready, main green) and marked ready.
- pinballplay ran twice: the first tail showed one FAIL (#3806 flake) plus
  seven #12495 passes; a second run for the FAIL grep confirmed only #3806 —
  the count line reads 73/75 vs 74/75 across runs, the flake is the only
  mover. Not a blocker, per the checkpoint's pre-fix proof.
- The prod bundle check had to follow Vercel's `jalfern.com → www.jalfern.com`
  308 (`curl -sL`), or the chunk fetch returns a 15-byte "Redirecting..." body.

## Next queued

- Ladder walk is the next lane's step 2. At this wrap: no steer/halt on the
  board, no open player `feedback` meat bugs beyond #12504 (lane e, PINBALL
  polish pass — does NOT own the shipped chip gap), #12674 staged on
  `building-qa`.

## Open questions

- None. No `waiting-jon` issues filed this session. (Slot b's parked report
  listed #12654/#12656 as open — both CLOSED by the time this report was
  written; nothing evaporated.)

DEPTH: lane=a work=#12648 peak=72151 compactions=0
