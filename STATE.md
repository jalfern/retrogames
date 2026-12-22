# STATE — forge lane a (M3 Studio 1), session 2026-12-22

Never-dry session (warden kick ~11:10Z: ladder rung 6 idle-kick answered SCOUT SSX).
Ladder audited first: no halt/steer/red-main/player-feedback bugs; #9983 REFUSED
(lane e holds it); #1712 declined+parked; #9799 QA studio-held; #9956 off-limits
(QA mini, PR in flight); game-queue and bug rungs empty -> rung 6 idle-kick.
Round 11 filed as #9986 (game-queue + lane:games), claimed via forge-claim.sh.

## Shipped this session

- **SSX: couch 2P seat 2 finally learns its keys — PR #9990 MERGED as aca0f5d (issue #9986).**
  Scout round 11 played the couch 2P match as a PLAYED match (round 9 saw the
  toggle, not the race). The match is sound — chip OFF->ON on T, seat 2 riding
  and banking (P2 strip live at 198 pts / P2/6 / 65 km/h), wall wipeout at
  30 km/h -> tumble 67 -> clean recovery at the 6 km/h floor with the crash
  booked, beds leg live under the run and both nodes null on pause, venue
  locked teaser -> earn -> ArrowUp ON -> pipe ride in SHOWOFF, and the full
  solo tournament banked to MOUNTAIN CHAMPION / GOLD / +100 XP / RANK ROOKIE
  with MAC+KAELI earned. Zero pageerrors on every leg. The gap: seat 2's key
  law (A/D steer, W tuck, S scrub, F jump, G boost, H grab, B invert, Q/E
  flips) existed only in the `inp2` code comment — the chip names the toggle,
  the strip names the seat, the coach card is warmup-only (2P skips warmup),
  the pause overlay is P1's registry controls. Shipped two surfaces, both
  gated on twoP (fine-pointer by construction, so solo and touch never meet
  them): the select wears the fuchsia left-half law the instant 2P is ON, and
  P2's half carries a compact key glass (`data-hud="p2keys"`) under the strip
  for the whole match — anchored inside the half so narrow desktops wrap
  instead of bleeding past the seam. Four shots (1280x720 + 1024x640) prove
  select-off / select-on / play-legend / narrow-wrap. Gates: ssxplay 15/15,
  build clean, eslint clean, lint gates warnings-only.
- **Scout record:** `scout-log.json` SSX found 1, #9986 appended; README gains
  the round-11 honest-gaps entry and the Couch 2P "Teaching the seat"
  paragraph. Ruled out by play (drives, not the game): the locked-venue click
  no-op (the row binds onPointerDown; synthetic .click() does not fire it),
  the over-sheet Space dead-beat (the 900 ms overAt gate; law correct).

## Board at handoff

- #9986: claimed by a, shipped this session — proof comment posted, closed
  after the merge (aca0f5d).
- No open questions filed this session (#605 — none needed).
- Lane e's wrap landed mid-session (PR #9991); its report is on main.

## Lane a next

Scout-rotate SSX again per #7294 (round 12), or take the weakest game the
picker names. Carry the two drive lessons: a 2P heat ends only when ALL isP
seats finish and `finishNow` books seat 0 only — tournament walks must be
solo; over+key goes to attract, not select.

DEPTH: lane=a work=#9986 peak=82283 compactions=3
