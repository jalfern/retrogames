// tidalcamcheck — the chase-cam framing law (#12432). Over a seeded race the
// eye's framed TARGET stays over the mid-span crest whenever the hull sinks
// into a trough relative to it, so the swell's back face never hides the hull
// from the read surface (scout r31 beats at 65-72 km/h read as a water wall
// with no hull and no wake). The camera is render-side, so this is a browser
// leg: contract reset, autoDrive cruise, render frames between samples, and
// the DEV hullNdc probe reads the target (camTy) plus the span waters — the
// law, not the ease lag chasing it. Advisory lane tool.
import { launchChrome } from './lib/chromeboot.mjs'

const BASE = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames`
const browser = await launchChrome({ quiet: true })
const out = []
const ok = (n, c, x = '') => { out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`); return c }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(`${BASE}/tidal-rush`, { waitUntil: 'load' })
    await page.waitForFunction('window.__game', { timeout: 20000 })
    await wait(900)
    ok('boots clean', errors.length === 0, errors.join(';'))
    await page.evaluate(() => { window.__game.reset(7); window.__game.release() })
    const samples = []
    for (let chunk = 0; chunk < 60; chunk++) {
        await page.evaluate(() => window.__tidalTest.autoDrive(30))
        await wait(130) // render frames: the eye eases toward the target
        const m = await page.evaluate(() => {
            const T = window.__tidalTest
            const h = T.hullNdc()
            const s = T.sight()
            const p = T.probe()
            return { ...h, sight: s.worst, tick: p.tick, screen: p.screen }
        })
        if (m.screen !== 'play') break
        samples.push(m)
    }
    ok('the seeded race runs', samples.length >= 20, `${samples.length} samples`)
    // the old bug's window: the hull in a trough under the crest at the eye's
    // station (waveEye - hullY > 1.5). The leg must actually meet it.
    const beats = samples.filter((s) => s.waveEye - s.hullY > 1.5 && s.speed > 10)
    ok('the leg hits the crest/trough beat regime', beats.length >= 3, `${beats.length} beats`)
    // the outcome: the sight ray eye→hull-top never crosses the sea — a water
    // face between the eye and the hull IS the hidden hull (the scout's water
    // wall). At cruise the clearance stays at or above zero everywhere.
    const cruise = samples.filter((s) => s.speed > 10)
    const occluded = cruise.filter((s) => s.sight < 0)
    ok('the sight ray clears the sea at cruise', occluded.length === 0,
        occluded.slice(0, 3).map((v) => `t${v.tick} worst ${v.sight.toFixed(2)} beat ${(v.waveEye - v.hullY).toFixed(2)}`).join('; '))
    const beatClear = beats.filter((s) => s.sight >= 0)
    ok('the beats clear too', beatClear.length === beats.length, `${beatClear.length}/${beats.length}`)
    // and the hull projects inside the frame at every sample (the lookAt law)
    const off = samples.filter((s) => Math.abs(s.y) > 1 || Math.abs(s.x) > 1)
    ok('the hull projects inside the frame', off.length === 0, `${off.length} off-frame`)
    await page.close()
} finally {
    await browser.close()
}
for (const l of out) console.log(l)
process.exit(out.some((l) => l.startsWith('FAIL')) ? 1 : 0)
