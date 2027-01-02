// tidalgocheck — the GO-window lift (#13491 bullet 2). At GO the start pack
// rides between the chase eye and the hero (MAKO ~4 m astern, TUNDRA ~1 m AT
// the eye); on tight viewports — phone portrait (aspect < 0.9) and the short
// landscape-phone stage (< 520 px) — that pack ate the bottom quarter of the
// frame and crowded the hero + gate line above it. The law lifts the eye over
// the pack for the race-start window and drops the aim through the hero, so
// the pack sinks to the bottom sliver; the composed law eases back once the
// field spreads. This check gates the read on the LIVE camera (the same probe
// family as tidalcamcheck's hullNdc/sight):
//   - portrait GO window: the hero's hull stays composed (ndc y in a band
//     around centre), every rival head either off-frame or sunk to the bottom
//     sliver, and the sight ray still clears the sea;
//   - portrait cruise: the window has closed — the eye is back near the
//     composed band and the hero still reads (the lift never sticks);
//   - desktop GO: the composed law is untouched (the lift is phone-only);
//   - screenshots of the three legs land in $FORGE_SCRATCH as the PR evidence.
// Advisory lane tool (#3104) — run: npm run tidalgocheck (needs npm run dev).
import { launch } from './lib/harness.mjs'
import { mkdirSync } from 'node:fs'

