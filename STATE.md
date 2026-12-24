# forge lane d — 2026-12-24 session wrap (00:17 PST start, 3h box; slot d / M5 Studio 2)

## Shipped this session
- **EMBERWOOD: the Ember Heart card keeps a resumable save (scout round 28,
  #10671, PR #10682 → 5d535b8).** Played as a player on desktop (1280×720,
  real keys) and phone (390×844, real CDP touch), hunting the player-driven
  win path end to end: THE MAW killed in its thorn window + the HEART
  CONTAINER chest (maxHp 3→4), THE CINDER WYRM killed on the arrow law (2
  open-maw staggers + 2 carves) + the EMBER HEART card + CLIMB ASHFELL on the
  real N key, THE HOLLOW KING's vent (2,2) sealed on a real-key gale, THE
  CINDERHAWK's roost taps + stoop dodges. 0 pageerrors on every leg.
- **The gap (found: 1):** the win loop cleared the save the instant ANY win
  card showed. For the DAWN card that is right (the tale is told). But the
  EMBER card is mid-journey — act two lives on the same card — and autosave
  (every tick once a boss is down) had a fresh save ready at the chest. The
  loop destroyed it on sight, so the card's own "ANY OTHER KEY ENDS THE TALE"
  turned one fumbled key into total progress loss: attract with no CONTINUE,
  the heart and the whole act-one journey gone. Proven live pre-fix.
- **The fix:** the ember card now writes the act-two-ready state (a saveState
  snap with win=false, heart taken, the lair position) instead of clearing;
  the dawn card keeps the old clear. Proven live post-fix: CONTINUE resumes
  exactly where N would have.
- **Gates:** eslint 0, `emberwoodcheck` 526/0, `npm run build` clean, plus the
  win-card proof driver (scratch) reproducing the trap pre-fix and closing it
  post-fix.

## Harness notes (advisory, not chased)
- The round-28 driver's act-two legs ended on driver limits, not game gaps:
  the heart-door steerTo pinned on the shrine's interior walls (the door law
  is open once emberTaken is carried), the second vent + mantle + King-kill
  cascaded from one unsealed vent and a hero death, and the Cinderhawk kill
  leg ended on a respawned hawk after stoop deaths. Logged as round-29 driver
  lessons in the README, not chased.

## What's playable now
- `https://jalfern.com/retrogames/emberwood` — take the Ember Heart and press
  the wrong key anyway: the tale still ends, but CONTINUE LAST JOURNEY is
  there and resumes act two where CLIMB ASHFELL would have.

## Open questions
- None. No `waiting-jon` issues filed this session.

DEPTH: lane=d work=#10671 peak=215037 compactions=1

## Next lane
- EMBERWOOD round 29 (scout rotation): finish the act-two legs round 28 left
  on the driver — the heart-door pathing (goto to the doorstep, not a blind
  steerTo), the second vent + mantle strip + Hollow King kill, and the
  Cinderhawk kill. The win-card save law is closed; don't re-hunt it.
