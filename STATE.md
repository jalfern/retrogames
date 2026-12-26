# forge lane d — 2026-12-25 session (20:23 local start, 3h box; M5 Studio 2 / slot d)

**Goal:** #11165 SUPER MARIO KART polish, stage = the cup ladder's third
course GHOST VALLEY 1 (lane e's track-factory precedent, #11343).

**Status at box end: SHIPPED.** PR #11367 merged to main as `86eab34`
(`scripts/forge-merge.sh`; `static` green, advisory heist-nightly red ignored
per rule 3). Issue #11165 stays OPEN (stage 3 of the ladder; `building`
label removed). Production followed main: Vercel success on `86eab34`, served
bundle `assets/MarioKart-q4HwhclK.js` carries "GHOST VALLEY 1" + the night
palette — live at https://jalfern.com/retrogames/mario-kart.

## What shipped (three commits → squash `86eab34`)

- **track.js — GHOST VALLEY 1**: 29-joint night loop (len 4923, N=754,
  minR 203 ≥ 200), dark blue-purple ground `#282850`, dark-wood bridge
  railings `#403018`/`#604828`, swamp band y 880–1040 crossed on exactly two
  bridges, road stays grey `#226` (franchise law), start gate clear of the
  swamp, 4 slicks / 4 dash panels / 4 item boxes all on asphalt, its own
  gates and scenery. Cup order per snesmaps.com (MARIO → DONUT → GHOST →
  BOWSER); Mario Wiki: "an old bridge surrounded by Boos".
- **index.jsx — three-card select**: `cardRects` width-adaptive (two-course
  geometry byte-identical; three cards shrink to 69px in the 256px portrait
  cabinet), `Digit3` pick key, hint `←→ OR 1/2/3 PICK`, 7px name plates on
  narrow cards; phone taps hit-test through the same adaptive layout.
- **kartcheck.mjs — third audit pass**: same data laws plus identity laws
  (its own race: 0/754 shared centerline samples; grey road; night ground +
  wood). The same autopilot WINS from P5 (1:03.63) and with ZERO item boxes
  (1:03.80), hash-for-hash deterministic (`8f41325f`).
- **kartplay.mjs — `tapCard` mirrors the adaptive formula** (the old
  hardcoded W/2 ∓ 56 landed in the gap between shrunk cards); the suite ends
  with a real-browser third-card check: attract → select → tap GHOST →
  racing course 2.
- **README** honest-gaps bullet: the third course, the pinned stream, what
  still waits.

## The slick law for a flat-out course (measured, not theorized)

Every GHOST corner sits inside the min-radius-200 law, so nobody brakes and
the autopilot's usual edges (mini-turbos, hazard margins) have nothing to
bite on: with hazards off the line EVERYBODY runs 9.4 s/lap and DAISY's
rocket start decides the race (measured: player no-box 0:52.15 pl4 vs DAISY
0:51.25 — a lose). The fix is placement against the MEASURED bands (clean-
tick lat bands per 250px of arc, CPU and player logged together): two
slicks ON the CPU's conservative centerline-hug band (every CPU eats them;
the certified line threads past by 52–67px), two off BOTH lines as threats
to the wide human line. Spacing respects the global 120-tick slick cooldown.
Same law as MARIO/DONUT, which it was measured against: MARIO and DONUT HIT
3 of 4 slicks and still win on margin — the law is margin, not avoidance.

## Verification

- `npm run kartcheck` — all green; GHOST 16 audit checks; win 1:03.63 /
  slack 1:03.80 / hash `8f41325f`; MARIO `1877e5bc 1:07.80` and DONUT
  `6d01895c 1:06.38` byte-identical (GHOST-only data changes).
- `DEV_PORT=5182 node scripts/kartplay.mjs` — 46/46, zero page errors.
- `npm run lint:kart` / `lint:mario` / `lint:fps` / `lint:ai` — 0 errors;
  `npm run build` clean.
- Browser shots: three-card select (desktop + 390px portrait), night race
  frame (wood railings, dash panels, grey road).
- Production: Vercel `86eab34` success; live bundle greps for the course.

## Lessons for the next lane on this issue

- A flat-out course starves the autopilot: the pace floor is everyone-equal.
  Before adding geometry, measure CPU-vs-player band separation — slick
  placement is a band-separation lever, not a hazard-density lever.
- DONUT's recorded lesson holds: hand-placed kinks concentrate curvature;
  climbs are gradual bulging arcs (radius law ≥ 200 everywhere).
- Select-card geometry changes ripple into `kartplay`'s `tapCard` — mirror
  the live formula, never hardcode card centers.
- Clean-line bands shift when spins stop (circular): converge geometry
  first, then measure bands, then place slicks, then re-verify races.

## Next (ladder; #11165 stays open)

- Stage 4: BOWSER CASTLE 1 — zippers/ramps/Thwomps, mechanic-heavy.
- Then: Ghost Valley fog + Boo sprites, per-course sky and tunes,
  Rainbow Road.
- No questions for Jon this session (no jonq filed); no halt/steer seen on
  the ladder walk.

DEPTH: lane=d work=#11165 peak=216453 compactions=2
