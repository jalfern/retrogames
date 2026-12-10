// grindbeddrive — #5840's residual, proven live: the browser leg that watches
// the ROLL BED across a full session. The Node laws (grindcheck) pin rollVoice's
// math and the cabinet's regex; nothing here ever watched the bed the page
// actually feeds the mixer. This leg does — attract hum before the first key,
// the drop-in law match, speed tracking, PAUSE SPAM, TAB-AWAY → BACK, the
// REPLAY HANDOFF, and the restart — asserting what rollProbe mirrors: the last
// law output the cabinet sent (probe = law output, same frame as state()). The
// hush keeps the graph alive (`on` stays true, gain EXACT 0, the filter holds
// its last voice); the stop on the handoff kills it (`on` false); the restart
// wakes it. Zero page errors — the drive doctrine: assert the probe's truth,
// not pixel guesses.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { rollVoice, ROLL_MAX, ROLL_TOP, ROLL_FLOOR, ROLL_CUT_LO, ROLL_CUT_HI, ROLL_ATTRACT_K } from '../src/games/GrindCity/music.js'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const r = new Report('grindbeddrive')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)); if (errors.length <= 2) console.log('PAGEERROR STACK:', e.stack) })

// ONE evaluate = ONE frame: state() and rollProbe() read in the same breath,
// so the law-computed expectation compares same-frame values. stateOf rounds
// speed to 2 dp (the probe's law consumed the raw speed): gain error ≤ 3.7e-5
// (tolerance 0.0002), cut error ≤ 6.2 Hz (tolerance 8).
const read = () => page.evaluate(() => ({ state: window.__grindTest.state(), probe: window.__grindTest.rollProbe() }))
const law = (st) => rollVoice({ speed: st.speed, air: st.air, grind: st.grinding, tumble: null, slip: 0, attract: false })
const dropIn = (speed) => page.evaluate((s) => window.__grindTest.teleport({ x: 5, z: -10, y: 0, heading: 0, speed: s, vy: 0 }), speed)

// ── 0) ATTRACT HUM — the bed lives before the first key: the demo bot rides
// the plaza and the bed hums at half the voice (ROLL_ATTRACT_K). Poll a clean
// grounded frame (air/grind/tumble own their own laws, not this one).
let hum = null
for (let i = 0; i < 40 && !hum; i++) {
    const q = await read()
    if (q.probe.on && q.probe.gain > 0 && q.state.phase === 'play' && !q.state.air && !q.state.grinding) hum = q
    else await page.waitForTimeout(100)
}
r.check('the bed hums before the first key — attract rides the voice at half ceiling',
    !!hum && hum.probe.gain <= ROLL_MAX * ROLL_ATTRACT_K + 1e-4
    && hum.probe.cut >= ROLL_CUT_LO && hum.probe.cut <= ROLL_CUT_HI,
    hum ? `gain=${hum.probe.gain} cut=${hum.probe.cut} speed=${hum.state.speed}` : 'bed never hummed in attract')

// tap to start: a real key drops the rider in
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })

// ── 1) DROP-IN TRUTH — grounded roll: the probe matches the law exactly
// (within the wire's rounding), the graph is alive, the voice is the grounded
// one. Teleport arms no slip, and 450 ms outlasts any window (τ ramp settled,
// slip — had one been armed — decayed to EXACT 0 in its 0.3 s world-time).
await dropIn(6)
await page.waitForTimeout(450)
const base = await read()
const baseLaw = law(base.state)
r.check('the drop-in bed speaks with speed — probe matches the law (gain ±0.0002, cut ±8 Hz over the wire rounding)',
    base.state.screen === 'play' && base.state.phase === 'play' && !base.state.air && !base.state.grinding
    && base.probe.on === true
    && Math.abs(base.probe.gain - baseLaw.gain) <= 0.0002
    && Math.abs(base.probe.cut - baseLaw.cut) <= 8,
    `gain=${base.probe.gain}/${baseLaw.gain} cut=${base.probe.cut}/${baseLaw.cut} speed=${base.state.speed}`)

// ── 2) SPEED TRACKS — the bed says "rolling" harder: 4 m/s is a mumble,
// 11 m/s sings near the ceiling; the monotonic step is the bounded law.
await dropIn(4)
await page.waitForTimeout(250)
const slow = await read()
await dropIn(11)
await page.waitForTimeout(250)
const fast = await read()
r.check('the bed tracks speed — 11 m/s sings louder than 4 m/s, both under the ceiling',
    slow.probe.on && fast.probe.on && fast.probe.gain > slow.probe.gain + 0.02
    && fast.probe.gain <= ROLL_MAX + 1e-4 && fast.probe.cut >= ROLL_CUT_LO && fast.probe.cut <= ROLL_CUT_HI,
    `slow=${slow.probe.gain}@${slow.state.speed} fast=${fast.probe.gain}@${fast.state.speed}`)

