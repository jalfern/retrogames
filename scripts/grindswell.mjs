// grindswell — THE WATER REMEMBERS THE PASS, PROVEN ON THE PAGE (#3941 slice 202).
//
// Slice 198's honest gap was "the ripples are flat unlit rings, not surface
// displacement": the splash threw a fan and a pale ring STICKER floated over
// the water while the surface itself never answered. Slice 202 gives the water
// a surface — the law (puddles.js: rippleRadius / rippleCrest / rippleSwellY,
// a crest-only raised cosine that fades with the ring's life) displaces each
// basin's vertices and recomputes the normals, and the ring highlight rides
// the crest. grindcheck pins the law's math and the wire in Node; this leg
// proves the SURFACE answers on the page.
//
// The drive is grindpuddle's own: teleport onto the halfpipe's floor and roll
// through the basin at 10 m/s — the splash gate is the board's real facts
// (grounded, fast, standing water under it), so the ring is thrown by the
// park's own geography, not by an injected event. Then:
//  1) THE ANSWER — an in-page poll catches the ring born (rings >= 1), the
//     highlight floating on the crest (crest > 0) and the basin's vertices
//     displaced (swell >= 0.01 m — the max vertex lift over baseY, well under
//     the law's 0.05 m peak and far above float noise).
//  2) THE FREEZE — Escape pauses: the sim AND the presentation clock hold
//     (worldDt84 = 0, like slice 198's cooldowns), so the ring freezes
//     mid-life and the probe must still count it (the frozen state is proven
//     by the PROBE). The EYE RECORD rides the LIVE frame, shot the instant
//     the catch resolves — the pause overlay dims the frozen frame, so the
//     pixels travel with the live one (grindpuddle's own lesson).
//  3) THE REST — resume and let the ring die: rings 0, crest 0, swell 0. The
//     restore path is the law's own (rest state byte-identical to the build,
//     one final pass, then the mesh sleeps).
//
// Advisory: only the CI `static` job blocks merges (AGENTS.md rule 3).
// Run: DEV_PORT=5173 node scripts/grindswell.mjs   (needs `npm run dev`)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindswell')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

const probe = () => page.evaluate(() => window.__grindTest.rippleProbe())

// ── the run starts, the board rolls through the pipe's basin
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
r.check('the run starts from the attract with a real key', true)

// The halfpipe's parabola floor at (-35, -14) is -2.8 m — the board lands ON
// the basin's own floor and rolls +z through the puddle's heart at 10 m/s
// (grindpuddle's own drive: the gate needs speed >= 2 and a grounded board).
await page.evaluate(() => window.__grindTest.teleport({ x: -35, z: -14, y: -2.8, heading: Math.PI / 2, speed: 10, vy: 0 }))

// ── 1) THE ANSWER — catch the ring born and the surface answering, in-page
// One evaluate owns the wait: polling from Node would lose the 0.7 s life to
// CDP round-trips. The poll takes the FIRST read with rings >= 1 (the instant
// state: crest on the young ring) and keeps polling to the ring's death for
// the lifetime-max swell (the crest radius sweeps 0.2 → 1.7 m; the max over
// the sweep is the honest catch — a single instant can miss the band between
// two vertices).
const catch1 = await page.evaluate(() => new Promise((res) => {
    const t0 = performance.now()
    let instant = null, swellMax = 0, crestMax = 0, ringsMax = 0
    const iv = setInterval(() => {
        const p = window.__grindTest.rippleProbe()
        if (p.rings > ringsMax) ringsMax = p.rings
        if (p.swell > swellMax) swellMax = p.swell
        if (p.crest > crestMax) crestMax = p.crest
        if (!instant && p.rings >= 1) instant = { ...p, ms: Math.round(performance.now() - t0) }
        if (instant && p.rings === 0) { clearInterval(iv); res({ instant, swellMax, crestMax, ringsMax, ms: Math.round(performance.now() - t0) }) }
        else if (performance.now() - t0 > 8000) { clearInterval(iv); res({ instant, swellMax, crestMax, ringsMax, timeout: true }) }
    }, 25)
}))
r.info('the ring\'s life, caught in-page', catch1.timeout ? 'TIMEOUT — no ring within 8 s'
    : `born at +${catch1.instant.ms} ms (rings=${catch1.instant.rings} crest=${catch1.instant.crest} swell=${catch1.instant.swell}) · died at +${catch1.ms} ms · life-max swell=${catch1.swellMax} crest=${catch1.crestMax} rings=${catch1.ringsMax}`)
