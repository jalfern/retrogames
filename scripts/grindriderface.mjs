// grindriderface — #4643 THE FACING LAW, ON THE LIVE PAGE.
// Jon saw the boy riding backwards; grindcheck slice 90 pins the authored axis
// (the cap brim) and the compose witness node-side. This leg reads the REAL
// three.js objects — the head/chest forward axes through the live bone chain
// and the board's nose axis — and compares them with the sim's velocity
// heading on ground ticks: dot > 0.9 head and chest, nose ≈ 1, over a novice
// run whose steering sweeps the heading through the bowl, plus the switch
// stance's agreed mirror (same face law, mirrored grammar). Numbers only —
// per the issue, a picture-read is not evidence here.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { parkHeight, AIM_AIR } from '../src/games/GrindCity/park.js'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const r = new Report('grindriderface')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)); if (errors.length <= 2) console.log('PAGEERROR STACK:', e.stack) })

await page.evaluate(() => window.localStorage.clear())
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })

// one honest sample: the facing view + the sim state, read in the same frame
const facing = () => page.evaluate(() => {
    const g = window.__grindTest
    const f = g.rigFacing()
    const s = g.state()
    return { ...f, y: s.y, x: s.x, z: s.z, air: !!s.air }
})
const dotv = (a, h) => a.x * Math.cos(h) + a.z * Math.sin(h)
const groundedTick = (f) => f.hero && f.phase === 'play' && f.speed > 1.5
    && !f.air && f.y <= parkHeight(f.x, f.z) + AIM_AIR

async function sampleRun(ms, step = 120) {
    const ticks = []
    const t0 = Date.now()
    while (Date.now() - t0 < ms) {
        const f = await facing()
        if (groundedTick(f)) ticks.push(f)
        else if (f.phase !== 'play') { await page.evaluate(() => window.__grindTest.start()); await page.waitForTimeout(600) }
        await page.waitForTimeout(step)
    }
    return ticks
}

await page.evaluate(() => window.__grindTest.start())
await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })

// wait for the hero (GLB body) before judging the GLB's facing — the fallback
// box rig carries no hero, and the box was never the bug.
await page.waitForFunction(() => window.__grindTest.rigFacing().hero === true, null, { timeout: 12000 })

// the novice run: hold LEFT through the bowl, then RIGHT — the heading sweeps
// the circle so the law is proved at many travel directions, not one straight.
await page.evaluate(() => window.__grindTest.press('ArrowLeft'))
const runL = await sampleRun(5200)
await page.evaluate(() => { const g = window.__grindTest; g.release('ArrowLeft'); g.press('ArrowRight') })
const runR = await sampleRun(5200)
await page.evaluate(() => window.__grindTest.release('ArrowRight'))
const ticks = [...runL, ...runR]

const octant = (h) => Math.floor(((h % (2 * Math.PI)) + 2 * Math.PI) / (Math.PI / 4)) % 8
const octs = new Set(ticks.map(t => octant(t.heading)))
const badHead = ticks.filter(t => dotv(t.head, t.heading) <= 0.9)
const badChest = ticks.filter(t => dotv(t.chest, t.heading) <= 0.9)
const badNose = ticks.filter(t => dotv(t.nose, t.heading) <= 0.99)
const worstHead = Math.min(...ticks.map(t => dotv(t.head, t.heading)))
const worstChest = Math.min(...ticks.map(t => dotv(t.chest, t.heading)))
const worstNose = Math.min(...ticks.map(t => dotv(t.nose, t.heading)))
r.check(`#4643 grounded, the boy looks where he rides — ${ticks.length} ground ticks over a steered novice run, heading swept across ${octs.size} octants: every tick head·v̂ > 0.9 and chest·v̂ > 0.9 and nose·v̂ > 0.99 (worst ${worstHead.toFixed(3)} / ${worstChest.toFixed(3)} / ${worstNose.toFixed(3)})`,
    ticks.length >= 25 && octs.size >= 4 && badHead.length === 0 && badChest.length === 0 && badNose.length === 0)
r.check('#4643 the sweep reached real travel directions (≥4 octants of heading, both carves contributed)',
    octs.size >= 4 && runL.length >= 8 && runR.length >= 8)

// the agreed mirror: switch stance keeps the face law and mirrors the grammar.
const stance = async (sw) => {
    await page.evaluate((q) => window.__grindTest.teleport(q), { x: 5, z: -12, y: parkHeight(5, -12), speed: 4, heading: 0.6, sw, air: false })
    await page.waitForTimeout(320)
    return facing()
}
const reg = await stance(false)
const swt = await stance(true)
r.check('#4643 switch is the agreed mirror — regular rides lead arm 0 and kicks leg-right, switch mirrors to lead arm 1 and leg-left, and the head STILL faces travel in both (dot > 0.9): the deliberate stance mirror, never a backwards body',
    dotv(reg.head, reg.heading) > 0.9 && dotv(swt.head, swt.heading) > 0.9
    && reg.diag && reg.diag.lead === 0 && reg.diag.kick === 'leg-right'
    && swt.diag && swt.diag.lead === 1 && swt.diag.kick === 'leg-left')

