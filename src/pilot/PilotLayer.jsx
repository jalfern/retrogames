// Arcade OS pilot — the layer itself (#9840). Isolated: mounted by App.jsx
// into every game route, but it renders NOTHING unless the pilot is opted in
// (?pilot=1 / store) AND the game is one of the six profiles. Every other
// game keeps its existing path, byte for byte.
//
// Three dimensions, three separate controls (the handoff law):
//   controller  — which layout surface drives the game (profiles.js)
//   response    — dead zone / curve / gain, per game, provisional (response.js)
//   presentation — size / opacity / handedness / placement (PRES_DEFAULTS)
//
// Emission rides the EXISTING input paths only (emit.js): synthetic
// KeyboardEvents for key games, padState writes for analog games, and the
// game's own canvas pointer handler for Missile Command. No game code changed.
//
// Fullscreen: one action, on a player gesture, over #root (canvas + HUD +
// controls); denial is handled in place with a toast. Interrupts (tab hidden,
// window blur, page hide) clear held input FIRST, then pause via the games'
// shared '?' path — as a STATE, not a toggle: one interrupt at a time, a
// player's own pause is never toggled back on, and resume only un-pauses
// what the pilot paused (#9840, Claude's review). The comparison/test UI
// never enters normal play: the panel hides itself in fullscreen and exists
// only under ?pilot=1.

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { PILOT_PROFILES, LAYOUTS, PRES_DEFAULTS } from './profiles'
import { RESPONSE_DEFAULTS, responseVec, clamp01 } from './response'
import { DIR_CODES, dirFromVec, zonesFromVec } from './gates'
import { loadStore, saveStore, applyUrlFlag, gameOverride, setGameOverride, resetGame, resetAll } from './store'
import { makeEmitter } from './emit'
import { padState } from '../utils/padState'

const OCCLUSION_OFFSET = 34 // px the crosshair rides above the finger

// Pointer capture hardening: a synthetic PointerEvent (the evidence scripts,
// and some browsers on stray pointers) has no active pointer to capture —
// setPointerCapture throws NotFoundError there. Capture is a nicety, not a
// law: the surfaces keep working without it.
function capture(el, id) { try { el?.setPointerCapture(id) } catch { /* synthetic pointer */ } }

// --- the layer --------------------------------------------------------------

