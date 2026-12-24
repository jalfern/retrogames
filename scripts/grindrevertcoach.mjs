// grindrevertcoach — #3941 slice 43 (#4291): TEACH THE GLUE, PROVEN WITH REAL KEYS.
// The Node laws pin the revert gate and its demo-refusal in pure code; this leg
// proves the PAGE: a plant's arc names `OFF THE WALL — REVERT AS YOU LAND` while the
// verb is still payable (the revert banks only at the landing, so the chip speaks
// BEFORE the money), the lesson retires ON the paid revert (read = commit), and a
// second plant stays quiet while the HUD still answers REVERT (earned-quiet).
// Sampling rides the contract's live coach view + the real chip element, in-page
// at rAF cadence — never pixel guesses (slice-35/39 browser doctrine).
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const r = new Report('grindrevertcoach')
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

// in-page sampler at 8 ms — the arc window ahead of the grab gate (airT ≤ 0.12)
// is short; 16 ms could alias past it.
const sampleStart = () => page.evaluate(() => {
    window.__s43 = []
    window.__s43iv = setInterval(() => {
        const s = window.__grindTest.state()
        const el = document.querySelector('[data-q="coach"]')
        window.__s43.push({
            hint: s.coach ? s.coach.hint : null,
            chip: el && el.style.opacity === '1' ? el.textContent : null,
            air: !!s.air,
            earned: !!(s.coach && s.coach.flags && s.coach.flags.revert === 1),
            plant: !!(s.coach && s.coach.flags && s.coach.flags.plant === 1),
            msg: document.querySelector('[data-q="msg"]')?.textContent || '',
        })
    }, 8)
})
const sampleStop = () => page.evaluate(() => { clearInterval(window.__s43iv); return window.__s43 })

// pump up the south quarterpipe and plant at the gate (slice-35 staging on keys:
// teleport is the DEV knob, the presses are real). No B-hold: pumping raises
// the transit speed through the plant-ready zone so the gate sighting-to-press
// latency can land the Space over the crest as a plain ollie instead (measured:
// with the pump the leg goes red, without it the zone is wide enough).
const plantAtWall = async () => {
    await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.phase === 'play' && !s.air }, null, { timeout: 8000 })
    await page.evaluate(() => window.__grindTest.teleport({ x: -15, z: 9, y: 0, heading: Math.PI / 2, speed: 6, vy: 0 }))
    await page.waitForTimeout(350)
    const pressed = await page.waitForFunction(() => {
        const s = window.__grindTest.state()
        return !s.air && s.slope >= 0.70 && s.speed >= 3
    }, null, { timeout: 8000 }).then(() => true).catch(() => false)
    if (!pressed && domAlive) { domAlive = false; await page.keyboard.up('Space').catch(() => {}) }
    await keyDown('Space')
    const flew = await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 1200 }).then(() => true).catch(() => false)
    await keyUp('Space')
    if (!flew && domAlive) {
        domAlive = false
        await page.evaluate(() => window.__grindTest.press('Space'))
        await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 1200 })
    }
    await page.waitForFunction(() => !window.__grindTest.state().air, null, { timeout: 4000 })
    return flew
}

// start the run with a real key (drops in — the lobby card retires, started=1)
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
r.check('the run starts from the attract with a real key', true)

// ── 1) FIRST PLANT — the arc names the glue BEFORE the money: the revert banks
// only at the landing, so the chip must be up while the verb is still payable,
// and retire exactly when the paid revert flips the flag. The plant press is a
// ~150 ms zone on the wall (speed decays through 3 m/s); a rare CDP latency
// spike turns the attempt into a plain ollie — so the leg retries the SAME real
// drive (up to three times) and judges the attempt whose flags prove the plant
// happened. The keys stay real; only the judgement waits for the honest arc.
let s1 = null, flew1 = false, planted1 = false
for (let attempt = 0; attempt < 3 && !planted1; attempt++) {
    if (attempt > 0) await page.waitForTimeout(1800)   // let a bail/flat landing settle
    await sampleStart()
    flew1 = await plantAtWall()
    await page.waitForTimeout(150)
    s1 = await sampleStop()
    planted1 = s1.some((s) => s.plant)
}
const arcNamed = s1.some((s) => s.hint === 'revert')
const namedWhileAir = s1.some((s) => s.hint === 'revert' && s.air)
const namedBeforePay = s1.some((s, i) => s.hint === 'revert' && !s1.slice(0, i + 1).some((x) => x.earned))
const chipText = s1.some((s) => s.chip === 'OFF THE WALL — REVERT AS YOU LAND')
const paid = s1.some((s) => s.earned && s.plant && /REVERT/.test(s.msg))
const quietAfter = (() => {
    const i = s1.findIndex((s) => s.earned)
    return i > -1 && s1.slice(i).every((s) => s.hint !== 'revert')
})()
r.check('the arc names the glue before the payout — chip `revert` (real DOM text when caught) while the board flies the plant and the beat is still unearned',
    flew1 && planted1 && arcNamed && namedWhileAir && namedBeforePay, `flew=${flew1} planted=${planted1} arcNamed=${arcNamed} beforePay=${namedBeforePay} chipDom=${chipText} domAlive=${domAlive}`)
r.check('read = commit on the page — the beat flips earned together with plant, the HUD has spoken REVERT, and the chip retires from the earn on',
    paid && quietAfter, `paid=${paid} quietAfterEarn=${quietAfter}`)

// ── 2) SECOND PLANT — quiet forever: the spent lesson never shows again, but
// the wallride still pays (the lesson retired; the verb did not).
await page.waitForTimeout(800)
let s2 = null, flew2 = false, planted2 = false
for (let attempt = 0; attempt < 3 && !planted2; attempt++) {
    if (attempt > 0) await page.waitForTimeout(1800)
    await sampleStart()
    flew2 = await plantAtWall()
    await page.waitForTimeout(150)
    s2 = await sampleStop()
    planted2 = s2.some((s) => s.plant)
}
const secondQuiet = s2.every((s) => s.hint !== 'revert' && s.chip !== 'OFF THE WALL — REVERT AS YOU LAND')
const paidAgain = s2.some((s) => /REVERT/.test(s.msg))
r.check('earned-quiet forever — a second plant never shows the chip again, yet REVERT +100 still speaks',
    flew2 && planted2 && secondQuiet && paidAgain, `quiet=${secondQuiet} paid=${paidAgain}`)

r.check('zero page errors across the whole leg', errors.length === 0, errors.slice(0, 2).join(' | '))
r.exit(browser)