// die and restart: the pit-floor slam (grindfacedrive's proven route) — then
// a fresh run faces its travel again.
let died = false
for (let attempt = 0; attempt < 4 && !died; attempt++) {
    await page.evaluate(() => window.__grindTest.teleport({ x: 5, z: 7, y: -2.2, speed: 6, heading: 0, letters: { S: true, K: true, A: true, T: true, E: true }, gapDone: false }))
    await page.evaluate(() => { const g = window.__grindTest; g.press('Space'); setTimeout(() => g.release('Space'), 70) })
    await page.waitForFunction(() => window.__grindTest.state().air === true, null, { timeout: 4000 }).catch(() => {})
    await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.air && s.vy <= -3 && s.y <= -1.55 }, null, { timeout: 4000 }).catch(() => {})
    await page.evaluate(() => { const g = window.__grindTest; g.press('ShiftLeft'); setTimeout(() => g.release('ShiftLeft'), 70) })
    await page.waitForFunction(() => window.__grindTest.state().phase !== 'play', null, { timeout: 6000 }).catch(() => {})
    died = (await page.evaluate(() => window.__grindTest.state().phase)) !== 'play'
}
r.check('the run dies (a slammed flip leaves play)', died, `phase=${await page.evaluate(() => window.__grindTest.state().phase)}`)
await page.evaluate(() => window.__grindTest.start())
await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
await page.evaluate(() => window.__grindTest.press('ArrowUp'))
await page.waitForTimeout(900)
await page.evaluate(() => window.__grindTest.release('ArrowUp'))
const fresh = await facing()
r.check('restart rides forward too — a fresh run, the first steered ground tick reads head·v̂ > 0.9 (no pose leaked through the death)',
    groundedTick(fresh) && dotv(fresh.head, fresh.heading) > 0.9,
    JSON.stringify({ ...fresh, d: +dotv(fresh.head, fresh.heading).toFixed(3), air: fresh.air }))

// #3941 slice 91 — THE LEAN ON THE LIVE PAGE: drop onto the plaza rail
// (grindposedrive arm B's proven route), ride it, and on every settled grind
// tick the rendered deck's +z edge lift must mirror the sim's recorded side
// (sign(−roll) = grindSide, |roll| ≥ 0.008 once the wind settles) — the side
// the latch records is the side the real three.js chain draws. Numbers only,
// per this file's own rule: the mirror-pair geometry itself is Node-pinned in
// grindcheck (the position rides the rail line, so a live re-derivation here
// would measure ~0 — the honest split).
await page.evaluate(() => window.__grindTest.start())
await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
const leanAll = []
for (let attempt = 0; attempt < 4 && leanAll.filter(v => v.g).length < 12; attempt++) {
    await page.evaluate(() => window.__grindTest.teleport({ x: -11, z: -2, y: 0.05, heading: 0, speed: 5, vy: 0 }))
    await page.waitForTimeout(150)
    await page.evaluate(() => { const g = window.__grindTest; g.press('Space'); setTimeout(() => g.release('Space'), 70) })
    for (let i = 0; i < 30; i++) {
        const f = await page.evaluate(() => {
            const g = window.__grindTest
            const fr = g.rigFacing(); const s = g.state()
            return { g: !!s.grinding, side: s.grindSide, roll: fr.roll, phase: s.phase }
        })
        if (f.phase === 'play' && !f.g) leanAll.push({ g: false, side: f.side, roll: f.roll, phase: f.phase })
        else if (f.g && f.phase === 'play') leanAll.push(f)
        else if (f.g) leanAll.push({ ...f, g: false })
        await page.waitForTimeout(60)
    }
    if ((await page.evaluate(() => window.__grindTest.state().phase)) !== 'play') {
        await page.evaluate(() => window.__grindTest.start())
        await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
    }
}
const rides = leanAll.filter(v => v.g)
const late = rides.slice(4)   // let POSE_WIND settle before judging magnitude
const badLean = late.filter(v => (v.side !== 1 && v.side !== -1) || Math.sign(-v.roll) !== v.side || Math.abs(v.roll) < 0.008)
r.check('#3941 slice 91 the page LEANS to the recorded side — the drive rides the plaza rail (' + late.length + ' settled grind ticks): grindSide ∈ {−1,+1} on every tick and the rendered deck\'s +z edge mirrors it — sign(−roll) = side, |roll| ≥ 0.008 — what the latch records, the chain draws',
    late.length >= 10 && badLean.length === 0,
    `rides=${rides.length} sides=${[...new Set(late.map(v => v.side))].join('/')} worst|roll|=${late.length ? Math.min(...late.map(v => Math.abs(v.roll))).toFixed(3) : 'n/a'}`)
r.check('#3941 slice 91 the wire never lies: grindSide is 0 off the rail on every non-grind sample of the drive',
    leanAll.every(v => v.g === (v.side !== 0)), JSON.stringify(leanAll.map(v => `${v.g ? 1 : 0}:${v.side}`).slice(0, 12)))

r.check('zero page errors across the whole session', errors.length === 0, errors.slice(0, 2).join(' | '))
r.exit(browser)
