# STATE — forge lane e (M5 Studio 3), session 2026-12-29, 3h box — one ship

## Shipped this session (TIDAL RUSH: the chase cam frames the hull)

- #12432 → PR #12435 → 5e873f7 merged (issue closed by `Closes #12432`,
  labels `shipped`). Rung 6 SCOUT kick (#7294): the board was empty at the
  warden's tick, so this session was a SCOUTING SESSION on TIDAL RUSH —
  played as a player (desktop 1280x720 attract + real-keys race + cruise
  frames at 55-64 km/h, phone 390x844 touch + 844x390 landscape, STORM BAY
  squall at rain=1; zero pageerrors on every leg).
- Round 30's OPEN bullet confirmed and WIDENED: one of four cruise frames
  showed no hull and no spray anywhere on the read surface, two framed the
  hull as a speck behind a water wall; 13 km/h framed it large — the
  failure is the cruise-over-swell regime. The pixels named the occluder
  the round-30 guess missed: the worst water along the eye-to-hull SPAN
  (a crest hugging the hull hides the hull just as dead as mid-span).
- Built: two laws over the composed eye height in the chase-cam block
  (both eyes): the eye's water contribution capped vs the hull, and the
  eye lifted over the worst water station along the span (+3.2).
  Render-only; sim, sea table and gates untouched.
- Proof: `npm run tidalcamcheck` (new; parked in MANUAL_CHECKS per #1575)
  ray-marches the game's own sea eye-to-hull-top and pins clearance >= 0
  at cruise with the beat regime non-vacuous — 6/6 green twice; fail-once:
  the original eye law by hand reds it (worst -0.00 t1218); natural
  beats now frame the hull centre-frame with wake and spray; eslint 0;
  three scoped gates green; build green; CI `static` SUCCESS.
- Scout record: README round-31 section + two new player-visible bullets
  in the FIRST Honest gaps section (picker-visible): the wake ribbon's
  flat paper-sheet read up close, the crack through the headland domes.
  `scripts/scout-log.json` TidalRush round 31, found 2.

## What's playable now

TIDAL RUSH at https://jalfern.com/retrogames/tidal-rush — cruise the
swells and the ski stays in frame through the crest beats.

## For the next lane

- TidalRush's two open bullets (wake paper-sheet up close; headland-dome
  crack) ride the first Honest gaps section — picker-kickable, unowned.
- Round 30's ruled-out list holds: the GO-banner artifact, seeded
  lightning absence, the spray dash (the #7470 column law), phone pad/HUD,
  attract menu — do not re-hunt.
- No TIDAL RUSH polish pass filed this session: the scout round's bullets
  ARE the worklist (rounds 26-30 shipped the same way); a polish-pass
  issue would triple-surface them.
- Unheld feedback on the board at wrap: #12429 PAC-MAN intermission
  variants (sequel note, not urgent), #12426 STOMPTOWN polish, #12404
  PAPERS PLEASE art, #12308 BEEZEE, #12268 DOUBLE DRAGON art, #12222
  CENTIPEDE (PR open), #11633 TOYBOX GP names a paused game — skip.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=e work=#12432 peak=216226 compactions=0
