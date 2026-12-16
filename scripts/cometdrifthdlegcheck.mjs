// COMET DRIFT HD dusk-legibility check (#8227) — the dusk road must READ.
//
// Scout measurement (slot c, 2026-12-16 night): at the same race tick the HD
// chase frame's road band sampled at mean luma 21-23/255 against the 2D
// twin's 80 — the asphalt rendered as a black void, rival liveries sank into
// the maroon fog, the racing line was invisible until the kerbs arrived, and
// at phone size the band was dark AND desaturated (S≈24/255). Cause chain: the
// dusk sun sits at ~7° so the horizontal road took ~12% of it; the #4904
// sky-fill that exists to lift horizontal surfaces ran at fillI 1.0; and the
// kart body materials carried no emissive at all, so in canyon shade a kart
// read as a silhouette whatever its livery.
//
// The fix lifts the dusk sky-fill and ambient bounce (same hues — the palette
// does not move) and gives every kart body a low emissive of its own livery
// (KART_EMISSIVE, both the primitive buildKart body and the GLB Paint_Orange).
// This check gates BOTH halves:
//
//   Node leg  — the laws on the palette and the materials: the dusk lift is
//               present and bounded, the hues did not move, noon/dawn kept
//               their own fills, and both kart paths carry the livery glow.
//   Browser leg — the RENDERED result at a fixed deterministic frame (gulch,
//               seed 0, autopilot seated, tick 1000, the contract's synchronous
//               frame() readback): the road band holds a mean-luma floor and
//               the kart box carries livery-cyan pixels — the field reads by
//               colour, which is what the player sees.
//
// Measured floors (deterministic pipeline, two runs identical): the void band
// was 21.4/255 and the silhouette kart box held 183 livery-cyan pixels; the
// lift measures 36.3-36.4/255 and 383-424. The floors sit between: band >= 30,
// cyan >= 280. (The authored GLB swap is async and can land before or after
// the readback — the primitive and the buggy differ a few percent; the floors
// carry margin on BOTH silhouettes and the folded-back mutant fails on both.)
//
//   npm run cometdrifthdlegcheck                 # gates (dev server)
//   npm run cometdrifthdlegcheck -- --mutate-leg # the mutant MUST die
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { plant, pull } from './lib/mutateguard.mjs'
import * as THREE from 'three'

const HERE = dirname(fileURLToPath(import.meta.url))
const SHARD = resolve(HERE, '../src/games/CometDriftHD/scene.js')
const args = process.argv.slice(2)