export default function PilotLayer({ game }) {
  const profile = PILOT_PROFILES[game.path] || null

  const [store, setStore] = useState(() => {
    try { return applyUrlFlag(loadStore(typeof localStorage !== 'undefined' ? localStorage : null), window.location.search) }
    catch { return loadStore(null) }
  })
  const [panelOpen, setPanelOpen] = useState(false)
  const [interrupted, setInterrupted] = useState(false)
  const [fsActive, setFsActive] = useState(false)
  const [toast, setToast] = useState(null)
  const [tiltMode, setTiltMode] = useState('idle') // idle|granted|denied|unsupported
  const [aim, setAim] = useState(null) // {x, y, fx, fy} occlusion crosshair + finger
  const toastTimer = useRef(null)

  const active = !!profile && store.enabled === true

  const emitter = useMemo(() => makeEmitter({ win: typeof window !== 'undefined' ? window : null, padState }), [])

  // Persist every store change (the override IS the persistence).
  useEffect(() => {
    if (!active) return
    saveStore(store, typeof localStorage !== 'undefined' ? localStorage : null)
  }, [store, active])

  const ov = gameOverride(store, game.path)
  const layout = (profile && profile.layouts.includes(ov.layout)) ? ov.layout : (profile?.recommended ?? null)
  const response = useMemo(() => ({ ...RESPONSE_DEFAULTS, ...(profile?.baseline || {}), ...(ov.response || {}) }), [profile, ov.response])
  const pres = useMemo(() => ({ ...PRES_DEFAULTS, ...(ov.presentation || {}) }), [ov.presentation])

  const patchOv = useCallback((patch) => {
    setStore((s) => setGameOverride(s, game.path, patch))
  }, [game.path])

  const pilotOff = useCallback(() => {
    // Rollback is real: the store clears AND the ?pilot=1 flag leaves the URL,
    // so the next load is the stock arcade — one switch, no residue. The save
    // is explicit because the persist effect is inert once the layer is off.
    try {
      const url = new URL(window.location.href)
      url.searchParams.set('pilot', '0')
      window.history.replaceState({}, '', url)
    } catch { /* ignore */ }
    const cleared = resetAll()
    saveStore(cleared, typeof localStorage !== 'undefined' ? localStorage : null)
    setStore(cleared)
  }, [])

  const showToast = useCallback((msg) => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2600)
  }, [])

  // --- body flag + VirtualControls hide (the pilot pad replaces the arcade pad)
  useEffect(() => {
    if (!active) return undefined
    document.body.dataset.pilot = profile.slug
    const style = document.createElement('style')
    style.textContent = 'body[data-pilot] [data-vc]{visibility:hidden!important}'
    document.head.appendChild(style)
    return () => {
      delete document.body.dataset.pilot
      style.remove()
      emitter.releaseAll()
      emitter.clearAnalog()
    }
  }, [active, profile, emitter])

  // --- DEV-only introspection (the repo's exposeGame convention): the pilot
  // evidence scripts read what the layer emits — held codes, the analog write,
  // the resolved layout/response. Never present in a production build.
  useEffect(() => {
    if (!active || !import.meta.env?.DEV) return undefined
    window.__pilot = { slug: profile.slug, layout, response, pres, emitter, padState, store }
    return () => { delete window.__pilot }
  }, [active, profile, layout, response, pres, store, emitter])

  // --- interrupt: clear held input, pause, wait for a tap --------------------
  // PAUSE IS A STATE, NOT A TOGGLE (Claude's review, #9840). An app switch
  // sends several signals at once — blur, visibilitychange, pagehide — and
  // they can all land before React renders. The old code pressed '?' (a
  // toggle) once per signal: two signals cancelled the pause, and the
  // TAP-TO-RESUME toggle then PAUSED a live game. Now one interrupt at a
  // time (a ref, not state — the signals arrive pre-render), '?' is pressed
  // only when the game is not already paused, and resume only un-pauses
  // what the pilot paused.
  const interruptRef = useRef(false)   // an interrupt is active right now
  const pilotPausedRef = useRef(false) // the pilot — not the player — pressed '?'

  // Read-only probe of the game's own pause state: the shared PauseOverlay's
  // RESUME GAME button is the only such string in the app. A query, not a
  // hook — no game code changed, no new bus.
  const gameIsPaused = useCallback(() => {
    try {
      return Array.from(document.querySelectorAll('button')).some((b) => b.textContent?.trim() === 'RESUME GAME')
    } catch { return false }
  }, [])

  const doInterrupt = useCallback(() => {
    if (!active || interruptRef.current) return // one interrupt at a time — extra signals are noise
    interruptRef.current = true
    emitter.releaseAll()      // held inputs go FIRST — never after the pause
    emitter.clearAnalog()
    if (!gameIsPaused()) {    // never toggle the player's own pause back on
      emitter.pauseToggle()   // every one of the six pauses on '?'
      pilotPausedRef.current = true
    } else {
      pilotPausedRef.current = false
    }
    setInterrupted(true)
    setPanelOpen(false)
  }, [active, emitter, gameIsPaused])

  useEffect(() => {
    if (!active) return undefined
    const onVis = () => { if (document.hidden) doInterrupt() }
    const onBlur = () => doInterrupt()
    const onHide = () => doInterrupt()
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('blur', onBlur)
    window.addEventListener('pagehide', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('pagehide', onHide)
    }
  }, [active, doInterrupt])

  const resume = useCallback(() => {
    if (!interruptRef.current) return
    interruptRef.current = false
    setInterrupted(false)
    emitter.releaseAll()      // stale held input cannot survive the overlay
    // Only un-pause what the pilot paused — and only while it is still
    // paused (the player may have toggled it behind the overlay).
    if (pilotPausedRef.current && gameIsPaused()) emitter.pauseToggle()
    pilotPausedRef.current = false
  }, [emitter, gameIsPaused])

  // --- fullscreen: one action, on the gesture, denial in place --------------
  useEffect(() => {
    const onFs = () => {
      const on = !!document.fullscreenElement
      setFsActive(on)
      if (on) setPanelOpen(false) // test UI stays out of fullscreen
    }
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) { await document.exitFullscreen(); return }
      const el = document.getElementById('root') || document.documentElement
      if (!el || typeof el.requestFullscreen !== 'function') { showToast('Fullscreen is not available here — staying in the browser.'); return }
      await el.requestFullscreen({ navigationUI: 'hide' })
    } catch {
      showToast('Fullscreen was denied — the game keeps playing in the browser.')
    }
  }, [showToast])

  // --- tilt (Marble Madness): permission, recenter, safe alternative ---------
  const onOrientVec = useRef(null)
  const baseRef = useRef(null)
  useEffect(() => {
    if (!active || layout !== 'tilt' || tiltMode !== 'granted') return undefined
    const onOrient = (e) => {
      if (e.gamma == null || e.beta == null) return
      onOrientVec.current = { gamma: e.gamma, beta: e.beta }
      // Zero on the FIRST reading (#9840, Claude's review): the sensor is
      // only listened to after permission, so there is no angle to save yet
      // at grant time — holding the phone still at 45° used to push full
      // downward until RE-CENTER. The first reading IS the zero.
      if (baseRef.current == null) baseRef.current = { gamma: e.gamma, beta: e.beta }
    }
    window.addEventListener('deviceorientation', onOrient)
    return () => window.removeEventListener('deviceorientation', onOrient)
  }, [active, layout, tiltMode])

  const requestTilt = useCallback(async () => {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const res = await DeviceOrientationEvent.requestPermission()
        if (res === 'granted') { setTiltMode('granted'); showToast('Tilt enabled — the current angle is zero (RE-CENTER any time).') }
        else { setTiltMode('denied'); showToast('Tilt refused — the on-screen stick is the safe alternative and stays available.') }
      } else if (typeof DeviceOrientationEvent !== 'undefined') {
        setTiltMode('granted'); showToast('Tilt enabled (no permission prompt on this platform).')
      } else {
        setTiltMode('unsupported'); showToast('No motion sensor here — the on-screen stick is the safe alternative.')
      }
    } catch {
      setTiltMode('denied'); showToast('Tilt request failed — the on-screen stick stays available.')
    }
  }, [showToast])

  const recenterTilt = useCallback(() => {
    baseRef.current = onOrientVec.current
    showToast('Recentered — the current angle is zero.')
  }, [showToast])

  // --- Missile Command: capture-phase intercept over the canvas -------------
  const aimRef = useRef(null) // the live aim, outside React state: updaters stay pure
  useEffect(() => {
    if (!active || layout !== 'occlusion') return undefined
    const findCanvas = () => document.querySelector('canvas')
    const onDown = (e) => {
      if (e.__pilot) return // the pilot's own synthetic dispatch — never re-intercepted (recursion law)
      const canvas = findCanvas()
      if (!canvas || e.target !== canvas) return
      e.preventDefault()
      e.stopPropagation() // the pilot surface owns the tap; the game's native handler waits for the synthetic one
      const next = { x: e.clientX, y: e.clientY - OCCLUSION_OFFSET * pres.size, fx: e.clientX, fy: e.clientY, id: e.pointerId }
      aimRef.current = next
      setAim(next)
    }
    const onMove = (e) => {
      const a = aimRef.current
      if (!a || a.id !== e.pointerId) return
      const next = { ...a, x: e.clientX, y: e.clientY - OCCLUSION_OFFSET * pres.size, fx: e.clientX, fy: e.clientY }
      aimRef.current = next
      setAim(next)
    }
    const onUp = (e) => {
      if (e.__pilot) return
      const a = aimRef.current
      if (!a || a.id !== e.pointerId) return
      aimRef.current = null
      setAim(null)
      const canvas = findCanvas()
      if (canvas && typeof canvas.dispatchEvent === 'function') {
        // Fire through the GAME'S OWN path: a touch pointerdown at the
        // crosshair — clientToBoard does the scale mapping, the shot lands
        // where the crosshair shows, above the finger that hid it.
        const opts = { pointerId: 900 + (e.pointerId % 50), pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, clientX: a.x, clientY: a.y }
        const down = new window.PointerEvent('pointerdown', opts)
        const up = new window.PointerEvent('pointerup', opts)
        down.__pilot = true // the capture handlers skip their own dispatch
        up.__pilot = true
        canvas.dispatchEvent(down)
        canvas.dispatchEvent(up)
      }
    }
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('pointermove', onMove, true)
    window.addEventListener('pointerup', onUp, true)
    window.addEventListener('pointercancel', onUp, true)
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('pointermove', onMove, true)
      window.removeEventListener('pointerup', onUp, true)
      window.removeEventListener('pointercancel', onUp, true)
    }
  }, [active, layout, pres.size])

  if (!active) return null

  // --- presentation shell ----------------------------------------------------
  const padSize = Math.round(150 * pres.size)
  const sideStyle = pres.hand === 'left' ? { left: 'calc(12px + var(--sal, 0px))' } : { right: 'calc(12px + var(--sar, 0px))' }
  const placeStyle = pres.place === 'middle' ? { top: '42%' } : { bottom: 'calc(16px + var(--sab, 0px))' }
  const surfaceStyle = { ...sideStyle, ...placeStyle, opacity: pres.opacity }

  const effLayout = layout // tilt's safe-alternative fallback is handled inside the tilt block

  return (
    <>
      {/* the pad surface */}
      {effLayout === 'stick4' || effLayout === 'stick4+buttons' ? (
        <Stick4Surface size={padSize} style={surfaceStyle} emitter={emitter} buttons={effLayout === 'stick4+buttons' ? profile.actions : []} />
      ) : null}
      {effLayout === 'analog' || effLayout === 'analog+buttons' ? (
        <AnalogSurface size={padSize} style={surfaceStyle} emitter={emitter} response={response} buttons={effLayout === 'analog+buttons' ? profile.actions : []} />
      ) : null}
      {effLayout === 'ribbon' || effLayout === 'ribbon+buttons' ? (
        <RibbonSurface width={Math.round(240 * pres.size)} style={surfaceStyle} emitter={emitter} response={response} mode={effLayout === 'ribbon' ? 'full' : 'x'} buttons={effLayout === 'ribbon+buttons' ? profile.actions : []} />
      ) : null}
      {effLayout === 'ribbon-zone+buttons' ? (
        <RibbonSurface width={Math.round(240 * pres.size)} style={surfaceStyle} emitter={emitter} response={response} mode="zones" buttons={profile.actions} />
      ) : null}
      {effLayout === 'tilt' ? (
        <div className="fixed z-50 flex flex-col items-center gap-2 font-mono" style={surfaceStyle} data-pilot-surface="tilt">
          {tiltMode === 'granted' ? (
            <>
              <TiltReadout vecRef={onOrientVec} baseRef={baseRef} response={response} emitter={emitter} size={padSize} />
              <button
                type="button"
                data-pilot-tilt-recenter
                onPointerDown={(e) => { e.preventDefault(); recenterTilt() }}
                className="rounded-lg border border-emerald-400/60 bg-emerald-500/20 px-3 py-1.5 text-[10px] tracking-widest text-emerald-100"
              >
                RE-CENTER
              </button>
              <p className="max-w-[180px] text-center text-[9px] leading-tight text-white/50">
                Tilt is the trackball. RE-CENTER zeroes the current angle; refusing or losing the sensor falls back to the on-screen stick.
              </p>
            </>
          ) : (
            <>
              {/* the safe alternative: refusal or no sensor drops to the stick, same emission path.
                  Static position: it flows inside this column instead of fixed-anchoring over the button. */}
              <AnalogSurface size={padSize} style={{ position: 'static', opacity: pres.opacity }} emitter={emitter} response={response} buttons={[]} />
              <button
                type="button"
                data-pilot-tilt-enable
                onPointerDown={(e) => { e.preventDefault(); requestTilt() }}
                className="rounded-xl border-2 border-emerald-400 bg-emerald-500/25 px-4 py-3 text-xs tracking-widest text-emerald-100"
              >
                {tiltMode === 'idle' ? 'ENABLE TILT' : tiltMode === 'denied' ? 'TILT REFUSED — TRY AGAIN' : 'NO SENSOR HERE'}
              </button>
              <p className="max-w-[180px] text-center text-[9px] leading-tight text-white/50">
                {tiltMode === 'denied' || tiltMode === 'unsupported'
                  ? 'Tilt is unavailable — the on-screen stick is the safe alternative (it is already driving).'
                  : 'Permission first, then the current angle becomes zero. RE-CENTER any time.'}
              </p>
            </>
          )}
        </div>
      ) : null}
      {effLayout === 'keys' ? (
        <div className="pointer-events-none fixed bottom-2 left-1/2 z-50 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 font-mono text-[9px] tracking-widest text-white/60">
          KEYBOARD ONLY — THE NATIVE PATH, UNTOUCHED
        </div>
      ) : null}

      {/* Missile Command: the crosshair visual (the intercept lives in the effect) */}
      {effLayout === 'occlusion' && aim ? (
        <>
          <div data-pilot-crosshair className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 font-mono text-emerald-300" style={{ left: aim.x, top: aim.y, fontSize: 22 * pres.size, opacity: pres.opacity }}>
            ┼
          </div>
          <div className="pointer-events-none fixed z-40 w-px bg-emerald-300/40" style={{ left: aim.x, top: aim.y, height: Math.max(0, aim.fy - aim.y) }} />
        </>
      ) : null}
      {effLayout === 'occlusion' ? (
        <div className="pointer-events-none fixed bottom-2 left-1/2 z-50 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 font-mono text-[9px] tracking-widest text-emerald-200/80" style={{ opacity: pres.opacity }}>
          DRAG TO AIM — CROSSHAIR RIDES ABOVE THE FINGER — RELEASE TO FIRE
        </div>
      ) : null}

      {/* pilot chrome: gear + fullscreen + panel (never in fullscreen) */}
      {!fsActive ? (
        <>
          <button
            type="button"
            aria-label="Pilot settings"
            data-pilot-gear
            onPointerDown={(e) => { e.preventDefault(); setPanelOpen((v) => !v) }}
            className="fixed left-1/2 z-50 -translate-x-1/2 rounded-full border border-white/25 bg-black/55 px-3 py-1 font-mono text-[9px] tracking-widest text-white/80"
            style={{ top: 'calc(0.375rem + var(--sat, 0px))' }}
          >
            PILOT·{profile.slug.toUpperCase()}
          </button>
          {panelOpen ? (
            <PilotPanel
              profile={profile} layout={layout} response={response} pres={pres}
              patchOv={patchOv} resetGame={() => { setStore((s) => resetGame(s, game.path)); showToast('This game reset to its recommended default.') }}
              pilotOff={pilotOff}
              toggleFullscreen={toggleFullscreen}
              tiltMode={tiltMode} requestTilt={requestTilt} recenterTilt={recenterTilt}
              onClose={() => setPanelOpen(false)}
            />
          ) : null}
        </>
      ) : null}

      {/* the one fullscreen action — always available, even in fullscreen (exit) */}
      <button
        type="button"
        aria-label="Fullscreen"
        data-pilot-fs
        onPointerDown={(e) => { e.preventDefault(); toggleFullscreen() }}
        className="fixed right-2 z-[65] rounded-lg border border-white/25 bg-black/55 px-2 py-1.5 font-mono text-[10px] text-white/80"
        style={{ top: 'calc(2.5rem + var(--sat, 0px))', opacity: fsActive ? 0.35 : pres.opacity }}
      >
        {fsActive ? 'EXIT FS' : 'FULLSCREEN'}
      </button>

      {/* interrupt overlay: tap to resume */}
      {interrupted ? (
        <button
          type="button"
          data-pilot-overlay
          onPointerDown={(e) => { e.preventDefault(); resume() }}
          className="fixed inset-0 z-[90] flex flex-col items-center justify-center gap-3 bg-black/80 font-mono text-white"
        >
          <span className="text-sm tracking-widest">PAUSED — INPUT RELEASED</span>
          <span className="text-[10px] tracking-widest text-white/60">TAP ANYWHERE TO RESUME</span>
        </button>
      ) : null}

      {toast ? (
        <div data-pilot-toast className="pointer-events-none fixed left-1/2 top-14 z-[100] -translate-x-1/2 rounded-lg bg-black/80 px-3 py-2 font-mono text-[10px] tracking-wide text-white/90">
          {toast}
        </div>
      ) : null}
    </>
  )
}

