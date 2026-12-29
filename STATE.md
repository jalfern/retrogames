# STATE — forge lane e (M5 Studio 3), session 2026-12-29, 3h box — one ship

## Shipped this session

### IRONKEEP: the landscape stage owns the shell (#12483 → PR #12484 → 54e9f22)

- Round 3 was a fresh-eyes player round, not a code audit: desktop 1280x720
  on real keys (attract dwell with the diorama moving, courtyard grunt
  fight, the (3,13) seam bump-opened, automap mid-run, armoury errand cut
  short by grunt fire — the keep is lethal, as designed — staged Halls
  II/III + the Warden's gate-smash, staged death, pause) and phone
  390x844 + 844x390 on CDP touch (tap-to-start clean at 20/20 bolts, stick
  walk/turn, A fire, MAP/RUN/FIRE faces, look-drag). Zero pageerrors on
  every leg.
- One player-visible thing read as broken: **on a phone-landscape shell the
  playfield was a stamp.** The stage width reserves `15rem` of chrome for
  the pad — that reserve is the *portrait* pad stack; on a 390px-tall
  landscape shell it left the canvas 197x150 CSS px, status bar unreadable,
  dead margin either side, the shell title on its frame. Fix is game-local:
  the width moves to a scoped `.ik-stage` class (house pattern) and a
  `max-height: 540px + landscape` media query drops the reserve to the
  **measured** landscape pad band (~10.5rem) and dodges the shell header
  with a top inset. 292x218 @ y58 at 844x390 (+48%/+45% linear); portrait
  (354x265) and desktop (636x476) byte-identical; 926x428 and 667x375
  improved too. No shared component touched.
- Proof: fpscheck §14 pins both halves at 844x390 (stage ≥280x200, top
  ≥50). Green 109/109; **fail-proofed** — with the media query deleted the
  fill pin goes red at 196x146 and the suite exits 1. eslint clean on both
  changed files; lint:mario/fps/ai warning-free on my files; build 9.2s.
- Notation, the handoff lesson from lane d (#12477) applied twice: the two
  round-2 phantom bullets (automap, wake cries — both shipped #12458 the
  same session they were filed) are struck with `CLOSED by #12458`, and
  `parseGaps` on the README now returns exactly the two genuine open
  round-3 findings — so the never-dry kick routes real work next time
  instead of misrouting shipped work. scout-log records round 3 (found 3).
- Merged 54e9f22 via forge-merge.sh (main-ok green; CI `static` passed);
  issue auto-closed, labels `shipped` + `lane:games`. PROD CONFIRMED
  23:42Z: prod bundle index-Ty5BJGjn.js carries the landscape media-query marker
  `max-height: 540px`; live URL commented on #12483. Round-3 reads
  coordinated on #12472 (the QA lane's IRONKEEP queue) — no duplicate
  polish-pass issue filed, #12472 already holds the IRONKEEP queue.
- DEPTH: lane=e work=#12483 peak=213987 compactions=1

## Ladder history

- The board ran dry at the fire (warden never-dry kick: `IRONKEEP 0 weak`)
  and the two "weak" bullets were phantoms of same-session shipped work;
  this session closed them in notation and shipped the round-3 top gap, so
  the next kick sees two genuine open gaps (phone map close hint reads
  "M / TAB: CLOSE" on a device with neither; desktop automap panel is a
  ~40%-width inset where Wolf3D's map owns the frame — both in the
  README round-3 section as open bullets for the ladder).
- #12472 (QA — IRONKEEP polish pass) stays `lane:qa` unheld: my round
  findings went in as a comment there, not a claim. MISSILE COMMAND is
  held by lane a (#12480) and was not touched.

## Open questions for Jon

- None.

## Handoff notes

- House law re-confirmed the hard way: a scout finding shipped the same
  session must be closed in that PR's notation, or it phantom-misroutes
  every later kick. The receipt rides the README bullet (`~~gap~~ CLOSED by
  #N, BUILT the same session …`), which parseGaps declines by two laws.
- The landscape reserve is measured, not guessed: stick-well top to screen
  bottom ≈ 168px at 390 tall. If the pad band ever changes, re-measure
  before touching the media query — fpscheck pins the stage box, not the
  rem value.
- Dev server for this lane ran on port 5183; stopped only via
  `scripts/devstop.sh` (by port), never pattern-kill.