const BASE = `http://localhost:${process.env.DEV_PORT || 5174}/retrogames`
const SCRATCH = process.env.FORGE_SCRATCH || '/tmp/forge/scratch/mini/tidalgocheck'
mkdirSync(SCRATCH, { recursive: true })
const browser = await launch()
const out = []
const ok = (n, c, x = '') => { out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`); if (!c) process.exitCode = 1 }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// the live pack read: every hull's head projected through the chase camera,
// plus the eye's own height — plain-matrix projection, same math as
// Vector3.project (the camera is a child of the scene, #12276's scene handle)
const READ = () => {
    const T = window.__tidalTest
    const cam = T.scene().children.find((o) => o.isCamera)
    const e = cam.projectionMatrix.elements
    const vi = cam.matrixWorldInverse.elements
    const project = (x, y, z) => {
        const vx = vi[0] * x + vi[4] * y + vi[8] * z + vi[12]
        const vy = vi[1] * x + vi[5] * y + vi[9] * z + vi[13]
        const vz = vi[2] * x + vi[6] * y + vi[10] * z + vi[14]
        const vw = vi[3] * x + vi[7] * y + vi[11] * z + vi[15]
        const cw = e[3] * vx + e[7] * vy + e[11] * vz + e[15] * vw
        if (cw <= 0.05) return null // behind the eye plane: out of frame by law
        const cx = e[0] * vx + e[4] * vy + e[8] * vz + e[12] * vw
        const cy = e[1] * vx + e[5] * vy + e[9] * vz + e[13] * vw
        return { x: cx / cw, y: cy / cw }
    }
    const h = T.hullNdc()
    const p = T.probe()
    const hulls = T.fleet().map((c) => ({
        i: c.i, dist: +Math.hypot(c.x - cam.position.x, c.z - cam.position.z).toFixed(2),
        head: project(c.x, h.hullY + 1.3, c.z),
    }))
    return { tick: p.tick, screen: p.screen, speed: p.speed, eyeY: +h.eyeY.toFixed(2), hullY: +h.hullY.toFixed(2), hulls, sight: T.sight().worst }
}

try {
    const legs = [
        { name: 'portrait', viewport: { width: 390, height: 844 }, touch: true },
        { name: 'landscape', viewport: { width: 844, height: 390 }, touch: true },
        { name: 'desktop', viewport: { width: 1280, height: 720 }, touch: false },
    ]
    for (const leg of legs) {
        const page = await browser.newPage({ viewport: leg.viewport, deviceScaleFactor: 1, hasTouch: leg.touch, isMobile: leg.touch })
        page.setDefaultTimeout(60000)
        const errors = []
        page.on('pageerror', (e) => errors.push(e.message))
        await page.goto(`${BASE}/tidal-rush`, { waitUntil: 'load' })
        await page.waitForFunction('window.__game && window.__tidalTest', { timeout: 20000 })
        await wait(900)
        ok(`${leg.name}: boots clean`, errors.length === 0, errors.slice(0, 2).join(';'))
        await page.evaluate(() => { window.__game.reset(7); window.__game.release() })
        await wait(300)
        // tap-to-start, then poll the race clock to the GO window (tick >= 100)
        await page.mouse.click(Math.floor(leg.viewport.width / 2), Math.floor(leg.viewport.height / 2))
        await page.waitForFunction('(() => { const p = window.__tidalTest.probe(); return p.screen === "play" && p.tick >= 100 })()', { timeout: 15000 })
        const go = await page.evaluate(READ)
        await page.screenshot({ path: `${SCRATCH}/gocheck-${leg.name}-go.png` })
        const tight = leg.name !== 'desktop'
        if (tight) {
            ok(`${leg.name}: GO eye lifted over the pack`, go.eyeY >= 6.0, `eyeY ${go.eyeY}`)
            const hero = go.hulls.find((c) => c.i === 0)
            ok(`${leg.name}: hero hull composed at GO`, hero.head && hero.head.y > -0.25 && hero.head.y < 0.35, `head y ${hero.head && hero.head.y.toFixed(2)}`)
            const rivals = go.hulls.filter((c) => c.i > 0 && c.dist > 2.0)
            const sunk = rivals.filter((c) => !c.head || c.head.y <= -0.4)
            ok(`${leg.name}: pack sunk to the bottom sliver at GO`, rivals.length > 0 && sunk.length === rivals.length,
                rivals.map((c) => `#${c.i} d${c.dist} y ${c.head ? c.head.y.toFixed(2) : 'off'}`).join('; '))
            ok(`${leg.name}: sight ray clears the sea at GO`, go.sight >= 0, `worst ${go.sight.toFixed(2)}`)
        } else {
            ok(`${leg.name}: GO keeps the composed eye`, go.eyeY <= 5.2, `eyeY ${go.eyeY}`)
            const hero = go.hulls.find((c) => c.i === 0)
            ok(`${leg.name}: GO hero composed (untouched law)`, hero.head && hero.head.y > -0.25 && hero.head.y < 0.35, `head y ${hero.head && hero.head.y.toFixed(2)}`)
        }
        // the window closes: drive past it and prove the lift never sticks
        for (let chunk = 0; chunk < 24; chunk++) {
            await page.evaluate(() => window.__tidalTest.autoDrive(30))
            await wait(120)
            const m = await page.evaluate(() => { const p = window.__tidalTest.probe(); return { tick: p.tick, speed: p.speed, screen: p.screen } })
            if (m.speed > 10 || m.screen !== 'play') break
        }
        const cruise = await page.evaluate(READ)
        await page.screenshot({ path: `${SCRATCH}/gocheck-${leg.name}-cruise.png` })
        ok(`${leg.name}: cruise eye back near the composed band`, cruise.eyeY <= 5.6 && cruise.speed > 8, `eyeY ${cruise.eyeY} speed ${cruise.speed}`)
        const cHero = cruise.hulls.find((c) => c.i === 0)
        ok(`${leg.name}: cruise hero still composed`, cHero.head && cHero.head.y > -0.35 && cHero.head.y < 0.4, `head y ${cHero.head && cHero.head.y.toFixed(2)}`)
        ok(`${leg.name}: no page errors over the leg`, errors.length === 0, errors.slice(0, 2).join(';'))
        await page.close()
    }
} finally {
    await browser.close()
}
console.log(out.join('\n'))
console.log(`screenshots in ${SCRATCH}`)