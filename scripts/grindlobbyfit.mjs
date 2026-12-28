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
// 7-up, column still fits. The #12206 leg is 390×844 touch with the RICH
// lobby seeded (best line + shop + ledger + waiting line + card hint): the
// plate must clear the top-band chrome chip stack, not clear it by luck.
// The #12227 leg is 844×390 touch — the landscape phone, where the band's
// landscape leg arms and the cold column was 437px in a 390px viewport:
// plate inside 0..390, title unclipped, chrome cleared, grid 10-up — cold
// AND rich (the #12206 seeding recipe).
// Advisory from the lane: npm run grindlobbyfit.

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

{
    // THE PORTRAIT-PHONE LEG — 390×844 touch (#12206). On a portrait phone
    // the shell moves the footer to the TOP band (PAD_BAND_QUERY, App.jsx)
    // and the chrome chip stack rides it — measured: footer 6..52, PAUSE
    // 12..41, PADS pill 44..69. The rich lobby (best line + shop chip +
    // ledger + waiting line + card hint, the true worst-case column ≈705px)
    // centered to a plate top of 62 — the plate corner sitting on the PADS
    // pill, under the issue's ≥64 bar. The fix reserves the band as LAW
    // (pt-[72px] under max-width 480 + coarse + min-height 780) and tightens
    // the chip margins under phoneHud, so this leg seeds the full stack and
    // checks the plate clears the chrome — structurally, not by luck.
    const page = await openGame(browser, { url: URL, hook: '__grindTest', viewport: { width: 390, height: 844 }, dsf: 1, touch: true })
    page.on('pageerror', (e) => errors.push(e.message))
    await page.waitForFunction(() => window.__grindTest && window.__grindTest.state, null, { timeout: 15000 })
    // seed the stores: a valid bank (an honest log of words) + a shop with gems
    await page.evaluate(() => {
        window.localStorage.setItem('grindcity.best.v1', JSON.stringify({ v: 1, seed: 1, log: Array(130).fill(3), score: 98765, letters: 3, won: true }))
        window.localStorage.setItem('grindcity.shop.v3', JSON.stringify({ v: 3, wallet: 12, socks: false, deck: 'plain', buyback: false, owned: { deck: [], helm: [], pad: [], skate: [] }, wear: { helm: 'cap', pad: 'none', skate: 'socks' } }))
    })
    // play a few ticks, force the waiting line, reload into the rich lobby.
    // (NO __game.reset — reset is total forgetting: it wipes the bank seed.)
    await page.evaluate(() => window.__grindTest.start())
    await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
    await page.evaluate(() => { window.__game.step({}, 5) })
    await page.evaluate(() => window.__grindTest.forceSave())
    await page.reload()
    await page.waitForFunction(() => window.__grindTest && window.__grindTest.state, null, { timeout: 15000 })
    await page.waitForTimeout(600)
    // pick the top rung through the grid's own chip (the card-hint row)
    await page.evaluate(() => {
        const cells = [...document.querySelectorAll('[data-q="stage-row"]')]
        cells[cells.length - 1].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    })
    await page.waitForTimeout(300)
    const m = await page.evaluate(() => {
        const rect = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height) } }
        const q = (s) => document.querySelector(s)
        const title = q('[data-q="attract-title"]')
        const plate = title && title.closest('.rounded-3xl')
        const grid = q('[data-q="stage-grid"]')
        return {
            vh: window.innerHeight,
            title: rect(title), plate: rect(plate), grid: rect(grid),
            pads: rect(q('[data-nav="linkpads"]')),
            cols: grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 0,
            docOverflow: document.documentElement.scrollHeight - window.innerHeight,
        }
    })
    r.check('the rich lobby is up (best line + waiting line + card hint)', !!m.plate && !!m.pads, m.plate ? `plate ${m.plate.t}..${m.plate.b}` : 'MISSING')
    r.check('the plate clears the chrome chip stack (#12206: was 62, pill bottom 69)', m.plate && m.pads && m.plate.t >= m.pads.b + 1, m.plate && m.pads ? `plate top ${m.plate.t} vs pads bottom ${m.pads.b}` : 'MISSING')
    r.check('the rich plate sits inside the 844 viewport', m.plate && m.plate.b <= m.vh, m.plate ? `${m.plate.t}..${m.plate.b} of ${m.vh}` : 'MISSING')
    r.check('the title is unclipped at the top edge', m.title && m.title.t >= 8, m.title ? `top ${m.title.t}` : 'MISSING')
    r.check('nothing is clipped and unreachable', m.docOverflow <= 0, `overflow ${m.docOverflow}`)
    r.check('the grid stays 4-up at 390 portrait', m.cols === 4, `${m.cols} columns`)
    await page.close()
}

