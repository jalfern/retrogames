// probe-tidal-steer.mjs — #6168 controls audit (Jon, 2026-12-14, on the issue):
// "look at direction / controls, I think there is a bug … Check that steering
// does what the stick or keys say at every speed and heading, in and out of
// turns, and after a jump or a crash."
//
// The probe measures WHICH WAY THE NOSE ACTUALLY SWINGS relative to the chase
// cam when a steer key / the stick says +1. The frame: the cam sits at
// p − f·behind and lookAt(p + f·5.5) with f = (sin h, cos h); the mesh is
// rotation.y = heading. A Node/three replica of that frame puts world +X at
// NDC x = −0.38 — LEFT of screen when facing +Z. The sim turns
// heading += steer·TURN_K·authority·…, so steer = +1 (ArrowRight) swings the
// nose toward +X = screen LEFT. This probe proves that end-to-end through the
// real event path and leaves the screenshots as evidence.
//
// Legs: L1 straight baseline · L2 marker hulls at ±20 m (which world side is
// screen-right, seen) · L3 ArrowRight held · L4 ArrowLeft held · L5 hop +
// steer airborne · L6 dead-center buoy miss (penalty) + steer · L7 phone:
// stick dragged right, pad().steer sign.
import { launchChrome } from './lib/chromeboot.mjs'
import { stickVec } from '../src/components/virtualDir.js'

const url = `http://localhost:${process.env.DEV_PORT || 5178}/retrogames/tidal-rush`
const R = (v) => Math.round(v * 1000) / 1000

// Node side: the stick convention — a right drag must read x > 0.
console.log('stickVec(+40 px right) -> x =', R(stickVec(40, 0).x), '(drag right = +x)')

