# Arcade OS • round one — controller choice + fullscreen (gpu3090 entry)

Prototype for issue #9725. **Self-contained**: `index.html` (shell: picker, HUD, input,
fullscreen) + `run.js` (the fixed test course, copied verbatim from commit
`165d04c583893d30ee084c7a97cb5a0ecf75fbf6`). No production code, no registry entry,
no build step — serve the folder and open it:

```bash
cd arcade-os-round1 && python3 -m http.server 8080   # → http://localhost:8080
```

## 1. Controller choice

Three schemes, named for what the hand does, each matching one `run.js` input contract:

| Scheme | run.js input | Hand feel | Touch | Mouse | Keyboard | Gamepad | Tilt |
|---|---|---|---|---|---|---|---|
| **FLOW** 🛞 | analog `x` | drag anywhere; road bends with the thumb | drag = proportional steering | hold-drag | ← → held | stick X | optional (permission-gated) |
| **STEP** 🎚 | lane edges (`\|x\|>.45` pulse) | one thumb, lane by lane | swipe ±36px **or** tap a side | click a side | ← → taps (edge-fired) | d-pad ← → | — |
| **POINT** 🎯 | absolute `target` | finger/mouse position = wheel position | drag = direct | move | ← → integrate | stick X | — |

- **Game profiles** (RACER / LANE RUNNER / PRECISION) only set the *suggested* scheme
  (SUGGESTED badge); the player always overrides. Choice + profile persist in
  `localStorage` (`aos-round1`) behind a "remember my choice" checkbox; unchecking gives
  a fresh picker next visit.
- **Mid-run switch** (button, `C`, or from pause/finish): all three schemes run as
  independent parallel runs on one canvas, so switching never restarts or rewinds —
  you pick up the other scheme's run where it was. (Deliberate semantics: a scheme is
  a *style*, and styles keep their own line through the course.)
- Instant play preserved: with a remembered choice the picker is skipped entirely —
  load → driving. First-ever visit sees the picker once.
- Boost/brake are scheme-agnostic: on-screen HOLD buttons (≥44px, safe-area aware),
  ↑/W, ↓/S/Space, gamepad A/B.

## 2. Max screen area

- `viewport-fit=cover` + `env(safe-area-inset-*)` on every HUD/overlay edge: the game
  paints under notch/home-indicator, controls sit inside the safe area.
- Stage height follows `visualViewport` (resize/orientationchange listeners): honest
  height under iOS dynamic toolbars and Android chrome; `run.draw()` self-refits.
- **Fullscreen API** where it exists (desktop Chrome/Safari, Android Chrome): ⛶ button
  or `F`, plus a best-effort `screen.orientation.lock('landscape')` after entering.
- **iPhone Safari has no fullscreen API.** Detected (`!document.fullscreenEnabled &&
  isIOS`); the ⛶ button then explains the honest path: Share → Add to Home Screen →
  launch from the icon (standalone, chromeless — `apple-mobile-web-app-capable` meta is
  set). In a normal tab the page already claims every pixel the browser grants.
- Portrait phone shows a one-shot "landscape gives the road more room" hint; nothing
  is forced. Tab-hide auto-pauses (course pauses by not being ticked).

## 3. Evidence — observed vs emulated vs assumed

**Observed** — desktop Chrome (system Chrome via playwright-core) on the gpu3090 node,
scripted checks, 17/17 pass, zero console/page errors:

| Check | Result |
|---|---|
| Boot, picker on first run (desktop + phone-emulated) | PASS |
| FLOW: held → deflection; release → coast (speed decays) | PASS |
| STEP: one press = exactly one lane; no latch on repeat | PASS |
| POINT: position converges to target (−0.60 → −0.60) | PASS |
| Switch: parallel runs, flow state held across swap | PASS |
| Speed model: base 148, boost → 242, brake → 72, off-road → 62 | PASS |
| Finish overlay at 1700 m; pause overlay; resize refit | PASS |

Screenshots in `evidence/` (01 picker desktop, 02 picker phone portrait, 03–05 the
three schemes, 06 finish, 07 step phone landscape, 08 point phone portrait).

**Emulated** — phone viewports (390×700, 700×390) with `hasTouch`/`isMobile` in
Chromium: layout, safe-area CSS paths and touch-event wiring exercised, but this is
Chrome, not iOS/Android.

**Assumed (not observed — no iOS device on this node)**:
- Safari iOS: no Fullscreen API at all; standalone home-screen launch removes browser
  chrome; dynamic toolbars shrink `visualViewport` (handled by the fit() path, untested
  on device); `DeviceOrientationEvent.requestPermission()` prompt for tilt.
- Real-device touch latency/scroll-edge behaviors (overscroll-behavior:none,
  gesturestart prevention are belt-and-braces, verified only by code inspection).

## 4. Known limits / round-two candidates

- Parallel runs mean the HUD shows the *active* scheme's run; a "shared ghost" design
  could compare schemes on one line.
- Gamepad support is stick/d-pad only (no rumble, no mapping UI).
- Tilt is FLOW-only and opt-in; calibration (neutral gamma) is unimplemented — raw
  gamma/26 mapping.