r.check('the pipe crossing throws a ring — the driven board\'s own splash (grounded, fast, standing water) spawns it; no injected event',
    !catch1.timeout && catch1.instant !== null, catch1.timeout ? 'timeout' : `rings max ${catch1.ringsMax}`)
r.check('the highlight rides the crest — the ring\'s y floats above its baseY by the law\'s crest (rippleCrest at its own radius, AMP·fade at birth)',
    !catch1.timeout && catch1.crestMax > 0.001, `crest max ${catch1.crestMax} m`)
r.check('the SURFACE answers — the basin\'s own vertices displace under the ring (max vertex lift over baseY >= 0.01 m during the ring\'s life; the law\'s peak is 0.05 m at birth, and the crest-only field is never negative)',
    !catch1.timeout && catch1.swellMax >= 0.01, `swell max ${catch1.swellMax} m`)

// ── 2) THE FREEZE — the ring is dead by now (the poll ran to its death);
// throw a FRESH ring and catch it mid-life. Teleport back onto the basin's
// floor with the cooldown released (the poll above already burned it). The
// EYE RECORD rides the LIVE frame, shot the instant the catch resolves — the
// pause overlay dims the frozen frame (grindpuddle's own lesson), so the
// frozen half is proven by the PROBE, not the pixels.
await page.evaluate(() => window.__grindTest.teleport({ x: -35, z: -14, y: -2.8, heading: Math.PI / 2, speed: 10, vy: 0 }))
const caught2 = await page.evaluate(() => new Promise((res) => {
    const t0 = performance.now()
    const iv = setInterval(() => {
        const p = window.__grindTest.rippleProbe()
        if (p.rings >= 1 && p.swell >= 0.01) { clearInterval(iv); res({ ...p, ms: Math.round(performance.now() - t0) }) }
        else if (performance.now() - t0 > 6000) { clearInterval(iv); res({ ...p, timeout: true }) }
    }, 25)
}))
r.info('the second crossing', caught2.timeout ? 'TIMEOUT' : `caught at +${caught2.ms} ms (rings=${caught2.rings} crest=${caught2.crest} swell=${caught2.swell})`)
await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/swell-live.png` })
await page.keyboard.press('Escape')
await page.waitForTimeout(400)
const frozen = await probe()
r.info('the frozen probe (paused mid-swell)', `rings=${frozen.rings} crest=${frozen.crest} swell=${frozen.swell}`)
r.check('the pause froze the swell mid-life — the presentation clock holds (worldDt84 = 0): the frozen probe still counts the ring and its lift (the pixels ride the LIVE capture above — the overlay dims the frozen frame)',
    !caught2.timeout && frozen.rings >= 1 && frozen.swell >= 0.01,
    `frozen rings=${frozen.rings} swell=${frozen.swell}`)

// ── 3) THE REST — resume and let the water stand still again. The board keeps
// rolling after the resume (it re-enters the basin's throw zone for ~1.6 s at
// 10 m/s), so the wait outlasts BOTH: the board exits the basin (splashes
// stop — the gate needs standing water under it) and the last ring dies
// (RIPPLE_LIFE_S = 0.7 s). 3 s covers both with margin; a shorter wait caught
// a FRESH ring mid-life once — stated honest, the wait is the leg's, not the
// law's.
await page.keyboard.press('Escape')
await page.waitForTimeout(3000)
const rest = await probe()
r.info('the probe after the board left the basin', `rings=${rest.rings} crest=${rest.crest} swell=${rest.swell}`)
r.check('the water stands still again — once the board is out of the basin and the last ring has died, the rings are gone and the surface is back on its rest state (swell 0: the restore pass is byte-identical to the build, and the idle mesh sleeps)',
    rest.rings === 0 && rest.crest === 0 && rest.swell === 0,
    `rings=${rest.rings} crest=${rest.crest} swell=${rest.swell}`)
await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/swell-rest.png` })

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean')

r.exit(browser)