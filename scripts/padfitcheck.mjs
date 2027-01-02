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
//   plus (#3986): the landscape full pad's visual footprint fits a height
//   budget — the same padFitScale law shape applied to the viewport's
//   height, never below the thumb floor, with a live sweep at 734x283 and
//   812x375 in BOTH engines asserting zero off-viewport leaves, zero page
//   errors and a footprint within the budget (ring/origin tolerance).
//
//   plus (#7778): the portrait stack gets the same height leg at its own
//   smaller budget (VPAD_STACK_HEIGHT_BUDGET — the stack is tall, not wide,
//   and its width leg cannot cap it), and SSX's trick meter leaves the
//   bottom band for below the WATCH pill on touch portrait. Live sweep at
//   390x844 and 375x667 in BOTH engines: stack active, leaves on-screen,
//   footprint within budget, meter fully above the pad band.
//
// Proof it can fail: forcing padFitScale to `return 1` (the pre-fix law) turns
// the live portrait arms red — before the fix the probe already showed 6 of 10
// controls off-screen in both engines at every phone width.

import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { padFitScale, padRowScale, VPAD_CLUSTER_GAP, PAD_FIT_FLOOR, VPAD_FULL_HEIGHT_BUDGET, VPAD_STACK_HEIGHT_BUDGET, sideBandRelease, VPAD_SIDE_GAP_MIN } from '../src/components/padFit.js'
import { vpadSize } from '../src/components/vpadSize.js'
import { quietBrowser } from './lib/quietbrowser.mjs'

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
// #10073 — the landscape side-band release: a real dead centre (a quarter of
// the usable width between the edge clusters) releases --vcpad-h to 0; an
// overflowed row or a near-touching full pad keeps the band.
// Proof it can fail: forcing sideBandRelease to `return true` (the no-guard
// law) turns the overflowed-row and full-pad pins red.
ok(sideBandRelease(410, 820) === true, 'DD landscape 844x390: a 410px dead centre releases the band (#10073)')
ok(sideBandRelease(0, 456) === false, 'an overflowed row spanning the bar keeps the band (#8775)')
ok(sideBandRelease(83, 643) === false, 'a near-touching full-pad pair keeps the band (#3986)')
ok(sideBandRelease(643 * VPAD_SIDE_GAP_MIN, 643) === true, 'the line is a quarter of the usable width — the boundary releases')
ok(sideBandRelease(200, 0) === false && sideBandRelease(200, -1) === false, 'degenerate widths are honest (never release, never NaN)')
{
    // #3986 landscape height leg: the same law shape as the width fit — the
    // budget is a fraction of the viewport, the natural a 199px row (the
    // stack-free landscape pad), floored the same way. Portrait and every
    // other pad type keep the width law untouched.
    const budget = VPAD_FULL_HEIGHT_BUDGET * 283
    const kHeight = padFitScale(budget, 199)
    ok(kHeight > PAD_FIT_FLOOR && kHeight < 1,
        `the #3986 landscape height leg squeezes a 199px row to k=${kHeight.toFixed(3)} at 734x283 (budget ${budget.toFixed(0)}px)`)
    ok(padFitScale(0, 199) === 1 && padFitScale(budget, 0) === 1, '#3986 height leg stays degeneracy-honest (k=1, never NaN)')
}
{
    // #7778 portrait stack height leg: the Sony stack measured 379px tall on
    // the 390x844 phone the issue was shot on — 45% of the viewport, covering
    // the rider and half the trick meter — and its width leg can never cap a
    // tall stack (the stretched shoulders row masks the overflow). The same
    // law shape fits it to a third of the viewport: budget 278.5px, k≈0.735.
    const budget = VPAD_STACK_HEIGHT_BUDGET * 844
    const kStack = padFitScale(budget, 379)
    ok(kStack > PAD_FIT_FLOOR && kStack < 1,
        `the #7778 stack height leg squeezes the measured 379px stack to k=${kStack.toFixed(3)} at 390x844 (budget ${budget.toFixed(0)}px)`)
    ok(padFitScale(0, 379) === 1 && padFitScale(budget, 0) === 1, '#7778 stack leg stays degeneracy-honest (k=1, never NaN)')
}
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
    ['ssx?touchpad=1', null], ['ssx?padtype=stick&touchpad=1', null], ['ssx?padtype=tilt&touchpad=1', null],
    ['lemmings?padtype=full', null], ['tetris', null],
].map(([game]) => [game, w, h])