const browser = await launchChrome({ channel: 'chrome' })
try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    page.on('pageerror', (e) => console.log('[pageerror]', e.message))
    await page.goto(url, { waitUntil: 'load' })
    await page.waitForFunction('window.__tidalTest', { timeout: 20000 })

    const craft = () => page.evaluate(() => window.__tidalTest.craft())
    const pad = () => page.evaluate(() => window.__tidalTest.pad())
    const snap = (name) => page.screenshot({ path: `scripts/.shots/${name}.png` })

    // --- take the seat, run to speed ---------------------------------------
    await page.evaluate(() => window.__tidalTest.setMode('play'))
    await page.keyboard.down('ArrowUp')
    await page.waitForFunction('window.__tidalTest.craft().speed > 9', { timeout: 30000 })
    await page.waitForTimeout(300)

    // --- L1: straight baseline ----------------------------------------------
    const l1 = await craft()
    await snap('steer-1-straight')

    // --- L2: markers — M+ sits toward heading-INCREASE (cos h, −sin h), the
    // way the nose swings at steer = +1; M− opposite. The shot says which one
    // lands on the screen's right. ------------------------------------------------
    const l2 = await page.evaluate(() => {
        const T = window.__tidalTest
        const c = T.craft()
        const fx = Math.sin(c.heading), fz = Math.cos(c.heading)
        const hx = Math.cos(c.heading), hz = -Math.sin(c.heading)
        const mp = { x: c.x + fx * 45 + hx * 20, z: c.z + fz * 45 + hz * 20 }
        const mm = { x: c.x + fx * 45 - hx * 20, z: c.z + fz * 45 - hz * 20 }
        T.place([
            { id: 1, x: mp.x, z: mp.z, speed: 0.1 },
            { id: 2, x: mm.x, z: mm.z, speed: 0.1 },
        ])
        return { heading: c.heading, mp, mm }
    })
    await page.waitForTimeout(200)
    await snap('steer-2-markers')

    // --- L3: hold ArrowRight --------------------------------------------------
    const h0 = (await craft()).heading
    await page.keyboard.down('ArrowRight')
    await page.waitForTimeout(120)
    const padR = await pad()
    await page.waitForTimeout(700)
    const l3 = await craft()
    await snap('steer-3-arrowright')          // shot taken WHILE held
    await page.keyboard.up('ArrowRight')
    const dRight = l3.heading - h0

    // --- L4: hold ArrowLeft ---------------------------------------------------
    const h1 = (await craft()).heading
    await page.keyboard.down('ArrowLeft')
    await page.waitForTimeout(800)
    const l4 = await craft()
    await snap('steer-4-arrowleft')
    await page.keyboard.up('ArrowLeft')
    const dLeft = l4.heading - h1

    // --- L5: hop, then steer airborne ------------------------------------------
    // The hop is EDGE-triggered (pad.a && !aWas, one hop per press) and a
    // keyboard.press() pair (~10 ms) can fall between 60 Hz ticks entirely —
    // hold Space past a tick and wait for the sim to report airborne before
    // steering. Air time is ~0.45 s (HOP_VY 2.2), so 150 ms of rudder fits.
    await page.waitForTimeout(400)             // settle on the water
    await page.keyboard.down('Space')          // HOP
    let airOk = true
    try {
        await page.waitForFunction('window.__tidalTest.craft().airborne', { timeout: 3000 })
    } catch { airOk = false }
    const a0 = await craft()
    await page.keyboard.down('ArrowRight')
    await page.waitForTimeout(150)
    const a1 = await craft()
    await page.keyboard.up('ArrowRight')
    await page.keyboard.up('Space')
    const dAir = a1.heading - a0.heading

    // --- L6: dead-center buoy miss (penalty), then steer ------------------------
    // 8 m out at speed 14 (~0.6 s of travel — less swell drift off the line);
    // a dead-center pass is always a miss (side ≈ 0) → PENALTY_GRAZE.
    await page.evaluate(() => {
        const T = window.__tidalTest
        const c = T.craft()
        const bearing = Math.atan2(c.gx - c.x, c.gz - c.z)
        T.place([{ id: 0, x: c.gx - Math.sin(bearing) * 8, z: c.gz - Math.cos(bearing) * 8, heading: bearing, speed: 14 }])
    })
    let penalty = false
    try {
        await page.waitForFunction('window.__tidalTest.state.penalty === true', { timeout: 12000 })
        penalty = true
    } catch { /* no penalty landed — report it */ }
    const h2 = (await craft()).heading
    await page.keyboard.down('ArrowRight')
    await page.waitForTimeout(400)
    const l6 = await craft()
    await page.keyboard.up('ArrowRight')
    await snap('steer-6-penalty')
    const dPen = l6.heading - h2

    await page.keyboard.up('ArrowUp')

    // --- L7: phone — drag the fixed stick right, read the pad -------------------
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    await phone.goto(url, { waitUntil: 'load' })
    await phone.waitForFunction('window.__tidalTest', { timeout: 20000 })
    await phone.evaluate(() => window.__tidalTest.setMode('play'))
    await phone.waitForFunction('window.__tidalTest.probe().tick > 100', { timeout: 30000 })
    const box = await phone.locator('[data-vc="fixedstick"]').boundingBox()
    let stickSteer = null
    if (box) {
        const cx = box.x + box.width / 2, cy = box.y + box.height / 2
        await phone.mouse.move(cx, cy)
        await phone.mouse.down()
        await phone.mouse.move(cx + 40, cy, { steps: 4 })
        await phone.waitForTimeout(200)
        stickSteer = await phone.evaluate(() => window.__tidalTest.pad().steer)
        await phone.mouse.up()
    }

    console.log(JSON.stringify({
        L1_straight: { heading: R(l1.heading), speed: R(l1.speed) },
        L2_markers: { heading: R(l2.heading), mPlus: l2.mp, mMinus: l2.mm,
            note: 'M+ = toward heading-increase (steer +1); read steer-2-markers.png for its screen side' },
        L3_arrowRight: { padSteer: R(padR.steer), dHeading: R(dRight), speed: R(l3.speed) },
        L4_arrowLeft: { dHeading: R(dLeft), speed: R(l4.speed) },
        L5_air: { airborneSeen: airOk, airborneAtStart: a0.airborne, airborneAtEnd: a1.airborne, dHeading: R(dAir) },
        L6_penalty: { penaltyLanded: penalty, dHeading: R(dPen), speed: R(l6.speed) },
        L7_stickRightDrag: { padSteer: stickSteer === null ? 'no fixedstick element' : R(stickSteer) },
        verdictHint: 'POST-FLIP expectation: ArrowRight → padSteer < 0 and dHeading < 0 (nose swings toward M− = screen-RIGHT); stick-right-drag → padSteer < 0',
    }, null, 1))
} finally {
    await browser.close()
}