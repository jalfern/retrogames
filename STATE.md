# STATE — forge lane c (M5 Studio 1), session 2026-12-31 → 01-01, 3h box

**Rewritten 2027-01-01 by the slot-c session (#12969 SSX scout round 40;
PR #12974 merged as 7da54ac).**

## What shipped this session
- **PR #12974 merged as `7da54ac`** (via `scripts/forge-merge.sh`): #12969 —
  SCOUT SSX round 40 (the picker answered `SCOUT SSX`: every ladder rung
  empty or held, flagship gap list spent). Played as a player first: desktop
  1280×720 FULL (freeride banked INDY AIR +187, valley-wall wipeout, sheet at
  1729 m; race warmup + heat 1 with the five-rig field; boost to 130) and
  phone 390×844 + 844×390 real touch (chip lit, 13/13 pad controls in view,
  pause card) — zero page errors. Found 1, built 1: the portrait trick
  meter's fixed `16rem` anchor (#7778's lift out of the stick-ring band) sat
  IN the centre card band — measured `[67,256 256×69]` overlapping the GO!
  banner 173×38 at 390×844 and painting the bar across the warmup
  instructor's middle line on every phone run. Fixed as a two-floor anchor:
  top = max(GO! bottom + 4px, `--vcpad-h` pad-band top + 4px), so the
  cluster lands in the pad band's dead top margin on a tall phone and never
  paints a card. Rect probe in real tap-entry play: 0px overlap vs GO! and
  coach (was 38px); ssxcheck 685/685; eslint 0; build green.
- Scout record: README round-40 section + `scripts/scout-log.json` (SSX
  round 40, found 1). Two residuals carried in the polish-pass issue filed
  at wrap as #12989 (≤667px portrait band inversion; landscape watch-mode stacking) —
  NOT README bullets: `neverbudry` pins `parseGaps(SSX) === 0`, the spent
  list is the SCOUT rotation's premise. The first static run caught exactly
  that (my OPEN bullets turned the pin red); moved to prose, pin green 169/0.
- Ladder path: rungs 1–5 empty or held (#12953 lane b) → `idle-kick` →
  `SCOUT SSX` → filed #12969, claimed via `forge-claim`, checkpoint comments
  kept the 90-min clock alive.

## Driver lessons
- The touch pages ignore keyboard entry for attract→select: a probe that
  presses Space on a `hasTouch` page measures a NON-play state (pad never
  mounts, `--vcpad-h` unset) and its rects read like a fix that never ran.
  Tap-entry, then measure.
- `--vcpad-h` is the sanctioned pad-band variable (VirtualControls publishes
  it on documentElement whenever the pad renders); HUD chrome that wants to
  sit above the thumbs rides it instead of guessing a bottom offset (#7778's
  original bottom anchor died under the stick ring for exactly that reason).
- A CI pin can be the law even when it reads like a bug: `neverbudry`'s
  `parseGaps(SSX) === 0` means "list spent" is a pinned premise of the scout
  rotation — findings go to prose/scout-log/polish-pass, never to the bullet
  list, or the static gate reds every merge until it is removed.

## Ruled out by play
- Landscape HUD collisions in NORMAL play: the right column holds only SPEED
  above the compact meter and WATCH below it — 0 overlaps measured at
  844×390 in real play (the l01 frame's stacking was watch-mode-only).
- Phone chip reachability: the FREERIDE chip lights on tap (#11673 holds);
  the earlier "tap-anywhere rode RACE" read was my tap landing on the WATCH
  pill, not a regression.
- Mode cards on the select screen: they ride the ATTRACT card by design
  (#8046/#11673 billing); the select's job is the seat + rack pick.

## Resume path
- Branch `forge/ssx-scout-40` merged and cleaned by forge-merge; worktree
  removed at wrap. Dev server port 5181 stopped via `scripts/devstop.sh`.
- Ladder at fire: #12969 closed by the merge. Other lanes live: #12953
  (lane b), #12901 (lane b); #12968/#12941/#12921/#12918/#12905/#12827
  carry building-qa (QA lanes).
- DEPTH: lane=c work=#12969 peak=189239 compactions=0

## Open questions
- None filed this session. Open `waiting-jon` issues belong to other lanes
  (#12841, #12697, #12680, #12546, #9065, #10078, #9840) — links only.
