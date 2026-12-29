# BEEZEE — file boundaries, the rules that matter, and what it cost

## Look page (ART.md Rule 1, #7548)

- **Remember this:** kneeling in a summer meadow at knee height — flower rings
  at eye level, wind pushing you off line, the hive rock behind you.
- **Technique:** full 3D (Three.js, screen resolution), first-person cockpit:
  fluttering wings + thorax rim parented to the camera; every texture a canvas.
- **Palette and light:** meadow green with dry-gold patches; warm low sun raking
  the field under a pastel sky; the UV flip repaints the sky violet and lights
  the nectar rings — light is the game's clock (the day cycle drives the SUN bar).
- **The one thing that gets real care:** the flower landing rings — cup heads,
  nectar lights, UV-only radii — the target you read from a hundred metres out.
- **Must not look like:** EMBERWOOD (top-down toy town) or GRIND CITY (urban
  concrete): BEEZEE is a ground-level natural meadow, no structures but the hive
  rock; green carries the frame, never grey.
- **Ours:** our meadow, our bee, our hive; the named originals are feel
  references, never model sheets.

`/beezee` — first-person honeybee flier. Issue #81 (benzenwen): Magic Carpet
meets Bug's Life.

## The split (the heistcheck rule)

- `sim.js` — **pure Node.** Physics, wind, UV radii, webs/wasps/bird/gecko,
  day clock, scoring, and `autopilot` (the attract-mode brain). No three, no
  DOM. `scripts/beecheck.mjs` runs it headless and *proves the gardens are
  flyable* before a browser is opened — the autopilot suffers exactly the
  player's wind and turn limits, so "the bot banks a load" is the reachability
  proof.
- `index.jsx` — the shell: renderer, camera, runtime art (every texture is a
  canvas), input, HUD, DEV hook (`__beeTest.probe/aim`, both read-only).
  It decides nothing.

## Load-bearing rules

