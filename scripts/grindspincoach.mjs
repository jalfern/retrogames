// grindspincoach — #3941 slice 39: TEACH THE ASK, PROVEN WITH REAL KEYS.
// The Node laws pin the manspin gate/read=commit demo-refusal in pure code; this
// leg proves the PAGE: a first-timer's steered manual gets the coach chip
// `IN A MANUAL, STEER + HOLD — 360!` (data-q=coach, real DOM), a TAP closes the
// ask at the commit tick WITHOUT earning it (and the lesson re-arms), a HOLD
// earns on the paid `manual:extend` and retires the chip, and a third manual is
// silent while the physics still pays (quiet forever, earned-quiet). Sampling
// rides the contract's live coach view + the real chip element, in-page at rAF
// cadence — never pixel guesses (slice-35/36/37/38 browser doctrine).
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const r = new Report('grindspincoach')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)); if (errors.length <= 2) console.log('PAGEERROR STACK:', e.stack) })

// clean slate — a previous visit's demonstrated-beats store would retire the
// lesson before this leg can prove it teaches (grindlinedrive doctrine)
await page.evaluate(() => window.localStorage.clear())
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })

// real key with a wire check + press/release fallback (slice-37 doctrine:
// headless DOM keys can die mid-suite — verify, fall back, say so)
let domAlive = true
const keyDown = async (k) => { if (domAlive) await page.keyboard.down(k); else await page.evaluate((kk) => window.__grindTest.press(kk), k); return k }
const keyUp = async (k) => { if (domAlive) await page.keyboard.up(k); else await page.evaluate((kk) => window.__grindTest.release(kk), k) }

// in-page rAF-cadence sampler: hint + visible chip text + the earn flag (with
// the target it flipped at) + the HUD msg — sampled from the contract view.
const sampleStart = () => page.evaluate(() => {
    window.__s39 = []
    window.__s39iv = setInterval(() => {
        const s = window.__grindTest.state()
        const el = document.querySelector('[data-q="coach"]')
        window.__s39.push({
            hint: s.coach ? s.coach.hint : null,
            chip: el && el.style.opacity === '1' ? el.textContent : null,
            earned: !!(s.coach && s.coach.flags && s.coach.flags.manspin === 1),
            target: s.manualTarget || 0,
            msg: document.querySelector('[data-q="msg"]')?.textContent || '',
        })
    }, 16)
})
const sampleStop = () => page.evaluate(() => { clearInterval(window.__s39iv); return window.__s39 })
const ASK = 'IN A MANUAL, STEER + HOLD — 360!'

const manualStart = async (steerKey) => {
    await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.phase === 'play' && !s.air }, null, { timeout: 8000 })
    await page.evaluate(() => window.__grindTest.teleport({ x: 10, z: -14, y: 0, heading: 0, speed: 6, vy: 0 }))
    await page.waitForTimeout(350)
    await keyDown('Space')
    await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 })
    await keyUp('Space')
    await page.waitForFunction(() => !window.__grindTest.state().air, null, { timeout: 4000 })
    await keyDown('Space')
    const started = await page.waitForFunction(() => window.__grindTest.state().manual, null, { timeout: 800 })
        .then(() => true).catch(() => false)
    if (!started && domAlive) {          // DOM keys died — same keysRef fallback
        domAlive = false
        await page.keyboard.up('Space').catch(() => {})
        await page.evaluate(() => window.__grindTest.press('Space'))
        await page.waitForFunction(() => window.__grindTest.state().manual, null, { timeout: 800 })
    }
    await keyDown(steerKey)
    return started
}
const endManual = async () => { await keyUp('Space'); await page.waitForFunction(() => !window.__grindTest.state().manual, null, { timeout: 2000 }) }

// start the run with a real key (drops in — the lobby card retires, started=1)
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
r.check('the run starts from the attract with a real key', true)