// --- surfaces ---------------------------------------------------------------

function Stick4Surface({ size, style, emitter, buttons }) {
  const ref = useRef(null)
  const heldRef = useRef(null) // current direction code
  const downRef = useRef(false)
  const [dir, setDir] = useState(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })

  const setDirCode = useCallback((d) => {
    const code = d ? DIR_CODES[d] : null
    if (code === heldRef.current) return
    if (heldRef.current) emitter.release(heldRef.current)
    heldRef.current = code
    if (code) emitter.press(code)
    setDir(d)
  }, [emitter])

  const fromEvent = useCallback((e) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const dx = clamp01((e.clientX - r.left) / r.width) * 2 - 1
    const dy = clamp01((e.clientY - r.top) / r.height) * 2 - 1
    setKnob({ x: dx, y: dy })
    setDirCode(dirFromVec(dx, dy))
  }, [setDirCode])

  const onDown = (e) => { e.preventDefault(); downRef.current = true; capture(ref.current, e.pointerId); fromEvent(e) }
  const onMove = (e) => { if (downRef.current) fromEvent(e) }
  const onUp = (e) => { e.preventDefault(); downRef.current = false; setDirCode(null); setKnob({ x: 0, y: 0 }) }

  useEffect(() => () => { if (heldRef.current) emitter.release(heldRef.current) }, [emitter])

  const cell = (d, label, cls) => (
    <span className={`flex items-center justify-center font-mono ${cls} ${dir === d ? 'text-emerald-300' : 'text-white/35'}`} style={{ fontSize: size * 0.14 }}>{label}</span>
  )

  return (
    <div className="fixed z-50 flex flex-col items-center gap-2" style={style}>
      <div
        ref={ref}
        data-pilot-surface="stick4"
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        className="relative touch-none rounded-2xl border-2 border-white/25 bg-black/45"
        style={{ width: size, height: size }}
      >
        <div className="grid h-full w-full grid-cols-3 grid-rows-3">
          <span />{cell('up', '▲', '')}<span />
          {cell('left', '◀', '')}<span className="flex items-center justify-center"><span className="rounded-full bg-emerald-300/80" style={{ width: size * 0.12, height: size * 0.12, transform: `translate(${knob.x * size * 0.3}px, ${knob.y * size * 0.3}px)` }} /></span>{cell('right', '▶', '')}
          <span />{cell('down', '▼', '')}<span />
        </div>
      </div>
      {buttons?.length ? <ActionButtons buttons={buttons} emitter={emitter} size={size} /> : null}
    </div>
  )
}

