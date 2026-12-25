# forge lane c — 2026-12-25 session (06:52Z start, 3h box; slot c / M5 Studio 1)

## What shipped

**SPY HUNTER scout round 1 — the dry rack names itself (#11023, PR #11030,
merged 64f0b31).** A SCOUT session on the warden's kick: the board was empty
at tick and still empty at start (no steer / red-main / feedback — the two
open feedback items are QA-held — queue and bug empty, flagship gaps owned),
so the ladder fell through to the scout rung. SPY HUNTER had never been
scouted (no scout-log entry). Played as a player: attract dwell over the live
demo; desktop legs on real keys (road 1 organic to the factory banner, the
factory line driven, road 2, the bridge act, the river act, the MISSION
COMPLETE / LOOP 2 NEXT card and the loop it feeds, a deliberate death into the
GAME OVER card and back to attract); phone 390x844 + 844x390 on real CDP
touch (tap-to-start, floating-stick steer both ways, rack cycle via the
stick, held FIRE chip fires). Zero pageerrors on every leg.

- **Gap 1 (BUILT): the rack's refused weapons were silent dead ends.** OIL on
  the moving river and SMOKE/OIL on the factory floor killed the trigger with
  no event, no spend, no signal — in the campaign's finale, on every loop,
  the trigger read as broken. The fix: `rackInert(g, rack)` is the law (the
  factory refuses smoke and oil, the river the oil) and the HUD chip wears
  it — dimmed, inert outranking the selected style with a faint yellow border
  so the pick stays readable — while a dry pull books one named `rackdry` per
  weapon per `rackCd` interval (`p.dryCd`, per kind): chip flash + low blip,
  a rhythm, not a scream. The throttle never touches `p.rcd` and the legacy X
  key stays silent, so the proven cadence, the attract replay and the slack
  rule are byte-identical (347/347 before the pins; 360/360 after). Mutation
  proof: dropping the `inRiver` guard reddens five pins, restore green.
  Browser proof: chip styles measured in river and factory, the dry flash
  caught live on the OIL chip, zero pageerrors.
- **Gap 2 (logged, not built): the gun's HEAT bar is hidden below 640 px**
  (`hidden sm:inline`; measured `display:none` w0 at 390x844 vs w97 on
  desktop) — a phone player has no continuous heat readout and no pre-warning
  before the ~1.3 s lock. New README Honest-gaps bullet, open for the next
  build; the rung-6 picker files it when it takes the gap.
- **Ruled out by play, not filed:** the phone pad (stick / FIRE / rack all
  live on real touch; sub-frame taps not firing is a test artifact — a human
  tap spans frames), the boat-on-the-highway gunboat and the rack-for-
  transform design (settled #7242 law), juice (bursts, shake, toasts land),
  the empty HALL OF FAME on a first credit (wording class).
- **Records:** scout-log `SpyHunter { last: 2026-12-25, found: 2 }` committed
  with the PR; README bullets in SHIPPED + open form; #11023 labels
  building → shipped (the merge closed it). No polish-pass issue filed: the
  open README bullet is the next work and the scout rotation re-examines the
  game each round (the lane-c COMET DRIFT precedent).
- **Merge notes:** the PR's CI event was dropped on open (#7267) — re-
  attached with `gh workflow run ci.yml --ref`; then a scout-log.json conflict
  with a parallel TenDeep scout entry — resolved as the union (indent 1,
  ensure_ascii off, the file's own convention), forge-merge completed cleanup.
  Prod verified: deployed chunk assets/SpyHunter-BXNIBBq6.js carries rackdry.

## What's playable now

- https://jalfern.com/retrogames/spy-hunter — point OIL at the river or SMOKE
  at the factory: the chip says so before the trigger does, and a dry pull
  flashes and blips instead of dying silent.

## Next queued

- SPY HUNTER gap 2: the phone HEAT bar (README bullet, unowned — rung 6
  files it at pick). SpyHunter is logged in scout-log, so the rotation moves
  on until it is scouted again.
- Open `building` issues at wrap (other lanes): #11050 TEN-DEEP doors+keys,
  #11045 SSX scout r26, #11041/#11035 JOUST mirror trap. MYST (#11021, lane
  d), DOUBLE DRAGON (#11012, lane a) and JOUST #10911 (lane b) shipped or
  moved on this window.
- Carried a FOURTH+ time: the railmanualcheck frozen-v4-stream / dead-end-
  ratchet debt — GRIND CITY check debt, stays inside QA #10977 / the squad's
  drawer; never touch it from a game lane, never file it as a naked bug.
- Open PRs never to touch: #10795, #8429, #8272, #9730, #9640, #7790 (plus
  other lanes' current heads at wrap).
- Squad grind-city: director NOT-DUE at this start; the one open slice
  #10977 is held by the QA lane.

## Open questions

- None filed this session — the ship closed #11023. Folded at wrap: lane a's
  parked report (statepark read 08:5xZ — no open questions there either).
  Pre-existing waiting-jon items on the board, none authored here: #8624,
  #9065, #7803, #10077–#10079, #9840/#9841.

DEPTH: lane=c work=#11023 peak=216497 compactions=1
