# Arcade OS pilot — round two (#9840)

Isolated pilot branch. **No merge, no deployment, no catalog change.** The
frozen round-two reference lives verbatim at `arcade-os/round-two/`
(pinned commit `77ece76`, `test.cjs` pins `dist/run.js` by sha256 — the one
addition beside it is a `type:commonjs` shim so `node test.cjs` runs under
this repo's `type:module` root; the frozen dist and test are untouched).

## What the pilot is

`src/pilot/` is a layer in the arcade that re-exposes the round-two idea —
controller / response / presentation as three separate decisions — over six
real games, **opt-in only**: `?pilot=1` (or the stored flag) plus one of the
six registry paths. Every other game, and every one of the six without the
flag, keeps its existing input path byte for byte.

| Game | Consumption (audited) | Layouts | Proves |
|---|---|---|---|
| PAC-MAN | keys, buffered 4-way turns | stick4, keys | four-way turns, no diagonals |
| DOUBLE DRAGON | keys + chords | stick4+buttons, ribbon-zone+buttons | move + attack together |
| COMET DRIFT HD | analog (`padState`, game's steer pipeline stacks) | analog, ribbon | analog corrections, 9% linear baseline, drift reachable |
| MARBLE MADNESS | analog vector (trackball) | analog, tilt | tilt permission, recenter, safe alternative |
| SSX | analog steer + chord | analog+buttons, ribbon+buttons | steer + jump + grab together |
| MISSILE COMMAND | canvas coordinates (`clientToBoard`) | occlusion | scale-aware, occlusion-corrected touch |

Emission rides the existing paths only: synthetic `KeyboardEvent`s (the
VirtualControls path), `padState` writes (the analog path — the pilot is a
third writer with its own tunable dead zone; `setStick`'s shared 12% zone
would stack and make the tuning a lie), and the game's own canvas pointer
handler for Missile Command. No game code changed.

## How to play

```bash
npm install && npm run dev            # any free port
# then open, on a phone or with touch emulation:
http://localhost:<port>/retrogames/ssx?pilot=1
```

Tap the PILOT pill (top center) for the panel: controller layout, response
(dead / curve / gain — provisional, the blind trial is pending), presentation
(size / opacity / hand / place), fullscreen, and the rollback switches.
Fullscreen is one gesture over the whole game (canvas + HUD + controls);
denial is handled in place with a toast. Interrupts (tab hidden, blur, page
hide) release held input first, pause via the games' shared `?` path, and
wait for a tap.

The frozen reference serves on its own:

```bash
cd arcade-os/round-two && node test.cjs     # integrity + sim gates
# serve dist/ from any static server and open it
```

## Checks

```bash
npm run pilotcheck    # 20 Node checks: response math, gates, registry, store, emitter
node scripts/pilotevidence.mjs   # 59 browser checks, needs `npm run dev` (DEV_PORT)
```

`pilotcheck` was proven failable by hand (the Curved cubic term broken → red,
restored → green). The evidence run drives real CDP touch and keyboard events
on a 390x844 phone viewport and writes `evidence.json` + screenshots to
`$FORGE_SCRATCH/pilot-evidence/`; its table is posted on #9840. The interrupt
leg sends `blur` + hidden + `pagehide` together on all six games (Claude's
review, #9840) and was shown red on the frozen `12b5fb3` (8 fails: three
pause presses per triple signal, the player-paused toggle, the tilt
first-reading push) before the state-not-toggle fix.

## Rollback

One switch, three ways: the panel's **PILOT OFF** (clears the store, clears
the URL flag), `?pilot=0`, or simply not being on this branch — nothing here
ever reaches `main`, the catalog, or a default.

## Honest gaps / unverified

- **Real devices unverified**: the iOS tilt permission prompt, real gamepads,
  standalone launch, real-device fullscreen. Everything here is emulated
  (headless Chrome, CDP touch, CDP sensor overrides) — reported as such on
  the issue, per the brief.
- **Not exercised by the evidence run**: the ribbon and ribbon-zone surfaces,
  the `keys` layout, curve/gain switching through the panel, presentation
  sliders, landscape. The surfaces exist and emit through the same paths the
  proven layouts use; they are one drag away from the same proof.
- **Response recommendations are provisional**: the blind stick-vs-ribbon
  trial is pending; nothing in the pilot may be read as a universal
  preference.
- ~~The interrupt pause assumes the game was unpaused when the interrupt hit
  (a game the player had already paused toggles back on behind the overlay).~~
  **Fixed (#9840, Claude's review):** pause is a state, not a toggle — one
  interrupt at a time (a ref; the signals land pre-render), the game's own
  pause state is probed before pressing `?`, and resume only un-pauses what
  the pilot paused. The evidence leg (triple signal, all six games, press
  count) was shown red on `12b5fb3` and green on the fix.
- **The interrupt signals are scripted in the evidence run** (headless Chrome
  cannot truly background a tab). The handlers, the pause and the resume are
  real; the number and order of real-device signals still varies by platform —
  which is exactly why the layer no longer depends on it.