function AnalogSurface({ size, style, emitter, response, buttons }) {
  const ref = useRef(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const downRef = useRef(false)

  const fromEvent = useCallback((e) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    let dx = ((e.clientX - r.left) / r.width) * 2 - 1
    let dy = ((e.clientY - r.top) / r.height) * 2 - 1
    const m = Math.hypot(dx, dy)
    if (m > 1) { dx /= m; dy /= m }
    setKnob({ x: dx, y: dy })
    const tuned = responseVec(dx, dy, response)
    emitter.writeAnalog(tuned.x, tuned.y)
  }, [emitter, response])

  const onDown = (e) => { e.preventDefault(); downRef.current = true; capture(ref.current, e.pointerId); fromEvent(e) }
  const onMove = (e) => { if (downRef.current) fromEvent(e) }
  const onUp = (e) => { e.preventDefault(); downRef.current = false; setKnob({ x: 0, y: 0 }); emitter.writeAnalog(0, 0) }

  useEffect(() => () => emitter.writeAnalog(0, 0), [emitter])

  const dzR = (response.dead || 0) * size * 0.5

  return (
    <div className="fixed z-50 flex flex-col items-center gap-2" style={style}>
      <div
        ref={ref}
        data-pilot-surface="analog"
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        className="relative touch-none rounded-full border-2 border-white/25 bg-black/45"
        style={{ width: size, height: size }}
      >
        <div className="absolute rounded-full border border-dashed border-white/20" style={{ width: dzR * 2, height: dzR * 2, left: '50%', top: '50%', transform: 'translate(-50%,-50%)' }} />
        <span
          className="absolute rounded-full bg-emerald-300/80"
          style={{ width: size * 0.22, height: size * 0.22, left: '50%', top: '50%', transform: `translate(calc(-50% + ${knob.x * size * 0.38}px), calc(-50% + ${knob.y * size * 0.38}px))` }}
        />
      </div>
      {buttons?.length ? <ActionButtons buttons={buttons} emitter={emitter} size={size} /> : null}
    </div>
  )
}