// #7792: Chromium launches muted (SHOT_AUDIO=1 opts back in). WebKit has no such flag, so every browser is also
// wrapped in quietBrowser(), which mutes at page level.
const launchOpts = (engine) => (engine === chromium && process.env.SHOT_AUDIO !== '1' ? { args: ['--mute-audio'] } : {})

// #8002 item 4 + #8790: any-tap opens CHARACTER SELECT; Space confirms the
// pick and drops into the hill. A trusted keydown HIDES the touch pad by
// design ("hide on real keyboard input" — VirtualControls step 5) and a
// touchstart re-shows it. A real phone never sees a keydown, so the check
// simulates that: confirm, then re-show what the keypress hid.
const startRide = async (page) => {
    await page.waitForTimeout(150)
    await page.keyboard.press('Space')
    await page.evaluate(() => window.dispatchEvent(new Event('touchstart')))
}

async function sweep(engine, label) {
    const browser = quietBrowser(await engine.launch(launchOpts(engine)))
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
        // #8002 item 4 + #8790: ssx needs the Space confirm past select —
        // without it every ssx leg measured the select screen (0 controls).
        if (path.startsWith('ssx')) await startRide(page)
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
    await run('ssx?touchpad=1', 393, 720, {}) // toolbar-shrunk portrait (#2155 family)
    await run('ssx?touchpad=1', 852, 393, { taps: true }) // landscape stays as it is
    await browser.close()
}

// ---- 2a. #3986 landscape height-budget arm ------------------------------
// The #3986 landscape full pad must fit a height budget: its two side
// clusters draw one ~199px-tall row over whatever sits above it. This arm
// probes the real rendered pad at the two heights the issue names —
// 734x283 (worst case) and 812x375 — and asserts the honest visuals: the
// pad is the landscape full pad (not the portrait stack), every leaf sits
// on the screen, zero page errors, and the pad span fits the height budget
// (chrome excluded — #7019; named tolerance: the face-grid buttons overshoot
// the layout box by up to ~6px because the kid's transform origin is its own
// bottom corner).
const LANDSCAPE_HEIGHTS = [[734, 283], [812, 375]]
// Ring/origin tolerance on top of the budget. The face-grid buttons' own
// ring stroke and the kid's transform origin (its bottom corner) push the
// a:Space bottom edge ~5.7px below the laid-out kid box — measured identically
// in both engines (193.2px against 187.5px at 812x375; 145.8px against 141.5px
// at 734x283). Tolerance is honest, not a hide: the budget is a heuristic,
// not a pixel contract.
//
// #7019: the span is the PAD's footprint, so chrome is out of it — the
// type-cycle chip anchors above the bar (and since #7019, docks in the top
// band on short landscape), and counting it made the span measure "everything
// from chip to pad bottom" (226.8px at 734x283 on main — already over the
// budget before #7019 landed). The budget's law is the pad row; chrome has
// its own arm below (#3960) and stays in the in-viewport check here.
const VISUAL_TOLERANCE = 8