- **UV is a landing-ring radius, not a filter.** Deep-cup flowers present a
  `hide * 0.25` daylight radius and `hide * uvBonus` under UV. The harness
  hovers the *gap between the two radii* — daylit collects nothing, UV drinks.
  UV is hold-to-see (V / the pad's UV button); the sky repaint happens on the
  flip (`lastUv` in the loop) — a material swap wired to nothing shipped once.
- **Wind is added to position, not just velocity** (`CFG.windGain`): a 3 m/s
  meadow drifts the hover, which is the game. The sign is mutation-pinned.
- **The wind is gentle OR violent — squalls are the violent half** (#6939,
  #81's clause). Each garden schedules squalls from its own
  `mulberry32(seed ^ 0x5eab5eab)` stream (the world's layout stream is never
  touched, so filed `?seed=N` replays rebuild the exact meadow they always
  did): smoothstep 1.5 s ramps around a 2.0–3.4 s hold, fully inside the day.
  `gustAt(world, t)` is the pure envelope; `windAt` scales the AMBIENT
  magnitude by `1 + (gustGain − 1)·env`, the gain riding the WORLD (#7298: a
  garden may carry its own `gustGain` — CLOVER is the softer teaching garden,
  SUNNHY inherits the CFG default 2.4) — **magnitude only, direction never
  changes**, so the sign convention above stays pinned and the autopilot's
  wind compensation suffers the squall exactly like the player, by
  construction. `gust`/`gustEnd` edge events (0.06 envelope crossing) drive
  the shell's tells: noise-bed + rising sine on arrival, falling sweep on
  release, wind-arrow swell, streak thickening, camera shiver — all rendered
  from `gs.gust`, decided by the sim. Three lessons the squalls bought:
  - **A calm wind above cruise airspeed is an unflyable garden.** The bee's
    cruise is thrust/drag = 3.75 m/s; SUNNHY's old 3.4 base (peak 5.8) meant
    no upwind patch was reachable except in sine troughs — beecheck proved it
    (autopilot banked 1 nectar in a whole day). Base is now 3.0; the violence
    comes from the squalls (peak ≈ 13 m/s), not from a base that makes the
    quiet half unwinnable.
  - **A fixed-direction wind turns the old boundary flip into a trap.** The
    ring bounce used to flip whole velocity (`vx *= -0.3`); at the downwind
    edge the wind pushes outward EVERY tick, so the flip never accumulated
    inward and the bee sat pinned at the boundary (traced 35 s at 0.1 m/s).
    Now only the outward radial component cancels (×1.3) — the bounce and the
    tangential slide stay, inward thrust accumulates, the bee escapes.
  - **The sticky goal must yield to a headwind.** Displaced 30 m downwind by
    a squall, nearest-flower selection sent the bot after a patch 16 m further
    upwind: 30 s against the ring, zero delivered. The hold now drops when
    the flower is >14 m away under >3.2 m/s headwind, and target scoring
    prices upwind patches in metres past 2.5 m/s — a real bee works the
    patch the wind offers.
  - **The first garden is the teaching garden** (#7298, Jon's answer on
    #6951). CLOVER's old 9.6 m/s peak pushed a sprinting bee BACKWARD ~3 m/s
    — a new player who has not learned wind compensation was bullied out of
    the garden. `gustGain` is now per-garden: CLOVER carries 1.5 → worst-case
    peak (2.4+1.6)×1.5 = 6.0 m/s, still under the sprint airspeed (21/3.2 =
    6.56), so holding sprint upwind makes headway even at the peak, and
    cruise drift halves. SUNNHY keeps the hard 2.4 (peak ≈13). The envelope,
    schedule and ambient sine are untouched — same seeds, same meadow, same
    tells. beecheck pins the law: worst peak ≤ sprint airspeed − 0.5, and the
    first garden's gain stays softer than the later one's.
- **A stung bee drops its load** (`hurt`): the cost of carelessness is the
  trip, not a life — and THE load is the whole trip: pollen spills with the
  nectar (#6932), pinned by the `pollenDrop` knob. Wasps retreat 5 s after a
  sting; the gecko only snaps at bees *loitering slow* by its rock — a fast
  hive approach is the counterplay. #8709 made the rock keep that promise: a
  lash that SPILLS the load extends its cool (`CFG.geckoSpillCool`), so one
  carelessness costs the trip and not the life — an empty loiterer is still
  taxed on the normal 2.5–4.5 s cadence, so the rock stays a hazard. The
  GECKO LAW checks + mutant pin both halves.
- **The bird commits to a POINT, not to the bee** (#6906). The dive locks the
  bee's position at commit and flies it ballistically — keep moving and it
  misses, stand in the strike path and it still stings. A pass whose window
  expires **departs and returns on a timer**; it can never become an inert
  shadow. Two probes drove this: the old guided dive was a 15 m/s missile
  against the bee's sprint (closest approach 0.71 m — unavoidable), and a miss
  left `bird.on=true, t=-18` cruising forever. `beecheck` pins the lock + the
  `dive` screech event, flee-survival, stand-still-stings, ballistic
  alignment, and a 60 s shadow-free depart/return lifecycle.
- **The web has counterplay: shake-loose** (#6908). Tangling is still a tax —
  the clock bleeds for `webStuck` — but alternating yaw flips (a rhythm, not
  a mash: holds and one-direction spam fill nothing) shake the web, and a
  full struggle bar snaps you free early with a `freed {early:true}` tell.
  Measured: idle/mash 1.92 s, a 6.7-flips/s rhythm 1.07 s, a fast rhythm
  0.72 s. The autopilot never flips, so the winnability proof is untouched
  by construction; `beecheck` pins idle vs rhythm vs mash and a
  `wiggleGain = 0` mutation must go red.
- **The autopilot holds ONE flower until dry.** "Nearest nectar each tick"
  made it mill between two blooms and starve with a full meadow around it.
  The hold yields to a headwind (#6939 — see the squall rule above).
- The `else` after `if (!target && mustBank)` bound to the wrong `if` and
  silently overwrote the flee target with a flower choice — four stings later,
  the trace showed the bot hovering *while being stabbed*. Braces, not vibes.

## Harnesses

- `npm run beecheck` — Node, ~0.1 s: winnability per garden (bank ≥3, no
  death, wasps on leash), wind sign, the SQUALLS section (#6939 — schedule
  fits the day, envelope full-strength and leak-free, peak ratio ≥
  the WORLD's `gustGain×0.98`, direction preserved at the peak, the autopilot's day
  *suffers* ≥1 squall so the winnability proof is non-vacuous, and
  `gust`/`gustEnd` counts match the schedule) plus the #7298 FAIRNESS law
  (CLOVER's worst-case peak ≤ sprint airspeed − 0.5 — a new player holding
  sprint upwind still makes headway at peak — and the first garden's gain
  stays softer than SUNNHY's), UV gap hover, sprint-vs-walk
  ground gain, the bird's committed strike + lifecycle (#6906), the sting
  dropping THE load — pollen with the nectar (#6932), determinism,
  `--mutate` = wind sign / carry / bank / UV / wiggleGain / sprint /
  pollenDrop / **gustGain flattened to 1** (gentle-only returns), each MUST
  go red.
  Two of the three first-run "survivals" were **bugs in the harness itself**
  (the probe chased its own recomputed offset shut; a print re-called the
  probe after restoring CFG) — another surviving-mutant-that-was-a-test-lie.
- `npm run beeplay` — Chrome, real keys only. Start → steer → UV → **R
  sprint outruns the walk cap** → drink 4 →
  **bank at the hive** (t≈86) → HUD dots/score compared to the sim → gecko
  toll → ledger → tap-to-restart → `?` pause opens the shared overlay, zero
  page errors. The first version banked
  nothing at 20/21: three `evaluate` round-trips per tick put the driver
  below the sim's tempo; one `snap()` per tick fixed it. A driver that thinks
  slower than the world steers nothing. Playwright's `press('?')` also sends
  Slash with `shiftKey:false` — a chord no real keyboard makes — so the `?`
  leg sends the real Shift+Slash chord (#6909).
- Not yet in CI: `beeplay` stays manual/advisory (Chrome); `beecheck` +
  `lint:bee` gate `static`.

## Controls

Arrows yaw/pitch, hold Space/Z to thrust (bees do not idle), Shift **or R**
sprint (the only thing that outruns a wasp; touch pads get a SPRINT hold
button — #6909 made the advertised sprint reachable on both), hold V for UV.
Tap anywhere to start.
While tangled in a web, shake ←→ (alternate yaw) to snap free early (#6908).

Steering answers back (#3150): each steer edge plays a directional wing tick
and the view banks into the turn (`g.bank`, smoothed roll). Both are decided
in `sim.js` (presentation state + `steer` events the shell only renders and
plays) so `beecheck` pins them — physics never reads either.

## Honest gaps

- ~~A stung bee keeps its pollen~~ — **CLOSED (#6932):** `hurt()` spills
  both; a sting drops THE load, pollen included. The `pollenDrop` knob is
  mutation-pinned — flattening it restores the old clinging-dust bug and
  MUST go red.
- ~~The wind is never violent~~ — **CLOSED (#6939):** #81 asked for a wind
  "gentle OR violent"; only gentle shipped (base + slow sine, peak ≈5.8 m/s).
  Squalls now ride every garden on a deterministic schedule — peak ≈13 m/s,
  audible and visible tells, and the winnability proof had to get better
  before the violence could ship (SUNNHY's unflyable calm + the boundary
  trap + the upwind goal chase, all fixed above). `gustGain = 1` is a
  mutation: the audit must notice the violence leaving.
- ~~The driver could not bank~~ — **CLOSED (#6951, 2026-12-13):** the QA driver
  steered straight at the goal and had no sprint capability, so a
  squall over the homing leg made CLOVER unwinnable for it — `banked = 0`
  on every run. The driver now aims at the AIR velocity the bee needs
  (`k·error − wind`, the autopilot's own law: `k = 1.5` close, `2.2` far,
  sprint on `d > 16` and `|dyaw| < 0.6`), real keys only. Same CLOVER seed:
  `banked = 4` at t≈89s, 23/23. A straight-at-goal player still stalls
  ~30–46 m out — that is the teaching beat of the entry garden, not a
  regression. CLOVER's ≈9.6 m/s peak was mechanically fair (wind-aware
   flight + beecheck prove it) — but Jon played the first garden and
called it too harsh for a new player (#6951 item 2, answered 2026-12-14).
   **CLOSED by #7298 slice 1:** `gustGain` now rides the world per garden —
   CLOVER carries 1.5 (worst-case peak 6.0 m/s, under the 6.56 sprint
   airspeed: holding sprint upwind still makes headway at the peak),
   SUNNHY keeps the hard 2.4 (peak ≈13). beecheck pins the fairness law:
   first-garden worst peak ≤ sprint airspeed − 0.5, and softer than the
   later garden's gain.
- ~~No progression between flights — the second meadow was unreachable by a
  player~~ — **CLOSED (#12055, scout round 2):** the attract demo cycled
  CLOVER→SUNNHY via `restart(true)`, but the player path always restarted
  garden 0 (`startPlay` → `restart(false)` → `seed % GARDENS.length` with
  seed 0), so SUNNHY MEADOW — the game's own "hard wind for later gardens" —
  existed only in the demo and in `?seed=` reports, and every flight a player
  ever flew was CLOVER (#7298 asks for "a sense of progress between
  flights"). Flights now progress: `flightNo` counts the completed runs of a
  page load and `restart(false)` reads it — a pinned `?seed=N` still replays
  its exact garden (#1473), and a fresh load still opens on the teaching
  garden. The over card names the meadow the next flight flies. `beeplay`
  pins both halves (the NEXT FLIGHT line + the second flight's garden); a
  mutant `flightNo += 1` took both red.
- ~~The over card's headline dropped the banked count~~ — **CLOSED (#12055,
  same PR):** `finishRun` stored `delivered` while the headline read
  `end.nectar` (undefined), rendering "148 pts ·  banked" with the number
  missing (screenshot-proven in the scout run). The headline now carries the
  count; `beeplay` pins the exact string.
- ~~The phone pad's A face reads FIRE — the bee's own verb is THRUST~~ —
  **CLOSED (#12060):** the registry `pad` entry carries `aLabel: 'THRUST'`
  and the A face wears the #11428 wing glyph (PR #12084 → `caac9b1`, prod
  bundle verified; beecheck FACE-VERB + vpadcheck pin it). The bullet rode
  stale until the #12306 hygiene pass — a strikethrough/CLOSED marker is the
  only thing the gap parser honours, so an unmarked shipped bullet keeps
  answering as open work.
- ~~The ledger lists nectar and score but no pollen column~~ — **CLOSED
  (#12306):** #81's "a leader board for nectar and pollen". The sim counts
  what the hive banks (`pollenDelivered` beside `delivered` — the score
  formula untouched), `finishRun` stores it per run, and the over card's
  headline ("148 pts · 4🌼 · 4✿ banked") and the ledger row both carry the
  ✿ column, the HUD's own glyph. Rows recorded before the column claim no
  pollen — honesty about history. `beecheck` pins the count (spilled ≠
  banked; a second load ADDS), `beeplay` pins the render (new row ✿,
  seeded old-format row none); breaking the counter line took the beecheck
  pins red (165/167).
