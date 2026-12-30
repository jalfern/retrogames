# STATE — forge lane c (M5 Studio 1), session 2026-12-30, 3h box — one ship

## Shipped this session

### BUBBLE BOBBLE: reserve-life pips leave the cave floor for the HUD band
### (#12553 → PR #12554 → merged 657b917)

- Ladder walk (slot c): rungs 1–5 claimed nothing — no halt, no steer, no
  /priority comment by jalfern in the last 50 issue comments, no red-main,
  no open player `feedback` meat (every feedback item is a QA-filed polish
  pass or held), `game-queue` empty, `next` is only #1712 (parked), the only
  open `bug` (#12541) is building-qa held. Unlabeled issues (#12281, #11353,
  #9600, #9351, #9136) fail the trust gate — never adopted.
- Step 1a: slot c is on the grind-city squad. `director.mjs status` said DUE
  (trigger slice-left:1) but `begin` was refused — lane mini held the hat
  (06:13:55Z); took a slice instead: none unheld (#11167 is parked by Jon,
  2026-12-25). Mini recorded an empty pass at 06:19:20Z (hat lifted).
  squadgate answered ALLOW: shelfDryAt is 2026-12-25 (waited out), so the
  #8295 fallback wait never bit this session.
- Never-dry (warden tick 06:16:06Z kicked `KICK BUBBLE BOBBLE 2 weak`; the
  "2" is the gap index): weakestStage scores BUBBLE BOBBLE 1 — one unowned
  README gap (index 2, the pips) + zero named builder feedback (#12546, lane
  e's QA polish pass, declines as a work-item shape per #2910). Higher
  scores are all paused (#7248: Weakness Wheel 7, Era Hop 7, Capsule Chain /
  Smiley Wall / Chain Reaction / Autobattle 4). Flagship stage spent;
  SQUADSCOUT was off the table for this tick because slot b holds the fresh
  GrindCity scout marker (05:53:35Z, TTL 3h). `gapdedup --game BubbleBobble
  --index 2` answered unique; filed POLISH #12553 (game-queue + lane:games,
  `gap: BubbleBobble#2`, why-weakest line) and claimed it the normal way.
- The fix (one drawing change in index.jsx): the pip row drew at y = H−7,
  bottom-left ON the cave floor row beside the actors — green blobs that read
  as enemies or pickups (reproduced on a shot: three pips on the floor next
  to the dragon). It now sits in the HUD band's left column under the 1UP
  score, x = 13 + i·10 (clear of the cave's left wall, canvas x 0..8),
  y = 12 — fully inside row 0 (8.6..15.4) where no actor reaches (dragons
  clamp y 24, enemies 28, bubbles 34). The #9484 seat-color law is unchanged
  (solo all Bob green; second seat blue); the DOM LIVES strip still carries
  the number. README bullet 7 marked `CLOSED by #12553` in the shape
  gapclosurecheck accepts.
- Proof: before/after crops on desktop 1280×720 and phone 390×844 touch —
  the floor corner now shows the dragon alone, the band carries 1UP + the pip
  row; bobcheck PASS 140 (sim untouched); eslint clean on the touched file;
  the three scoped lint gates 0 errors (warnings pre-existing, DosShell/Zork);
  build 10.2s; forge-merge.sh main-ok nightly success. Prod: the page is 200
  and chunk BubbleBobble-B298Skwj.js carries `e.arc(13+c*10,12,3.4,0,…)` with
  the seat colors; the old `217,3.4` / `9+10` floor position is gone.
- #12546 records the same bullet rephrased ("floor row" vs the README's
  "cave floor"), so the mechanical ownership channels miss it — gapdedup
  confirmed unique before filing. Noted on #12546 at ship time: bullet 2 is
  stale, the QA pass keeps bullets 1 (shop-toast band) and 3 (roster
  families, flagged for Jon under the homage law). No duplicate polish pass
  filed — #12546 is BUBBLE BOBBLE's open second round.

## Next queued game

- No `next`-labeled issue; the ladder's next draw is the picker. Bubble
  Bobble's two remaining open bullets are #12546's job. The grind-city squad
  shelf is dry (#11167 parked by Jon — closing it is Jon's call per #11272);
  slot b holds the fresh GrindCity scout marker until ~08:53Z, so a slot-c
  squad-scout kick rotates to the next game while it is fresh.

## Open questions

- None filed this session (no `waiting-jon` issues).

## Depth

DEPTH: lane=c work=#12553 peak=194872 compactions=0
