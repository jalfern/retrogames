// COMET DRIFT HD phone check (#987) — honest gaps #0, second half.
//
// The product default is WebGPU; phones have no `navigator.gpu` and land on
// three's AUTO fallback (WebGPURenderer.getFallback -> WebGLBackend) — the
// same node-backend state the self-heal was built for (#478 item 9), but
// reached UNPINNED, and nothing here exercised that route: `?gl=webgl2` swaps
// in the classic renderer, `?gl=webgl-node` pins forceWebGL deliberately.
// Three's WebGLBackend also ignores `preserveDrawingBuffer` (its
// contextAttributes omit the flag, three r180), so the phone canvas answers
// BLACK to out-of-frame drawImage — pixel truth on that path only exists
// INSIDE the rAF callback, which is what __cometHDTest.wantProbe/frameProbe
// sample. On a real WebGPU canvas even that is null by spec: there the proof
// is a computed compositor capture (stats + motion), not an eyeball.
//
// Disposition law (#8624, Jon 2026-12-30): a headless black/buried frame is
// a TEST problem unless a real device shows it — Jon raced the game on his
// phone and said "seems fine on chrome at least". Never change the renderer
// to chase a headless readback; the gates below keep the spec behavior
// honest (the canvas answers black to drawImage) and prove the frame by
// compositor capture instead. The evidence chain lives in the game README's
// Honest-gaps bullet (CLOSED #8624).
//
//   npm run cometdrifthdphonecheck            # gates
//   npm run cometdrifthdphonecheck -- --mutate-classify  # the fallback gates MUST go red
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { plant, pull } from './lib/mutateguard.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const SHARD = resolve(HERE, '../src/games/CometDriftHD/index.jsx')
const args = process.argv.slice(2)

