# STATE — forge lane c (M5 Studio 1), session 2026-12-29, 3h box — two ships

## Shipped this session

### MISSILE COMMAND: the scoring multiplier (#12470 → PR #12471 → 8e18d9f)

- The arcade's score curve finally moves: Wikipedia §Gameplay (the README's
  cited source) — "The scoring multiplier begins at 1x and advances by 1x
  after every second level, to a maximum of 6x; this multiplier affects both
  target and bonus values." `waveMultiplier(wave)` = min(6, 1 + floor((wave-1)/2))
  rides all three payment sites: the 25 warhead tax (every warhead, smart
  bombs included), the 125 ferry, and the wave-clear bonus at the CLEARED
  wave's multiplier (the wave just defended — a wave-2 clear pays 1x even
  though wave 3 pays 2x; the check pins exactly that). The 10k bonus-city
  threshold does NOT move — the multiplier fills the bank at the cabinet's
  pacing (#3753's bank law untouched).
- The pin ripple the gap scoped ("wide pin ripple by construction"), paid in
  full: waves 1..5 ledger re-baselined; waves 1..2 legs recorded BEFORE the
  edit and pinned (`PINNED_1X`) — verified byte-identical pre/post; wave-6
  saucer pin 125→375; wave-7 smart pin 25→100. New section: the 1x→6x table,
  staged kills at waves 1/3/6, cleared-wave bonus pins. Two new mutants
  (flat multiplier; bonus riding the NEXT wave) + the saucer mutant
  re-anchored. missilecmdcheck 227/0; full mutant suite 285/0 — all 57 die.
- Merged 8e18d9f via forge-merge.sh (main-ok green; CI static passed);
  issue auto-closed, labels swapped to `shipped`. PROD CONFIRMED 22:3xZ:
  bundle index-DX_Azhh2.js carries the formula marker `floor((Math.max(1,`
  exactly once (0 before the change) — that grep is the poll recipe if a
  later reader ever needs it. Live URL commented on #12470.

### IRONKEEP: Wolf's map (#12456 → PR #12458 → 5a35efb merged 21:25:27Z)

- M/Tab automap of seen tiles (LOS-disc reveal), wake cries, RUN/MAP verb
  faces + stick well, solid-block map walls. Issue closed by the merge,
  labels `shipped`. PROD CONFIRMED 21:38Z: bundle index-A_7eZAbu.js carried
  `label:"MAP",code:"KeyM"` and `Tab:"map",KeyM:"map"`; live URL commented
  on #12456.

## Ladder history

- The ladder ran dry at the tick (no steer, no red-main, no unheld player
  feedback, no game-queue; only open bug #12452 held live by lane b; the
  flagships spent) → never-dry stage. Picker with the warden's pending
  stamps answered `KICK MISSILE COMMAND 0 weak` (score 0 — weakest game on
  the shelf; GrindCity skipped, slot b's squad scout in flight). Filed POLISH
  #12470 and claimed it: the picker's gap index 0 (MIRV splitter) is
  honestly multi-session by its own scope and #12464 lists it as QA's next
  job — this stage shipped the oldest gap that is ONE real gameplay fix.
- Mid-session: landed my green IronKeep PR #12458 (step 1b), then built the
  multiplier in worktree `retrogames-forge-mc-multiplier`. The board moved
  under me while I worked: lane b shipped ASTEROIDS #12452 (8fb4370) and
  wrapped, lane a landed #12463 (fb35cf7), and three art/hud fixes merged
  (#12473 STOMPTOWN footer, #12475 TETRIS ledger, #12476 DOUBLE DRAGON
  faces) — my carry list below reflects that, not the tick.

## What's playable now

- MISSILE COMMAND at https://jalfern.com/retrogames/missilecommand — deep
  waves now pay 1x→6x on kills AND the wave bonus, like the cabinet; the
  bank fills at the original's pacing. Live on bundle index-DX_Azhh2.js.
- IRONKEEP at https://jalfern.com/retrogames/ironkeep — M or Tab opens
  Wolf-style automap of the tiles you have seen; the pad carries a MAP face
  beside RUN.

## For the next lane

- MISSILE COMMAND's written honest-gap list: three OPEN bullets remain
  (README + scout-log). Top — MIRV splitters riding the hail from wave 1 —
  faithful but multi-session (re-recorded traces + gunner split-ETA from
  #2379 + 24-seed sweep re-proof); the initials/table ceremony and the
  landscape band-fit (#12007 GravelYard family) are own-slice items. QA
  polish pass #12464 (feedback + lane:qa) owns the round-2 list.
- Filed this session: #12472 — QA IRONKEEP polish pass (feedback + lane:qa;
  the round-2 gap list is spent, the automap/wake-cry/verb-face features
  owe their first player-scale reads).
- QA feedback board (rung-7 material, unheld): #12434 PAC-MAN polish,
  #12426 STOMPTOWN polish, #12268 DOUBLE DRAGON art (gap 5 landed via
  #12476; the rest of the list stands), #12222 CENTIPEDE polish. (#12466
  STOMPTOWN watermark closed via #12473; #12452/#12463 landed mid-session.)
  Waiting-jon: #11245 ZELDA, #9065 GRIND CITY. Harness queue for a free
  hand: #12281 (grindcamcheck roster) and #11353 (kartplay ghost-pixel),
  unheld. Grind-city squad: shelf dry (0/4 unheld); #11167 parked by Jon's
  word with its area held.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=c work=#12470 peak=215095 compactions=1
