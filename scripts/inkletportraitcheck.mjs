// INKLET — the phone-furniture audit (#12224 portrait, #12260 landscape). Needs `npm run dev`.
//
//   npm run inkletportraitcheck
//
// The gap: on a portrait phone the diorama is a width-capped 8/5 band in a sea
// of the game's own cream root, and the canvas HUD's 12–19px backing type lands
// at ~5–8px on screen — unreadable. The fix reclaims the margin with two DOM
// furniture strips anchored to the band; the canvas HUD hands over in that
// mode. This check proves both halves of the handover, on both devices:
//
//  PHONE leg (390×844, touch):
//   - the RotateHint card actually fires on this route in portrait (the README
//     bullet claimed "no rotate hint" — it predates the card; verified here);
//   - tap-to-start lands in play and grows the strips: top strip clear of the
//     fixed pills and above the band, bottom strip below the band and clear of
//     the pad chip;
//   - the plate names the live page, the ink meter is drawn and TRACKS sim.ink
//     (a drawn stroke spends ink and shrinks the fill), the hint line reads,
//     the RESET slip is a live pointer target at legible type;
//   - the RESET slip re-inks the page (ink back to budget, hint returns);
//   - zero page errors.
//  LANDSCAPE PHONE leg (844×390, touch, #12260):
//   - the stage fits the viewport: the width-only cap used to push a 528px
//     8/5 canvas past a 390px screen and crop the WHOLE canvas HUD (hint
//     above, ink meter + legend below the fold);
//   - (pointer: coarse) really matches under touch emulation, and the canvas
//     legend reads the pad's verbs (UNDO · RESET · GO), not keys a phone has
//     none of;
//   - the pointer pad grows a RESET face beside the actzone (the full pad's
//     □ slot is the other home for RESET; VirtualControls suppresses the face
//     where the diamond renders), and tapping it re-inks the page;
//  DESKTOP leg (1280×720): no strips, no slip — the canvas HUD is untouched,
//     and the legend keeps its key letters on a fine pointer.
//
// Prove-it-can-fail: comment out the `compact &&` gate in the JSX (or the
// drawHud handover) and the phone leg goes red on the missing strips; drop
// the height cap from the stage width and the landscape leg goes red on the
// cropped canvas; drop thirdAction and the landscape leg loses its face.

import { launchChrome } from './lib/chromeboot.mjs'

