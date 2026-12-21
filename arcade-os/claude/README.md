# Arcade OS round 1 — Claude's entry

Branch `claude/arcade-os-round1`, folder `arcade-os/claude/`. Static, self-contained: `index.html`, `run.js`
(the fixed course, byte-identical to commit `165d04c`, sha256 `e2f0f683…`), `manifest.webmanifest`. No dependencies,
no network, no private data. Serve the folder with any static server and open `index.html`.

Nothing outside this folder is touched. No production code, catalog or check changes.

## What you can do in it

- **Tap once and you are driving.** The course is drawn on first paint; nothing covers it. The controller's
  one-line hint appears during the first run with each controller, for three seconds, then never again.
- **Four touch controllers**, one tap from the menu (☰) or the chip under the HUD. Changing one restarts the course.
  | Controller | Course mode | How |
  |---|---|---|
  | Thumb slide (default) | flow | Drag a thumb anywhere; the stick appears where you touch and its centre follows your thumb, so you never run out of travel. BOOST and BRAKE under the other thumb. |
  | Follow finger | point | Touch the road and the car goes under your finger. A second finger anywhere is BOOST. |
  | Tap lanes | step | Tap the left or right side for one lane. Fast double taps are queued, so two taps are two lanes. BOOST and BRAKE in the bottom corners. |
  | Tilt | flow | Tilt like a wheel. Both thumbs rest on BOOST and BRAKE. Asks for motion access inside the tap that starts play. |
- **Keyboard and gamepad are always live**, with no setting: arrows or A/D, Shift or Up to boost, Space or Down to
  brake, Esc to pause, F for full screen; left stick or d-pad, A boost, B/X brake, Start pause.
- **Swap hands** mirrors the buttons. **Reverse tilt** exists because the tilt sign in landscape is an assumption.
- **The menu shows your best run per controller**, so the controllers can be compared on the same course.
- **Screen.** The canvas always covers the whole viewport, under the notch and the home indicator; HUD and buttons
  stay inside the safe area. Where the browser has a full-screen API there is a ⤢ button and an optional
  "go full screen when I start". Where it does not (iPhone Safari), the menu says how to add it to the Home Screen,
  and when launched that way the page knows and drops the full-screen controls.
- **Interrupts** (rotation, tab switch, incoming call, leaving full screen) pause the run, clear every held input
  and wait for a tap. The screen is kept awake while playing, which tilt needs because it has no touches.
- **"This device, observed just now"** at the bottom of the menu: the real viewport, safe-area insets, launch mode,
  full-screen and rotation-lock support, tilt permission and sample count, wake lock. One button copies it.

## Key decisions

1. **The controller is the player's choice, the default is the game's.** A game declares the controllers that suit
   it and a fallback (`GAME` at the top of the script). The player's last choice for that game wins, then their
   last choice anywhere, then the game's default.
2. **A controller is a mapping, not a layout.** Each one turns pointer events into the same three values the course
   asks for (`x` or `target`, `boost`, `brake`). The game never knows which is in use. That is what makes them
   swappable mid-session and what would let one implementation serve every game.