async function landscapePadFit(engine, label) {
    const browser = quietBrowser(await engine.launch(launchOpts(engine)))
    for (const [w, h] of LANDSCAPE_HEIGHTS) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true })
        const page = await ctx.newPage()
        const errs = []
        page.on('pageerror', (e) => errs.push(String(e)))
        await page.goto(`${BASE}/ssx?touchpad=1`, { waitUntil: 'load' })
        await page.waitForTimeout(1100)
        await page.touchscreen.tap(Math.round(w / 2), Math.round(h / 2)) // any-tap starts -> select
        await startRide(page)
        await page.waitForTimeout(800)
        const tag = `${label} ssx ${w}x${h} (#3986)`
        const rep = await page.evaluate(({ budget }) => {
            const root = document.querySelector('[data-vc="1"]')
            const vw = window.innerWidth, vh = window.innerHeight
            const leaves = [...document.querySelectorAll('[data-vc]')]
                .filter((el) => el.getAttribute('data-vc') !== '1') // the root is not a leaf
                .map((el) => ({ id: el.getAttribute('data-vc') + (el.getAttribute('data-key') ? ':' + el.getAttribute('data-key') : ''), r: el.getBoundingClientRect() }))
                .filter((l) => l.r.width > 0 && l.r.height > 0)
            const bad = leaves.filter(({ r }) => r.left < -0.5 || r.right > vw + 0.5 || r.top < -0.5 || r.bottom > vh + 0.5)
            const pad = leaves.filter((l) => l.id !== 'typecycle') // #7019: chrome is not pad footprint
            return {
                full: !!(root && root.dataset.full === '1'), stack: !!(root && root.dataset.portrait === 'stack'),
                n: leaves.length, bad, span: pad.length ? Math.max(...pad.map((l) => l.r.bottom)) - Math.min(...pad.map((l) => l.r.top)) : 0,
                budget: vh * budget,
            }
        }, { budget: VPAD_FULL_HEIGHT_BUDGET })
        ok(rep.full && !rep.stack, `${tag}: the landscape pad is the full landscape pad (not the portrait stack)`)
        ok(rep.n > 0, `${tag}: the pad renders (${rep.n} leaves)`)
        ok(rep.bad.length === 0, `${tag}: 0/${rep.n} leaves outside the viewport${rep.bad.length ? ' — off: ' + rep.bad.map((b) => b.id).join(', ') : ''}`)
        ok(rep.span <= rep.budget + VISUAL_TOLERANCE,
            `${tag}: visual footprint ${rep.span.toFixed(0)}px fits the 50% height budget (${rep.budget.toFixed(0)}px) + ${VISUAL_TOLERANCE}px ring tolerance${rep.span > rep.budget + VISUAL_TOLERANCE ? ' — over' : ''}`)
        ok(errs.length === 0, `${tag}: zero page errors${errs.length ? ' — ' + errs[0].slice(0, 120) : ''}`)
        await ctx.close()
    }
    await browser.close()
}

// ---- 2a'. #7778 portrait stack height-budget arm --------------------------
// The portrait stack is TALL, not wide — the width leg cannot cap it, and
// un-capped it measured 45% of a 390x844 viewport: the d-pad circle ON the
// rider, the stick ring over the trick meter's left half. The #7778 fix gives
// the stack the #3986 law shape at its own smaller budget
// (VPAD_STACK_HEIGHT_BUDGET) and moves the trick meter out of the bottom band
// (the pad owns it there) to below the WATCH pill. This arm probes the two
// phones the issue names — 390x844 (shot size) and 375x667 (small-phone leg)
// — in BOTH engines: stack active, every leaf on-screen, footprint within the
// budget (+ ring/origin tolerance), and the trick meter's rect FULLY ABOVE
// the pad band — a meter under the stick ring is exactly the regression.
const PORTRAIT_HEIGHTS = [[390, 844], [375, 667]]

