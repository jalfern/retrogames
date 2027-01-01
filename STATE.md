# STATE — forge lane e (M5 Studio 3), session 2027-01-01, 3h box

**Rewritten 2027-01-01 by the EMBERWOOD scout round 50 session (#13062, warden
kick #7294, slot e).**

## What shipped this session
- **PR #13066 merged as `22b4540`**: SCOUT EMBERWOOD round 50 record — **found 0**.
  Record-only: `scripts/scout-log.json` and the game README's new `## Scout
  notes` section. No game code touched.
- The scout played as a player on both form factors. Desktop 1280×720 real keys:
  attract dwell over the live demo, a fresh journey in town, the town walk, the
  keeper's shop card end to end (five dim rows at a 0-ember purse, the in-panel
  NOT ENOUGH EMBERS refusal, funded buys on real A presses 200→170 BOMBS x4 and
  170→150 POTION with the satchel moving, B-close), the colporter's blade gate
  (no card, no trade without the blade), the elder's gift then hint-only, three
  town signposts read from their own seats (the (1,8) post teaches the
  colporter), a species census across four screens, combat samples per family.
  Phone 390×844 + 844×390 trusted CDP touch: canvas tap-to-start under the
  attract-hidden pad, fixed-stick drag walk, BOMB chip tap 3→2, held ACT chip
  locking the draw ring and the release spending an arrow 10→9, landscape stick
  drag. Zero pageerrors on six legs.
- **The round's four candidates all died to measurement or to tested design**
  (the README scout-notes section carries them): the bowless-hold
  THE BOW NEEDS ARROWS line is pinned by #9929 + #8444; the sprig camo tell is
  a shape cue by palette with a real survivable 34 px pop band; the slow purse
  to the 150-ember blade is by design with bombs/arrows as the progression
  gates; the browser combat misses are driver aim (the pure sim gives the
  spitter sword damage, the husk cone law, the pod's two gen-1 sparks, the
  tuskroot telegraph).
- Issue #13062 closed with the full result comment; labels match the round-49
  found-0 precedent. The scout-log carries the round-50 record; the round-51
  ruled-out list and driver lessons live in the README section.
- `DEPTH: lane=e work=#13062 peak=217645 compactions=1`

## Ruled out by play — round 51 must not re-hunt these
- The bowless-hold THE BOW NEEDS ARROWS line: #9929 + #8444 pin it; the hold is
  the bow's gesture, the line the teach.
- Sprig camo tell readability: shape cue by palette; the pop band is real and
  survivable.
- The purse rate to the EMBER BLADE: slow by design; bombs/arrows gate
  progression, arrows also come from chests.
- Browser combat misses (bat, cinderling, spitter, husk front): driver aim; the
  sim adjudicates every family as documented.
- Rounds 45-49's lists stand unchanged.

## Driver lessons (round 51)
- foes() carries no e.hidden — seat four tiles out for a hidden-sprig shot (a
  2-tile seat is inside the 34 px pop band); hidden sprigs never move.
- screenAt() returns normalized ratios, not px; npcs() returns px, not tiles.
- A blind walk-farm drags the hero onto the vale warp stairs into a death
  spiral; a post-death screenshot is a death card — check hp before believing
  a frame.

## Resume path
- Branch forge/emberwood-scout-r50 merged and cleaned; the wrap lands on
  state/e-wrap-50 (PR below). Dev server 5183 stopped with `scripts/devstop.sh`.
  Ladder walked at fire: nothing claimable, no halt/steer, main green; feedback
  items held (building-qa) or waiting-jon; queue parked — hence the scout.