3. **No screen before play.** Help is one line during play, once per controller. The full list is behind the menu.
   (This is a correction of a mistake already made in production: the first-run controls card, #8329.)
4. **Full screen is offered, never taken.** A normal tab plays at once. Auto full screen is a setting the player
   turns on, and it rides the same tap that starts play, which is the only moment browsers allow it.
5. **Rotation is handled, not forbidden.** The game plays in both orientations and re-fits. Locking is an option
   where the browser supports it; there is no "please rotate" wall.
6. **The page reports what the device really did**, because most of what matters here cannot be emulated.

## What is observed, what is emulated, what is assumed

**Observed on a real device: nothing yet.** I have no phone. Everything below marked emulated ran in desktop
Chrome pretending to be a phone. The menu's device report exists so a real phone can replace these lines with facts.

| Claim | Status |
|---|---|
| Canvas fills the viewport in portrait and landscape; first paint is the course; one tap starts | Emulated (`verify.mjs`, 15 checks pass) |
| Each controller clears all 20 gates through its own event path (pointer, device-orientation, keyboard) | Emulated |
| Blur and rotation pause the run and clear held inputs; buttons stay on screen after rotating | Emulated |
| iPhone Safari has no full-screen API for pages, so Home Screen launch is the only full-screen route there | Assumption from platform documentation; not observed |
| `viewport-fit=cover` plus `black-translucent` draws under the notch in a Home Screen launch | Assumption; not observed |
| Safe-area insets keep HUD and buttons clear of the notch and home indicator | Assumption: desktop Chrome reports all insets as 0, so this path has never run with real values |
| `100dvh` tracks Safari's collapsing toolbar without a jump | Assumption |
| Tilt: iOS grants motion when asked inside the starting tap; the left/right sign in each landscape direction | Assumption. Tilt also needs HTTPS on iOS; over plain http it will report "no tilt signal" |
| Rotation lock works only in full screen on Android Chrome, and not at all on iOS | Assumption |
| Wake lock keeps the screen on during tilt play | Assumption |
| Thumb reach and button sizes are comfortable | Not testable without hands |

## How this would fit the existing arcade (feasibility)

What is already there, from reading `main`:
- `index.html` already sets `viewport-fit=cover` and the Apple web-app tags; `public/manifest.webmanifest` already
  says `display: fullscreen`. **There is no use of the Fullscreen API anywhere in `src/`.** So Home Screen launch
  is already half built, and browser full screen is entirely new.
- `src/config/games.js`: 102 games carry a `pad` entry with `layout` (`stick` 52, `dpad` 42) and `supports`
  (`stick`, `dpad`, `tilt`, `pointer`, `full`). That is the per-game declaration this design needs; it already exists.
- `src/components/VirtualControls.jsx` draws the pad, already reads device orientation for tilt, and dispatches
  keyboard events (`Arrow*`, `Space`) that games listen for. `GamepadBridge`, `LinkPads` and `padVerbs` sit beside it.

What I would change, smallest first:
1. **A full-screen and screen-facts module** (new, small, no game changes): the ⤢ chip, the opt-in auto setting, the
   Home Screen tip on iPhone, wake lock, and the interrupt rule (pause and clear inputs on rotation, blur, exit).
   It lives in `App.jsx` next to the existing chips. Low risk. This is the part I would pilot first.
2. **A controller picker in the pause overlay**, listing what the game's `supports` allows, remembering the choice per
   game. `VirtualControls` already switches layouts; this adds the player's say and persistence.
3. **Two new mappings in `VirtualControls`:** "follow finger" (pointer) and "tap lanes". Both still end in the
   key events games already read, so no game changes for digital games.
4. **The hard part, and the honest limit:** games receive key presses, which are on or off. Thumb slide, tilt and
   follow-finger are analog or positional. `padState` already carries analog values for a few titles (SSX reads it).
   A game gets real analog steering only if it reads `padState`; otherwise it gets a thresholded press, which feels
   like a d-pad wearing a costume. So analog controllers should be offered only on games that declare they read
   them. In the six-game pilot I would pick at least two such games and two digital ones.
5. **Do not put a controller in a game.** Sunset Run's API (`tick(dt, {x, target, boost, brake})`) is the right
   shape. New and flagship games should take that shape; old games keep keys.

Limits of this entry: one game, one course, three inputs. It says nothing about games needing two sticks, four
buttons, or text. The layouts were tuned by eye on screenshots. The linked-phone pad (`LinkPads`) is not considered.

## Verify

```
python3 -m http.server 8795 --directory arcade-os/claude
node arcade-os/claude/verify.mjs http://127.0.0.1:8795/index.html arcade-os/claude/evidence
```
`evidence/verify.txt` and eight screenshots are committed. Run from the repository root (it uses the repo's
`playwright-core` and the system Chrome).