const url = process.env.INKLET_PORTRAIT_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/inklet`
let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }

const browser = await launchChrome({ channel: process.env.SHOT_CHANNEL || 'chrome' })
const errors = []

// ---------------------------------------------------------------- phone leg --
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
page.on('pageerror', (e) => errors.push(e.message))
await page.goto(url, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__game, null, { timeout: 15000 }).catch(() => {})
await page.waitForTimeout(900)

const hintUp = await page.evaluate(() => document.documentElement.dataset.rotateHint === '1')
ok(hintUp, 'RotateHint card fires on the INKLET route in portrait (html[data-rotate-hint]=1)')

await page.touchscreen.tap(195, 422) // answers the card and starts the run
await page.waitForTimeout(900)

const geom = () => page.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height } }
    const canvas = document.querySelector('canvas[data-inklet-stage]')
    const top = document.querySelector('[data-furniture="top"]')
    const bottom = document.querySelector('[data-furniture="bottom"]')
    const reset = document.querySelector('[data-furniture-reset="1"]')
    const plate = top?.querySelector('span')
    const ink = [...(top?.querySelectorAll('span') || [])].find((s) => /^INK \d+$/.test((s.textContent || '').trim()))
    const meter = ink?.previousElementSibling?.firstElementChild
    const hint = bottom?.querySelector('p')
    const chip = [...document.querySelectorAll('button')].find((b) => /PAD · POINTER/.test(b.textContent || ''))
    const pills = [...document.querySelectorAll('button')].filter((b) => /ARCADE|PAUSE/.test(b.textContent || ''))
    return {
        canvas: r(canvas),
        top: r(top), bottom: r(bottom), reset: r(reset), chip: r(chip),
        pillsBottom: pills.length ? Math.max(...pills.map((b) => b.getBoundingClientRect().bottom)) : 0,
        plate: plate?.textContent || null,
        ink: ink?.textContent || null,
        meterW: meter ? meter.getBoundingClientRect().width : null,
        hint: (hint?.textContent || '').slice(0, 24),
        resetPE: reset ? getComputedStyle(reset).pointerEvents : null,
        resetFont: reset ? parseFloat(getComputedStyle(reset).fontSize) : 0,
    }
})

const a = await geom()
ok(a.canvas && a.top && a.bottom, 'play screen grows both furniture strips')
ok(a.top && a.top.y + a.top.h <= a.canvas.y + 1, 'top strip sits above the band')
ok(a.top && a.top.y >= a.pillsBottom - 1, 'top strip clears the fixed top pills')
ok(a.bottom && a.bottom.y >= a.canvas.y + a.canvas.h - 1, 'bottom strip sits below the band')
ok(a.bottom && a.chip && a.bottom.y + a.bottom.h <= a.chip.y + 1, 'bottom strip clears the pad chip')
ok(/^·| · /.test(a.plate || '') || / · /.test(a.plate || ''), `plate names the live page ("${a.plate}")`)
ok(/^INK \d+$/.test(a.ink || ''), `ink meter reads a budget ("${a.ink}")`)
ok(a.meterW > 4, `meter fill is drawn (${Math.round(a.meterW || 0)}px)`)
ok(a.hint.length > 8, `hint line reads ("${a.hint}…")`)
ok(a.resetPE === 'auto' && a.resetFont >= 11, `RESET slip is a live pointer target at legible type (${a.resetFont}px)`)

// a drawn stroke spends ink: the meter must follow
const box = await page.evaluate(() => { const b = document.querySelector('canvas[data-inklet-stage]').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height } })
await page.mouse.move(box.x + 60, box.y + box.h * 0.6)
await page.mouse.down()
for (let i = 1; i <= 8; i++) { await page.mouse.move(box.x + 60 + i * 25, box.y + box.h * 0.6 - i * 4); await page.waitForTimeout(16) }
await page.mouse.up()
await page.waitForTimeout(400)
const b = await geom()
const inkOf = (s) => parseInt((s || '').replace('INK ', ''), 10)
ok(inkOf(b.ink) < inkOf(a.ink), `drawing spends ink (${a.ink} → ${b.ink})`)
ok(b.meterW < a.meterW - 4, `meter fill shrinks with the budget (${Math.round(a.meterW)}px → ${Math.round(b.meterW)}px)`)

// the slip re-inks the page
await page.evaluate(() => document.querySelector('[data-furniture-reset="1"]').click())
await page.waitForTimeout(400)
const c = await geom()
ok(inkOf(c.ink) === inkOf(a.ink), `RESET re-inks the page (${b.ink} → ${c.ink})`)
ok(c.hint.length > 8, 'RESET brings the hint line back')
await page.close()

// ------------------------------------------------------ landscape phone leg --
const lp = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
lp.on('pageerror', (e) => errors.push(e.message))
await lp.goto(url, { waitUntil: 'load' })
await lp.waitForFunction(() => !!window.__game, null, { timeout: 15000 }).catch(() => {})
await lp.waitForTimeout(900)
ok(await lp.evaluate(() => matchMedia('(pointer: coarse)').matches === true), 'the landscape phone emulates a coarse pointer')
await lp.touchscreen.tap(422, 195) // tap-to-start lands in play
await lp.waitForTimeout(900)
const lg = await lp.evaluate(() => {
    const b = document.querySelector('canvas[data-inklet-stage]').getBoundingClientRect()
    const c = document.querySelector('[data-vc="c"][data-key="KeyR"]')
    const cr = c ? c.getBoundingClientRect() : null
    return {
        cw: Math.round(b.width), ch: Math.round(b.height), cy: Math.round(b.y),
        legend: window.__inkletTest ? window.__inkletTest.legend() : null,
        c: cr ? { x: cr.x, y: cr.y, w: cr.width, h: cr.height } : null,
        ink: window.__inkletTest ? window.__inkletTest.probe().ink : null,
    }
})
ok(lg.ch <= 391 && lg.cy >= -1, `the stage fits a landscape phone (canvas ${lg.cw}×${lg.ch} at y=${lg.cy})`)
ok(lg.legend === 'UNDO · RESET · GO', `the coarse legend reads pad verbs, not keys ("${lg.legend}")`)
ok(lg.c !== null, 'the pointer pad grows a RESET face beside the actzone')
// the face re-inks the page: a drawn stroke spends ink, the tap refunds it
const lbox = await lp.evaluate(() => { const b = document.querySelector('canvas[data-inklet-stage]').getBoundingClientRect(); return { x: b.x, y: b.y, h: b.height } })
await lp.mouse.move(lbox.x + 80, lbox.y + lbox.h * 0.55)
await lp.mouse.down()
for (let i = 1; i <= 8; i++) { await lp.mouse.move(lbox.x + 80 + i * 25, lbox.y + lbox.h * 0.55 - i * 4); await lp.waitForTimeout(16) }
await lp.mouse.up()
await lp.waitForTimeout(400)
const inkSpent = await lp.evaluate(() => window.__inkletTest.probe().ink)
ok(inkSpent < lg.ink, `a drawn stroke spends ink (${lg.ink} → ${inkSpent})`)
await lp.touchscreen.tap(lg.c.x + lg.c.w / 2, lg.c.y + lg.c.h / 2)
await lp.waitForTimeout(400)
const inkReset = await lp.evaluate(() => window.__inkletTest.probe().ink)
ok(inkReset === lg.ink, `the RESET face re-inks the page (${inkSpent} → ${inkReset})`)
await lp.close()

// --------------------------------------------------------------- desktop leg --
const dp = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
dp.on('pageerror', (e) => errors.push(e.message))
await dp.goto(url, { waitUntil: 'load' })
await dp.waitForFunction(() => !!window.__game, null, { timeout: 15000 }).catch(() => {})
await dp.waitForTimeout(600)
await dp.keyboard.press('ArrowRight')
await dp.waitForTimeout(600)
const desk = await dp.evaluate(() => {
    const b = document.querySelector('canvas[data-inklet-stage]').getBoundingClientRect()
    return {
        strips: document.querySelectorAll('[data-furniture]').length,
        reset: document.querySelectorAll('[data-furniture-reset]').length,
        centered: Math.abs(b.x - (innerWidth - b.width) / 2) <= 1,
        legend: window.__inkletTest ? window.__inkletTest.legend() : null,
    }
})
ok(desk.strips === 0 && desk.reset === 0, 'desktop keeps the canvas HUD — no strips, no slip')
ok(desk.centered, 'desktop stage stays centered in the viewport (the wrapper did not steal the root\'s centering)')
ok(desk.legend === 'UNDO Z · RESET R · GO A', `desktop keeps the key legend on a fine pointer ("${desk.legend}")`)
await dp.close()

ok(errors.length === 0, `zero page errors (${errors.join(' | ') || 'none'})`)
await browser.close()

console.log(`inkletportraitcheck: ${pass} pass, ${fails.length} fail`)
for (const f of fails) console.log('  FAIL:', f)
process.exit(fails.length ? 1 : 0)
