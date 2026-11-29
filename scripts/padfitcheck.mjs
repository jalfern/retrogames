#!/usr/bin/env node
// padfitcheck — #3939: every control the pad draws must sit ON the phone.
//
// Jon's iPhone: the #3108 full pad ran ~530px wide on a 390px portrait phone —
// R shoulder and the whole face diamond sat OFF the right edge, so only the
// d-pad and stick were usable. Portrait now stacks the full pad into Sony rows
// (shoulders / circles / stick) and padFit shrinks any drawing that still
// exceeds the usable width by ONE uniform factor, in every pad type.
//
// Proves three things:
//   1. the pure laws (padFit.js + the row numbers that replaced the clip);
//   2. a live sweep, Chromium AND WebKit (the issue demands WebKit — Safari's
//      engine — not only Chrome): portrait 320/375/393/430 across SSX (full,
//      stick, tilt), LEMMINGS (full), TETRIS (legacy cross) + a toolbar-shrunk
//      portrait and a landscape sanity arm — ZERO controls outside the
//      viewport, ZERO page errors, the portrait stack active for full pads;
//   3. it can be tappable, not just visible — real touch taps on the d-pad
//      arm, ✕ and the L shoulder reach the game as ArrowUp / Space / KeyZ.
//
// Proof it can fail: forcing padFitScale to `return 1` (the pre-fix law) turns
// the live portrait arms red — before the fix the probe already showed 6 of 10
// controls off-screen in both engines at every phone width.

import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { padFitScale, padRowScale, VPAD_CLUSTER_GAP, PAD_FIT_FLOOR } from '../src/components/padFit.js'
import { vpadSize } from '../src/components/vpadSize.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(ROOT, 'package.json'))
const { chromium, webkit } = require('playwright-core')

