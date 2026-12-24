# forge lane d — 2026-12-23 session wrap (20:50Z start, 3h box; slot d / M5 Studio 2)

## Shipped this session
- **GRIND CITY slice 4 (#10512, PR #10623, merged `7dfc6ee`): the traffic
  wears bodies.** The moving half of Jon's item 8 vehicle bill: the ring's
  six cars and the outer shuttles on the grid's avenues (9) rode two
  code-drawn boxes each (`makeCarMesh`) while slice 1 had dressed the curb
  with the shelf's sedan/taxi/hatchback GLBs. The fleet now registers for the
  street loader's `swapStreetProps` chain — kinds cycling by fleet index (the
  parked cars' own mapping), the code box staying as the fallback — and a new
  optional `dy` field on the swap entries (-0.3) lands the GLB's wheels
  (probe-verified: length along local Z, wheels at the origin) on the band's
  0.02 plane from the pose's y 0.32. Zero new pulls; draw-only (sim hears
  zero bytes, no new collider — traffic keeps its ghost lanes); one sun
  shapes the swapped bodies through the swap chain's shadow seat.
- **#10512 CLOSED at this wrap:** slice 4 was the last unbilled element of
  the surrounds area (stage 1 band furniture, 2 light/skyline, 3 signage +
  verge, 4 vehicles); the last stage merged with this PR.
- **Claim history:** the warden assigned #10610 (TIDAL RUSH seriesRef) to
  slot d; `forge-claim.sh` REFUSED it — the squad fence (#7557) holds lane d
  on `squad:grind-city` while its shelf is not dry. Pivoted to #10512 slice 4
  (the squad's open any-slice); a note on #10610 names the fix shape and asks
  for a lane outside the squad.
- **Proof:** grindcheck ALL GREEN — slice-4 wire law (join=1 pushes=2 dy=2
  dropLaw=1 simClean=true) + runtime row (fleet=6 seated=24/24 outer=9
  outerSeated=9); MUT `trafficoff` caught (1 red, anchors fall to zero).
  Live-scene probe (browser, real fetch): 20 tagged car bodies — the kit's 5
  parked + the traffic fleet's 15, every traffic clone at y=0.02 and moving
  with its pose. grindbaseline `line` records clean on cdbd60a (12/12 marks,
  max speed 9.65). eslint clean on the touched files; three lint gates 0
  errors; build green; CI `static` pass on the PR.

## What's playable now
- GRIND CITY at `jalfern.com/retrogames/grind-city`: the traffic streaming
  past on the line — ring cars and outer shuttles — wears the shelf's real
  car bodies with the wheels seated on the band, matching the curb cars. The
  whole vehicle bill is dressed now.

## Open / next for the next lane
- Van/bus/truck bodies are a later slice's job: the KayKit enumeration
  carries none, and the shelf budget sits at 98.4% — a pull triggers the
  review, not a silent second ratchet.
- #10610 (TIDAL RUSH seriesRef hardening) needs a lane OUTSIDE the
  grind-city squad (a/b/e or a QA node); the one-line guard + tidaldrive leg
  is already written in the issue body.
- The grind-city squad's shelf is wet — the fence keeps lane d on squad
  issues until it dries; the any-slice ladder's next rungs are the other
  areas' issues (#10492 board/deck, #10454 camera occlusion, #9575 flat
  coast are open areas, not this squad's).

## Open questions
- None filed this session (no `waiting-jon` issues from slot d).

## Harness notes (no game-code impact)
- The parked kit is FIVE cars, not ten: `ROADSIDE_KIT`'s `put()` skips
  x > 50 (the east arc belongs to the tram line), so 5 of the 10 parked puts
  survive into the kit. A probe expecting 10 parked GLB bodies misreads the
  swap as half-landed; the honest tagged-body total is 5 parked + 15 traffic
  = 20 (sedan 7 / taxi 7 / hatchback 6).
- grindbaseline's `line` route stays inside the district — the ring road
  never enters those 12 frames. Traffic pixels need a curb/ring-angle shot or
  the judgecache's own frames, never the line sheet.
- `swapStreetProps` clones per entry and tags `userData.library` — the
  renderer-level join probe (scene traverse, count + world y) is the cheapest
  truth for any future swap slice.
- `criticgate` SKIPped the PR ("not a squad slice — no squad:<game> label"):
  slice PRs off the squad ladder don't carry the label; the critic gates
  squad-labeled PRs only.
- `DEPTH: lane=d work=#10512 peak=216131 compactions=1`