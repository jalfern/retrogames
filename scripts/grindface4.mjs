// #5714 — GRIND CITY polish round 4: THE FACE AT THE BAR + THE MONUMENT'S
// SIGHTLINE. Two viewport passes (390×844 phone with the pad up, 1280×720
// desktop), all six rungs replayed like grindstagesc's ladder leg (seeded
// shelf, real keys, real gate). At each rung this leg measures what the issue
// asks about:
//   1. the crown card at the bar — does it fit the frame (no edge clip),
//      is the title legible-sized, does the chip truncate at phone scale;
//   2. the monument sightline — monumentProbe() samples the drop-in coast
//      and the clear moment: is the plaza crown ever on-screen AND unoccluded
//      from the PLAY camera (the attract orbit is not the proof);
//   3. the capstone's lit answer — ignition eases in after the done-bit, the
//      second gold wave falls at crownT ≤ 0.9 (~4.3 s after the clear).
// Screenshots land in /tmp/forge/grindface4/ for the ART.md compare.
import { launch, Report, requireDevServer } from './lib/harness.mjs'
import { mkdirSync } from 'node:fs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const OUT = '/tmp/forge/grindface4'
mkdirSync(OUT, { recursive: true })
const browser = await launch()
const r = new Report('grindface4')

// The ladder's six rungs — same seeds/wire as grindstagesc's ladder leg.
const RUNGS = [
    { n: 0, name: 'DOWNTOWN PLAZA', short: 'PLAZA', wire: true },
    { n: 1, name: 'SUNSET BASIN', short: 'BASIN', seed: { chal: 2, railGrabCnt: 1 } },
    { n: 2, name: 'MIDNIGHT MEGA', short: 'MEGA', seed: { chal: 2, megaCnt: 2 } },
    { n: 3, name: 'RUSH HOUR', short: 'RUSH', seed: { chal: 2, railGrabCnt: 2 } },
    { n: 4, name: 'OVERTIME', short: 'OVERTIME', seed: { chal: 2, megaCnt: 3 } },
    { n: 5, name: 'THE FINAL CARD', short: 'CARD', seed: { chal: 2, spotDone: true } },
]

const PASSES = [
    { tag: 'phone', viewport: { width: 390, height: 844 }, touch: true },
    { tag: 'desk', viewport: { width: 1280, height: 720 }, touch: false },
]

const waitOr = async (page, fn, arg, timeout) => {
    try { return await page.waitForFunction(fn, arg, { timeout }).then((h) => h.jsonValue()) } catch { return null }
}

// A monument sample counts as FRAMED when the crown geometry is on-screen and
// the sightline's first real hit is the monument itself (or its lit beam).
const framed = (s) => s && s.crown && s.crown.onScreen && (s.crown.first === 'mon' ||
    (s.crown.first === 'beam' && s.ign > 0.05))

