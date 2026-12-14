// popexplay — the advisory browser driver for PRINCE OF PERSIA EX (stage 1 of
// #7243): boot into the attract demo, real-key start, real-key run + jump, a
// staged fatal fall, the court restarting under the running hour — with zero
// page errors and screenshots for the eye. Needs `npm run dev` (or POPEX_URL).
import { launch, openGame, Report, opt } from './lib/harness.mjs'

const URL = process.env.POPEX_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/prince-of-persia-ex`
const r = new Report('popexplay')
const browser = await launch({ headless: opt(process.argv, '--headful', true) === false })
const page = await openGame(browser, { url: URL, hook: '__popexTest', start: false, viewport: { width: 960, height: 620 } })

const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
const probe = () => page.evaluate(() => window.__popexTest.probe())
const hash = () => page.evaluate(() => window.__popexTest.hash())

// 1. attract: the demo is alive, and it is the game's own brain driving
let p = await probe()
r.check('boots into attract', p.attract === true && p.status === 'play', `attract=${p.attract} status=${p.status}`)
const h1 = await hash()
await page.waitForTimeout(700)
const h2 = await hash()
r.check('the court demonstrates itself (attract autopilot)', h1 !== h2, `hash ${h1} -> ${h2}`)
await page.screenshot({ path: 'scripts/.shots/popex-attract.png' })

// 2. any key starts the run
await page.keyboard.press('Space')
await page.waitForTimeout(250)
p = await probe()
r.check('any key starts the run', p.attract === false && p.status === 'play', `attract=${p.attract}`)
const clock0 = p.clock
// the hour is 216000 ticks — one hour at the 60 Hz clock the sim runs on
r.check('the hour begins at 60:00', clock0 > 215000 && clock0 <= 216000, `clock=${clock0}`)

// 3. real-key play: the run covers ground, a held jump leaves and lands
const x0 = p.x
await page.keyboard.down('ArrowRight')
await page.waitForTimeout(600)
p = await probe()
r.check('running covers ground', p.x > x0 + 60, `x ${x0.toFixed(1)} -> ${p.x.toFixed(1)}`)
await page.keyboard.down('Space')
await page.waitForTimeout(120)
const air = await probe()
r.check('the jump leaves the ground', !air.onGround, `state=${air.state} vy=${air.vy.toFixed(1)}`)
await page.keyboard.up('Space')
await page.waitForTimeout(900)
await page.keyboard.up('ArrowRight')
p = await probe()
r.check('the jump lands back on the floor', p.onGround, `state=${p.state} y=${p.y.toFixed(1)}`)
await page.screenshot({ path: 'scripts/.shots/popex-play.png' })

// 4. death: a staged fatal fall, then the court restarts under the hour
await page.evaluate(() => window.__popexTest.plunge())
let sawDying = false
for (let i = 0; i < 40 && !sawDying; i++) {
    await page.waitForTimeout(100)
    p = await probe()
    if (p.status === 'dying') sawDying = true
}
r.check('a deep fall is fatal', sawDying, `status=${p.status}`)
for (let i = 0; i < 60 && p.status !== 'play'; i++) {
    await page.waitForTimeout(100)
    p = await probe()
}
r.check('the court restarts him', p.status === 'play', `status=${p.status}`)
r.check('the death did not end the run (no lives)', p.hp === 3, `hp=${p.hp}`)
r.check('the hour kept running through the death', p.clock < clock0, `clock ${clock0} -> ${p.clock}`)
r.check('he is back at the start marker', Math.abs(p.x - 72) < 2 && Math.abs(p.y - 432) < 2, `x=${p.x.toFixed(1)} y=${p.y.toFixed(1)}`)
await page.screenshot({ path: 'scripts/.shots/popex-restart.png' })

// 5. the whole drive left no trace in the console
r.check('zero page errors', errors.length === 0, errors.join(' | '))

r.exit(browser)