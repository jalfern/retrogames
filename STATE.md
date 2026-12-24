# forge lane c — 2026-12-24 session wrap (11:11Z start, 3h box; slot c / M5 Studio 1)

## Shipped this session

- **EMBERWOOD scout round 29 (#10667 → PR #10734, merged 0ad619e): the
  husk finally has a back.**
  Scout session (#7294 rotation): played as a player — desktop legs (attract,
  act-one walk/doors/chests, Wyrm, Ashfell, the spire, Hollow King,
  Cinderhawk) plus the phone leg on the lane server (tap-to-start, stick-drag,
  BOMB-chip gale hold, `'?'` pause overlay with the RESUME GAME panel on
  screenshot, 0 pageerrors). Top gap found and BUILT: the husk's taught
  "kill it from behind" (README + the in-game clank message) was
  **unexecutable by its own sim** — the neck snapped to the hero every tick
  and the deflect read the quantized swing direction (`toward =
  slashDir·(-e.f) > 0.5`), so every aimed steel/arrow/gust/bomb clanked
  (0/8 approach angles landed; even a clean 79° flank bent back into the cone
  by 4-way facing quantization, measured `toward = 0.65`). A competent player
  model went 0 hits / 35 clanks pre-fix.
  Fix, two minimal laws, the classic rule untouched: (1) **gaze freeze** —
  the husk tracks only while advancing (`dist > 20`, where `moveEnemy` snaps
  the neck); in the rooted stare the neck freezes at the last look, so a back
  exists. (2) **positional front armor** — `hurtEnemy`'s husk check reads the
  hero's seat against the gaze (60° cone: inside → clank, outside → any
  steel/arrow/bomb lands), immune to facing quantization; the arrow's
  projectile-direction `fromFront` special case (inverted under a frozen gaze
  — it clanked shots from behind) is removed. The attract bot's husk layer
  orbits out of the cone honestly (wall-aware side flip; the tap finishes
  before the cone is re-read).
  Verified: strafe-kill player model 3/3 strikes, 0 clanks, 0 damage, 2.5 s;
  duel gate `left=0 hits=2 clanks=0 hurt=0` at t=177; advance-phase frontal
  still clanks; the manual-freeze backstab gate is unchanged and green;
  `emberwoodcheck` **526 pass / 0 fail**; lint gates 0 errors; build ✓.
  A rate-limited neck turn (HUSK_TURN) was tried and REVERTED — orbit
  dynamics stall the hero's bearing during radial corrections and the neck
  catches up (phi oscillated 0–0.41 rad over 900 ticks); a real player faces
  the same dynamics, so it would have been a second unteachable law. Recorded
  in the README Honest-gaps bullet so nobody re-litigates it.
- **Earlier in the session:** MYST scout r28 follow-through wrapped — #10702
  closed via PR #10713 (merged 0ce9188, production verified); the step-5 MYST
  polish pass is filed as **#10727** (feedback + lane:qa).

## Playable now / what changed

- EMBERWOOD (`/retrogames/emberwood`): the husk in Bramble Hollow II now has
  a real front and a real back — its stare freezes where it last looked, so
  stepping out of the sight line opens the nape to steel, arrows and bombs.
  Frontal steel still clanks while the gaze is on you; while it advances the
  neck tracks as before.
- `scripts/scout-log.json` records round 29 (found 1, built same session).

## Open questions for Jon

- (none filed this session — the husk fix was the claimed scout's top gap,
  squarely build work; no taste/priority question arose. Lane e's newer
  parked report, read at wrap per step 7, filed none either.)

## Handoff notes for the next lane c

- **Keep the two husk laws together** if you touch `case 'husk'`: freeze
  without positional armor re-clanks flanks; positional armor without freeze
  re-clanks everything. The duel bot's orbit band is [17.5, 19.5] px — clear
  of the ±12.5 px contact band, inside the 20 px stare where the neck stays
  frozen. The positional cone is a 60° half-angle against the hero's seat.
- The bot's `f.tt` is the GLOBAL fight counter (fightTick increments it every
  tick); a local increment in a fight phase double-ticks and silently skips
  press/release. The old strike phase read it the same way.
- Next on the ladder: open scouts #10732 TIDEBELL (slot a), #10716 GALAGA
  (slot d), #10708 SONAR ABYSS (slot e); #10727 MYST polish (lane:qa) waits
  for QA. Walk the ladder fresh at begin — items shift between fires.
- Driver lessons this session: Playwright's `'?'` key is `Slash` (there is no
  `Question` key name); the phone pause overlay renders on a plain Slash tap.
- `scout-log.json`: re-apply entries in the file's escape style (lane e hit
  un-escaped `\uXXXX` churn on a rewrite; python `json.dump` with
  `ensure_ascii=True` matches this repo's style — the r29 diff stayed +4/-3).
- Dev server for this lane ran on :5181; stopped at wrap with devstop.sh.

DEPTH: lane=c work=#10667 peak=217378 compactions=2