function RibbonSurface({ width, style, emitter, response, mode, buttons }) {
  const ref = useRef(null)
  const downRef = useRef(false)
  const heldZones = useRef(new Set())
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const height = Math.round(width * 0.32)

  const setZones = useCallback((zones) => {
    const want = new Set(zones)
    for (const z of Array.from(heldZones.current)) if (!want.has(z)) { emitter.release(DIR_CODES[z]); heldZones.current.delete(z) }
    for (const z of want) if (!heldZones.current.has(z)) { emitter.press(DIR_CODES[z]); heldZones.current.add(z) }
  }, [emitter])

  const fromEvent = useCallback((e) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const dx = clamp01((e.clientX - r.left) / r.width) * 2 - 1
    const dy = clamp01((e.clientY - r.top) / r.height) * 2 - 1
    setPos({ x: dx, y: dy })
    if (mode === 'zones') { setZones(zonesFromVec(dx, dy)); return }
    if (mode === 'x') {
      const tuned = responseVec(dx, 0, response)
      emitter.writeAnalog(tuned.x, 0)
      return
    }
    const tuned = responseVec(dx, dy, response)
    emitter.writeAnalog(tuned.x, tuned.y)
  }, [emitter, response, mode, setZones])

  const onDown = (e) => { e.preventDefault(); downRef.current = true; capture(ref.current, e.pointerId); fromEvent(e) }
  const onMove = (e) => { if (downRef.current) fromEvent(e) }
  const onUp = (e) => {
    e.preventDefault(); downRef.current = false; setPos({ x: 0, y: 0 })
    if (mode === 'zones') setZones([])
    else emitter.writeAnalog(0, 0)
  }

  useEffect(() => () => { setZones([]); emitter.writeAnalog(0, 0) }, [emitter, setZones])

  return (
    <div className="fixed z-50 flex flex-col items-center gap-2" style={style}>
      <div
        ref={ref}
        data-pilot-surface="ribbon"
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        className="relative touch-none rounded-xl border-2 border-white/25 bg-black/45"
        style={{ width, height }}
      >
        <div className="absolute inset-y-1 left-1 right-1 rounded-lg border border-dashed border-white/15" />
        {mode === 'zones' ? (
          <span className="absolute inset-0 flex items-center justify-center font-mono text-[9px] tracking-widest text-white/30">LT · UP / DN · RT</span>
        ) : (
          <span className="absolute inset-0 flex items-center justify-center font-mono text-[9px] tracking-widest text-white/30">{mode === 'x' ? 'STEER' : 'STEER · THR↑ BRK↓'}</span>
        )}
        <span
          className="absolute rounded-full bg-emerald-300/80"
          style={{ width: height * 0.4, height: height * 0.4, left: '50%', top: '50%', transform: `translate(calc(-50% + ${pos.x * width * 0.44}px), calc(-50% + ${pos.y * height * 0.36}px))` }}
        />
      </div>
      {buttons?.length ? <ActionButtons buttons={buttons} emitter={emitter} size={height} /> : null}
    </div>
  )
}

