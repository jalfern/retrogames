// The web half of the render-parity gate (README: "Render parity").
// Serves the repo with Vite, opens system Chrome (headless, deviceScaleFactor 1,
// GPU WebGL2) on the real game page (/ssx), and plays each scripted moment in
// parity/scenes.json through index.jsx itself, on a clock this script owns:
//   - requestAnimationFrame is captured, so a frame runs only when the script
//     steps one, with ts advancing by `dt` ms (16.668: one sim tick a frame);
//   - performance.now() is that same clock and Math.random is pinned to 0.5;
//   - a script step is {"frames": N}, {"key": code} (keydown + keyup) or
//     {"hold": [codes]} (the keys held from here on);
//   - whenever the course visuals rebuild (page load, a start, a new heat) the
//     clock stops until the hero GLBs and the shelf props have attached, so no
//     frame is drawn half-loaded.
// The game's own canvas is saved as parity/web/<name>.png, plus the sim's
// probe (tick, hash) so the native half can show it is on the same tick.
//
//   node scripts/webframes.mjs [--scenes parity/scenes.json] [--out parity/web] [--only name]
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'

const here = dirname(fileURLToPath(import.meta.url))
const pkg = resolve(here, '..')
const repo = resolve(pkg, '../..')
const argv = process.argv.slice(2)
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 && i + 1 < argv.length ? argv[i + 1] : d }
const spec = JSON.parse(readFileSync(resolve(pkg, opt('--scenes', 'parity/scenes.json')), 'utf8'))
const outDir = resolve(pkg, opt('--out', 'parity/web'))
const only = opt('--only', '')
mkdirSync(outDir, { recursive: true })

const server = await createServer({ root: repo, configFile: join(repo, 'vite.config.js'), server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' })
await server.listen()
const port = server.httpServer.address().port
const base = `http://127.0.0.1:${port}/retrogames/`

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const [W, H] = spec.size
let gpu = 'unknown'
const probes = {}

for (const sc of spec.scenes) {
    if (only && only !== sc.name) continue
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
    page.on('pageerror', (e) => console.error('page error:', e.message))
    await page.addInitScript(() => {
        window.__rafQ = []
        window.__ts = 1000
        window.requestAnimationFrame = (cb) => { window.__rafQ.push(cb); return window.__rafQ.length }
        window.cancelAnimationFrame = () => {}
        performance.now = () => window.__ts
        Math.random = () => 0.5
        try { localStorage.clear() } catch { /* fresh ladder */ }
    })
    await page.goto(base + 'ssx' + (sc.seed != null ? `?seed=${sc.seed}` : ''), { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__ssxTest && !!document.querySelector('canvas[data-ssx-stage]'), null, { timeout: 30000, polling: 100 })
    // the hero bodies and the shelf props load async: hold the clock until they are in
    const settle = async () => {
        await page.waitForFunction(() => window.__ssxTest.hero().ready && window.__ssxTest.shelf().attached, null, { timeout: 30000, polling: 100 })
        await page.waitForTimeout(700) // the other five bodies
    }
    await settle()
    const sig = () => page.evaluate(() => { const p = window.__ssxTest.probe(); return `${p.screen}|${p.mode}|${p.heat}` })
    for (const st of sc.script) {
        if (st.key) {
            await page.keyboard.down(st.key); await page.keyboard.up(st.key)
            await page.waitForTimeout(60)
        }
        if (st.hold) {
            await page.evaluate((codes) => {
                const keys = window.__ssxTest.keys
                keys.clear()
                for (const c of codes) keys.add(c)
            }, st.hold)
        }
        let left = st.frames || 0
        while (left > 0) {
            // step until the batch is done or the course rebuilt under us
            left = await page.evaluate(({ n, dt }) => {
                const key = () => { const g = window.__ssxTest.probe(); return `${g.mode}|${g.heat}` }
                const k0 = key()
                while (n > 0) {
                    const q = window.__rafQ
                    window.__rafQ = []
                    for (const cb of q) cb(window.__ts)
                    window.__ts += dt
                    n--
                    if (key() !== k0) break
                }
                return n
            }, { n: left, dt: spec.dt })
            if (left > 0) await settle()
        }
        if (st.key) { const s = await sig(); if (s.startsWith('play')) await settle() }
    }
    const res = await page.evaluate(() => {
        const c = document.querySelector('canvas[data-ssx-stage]')
        const gl = document.createElement('canvas').getContext('webgl2')
        const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info')
        const p = window.__ssxTest.probe()
        return {
            png: c.toDataURL('image/png'), w: c.width, h: c.height,
            gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown',
            probe: { screen: p.screen, mode: p.mode, heat: p.heat, tick: p.tick, s: p.p.s, x: p.p.x, v: p.p.v, hash: p.hash },
            shelf: window.__ssxTest.shelf(), hero: window.__ssxTest.hero(), decor: window.__ssxTest.decor(),
        }
    })
    gpu = res.gpu
    probes[sc.name] = res.probe
    writeFileSync(join(outDir, `${sc.name}.png`), Buffer.from(res.png.split(',')[1], 'base64'))
    console.log(`web ${sc.name} ${res.w}x${res.h}  ${res.probe.screen} ${res.probe.mode} heat ${res.probe.heat} tick ${res.probe.tick}  s ${res.probe.s.toFixed(1)} x ${res.probe.x.toFixed(2)} v ${res.probe.v.toFixed(1)}  hash ${res.probe.hash}  shelf models ${res.shelf.models} ph ${res.shelf.ph} flags ${res.decor.flags} crowd ${res.decor.crowd} hero ${res.hero.ready}`)
    await page.close()
}

await browser.close()
await server.close()
if (!only) {
    writeFileSync(join(outDir, 'GPU.txt'), gpu + '\n')
    writeFileSync(join(outDir, 'probes.json'), JSON.stringify(probes, null, 1) + '\n')
}
console.log(`webframes: ${Object.keys(probes).length} frames (GPU: ${gpu})`)