for (const pass of PASSES) {
    for (const g of RUNGS) {
        const vp = pass.tag
        const page = await browser.newPage({ viewport: pass.viewport, deviceScaleFactor: 1, hasTouch: pass.touch, isMobile: pass.touch })
        page.setDefaultTimeout(60000)
        const errors = []
        page.on('pageerror', (e) => errors.push(String(e)))
        await page.addInitScript(() => {
            try { localStorage.setItem('retrogames-consent-v1', JSON.stringify({ anon: { motion: false, voice: false, at: Date.now() } })) } catch { /* gate stays */ }
        })
        await page.goto(`${BASE}?seed=7`, { waitUntil: 'load' })
        await page.evaluate((u) => {
            window.localStorage.setItem('grindcity.stages.v1', JSON.stringify({ v: 1, unlocked: u, done: false }))
        }, g.n)
        await page.reload({ waitUntil: 'load' })
        await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
        // the lobby wears the rung's face before the drop (attract screen)
        for (let k = 0; k < g.n; k++) { await page.keyboard.press('ArrowUp'); await page.waitForTimeout(50) }
        await page.screenshot({ path: `${OUT}/r${g.n}-lobby-${vp}.png` })
        // REAL keys: Space drops into the picked rung
        await page.keyboard.press('Space')
        const dropped = await waitOr(page, () => window.__grindTest.state().screen === 'play', null, 15000)
        if (dropped !== true) { r.check(`rung ${g.n + 1} [${vp}]: Space drops in`, false, `screen=${dropped}`); await page.close(); continue }
        await page.waitForTimeout(350)
        // the chip row at the bar — the rung's face, truncation and all
        await page.screenshot({ path: `${OUT}/r${g.n}-chip-${vp}.png` })
        const chip = await page.evaluate(() => {
            const el = document.querySelector('[data-q="stage-chip"]')
            if (!el) return null
            const cs = getComputedStyle(el)
            return { text: el.textContent, color: cs.color, clipped: el.scrollWidth > el.clientWidth + 1,
                scrollW: el.scrollWidth, clientW: el.clientWidth, rect: el.getBoundingClientRect().toJSON() }
        })
        r.check(`rung ${g.n + 1} [${vp}]: the stage chip is not truncated`, !!chip && !chip.clipped,
            chip ? `"${chip.text}" scrollW=${chip.scrollW} clientW=${chip.clientW} color=${chip.color}` : '(no chip)')
        // the drop-in coast — the honest approach: real physics, no input,
        // sampling the sightline every 150 ms for ~4 s
        const coast = []
        for (let i = 0; i < 25; i++) {
            const s = await page.evaluate(() => window.__grindTest.monumentProbe())
            coast.push(s)
            await page.waitForTimeout(150)
        }
        const coastFramed = coast.some(framed)
        const coastBest = coast.reduce((a, b) => (framed(b) && !framed(a) ? b : a), null)
        // close the tour through the REAL gate (grindstagesc's wire law)
        if (g.wire) {
            await page.evaluate(() => {
                const p = window.__grindTest.snapshot()
                Object.assign(p.sim, {
                    x: -4, z: 6, y: 0, heading: Math.PI / 2, speed: 10, airVXZ: 10,
                    air: true, vy: 7.3, launchY: 0, airTop: 0,
                    airTrick: { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 },
                    grind: null, stall: null, manual: null,
                    specialT: 0, grindCd: 0, manualT: 0, chal: 2,
                })
                window.__grindTest.restore(p)
            })
        } else {
            await page.evaluate((seed) => window.__grindTest.teleport(seed), g.seed)
        }
        const cleared = await waitOr(page, () => window.__grindTest.state().stageClear === true, null, 8000)
        r.check(`rung ${g.n + 1} [${vp}]: the real gate law crowns the tour`, cleared === true, `stageClear=${cleared}`)
        // the clear moment — the ceremony's first frames (camCut punch live)
        await page.waitForTimeout(60)
        const atClear = await page.evaluate(() => window.__grindTest.monumentProbe())
        // the card's face at the bar — fits the frame? legible size?
        await page.waitForTimeout(440)   // card faded in (0.35 s), punch decayed
        const card = await page.evaluate(() => {
            const el = document.querySelector('[data-q="crown-card"]')
            if (!el) return null
            const t = el.querySelector('[data-q="crown-title"]')
            const s = el.querySelector('[data-q="crown-sub"]')
            const rect = el.getBoundingClientRect()
            return { title: t?.textContent || '', sub: s?.textContent || '', opacity: parseFloat(getComputedStyle(el).opacity),
                rect: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, w: rect.width },
                titleSize: t ? parseFloat(getComputedStyle(t).fontSize) : 0,
                vw: window.innerWidth, vh: window.innerHeight }
        })
        await page.screenshot({ path: `${OUT}/r${g.n}-clear-${vp}.png` })
        const fits = card && card.rect.left >= -1 && card.rect.right <= card.vw + 1
        r.check(`rung ${g.n + 1} [${vp}]: the crown card fits the frame (no edge clip)`, !!fits,
            card ? `left=${Math.round(card.rect.left)} right=${Math.round(card.rect.right)} vw=${card.vw} title="${card.title}" @${card.titleSize}px` : '(no card)')
        r.check(`rung ${g.n + 1} [${vp}]: the crown card is up and legible`, !!card && card.opacity > 0.5 && card.titleSize >= 14,
            card ? `opacity=${card.opacity} titleSize=${card.titleSize}px` : '(no card)')
        const atClearFramed = framed(atClear)
        // the sightline law: framed at least once across coast + clear
        r.check(`rung ${g.n + 1} [${vp}]: the monument is framed during play (coast or clear)`,
            coastFramed || atClearFramed,
            `coast=${coastFramed}${coastBest ? ` (best ndc=${JSON.stringify(coastBest.crown.ndc)} first=${coastBest.crown.first} d=${coastBest.crown.dist}m)` : ''} atClear=${atClearFramed} (ndc=${JSON.stringify(atClear.crown.ndc)} first=${atClear.crown.first} d=${atClear.crown.dist}m ign=${atClear.ign})`)
        if (g.n === 5) {
            // the capstone: the monument IGNITES — sample the lit answer across
            // the ceremony and catch the second gold wave (~4.3 s in)
            await page.waitForTimeout(1000)
            const lit = await page.evaluate(() => window.__grindTest.monumentProbe())
            await page.screenshot({ path: `${OUT}/r5-lit-${vp}.png` })
            r.check('rung 6 [capstone]: the monument ignites after the done-bit', lit.ign > 0.9, `ign=${lit.ign}`)
            r.check(`rung 6 [${vp}]: the LIT monument is framed during the ceremony`, framed(lit),
                `ndc=${JSON.stringify(lit.crown.ndc)} first=${lit.crown.first} d=${lit.crown.dist}m ign=${lit.ign}`)
            await page.waitForTimeout(2800)   // ~4.4 s after the clear: wave 2 falls
            await page.screenshot({ path: `${OUT}/r5-wave2-${vp}.png` })
            const wave2 = await page.evaluate(() => window.__grindTest.monumentProbe())
            r.check(`rung 6 [${vp}]: the second wave's frame still carries the monument`, framed(wave2),
                `ndc=${JSON.stringify(wave2.crown.ndc)} first=${wave2.crown.first}`)
        }
        r.check(`rung ${g.n + 1} [${vp}]: zero page errors`, errors.length === 0, errors.slice(0, 2).join(' | '))
        await page.close()
    }
}

r.exit(browser)