const { launch, requireDevServer, Report } = await import('./lib/harness.mjs')
const BASE = process.env.HD_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/comet-drift-hd`

const R = new Report('cometdrifthdlegcheck')

// the fixed line vs. the pre-fix line (#8227): the mutant folds the whole lift
// back — the void returns and the gates MUST go red.
const FOLDS = [
    ['fill: 0xa8bcd8, fillI: 3.0,', 'fill: 0xa8bcd8, fillI: 1.0,'],
    ['amb: 0x6a4050, ambI: 2.0,', 'amb: 0x6a4050, ambI: 0.95,'],
    ['export const KART_EMISSIVE = 0.3', 'export const KART_EMISSIVE = 0'],
]
let legmut = false
if (args.includes('--mutate-leg')) {
    let src = readFileSync(SHARD, 'utf8')
    for (const [fixed, folded] of FOLDS) {
        if (!src.includes(fixed)) { console.error(`MUTATE_LEG: fixed line not found — probing stale code: ${fixed}`); process.exit(2) }
        src = src.replace(fixed, folded)
    }
    plant(SHARD, src)
    legmut = true
    console.log('  ..    mutated: the dusk lift folded back — the legibility gates MUST report FAILs')
    process.on('exit', () => {
        if (legmut) {
            pull(SHARD)
            console.log('  ..    leg mutation restored')
        }
    })
    // Vite serves the transformed module from its graph and the fs watcher that
    // invalidates it is async — a page load right after plant() can still get
    // the STALE cache of the fix, and the browser leg would measure the wrong
    // code (seen once: the folded-back mutant passed its own rendered gates).
    // Poll the dev URL until the page would actually load the folded source.
    // (After the restore handler above: a hard exit must never leave the
    // mutant text on disk — the #2047 trap.)
    const modUrl = BASE.replace('/retrogames/comet-drift-hd', '/retrogames/src/games/CometDriftHD/scene.js')
    for (let i = 0; i < 40; i++) {
        try {
            const served = await (await fetch(modUrl)).text()
            if (!served.includes('fillI: 3')) break // the fix is gone from the served module
        } catch { /* dev server not answering yet */ }
        await new Promise((r) => setTimeout(r, 250))
    }
    try {
        const served = await (await fetch(modUrl)).text()
        if (served.includes('fillI: 3')) {
            console.error('MUTATE_LEG: the dev server still serves the FIXED module after 10s — the browser leg would measure the wrong code.')
            process.exit(2)
        }
    } catch { /* requireDevServer below owns the server-down case */ }
}

// ---- Node leg: the laws on the palette and the materials -------------------
const CT = await import('../src/games/CometDriftHD/scene.js')
const t = CT.COURSE_TINTS.dusk
R.check('the dusk sky-fill and ambient bounce carry the legibility lift',
    t.fillI >= 2.5 && t.ambI >= 1.5, `fillI ${t.fillI}, ambI ${t.ambI} (the void ran 1.0 / 0.95)`)
R.check('the lift moved the bounce, not the palette (fill/amb hues unchanged)',
    t.fill === 0xa8bcd8 && t.amb === 0x6a4050, `fill #${t.fill.toString(16)}, amb #${t.amb.toString(16)}`)
R.check('noon and dawn keep their own fills — the lift is dusk only',
    CT.COURSE_TINTS.noon.fillI === 0.4 && CT.COURSE_TINTS.dawn.fillI === 0.7,
    `noon ${CT.COURSE_TINTS.noon.fillI}, dawn ${CT.COURSE_TINTS.dawn.fillI}`)
R.check('KART_EMISSIVE is a low livery glow, present on every body',
    CT.KART_EMISSIVE >= 0.2 && CT.KART_EMISSIVE <= 0.4, `KART_EMISSIVE ${CT.KART_EMISSIVE} (stripe 0.18, GLB trim 0.22)`)
{
    const g = CT.buildKart(0x20b8dc, '#dff4fa', 0)
    const body = g.userData.body
    R.check('the primitive kart body glows its own livery (not a silhouette in shade)',
        body.emissive.getHexString() === new THREE.Color(0x20b8dc).getHexString()
        && body.emissiveIntensity === CT.KART_EMISSIVE && CT.KART_EMISSIVE > 0,
        `emissive #${body.emissive.getHexString()} at ${body.emissiveIntensity}`)
}
{
    // decorateBuggy on a stand-in GLB: the authored path must carry the same law
    const root = new THREE.Group()
    const mk = (name) => { const m = new THREE.MeshStandardMaterial(); m.name = name; return m }
    root.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mk('Paint_Orange')))
    root.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.6), mk('Accent_Yellow')))
    for (const wn of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) {
        const node = new THREE.Group(); node.name = wn
        node.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), mk('Tire_Black')))
        root.add(node)
    }
    const dec = CT.decorateBuggy(root, 0xe02818, '#ffd8c8')
    R.check('the authored buggy body glows its own livery too (both kart paths)',
        !!dec.body && dec.body.emissive.getHexString() === new THREE.Color(0xe02818).getHexString()
        && dec.body.emissiveIntensity === CT.KART_EMISSIVE && CT.KART_EMISSIVE > 0 && dec.wheels.length === 4,
        `emissive #${dec.body && dec.body.emissive.getHexString()} at ${dec.body && dec.body.emissiveIntensity}, ${dec.wheels.length} wheels`)
}

// ---- Browser leg: the rendered result at the fixed frame --------------------
const browser = await launch()
requireDevServer(BASE)

