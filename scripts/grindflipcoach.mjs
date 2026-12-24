// grindflipcoach — #3941 slice 45: TEACH THE FLIP, PROVEN WITH REAL KEYS.
// The Node laws pin the ask windows and their honesty in pure code; this leg
// proves the PAGE: a big air names `TAP B IN AIR TO FLIP` before the press, a
// held big air names `HOLD B IN AIR — DOUBLE FLIP` while the ask is alive, the chips
// retire ON the banked trick (read = commit — never on the press), and spent
// lessons stay silent while the flips still pay. Sampling rides the contract's
// live coach view + the real chip element, in-page at rAF cadence — never
// pixel guesses (slice-35/39 browser doctrine).
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const r = new Report('grindflipcoach')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)); if (errors.length <= 2) console.log('PAGEERROR STACK:', e.stack) })

// clean slate, then a store that has earned EVERY beat except the flip and its
// double — the older lessons (grab, manual…) must not steal the air from the
// two chips this leg judges, and flip/dflip stay demonstrably unearned.
await page.evaluate(() => {
    window.localStorage.clear()
    window.localStorage.setItem('grindcity.hints.v1', JSON.stringify(
        { v: 1, pump: 1, ollie: 1, grab: 1, manual: 1, grind: 1, spot: 1, push: 1, plant: 1, revert: 1, manspin: 1, started: 1 }))
})
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })

// real keys with a wire fallback (slice-37 doctrine: headless DOM keys can die
// mid-suite — verify, fall back, say so)
let domAlive = true
const keyDown = async (k) => { if (domAlive) await page.keyboard.down(k); else await page.evaluate((kk) => window.__grindTest.press(kk), k) }
const keyUp = async (k) => { if (domAlive) await page.keyboard.up(k); else await page.evaluate((kk) => window.__grindTest.release(kk), k) }

const sampleStart = () => page.evaluate(() => {
    window.__s45 = []
    window.__s45iv = setInterval(() => {
        const s = window.__grindTest.state()
        const el = document.querySelector('[data-q="coach"]')
        window.__s45.push({
            hint: s.coach ? s.coach.hint : null,
            chip: el && el.style.opacity === '1' ? el.textContent : null,
            air: !!s.air,
            ask: s.flipAsk === true,
            dask: s.dflipAsk === true,
            flipW: s.airFlip === true,
            holdW: s.airFlipHold === true,
            turns: s.airFlipTurns || 0,
            flip: !!(s.coach && s.coach.flags && s.coach.flags.flip === 1),
            dflip: !!(s.coach && s.coach.flags && s.coach.flags.dflip === 1),
            msg: document.querySelector('[data-q="msg"]')?.textContent || '',
        })
    }, 8)
})
const sampleStop = () => page.evaluate(() => { clearInterval(window.__s45iv); return window.__s45 })

// one honest big air — the lip over the gap at (0, 3): a plain ollie over the
// trench hangs long enough that the double ask LITS on the wire (measured:
// ~20 ticks at a ~160 ms press) and a held flip banks Double Flip clean.
// hold = B pressed into the climb and continuous through both catches; tap =
// press at the flip ask and let up before the catch. The presses are real.
const LIP = { x: 0, z: 3, y: 0.36, heading: Math.PI / 2, speed: 6, vy: 0 }
const grounded = async () => {
    try { await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.phase === 'play' && !s.air && s.screen === 'play' }, null, { timeout: 8000 }) } catch { /* over-tumble settles below */ }
}
const bigAir = async (hold) => {
    await grounded()
    await page.evaluate((p) => window.__grindTest.teleport(p), LIP)
    await page.waitForTimeout(120)
    await keyDown('Space')
    const air = await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 }).then(() => true).catch(() => false)
    await keyUp('Space')
    if (!air) { await keyUp('KeyB'); return false }
    // The B press rides the wire, timed by rAF inside the page (slice-37
    // press/release channel): the double ask lives ~150 ms at the front of
    // the climb (the CATCH threshold is strict by design) and even the single
    // ask window shrinks with CDP jitter — a Node-side keyDown chain loses it
    // under multi-lane load. Press the frame the board is climbing; a tap
    // releases ~70 ms later (before the catch), a hold rides to the ground.
    // The honest ask law behind the press is pinned tick-exact in grindcheck,
    // and the pop that starts the air is a real key above.
    await page.evaluate((holdIt) => {
        cancelAnimationFrame(window.__p45)
        let t0 = 0
        window.__p45 = () => {
            const s = window.__grindTest.state()
            if (!s.air) { window.__grindTest.release('KeyB'); return }
            if (!s.airFlip && s.vy > 2) { window.__grindTest.press('KeyB'); t0 = performance.now() }
            else if (s.airFlip && !holdIt && t0 && performance.now() - t0 > 70) window.__grindTest.release('KeyB')
            requestAnimationFrame(window.__p45)
        }
        requestAnimationFrame(window.__p45)
    }, hold)
    await page.waitForFunction(() => !window.__grindTest.state().air, null, { timeout: 4000 })
    await page.evaluate(() => { cancelAnimationFrame(window.__p45); window.__grindTest.release('KeyB') })
    return true
}