// ── 3) PAUSE SPAM — the named scenario. Pause hushes to EXACT zero but the
// graph lives (`on` stays true) and the filter HOLDS its last voice (the hush
// branch never rewrites the cut). Even spam ends unpaused; the bed never dies.
const prePause = await read()
await page.keyboard.press('Escape')
await page.waitForTimeout(250)
const paused1 = await read()
await page.waitForTimeout(300)
const paused2 = await read()
await page.keyboard.press('Escape')
await page.waitForTimeout(250)
const resumed = await read()
for (let i = 0; i < 6; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(60) }
await page.waitForTimeout(300)
const afterSpam = await read()
r.check('pause hushes to exact zero without killing the graph — `on` stays true, gain 0, the filter holds its last voice',
    prePause.probe.on && paused1.probe.on && paused1.probe.gain === 0
    && paused2.probe.gain === 0 && paused2.probe.cut === paused1.probe.cut
    && resumed.probe.gain > 0 && resumed.probe.on,
    `pre=${prePause.probe.gain} paused=${paused1.probe.gain}/${paused2.probe.gain} cutHold=${paused1.probe.cut}=${paused2.probe.cut} resumed=${resumed.probe.gain}`)
r.check('pause spam survives — six toggles (even parity) end unpaused, bed alive, screen still play',
    afterSpam.state.screen === 'play' && afterSpam.probe.on && afterSpam.probe.gain > 0
    && Number.isFinite(afterSpam.probe.gain) && Number.isFinite(afterSpam.probe.cut),
    `screen=${afterSpam.state.screen} on=${afterSpam.probe.on} gain=${afterSpam.probe.gain}`)

// ── 4) TAB-AWAY → BACK — the named scenario. A hidden tab hushes the bed the
// same door pause rides (visibilityState in the hush gate); back resumes the
// voice. The override is a getter swap + a real visibilitychange dispatch —
// rAF keeps ticking, the gate reads the property, exactly like a real hide.
await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
})
await page.waitForTimeout(250)
const away = await read()
await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
    document.dispatchEvent(new Event('visibilitychange'))
})
await page.waitForTimeout(300)
const back = await read()
await page.evaluate(() => { delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')) })
r.check('tab-away hushes, tab-back resumes — the hidden door rides the same hush as pause',
    away.probe.on && away.probe.gain === 0 && back.probe.on && back.probe.gain > 0,
    `away=${away.probe.gain} back=${back.probe.gain}`)

// ── 5) REPLAY HANDOFF — the named scenario. One banked letter makes the run
// replay-worthy; the clock runs out; the screen leaves 'play' and the bed STOP
// (the lifecycle law: rollRuns false for replay — the graph dies, not hushes).
await page.evaluate(() => window.__grindTest.teleport({ letters: { S: true } }))
await page.evaluate(() => window.__grindTest.teleport({ timeLeft: 0.02 }))
let handedOff = false
try {
    await page.waitForFunction(() => window.__grindTest.state().screen !== 'play', null, { timeout: 3000 })
    handedOff = true
} catch { /* recorded below */ }
const handoff = await read()
r.check('the replay handoff stops the bed — screen leaves play, `on` goes false (stop, not hush)',
    handedOff && handoff.state.screen === 'replay' && handoff.probe.on === false,
    `screen=${handoff.state.screen} on=${handoff.probe.on}`)

// ── 6) RESTART — the full session closes its loop: start() drops a fresh run,
// the bed wakes and speaks the law again.
await page.evaluate(() => window.__grindTest.start())
await page.waitForTimeout(300)
await dropIn(6)
await page.waitForTimeout(450)
const fresh = await read()
const freshLaw = law(fresh.state)
r.check('restart wakes the bed — fresh run, grounded roll, the law speaks again',
    fresh.state.screen === 'play' && fresh.probe.on === true && fresh.probe.gain > 0
    && Math.abs(fresh.probe.gain - freshLaw.gain) <= 0.0002
    && Math.abs(fresh.probe.cut - freshLaw.cut) <= 8,
    `screen=${fresh.state.screen} gain=${fresh.probe.gain}/${freshLaw.gain} cut=${fresh.probe.cut}/${freshLaw.cut}`)

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)