async function portraitStackFit(engine, label) {
    const browser = quietBrowser(await engine.launch(launchOpts(engine)))
    for (const [w, h] of PORTRAIT_HEIGHTS) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true })
        const page = await ctx.newPage()
        const errs = []
        page.on('pageerror', (e) => errs.push(String(e)))
        await page.goto(`${BASE}/ssx?touchpad=1`, { waitUntil: 'load' })
        await page.waitForTimeout(1100)
        await page.touchscreen.tap(Math.round(w / 2), Math.round(h / 2)) // any-tap starts -> select
        await startRide(page)
        await page.waitForTimeout(800)
        const tag = `${label} ssx ${w}x${h} (#7778)`
        const rep = await page.evaluate(({ budget }) => {
            const root = document.querySelector('[data-vc="1"]')
            const vw = window.innerWidth, vh = window.innerHeight
            const leaves = [...document.querySelectorAll('[data-vc]')]
                .filter((el) => el.getAttribute('data-vc') !== '1') // the root is not a leaf
                .map((el) => ({ id: el.getAttribute('data-vc') + (el.getAttribute('data-key') ? ':' + el.getAttribute('data-key') : ''), r: el.getBoundingClientRect() }))
                .filter((l) => l.r.width > 0 && l.r.height > 0)
            const bad = leaves.filter(({ r }) => r.left < -0.5 || r.right > vw + 0.5 || r.top < -0.5 || r.bottom > vh + 0.5)
            const pad = leaves.filter((l) => l.id !== 'typecycle') // #7019: chrome is not pad footprint
            const meter = document.querySelector('[data-hud="meter"]')
            const mr = meter && meter.getBoundingClientRect()
            return {
                stack: !!(root && root.dataset.portrait === 'stack'),
                n: leaves.length, bad,
                span: pad.length ? Math.max(...pad.map((l) => l.r.bottom)) - Math.min(...pad.map((l) => l.r.top)) : 0,
                padTop: pad.length ? Math.min(...pad.map((l) => l.r.top)) : vh,
                budget: vh * budget,
                meter: mr && mr.width > 0 ? { t: mr.top, b: mr.bottom } : null,
            }
        }, { budget: VPAD_STACK_HEIGHT_BUDGET })
        ok(rep.stack, `${tag}: the portrait full pad uses the height-budgeted stack`)
        ok(rep.n > 0, `${tag}: the pad renders (${rep.n} leaves)`)
        ok(rep.bad.length === 0, `${tag}: 0/${rep.n} leaves outside the viewport${rep.bad.length ? ' — off: ' + rep.bad.map((b) => b.id).join(', ') : ''}`)
        ok(rep.span <= rep.budget + VISUAL_TOLERANCE,
            `${tag}: stack footprint ${rep.span.toFixed(0)}px fits the ${Math.round(VPAD_STACK_HEIGHT_BUDGET * 100)}% height budget (${rep.budget.toFixed(0)}px) + ${VISUAL_TOLERANCE}px tolerance${rep.span > rep.budget + VISUAL_TOLERANCE ? ' — over' : ''}`)
        ok(rep.meter && rep.meter.b <= rep.padTop,
            `${tag}: trick meter${rep.meter ? ` (${rep.meter.t.toFixed(0)}–${rep.meter.b.toFixed(0)}px)` : ' MISSING'} sits fully above the pad band (top ${rep.padTop.toFixed(0)}px)${rep.meter && rep.meter.b > rep.padTop ? ' — the meter is under the stick ring' : ''}`)
        ok(errs.length === 0, `${tag}: zero page errors${errs.length ? ' — ' + errs[0].slice(0, 120) : ''}`)
        await ctx.close()
    }
    await browser.close()
}

