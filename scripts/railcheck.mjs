// RAILCHECK — #5160: the SideRails must never cover playfield or HUD.
//
// GameChrome's woodgrain boards (#4688) sit at z-[45] ON TOP of viewport-sized
// game content: a full-bleed title lost its outer wall columns and an edge-pinned
// HUD landed on the wood. The shell fix publishes the painted width as
// `--rail-w` (124px while the boards show, 0px elsewhere; default 0px in
// index.css) and Boulder Dash — the poster child, a `fixed inset-0` stage that
// escapes ancestor padding — insets its root against it.
//
// This gate proves the whole chain, statically AND in a live browser:
//   STATIC  — the publication exists and stays honest (layout effect + cleanup,
//             :root default, dash root pins var(--rail-w), the #4822 rails.js
//             mirrors still agree with GameChrome's numbers).
//   LIVE    — at 1280×720 on /boulder-dash: boards are up, `--rail-w` resolves
//             to exactly their width, the canvas and the level-name strip sit
//             entirely between them — and the game still plays (attract → play
//             on Space, the sim ticks). Below the breakpoint and on a non-game
//             route the var answers 0px and NO board exists: phones and content
//             pages keep the byte-identical edge-free frame.
//
//   npm run dev  (any port; DEV_PORT tells the harness)
//   npm run railcheck
import { readFileSync } from 'node:fs'
import { launchChrome } from './lib/chromeboot.mjs'

const BASE = process.env.RAILCHECK_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames`
const RAIL = 124
const MQ = 1200

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`)

const here = new URL('.', import.meta.url)
const src = (p) => readFileSync(new URL(p, here), 'utf8')

