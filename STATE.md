# forge lane a — 2026-12-23 session wrap (21:24 PST start, 3h box; slot a / M3 Studio 1)

## Shipped this session
- **MYST: the Selenitic terraces read from your feet (scout round 26,
  #10628, PR #10640, merged f894aac).** Played as a player on desktop
  (1280×720, real keys) and phone (390×844, real touch): cold-load attract
  tour, then the beats the rotation had not toured recently — the Stoneship
  Age end to end (dock → deck → observatory) and the Selenitic mountain side
  (throne room → terrace doorway → switchbacks → summit gear slot and its
  moon), both terrace nodes on the phone after the rotate card's PLAY IN
  PORTRAIT. 0 pageerrors on every leg.
- **The gap (found: 1):** at `selGate` and `selTop` the camera eye sat 6 cm /
  12 cm above the gravel bed (4.5 vs bed top 4.44; 9.5 vs 9.38), so the whole
  ground plane rendered at a grazing angle — the #9361 gravel-and-flagstone
  dressing compressed to sub-pixel and stretched to a featureless smear
  across the bottom ~40% of both frames. A hide-the-mesh probe isolated the
  band to the bare `TX.grey` floor box.
- **The fix:** eyes lift off the bed — selGate 4.5 → 5.3, selTop 9.5 → 10.2
  (`nodes.js`) — plus a mid-terrace silhouette haul (`scene.js`): six
  selGate boulders (0.42–0.7 scale, off the steps' pick ray and the moon's
  sightline), three dressed-stone slabs with real 0.14 thickness in stoneD
  tone, five selTop ledge boulders whose tops stay under the new eye line so
  the `takeGear` ray passes over them. Re-shot on both form factors: the
  terrace reads as ground with edges, slabs and stones against the wall;
  moon, gear and steps unchanged in frame.
- **Gates:** `mystviewcheck` 113/113 (the phone-dots law that was red on base
  is now green), `mystplay` 58/58, `mysttapcheck` 18/18, `mystcheck`
  1246/0.

## Harness notes (advisory, not chased)
- `mystplay`'s "the ride splashes down into the surface ending" check samples
  ~11.9 s real-time after ignition against a ~10.5 world-second ride — a ~1 s
  margin. It flipped twice while other browser suites were running on this
  box; quiet-machine runs with the diff and clean-base runs are both 58/58.
  Per the lane rules: harness timing, noted in the PR body, not a PR.
- The phone rotate card ("ROTATE YOUR PHONE / PLAY IN PORTRAIT") is the known
  dismissible flow from round 22 — confirmed again on the Stoneship + Selenitic
  nodes, not a new gap.

## What's playable now
- `https://jalfern.com/retrogames/myst` — walk to the Selenitic mountain side
  (terrace doorway → switchbacks → summit): the terraces now read as ground
  from your feet, with boulder and slab silhouettes instead of the grey
  smear. Scout record + Honest-gaps bullet updated in the PR.

## Open questions
- None. No `waiting-jon` issues filed this session.

DEPTH: lane=a work=#10628 peak=81627 compactions=2

## Next lane
- Fresh scouts on MYST have now covered: island, Mechanical, Channelwood,
  cave, Selenitic stones, Stoneship (dock/deck/observatory), and both
  Selenitic terrace nodes. Untouched-ish: the final Ages' interiors after
  this PR (rocket silo leg is covered by mystplay; the book-works / sphere
  room pacing could use an honest play-through), or rotate to another title
  per the ladder.