const { launch, requireDevServer, Report } = await import('./lib/harness.mjs')
const BASE = process.env.HD_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/comet-drift-hd`
requireDevServer(BASE)

const R = new Report('cometdrifthdphonecheck')

// classification mutant: pretend every backend is the real WebGPU one — the
// fallback must then lose its honest naming and its refuge arming (the
// webglcontextlost listener keys off backendName), so the phone gates below
// MUST report FAILs under this run.
const CLS = "backendName = renderer.backend && renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2'"
const CLSMUT = "backendName = 'webgpu' /* classifymut */"
let classifymut = false
if (args.includes('--mutate-classify')) {
    const src = readFileSync(SHARD, 'utf8')
    if (!src.includes(CLS)) { console.error('MUTATE_CLASSIFY: classification line not found — probing stale code.'); process.exit(2) }
    plant(SHARD, src.replace(CLS, CLSMUT))
    classifymut = true
    console.log('  ..    mutated: backend always claims webgpu — the fallback gates MUST report FAILs')
    process.on('exit', () => {
        if (classifymut) {
            pull(SHARD)
            console.log('  ..    classification mutation restored')
        }
    })
}

// run-off seat law mutant (#9866): kill BOTH law wires in index.jsx — the
// shake scale goes back to the raw amplitude and the aim blend to zero. The
// run-off audit legs below MUST report FAILs under this run (the pre-law
// build WAS this mutant: |kartNdc.x| 3.84 portrait / 0.66 landscape in the
// seated spin window).
const RO_L1 = 'const sLat = s * seatScale(s / 2, RUNOFF_SEAT, camera.aspect)'
const RO_U1 = 'const sLat = s /* runoffmut */'
const RO_L2 = 'const f = blendForAngle(Math.acos(cosT), RUNOFF_SEAT, camera.aspect)'
const RO_U2 = 'const f = 0 /* runoffmut */'
let runofstream = false
if (args.includes('--mutate-runoff')) {
    const src = readFileSync(SHARD, 'utf8')
    for (const [l, u] of [[RO_L1, RO_U1], [RO_L2, RO_U2]]) {
        if (!src.includes(l)) { console.error(`MUTATE_RUNOFF: law wire not found — probing stale code: ${l}`); process.exit(2) }
    }
    plant(SHARD, src.replace(RO_L1, RO_U1).replace(RO_L2, RO_U2))
    runofstream = true
    console.log('  ..    mutated: the run-off laws are unwired — the audit legs MUST report FAILs')
    process.on('exit', () => {
        if (runofstream) {
            pull(SHARD)
            console.log('  ..    run-off mutation restored')
        }
    })
}

// simulateDeviceLoss asks for this console error; it is a provoked device loss,
// not a page fault — the refuge catching it is a later gate, not a failure.
const EXPECTED_NOISE = /Device Lost|context lost|loseContext/i

async function grabShot(page) {
    const cdp = await page.context().newCDPSession(page)
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' })
    await cdp.detach().catch(() => {})
    return data
}

// decode compositor PNGs inside a throwaway page (a compositor capture always
// decodes to 2D, unlike the live WebGPU canvas)
async function pngStats(browser, ...b64s) {
    const p = await browser.newPage()
    await p.goto('about:blank')
    const out = await p.evaluate(async (urls) => {
        const imgs = []
        for (const u of urls) {
            const img = new Image()
            await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = u })
            imgs.push(img)
        }
        return imgs.map((img) => {
            const c = document.createElement('canvas')
            c.width = img.width; c.height = img.height
            const x = c.getContext('2d')
            x.drawImage(img, 0, 0)
            const d = x.getImageData(0, 0, c.width, c.height).data
            let min = 255, max = 0, sum = 0, n = 0
            const uniq = new Set()
            const luma = []
            for (let i = 0; i < d.length; i += 16) {
                const l = (d[i] + d[i + 1] + d[i + 2]) / 3
                if (l < min) min = l
                if (l > max) max = l
                sum += l; n++
                uniq.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`)
                luma.push(l)
            }
            // #8572: 3x3 window stats — a CENTER crop can be clean while the
            // full frame is black or buried (the scout's blind spot), so the
            // audit reads every ninth of the frame, not its middle.
            const win9 = []
            for (let r = 0; r < 3; r++) for (let col = 0; col < 3; col++) {
                const x0 = Math.floor((col * c.width) / 3); const x1 = Math.floor(((col + 1) * c.width) / 3)
                const y0 = Math.floor((r * c.height) / 3); const y1 = Math.floor(((r + 1) * c.height) / 3)
                let mn = 255; let mx = 0; let sm = 0; let cn = 0
                for (let i = 0; i < luma.length; i++) {
                    const p = i * 4 // luma[i] is pixel i*4 (the decode samples every 4th pixel)
                    const x = p % c.width
                    const y = (p / c.width) | 0
                    if (x >= x0 && x < x1 && y >= y0 && y < y1) {
                        const l = luma[i]
                        if (l < mn) mn = l
                        if (l > mx) mx = l
                        sm += l; cn++
                    }
                }
                win9.push({ r, col, min: mn, max: mx, avg: cn ? sm / cn : 0, n: cn })
            }
            return { w: c.width, h: c.height, min, max, avg: sum / n, uniq: uniq.size, luma, win9 }
        })
    }, b64s.map((b) => 'data:image/png;base64,' + b))
    await p.close()
    return out
}

const browser = await launch()