// ------------------------------------------------------------ static (mirror law) ----
section('STATIC — the shell publishes the width it paints')
{
    const chrome = src('../src/components/GameChrome.jsx')
    const cw = +(/const RAIL_W = (\d+)/.exec(chrome) || [])[1]
    const cmq = +(/const RAIL_MQ = '\(min-width: (\d+)px\)\'/.exec(chrome) || [])[1]
    ok(cw === RAIL && cmq === MQ, `GameChrome rails are ${cw}px at ≥${cmq}px (expected ${RAIL} at ≥${MQ})`)
    ok(/setProperty\('--rail-w', wide \? `\$\{RAIL_W\}px` : '0px'\)/.test(chrome),
        "#5160: SideRails must publish --rail-w as RAIL_W px while wide and EXPLICIT 0px when not (a bare delete below the breakpoint lets a stale 124px leak across the line)")
    ok(/removeProperty\('--rail-w'\)/.test(chrome),
        '#5160: publish effect must clean up (leaving --rail-w set after leaving a game route insets the next surface for nothing)')
    ok(/useLayoutEffect\(/.test(chrome),
        '#5160: publication must be a useLayoutEffect — a passive effect runs AFTER game siblings measure their containers, so a JS-fit canvas bakes the full viewport width')

    const css = src('../src/index.css')
    ok(/--rail-w: 0px;/.test(css),
        '#5160: :root must carry a 0px default so non-game surfaces answer 0px with nothing published')

    const dash = src('../src/games/BoulderDash/index.jsx')
    ok(/fixed inset-0[^>]*left: 'var\(--rail-w, 0px\)'/.test(dash) && /right: 'var\(--rail-w, 0px\)'/.test(dash),
        '#5160: Boulder Dash stage is fixed inset-0 (escapes ancestor padding) — its root must pin left/right to var(--rail-w) or the rails eat the wall columns again')

    // #4822 law, re-read: the per-game mirrors of the rail numbers must still
    // match GameChrome. If chrome moves its boards, every mirror goes RED here.
    for (const g of ['Excitebike', 'MissileBattle']) {
        const r = src(`../src/games/${g}/rails.js`)
        const rw = +(/export const RAIL_W = (\d+)/.exec(r) || [])[1]
        const rmq = +(/export const RAIL_MQ_W = (\d+)/.exec(r) || [])[1]
        ok(rw === cw && rmq === cmq,
            `#4822: ${g}/rails.js mirrors ${rw}px@${rmq}px but GameChrome paints ${cw}px@${cmq}px — the pad clears the wrong void`)
    }
}

// ------------------------------------------------------------ live (browser) ----
const pageErrors = []
const viewportOf = (w, h) => ({ width: w, height: h, deviceScaleFactor: 1 })

async function probe(page) {
    return page.evaluate(() => {
        const cs = getComputedStyle(document.documentElement)
        const rails = [...document.querySelectorAll('[data-chrome="side-rail"]')].map((el) => {
            const r = el.getBoundingClientRect()
            return { left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width) }
        })
        const cv = document.querySelector('canvas')
        const cr = cv && cv.getBoundingClientRect()
        // the dash stage root (root fixed div > stage > canvas): THIS is the
        // box the rails used to cover — the canvas itself aspect-fits inside it.
        const rootEl = cv && cv.parentElement && cv.parentElement.parentElement
        const rr = rootEl && rootEl.getBoundingClientRect()
        const lvl = document.getElementById('dash-lvl')
        const lr = lvl && lvl.getBoundingClientRect()
        return {
            railVar: (cs.getPropertyValue('--rail-w') || '').trim(),
            rails,
            canvas: cr && { left: Math.round(cr.left), right: Math.round(cr.right), w: Math.round(cr.width) },
            root: rr && { left: Math.round(rr.left), right: Math.round(rr.right), w: Math.round(rr.width) },
            hudLeft: lr ? Math.round(lr.left) : null,
        }
    })
}

section(`LIVE — ${BASE} (needs npm run dev${process.env.DEV_PORT ? ` on :${process.env.DEV_PORT}` : ''})`)
const browser = await launchChrome({ quiet: true })
try {
    const page = await browser.newPage({ viewport: viewportOf(1280, 720) })
    page.on('pageerror', (e) => pageErrors.push(`pageerror: ${e.message}`))
    page.on('console', (m) => { if (m.type() === 'error') pageErrors.push(`console: ${m.text()}`) })

    // 1. wide game route — boards up, dash fully between them
    await page.goto(`${BASE}/boulder-dash`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-chrome="side-rail"]', { timeout: 8000 })
    let p = await probe(page)
    ok(p.railVar === `${RAIL}px`, `1280px: --rail-w resolves to ${RAIL}px (got "${p.railVar}")`)
    ok(p.rails.length === 2 && p.rails.every((r) => r.w === RAIL),
        `1280px: two boards of ${RAIL}px (got ${JSON.stringify(p.rails)})`)
    ok(p.canvas && p.canvas.left >= RAIL - 1 && p.canvas.right <= 1280 - RAIL + 1,
        `#5160: 1280px: canvas must sit fully between the boards — got [${p.canvas?.left}, ${p.canvas?.right}] of [${RAIL}, ${1280 - RAIL}]`)
    ok(p.root && Math.abs(p.root.left - RAIL) <= 1 && Math.abs(p.root.right - (1280 - RAIL)) <= 1,
        `#5160: 1280px: the dash root spans exactly the gap between the rails — got [${p.root?.left}, ${p.root?.right}]`)
    ok(p.hudLeft !== null && p.hudLeft >= RAIL - 1,
        `#5160: 1280px: the level-name strip must clear the left board — "FIRST CUT" shipped as "IRST CUT" (got left=${p.hudLeft})`)

    // 2. it still plays: attract → play → sim ticks
    await page.keyboard.press('Space')
    await page.waitForFunction(() => window.__dashTest?.probe().screen === 'play', null, { timeout: 8000 })
        .catch(() => {})
    let playing = await page.evaluate(() => window.__dashTest?.probe()?.screen)
    ok(playing === 'play', `1280px: Space from attract enters play (screen=${playing})`)
    {
        const t1 = await page.evaluate(() => window.__dashTest?.probe()?.tick ?? -1)
        await page.waitForTimeout(400)
        const t2 = await page.evaluate(() => window.__dashTest?.probe()?.tick ?? -1)
        ok(t2 > t1 && t1 >= 0, `1280px: the sim runs after the inset (tick ${t1} -> ${t2})`)
    }

    // 3. below the breakpoint — edge-free frame, byte-identical to phones
    await page.setViewportSize(viewportOf(1100, 720))
    await page.waitForTimeout(250)
    p = await probe(page)
    ok(p.railVar === '0px', `1100px: --rail-w drops to 0px (got "${p.railVar}")`)
    ok(p.rails.length === 0, `1100px: no boards below the breakpoint (got ${p.rails.length})`)
    ok(p.canvas && p.root && p.root.left <= 2 && p.root.right >= 1100 - 2,
        `1100px: the root keeps the full-bleed frame on phones (got root [${p.root?.left}, ${p.root?.right}])`)

    // 4. back to wide — boards AND the dash inset return together
    await page.setViewportSize(viewportOf(1280, 720))
    await page.waitForTimeout(250)
    p = await probe(page)
    ok(p.railVar === `${RAIL}px` && p.root && p.root.left >= RAIL - 1,
        `re-widening: --rail-w=${p.railVar}, root left=${p.root?.left} (expected ${RAIL}px boards back and the dash inset with them)`)

    // 5. non-game route — nothing publishes, nothing covers
    await page.goto(`${BASE}/games`, { waitUntil: 'networkidle' })
    p = await probe(page)
    ok(p.railVar === '0px' && p.rails.length === 0,
        `/games at 1280px: --rail-w="${p.railVar}", boards=${p.rails.length} — content pages must see neither`)
} finally {
    try { await browser.close() } catch { /* gone */ }
}

ok(pageErrors.length === 0, `zero page/console errors (${pageErrors.slice(0, 3).join(' | ') || 'clean'})`)

console.log(`\nRAILCHECK ${fails.length ? 'FAIL' : 'ok'} — ${pass}/${pass + fails.length}`)
for (const f of fails) console.log(`  \x1b[31m✗\x1b[0m ${f}`)
process.exit(fails.length ? 1 : 0)
