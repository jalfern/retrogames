// tidalpadcheck — #6777: the DEFAULT touch pad must reach the sim.
//
// The registry declares method 'stick' (#420), so VirtualControls writes THE
// one pad (holder) — but readPad used to read only keys + padState, and the
// game never read the holder: measured on a phone viewport with real CDP
// touch, stick-up 2.5 s moved the hull 0.8 m of swell drift while ArrowUp
// covered 9.8 m at 6.7 m/s. The whole default touch pad was a knob with no
// wire (only the 'full' pad type worked — its stick writes padState).
//
// This check drives the default pad with real touch events (CDP, two
// pointers at once where the game needs two) and proves, through the sim:
//   1. stick-up  = throttle  (speed + distance the hull actually covers)
//   2. stick-left = steer    (heading actually turns)
//   3. stick-up + BRAKE button = the HANDSTAND commit bytes — brake AND
//      throttle > 0.5 in the same sample (the frozen sim law #3276/#3281:
//      that pair, airborne, is the +150/0.4 s handstand; tidaldrive proves
//      the law on keys, this proves the touch path into it)
//   4. SPIN / BOOST buttons land on the pad the sim reads (held.a / held.b)
//   5. the BRAKE button alone lands brake (its own rail — #2324)
//   6. airborne, a deliberate mid-size diagonal throw (raw |steer| 0.639 —
//      BELOW the sim's 0.7 air-lock) still LOCKS the barrel roll: game-side
//      capture shaping floors it at 0.75 (#6792 item 2; keys always delivered
//      ±1, the analog touch throw could not). Pre-fix this leg FAILS — it is
//      the regression signal.
//   7. the SAME throw on water stays RAW (< 0.7) — capture is airborne-only
// Advisory lane tool (#6777). Needs `npm run dev`; DEV_PORT selects the port.
import { openGame, launch } from './lib/harness.mjs'

