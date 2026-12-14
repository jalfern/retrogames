// stickzonecheck — #7238 (player bug, Jon on iPhone): the floating stick's
// bottom-band dead zone. The pad bar (z-50, full width) used to be one
// pointer-events-auto slab, so every touch inside its box — the bottom band,
// where thumbs rest on a phone — hit the bar's empty flex space instead of
// the z-40 floating-stick zone beneath: the stick never anchored down there.
// Law: the bar is chrome — pointer-transparent except for its interactive
// children (the bar must not swallow taps meant for the game's tap-to-start
// either).
//
// Pins, MARBLE MADNESS on iPhone-sized viewports (portrait + landscape):
//   [1] elementFromPoint inside the bar band (bottom-left) resolves to the
//       stick zone, not the bar (the issue's own repro law).
//   [2] a real CDP touch there anchors the stick (knob UI activates) AND the
//       game hears it — the synthetic ArrowRight the stick fires — and
//       touchEnd releases it.
//   [3] the transparency fix does not kill chrome: the actzone (A/B) and the
//       PAD type chip still catch pointers at their own centres.
//   [4] zero page errors.
// Needs `npm run dev` (DEV_PORT, default 5173).
import { launch } from './lib/harness.mjs'
import { Report } from './lib/harness.mjs'

const BASE = `http://localhost:${process.env.DEV_PORT || '5173'}/retrogames`
const r = new Report('stickzonecheck')
const browser = await launch()

async function mkPage(vp) {
    const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
    page.setDefaultTimeout(30000)
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)))
    // Same console convention as padtypeplay/vpadboot: the known passive-listener
    // warning is info, everything else is a failure.
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Unable to preventDefault')) errors.push('console: ' + m.text().slice(0, 160)) })
    await page.addInitScript(() => {
        try { localStorage.setItem('retrogames-consent-v1', JSON.stringify({ anon: { motion: false, voice: false, at: Date.now() } })) } catch { /* */ }
    })
    await page.goto(BASE + '/marble-madness', { waitUntil: 'load' })
    await page.waitForSelector('canvas', { timeout: 20000 })
    await page.waitForTimeout(700)
    // Start ladder: tap the canvas right of centre (NOT the stick zone — a tap
    // there anchors the stick; this one is the shell's tap-to-start), until the
    // pad is up (#2759: a bare touch re-shows it).
    for (let i = 0; i < 4; i++) {
        const c = await page.evaluate(() => {
            const cv = document.querySelector('canvas')
            if (!cv) return null
            const b = cv.getBoundingClientRect()
            return { x: b.left + b.width / 2 + 30, y: b.top + b.height / 2 }
        })
        if (c) await page.touchscreen.tap(c.x, c.y)
        await page.waitForTimeout(500)
        const n = await page.evaluate(() => document.querySelectorAll('[data-vc]').length)
        if (n > 1) break
    }
    return { page, errors }
}

const hitVc = (page, x, y) => page.evaluate(([px, py]) => {
    const el = document.elementFromPoint(px, py)
    if (!el) return null
    const vc = el.closest('[data-vc]')
    return vc ? vc.getAttribute('data-vc') : el.tagName
}, [x, y])

for (const [name, vp] of [['portrait', { width: 390, height: 844 }], ['landscape', { width: 844, height: 390 }]]) {
    const { page, errors } = await mkPage(vp)
    const cdp = await page.context().newCDPSession(page)
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })

    // The game must actually be running for the behaviour pin.
    const mode = await page.evaluate(() => (window.__marble ? window.__marble.mode() : 'no-hook'))
    r.check(`${name}: run started (mode=play)`, mode === 'play', String(mode))

    // Geometry: the bar's box, and a dead-zone point inside it, bottom-left.
    const geo = await page.evaluate(() => {
        const bar = document.querySelector('[data-vc="1"]')
        if (!bar) return null
        const b = bar.getBoundingClientRect()
        return { left: b.left, bottom: b.bottom, x: b.left + 24, y: b.bottom - 12 }
    })
    r.check(`${name}: pad bar present`, geo !== null)
    if (!geo) { r.exit(browser); continue }

    // [1] the hit test the issue asked for: stick zone, not the bar.
    const hit = await hitVc(page, geo.x, geo.y)
    r.check(`${name}: bottom-left band hits the stick zone, not the bar`, hit === 'stick', `elementFromPoint -> ${hit}`)

    // [2] a real touch there anchors the stick and the game hears it.
    // (NOT the marble's velocity: the course is sloped, the marble drifts under
    // gravity on its own — the exact contract is the synthetic direction code
    // the stick fires: dirsFrom(+20px) -> ArrowRight.)
    await page.evaluate(() => {
        window.__vcCodes = []
        window.addEventListener('keydown', (e) => window.__vcCodes.push(e.code))
    })
    await touch('touchStart', [{ x: geo.x, y: geo.y }])
    await touch('touchMove', [{ x: geo.x + 20, y: geo.y }])
    await page.waitForTimeout(450)
    const active = await page.evaluate(() => document.querySelector('[data-vc="stick"]').children.length > 0)
    const codes = await page.evaluate(() => window.__vcCodes.slice())
    r.check(`${name}: touch in the band anchors the stick (knob up)`, active)
    r.check(`${name}: anchored stick fires ArrowRight at the game`, codes.includes('ArrowRight'), codes.join(',') || 'none')
    await touch('touchEnd', [])
    await page.waitForTimeout(200)
    const released = await page.evaluate(() => document.querySelector('[data-vc="stick"]').children.length === 0)
    r.check(`${name}: release drops the stick`, released)

    // [3] chrome keeps its own touches.
    const act = await page.evaluate(() => {
        const el = document.querySelector('[data-vc="actzone"]')
        if (!el) return null
        const b = el.getBoundingClientRect()
        return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
    })
    if (act) {
        const ahit = await hitVc(page, act.x, act.y)
        r.check(`${name}: actzone still catches pointers`, ['actzone', 'a', 'b'].includes(ahit), `-> ${ahit}`)
    } else {
        r.check(`${name}: actzone present`, false, 'no [data-vc="actzone"]')
    }
    const chip = await page.evaluate(() => {
        const el = document.querySelector('[data-vc="typecycle"]')
        if (!el) return null
        const b = el.getBoundingClientRect()
        return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
    })
    if (chip) {
        const chit = await hitVc(page, chip.x, chip.y)
        r.check(`${name}: type chip still catches pointers`, chit === 'typecycle', `-> ${chit}`)
    } else {
        r.info(`${name}: no type chip on this pad (single-type game)`)
    }

    r.check(`${name}: zero page errors`, errors.length === 0, errors.join(' | ').slice(0, 300))
    await page.close()
}

r.exit(browser)