// ---- 1. the phone: no navigator.gpu, pinned NOTHING, touch-only ----------
console.log('phone auto-fallback (390x844, no navigator.gpu, unpinned):')
try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true })
    const pageErrors = []
    page.on('pageerror', (e) => pageErrors.push(e.message))
    page.on('console', (m) => { if (m.type() === 'error' && !EXPECTED_NOISE.test(m.text())) pageErrors.push(m.text()) })
    // kill WebGPU BEFORE any page script runs — the device never advertises it
    await page.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'gpu', { get: undefined, configurable: true }) })
    await page.goto(BASE + '?lite=1', { waitUntil: 'load' })
    await page.waitForFunction(() => window.__cometHDTest && window.__cometHDTest.ready(), null, { timeout: 25000 })
    const gp = await page.evaluate(() => window.__cometHDTest.gpuProbe())
    R.check('the emulated phone never advertised WebGPU (hadGpu false)', gp.hadGpu === false)
    R.check('the AUTO fallback engages unpinned (three getFallback -> webgl2 node backend)', gp.backend === 'webgl2', gp.backend)
    R.check('the fallback stashes its live GL context (heartbeat is not blind)', gp.nodeGL === true)
    R.check('the webglcontextlost refuge is armed on the auto-fallback path', gp.lostArmed === true)
    const t0 = await page.evaluate(() => window.__cometHDTest.screen())
    await page.touchscreen.tap(97, 640)
    await page.waitForFunction(() => window.__cometHDTest.screen() !== 'attract', null, { timeout: 4000 }).catch(() => {})
    const t1 = await page.evaluate(() => window.__cometHDTest.screen())
    R.check('a single tap on the pad area starts the race', t0 === 'attract' && t1 !== 'attract', `${t0} -> ${t1}`)
    const pad = await page.evaluate(() => !!document.querySelector('[data-vc]'))
    R.check('the touch pad mounts once the race begins', pad)
    // in-frame pixel truth on the fallback canvas (out-of-frame readback is
    // BLACK there by three's own context attributes — gate that too)
    const black = await page.evaluate(() => {
        const src = document.querySelector('canvas[data-hdgl]') || document.querySelector('canvas')
        const cv = document.createElement('canvas'); cv.width = 120; cv.height = 260
        const x = cv.getContext('2d'); x.drawImage(src, 0, 0, 120, 260)
        const d = x.getImageData(0, 0, 120, 260).data
        let s = 0
        for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]
        return s
    })
    R.check('the fallback canvas answers BLACK out-of-frame (why the probe must be in-frame)', black === 0, `sum ${black}`)
    await page.evaluate(() => window.__cometHDTest.wantProbe(true))
    await page.waitForFunction(() => window.__cometHDTest.frameProbe() && window.__cometHDTest.frameProbe().readable, null, { timeout: 6000 }).catch(() => {})
    const fp = await page.evaluate(() => window.__cometHDTest.frameProbe())
    R.check('the in-frame probe reads the fallback canvas (same rAF, real pixels)', !!fp && fp.readable === true)
    R.check('the phone fallback draws a real dusk world, not black/flat',
        !!fp && fp.readable && fp.max - fp.min > 40 && fp.uniq >= 8 && fp.avg > 3,
        fp && fp.readable ? `luma ${fp.min.toFixed(0)}..${fp.max.toFixed(0)}, avg ${fp.avg.toFixed(1)}, ${fp.uniq} colors` : 'probe gave nothing readable')
    // drive the race through the contract (holds the loop; renderer keeps painting)
    const st0 = await page.evaluate(() => { window.__game.reset(7); return window.__game.state() })
    await page.evaluate(() => window.__game.step({ up: true }, 240))
    const st1 = await page.evaluate(() => { window.__game.release(); return window.__game.state() })
    R.check('the race advances on the fallback (contract-driven throttle pulls v up)', st1.tick > st0.tick + 200 && st1.v > 0.5, `tick +${st1.tick - st0.tick}, v ${st1.v}`)
    const gp2 = await page.evaluate(() => window.__cometHDTest.gpuProbe())
    R.check('nothing spuriously self-heals while the phone GPU is healthy', gp2.backend === 'webgl2', gp2.backend)
    // the state phones actually fear: GPU dies mid-race. The armed refuge must
    // catch it on the AUTO path (no ?gl=webgl-node pin) and rebuild the world.
    const sim = await page.evaluate(() => window.__cometHDTest.simulateDeviceLoss())
    R.check('WEBGL_lose_context fires on the auto-fallback canvas', sim === true)
    await page.waitForFunction(() => window.__cometHDTest.backend() === 'webgl2-legacy', null, { timeout: 15000 }).catch(() => {})
    R.check('mid-race device loss self-heals to the legacy refuge on the AUTO path (no reload)', (await page.evaluate(() => window.__cometHDTest.backend())) === 'webgl2-legacy')
    await page.waitForFunction(() => { const p = window.__cometHDTest.frameProbe(); return p && p.backend === 'webgl2-legacy' }, null, { timeout: 6000 }).catch(() => {})
    const fp2 = await page.evaluate(() => window.__cometHDTest.frameProbe())
    R.check('the refuge paints a real world again after the heal', !!fp2 && fp2.readable && fp2.max - fp2.min > 40,
        fp2 && fp2.readable ? `luma ${fp2.min.toFixed(0)}..${fp2.max.toFixed(0)}, avg ${fp2.avg.toFixed(1)}` : 'no readable probe after heal')
    R.check('zero unexpected page errors on the phone auto-fallback', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '))
    await page.close()
} catch (e) {
    R.check('phone auto-fallback page completed', false, e.message)
}

