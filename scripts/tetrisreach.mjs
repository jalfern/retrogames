// tetrisreach — the #4271 slide-in on the LIVE page: the attract demo is
// alive (locks climb), a pocket under a lip gets seeded in the running demo,
// the planner hands the demo a waypoint plan, and the piece really slides in
// and locks in the pocket — graded from painted pixels once the frame has
// settled (tetrisplay doctrine: never grade the first glance). Zero page
// errors throughout. Needs the dev server on DEV_PORT (default 5173).

import { launch, openGame, Report } from './lib/harness.mjs'

const URL = process.env.TETRIS_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/tetris`
const FX = 88, FY = 48, CELL = 8

const r = new Report('tetrisreach')
const HARD_DEADLINE = setTimeout(() => { console.error('tetrisreach: hard deadline hit — the page wedged'); process.exit(1) }, 240000)
const browser = await launch()
const page = await openGame(browser, { url: URL, viewport: { width: 900, height: 760 }, hook: '__tetrisTest' })
const probe = () => page.evaluate(() => window.__tetrisTest.probe())
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

const settle = async (pred, ms = 4000) => {
    for (let t = 0; t < ms; t += 50) {
        const p = await probe()
        if (pred(p)) return p
        await page.waitForTimeout(50)
    }
    return probe()
}

let p = await settle((s) => s.screen === 'attract', 6000)
r.check('attract is up', p.screen === 'attract', p.screen)

// 1. the demo is alive before we touch it
const locks0 = p.locks
p = await settle((s) => s.locks > locks0 + 1, 4000)
r.check('the attract demo drives itself (locks climb)', p.locks > locks0 + 1, `locks ${locks0} -> ${p.locks}`)

// 2. seed the pocket mid-attract: lip row17 cols0-4, pocket floor row19
// cols1-4, forced I at SPAWN — the live planner must answer with the waypoint
const seeded = await page.evaluate(() => window.__tetrisTest.seedPocketDemo())
r.check('the live planner routes the pocket through a waypoint', seeded === 'via x5 y17', seeded)
p = await settle((s) => s.plan && s.plan.x === 1 && s.plan.y === 17 && s.plan.via && s.plan.via.x === 5, 2000)
r.check('the demo carries the pocket plan with the slide waypoint',
    !!p.plan && p.plan.x === 1 && p.plan.rot === 0 && p.plan.y === 17 && !!p.plan.via && p.plan.via.x === 5,
    JSON.stringify(p.plan))
const locksBefore = p.locks

// 3. pixels: the lip is painted, and the pocket row gets painted in the I's
// colour — a different one from the lip (graded once settled, not at first).
// 3. the lock lands first, then the picture catches up (the first painted
// frame can trail the state flip in headless Chrome by up to ~400ms — bdrive
// doctrine: poll until the pixels settle, never grade the first glance).
const locksLanded = await settle((s) => s.locks > locksBefore, 5000)
r.check('the pocket lock advanced the demo', locksLanded.locks > locksBefore, `locks ${locksBefore} -> ${locksLanded.locks}`)
const px = (row, col) => page.evaluate(({ FX, FY, CELL, row, col }) => {
    const cv = document.querySelector('canvas[data-tetris-stage]')
    const g = cv.getContext('2d', { willReadFrequently: true })
    const d = g.getImageData(FX + col * CELL + 4, FY + row * CELL + 4, 1, 1).data
    return [d[0], d[1], d[2]]
}, { FX, FY, CELL, row, col })
const lit = (c) => c[0] > 60 || c[1] > 60 || c[2] > 60
let lip = [0, 0, 0]
for (let t = 0; t < 3000 && !lit(lip); t += 100) { await page.waitForTimeout(100); lip = await px(17, 2) }
r.check('the lip paints above the pocket', lit(lip), lip.join(','))
let pocket = []
for (let t = 0; t < 3000 && !(pocket.length === 4 && pocket.every(lit)); t += 100) {
    pocket = [await px(18, 1), await px(18, 2), await px(18, 3), await px(18, 4)]
    await page.waitForTimeout(100)
}
r.check('the I slid in: row 18 cols 1-4 painted', pocket.length === 4 && pocket.every(lit),
    pocket.map((c) => c.join('.')).join(' '))
const hueDiff = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])
const distinct = pocket.length === 4 && pocket.every((c) => lit(c) && hueDiff(c, lip) > 60)
r.check('the pocket fill is the I colour, not the lip colour', distinct,
    `lip ${lip.join(',')} fill ${(pocket[1] || [0, 0, 0]).join(',')}`)
p = locksLanded

// 4. the demo carries on after the trick
const locksAfter = p.locks
p = await settle((s) => s.locks > locksAfter + 1, 5000)
r.check('the attract keeps playing after the slide-in', p.locks > locksAfter + 1, `locks ${locksAfter} -> ${p.locks}`)

r.check('zero page errors', errors.length === 0, errors.join(' | '))
clearTimeout(HARD_DEADLINE)
await browser.close()
r.exit()