function TiltReadout({ vecRef, baseRef, response, emitter, size }) {
  const [, force] = useState(0)
  const [vec, setVec] = useState({ x: 0, y: 0 })
  useEffect(() => {
    const id = window.setInterval(() => {
      const v = vecRef.current
      const b = baseRef.current || { gamma: 0, beta: 0 }
      if (!v) return
      let x = (v.gamma - b.gamma) / 30
      let y = (v.beta - b.beta) / 30
      x = Math.max(-1, Math.min(1, x))
      y = Math.max(-1, Math.min(1, y))
      const tuned = responseVec(x, y, response)
      emitter.writeAnalog(tuned.x, tuned.y)
      setVec({ x: tuned.x, y: tuned.y })
      force((n) => n + 1)
    }, 33)
    return () => { window.clearInterval(id); emitter.writeAnalog(0, 0) }
  }, [vecRef, baseRef, response, emitter])
  return (
    <div className="relative touch-none rounded-full border-2 border-emerald-400/40 bg-black/45" style={{ width: size * 0.8, height: size * 0.8 }}>
      <span className="absolute rounded-full bg-emerald-300/80" style={{ width: size * 0.16, height: size * 0.16, left: '50%', top: '50%', transform: `translate(calc(-50% + ${vec.x * size * 0.3}px), calc(-50% + ${vec.y * size * 0.3}px))` }} />
      <span className="absolute inset-0 flex items-center justify-center font-mono text-[9px] tracking-widest text-emerald-200/60">TILT</span>
    </div>
  )
}

