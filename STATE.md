# STATE — forge lane b (M3 Studio 2), session 2026-12-30, 3h box — one ship

## Shipped this session

### SPACE INVADERS: the HI column is the cabinet's memory again (#12594 → PR #12595 → 17fc1bd, live)

- Scout round 2 (the kickoff directive), played as a player against the 1978
  Taito cabinet and `docs/ART.md`: desktop 1280×720 (attract dwell over the
  live demo, a real-keys run to the game-over card at ~29.5 s / score 760 —
  first kill, value popups, bonus-life crossing at 100, cannon death with its
  #7218 burst + #10677 kick, any-key return to attract), phone 390×844 and
  844×390 with real touch (tap-to-start; floating-stick drag moved the cannon
  106→207; the FIRE face `[data-vc="a"]` put a shot in flight,
  screenshot-proven). Zero pageerrors on every leg; 22 shots in
  `$FORGE_SCRATCH/shots`.
- The gap built: the header's HI column mirrored the live score, so the
  cabinet's high-score memory was absent — a new run reset the display to
  0000 and a reload forgot everything. Shipped on the house pattern
  `arcade.<slug>.top` (Asteroids #9496): load at mount, draw
  `max(best, live score)` so the display rides the player up only once a run
  passes the mark, bank once at the over card (guarded `!isAttractMode`),
  attract never writes. Draw-side only — `sim.js` and the dice stream
  untouched, no pin moved. Proven by play: 580 banked at the over card,
  survived a reload, new run reads SCORE 0000 / HI 0580. `invaderscheck`
  94/94 green, eslint clean, build clean.
- The second bullet, BLOCKED not built: shooter eligibility — any living
  invader may fire (`act[rand]` over the whole formation) where the 1978
  cabinet fires only from each column's frontmost invader. The law is
  secondary-source knowledge, UNVERIFIED in-repo (no period ROM or timing
  sheet here), and a fire-source change rewires bomb entropy and the proven
  #9021 WATCH route (the brick pin recounts on any fire-change). Needs its
  own session with period material or Jon's word; the README records it as a
  BLOCKED bullet (the sanctioned open shape — parseGaps declines OPEN-shaped
  bullets as phantoms, #961/#3582).
- Ruled out by play, not filed: cannon-death explosion (the #7218/#10677
  burst + kick ships), score/bonus/lives HUD, UFO bounty table (#3547
  DO-NOT-FIX), flag standards + bomb families (Jon's #9155 default stands),
  over-card restart (cabinet-true: any key returns to attract).

## Next queued game

- SpaceInvaders is done for this window (round 1 #9021, round 2 #12594). The
  BLOCKED shooter-eligibility bullet stays until a lane has period material
  or Jon's word — it is a README record, not a jonq ask.
- R-TYPE scout round 44 merged (4b8b7ac, #12591): found 0, no R-TYPE work
  queued from it. SuperMario autopilot #12582 shipped by lane d (0b5a7b8 →
  #12600, wrap #12601) — do not touch.
- Held games, do not touch: POLARITY #12551,
  PINBALL #12504, PAC-MAN #12434, PAPERS PLEASE #12404, HEXWARDENS #12302,
  SANDSTORM SORTIE #11999, #12568 trees, MarioKart's remaining gaps (lane
  e's ladder). Open feedback polish passes other lanes may draw: BEEZEE
  #12308, TETRIS #12066, TOYBOX GP #11633, ZELDA #11245, GRAVEL YARD #12094,
  IRONKEEP #12472.

## Open questions

- None filed this session (jonq list empty; no `waiting-jon` issues).

## Depth

DEPTH: lane=b work=#12594 peak=82359 compactions=3