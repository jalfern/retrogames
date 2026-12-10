// SIMCITY-MIN — flood waters (#6081): the surge leaves a lake that DRAINS.
// citycheck grades the countdown in Node; this leg grades the pixels a
// player actually sees, on a PAUSED world (real Shift+/ key) driven through
// the DEV hooks — deterministic years, zero real-time drift between the
// world state and the graded frame:
//
//   npm run simcityfloodcheck     (needs `npm run dev`)
//
//   1. DROWNED LOTS WEAR WATER — the surge's own cells read water-blue at
//      the centre pixel; dry infrastructure next door stays dry.
//   2. THE BERM GETS THE LAP — a levee raised AFTER the surge, on the bank
//      of the standing water, carries the animated band on its water face.
//   3. THE LAKE DRAINS — two years on the water is gone (the scar reads
//      bare) and the lap is gone with it.
import { launch, requireDevServer, Report, relayNoise } from './lib/harness.mjs'

const URL = process.env.SC_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/simcity-min`
await requireDevServer(URL)

const r = new Report('simcityfloodcheck')
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
page.setDefaultTimeout(180000)
const errors = []
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) errors.push(`[console.error] ${m.text()}`) })

await page.goto(URL, { waitUntil: 'domcontentloaded' })
for (let i = 0; i < 100; i++) {
    if (await page.evaluate(() => !!window.__scTest)) break
    await page.waitForTimeout(200)
}
r.check('the __scTest hook is live', await page.evaluate(() => !!window.__scTest))

const wait = (ms) => page.waitForTimeout(ms)
// sim.js T constants mirrored (the browser bundle cannot import them here —
// if sim.js renames a tile, citycheck goes red first; this list has comments)
const T = { ROAD: 3, PLANT: 4, RES: 5, IND: 7, FIRE: 8, LEVEE: 10 }
const probe = () => page.evaluate(() => window.__scTest.probe())
const step = (inp) => page.evaluate((i) => window.__scTest.step(i), inp)
const years = (n) => page.evaluate((k) => window.__scTest.years(k), n)
const cellAt = (x, y) => page.evaluate(([a, b]) => window.__scTest.probe().cellAt(a, b), [x, y])
// one pixel at a row offset inside the cell (the canvas is 28px tiles)
const px = (gx, gy, row = 14) => page.evaluate(([x, y, o]) => {
    const c = document.querySelector('canvas[data-sc-stage]')
    if (!c) return null
    const d = c.getContext('2d').getImageData(x * 28 + 14, y * 28 + o, 1, 1).data
    return [d[0], d[1], d[2]]
}, [gx, gy, row])
// the river's own family: every water tone this game paints is blue-dominant
// and bright — the river (#265e83, b 131), the standing-water overlay and the
// berm lap all sit at b >= 131. An undeveloped lot's base (#3a5a6b, b 107) is
// the trap this threshold exists for: blue-grey enough to look wet at a
// glance, and it once graded as water while the lots stood dry.
const isWater = (rgb) => !!rgb && rgb[2] > 120 && rgb[2] > rgb[0] + 40

// start: a real key on the attract screen takes scenario 0 (RIVERBEND)
await page.keyboard.press('Digit1')
await wait(300)
let s = await probe()
r.check('the real key started RIVERBEND in play', s && s.screen === 'play' && s.sc === 0, `screen ${s && s.screen} sc ${s && s.sc}`)
// pause: the world freezes; years() then drives it with zero real-time drift
await page.keyboard.press('Shift+Slash')
await wait(200)

// the floodplain fixture — citycheck's floodCity(true) verbatim, station
// included: the year-9 fire strikes the factory, and a jobless home shrinks
// to level 0, so the year-16 surge would find nothing to drown. The station
// sits at (13,8) instead of citycheck's (15,9): fireRadius 5 covers the same
// blocks (and the same nearFire value bonus), leaving (15,9) — the one grass
// cell beside the drowned lots — open for the post-surge levee.
for (let x = 13; x <= 17; x++) await step({ tool: T.ROAD, place: [x, 7] })
await step({ tool: T.IND, place: [14, 8] })
await step({ tool: T.RES, place: [15, 8] })
await step({ tool: T.RES, place: [16, 8] })
await step({ tool: T.PLANT, place: [17, 8] })
await step({ tool: T.ROAD, place: [14, 9] })
await step({ tool: T.FIRE, place: [13, 8] })
await years(16)                        // the year-16 surge
s = await probe()
r.check(`the world reached the surge year (Y${s.year})`, s.year === 16, `year ${s.year}`)
const c158 = await cellAt(15, 8)
const c168 = await cellAt(16, 8)
r.check(`the drowned lots carry standing water (flood ${c158 && c158.flood}/${c168 && c168.flood})`,
    !!c158 && c158.flood === 2 && !!c168 && c168.flood === 2)
await wait(700)                        // the surge's particle bursts expire (30 frames)

// 1 — the drowned lots read water; the dry road beside them does not
const w158 = await px(15, 8)
r.check(`drowned lot (15,8) reads water (${w158})`, isWater(w158))
const w168 = await px(16, 8)
r.check(`drowned lot (16,8) reads water (${w168})`, isWater(w168))
const dry = await px(13, 7)
r.check(`the dry road at (13,7) is not water (${dry})`, !isWater(dry))

// 2 — the lap: a levee raised AFTER the surge, on the bank of the standing
// water, gets the animated band on its water-facing (north) edge. (15,9) is
// the one grass cell that is road-adjacent (14,9) AND beside a drowned lot
// (15,8) — the lap reads c.flood on the N4 neighbour.
await step({ tool: T.LEVEE, place: [15, 9] })
const lev = await cellAt(15, 9)
r.check(`the post-surge levee was raised at (15,9) (t ${lev && lev.t})`, !!lev && lev.t === T.LEVEE)
await wait(700)
const lap = await px(15, 9, 5)
r.check(`the berm lap leans on the standing water (${lap})`, isWater(lap))

// 3 — the lake drains: two years on, the water is gone and the lap with it
await years(2)
await wait(400)                        // let paint() redraw the drained world
s = await probe()
r.check(`two years drained the lake (Y${s.year})`, s.year === 18, `year ${s.year}`)
const drained = await px(15, 8)
r.check(`the drowned lot reads bare scar, not water (${drained})`, !isWater(drained))
const noLap = await px(15, 9, 5)
r.check(`the lap is gone with the water (${noLap})`, !isWater(noLap))

await wait(400)
const clean = errors.filter((e) => !/favicon|Download the React DevTools/i.test(e))
r.check('zero page errors', clean.length === 0, clean.slice(0, 3).join(' | '))

r.exit(browser)