// ---- 2b. #7040 footer-yield arm ---------------------------------------
// At 480x320-class landscape (width 480 matches padBand's max-width, coarse
// pointer) the #7019 dock law parks the type chip in the TOP chrome band —
// the band the JALFERN.COM footer owns on padBand phones (#885). The footer
// yields (footerYields, padFit): opacity 0 while the chip rides the band,
// and the chip stays clickable. The control proves the yield is gated on
// padBand, not on docking: at 812x375 the chip docks in the top band too,
// but the footer owns the BOTTOM band there and keeps its mark. #11499
// widened the band query (PAD_BAND_QUERY, padFit) to coarse-pointer
// landscape phones, so a touch 812x375 IS padBand now — the control rides
// the same geometry with a FINE pointer (desktop-class window), which the
// widened law leaves on the bottom anchor. The pad still renders: SSX's
// ?touchpad=1 forces TOUCH_PAD regardless of the context's touch flag.
async function footerYield(engine, label) {
    const browser = quietBrowser(await engine.launch(launchOpts(engine)))
    const probe = async ([w, h], expectsYield, hasTouch = true) => {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch })
        const page = await ctx.newPage()
        const errs = []
        page.on('pageerror', (e) => errs.push(String(e)))
        await page.goto(`${BASE}/ssx?touchpad=1`, { waitUntil: 'load' })
        await page.waitForTimeout(1100)
        if (hasTouch) await page.touchscreen.tap(Math.round(w / 2), Math.round(h / 2)) // any-tap starts -> select
        else await page.keyboard.press('Space') // fine-pointer control: any-key starts -> select
        await startRide(page)
        await page.waitForTimeout(900) // the footer's 500ms opacity transition settles
        const tag = `${label} ssx ${w}x${h} (#7040)`
        const rep = await page.evaluate(() => {
            const chip = document.querySelector('[data-vc="typecycle"]')
            const foot = document.querySelector('[data-footer]')
            const cr = chip && chip.getBoundingClientRect()
            const fr = foot && foot.getBoundingClientRect()
            let chipHit = false
            if (cr && cr.width > 0) {
                const el = document.elementFromPoint(cr.left + cr.width / 2, cr.top + cr.height / 2)
                chipHit = !!(el && (el === chip || chip.contains(el)))
            }
            return {
                chip: !!chip, chipTop: cr ? cr.top : -1, chipHit,
                foot: !!foot, footTop: fr ? fr.top : -1,
                footOpacity: foot ? parseFloat(getComputedStyle(foot).opacity) : -1,
                vh: window.innerHeight,
            }
        })
        ok(rep.chip && rep.chipTop < 60, `${tag}: the chip is docked in the top band (top ${rep.chipTop.toFixed(0)}px)`)
        ok(rep.foot, `${tag}: the footer renders`)
        if (expectsYield) {
            ok(rep.footTop < 60, `${tag}: the footer owns the top band on this padBand phone (top ${rep.footTop.toFixed(0)}px)`)
            ok(rep.footOpacity === 0, `${tag}: the footer YIELDS the band to the docked chip (opacity ${rep.footOpacity})`)
        } else {
            ok(rep.footOpacity === 0.4, `${tag}: desktop footer keeps its mark while the chip docks up top (opacity ${rep.footOpacity})`)
            ok(rep.footTop > rep.vh / 2, `${tag}: the desktop footer owns the BOTTOM band (top ${rep.footTop.toFixed(0)}px of ${rep.vh})`)
        }
        ok(rep.chipHit, `${tag}: the docked chip is still clickable`)
        ok(errs.length === 0, `${tag}: zero page errors${errs.length ? ' — ' + errs[0].slice(0, 120) : ''}`)
        await ctx.close()
    }
    await probe([480, 320], true)  // the collision viewport: padBand + docked chip
    await probe([812, 375], false, false) // the control: fine pointer — docked chip, bottom footer (#11499)
    await browser.close()
}

let haveChromium = true, haveWebkit = true
try { await chromium.launch(launchOpts(chromium)).then((b) => b.close()) } catch { haveChromium = false }
try { const b = quietBrowser(await webkit.launch({ timeout: 30000 })); await b.close() } catch { haveWebkit = false }
if (haveChromium) await sweep(chromium, 'chrome')
else skip('chromium will not launch on this box')
if (haveWebkit) await sweep(webkit, 'webkit')
else skip('webkit is not installed here — the #3939 acceptance needs it (node node_modules/playwright-core/cli.js install webkit)')
if (haveChromium) await landscapePadFit(chromium, 'chrome')
else skip('chromium will not launch on this box')
if (haveWebkit) await landscapePadFit(webkit, 'webkit')
else skip('webkit is not installed here — the #3986 height budget needs it')
if (haveChromium) await portraitStackFit(chromium, 'chrome')
else skip('chromium will not launch on this box')
if (haveWebkit) await portraitStackFit(webkit, 'webkit')
else skip('webkit is not installed here — the #7778 stack height budget needs it')
if (haveChromium) await footerYield(chromium, 'chrome')
else skip('chromium will not launch on this box')
if (haveWebkit) await footerYield(webkit, 'webkit')
else skip('webkit is not installed here — the #7040 footer yield needs it')