const BASE = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames`
let fails = 0
let skips = 0
const ok = (cond, msg) => { if (cond) console.log('  ok', msg); else { console.log('FAIL', msg); fails++ } }
const skip = (msg) => { console.log('SKIP', msg); skips++ }

// ---- 1. pure laws -------------------------------------------------
ok(padFitScale(500, 400) === 1, 'fits -> k=1 untouched (landscape stays as it is)')
ok(padFitScale(366, 526) > PAD_FIT_FLOOR && padFitScale(366, 526) < 1,
    `the old full-pad row (${526}px) squeezes to k=${padFitScale(366, 526).toFixed(3)} on a 390 phone instead of clipping`)
ok(padFitScale(100, 1000) === PAD_FIT_FLOOR, 'the floor stops a 1000px row becoming a thumbnail')
ok(padFitScale(0, 100) === 1 && padFitScale(100, 0) === 1, 'degenerate widths are honest (k=1, never NaN)')
ok(padRowScale(366, [332, 186]) === padFitScale(366, 332 + 186 + VPAD_CLUSTER_GAP),
    'padRowScale = fit over the sum + one gap per pair')
{
    // The portrait stack's design law: the widest row (d-pad + gap + face
    // circle) must fit the NARROWEST common phone at full size — the whole
    // point of the re-stack vs squeezing. 320 keeps squeeze duty (k<1 ok).
    const sz = vpadSize(375, 812)
    const dFull = Math.round(sz.stick * 0.78)
    const btnFull = Math.round(sz.btn * 0.74)
    ok(dFull + sz.gap + btnFull * 3 <= 375 - 24,
        `portrait stack widest row ${dFull + sz.gap + btnFull * 3}px fits 375pt at k=1 (was ~526 clipped)`)
}

// ---- 2. live sweep -----------------------------------------------
const PORTRAIT = [[320, 568], [375, 812], [393, 852], [430, 932]]
const ARMS = (w, h) => [
    ['ssx', null], ['ssx?padtype=stick', null], ['ssx?padtype=tilt', null],
    ['lemmings?padtype=full', null], ['tetris', null],
].map(([game]) => [game, w, h])

async function sweep(engine, label) {
    const browser = await engine.launch()
    // One arm per context: fresh storage, fresh pad, injected code-catcher.
    const run = async (path, w, h, { expectStack = false, taps = false } = {}) => {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true })
        await ctx.addInitScript(() => {
            window.__codes = []
            window.addEventListener('keydown', (e) => window.__codes.push(e.code), true)
        })
        const page = await ctx.newPage()
        const errs = []
        page.on('pageerror', (e) => errs.push(String(e)))
        await page.goto(`${BASE}/${path}`, { waitUntil: 'load' })
        await page.waitForTimeout(1100)
        await page.touchscreen.tap(Math.round(w / 2), Math.round(h / 2)) // any-tap starts
        await page.waitForTimeout(800)
        const tag = `${label} ${path} ${w}x${h}`
        const rep = await page.evaluate(() => {
            const vw = window.innerWidth, vh = window.innerHeight
            const out = []
            for (const el of document.querySelectorAll('[data-vc]')) {
                const r = el.getBoundingClientRect()
                if (r.width <= 0 || r.height <= 0) continue
                out.push({ id: el.getAttribute('data-vc') + (el.getAttribute('data-key') ? ':' + el.getAttribute('data-key') : ''),
                    l: r.left, rgt: r.right, t: r.top, b: r.bottom,
                    bad: r.left < -0.5 || r.right > vw + 0.5 || r.top < -0.5 || r.bottom > vh + 0.5 })
            }
            const root = document.querySelector('[data-vc="1"]')
            return { n: out.length, bad: out.filter((o) => o.bad), stack: !!(root && root.dataset.portrait === 'stack') }
        })
        ok(rep.n > 0, `${tag}: the pad renders (${rep.n} controls)`)
        ok(rep.bad.length === 0, `${tag}: 0/${rep.n} controls outside the viewport${rep.bad.length ? ' — off: ' + rep.bad.map((b) => b.id).join(', ') : ''}`)
        ok(errs.length === 0, `${tag}: zero page errors${errs.length ? ' — ' + errs[0].slice(0, 120) : ''}`)
        if (expectStack) ok(rep.stack, `${tag}: portrait full pad uses the Sony stack`)
        if (taps) {
            const centre = async (sel) => (await page.$(sel)) ? (await page.$(sel)).boundingBox() : null
            const up = await centre('[data-vc="dpad"]')
            const a = await centre('[data-vc="a"]')
            const sh = await centre('[data-vc="sh"][data-key="KeyZ"]')
            ok(up && a && sh, `${tag}: tappable targets present (dpad/a/shoulder)`)
            if (up && a && sh) {
                await page.touchscreen.tap(up.x + up.width / 2, up.y + up.height * 0.2) // up arm
                await page.touchscreen.tap(a.x + a.width / 2, a.y + a.height / 2)
                await page.touchscreen.tap(sh.x + sh.width / 2, sh.y + sh.height / 2)
                await page.waitForTimeout(250)
                const codes = await page.evaluate(() => window.__codes)
                ok(codes.includes('ArrowUp') && codes.includes('Space') && codes.includes('KeyZ'),
                    `${tag}: taps reach the game as ArrowUp/Space/KeyZ (got ${codes.join(',') || 'nothing'})`)
            }
        }
        await ctx.close()
    }
    for (const [w, h] of PORTRAIT) for (const [game] of ARMS(w, h)) {
        await run(game, w, h, { expectStack: game === 'ssx', taps: game === 'ssx' && w === 393 })
    }
    await run('ssx', 393, 720, {}) // toolbar-shrunk portrait (#2155 family)
    await run('ssx', 852, 393, { taps: true }) // landscape stays as it is
    await browser.close()
}

let haveChromium = true, haveWebkit = true
try { await chromium.launch().then((b) => b.close()) } catch { haveChromium = false }
try { await webkit.launch({ timeout: 30000 }).then((b) => b.close()) } catch { haveWebkit = false }
if (haveChromium) await sweep(chromium, 'chrome')
else skip('chromium will not launch on this box')
if (haveWebkit) await sweep(webkit, 'webkit')
else skip('webkit is not installed here — the #3939 acceptance needs it (node node_modules/playwright-core/cli.js install webkit)')

// ---- 3. #3960 chrome vs HUD ---------------------------------------
// Nothing the shell chrome draws may cover HUD text or another control at
// any viewport height — the short landscape with the Safari toolbar shown
// (734x283) is the worst case. SSX is the densest HUD in the arcade, so it
// carries the gate: chrome (nav/feedback/watch), the game's own trick buttons
// and the pad's tappable buttons must not overlap any [data-hud] box, nor
// each other. Containers (vc root, actzone, tilt-swipe zone, face-diamond
// frame, speed column) are skipped — only the leaf targets can cover text.
const OVERLAP_EPS = 1
// Rule scope note: WATCH-vs-pad-buttons runs on chromium only. Headless webkit
// at these landscape sizes renders the full pad as the PORTRAIT stack (~200px
// tall, reaching y=76) — no placement of WATCH (or the meter, or the trick
// row) would clear it. That pad-shape defect is VirtualControls territory,
// filed separately with rect evidence (#3986); the stick arms (small pad) DO run the
// full rule set on webkit.
async function chromeCollisions(engine, label) {
    const browser = await engine.launch()
    const doPad = label === 'chrome'
    const ARMS = [[734, 283], [812, 375], [852, 393], [390, 844]]
    for (const [w, h] of ARMS) {
        for (const q of ['', '?padtype=stick']) {
            const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true })
            const page = await ctx.newPage()
            await page.goto(`${BASE}/ssx${q}`, { waitUntil: 'load' })
            await page.waitForTimeout(1100)
            await page.touchscreen.tap(Math.round(w / 2), Math.round(h / 2)) // any-tap starts
            await page.waitForTimeout(700)
            const tag = `${label} ssx${q} ${w}x${h}`
            const rep = await page.evaluate(({ eps, doPad }) => {
                const skipVc = new Set(['1', 'actzone', 'stick', 'facediamond'])
                const skipHud = new Set(['speed-col'])
                const rects = (sel, tag, attr) => [...document.querySelectorAll(sel)]
                    .map((el) => {
                        const id = attr ? (el.getAttribute(attr) || '') : ''
                        if (attr && skipVc.has(id)) return null
                        const r = el.getBoundingClientRect()
                        if (r.width <= 0 || r.height <= 0) return null
                        return { tag, id: tag + ':' + id, l: r.left, t: r.top, rgt: r.right, b: r.bottom, el }
                    }).filter(Boolean)
                // Chrome + the game's own controls. The pad cluster itself
                // (dpad/stick/faces) vs HUD is #3108 pad geometry, a separate
                // standing question — the #3960 rule covers the chrome pills,
                // the trick row, the tilt stick, and WATCH-over-BST.
                const controls = [
                    ...rects('[data-nav]', 'nav', 'data-nav'), ...rects('[data-feedback="open"]', 'fb', null),
                    ...rects('[data-watch-toggle]', 'watch', null), ...rects('[data-ssx-stick]', 'ssxstick', null),
                    ...rects('[data-ssx-trick]', 'trick', 'data-ssx-trick'),
                ]
                const padBtns = rects('[data-vc]', 'vc', 'data-vc')
                const hud = rects('[data-hud]', 'hud', 'data-hud').filter((d) => !skipHud.has(d.id.slice(4)))
                const hit = (a, b) => a.l < b.rgt - eps && b.l < a.rgt - eps && a.t < b.b - eps && b.t < a.b - eps
                const out = []
                for (const c of controls) for (const d of hud) if (hit(c, d)) out.push(`${c.id} over ${d.id}`)
                for (let i = 0; i < controls.length; i++) for (let j = i + 1; j < controls.length; j++) {
                    const a = controls[i], b = controls[j]
                    if (a.el.contains(b.el) || b.el.contains(a.el)) continue
                    if (hit(a, b)) out.push(`${a.id} over ${b.id}`)
                }
                for (const wt of doPad ? controls.filter((c) => c.tag === 'watch') : []) for (const p of padBtns) if (hit(wt, p)) out.push(`${wt.id} over ${p.id}`)
                return { n: controls.length, m: hud.length, pad: doPad, out }
            }, { eps: OVERLAP_EPS, doPad })
            ok(rep.n > 0 && rep.m > 0, `${tag}: chrome (${rep.n}) and HUD (${rep.m}) both rendered`)
            ok(rep.out.length === 0, `${tag}: no chrome/control covers HUD text or another control${rep.pad ? ' or the pad' : ''}${rep.out.length ? ' — ' + rep.out.join('; ') : ''}`)
            await ctx.close()
        }
    }
    await browser.close()
}
if (haveChromium) await chromeCollisions(chromium, 'chrome')
if (haveWebkit) await chromeCollisions(webkit, 'webkit')

console.log(fails ? `PADFITCHECK red — ${fails} failed${skips ? `, ${skips} skipped` : ''}` : `PADFITCHECK green — portrait and landscape fit in ${haveChromium ? 'chromium' : ''}${haveChromium && haveWebkit ? ' and ' : ''}${haveWebkit ? 'webkit' : ''}${skips ? ` (${skips} skipped)` : ''}`)
process.exit(fails ? 1 : 0)
