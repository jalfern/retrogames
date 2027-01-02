# RALLY CO-DRIVER

## Look page (#7548 rule 1)

- **Remember:** a headlight ribbon through night pines — two beams on wet
  asphalt, amber chevrons bleeding into fog, and a ground that stays dark
  but never empty.
- **Technique:** 480x270 world-to-screen quads at SC=1.1, north-up camera;
  road is per-sample ribbons (shoulder, asphalt, centre line), scenery is
  code-cut silhouettes (pines, rocks, bushes) and seeded ground blotches —
  all pinned to road distance, nothing shimmers.
- **Palette and light:** one dusk law — black sky above the seam, dark green
  ground below, a single horizon glow band (#7412); headlights are the only
  light that moves, fog cut is an honesty law (the road stops existing).
- **The one thing with real care:** the road itself — crest-hiding geometry,
  severity-scaled mouth posts, tail fade behind the car; every other layer
  exists to keep the ribbon readable.
- **Must not look like:** FIRE CREW (city glow and ember particles) or
  TOYBOX GP (bright kart-track colours). Rally stays near-black: the road
  and its posts are the only things allowed to catch light.
- **Ours:** stage geometry, posts and ground law are our own pure-seed code
  (`stage.js`); V-RALLY's talking co-driver is the feel bar, never a model.

## Engine notes (#1251)

Original 2P night rally: the road hides itself behind crests, and the
co-driver's pace notes are the only thing that tells you what is over the
next hill. Closest original: V-RALLY's talking co-driver, rebuilt as an
information-split co-op. Pure sim: `sim.js` / `stage.js` / `calls.js`
(Node-importable, zero DOM, zero Math.random — the seed drives everything
the sim consumes).

## Track space

The stage is a CLOSED loop in arc length `s ∈ [0, L)` (L = 9000, 1800
samples). The car's state is `(s, lat, v, align)` — progress along the
ribbon, cross position (+ right), speed, steering angle. No win-by-reach
to game: the stage ends when two laps are done and the only score is the
clock. Curvature `k(s)` is smoothed (9-sample window); corners are local
|k| maxima above an 86th-percentile gate with a descending flatness floor
and a L/40 minimum gap, severity by magnitude thirds. Every seed has
>= 10 corners (rallycheck pins it for 5 seeds; seeds 1..40 measured 10-15).

**The start-line law (#11980):** a stage never opens on a corner's heels.
`makeStage` re-pins the line to the MIDPOINT of the longest straight
between consecutive corners (the wrap gap included) and rotates the sample
grid so that point becomes s=0 — a pure re-parameterization: the ribbon,
its curvature, its hills and the corner set are byte-identical, zero rng
draws, the determinism law untouched. The driver gets a real run-in to
feel the car's grip on before the co-driver's first note has to land
(LAKE opened 35 units past the line on a sev-2 corner — the first call
fired on tick 0; it now opens 740 units out, shelf minimum 505, and the
co-driver is silent at GO on every seed). Lap 2 rides the same straight:
the line sits mid-gap, half run-out from the last corner, half run-in to
the first. rallycheck pins the law (first note >= half the longest gap
± one sample, >= 400 units, silent at GO — 10 gates) and re-proves the
win gate on every stage.

Two detail harmonics (freq 6..9 and 10..13, small amplitude) are added to
the three base shape harmonics (2..5) so no seed can coast under the
corner floor — the base harmonics alone give only ~7-9 corner zones per
loop (seed-proven 2026-10-31).

## Crests are honest

`visibleAhead(st, s)` marches the sightline from the driver's eye
(elevation + EYE=14) against every intermediate sample; the road simply
does not exist on screen past the first hill that eats the line of sight
(hard fog wall FOG_RANGE=430 as the flat-ground ceiling). rallycheck
proves per seed that at least one crest hides the NEXT corner — the
co-driver's notes are load-bearing, not decoration.

## The co-driver's job

A CALL is `{ dir: -1|0|1, sev: 1|2|3 }`. Three sources, one judge:

- **cpu** — `decideCoCall`: calls the next corner it hasn't called for,
  once, at a lead of `170 + 95·sev` units. Honest by construction.
- **human keys** (seat 2, desktop) — QWE = left 1/2/3, ASD = right 1/2/3,
  Z = straight; a rising edge on the pad through `coCallFromPad` (the same
  detector the CPU's pads flow through).
- **voice** (V opens the mic, #1247 consent) — `parseCoCall`:
  "left two", "hard right", "straight on" → call.

Every call is LINKED to the next un-called corner it names (within 700
units) and stamped in the ledger; when the car passes the corner it is
graded: called before LATE_WINDOW=45 → correct, inside it → late, never
→ missed. The pace card (top-left HUD) is all the driver knows.

## The driver's physics (per tick at 60 Hz)

- throttle ACCEL=0.055 to VMAX=4.6, DRAG=0.995, brake 0.09; handbrake
  (A) looser turn, slower.
- `DRIFT_K=1.8`: a curve of curvature κ flings the car outward
  (`lat += v·sin(align) − v²·κ·K`) — corners are real; the autopilot
  counter-steers proportionally to lat (a human keeps the line honest
  without knowing the radius).
- off the ribbon (|lat| > ROAD_HALF=26): OFF_DRAG=0.965, speed cap
  OFF_CAP=2.5, every tick counted for the stage report. The streak lives
  on the car (`car.offFor` — ticks since the wheels left the asphalt; it
  rides the host snapshot and is deliberately absent from `stateHash`, so
  replays and datasets stay stable), and the shell names it in-run (#11980):
  a flashing OFF-TRACK box with the streak seconds, one rate-limited
  co-driver call per excursion, and a gravel rattle under the engine.

## CPU pair (attract demo, the harness's fair play, the RL seat)

`cpuDriverPad` obeys HUMAN rules: it reads ONLY the pace card and the
visible road (`visibleAhead` + `cornerAhead`), never the stage truth past
the crests. rallycheck's win gate is this function: the CPU pair finishes
two laps on all five curated stages (~133-153 s stage time, <= 6% off-track
ticks, co-driver calls 100% correct).

## Determinism

`state.hash` = FNV-1a over the quantized sim state (the same digest the
recorder banks). rallycheck: same seed + same pads → same digest;
different seed → different state.

## Harness

- `npm run rallycheck` — pure Node, 244 gates: stage sanity + crest
  honesty + the #11980 start-line law (line mid-longest-straight, co-driver
  silent at GO), co-driver honesty + ledger, note grammar, determinism,
  off-track penalty + streak, win gate (every curated stage), the #1365 feel signals
  (stepped-RPM gears via `gearOf`, crest `slopeAt` crossings per seed, lap
  splits that sum to the stage time), the #1407 variety signals (the
  weather presets only ever take away — fog ≤ 1, grip ≥ 1; rain flings a
  hands-off corner wider; fair play holds in mist+rain; the NOTES lap strip
  shows only the corners already driven), the #1427 depth signals (the
  checkpoint clock stamps one S-split per lap inside its lap and rides the
  determinism digest; reflector posts vary beyond the studs — severity-scaled
  amber mouths, inside exit count-markers, crest pairs only on true
  reversals), and the #1427 model-seat signals (the pace-card sensor never
  reports a corner past `vis`, crests provably bite the spine too, the brain
  only names `pad` with contract keys, its progress currency is monotonic and
  stalls with a stuck car, and the spine finishes two laps on every curated
  seed with a digest-stable repeat). No dev server needed. Wired into
  CI: the `rally` scope in `scripts/checks.mjs` + the KEYS-gated step in
  ci.yml (the alias existed but nothing ran it — #1395's lesson).
- contractcheck (browser, advisory): `rally-co-driver` is wired in
  `scripts/lib/contractGames.mjs` (2 seats; the pattern holds throttle
  with brief steering).
- The shell (`index.jsx`) renders 480x270, `imageSmoothingEnabled=false`
  at the ribbon's native scale; LITE mode (?lite=1) halves the sample
  step and drops the headlight gradient.

## Stages / follow-ups

- #1365 polish shipped: 3-2-1-GO start lights, lap-line banner + per-lap split,
  gravel roost off-track, body lean into turn-in + brake-flare tails, headlight
  bloom down a crest, chevron pop-in, seeded roadside silhouettes + start-line
  grandstand, stepped-RPM gears, tyre chatter at the grip limit, crest thud.
  The shell owns the fx; the provable parts (`gearOf`, `slopeAt`, lap splits)
  live in the pure sim and rallycheck pins them.
- #1407 stage variety shipped: curated stages (R on the attract cycles five
  named, rallycheck-proven seeds — LAKE/PINE/TARN/MIRE/FELL), weather presets
  (T cycles clear/mist/rain: mist shortens the fog wall, rain also loosens the
  `DRIFT_K` grip law so a hands-off corner flings wider), and the NOTES-card
  lap-progress strip (corners already driven, colored by dir; the rest stay
  dim — it shows progress, never what is ahead). B on the over screen returns
  to stage select; `?stage=PINE&wx=rain` lands a shared URL on a named stage
  in the rain. The provable parts (`WEATHERS`, `CURATED`, `lapProgress`) live
  in the pure sim and rallycheck pins them, including the no-leak law and
  CPU fair play in both wet presets.
- Lobby seats (online co-driver over the relay) — shipped #1448 (stage 2 of 3):
  `net.js` is the pure 2-seat lockstep (host = driver seat 0, guest = co-driver
  seat 1, one seed from the `go`, pads sampled 10 ticks ahead, whole-sim hash
  every 60). `scripts/rallylinkcheck.mjs` (43 gates, `npm run rallylinkcheck`,
  CI `rally` scope) proves codec round-trip, snapshot resync (chunked ≤380
  chars), jitter (stall-not-desync at a 128 ms leg), walkaway→CPU degrade and
  rejoin — over the relay's real rules in-memory (relay/core.js, fake clock).
  A static shell audit (tier 8) pins the wiring the protocol can't see: the
  shared `<Lobby>` overlay mounted, socket closed on unmount, guest touch pad
  carries the severity modifier (A/B = sev 2/3 over arrow taps), host tap/Space
  kicks the room. Mutant: walkaway never demotes → 4 gates RED.
  Join flow: `/retrogames/rally-co-driver?net=host` (code on screen, QR,
  share link) / `?net=join&room=CODE`; guest plays seat 1 only (QWE/ASD/Z keys,
  arrow taps on the pad, V voice) — the driver curates stage + weather.
- #1448 recorder-backed VU shipped: `voiceCapture.startLevelMeter()` opens the
  mic alongside speech recognition (Chrome shares it), drives the shared
  `#vc-vu` bar (#1257 markup, now `ensureVuBar()`) live until V-mode stops,
  and records NOTHING — no MediaRecorder, no bytes, badge stays LISTEN ≠ REC.
  Gated on the engine (no recognizer = no second mic held open) and on
  #1247 consent (called only after a YES). Rally opens it on V-after-consent,
  voice-stop closes it (no orphan mic); `__rallyTest.vuBar()/vuLevel()`
  expose it. rallylinkcheck tier-8 static audit +7 (43 → 50): import, open
  after badge, close on stop, hooks, export, records-nothing honesty,
  one-bar markup. RED on the pre-fix source (the natural mutant).
 - #1711 live take proof: `npm run cooptakes -- --game=rally` drives a
   `?seat=model` run phone-shaped (consent gate, seed-birth recorder, a full
   pace-brain lap), lands the take in relaysim and replay-verifies it through
   `plaicraft:evidence` — and the take says so honestly: seat 0 stays `model`
   (the #2058 humanSeats:false opt-out proven live, not just pinned).
 - #1711 human seat leg (11-19 audit item 2): `npm run cooptakes --
   --game=rallyh` drives the SAME record path with seat 0 on the KEYS — a
   fair-rule controller (reads only `senseRally`: pace card + road visible
   past no crest, mirroring `cpuDriverPad`'s decision law) answers through
   real trusted key events until FELL (seed 42) finishes its two laps by its
   own rules. The take must land seat 0 `human`, seat 1 `cpu`, voice on, and
   replay-verify; a Node pre-flight proves the controller finishes (~144 s of
   stage time measured) before the browser spends its minutes. The label's
   honesty is mutant-backed: `--mutant=launder` hardcodes the seat-0 ternary
   to 'human' and the `?seat=model` leg goes RED (a brain-driven take riding
   in as a thumb is named as the harm — #2142's laundering direction).
- #1427 depth shipped: a checkpoint clock (one time-control mark per lap at
  the midpoint of the straight farthest from the start line — `controlS` is
  pure geometry, far from any corner, weather-stable; since #11980 the line
  itself sits mid-longest-straight, so the mark rides the next-longest
  straight; crossings stamp S-splits, echoed as a
  `S1 IN nnn` countdown in the HUD, a banner at the mark, and `S1 · S2` lines
  on the over screen) and reflector-post variation (`postsFor`: severity-scaled
  amber mouth warns — sev 3 gets a third post, inside white exit count-markers
  past hard apexes, and matched crest pairs at true slope reversals). Both are
  pure sim data, rallycheck-pinned (86 → 127): S-splits sit inside their laps,
  the clock rides the determinism digest, exit markers live on the inside,
  crest posts only on real terrain reversals.
- #13303 gap 4: posts render as hardware, not confetti — each post is a
  cool-slate stake (`POST_POLE`, off the olive ground hue) standing on the
  shoulder with its reflector head riding the top, drawn up-from-the-ground
  like the pines (#4737); the head is severity-scaled (amber stake
  `5 + 2.5*sev` world units tall with a 3px head at sev 3, exits `3 + 1.5*sev`,
  crests 6) so a sev-3 mouth visibly out-ranks a sev-2. `POST_CORE` still
  burns the hot core up close; the `postsFor` data law is untouched.
- #1427 model seat shipped: seat 1 runs the docs/AI.md spine —
  `sensors/pacecard.js` (`senseRally` → Percept: pace card as the message
  channel, corners only through `vis`, ego pose, laps) and `agent/pacebrain.js`
  (`createPaceBrain` — AgentLoop contract: sense/step/skills/progress; one
  skill `pad` emitting the contract's driver keys). `?seat=model` hands the
  seat to the spine in the browser; `__rallyTest.modelSeat()/sense()/modelPad()`
  expose it for nightly/RL soak. rallycheck proves honesty and 2-lap wins.
- #1427 voice field QA shipped: the spoken grammar takes the accent mis-hears
  a recognizer produces ("left tree"=L3, "right free"=R3, "write two"=R2,
  "too left"=L2, "won"=1); NEGATION is silence ("no left", "not right three",
  "no three" fire nothing — a negated note played as a note is worse than
  none; mutant-proven: dropping the rule reddens 3 gates); "caution"/"crest"/
  "blind" is a warning word — alone it is a CAUTION card (dir 0, sev 2,
  amber, low double beat, links to no corner), with a side it floors severity
  at 2 and stamps the call `crest`. #1263 mic-badge parity: voiceCapture now
  exports `acquireListenBadge()` — the shared refcounted dot shows LISTEN
  (blue) while speech recognition holds the mic, LISTEN ≠ REC because
  recognition is not recording. Rally takes it on V-after-consent, releases
  on stop/unmount; `__rallyTest.micBadge()` exposes the state. rallycheck
  152 → 169.
- #1257 honesty gap CLOSED (#1448, above): the mid-race VU bar now rides a
  live analyser stream alongside recognition — level only, nothing recorded.
- A `rallyplay` browser-drive gate could mirror sosplay if the lane needs
  a second surface.

## Dataset model (#1712 S2 — `model.js`)

`model.js` is THE seat-senses definition: 41 features per tick per seat
(`FEAT_NAMES`), the same doctrine as Gauntlet/FloorBoss/BombDefuse. Rally is
the one dataset title that splits INFORMATION, not effort, so the vector has
three blocks: shared car/sky facts (v, lat, align, off, lap, weather, vis,
progress, the notes ledger), a DRIVER block (the nearest corner the headlights
admit via `cornerAhead(..., gs.vis)` + the nearest heard card note), and a
CO-DRIVER block (the pace-book truth: next un-called corner's dir/sev/dist,
its call stamp, ticks-since-call). The shell's no-leak law survives the
dataset: driver rows carry zeros where the pace book lives and vice versa —
a trained driver can never learn what the crest hides, and `datasetcheck`
pins both the partition and the crest honesty on a rain pure-CPU stage.
Weather is NOT seed-fixed: takes stamp `rules.weather` at seed-birth, and the
adapter rebuilds from it (otto's rain rows read rain — verified wet by THE
engine). `ADAPTERS['rally-co-driver']`; the rally adapter-bypass mutant goes
RED in `plaicraft:datasetcheck`.

## Honest gaps (scout round 1 — 2026-12-27, slot c, #11980; round 4 updates 2026-12-28)

Played as a player: attract on desktop, an honest two-lap desktop run on real
keys (splits 132.8 s + 130.8 s, over screen reached, zero page errors), the
co-driver seat trial (C + QWE/ASD/Z calls land in the ledger), and phone
390×844 + 844×390 with trusted CDP touch. Held against V-RALLY's talking
co-driver and `docs/ART.md`. What a player would notice:

- **CLOSED (#11986, a08cf6e) — PHONE: the driver has no hands.** The registry
  declared no pad (#4331 dropped the whole pad over the guest-only "3"), so on
  a phone the only touch control was the default A face. The registry now
  carries a `stick` pad — one thumb on the floating stick is the whole driver
  (steer + throttle); the guest "3" stays in the component's secondAction
  where #4331 put it. Verified in `src/config/games.js` (round 4).
- **CLOSED (#11986, a08cf6e) — the phone A face reads FIRE.** The pad now
  declares `aLabel: 'HANDBRAKE'` — the game's own verb for A ("SPACE /
  A-button: handbrake"), not a FIRE face the game never has (the #11970
  family, verified in the registry round 4).
- **CLOSED (#12026, 332803b) — off-track is silent until the report.** The
  HUD now carries a live OFF-TRACK callout (index.jsx, the `OFF-TRACK` draw
  near the help row) while you are lost in the dark — the co-driver keeps
  calling ahead, but the chip tells the driver the road has gone.
- **CLOSED (#11980, round 3) — landscape collides the HUD with the chrome.** At
  844×390 the canvas went full-bleed (width:100% + aspect-ratio cover-crops a
  390-tall shell to 844×475) and the LAP/clock block drew under the
  PAUSE/PADS/WATCH chrome, the speed line cropped off-screen. Fixed with the
  house --shell-h cap (TidyBot/GravelYard family): the stage letterboxes
  (551×309 at 844×390), the whole frame is visible, the right cluster clears
  the chrome column (x≥720) and the speed line returns; rallycheck §9 pins the
  geometry.
- **CLOSED (#11980, round 4) — the narrowest landscape (667×375) touched the
  WATCH pill and the pad A face.** Measured before the fix: the stage is
  524×295 letterboxed at x≈71, the cluster's right edge lands at x≈585
  against the pill's left edge at 543 — the LAP tail and the clock drew under
  the pill, and the km/h label hid under the HANDBRAKE face. Fixed with a
  chrome dodge instead of a smaller cap: `updateHudInset` converts each
  chrome overlap in the letterbox margin to stage px (8px gutter, 160 clamp),
  drawHud anchors the right column (LAP/clock/BEST/S#IN) and the speed row
  (bar/number/unit move together) inside the clearance. Measured after:
  inset 55.6/37 stage px at 667×375, all overlaps false, 844×390 and up
  compute inset 0 (unchanged); rallycheck §10 pins the geometry.
- **CLOSED (#11980) — the first corner sits on the start line's heels.** On
  LAKE the first note was load-bearing ~3 s after GO: no straight to feel the
  car's grip before the co-driver's first call had to land. The start-line law
  (Track space above): the line re-pins to the midpoint of the longest
  straight between consecutive corners and the sample grid rotates with it —
  LAKE's first note moves 35 → 740 units (first call fires after 475 u of
  travel), shelf minimum 505, co-driver silent at GO on all five seeds, lap 2
  rides the same straight. Pure re-parameterization: ribbon, curvature, hills
  and corner set byte-identical, zero rng draws. Proof: rallycheck 244/0 —
  10 new gates pin the law (half-gap ± 1 sample, START_CLEAR 400, silent at
  GO) and the win gate re-proves the CPU pair on every stage (133.4-153.2 s,
  calls 100% correct).
