/**
 * KING'S QUEST (1984, AGI) — js-dos shell.
 *
 * What this file is: DOSBox boot, manual controls, and the two seams the AI work
 * hangs off — `src/utils/dosKeys` (actuator) and `src/utils/dosCanvas` (sensor),
 * exposed to the harness as `window.__kqTest`.
 *
 * What used to be here, and is now gone deliberately:
 *
 *   - `api/kq-ai-move` → `5.78.145.117:3099`, a vision model on a Hetzner box
 *     that no longer answers. The "🤖 AI" button captured a screenshot every 5 s
 *     and POSTed it into the void. It also fetched `/api/...` root-absolute, so
 *     under `basename="/retrogames"` it never reached this project anyway.
 *   - Four parallel key-injection paths (dispatch-to-all-canvases, an rAF queue,
 *     a document-level dispatch, and the one that works: calling the emulator's
 *     own captured handler). Only the last survives, in dosKeys.js, and its
 *     restore is now triggered by success instead of a 30 s timer.
 *   - A 🔑 debug button that printed how many canvases it could find.
 *
 * There is NO AI button right now, on purpose: a button wired to nothing is how
 * the last attempt stayed alive while dead. The brain lands in stage 6 of
 * docs/archive/qwen-run-2026-09/AI-PLAN.md and arrives together with `scripts/kqcheck.mjs`, `<AiBadge />`
 * printing which sensor it is using, and the A/B runner.
 */

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import { GAMES } from '../../config/games'
import { installDosKeys, resetDosKeys, pressKey, pressArrow, typeText, keysReady, keysDebug, KEY } from '../../utils/dosKeys'
import { findCanvas, sampleBuffer, toDataUrl, framePrint, focusEmulator } from '../../utils/dosCanvas'
import { mountDos } from '../../utils/jsdos'
import { exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { effectiveArm, setArm as selectArm, getArm, armsForGame } from '../../ai/arms'
import AiBadge from '../../components/AiBadge'

// #5568 art pass (ART.md #3 "texture, not flat fills", #6 attract shows the
// game off): the cold-boot void gets a room. Seeded dust motes drift in the
// tube's light over a warm horizon wash — the language the DosShell cabinets
// grew on 12-07 (#5334/#5340), in this cabinet's own amber register.
// Deterministic: one seed, one room, every load.
const BOOT_DUST = (() => {
  let s = 0x5eed1984
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
  return Array.from({ length: 14 }, () => ({
    left: +(4 + rnd() * 92).toFixed(2),
    top: +(16 + rnd() * 76).toFixed(2),
    size: rnd() < 0.35 ? 3 : 2,
    dur: +(9 + rnd() * 7).toFixed(2),
    delay: -(rnd() * 14).toFixed(2),
    peak: +(0.35 + rnd() * 0.25).toFixed(3),
  }))
})()

function DosGame({ bundleUrl, label }) {
  const rootRef = useRef(null)
  const inputRef = useRef(null)
  const [paused, setPaused] = useState(false)
  // The lab switch (src/ai/arms.js). There is no brain on this title yet —
  // stage 6 mounts one — so the strip says ARMED, not "thinking". When a brain
  // does arrive this badge must keep printing the arm it is sensing with.
  const [arm, setArm] = useState(() => effectiveArm(GAMES.find(g => g.label === label)))
  const [loading, setLoading] = useState(true)
  const [exiting, setExiting] = useState(false)
  const [error, setError] = useState(null)
  const [inputVal, setInputVal] = useState('')

  useEffect(() => {
    if (!rootRef.current) return
    // mountDos loads js-dos on demand (src/utils/jsdos.js) and retries nothing
    // silly: it waits for window.Dos, then boots with `before` — which is where
    // the keyboard handler capture has to happen, because the emulator registers
    // its listeners as it starts.
    const dos = mountDos(rootRef.current, bundleUrl, {
      before: () => installDosKeys(),
      onError: (e) => setError(e.message),
    })
    return () => {
      dos.stop()
      resetDosKeys()
    }
  }, [bundleUrl])

  // #6035 — boot handoff (the DosShell #4669/#5662 idiom): ci-ready fires the
  // moment the wasm parses (≈4 s measured), while the guest is still tens of
  // seconds from its first drawable frame headless. `onReady: () =>
  // setLoading(false)` used to unmount the card there and leave a silent,
  // motionless black tube for most of the wait. The card now owns the wait:
  // poll the raw buffer for lit pixels and die on the guest's first real
  // frame. A 120 s cap keeps the failure honest — a black canvas past two
  // minutes falls back to the raw glass instead of greeting forever.
  useEffect(() => {
    if (!loading) return undefined
    const t0 = Date.now()
    const iv = setInterval(() => {
      try {
        const buf = sampleBuffer(rootRef.current)
        if (buf) {
          let lit = 0
          for (let i = 0; i < buf.data.length; i += 4) {
            const l = (buf.data[i] * 299 + buf.data[i + 1] * 587 + buf.data[i + 2] * 114) / 1000
            if (l > 24) lit++
          }
          if (lit / (buf.data.length / 4) >= 0.02) {
            clearInterval(iv)
            setLoading(false)
            return
          }
        }
      } catch { /* canvas not ready yet */ }
      if (Date.now() - t0 > 120000) {
        clearInterval(iv)
        setLoading(false)
      }
    }, 350)
    return () => clearInterval(iv)
  }, [loading])

  // #6035 — the card keeps drawing for 500 ms after the guest answers, then
  // unmounts (DosShell #5662), so the cut from styled card to drawing tube is
  // a hand-off, not a jump. loading never re-rises, so exiting always clears;
  // the 120 s cap (the honest failure) hands off the same way. Reduced-motion
  // players keep the instant hand-off: no linger, no animation.
  useEffect(() => {
    if (loading || error) { setExiting(false); return undefined }
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce) return undefined
    setExiting(true)
    const t = setTimeout(() => setExiting(false), 500)
    return () => clearTimeout(t)
  }, [loading, error])

  // Seedless report (#1473): King's Quest runs a binary AGI ROM in js-dos — no
  // seed to pin and game memory is unreadable from the shell. tick is elapsed
  // frames; score/done stay honest zeros so a filed report still pinpoints when
  // the run happened. Same pattern as components/DosShell.jsx (Ultima I–V).
  useEffect(() => {
    let tick = 0
    let alive = true
    const raf = () => { if (alive) { tick++; requestAnimationFrame(raf) } }
    requestAnimationFrame(raf)
    exposeFeedbackState(() => ({ tick, score: 0, done: false }))
    return () => {
      alive = false
      unexposeFeedbackState()
    }
  }, [])

  // Pause handler
  useEffect(() => {
    const handlePause = (e) => {
      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault()
        setPaused(p => !p)
      }
    }
    window.addEventListener('keydown', handlePause)
    return () => window.removeEventListener('keydown', handlePause)
  }, [])

  const handleResume = useCallback(() => {
    setPaused(false)
    if (rootRef.current) rootRef.current.focus()
  }, [])

  const handleSubmit = useCallback((e) => {
    e.preventDefault()
    const text = inputVal.trim()
    if (!text) return
    setInputVal('')
    if (/^(esc|escape)$/.test(text.toLowerCase())) pressKey(KEY.escape)
    else typeText(text)
    setTimeout(() => inputRef.current?.focus(), 50)
  }, [inputVal])

  const game = GAMES.find(g => g.label === label)

  // DEV test hook. Stage 0's job for King's Quest is to prove the two AI seams
  // exist: can we reach the emulator's keyboard, and can we read a clean 320x200
  // frame? Everything in stage 3 (OCR, sprite match, screen graph) is built on
  // `grab`/`print` being real, so they are exposed now and asserted now.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const api = {
      keysReady: () => keysReady(),
      keysDebug: () => keysDebug(),
      press: (spec) => pressKey(spec),
      arrow: (dir) => pressArrow(dir),
      focus: () => focusEmulator(rootRef.current),
      type: (text) => typeText(text),
      canvas: () => {
        const c = findCanvas(rootRef.current)
        return c ? { found: true, w: c.width, h: c.height } : { found: false }
      },
      grab: () => toDataUrl(rootRef.current),
      // Returns { w, h, meanLuma, nonBlack } — enough to assert "the emulator is
      // drawing something" without shipping an image through the wire.
      sample: () => {
        const buf = sampleBuffer(rootRef.current)
        if (!buf) return null
        let lum = 0
        let lit = 0
        for (let i = 0; i < buf.data.length; i += 4) {
          const l = (buf.data[i] * 299 + buf.data[i + 1] * 587 + buf.data[i + 2] * 114) / 1000
          lum += l
          if (l > 24) lit++
        }
        const px = buf.data.length / 4
        return { w: buf.w, h: buf.h, meanLuma: Math.round(lum / px), nonBlack: +(lit / px).toFixed(3) }
      },
      print: () => framePrint(rootRef.current),
      // Arm + lab switch, so an A/B run is a query param, not a rebuild.
      arm: () => effectiveArm(GAMES.find(g => g.label === label)),
      setSensor: (next) => { setArm(selectArm(next)); return getArm() },
      state: () => ({ loading, error, paused, keys: keysReady(), wiring: keysDebug(), canvas: api.canvas() }),
    }
    window.__kqTest = api
    return () => { if (window.__kqTest === api) delete window.__kqTest }
  }, [loading, error, paused, label])

  // #4674 art pass (ART.md #3 "texture, not flat fills"): our chrome gets period
  // material — a CRT scanline veil over a warm graphite gradient, the language of
  // the 1984 machine this title ran on. Canvas is never touched: js-dos draws it
  // and the sensors read it. doscheck's texture law marks the two always-present
  // chrome strips with data-kq-chrome and fails if the veil ever goes flat again.
  const CRT_VEIL = 'repeating-linear-gradient(0deg, rgba(255,255,255,0.028) 0 1px, rgba(0,0,0,0.12) 1px 2px, rgba(0,0,0,0) 2px 4px)'

  const btn = {
    flexShrink: 0, background: 'linear-gradient(180deg, #382d1c 0%, #221a0f 55%, #15100a 100%)', border: '1px solid #4c4231',
    borderRadius: 6, color: '#e8dcc0', fontFamily: 'monospace', fontSize: 13,
    padding: '4px 10px', cursor: 'pointer', minWidth: 38, textAlign: 'center',
  }

  return (
    <div className="fixed inset-0 bg-black flex flex-col items-center justify-center">
      <style>{`
        @keyframes kq-caret { 0%, 45% { opacity: 1 } 50%, 100% { opacity: 0 } }
        @keyframes kq-crt-roll { 0% { transform: translateY(0) } 100% { transform: translateY(3px) } }
        @keyframes kq-crt-breathe { 0%, 100% { opacity: 1 } 50% { opacity: 0.6 } }
        @media (prefers-reduced-motion: no-preference) {
          .kq-crt-roll { animation: kq-crt-roll 4s linear infinite }
          .kq-crt-breathe { animation: kq-crt-breathe 3.5s ease-in-out infinite }
          .kq-dust { animation: kq-dust var(--kq-dur) linear var(--kq-delay) infinite }
        }
        @keyframes kq-shimmer { 0% { left: -40% } 100% { left: 100% } }
        @keyframes kq-dust { 0% { transform: translateY(0); opacity: 0 } 16% { opacity: var(--kq-dust-peak) } 68% { opacity: calc(var(--kq-dust-peak) * 0.55) } 100% { transform: translateY(-54px); opacity: 0 } }
        .kq-dust { opacity: calc(var(--kq-dust-peak) * 0.5) }
        @keyframes kq-title-glow { 0%, 100% { text-shadow: 0 0 14px rgba(245,179,1,.38), 0 0 44px rgba(245,179,1,.16) } 50% { text-shadow: 0 0 24px rgba(245,179,1,.52), 0 0 64px rgba(245,179,1,.22) } }
        /* #6035 — boot handoff (DosShell #5662 idiom): the card used to cut
           straight from styled chrome to raw canvas with no transition. It
           eases in on mount and eases out at the hand-off, over the guest
           already drawing underneath. Reduced-motion players get the instant
           swap back. */
        @keyframes kq-card-in { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
        @keyframes kq-card-out { from { opacity: 1; transform: none } to { opacity: 0; transform: translateY(-8px) } }
        .kq-card { animation: kq-card-in 0.24s ease-out }
        .kq-card.kq-card-exiting { animation: kq-card-out 0.45s ease-out forwards }
        @media (prefers-reduced-motion: reduce) { .kq-card, .kq-card.kq-card-exiting { animation: none !important } }
        .kqinput::placeholder { color: #8a7a5c; opacity: 1 }
        .kqbtn:hover { border-color: #7a6a4a !important; color: #fdf3d8 !important }
        .kqbtn:active { transform: translateY(1px) }
        .kqsend:hover { border-color: #c0883c !important; color: #ffdf9e !important }
        .kqsend:active { transform: translateY(1px) }
      `}</style>
      <div className="relative flex flex-col w-full h-full max-w-4xl max-h-full">

        {/* Emulator surface — framed like a console machine, not a floating
            rectangle. The canvas itself is never restyled: it is the game,
            sized and drawn by js-dos. */}
        <div data-kq-chrome="frame" style={{
          flex: 1, minHeight: 0, display: 'flex', padding: '10px 10px 0 10px',
          background: `${CRT_VEIL}, linear-gradient(180deg, #13110d 0%, #0a0908 55%, #060605 100%)`,
        }}>
          <div style={{
            position: 'relative', flex: 1, borderRadius: 10, overflow: 'hidden',
            background: '#050505', border: '1px solid #262626',
            boxShadow: 'inset 0 0 70px rgba(0,0,0,0.85), 0 0 34px rgba(0,0,0,0.55)',
          }}>
            {/* DOS canvas — takes all remaining space */}
            <div ref={rootRef} style={{ position: 'absolute', inset: 0, display: error ? 'none' : 'block' }} />

            {/* Live CRT glass over the tube (#5246): the cabinet's veil stops at
                the frame band and the screen read as a dead black plate, so the
                AGI scenes pasted flat into the cabinet. A powered 1984 tube has
                scanlines, a curved-glass vignette and a phosphor wash — the
                DosShell #4419 stack in this cabinet's amber. Layered IN FRONT of
                the canvas, never on it: the canvas is never restyled (#4384 —
                the pixel/OCR sensors read raw pixels), pointer-events-none keeps
                every click reaching the emulator, z-index 5 sits under the boot
                card (10) and the error plate (11). Alphas follow DosShell's #4573
                tuning so the game's own palette dominates the glass; doscheck
                caps them so no future pass can re-mud the tube. */}
            <div data-kq-glass style={{ position: 'absolute', inset: 0, zIndex: 5, pointerEvents: 'none' }}>
              <div className="kq-crt-roll" style={{
                position: 'absolute', inset: 0,
                background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.16) 0px, rgba(0,0,0,0.16) 1px, transparent 1px, transparent 3px)',
              }} />
              <div style={{
                position: 'absolute', inset: 0,
                background: 'radial-gradient(ellipse at 50% 46%, rgba(245,179,1,0.030) 0%, transparent 55%, rgba(0,0,0,0.26) 100%)',
              }} />
              <div className="kq-crt-breathe" style={{ position: 'absolute', inset: 0, background: 'rgba(245,179,1,0.022)' }} />
            </div>

            {/* A boot that can take a minute is not a broken page: while the
                emulator loads, say so. No fake percentage — only that we wait.
                The card stays up until the guest's first real frame (#6035,
                the poll above) and eases out over the drawing tube (#5662).
                pointer-events:none keeps every click and focus reaching the
                emulator underneath — doscheck clicks the canvas center while
                the tube is still dark. Card type stays in the warm phosphor
                family and legible (#6708): cool grays broke the card's palette
                coherence and the footnote sank to ~3:1 against the void. */}
            {(loading || exiting) && !error && (
              <div data-kq-boot="card" className={exiting ? 'kq-card kq-card-exiting' : 'kq-card'} style={{ position: 'absolute', inset: 0, zIndex: 10, pointerEvents: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: `${CRT_VEIL}, radial-gradient(58% 30% at 50% 33%, rgba(245,179,1,0.075) 0%, transparent 70%), radial-gradient(46% 26% at 50% 105%, rgba(255,196,88,0.20) 0%, transparent 66%), radial-gradient(125% 70% at 50% 106%, rgba(245,179,1,0.22) 0%, rgba(176,120,44,0.09) 46%, transparent 72%), radial-gradient(130% 100% at 50% 38%, #100d08 0%, #060504 74%)` }}>
                {/* The room the title sits in (#5568): seeded dust drifting in
                    the tube's light over the warm horizon wash. Decorative and
                    pointer-inert; the text stack above it stays the signal. */}
                <div aria-hidden="true" style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
                  {BOOT_DUST.map((m, i) => (
                    <span key={i} className="kq-dust" style={{
                      position: 'absolute', left: `${m.left}%`, top: `${m.top}%`,
                      width: m.size, height: m.size, borderRadius: '50%',
                      background: 'rgba(245,205,130,0.9)',
                      '--kq-dust-peak': m.peak, '--kq-dur': `${m.dur}s`, '--kq-delay': `${m.delay}s`,
                    }} />
                  ))}
                </div>
                <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div style={{ fontFamily: 'monospace', fontSize: 11, letterSpacing: '0.35em', color: '#a99a72', textTransform: 'uppercase', marginBottom: 16 }}>AGI INTERACTIVE · 1984</div>
                <h1 style={{ margin: 0, fontFamily: 'monospace', fontWeight: 700, fontSize: 'clamp(26px, 6vw, 54px)', letterSpacing: '0.14em', lineHeight: 1.18, textAlign: 'center', color: '#f5b301', animation: 'kq-title-glow 2.6s ease-in-out infinite' }}>KING'S<br />QUEST</h1>
                <div style={{ marginTop: 24, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#e8d9ae', letterSpacing: '0.18em' }}>LOADING DOSBOX</span>
                  <span aria-hidden="true" style={{ fontFamily: 'monospace', fontSize: 12, color: '#f5b301', animation: 'kq-caret 1s steps(1,end) infinite' }}>▮</span>
                </div>
                <div aria-hidden="true" style={{ marginTop: 12, position: 'relative', height: 4, width: 'min(300px, 74%)', borderRadius: 2, background: '#161616', overflow: 'hidden' }}>
                  <div style={{ position: 'absolute', top: 0, bottom: 0, width: '38%', borderRadius: 2, background: 'linear-gradient(90deg, transparent, #f5b301, transparent)', animation: 'kq-shimmer 1.5s linear infinite' }} />
                </div>
                <div style={{ marginTop: 16, fontFamily: 'monospace', fontSize: 11, letterSpacing: '0.12em', color: '#948a6b', textAlign: 'center', padding: '0 16px' }}>THE EMULATOR TAKES A MINUTE OR TWO TO BOOT</div>
                </div>
              </div>
            )}

            {/* Error plate — the shell stays alive and says what happened. */}
            {error && (
              <div style={{ position: 'absolute', inset: 0, zIndex: 11, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, background: `${CRT_VEIL}, radial-gradient(130% 100% at 50% 38%, #0d0505 0%, #050202 72%)` }}>
                <div style={{ fontFamily: 'monospace', fontSize: 11, letterSpacing: '0.35em', color: '#f87171' }}>SIGNAL LOST</div>
                <div style={{ fontFamily: 'monospace', fontSize: 14, color: '#fca5a5', textAlign: 'center', maxWidth: 460, lineHeight: 1.5 }}>Failed to load game: {error}</div>
                <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#6b7280' }}>Reload the page to retry.</div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom bar — manual controls only until the brain lands (AI-PLAN §7 stage 6) */}
        {!error && (
          <div data-kq-chrome="bar" style={{
            flexShrink: 0, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8,
            padding: '5px 10px calc(5px + env(safe-area-inset-bottom))',
            background: `${CRT_VEIL}, linear-gradient(180deg, #100e0b 0%, #080807 100%)`,
            borderTop: '1px solid #26231d',
          }}>
            {/* The lab switch, visible even with no brain mounted: it states what
                the title *could* sense, and SWITCH ARM lets a paired A/B run be
                driven from the harness without a rebuild. */}
            <AiBadge
              arm={arm}
              running={false}
              arms={armsForGame(GAMES.find(g => g.label === label))}
              onArm={(a) => setArm(selectArm(a))}
            />
            {/* Intro screens / dialogs: ESC, Enter, Space */}
            {[
              { label: 'ESC', spec: KEY.escape },
              { label: '↵', spec: KEY.enter },
              { label: '␣', spec: KEY.space },
            ].map(({ label: l, spec }) => (
              <button key={l} className="kqbtn" onClick={() => pressKey(spec)} style={btn}>{l}</button>
            ))}

            {[
              { label: '←', dir: 'left' },
              { label: '↑', dir: 'up' },
              { label: '↓', dir: 'down' },
              { label: '→', dir: 'right' },
            ].map(({ label: l, dir }) => (
              <button key={l} className="kqbtn" onClick={() => pressArrow(dir)} style={{ ...btn, color: '#d6ab71', fontSize: 18, fontWeight: 700, lineHeight: 1, letterSpacing: 0, padding: '2px 9px', minWidth: 42 }}>{l}</button>
            ))}

            <form onSubmit={handleSubmit} style={{ flex: 1, minWidth: 140, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ color: '#b8935a', fontFamily: 'monospace', fontSize: 14 }}>▶</span>
              <input
                ref={inputRef}
                className="kqinput"
                value={inputVal}
                onChange={e => setInputVal(e.target.value)}
                placeholder="type command, tap Send…"
                autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
                style={{
                  flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none',
                  color: '#e8dcc0', fontFamily: 'monospace', fontSize: 15, caretColor: '#f5b301',
                }}
              />
              <button type="submit" className="kqsend" style={{
                flexShrink: 0, background: 'linear-gradient(180deg, #7a4d1c, #4a2f0e)', border: '1px solid #c0883c', borderRadius: 6,
                color: '#ffdf9e', fontFamily: 'monospace', fontSize: 13, fontWeight: 700,
                padding: '5px 14px', cursor: 'pointer',
              }}>
                Send
              </button>
            </form>
          </div>
        )}

        {paused && game && <PauseOverlay game={game} onResume={handleResume} />}
      </div>
    </div>
  )
}

const KingsQuestGame = () => (
  <DosGame bundleUrl="games/kingsquest.jsdos" label="KING'S QUEST" />
)

export default KingsQuestGame