// ── 1) TAP — steer released before the boundary. The chip must NAME the ask
// while steer can still latch (arm window), shut at the commit tick when the
// hold dies, speak no 360!, and NOT earn the beat.
await sampleStart()
await manualStart('ArrowRight')
await page.waitForTimeout(120)                       // steer latches, released before commit (~0.35 s)
await keyUp('ArrowRight')
await page.waitForTimeout(500)                       // past the commit + the completed 180
const tapTail = await page.evaluate(() => window.__grindTest.state().manual === true)
let tapSamples = await sampleStop()
await endManual()
const tapAsked = tapSamples.some((s) => s.hint === 'manspin' && s.chip === ASK)
const tailSilent = tapSamples.slice(-12).every((s) => s.hint !== 'manspin')
const tapEarned = tapSamples.some((s) => s.earned)
const tapSpoke = tapSamples.some((s) => s.msg === '360!')
r.check('the chip names the ask in the arm window — real DOM text `IN A MANUAL, STEER + HOLD — 360!` while steer can still commit',
    tapAsked, `asked=${tapAsked} domAlive=${domAlive}`)
r.check('a tap closes the ask at the commit tick — silent tail, no 360! spoken, the lesson unspent (re-arms, never burns)',
    tailSilent && !tapSpoke && !tapEarned && tapTail, `tail=${tailSilent} spoke=${tapSpoke} earned=${tapEarned} manualStill=${tapTail}`)

// ── 2) HOLD — the re-armed lesson: steer held through the boundary extends,
// the paid `manual:extend` earns the beat at the extended target, and the chip
// retires on the earn.
await sampleStart()
await manualStart('ArrowRight')
const grew360 = await page.waitForFunction(() => window.__grindTest.state().manualTarget >= 360, null, { timeout: 1500 }).then(() => true).catch(() => false)
const earnedAt = await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.coach && s.coach.flags && s.coach.flags.manspin === 1 }, null, { timeout: 1200 })
    .then(() => page.evaluate(() => ({ target: window.__grindTest.state().manualTarget, hint: window.__grindTest.state().coach.hint })))
    .catch(() => null)
await page.waitForTimeout(250)
let holdSamples = await sampleStop()
await keyUp('ArrowRight')
await endManual()
const holdAsked = holdSamples.some((s) => s.hint === 'manspin' && s.chip === ASK)
const afterEarnSilent = earnedAt ? holdSamples.filter((s) => s.earned).every((s) => s.hint !== 'manspin') : false
r.check('the missed tap re-armed it — the second (held) manual speaks the same chip again',
    holdAsked, `asked=${holdAsked}`)
r.check('the hold earns ON the paid extend — flags.manspin flips with the board already at 360, and the chip retires the tick it is earned',
    grew360 && !!earnedAt && earnedAt.target >= 360 && earnedAt.hint !== 'manspin' && afterEarnSilent,
    `grew=${grew360} earned=${JSON.stringify(earnedAt)}`)

// ── 3) THIRD manual — quiet forever: the spent beat never shows again, but
// the ladder itself still pays (the lesson retired; the verb did not).
await sampleStart()
await manualStart('ArrowRight')
const paidAgain = await page.waitForFunction(() => window.__grindTest.state().manualTarget >= 360, null, { timeout: 1500 }).then(() => true).catch(() => false)
const thirdSpoke = await page.waitForFunction(() => document.querySelector('[data-q="msg"]')?.textContent === '360!', null, { timeout: 900 }).then(() => true).catch(() => false)
let thirdSamples = await sampleStop()
await keyUp('ArrowRight')
await endManual()
const thirdQuiet = thirdSamples.every((s) => s.hint !== 'manspin' && s.chip !== ASK)
r.check('earned-quiet forever — a third steered manual never shows the chip again, yet 360! still speaks and the ladder still pays',
    thirdQuiet && paidAgain && thirdSpoke, `quiet=${thirdQuiet} paid=${paidAgain} spoke=${thirdSpoke}`)

r.check('zero page errors across the whole leg', errors.length === 0, errors.slice(0, 2).join(' | '))
r.exit(browser)
