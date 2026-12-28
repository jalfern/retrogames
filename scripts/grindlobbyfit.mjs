// grindlobbyfit — GRIND CITY: the lobby fits the screen it opens on (#12205).
// DOM gate (browser-driven; needs the dev server): at 1280×720 — the harness
// cut and a very common laptop — the attract column must sit entirely inside
// the viewport: the plate within 0..innerHeight, the title unclipped at the
// top edge (the pre-fix column was 847px of content in a 720px viewport: the
// title's top 38px sliced off, the drop-in message below the fold, clipped
// unreachable at docOverflow 0), and the message row clear of the App's
// footer band (data-footer, bottom-center on desktop — App.jsx #885). The
// stage grid must be the #12205 short-desktop tier: 4-up at the 400px cap
// with h-10 cells (five rows, ~216px — the face's 10:3 read kept, #9768).
// The ≤500px landscape tier is regression-guarded at 900×480: grid stays
// 7-up, column still fits. Advisory from the lane: npm run grindlobbyfit.

import { launch, openGame, Report } from './lib/harness.mjs'

const URL = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
const r = new Report('grindlobbyfit')
const HARD = setTimeout(() => { console.error('grindlobbyfit: hard deadline — page wedged'); process.exit(1) }, 120000)
const browser = await launch()
const errors = []

// The lobby's geometry, measured off the live DOM — every number below is a
// rect the player's eye lands on, never a guess from pixels.
const measure = (page) => page.evaluate(() => {
    const rect = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height) } }
    const q = (s) => document.querySelector(s)
    const title = q('[data-q="attract-title"]')
    const plate = title && title.closest('.rounded-3xl')
    const grid = q('[data-q="stage-grid"]')
    const tour = q('[data-q="attract-tourhide"]')
    const footer = q('[data-footer="1"]')
    const cell = q('[data-q="stage-row"]')
    return {
        vh: window.innerHeight,
        title: rect(title), plate: rect(plate), grid: rect(grid),
        // the dwell-fade cluster's last child is the message row (#4555 keeps
        // the coach card + message together; the grid rode out in #10839)
        msg: rect(tour && tour.lastElementChild),
        footer: rect(footer),
        cols: grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 0,
        cellH: cell ? Math.round(cell.getBoundingClientRect().height) : 0,
        docOverflow: document.documentElement.scrollHeight - window.innerHeight,
    }
})

{
    // THE DESKTOP LEG — 1280×720, the size the slice fixes.
    const page = await openGame(browser, { url: URL, hook: '__grindTest', viewport: { width: 1280, height: 720 }, dsf: 1 })
    page.on('pageerror', (e) => errors.push(e.message))
    await page.waitForTimeout(600)
    const m = await measure(page)
    r.check('the attract screen is up', !!m.plate && !!m.title, m.plate ? `plate ${m.plate.t}..${m.plate.b}` : 'MISSING')
    r.check('the title plate sits inside the viewport (#12205: was -63..784 in 720)', m.plate && m.plate.t >= 0 && m.plate.b <= m.vh, m.plate ? `${m.plate.t}..${m.plate.b} of ${m.vh}` : 'MISSING')
    r.check('the title is unclipped at the top edge (#12205: was top -38)', m.title && m.title.t >= 8, m.title ? `top ${m.title.t}` : 'MISSING')
    // the footer band is the lobby's floor: the drop-in message must clear it
    // (desktop footer = fixed bottom-center, App.jsx #885; measured live).
    const floor = m.footer ? m.footer.t : m.vh - 76
    r.check('the drop-in message clears the footer band (was 743..759, below the fold)', m.msg && m.msg.b <= floor, m.msg ? `msg bottom ${m.msg.b} ≤ ${floor}` : 'MISSING')
    r.check('nothing is clipped and unreachable (docOverflow was 0 with the column 127px over)', m.docOverflow <= 0, `overflow ${m.docOverflow}`)
    r.check('the grid is the 4-up short-desktop tier (#12205)', m.cols === 4, `${m.cols} columns`)
    r.check('the grid cells are h-10 (five rows, ~216px)', m.cellH === 40, `cell ${m.cellH}px`)
    await page.close()
}

{
    // THE LANDSCAPE LEG — the ≤500px tier is a different law (7-up at the
    // 720px cap) and #12205 must not touch it: 900×480 still reads 7-up.
    const page = await openGame(browser, { url: URL, hook: '__grindTest', viewport: { width: 900, height: 480 }, dsf: 1 })
    page.on('pageerror', (e) => errors.push(e.message))
    await page.waitForTimeout(600)
    const m = await measure(page)
    r.check('the landscape tier is untouched: grid stays 7-up', m.cols === 7, `${m.cols} columns`)
    r.check('the landscape column still fits its 480px viewport', m.plate && m.plate.t >= 0 && m.plate.b <= m.vh, m.plate ? `${m.plate.t}..${m.plate.b} of ${m.vh}` : 'MISSING')
    await page.close()
}

r.check('zero page errors across both legs', errors.length === 0, errors.join(' | '))
await browser.close()
clearTimeout(HARD)
r.exit()