// ---- 3. #3960 chrome vs HUD ---------------------------------------
// Nothing the shell chrome draws may cover HUD text or another control at
// any viewport height — the short landscape with the Safari toolbar shown
// (734x283) is the worst case. SSX is the densest HUD in the arcade, so it
// carries the gate: chrome (nav/feedback/watch), the game's own trick buttons
// and the pad's tappable buttons must not overlap any [data-hud] box, nor
// each other. Containers (vc root, actzone, tilt-swipe zone, face-diamond
// frame, speed column) are skipped — only the leaf targets can cover text.
const OVERLAP_EPS = 1
// Note: at these landscape sizes BOTH engines draw the full pad portrait-stacked
// (shoulders/dpad/stick left, faces right) — measured, not assumed. The pad
// cluster covering the HUD tiles themselves is VirtualControls territory, filed
// as #3986; this section proves chrome/tricks/stick/WATCH clear the HUD and the
// pad's leaf buttons around that stack.
async function chromeCollisions(engine, label) {
    const browser = quietBrowser(await engine.launch(launchOpts(engine)))
    const doPad = true
    const ARMS = [[734, 283], [812, 375], [852, 393], [390, 844]]
    for (const [w, h] of ARMS) {
        for (const q of ['', '?padtype=stick']) {
            const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true })
            const page = await ctx.newPage()
            await page.goto(`${BASE}/ssx${q ? q + '&' : '?'}touchpad=1`, { waitUntil: 'load' })
            await page.waitForTimeout(1100)
            await page.touchscreen.tap(Math.round(w / 2), Math.round(h / 2)) // any-tap starts -> select
            await startRide(page)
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

// ---- 3a. #13345 stick-arm meter clearance --------------------------------
// The stick arm's pad band (--vcpad-h) top IS the stick ring's own top (the
// publisher's fixed-sibling scan counts the ring), and the meter's portrait
// top anchor parked it 4px BELOW that line — the ring painted over the
// meter's left half at every portrait size; the 390x844 stick legs were red
// on chrome + webkit. The fix bottom-anchors the meter on the published band;
// this arm proves it on the two phones the issue names, both engines: the
// meter rect sits FULLY above the ring, and the ring keeps #894's size law.
const STICK_METER_SIZES = [[390, 844], [375, 667]]

async function stickMeterClear(engine, label) {
    const browser = quietBrowser(await engine.launch(launchOpts(engine)))
    for (const [w, h] of STICK_METER_SIZES) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true })
        const page = await ctx.newPage()
        const errs = []
        page.on('pageerror', (e) => errs.push(String(e)))
        await page.goto(`${BASE}/ssx?padtype=stick&touchpad=1`, { waitUntil: 'load' })
        await page.waitForTimeout(1100)
        await page.touchscreen.tap(Math.round(w / 2), Math.round(h / 2)) // any-tap starts -> select
        await startRide(page)
        await page.waitForTimeout(800)
        const tag = `${label} ssx?padtype=stick ${w}x${h} (#13345)`
        const rep = await page.evaluate(() => {
            const meter = document.querySelector('[data-hud="meter"]')
            const stick = document.querySelector('[data-ssx-stick]')
            const mr = meter && meter.getBoundingClientRect()
            const sr = stick && stick.getBoundingClientRect()
            return {
                meter: mr && mr.width > 0 ? { t: mr.top, b: mr.bottom } : null,
                stick: sr && sr.width > 0 ? { t: sr.top, w: sr.width } : null,
            }
        })
        ok(rep.stick && rep.stick.w >= 110,
            `${tag}: the stick ring mounts (>=110px, #894)${rep.stick ? ` (${rep.stick.w.toFixed(0)}px)` : ' MISSING'}`)
        ok(rep.meter && rep.stick && rep.meter.b <= rep.stick.t + OVERLAP_EPS,
            `${tag}: trick meter${rep.meter ? ` (${rep.meter.t.toFixed(0)}–${rep.meter.b.toFixed(0)}px)` : ' MISSING'} sits fully above the stick ring (top ${rep.stick ? rep.stick.t.toFixed(0) : '?'}px)${rep.meter && rep.stick && rep.meter.b > rep.stick.t + OVERLAP_EPS ? ' — the ring paints over the meter' : ''}`)
        ok(errs.length === 0, `${tag}: zero page errors${errs.length ? ' — ' + errs[0].slice(0, 120) : ''}`)
        await ctx.close()
    }
    await browser.close()
}
if (haveChromium) await stickMeterClear(chromium, 'chrome')
if (haveWebkit) await stickMeterClear(webkit, 'webkit')

