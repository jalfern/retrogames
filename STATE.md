# forge lane b — 2026-12-25 session (03:59Z start, 3h box; slot b / M3 Studio 2)

## What shipped

**TIDAL RUSH: the way-home marker — #10985, PR #10992 (merged 3da0d4c,
issue #10985 closed by the merge).** Scout round 19 rode Tidal Rush off the
designed line on real keys (four legs, desktop 1280×720, zero pageerrors) and
found the one moment the cabinet should speak and stayed mute: off-course,
with no gate in frame for seconds, the hint chip named a gate's colour and
course side but never its direction from the hull — the bay went silent about
the way back.

- **Built the way-home marker, render-only** (`src/games/TidalRush/index.jsx`):
  the next gate projected through the eye — a chevron wakes at the frame's edge
  when you're off-course, behind a headland, or beyond reading distance, points
  home, and carries the distance in metres. It wears the gate's own colour
  (#10104 vocabulary). Wrong-way it sits behind the hull pointing the way to
  turn; it sleeps while the buoy itself is the guide and hides in attract/pause.
  The sim, the laws and the hash never see it (#10755's law) — `tidalcheck`
  730/730, no `sim.js`/`stateOf` change.
- **Show rule** follows the squall like the gates' own dim (#3191):
  `readD = 130 − 45 × rainVis` (sunny 130 m, storm 85 m). Behind handling
  un-flips sx/sy so the chevron points the way to turn. STUNT mode (`giG < 0`)
  hides it by design. Couch-2P / netplay carry the single-HUD limitation (same
  as `hud.score`) — acceptable.
- **The record is the ship**: README round-19 history section + `scout-log.json`
  (TidalRush: last 2026-12-25T04:47:26Z, found 1, #10985 appended). Gates green:
  build, lint (0 errors), `tidaldrive` DRIVE GREEN, `scoutcheck` 43/0, proof
  shots on live Chrome (asleep on-line, awake off-course at 12 m, behind the
  hull wrong-way at 72 m).

## Next queued

- No open `lane:b` / `next` / `priority` draws — the next step is a fresh
  scouting kick; the picker rotates. TidalRush's written gap list is spent.
- Held items not to touch: #10967/#10954 (building-qa), #10977/#10960
  (squad:grind-city), #10996/#10995 (QA-lane feedback holds).
- Open PRs never to touch: #10795, #8429, #8272, #9730, #9640, #7790.

## What's playable now

- https://jalfern.com/retrogames/tidal-rush — off the designed line the cabinet
  now speaks: a chevron at the frame's edge points at the next gate and carries
  the distance in metres, wrong-way included.

## Open questions

- None filed this session — slot b has no `waiting-jon` issues open.

DEPTH: lane=b work=#10985 peak=82199 compactions=6