// ---- 2. real WebGPU here: computed compositor proof, not an eyeball ------
console.log('WebGPU compositor proof (default boot):')
try {
    const page2 = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 })
    await page2.goto(BASE + '?lite=1', { waitUntil: 'load' })
    await page2.waitForFunction(() => window.__cometHDTest && window.__cometHDTest.ready(), null, { timeout: 25000 })
    const b2 = await page2.evaluate(() => window.__cometHDTest.backend())
    if (b2 !== 'webgpu') {
        R.skip('the box runs the fallback by default — compositor gates only fire where WebGPU is real', `backend ${b2}`)
    } else {
        const black = await page2.evaluate(() => {
            const src = document.querySelector('canvas')
            const cv = document.createElement('canvas'); cv.width = 160; cv.height = 90
            const x = cv.getContext('2d'); x.drawImage(src, 0, 0, 160, 90)
            const d = x.getImageData(0, 0, 160, 90).data
            let s = 0
            for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]
            return s
        })
        R.check('the WebGPU canvas answers BLACK to 2D readback (the gap this check exists for)', black === 0, `sum ${black}`)
        const sA = await grabShot(page2)
        await new Promise((r) => setTimeout(r, 500))
        const sB = await grabShot(page2)
        const [A, B] = await pngStats(browser, sA, sB)
        R.check('the compositor proves the WebGPU frame is a real dusk world by the numbers',
            A.max - A.min > 60 && A.uniq >= 12 && A.avg > 4, `luma ${A.min}..${A.max}, avg ${A.avg.toFixed(1)}, ${A.uniq} colors`)
        let dsum = 0
        const n = Math.min(A.luma.length, B.luma.length)
        for (let i = 0; i < n; i++) dsum += Math.abs(A.luma[i] - B.luma[i])
        const davg = dsum / n
        R.check('the WebGPU frame moves between captures (live render, not a stuck black texture)', davg > 0.4, `mean |Δ| ${davg.toFixed(2)}`)
    }
    await page2.close()
} catch (e) {
    R.check('WebGPU compositor page completed', false, e.message)
}

// ---- 3. the phone full-frame audit (#8572 gap 1) --------------------------
// Every gate above proofs a CENTER crop or an out-of-frame readback, so a
// black or buried FULL frame walks through them (the scout's blind spot:
// "the crop can be clean while the full frame is black/buried"). This leg
// reads the WHOLE frame — 3x3 window stats off a compositor capture — on
// both phone backends: the auto-fallback every real phone takes, and the
// pinned classic renderer, portrait and landscape. Plus the camera seat the
// buried-frame law needs: aspect must equal the viewport's, and the eye must
// sit above the racing surface under its own column (buried = the frame is
// terrain up close). The rotate card is part of the audit: the hidden
// refuge canvas (display:none, untouched 300x150) used to light it over a
// portrait race on exactly this path.
console.log('phone full-frame audit (both backends, portrait + landscape):')
const seatLegs = [
    { name: 'auto-fallback portrait', w: 390, h: 844, query: '', hideGpu: true, touch: true },
    { name: 'classic portrait', w: 390, h: 844, query: '?gl=webgl2', hideGpu: false, touch: true },
    { name: 'classic landscape', w: 844, h: 390, query: '?gl=webgl2', hideGpu: false, touch: true },
]
for (const leg of seatLegs) {
    try {
        const page = await browser.newPage({ viewport: { width: leg.w, height: leg.h }, deviceScaleFactor: 2, hasTouch: leg.touch, isMobile: leg.touch })
        if (leg.hideGpu) await page.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'gpu', { get: undefined, configurable: true }) })
        await page.goto(BASE + leg.query, { waitUntil: 'load' })
        await page.waitForFunction(() => window.__cometHDTest && window.__cometHDTest.ready(), null, { timeout: 25000 })
        if (leg.touch) await page.touchscreen.tap(Math.round(leg.w / 2), Math.round(leg.h * 0.75))
        else await page.keyboard.press('Space')
        await page.waitForFunction(() => window.__cometHDTest.screen() !== 'attract', null, { timeout: 5000 }).catch(() => {})
        await page.evaluate(() => { window.__game.reset(7) })
        await page.evaluate(() => window.__game.step({ up: true }, 240))
        await page.evaluate(() => window.__game.release())
        await page.waitForTimeout(400)
        const seat = await page.evaluate(() => window.__cometHDTest.cameraSeat())
        const hint = await page.evaluate(() => document.documentElement.dataset.rotateHint || null)
        const [st] = await pngStats(browser, await grabShot(page))
        if (leg.h > leg.w) {
            R.check(`${leg.name}: no ROTATE YOUR PHONE card over a portrait race (#8572)`, hint === null, `rotateHint=${hint}`)
        }
        R.check(`${leg.name}: camera aspect equals the viewport's`,
            Math.abs(seat.aspect - seat.view.w / seat.view.h) < 1e-6,
            `aspect ${seat.aspect.toFixed(4)} vs ${(seat.view.w / seat.view.h).toFixed(4)}`)
        R.check(`${leg.name}: the eye sits above the racing surface under its own column (not buried)`,
            seat.pos[1] > seat.roadY + 0.8,
            `eye ${seat.pos[1].toFixed(2)} vs road ${seat.roadY.toFixed(2)} (surf ${seat.nearest.surf}, lat ${seat.nearest.lat})`)
        const dark = st.win9.filter((x) => x.max < 16)
        R.check(`${leg.name}: no ninth of the FULL frame is uniformly black`,
            dark.length === 0 && st.max > 60 && st.uniq >= 8,
            `${dark.length}/9 dark ninths, frame max ${st.max}, ${st.uniq} colors`)
        // #9851 scout round 3: the seat law's witness — on the line the chase
        // camera, the kart and the aim axis are collinear, so the kart sits
        // bottom-center at every aspect; a narrow aspect's ~32° horizontal fov
        // leaves no room for a lateral eye slide, which is what scout round 3
        // saw in the run-off and pinned here at the reachable state.
        const ndc = await page.evaluate(() => window.__cometHDTest.kartNdc())
        R.check(`${leg.name}: the player kart keeps its seat on the line`,
            Math.abs(ndc.x) <= 0.12 && ndc.y <= -0.15 && ndc.y >= -0.9,
            `ndc ${ndc.x}, ${ndc.y}`)
        await page.close()
    } catch (e) {
        R.check(`${leg.name} page completed`, false, e.message)
    }
}

