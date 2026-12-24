# POLARITY

The arcade's polarity-flip shooter: route `/polarity`, 224×288, fixed 60 Hz,
everything drawn and synthesised at runtime. Bullets of your colour are
absorbed into the flux meter, the opposite colour kills you, and the REACTOR's
spinning shell only opens to the shot you are *not* carrying — so the flip is
the win condition.

## Look (ART.md Rule 1)

- **What the player should remember seeing:** a void that changes its mind —
  ground fog pools under the ship and slides cyan↔magenta on every flip, so
  the stage answers the mechanic that names the game.
- **Technique:** 224×288 pixel canvas, `imageSmoothingEnabled = false`;
  faceted `fillRect` hulls (shadow half, lit half, canopy pulse, engine glow).
  Layered fills, never a gradient on a sprite — gradients only for sky and
  field washes.
- **Palette and light:** night, navy, stars — the reason: the void is the
  neutral ground both poles fight over, and the polarity field is its only
  light source. Light family `#cfeaff/#9fe8ff` (cyan), dark family
  `#d878ff/#ff83e8` (magenta); the fighter's white hull is the one neutral.
- **The one thing that gets real care:** the polarity field (#8559) — a radial
  fog under the fighter, hue-lerped across every flip and breathing slow, so
  the flip reads at a glance even mid-bullet-hell.
- **What it must not look like:** GALAGA — the same navy void + stars, but the
  field crossfade on flip is Polarity's; and COMET DRIFT HD — dark neon lanes,
  where here the field is omni-directional under the ship, no lanes.
- **Ours.** The fighter, REACTOR core, darts, weavers and flux nova are
  original designs; the Ikaruga-like rules are the bar for feel, not a model
  sheet.

## Engine

- `sim.js` — the whole game as pure `step(state, input)`; every hostile thing
  is `'L'` (light) or `'D'` (dark); zero `Math.random()` in the sim, so the
  harness audits it in plain Node (`npm run polarcheck`).
- `paths.js`, `waves.js`, `planner.js` — wave scripts, flight paths and the
  autopilot; the attract mode replays the proven run through the real `step()`.
- `hulls.js` — the dart silhouettes (#8613): one geometry source of truth the
  renderer paints and the polarcheck footprint gate rasterises, so the light
  delta and the dark manta can never drift back into one shared shape.
- `index.jsx` — the shell: fixed timestep with catch-up cap, attract/play/
  pause/over, VirtualControls (the pad declares the X/flip B button), the CORE
  strip (#8621 — the HUD's persistent readout of the win condition: shell chip
  + remaining quota per colour), the CHAIN readout (#10820 — `CHAIN ×N` in the
  chain colour from ×2, no timer), DEV hook. All art is renderer-side; the sim
  never sees the painter, so every hitbox is exactly where the sim put it.

## Chain scoring (#10820)

Ikaruga's engine of mastery, in `killEnemy`: consecutive kills of the **same
colour** compound — `pts = base × min(chainN, CFG.chainMultCap)` (cap 8). An
opposite-colour kill re-anchors the chain at 1 in the new colour; death (and
the timeout life-loss) breaks it outright. No timer — the chain lives until
the colour or the pilot changes, exactly as the original. Nova kills pay the
same law (the panic button has a score cost), the chain carries across stage
transitions, and `freeze`/`thaw`/`stateHash` know the chain fields so a scan
mid-chain cannot eat it. The kill event carries `chain`/`chainColor`; the
renderer climbs the kill pitch with the chain and swells the burst. 18 pins in
`polarcheck` (anchor, compound, re-anchor, death-break, cap, freeze/thaw) +
one swap mutant and one `--mutate` text mutant; proven red-before the sim
change.

## Honest gaps

- **CLOSED (#8621, forge slot a 2026-12-18):** the REACTOR's shell quota used
  to live in the ring colour and a 1.25 s toast — the win condition's own law
  was the hardest thing on screen to read mid-fight. Shipped: a persistent
  CORE strip in the HUD (shell-colour chip + REMAINING L/D quota bars, spent
  side dims, visible only while the core lives; the toast now just announces
  the flip) and the reactor body's pip columns flipped to remaining semantics
  with full 5-slot housings — a spent colour reads as empty sockets.
  Renderer-only: `sim.js` untouched, `polarcheck` green, the strip legged on
  desktop 1280×720 and the 390×844 phone viewport.
- **CLOSED (#10796, forge slot b 2026-12-24, scout round 1):** the
  "NOVA READY — FLIP" hint hovered on screen from wave 1 at charge 0/10 —
  the pulse is a running CSS animation (`animate-pulse`) on the same element
  that carries syncHud's inline `opacity: 0` gate, and a running animation
  outranks inline style, so the hint taught players a nova they had not
  earned. Shipped: the pulse moved to an inner span, the gate stays on the
  wrapper — computed opacity is now 0 below full charge and 1 at 10/10
  (proven with getComputedStyle in the scout's nova probe). Renderer-only:
  `sim.js` untouched, `lint:polar` clean, `polarcheck` 165/165,
  `polarplay` 27/27.