function ActionButtons({ buttons, emitter, size }) {
  const ptrs = useRef(new Map()) // button id -> pointerId
  const [held, setHeld] = useState(() => new Set())
  const down = (b) => (e) => {
    e.preventDefault(); e.stopPropagation()
    ptrs.current.set(b.id, e.pointerId)
    emitter.press(b.code)
    setHeld((s) => new Set(s).add(b.id))
    capture(e.currentTarget, e.pointerId)
  }
  const up = (b) => (e) => {
    e.preventDefault()
    if (!ptrs.current.has(b.id)) return
    ptrs.current.delete(b.id)
    emitter.release(b.code)
    setHeld((s) => { const n = new Set(s); n.delete(b.id); return n })
  }
  useEffect(() => () => { for (const b of buttons) emitter.release(b.code) }, [buttons, emitter])
  return (
    <div className="flex gap-2">
      {buttons.map((b) => (
        <button
          key={b.id} type="button"
          data-pilot-button={b.id}
          onPointerDown={down(b)} onPointerUp={up(b)} onPointerCancel={up(b)} onPointerLeave={up(b)}
          className={`touch-none rounded-xl border-2 px-3 py-2 font-mono text-[10px] tracking-widest ${held.has(b.id) ? 'border-emerald-300 bg-emerald-400/40 text-white' : 'border-white/25 bg-black/45 text-white/70'}`}
          style={{ fontSize: Math.max(9, size * 0.09) }}
        >
          {b.label}
        </button>
      ))}
    </div>
  )
}

// --- the panel (test UI — never in fullscreen, never without ?pilot=1) ------

