// Arcade OS pilot — emission into the EXISTING input paths (#9840).
//
// The pilot is a third writer beside VirtualControls (touch) and GamepadBridge
// (hardware): it emits the same synthetic KeyboardEvents every key game already
// reads, and writes the same padState fields the analog games already read.
// No game code changes; no new input bus.
//
// The padState write is deliberate: setStick() hardcodes the shared 12% radial
// zone (#431), and the pilot's response dimension owns an independently
// tunable dead zone (the brief's racer baseline is 9%). Stacking both would
// make the pilot's tuning a lie, so the pilot writes the tuned vector into the
// same fields — x, y, push, engaged — and releases them the same way
// clearStick() does. The game-side shaping (Comet Drift HD's steer pipeline)
// still stacks on top: that is the existing path, kept.
//
// Injectable (win/KeyboardEvent/padState) so scripts/pilotcheck.mjs can prove
// the held-set and release logic without a browser.

import { padState as sharedPadState } from '../utils/padState.js'

export function makeEmitter({ win, padState }) {
  const held = new Set()          // codes this emitter has down
  const analogHeld = { on: false }

  function fireKey(code, type) {
    if (!win || typeof win.dispatchEvent !== 'function') return
    const key = code === 'Space' ? ' ' : code === 'Question' ? '?' : code
    win.dispatchEvent(new win.KeyboardEvent(type, { code, key, bubbles: true }))
    if (type === 'keydown') held.add(code)
    else held.delete(code)
  }

  return {
    held,

    press(code) { fireKey(code, 'keydown') },
    release(code) { fireKey(code, 'keyup') },

    // Release everything this emitter holds — the interrupt law: held inputs
    // are cleared before the pause, never after.
    releaseAll() {
      for (const code of Array.from(held)) fireKey(code, 'keyup')
      held.clear()
      if (analogHeld.on) { this.writeAnalog(0, 0); analogHeld.on = false }
    },

    // The analog write (pilot-writer, see header). x/y are the TUNED vector —
    // response.js has already applied dead zone, curve and gain.
    writeAnalog(x, y) {
      if (!padState) return
      padState.x = x
      padState.y = y
      padState.push = Math.hypot(x, y)
      padState.engaged = padState.push > 0.001
      analogHeld.on = padState.engaged
    },

    clearAnalog() {
      if (!padState) return
      padState.x = 0
      padState.y = 0
      padState.push = 0
      padState.engaged = false
      analogHeld.on = false
    },

    // The interrupt pause: every one of the six games pauses on key '?'
    // (audited: Pacman/MSM/MarbleMadness read e.key, DD/SSX/CometDriftHD read
    // the mapped 'Question' code). One dispatch shape serves all six.
    pauseToggle() { fireKey('Question', 'keydown'); fireKey('Question', 'keyup') },
  }
}

// The browser singleton — PilotLayer uses this; tests build their own.
let browserEmitter = null
export function getBrowserEmitter() {
  if (!browserEmitter) browserEmitter = makeEmitter({ win: window, padState: sharedPadState })
  return browserEmitter
}
