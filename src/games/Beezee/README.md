# BEEZEE — file boundaries, the rules that matter, and what it cost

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
- **A stung bee drops its load** (`hurt`): the cost of carelessness is the
  trip, not a life — and THE load is the whole trip: pollen spills with the
  nectar (#6932), pinned by the `pollenDrop` knob. Wasps retreat 5 s after a
  sting; the gecko only snaps at bees *loitering slow* by its rock — a fast
  hive approach is the counterplay.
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
- The `else` after `if (!target && mustBank)` bound to the wrong `if` and
  silently overwrote the flee target with a flower choice — four stings later,
  the trace showed the bot hovering *while being stabbed*. Braces, not vibes.

## Harnesses

- `npm run beecheck` — Node, ~0.1 s: winnability per garden (bank ≥3, no
  death, wasps on leash), wind sign, UV gap hover, sprint-vs-walk ground
  gain, the bird's committed strike + lifecycle (#6906), the sting dropping
  THE load — pollen with the nectar (#6932), determinism,
  `--mutate` = wind sign / carry / bank / UV / wiggleGain / sprint /
  pollenDrop flattened, each MUST go red.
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
