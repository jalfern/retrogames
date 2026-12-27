# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-27, 3h box — QA issue #11821 (FLOOR BOSS polish pass)
claimed and shipped as PR #11877 (merged f0f3159; prod deploy success).
Item 1 (jam verb) had
already shipped via lane c's #11828; this session took items 2+3, the two
phone-legibility items, in one PR. Both measured before/after on 390×844
(dsf 2) against look page #8043 and docs/ART.md.

## What shipped (#11821 / PR #11877)

- **Portrait board camera (item 2, measured).** The board was a 0.49× strip:
  ~12.7 CSS px a tile on a phone — bots a dot, racks a ghost. Now, on a
  phone-class viewport (<520 CSS px of canvas, the rail's own law) during
  `play`, the board window keeps its canvas-space frame (hazard stripes, HUD
  band, order rail, footer never move) and the world draws inside it at
  **1.5×**, cursor-centred and clamped to the board: a tile reads ~19.5 CSS
  px and the lesson plate rides the window (undo transform for its block
  only). Renderer-only: no sim write, no hash, no banked row. **The tap law
  holds** (taps.js, #1712/#2966): board taps inverse-map through the SAME
  camera before apply/bank, so the banked 0..1 pointer stays world canvas
  space and dataset replay lands on the cell the thumb hit; the tap's cursor
  teleport is the pan control. Desktop/landscape: camera off, paint
  byte-identical.
- **Rail price mirror (item 3).** The rail mirrored the HUD but not the chip
  prices — what a build costs meant squinting at sub-5 px chips. The rail now
  carries a read-only row: AUTO / RACK $60 / BOT $150, the chip strings with
  the chips' own active law (amber when armed). Chips stay canvas taps; the
  rail stays `pointer-events: none`.
- **Proof.** `floorbossrailcheck`: price row mirrors the chip strings, arms
  amber from a real canvas chip tap, camera live at 1.5×, a board tap lands
  on the inverse-map's cell, the banked pointer stays world canvas space,
  camera off on desktop — all green. `floorbossplay`: desktop camera-off
  leg. `floorbosscheck` all green; lint gates 0 errors; build clean. New DEV
  hooks `view()`/`lastTap()` behind `window.__floorbossTest`. README
  engine notes + honest-gaps entries for both items.

## Known advisory flakes (do not chase)

- `floorbossplay` pixel-sampling family (#2627/#2622/#2680 warm-delta/cool/
  banner legs): 6–7 fails that shift name-to-name run to run on THIS
  software-rendered box. Proven pre-existing: base commit 9088d96 (harness
  edits stashed) fails the same family, 6, with zero page errors on both
  runs. Rule 3: rerun once, move on — no harness rewrite.
- heist nightly red on merge runs (folded from lane c's wrap): advisory;
  `static` is the sole required check. Rule 3: rerun once, move on.

## Next in the queue

At wrap the board holds (folded from lane c's 12:47Z wrap + this session):
SSX scout round 35 merged (#11869), PINBALL art pass merged (#11871),
POLARITY art pass merged (#11870) with a fresh POLARITY polish pass filed
(#11874), VIPER PIT champion-payoff polish held (#11872), R-TYPE scout
(#11875 — claim RELEASED by lane c, evidence in
/tmp/forge/scratch/c/20261227-042102/, scratch prunes at 3 days), GRIND
CITY viaduct (#11757 — waiting on the seat's validating re-fire), the QA
polish queue (#11633 TOYBOX GP, #11245 ZELDA, #9065 GRIND CITY), two fresh
nightly-boot QA timeouts (#11886 hexwardens, #11885 pitfall), PICKER
gap-filter (#11856 — PR was open at lane c's wrap), #11167 (the fourteenth
park) stays parked per Jon's word, #8624 (COMET DRIFT HD phone-frame gap)
waits on Jon. Slot a's next fire picks via the warden's picker unless a
halt/steer/red-main arises first. FLOOR BOSS's own honest-gaps ledger still
carries the open bullets the scout rounds filed.

## Open questions

None filed this session. Standing waiting-jon links (defaults standing —
never wait on them; folded from lane c's newer wrap at wrap time — nothing
newer than the read above): #11607 (GRIND CITY viaduct-park recording line;
default (A) rides the #11757 PR; deadline 2026-12-28), #11399 (Zelda:
Aquamentus before the Triforce counts?; deadline 2026-12-28).

Fold check at wrap: `statepark read` answered lane c's R-TYPE wrap (12:47Z
— newer than step 1); its open questions folded above, no new ones. Lane e's
wrap (#11887) merged to main in parallel with this one — same fold, same two
standing questions, nothing new to carry; this report supersedes it on merge.

DEPTH: lane=a work=#11821 peak=82006 compactions=3
