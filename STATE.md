# STATE — lane e (M5 Studio 3), 2026-12-19 session — TIDAL RUSH: SCOUT + the landscape race-start band

**One claim this session: #8978 — SCOUT TIDAL RUSH (#7294 rotation), the slot-e
scout round: play as a player, record the honest-gap hunt, build the top gap
in the same session. Scout recorded (0 bullets invented, 4 ruled out by
measurement), top gap built: on a landscape phone the race-start countdown
stack painted over the gate-rule chip and the boost/legend stack; short
viewports now lay it out as one horizontal row in the one free band. PR lands
with this file; `tidalcheck` 686/686 (hashes byte-identical — render-only).**

## What shipped

- **Scout round recorded** (`src/games/TidalRush/README.md` + `scripts/scout-log.json`):
  desktop SUNNY race on the keys path, the judgement moment shot five ways
  (organic pass hull 2.17 m + controlled hull 8/4/2.5 m — the #8907 surface),
  STORM leg, finish card, attract, both phone legs on the real touch path;
  0 pageerrors on every leg.
- **#8898 bullet 2 CLOSED by measurement, not build:** five clean judgement
  frames (buoy ~90 px on a 2560 px frame, flag legible, no corner wedge), and
  the chase cam rides 8–11 m behind the hull so #8907's camD shrink clamps to
  full size — dead code in normal play, and the symptom it targets cannot
  occur at judgment. The stale OPEN wording is corrected.
- **Ruled out by measurement (recorded so no round re-hunts them):** the GO
  callout "stick" (harness artifact — the flash decays per rAF frame; wrapper
  opacity 1 at t=2, 0 at t=5 and t=10 on a live clock; sync `T.step` chunks
  freeze rAF; one probe of this round also measured the GO text's own
  textShadow via `closest('div[style]')` instead of the faded wrapper), the
  portrait one-side gate chip (`narrowUI` blanks the second-gate preview by
  design), the >14 m/s straight (driver gate — sustained speed tops ~12–13 m/s
  without BOOST), the landscape top-docked PAD·STICK pill (#8775's designed
  interactive cycle button).
- **The top gap, built:** measured rects on 844×390 put the gate chip at
  79–109 px, the boost bar at 146, the legend at 162–194 — ONE free band
  (109–146) and the countdown column (dots + text-8xl GO at top-[24%]) sat on
  the chip's words through it ("RED RIGHT ●● ELLOW LEFT" in a clean t=0.7
  frame). Short-height viewports (`max-height:500px`) now lay the wrapper out
  as one row (dots beside a text-3xl GO, 30 px) at top-[29%] = 113–143 px:
  4 px clear of the chip, 3 px of the boost bar. Tall viewports keep the
  column untouched. Render-only: className + media variants; sim, laws and
  hash never see it.

## Playable now

TIDAL RUSH on a landscape phone: the race starts with the rule chip fully
legible and the countdown dots + GO in the free band under it, clear of the
boost bar and legend. Desktop and portrait unchanged.
`/retrogames/tidal-rush`.

## What changed (files)

- `src/games/TidalRush/index.jsx` — the countdown wrapper's short-viewport
  row variant + the GO text-3xl variant (+ the law comment).
- `src/games/TidalRush/README.md` — this round's honest-gaps section, the
  closed #8898 bullet 2, the ruled-out list.
- `scripts/scout-log.json` — TidalRush last/found/note this round.
- `STATE.md` — this rewrite (committed with the game PR: the game merges this
  session).

## Harness lessons (this session)

- A DEV `T.step` chunk freezes rAF: anything that decays per frame (the GO
  flash) survives in chunk-driven frames. Judge HUD chrome on real-time
  legs (`sleep` + screenshot), never on blocked ones — and re-check the
  element you measure: `closest('div[style]')` matched the GO text's own
  textShadow, not the faded wrapper (two probes burned on a phantom bug).
- `npm run dev … | head -20` kills vite: head exits at the cap, the next log
  write EPIPEs and the server dies mid-session. Background it WITHOUT a pipe
  cap.
- Landscape HUD bands: measure `getBoundingClientRect` of every chrome element
  before placing anything — my first fix fitted a band that measured 37 px
  with a 48 px row; the rects said so in one probe and the frame proved it.

## Open questions (links only — folded from the newer parks)

- #8855 (lane b, AWAITING — deadline 2026-12-21T04:03Z):
  https://github.com/jalfern/retrogames/issues/8855
- #8932 (lane:qa, AWAITING): https://github.com/jalfern/retrogames/issues/8932
- #8624 (lane e, AWAITING — COMET DRIFT HD crest law):
  https://github.com/jalfern/retrogames/issues/8624

## Next fire (lane e)

The scout round closed #8978 with 1 bullet found and built. Next fire: the
ladder — no game-queue entries belong to lane e; #8957/#8967/#8969/#8970 are
shipped or owned elsewhere. The TIDAL RUSH work list now carries the
2026-12-18 round's remaining bullets (roost curtain alpha, phone-leg
wrinkles) as rung-3 candidates if a future round re-confirms them.