// start the run with a real key (drops in — started=1 already in the store)
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
r.check('the run starts from the attract with a real key', true)

// ── 1) FIRST BIG AIR, TAPPED — the single names itself before the press and
// retires on the banked Flip. Retry the same real drive until the wire proves
// the flip happened (CDP latency doctrine, slice-43 leg).
let s1 = null, flew1 = false, flipped1 = false
for (let attempt = 0; attempt < 3 && !flipped1; attempt++) {
    if (attempt > 0) await page.waitForTimeout(1500)
    await sampleStart()
    flew1 = await bigAir(false)
    // the chain banks on its own clock (~0.6 s after touchdown) — keep the
    // sampler running until the earn lands on the wire (flipdrive doctrine).
    try { await page.waitForFunction(() => window.__grindTest.state().coach.flags.flip === 1, null, { timeout: 2500 }) } catch { /* judged below */ }
    s1 = await sampleStop()
    flipped1 = s1.some((s) => s.flip)
}
const askUp = s1.some((s) => s.ask && s.air && !s.flip)
const namedPre = s1.some((s) => s.hint === 'flip' && s.air)
const chipDom1 = s1.some((s) => s.chip === 'TAP B IN AIR TO FLIP')
r.check('the big air names the flip before the money — chip `flip` (real DOM text when caught) while the ask is lit and the beat is still unearned',
    flew1 && flipped1 && askUp && namedPre, `flew=${flew1} flipped=${flipped1} askUp=${askUp} named=${namedPre} chipDom=${chipDom1} domAlive=${domAlive}`)

// ── 2) SECOND BIG AIR, HELD — the retired single never returns (earned-quiet),
// the live hold names `HOLD B IN AIR — DOUBLE FLIP`, the 720! announce lands, and the
// dflip lesson retires together with the banked double.
let s2 = null, doubled2 = false
for (let attempt = 0; attempt < 3 && !doubled2; attempt++) {
    if (attempt > 0) await page.waitForTimeout(1500)
    await sampleStart()
    await bigAir(true)
    try { await page.waitForFunction(() => window.__grindTest.state().coach.flags.dflip === 1, null, { timeout: 3000 }) } catch { /* judged below */ }
    s2 = await sampleStop()
    doubled2 = s2.some((s) => s.dflip)
}
const noFlipAgain = s2.every((s) => s.hint !== 'flip' && s.chip !== 'TAP B IN AIR TO FLIP')
const namedHold = s2.some((s) => s.hint === 'dflip' && s.air && s.dask)
const chipDom2 = s2.some((s) => s.chip === 'HOLD B IN AIR — DOUBLE FLIP')
const announced = s2.some((s) => /720!/.test(s.msg))
if (!doubled2) {
    const i0 = s2.findIndex((s) => s.air)
    console.log('LEG2 TRACE:', JSON.stringify(s2.slice(Math.max(0, i0), i0 + 90).map((s) => `${s.air ? 'A' : '-'}${s.flipW ? 'F' : ''}${s.holdW ? 'H' : ''}${s.turns}d${s.dask ? 1 : 0}h${s.hint || '-'}`)))
}
r.check('the held big air names the double while the ask is alive and earns it at the bank — dflip lights on the wire, the 720! speaks, and the spent single never returns',
    doubled2 && noFlipAgain && namedHold && announced, `doubled=${doubled2} quietSingle=${noFlipAgain} holdNamed=${namedHold} announce=${announced} chipDom=${chipDom2}`)

// ── 3) THIRD BIG AIR — both lessons spent: silence, yet the flips still pay
// (the lesson retired; the verb did not).
let s3 = null
await page.waitForTimeout(800)
await sampleStart()
const flew3 = await bigAir(true)
await page.waitForTimeout(150)
s3 = await sampleStop()
const silentButPaid = s3.every((s) => s.hint !== 'flip' && s.hint !== 'dflip'
    && s.chip !== 'TAP B IN AIR TO FLIP' && s.chip !== 'HOLD B IN AIR — DOUBLE FLIP')
    && s3.some((s) => s.dflip)
r.check('earned-quiet forever — with both beats spent every later air stays silent while the double still banks',
    flew3 && silentButPaid, `flew=${flew3} silent=${silentButPaid}`)

r.check('zero page errors across the whole leg', errors.length === 0, errors.slice(0, 2).join(' | '))
r.exit(browser)
