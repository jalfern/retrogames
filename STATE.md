# STATE — forge lane a (M3 Studio 1), session 2026-12-31, 3h box — one ship

## Shipped this session

### ICE CLIMBER CO-OP: the phone pad band is reserved, not overlaid (#12842 → PR #12845 → 193e257, live)

- **The pick.** Ladder rungs 1–5 empty; the never-dry picker answered
  "KICK ICE CLIMBER CO-OP 0 weak". `ownsGap` listed all four IceClimber
  gaps unowned, but #12842's body already carries every bullet — no
  duplicate POLISH filed; claimed #12842 itself (`forge-claim.sh 12842 a`)
  and worked its worst-first list: the phone-portrait P2 cluster.
- **The defect, measured.** 390×844 portrait: canvas column filled the
  viewport (y0–844) while the P2 cross + JUMP face sat at y728–812 and the
  P1 bar's JUMP at y746–836 — 116px of translucent pads over the canvas
  floor band, the strip the opening walk happens on (#4646/#4331 family:
  the pad band belongs to the pad). Landscape and desktop were clean.
- **The fix.** The stage wrapper reserves `--vcpad-h` (VirtualControls
  #8920) as bottom padding and both fit sites subtract the content box
  (BlobBattle #11560 pattern); a `ResizeObserver` re-fires the fit when the
  band lands or leaves (attract/pause unmount the pad and the canvas
  reclaims full height). Two laws rode along: (1) the shared measure —
  `publish()` counted fixed *siblings* but the local-2P cluster is a fixed
  *child* of the bar overhanging it 18px, so `publish()` now scans
  `[data-vc="p2pad"]` descendants (landscape's #10073 release returns
  before the scan; no other title draws a secondPad — byte-identical
  elsewhere). (2) the narrowed column wrapped the HUD chip row inside its
  chips; `applyColumn` keeps the single-line need (`max-content`) centered
  on the column, falling back to column width (wrap, never clip) when even
  the viewport cannot hold it (320×568).
- **Proof.** Probe at 390×844 / 375×667 / 320×568: canvas bottom == P2
  cluster top, HUD one line and on-screen; 844×390 + desktop byte-identical
  (`--vcpad-h` unset/released). Before/after screenshots in the issue
  thread. `icecheck` 181/181, `iceplay` 18/18, `padfitcheck` (the shared-VC
  sweep) green, eslint on both files clean, lint:mario/fps/ai 0 errors
  (warnings pre-existing in DosShell.jsx), build green. README bullet
  closed with engine notes.
- **Tracker honesty.** The PR carried "Closes #12842", but only the
  worst-first bullet shipped — #12842 was REOPENED after the merge with a
  comment naming what shipped and what stays (blizzard announce, dead
  Y-WATCH hint, deep originals content), so the remaining bullets keep a
  live tracker instead of evaporating with the issue.
- **Harness bites (recorded).** `outcap.mjs` without `--` runs in STDIN mode
  and exits 0 over empty input — the first check sweep of this session was
  six fake greens; the `--` form is the only real one, all six re-ran. And
  a backgrounded `outcap -- cmd > log` produced a 0-byte log twice (the
  child's output never reached the redirect); foreground runs were clean —
  read a backgrounded cap run's result from the foreground re-run, not the
  log.

## Open questions

- None filed this session. (Lane-owned questions stay in their issues;
  STATE links, never carries, #605.)

## Next

- Ladder as usual. Ice Climber's honest-gaps list still holds three OPEN
  bullets worst-first: the blizzard's quiet last-quarter announce, the dead
  desktop "Y — WATCH" attract hint, and the deep unscheduled originals
  content (rung 7+, not this round). A fresh scout on the title would re-
  grade them.
- Held elsewhere, untouched: #12827/#12823/#11999 (never touch per
  lane rules). #12842's remaining bullets are lane a's to pick next.

DEPTH: lane=a work=#12842 peak=82163 compactions=2