// ---- 4. the run-off frame audit (#9866, CometDriftHD gap 0) ------------------
// The portrait slit's honest gap: a kart seated past the #8542 wall-band
// clamp (runoffSeat — lat = wallLatAt - 1, the sand side of the wall law,
// past the pin-escape crane's gate) plus the sim's OWN spin (spinNow — the
// exported spin helper: the only path that can spin the player, and the
// path the gap's repro names) slides the chase eye off the kart's column,
// and the ~32° portrait hfov turns the slide into a kart out of frame
// (measured pre-law: |kartNdc.x| 3.84 at 390x844 on the clamp frames).
// The seat laws (scene.js seatScale/blendForAngle — aspect arithmetic, no
// flag) spend RUNOFF_SEAT = 0.5 NDC; this leg grades the composed result
// across the whole spin window on both aspects: portrait (the gap) and
// landscape (the wide-aspect leg — the law holds the seat there too, the
// pre-law build read 0.66). The vertical axis is NOT graded: the vfov is
// pinned, so the crane's vertical throw is aspect-invariant shipped
// behavior (landscape reads the same miss — it is not the slit gap).
console.log('run-off frame audit (#9866 — seated clamp state + the sim spin):')
const runoffLegs = [
    { name: 'run-off portrait', w: 390, h: 844, query: '' },
    { name: 'run-off landscape', w: 844, h: 390, query: '?gl=webgl2' },
]
for (const leg of runoffLegs) {
    try {
        const page = await browser.newPage({ viewport: { width: leg.w, height: leg.h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
        const pageErrors = []
        page.on('pageerror', (e) => pageErrors.push(e.message))
        await page.goto(BASE + (leg.query ? leg.query + '&' : '?') + 'lite=1', { waitUntil: 'load' })
        await page.waitForFunction(() => window.__cometHDTest && window.__cometHDTest.ready(), null, { timeout: 25000 })
        await page.touchscreen.tap(Math.round(leg.w / 2), Math.round(leg.h * 0.75))
        await page.waitForFunction(() => window.__cometHDTest.screen() !== 'attract', null, { timeout: 5000 }).catch(() => {})
        await page.evaluate(() => { window.__game.reset(7) })
        const seat = await page.evaluate(() => window.__cometHDTest.runoffSeat())
        R.check(`${leg.name}: the run-off seat is reachable (past the clamp, sand side of the wall law)`,
            seat.ok === true && seat.lat > 218, JSON.stringify(seat))
        if (seat.ok) {
            await page.evaluate(() => window.__cometHDTest.spinNow())
            // #10560 scout: the gap between spinNow() and the first sim tick is
            // PRE-BLEND — the eye has not yet spent the seat law and reads the
            // documented pre-law slide (~0.66, #9866's own pre-law number).
            // Which side of that gap the first rAF lands on is a scheduling
            // coin flip: round 13 saw an untouched-sim build catch 44->0 (pass)
            // while another caught 45->0 and got graded at 0.654 on the
            // pre-blend frame. Grade the window the spin actually STEPS
            // through: wait for the first tick to land before sampling.
            const spin0 = await page.evaluate(() => window.__cometHDTest.fx().spinT)
            await page.evaluate(() => window.__game.release())
            await page.waitForFunction((s0) => {
                const t = window.__cometHDTest.fx().spinT
                return t < s0 && t > 0
            }, spin0, { timeout: 5000 }).catch(() => {})
            const frames = await page.evaluate(async () => {
                const out = []
                for (let f = 0; f < 60; f++) {
                    await new Promise((r) => requestAnimationFrame(r))
                    const ndc = window.__cometHDTest.kartNdc()
                    const fx = window.__cometHDTest.fx()
                    out.push({ x: ndc.x, shake: fx.shake, shakePeak: fx.shakePeak, spinT: fx.spinT })
                }
                return out
            })
            const worst = frames.reduce((a, b) => (Math.abs(b.x) > Math.abs(a.x) ? b : a))
            R.check(`${leg.name}: the seat law holds the kart through the spin window (worst |x| ${Math.abs(worst.x).toFixed(3)} <= 0.6)`,
                Math.abs(worst.x) <= 0.6, `worst frame ${JSON.stringify(worst)}`)
            // non-vacuity: the spin event really fired the crash shake — the
            // gate hears 'COMET' (under a deaf gate this stays 0; nothing
            // else shakes in the seated state — v=0, no traffic contact).
            // #12885: graded on the sim's peak-hold (fx().shakePeak — held
            // from spin start, captured per tick BEFORE the x0.86 decay),
            // not the post-first-tick window: a window landing ~6 ticks deep
            // read the same real shake below 3 (one M5 machine: 4.8 portrait
            // at spinT 37 vs 2.3 landscape at spinT 32). The peak is
            // machine-timing independent; the threshold is NOT cut — a deaf
            // gate still reads 0 and stays red.
            const maxShake = Math.max(...frames.map((fr) => fr.shakePeak))
            R.check(`${leg.name}: the spin fired the crash shake (the gate hears COMET, not the dead PLAYER name)`,
                maxShake > 3, `shake peak ${maxShake.toFixed(1)}`)
            // non-vacuity: the window really spanned the spin (timing-robust)
            R.check(`${leg.name}: the spin window was sampled (spinT counted down)`,
                frames[frames.length - 1].spinT < frames[0].spinT - 10,
                `spinT ${frames[0].spinT} -> ${frames[frames.length - 1].spinT}`)
        }
        R.check(`${leg.name}: zero page errors through the run-off audit`, pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '))
        await page.close()
    } catch (e) {
        R.check(`${leg.name} page completed`, false, e.message)
    }
}

// source pins: the audit's own witnesses must stay in the source
const ROT = readFileSync(resolve(HERE, '../src/components/RotateHint.jsx'), 'utf8')
R.check('RotateHint skips display:none canvases (the hidden refuge canvas cannot light the card)',
    ROT.includes("getComputedStyle(c).display === 'none') continue"))
const SRC = readFileSync(SHARD, 'utf8')
R.check('the camera-seat probe exists for the audit to read', SRC.includes('cameraSeat: () =>'))
R.check('the kart seat witness exists for the audit to read (#9851)', SRC.includes('kartNdc: () =>'))
R.check('the run-off seat hook exists for the audit to read (#9866)', SRC.includes('runoffSeat: () =>'))
R.check('the sim-helper spin hook exists for the audit to read (#9866)', SRC.includes('spinNow: () =>'))
R.check('the shake peak witness exists for the audit to read (#12885)', SRC.includes('shakePeak:'))

if (classifymut || runofstream) {
    await browser.close()
    console.log(`mutant run: ${R.failed} gate(s) went red — ${R.failed > 0 ? 'as demanded' : 'WRONG: the mutant survived'}`)
    process.exit(R.failed > 0 ? 0 : 1)
}

R.exit(browser)