const BASE = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames`
const browser = await launch()
const out = []
const ok = (n, c, x = '') => { out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
try {
    const page = await openGame(browser, {
        url: `${BASE}/tidal-rush?lite=1`, hook: '__tidalTest', touch: true,
        viewport: { width: 420, height: 800 },
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.waitForFunction('window.__game', { timeout: 20000 })
    ok('boots clean', errors.length === 0, errors.join(';'))

    // the default controller type for a method 'stick' game IS the fixed
    // stick — no ?padtype override: this leg is about the DEFAULT pad
    const cdp = await page.context().newCDPSession(page)
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts })
    const centerOf = async (sel) => {
        try {
            const b = await page.locator(sel).first().boundingBox({ timeout: 4000 })
            return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null
        } catch { return null }
    }

    // real tap starts the race (CDP touch, as the probe proved; the pad only
    // renders once the screen is 'play' — visible={play && !paused})
    await touch('touchStart', [{ x: 210, y: 300, id: 9 }])
    await touch('touchEnd', [])
    await page.waitForFunction(() => window.__tidalTest.probe().screen === 'play', { timeout: 5000 })
    await wait(4200) // countdown + settle

    const stick = await centerOf('[data-vc="fixedstick"]')
    const brakeBtn = await centerOf('[data-vc="c"]')
    const aBtn = await centerOf('[data-vc="a"]')
    const bBtn = await centerOf('[data-vc="b"]')
    ok('default pad draws stick + SPIN/BOOST + BRAKE rail',
        !!(stick && brakeBtn && aBtn && bBtn),
        `stick=${!!stick} brake=${!!brakeBtn} a=${!!aBtn} b=${!!bBtn}`)

    // hooks are defensive: a missing hook is a FAIL line, not a crashed run
    const pad = async () => { try { return await page.evaluate(() => window.__tidalTest.pad()) } catch { return null } }
    const craft = async () => { try { return await page.evaluate(() => window.__tidalTest.craft()) } catch { return null } }

    const legs = ['stick-up drives the sim (throttle)',
        'stick-up + BRAKE = the handstand commit bytes (brake ∧ throttle > 0.5)',
        'stick-left steers (heading turns)',
        'SPIN button lands on pad.a', 'BOOST button lands on pad.b',
        'BRAKE rail lands brake',
        'airborne diagonal throw locks the roll (capture shaping)',
        'water steer stays raw (capture is airborne-only)']
    if (!stick || !brakeBtn || !aBtn || !bBtn) {
        for (const n of legs) ok(n, false, 'pad element missing — the wire is not there')
    } else {
        // --- 1. stick-up = throttle ------------------------------------------------
        const base = await craft()
        await touch('touchStart', [{ x: stick.x, y: stick.y, id: 1 }])
        await wait(120)
        await touch('touchMove', [{ x: stick.x, y: stick.y - 40, id: 1 }])
        await wait(2500)
        const gas = await craft()
        const pGas = await pad()
        ok('stick-up drives the sim (throttle)',
            !!gas && !!pGas && gas.speed > 4 && pGas.throttle > 0.5,
            gas && pGas ? `speed ${base.speed.toFixed(2)}→${gas.speed.toFixed(2)} m/s, dx ${(gas.x - base.x).toFixed(2)} m, pad.throttle=${pGas.throttle.toFixed(2)}` : 'hook missing')

        // --- 3 (held while the stick is still on the gas): the handstand commit ---
        // two pointers at once — the stick's sectors are exclusive, so brake AND
        // gas can only coexist with a second held code (the #2324 rail)
        await touch('touchStart', [{ x: stick.x, y: stick.y - 40, id: 1 }, { x: brakeBtn.x, y: brakeBtn.y, id: 2 }])
        await wait(350)
        const commit = await pad()
        ok('stick-up + BRAKE = the handstand commit bytes (brake ∧ throttle > 0.5)',
            !!commit && commit.brake === true && commit.throttle > 0.5,
            commit ? `brake=${commit.brake} throttle=${commit.throttle.toFixed(2)}` : 'hook missing')
        await touch('touchEnd', [{ x: stick.x, y: stick.y - 40, id: 1 }]) // release BRAKE only
        await touch('touchEnd', []) // release the stick

        // --- 2. stick-left = steer --------------------------------------------------
        await wait(600)
        const h0 = (await craft()).heading
        await touch('touchStart', [{ x: stick.x, y: stick.y, id: 1 }])
        await wait(120)
        await touch('touchMove', [{ x: stick.x - 40, y: stick.y, id: 1 }])
        await wait(2000)
        const turned = await craft()
        await touch('touchEnd', [])
        ok('stick-left steers (heading turns)', Math.abs(turned.heading - h0) > 0.15,
            `heading ${h0.toFixed(2)}→${turned.heading.toFixed(2)} rad`)

        // --- 4. SPIN / BOOST buttons land on the pad the sim reads ------------------
        await touch('touchStart', [{ x: aBtn.x, y: aBtn.y, id: 1 }])
        await wait(250)
        const pA = await pad()
        await touch('touchEnd', [])
        await touch('touchStart', [{ x: bBtn.x, y: bBtn.y, id: 1 }])
        await wait(250)
        const pB = await pad()
        await touch('touchEnd', [])
        ok('SPIN button lands on pad.a', !!pA && pA.a === true, pA ? `a=${pA.a}` : 'hook missing')
        ok('BOOST button lands on pad.b', !!pB && pB.b === true, pB ? `b=${pB.b}` : 'hook missing')

        // --- 5. the BRAKE rail alone (its own #2324 contract) -----------------------
        await touch('touchStart', [{ x: brakeBtn.x, y: brakeBtn.y, id: 1 }])
        await wait(250)
        const pC = await pad()
        await touch('touchEnd', [])
        ok('BRAKE rail lands brake', !!pC && pC.brake === true, pC ? `brake=${pC.brake}` : 'hook missing')

        // --- 6. airborne capture: a deliberate diagonal throw locks the roll -------
        // #6792 item 2. Keys deliver ±1 (full capture, every tick); an analog
        // throw only crosses the sim's 0.7 air-lock past 41.2 px of the 56 px
        // travel — a mid-size 36 px diagonal (raw |steer| 0.639) never locked,
        // and game-side shapeAirSteer now floors a deliberate airborne push at
        // 0.75. Pre-fix this leg FAILS. Full-throttle warm-up straight up, then
        // poll airborne + steer ATOMICALLY in one evaluate; the instant the hull
        // flies, roll the SAME finger to the diagonal and hold it there.
        let airLocked = false
        let airSamples = 0
        let flightSeen = false
        let lastSteer = null
        await touch('touchStart', [{ x: stick.x, y: stick.y - 56, id: 1 }])
        const t6 = Date.now()
        while (Date.now() - t6 < 30000) {
            const s = await page.evaluate(() => {
                const t = window.__tidalTest
                return { air: !!t.craft().airborne, steer: t.pad().steer }
            })
            lastSteer = s.steer
            if (s.air) {
                if (!flightSeen) {
                    flightSeen = true
                    await touch('touchMove', [{ x: stick.x + 36, y: stick.y - 40, id: 1 }])
                }
                airSamples++
                if (Math.abs(s.steer) > 0.7) { airLocked = true; break }
            }
            await wait(35)
        }
        await touch('touchEnd', [])
        ok('airborne diagonal throw locks the roll (capture shaping)',
            airLocked,
            flightSeen
                ? `locked=${airLocked}, ${airSamples} air samples, last |steer| ${lastSteer == null ? 'n/a' : Math.abs(lastSteer).toFixed(3)} (raw ≈ 0.639 at this throw, floor 0.75)`
                : 'no flight in 30 s — the warm-up never found a kicker')

        // --- 7. water stays raw -----------------------------------------------------
        // The SAME diagonal throw, but only samples while the hull is ON the
        // water count: capture shaping is airborne-gated, so water steer must
        // stay the raw 0.639-class value (< 0.7). A shaped water steer is a bug.
        let waterSeen = 0
        let waterMax = 0
        await touch('touchStart', [{ x: stick.x, y: stick.y - 56, id: 1 }])
        await wait(150)
        await touch('touchMove', [{ x: stick.x + 36, y: stick.y - 40, id: 1 }])
        const t7 = Date.now()
        while (Date.now() - t7 < 8000 && waterSeen < 8) {
            const s = await page.evaluate(() => {
                const t = window.__tidalTest
                return { air: !!t.craft().airborne, steer: t.pad().steer }
            })
            if (!s.air) {
                waterSeen++
                waterMax = Math.max(waterMax, Math.abs(s.steer))
            }
            await wait(35)
        }
        await touch('touchEnd', [])
        ok('water steer stays raw (capture is airborne-only)',
            waterSeen > 0 && waterMax < 0.7,
            waterSeen ? `max |steer| on water ${waterMax.toFixed(3)} over ${waterSeen} samples` : 'no water sample in 8 s')
    }

    ok('no page errors through the run', errors.length === 0, errors.join(';'))
} finally {
    await browser.close()
}
console.log(out.join('\n'))
console.log(out.every((l) => l.startsWith('PASS')) ? 'PADCHECK GREEN' : 'PADCHECK RED')
process.exitCode = out.every((l) => l.startsWith('PASS')) ? 0 : 1