{
    // THE LANDSCAPE-PHONE LEG — 844×390 touch (#12227). The band's landscape
    // leg arms here (coarse + landscape + ≤480h, PAD_BAND_QUERY): footer
    // 6..52, PADS pill 44..69. The cold column was 437px — the plate sat at
    // −23..413 with the title sliced at t=−14, buried under the chrome twice
    // over. The landscape-phone tier (grid 10-up = 2 rows, the decorative
    // reads out, the coach card folded to its explainer) brings the cold
    // column to 274 and the rich lobby — seeded with the #12206 recipe — to
    // 291, both inside the 318px box the pt-[72px] reserve leaves under the
    // band. The 900×480 desktop-ish tier keys nothing here and stays green.
    const page = await openGame(browser, { url: URL, hook: '__grindTest', viewport: { width: 844, height: 390 }, dsf: 1, touch: true })
    page.on('pageerror', (e) => errors.push(e.message))
    await page.waitForFunction(() => window.__grindTest && window.__grindTest.state, null, { timeout: 15000 })
    await page.waitForTimeout(600)
    const measureL = () => page.evaluate(() => {
        const rect = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height) } }
        const q = (s) => document.querySelector(s)
        const title = q('[data-q="attract-title"]')
        const plate = title && title.closest('.rounded-3xl')
        const grid = q('[data-q="stage-grid"]')
        return {
            vh: window.innerHeight,
            title: rect(title), plate: rect(plate),
            pads: rect(q('[data-nav="linkpads"]')),
            cols: grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 0,
            docOverflow: document.documentElement.scrollHeight - window.innerHeight,
        }
    })
    const cold = await measureL()
    r.check('the cold landscape plate clears the chrome chip stack (#12227: was −23..413)', cold.plate && cold.pads && cold.plate.t >= cold.pads.b + 1 && cold.plate.b <= cold.vh, cold.plate && cold.pads ? `plate ${cold.plate.t}..${cold.plate.b} of ${cold.vh}, pads bottom ${cold.pads.b}` : 'MISSING')
    r.check('the cold title is unclipped (was t=−14)', cold.title && cold.title.t >= 8, cold.title ? `top ${cold.title.t}` : 'MISSING')
    r.check('the cold grid is the 10-up landscape-phone tier', cold.cols === 10, `${cold.cols} columns`)
    r.check('nothing is clipped and unreachable (cold)', cold.docOverflow <= 0, `overflow ${cold.docOverflow}`)
    // seed the rich lobby (the #12206 leg's recipe) and re-measure
    await page.evaluate(() => {
        window.localStorage.setItem('grindcity.best.v1', JSON.stringify({ v: 1, seed: 1, log: Array(130).fill(3), score: 98765, letters: 3, won: true }))
        window.localStorage.setItem('grindcity.shop.v3', JSON.stringify({ v: 3, wallet: 12, socks: false, deck: 'plain', buyback: false, owned: { deck: [], helm: [], pad: [], skate: [] }, wear: { helm: 'cap', pad: 'none', skate: 'socks' } }))
    })
    await page.evaluate(() => window.__grindTest.start())
    await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
    await page.evaluate(() => { window.__game.step({}, 5) })
    await page.evaluate(() => window.__grindTest.forceSave())
    await page.reload()
    await page.waitForFunction(() => window.__grindTest && window.__grindTest.state, null, { timeout: 15000 })
    await page.waitForTimeout(600)
    const rich = await measureL()
    r.check('the rich landscape plate clears the chrome chip stack', rich.plate && rich.pads && rich.plate.t >= rich.pads.b + 1 && rich.plate.b <= rich.vh, rich.plate && rich.pads ? `plate ${rich.plate.t}..${rich.plate.b} of ${rich.vh}, pads bottom ${rich.pads.b}` : 'MISSING')
    r.check('the rich title is unclipped', rich.title && rich.title.t >= 8, rich.title ? `top ${rich.title.t}` : 'MISSING')
    r.check('the rich grid stays 10-up', rich.cols === 10, `${rich.cols} columns`)
    r.check('nothing is clipped and unreachable (rich)', rich.docOverflow <= 0, `overflow ${rich.docOverflow}`)
    await page.close()
}

r.check('zero page errors across all four legs', errors.length === 0, errors.join(' | '))
await browser.close()
clearTimeout(HARD)
r.exit()