try {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 })
    const pageErrors = []
    page.on('pageerror', (e) => pageErrors.push(e.message))
    await page.goto(BASE + '?lite=1', { waitUntil: 'load' })
    await page.waitForFunction(() => window.__cometHDTest && window.__cometHDTest.ready(), null, { timeout: 25000 })
    await page.evaluate(() => window.__cometHDTest.setCourse('gulch'))
    const st = await page.evaluate(() => {
        window.__game.reset(0)
        window.__cometHDTest.setPlan(true) // the autopilot seat the scout measured
        window.__game.step({}, 1000) // the fixed tick; step() draws synchronously (#3586)
        return window.__cometHDTest.probe()
    })
    const dataUrl = await page.evaluate(() => window.__game.frame())
    const px = await page.evaluate(async (u) => {
        const img = new Image()
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = u })
        const w = img.width, h = img.height
        const c = document.createElement('canvas'); c.width = w; c.height = h
        const x = c.getContext('2d'); x.drawImage(img, 0, 0)
        const hueOf = (r, g, b) => {
            const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn
            if (!d) return -1
            let hh
            if (mx === r) hh = ((g - b) / d) % 6
            else if (mx === g) hh = (b - r) / d + 2
            else hh = (r - g) / d + 4
            hh *= 60
            return hh < 0 ? hh + 360 : hh
        }
        // the comet livery is cyan (~190°); a silhouette in the maroon fog is
        // not — chroma >= 32 keeps the washed-out shade out of the count
        const region = (x0, y0, x1, y1) => {
            const d = x.getImageData(Math.round(x0 * w), Math.round(y0 * h),
                Math.round((x1 - x0) * w), Math.round((y1 - y0) * h)).data
            let sum = 0, n = 0, maxL = 0, cyan = 0
            for (let i = 0; i < d.length; i += 4) {
                const r = d[i], g = d[i + 1], b = d[i + 2]
                const l = 0.2126 * r + 0.7152 * g + 0.0722 * b
                sum += l; n++
                if (l > maxL) maxL = l
                const mx = Math.max(r, g, b), mn = Math.min(r, g, b)
                if (mx - mn >= 32) {
                    let dc = Math.abs(hueOf(r, g, b) - 190)
                    if (dc > 180) dc = 360 - dc
                    if (dc <= 30) cyan++
                }
            }
            return { avgLuma: sum / n, maxL, cyan, pct: 100 * cyan / n, pixels: n }
        }
        return {
            w, h, tick: window.__cometHDTest.probe().tick,
            band: region(0.36, 0.52, 0.68, 0.75), // asphalt-dominant band above the kart
            kart: region(0.42, 0.76, 0.58, 0.99), // the player kart under the chase cam
        }
    }, dataUrl)
    R.check('the fixed frame is the fixed frame (tick 1000, dusk gulch, plan seated)',
        st.tick === 1000 && px.tick === 1000 && px.w === 640, `tick ${st.tick}/${px.tick}, ${px.w}x${px.h}`)
    R.check('the composited road band reads at a glance (mean luma floor)',
        px.band.avgLuma >= 30,
        `band ${px.band.avgLuma.toFixed(1)}/255, max ${Math.round(px.band.maxL)} (the void measured 21.4)`)
    R.check('the kart box carries its livery — the field reads by colour (cyan floor)',
        px.kart.cyan >= 280,
        `${px.kart.cyan} livery-cyan px = ${px.kart.pct.toFixed(2)}% of the box (the silhouette held 183)`)
    R.check('zero page errors across the legibility session', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '))
    await page.close()
} catch (e) {
    R.check('legibility session completed', false, e.message)
}

if (legmut) {
    await browser.close()
    console.log(`mutant run: ${R.failed} legibility gate(s) went red — ${R.failed > 0 ? 'as demanded' : 'WRONG: the mutant survived'}`)
    process.exit(R.failed > 0 ? 0 : 1)
}

R.exit(browser)