// ---- 4. #8543 coach-card fit ------------------------------------------
// The warmup lesson card is [data-hud] furniture: at phone landscape the
// compact top band is a three-chip row plus the pop/air rows, and the card's
// old 15% slot painted the banner and the SCORE/mode chips at 844x390. The
// card's 4.2s window is sim-timed, so this leg POLLS until the card is
// actually visible with text, then asserts the visible card clears every
// top-band chip — landscape 844x390 (the reported repro) and portrait
// 390x844 (the slot that was already clean must stay clean).
async function coachFit(engine, label) {
    const browser = quietBrowser(await engine.launch(launchOpts(engine)))
    for (const [w, h] of [[844, 390], [390, 844]]) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true })
        const page = await ctx.newPage()
        const errs = []
        page.on('pageerror', (e) => errs.push(String(e)))
        await page.goto(`${BASE}/ssx?touchpad=1`, { waitUntil: 'load' })
        await page.waitForTimeout(1100)
        await page.touchscreen.tap(Math.round(w / 2), Math.round(h / 2)) // any-tap starts -> select
        await page.waitForTimeout(400)
        await page.keyboard.press('Space') // select -> play: the session's first race is the warmup slope
        const tag = `${label} ssx ${w}x${h} (#8543)`
        const rep = await page.evaluate(() => new Promise((resolve) => {
            const t0 = performance.now()
            const rect = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? r : null }
            const tick = () => {
                const card = document.querySelector('[data-hud="coach"]')
                const op = card ? +getComputedStyle(card).opacity : 0
                // #8790: the line rides in the card's ref div — the game never
                // renders a [data-hud="coachText"] attribute, so the old query
                // matched nothing and the 25s poll timed out on a visible card.
                const cardEl = document.querySelector('[data-hud="coach"]')
                const txt = (cardEl && cardEl.textContent) || ''
                if (op > 0.9 && txt.length > 10) {
                    const cr = rect('[data-hud="coach"]')
                    const chips = ['heat', 'score', 'rank'].map((k) => ({ k, r: rect(`[data-hud="${k}"]`) })).filter((c) => c.r)
                    const hit = chips.filter(({ r }) => cr.left < r.right - 0.5 && cr.right > r.left + 0.5 && cr.top < r.bottom - 0.5 && cr.bottom > r.top + 0.5)
                    resolve({
                        n: chips.length, hit: hit.map((x) => x.k),
                        card: cr && [Math.round(cr.top), Math.round(cr.bottom)],
                        chips: chips.map(({ k, r }) => `${k}:${Math.round(r.top)}-${Math.round(r.bottom)}`),
                    })
                    return
                }
                if (performance.now() - t0 > 25000) { resolve({ timeout: true }); return }
                setTimeout(tick, 200)
            }
            tick()
        }))
        // #8790: the timeout path resolves { timeout: true } — no hit/card/chips.
        // The message templates below evaluate eagerly (the ok() guard only
        // short-circuits the CONDITION), so normalize once and let the fail
        // path print the report it has instead of crashing the whole matrix.
        const hit = rep.hit || []
        const chips = rep.chips || []
        ok(!rep.timeout, `${tag}: the instructor card became visible inside the warmup window${rep.timeout ? ' — no card with text inside the 25s poll window' : ''}`)
        ok(!rep.timeout && rep.n === 3 && hit.length === 0,
            `${tag}: the visible card clears the banner + SCORE/mode chips${rep.timeout ? ' — no report: the card never became visible' : hit.length ? ' — over ' + hit.join(', ') : ''}${rep.card ? ` (card ${rep.card[0]}-${rep.card[1]}px vs ${chips.join(' ')})` : ''}`)
        ok(errs.length === 0, `${tag}: zero page errors${errs.length ? ' — ' + errs[0].slice(0, 120) : ''}`)
        await ctx.close()
    }
    await browser.close()
}
if (haveChromium) await coachFit(chromium, 'chrome')
if (haveWebkit) await coachFit(webkit, 'webkit')
else skip('webkit is not installed here — the #8543 coach fit needs it')

console.log(fails ? `PADFITCHECK red — ${fails} failed${skips ? `, ${skips} skipped` : ''}` : `PADFITCHECK green — portrait and landscape fit in ${haveChromium ? 'chromium' : ''}${haveChromium && haveWebkit ? ' and ' : ''}${haveWebkit ? 'webkit' : ''}${skips ? ` (${skips} skipped)` : ''}`)
process.exit(fails ? 1 : 0)