function PilotPanel({ profile, layout, response, pres, patchOv, resetGame, pilotOff, toggleFullscreen, tiltMode, requestTilt, recenterTilt, onClose }) {
  const slider = (label, value, min, max, step, onInput, fmt) => (
    <label className="flex items-center gap-2 font-mono text-[10px] text-white/70">
      <span className="w-16 shrink-0 tracking-widest">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onInput(Number(e.target.value))} className="w-28" />
      <span className="w-10 text-right">{fmt ? fmt(value) : value}</span>
    </label>
  )
  return (
    <div className="fixed inset-x-0 bottom-0 z-[55] max-h-[70vh] overflow-y-auto rounded-t-2xl border-t-2 border-white/20 bg-black/90 p-4 pb-8" data-pilot-panel onPointerDown={(e) => e.stopPropagation()}>
      <div className="mb-3 flex items-center justify-between">
        <span className="font-mono text-[10px] tracking-widest text-emerald-300">PILOT — {profile.label} · {profile.consumption}</span>
        <button type="button" onPointerDown={onClose} className="rounded border border-white/25 px-2 py-1 font-mono text-[10px] text-white/70">CLOSE</button>
      </div>

      <p className="mb-3 font-mono text-[9px] leading-relaxed text-white/45">
        Prove: {profile.prove}. Layouts bind to the game's existing input path; response is provisional (blind trial pending); presentation is independent.
      </p>

      <Section title="CONTROLLER">
        <div className="flex flex-wrap gap-2">
          {profile.layouts.map((l) => (
            <button
              key={l} type="button"
              data-pilot-layout={l}
              onPointerDown={() => patchOv({ layout: l })}
              className={`rounded-lg border px-2 py-1.5 font-mono text-[10px] tracking-wide ${layout === l ? 'border-emerald-300 bg-emerald-400/30 text-white' : 'border-white/25 text-white/60'}`}
            >
              {LAYOUTS[l]?.name || l}
            </button>
          ))}
        </div>
        <p className="mt-2 font-mono text-[9px] text-white/45">{LAYOUTS[layout]?.note}</p>
        {layout === 'tilt' ? (
          <div className="mt-2 flex gap-2">
            {tiltMode !== 'granted' ? (
              <button type="button" onPointerDown={requestTilt} className="rounded border border-emerald-400/60 px-2 py-1 font-mono text-[10px] text-emerald-200">ENABLE TILT</button>
            ) : (
              <button type="button" onPointerDown={recenterTilt} className="rounded border border-emerald-400/60 px-2 py-1 font-mono text-[10px] text-emerald-200">RE-CENTER</button>
            )}
            <span className="font-mono text-[9px] text-white/45">{tiltMode === 'granted' ? 'granted' : tiltMode === 'denied' ? 'refused — stick fallback armed' : tiltMode === 'unsupported' ? 'no sensor — stick fallback armed' : 'not asked yet'}</span>
          </div>
        ) : null}
      </Section>

      <Section title="RESPONSE (provisional)">
        {slider('DEAD', response.dead, 0, 0.3, 0.01, (v) => patchOv({ response: { ...response, dead: v } }), (v) => `${Math.round(v * 100)}%`)}
        {slider('GAIN', response.gain, 0.5, 1.5, 0.05, (v) => patchOv({ response: { ...response, gain: v } }), (v) => v.toFixed(2))}
        <div className="mt-1 flex items-center gap-2">
          <span className="w-16 font-mono text-[10px] tracking-widest text-white/70">CURVE</span>
          {['Linear', 'Curved'].map((c) => (
            <button key={c} type="button" onPointerDown={() => patchOv({ response: { ...response, curve: c } })}
              className={`rounded border px-2 py-1 font-mono text-[10px] ${response.curve === c ? 'border-emerald-300 bg-emerald-400/30 text-white' : 'border-white/25 text-white/60'}`}>
              {c}
            </button>
          ))}
          <button type="button" onPointerDown={() => patchOv({ response: { ...(profile.baseline || RESPONSE_DEFAULTS) } })} className="ml-2 rounded border border-white/25 px-2 py-1 font-mono text-[9px] text-white/50">BASELINE</button>
        </div>
      </Section>

      <Section title="PRESENTATION">
        {slider('SIZE', pres.size, 0.8, 1.4, 0.05, (v) => patchOv({ presentation: { ...pres, size: v } }), (v) => `${v.toFixed(2)}×`)}
        {slider('OPACITY', pres.opacity, 0.3, 1, 0.05, (v) => patchOv({ presentation: { ...pres, opacity: v } }), (v) => `${Math.round(v * 100)}%`)}
        <div className="mt-1 flex items-center gap-2">
          <span className="w-16 font-mono text-[10px] tracking-widest text-white/70">HAND</span>
          {['left', 'right'].map((h) => (
            <button key={h} type="button" onPointerDown={() => patchOv({ presentation: { ...pres, hand: h } })}
              className={`rounded border px-2 py-1 font-mono text-[10px] ${pres.hand === h ? 'border-emerald-300 bg-emerald-400/30 text-white' : 'border-white/25 text-white/60'}`}>
              {h.toUpperCase()}
            </button>
          ))}
          <span className="w-16 font-mono text-[10px] tracking-widest text-white/70">PLACE</span>
          {['bottom', 'middle'].map((p) => (
            <button key={p} type="button" onPointerDown={() => patchOv({ presentation: { ...pres, place: p } })}
              className={`rounded border px-2 py-1 font-mono text-[10px] ${pres.place === p ? 'border-emerald-300 bg-emerald-400/30 text-white' : 'border-white/25 text-white/60'}`}>
              {p.toUpperCase()}
            </button>
          ))}
        </div>
      </Section>

      <Section title="ROLLBACK">
        <div className="flex flex-wrap gap-2">
          <button type="button" onPointerDown={toggleFullscreen} className="rounded border border-white/25 px-2 py-1.5 font-mono text-[10px] text-white/70">FULLSCREEN (canvas + HUD + controls)</button>
          <button type="button" data-pilot-reset onPointerDown={resetGame} className="rounded border border-white/25 px-2 py-1.5 font-mono text-[10px] text-white/70">RESET THIS GAME</button>
          <button type="button" data-pilot-pilotoff onPointerDown={pilotOff} className="rounded border border-red-400/50 px-2 py-1.5 font-mono text-[10px] text-red-300">PILOT OFF (back to defaults)</button>
        </div>
      </Section>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div className="mb-3">
      <p className="mb-1.5 font-mono text-[9px] tracking-widest text-white/40">{title}</p>
      {children}
    </div>
  )
}
