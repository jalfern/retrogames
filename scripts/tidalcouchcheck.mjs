// #9346 scout round — the couch-split seam audit. The split pulls P1's
// speed/rank/clock column left of the seam (#9279), but the centre band
// (miss toast, air hint, coach line) and the countdown column stayed pinned
// to 50% — the seam itself. Measured at 1280x720: the MISS toast straddled
// the seam and painted over the SPEED chip on every miss, the airHint box
// landed on the rank chip, and the GO column sat on the clock chip through
// the countdown. The fix rides the centre cluster in the LEFT eye; this
// check proves it by RECT, in both directions: in the split nothing in the
// centre cluster intersects col1 and the cluster centre sits in the left
// eye; solo keeps both at 50% and retiring the seat restores it. Advisory
// lane tool (#3104 rung 3) — run: npm run tidalcouchcheck.
// #10615 (SCOUT round 16): the sprint bar had the same disease — ONE bar
// centred on the seam, so P2 rode blind in the right eye. The bottom stack
// now rides the left eye with the cluster (#9346's law) and the P2 chip
// carries a second bar fed from seat 1's boost. This check pins two bars in
// the split (one per eye, the P2 bar live-fed via the place hook), one in
// solo, and the retire back to one.
import { launch } from './lib/harness.mjs'

const BASE = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames`
const browser = await launch()
const out = []
const ok = (n, c, x = '') => { out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`); if (!c) process.exitCode = 1 }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const rects = (page) => page.evaluate(() => {
    const r = (sel) => {
        const el = document.querySelector(sel)
        if (!el) return null
        const b = el.getBoundingClientRect()
        return { x: b.x, y: b.y, right: b.right, bottom: b.bottom, w: b.width, h: b.height, op: +getComputedStyle(el).opacity }
    }
    // the HUD layer, not the window: the arcade rail (--rail-w) insets the
    // game root, so every % the HUD writes resolves against the layer rect.
    // Seam = layer centre; left eye centre = layer.x + layer.w/4.
    const midEl = document.querySelector('[data-hud="mid"]')
    const op = midEl && midEl.offsetParent
    const layer = op ? (() => { const b = op.getBoundingClientRect(); return { x: b.x, right: b.right, w: b.width } })() : null
    return {
        layer,
        mid: r('[data-hud="mid"]'), count: r('[data-hud="count"]'),
        pop: r('[data-hud="pop"]'), col1: r('[data-hud="col1"]'),
        // #10615: the sprint bars — P1's rides the bottom stack, P2's the
        // P2 chip. Solo must carry exactly one (the chip is unmounted);
        // the split carries two, one per eye.
        boost: r('[data-hud="boostwrap"]'), p2boost: r('[data-hud="p2boostwrap"]'),
        // #12858 scout round 34: the start lights in BOTH eyes — the split
        // gives P2's eye its own countdown column at 75% (the right eye's
        // centre); solo must carry none (the column is unmounted with the seat).
        p2count: r('[data-hud="p2count"]'),
    }
})
const hit = (a, b) => a && b && !(a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y)
const centre = (r) => (r.x + r.right) / 2

try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
    page.setDefaultTimeout(60000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(`${BASE}/tidal-rush`, { waitUntil: 'load' })
    await page.waitForFunction('window.__tidalTest', null, { timeout: 20000 })
    await page.waitForFunction('window.__game', null, { timeout: 20000 })
    await wait(2000)
    ok('boots clean', errors.length === 0, errors.join(';'))

    // --- #10272 scout r10: the picker names its seat verbs before the seat.
    // R (rider cycle) and C (couch 2P) had no in-app teaching at all — the
    // taglines, the start legend and the pause card's controls list omitted
    // them, and the couch line only speaks AFTER seating. The legend line
    // names them while the rows are on screen; the taught verbs are proven
    // to work here, then the seat and the rider are put back (the legs
    // below assume a solo KAI field).
    const verbs = await page.evaluate(() => /R CYCLES RIDER · C SEATS 2P/.test(document.body.innerText))
    ok('the picker names its seat verbs (R rider · C 2P)', verbs)
    const chipTxt = () => page.evaluate(() => {
        const el = [...document.querySelectorAll('div, span, button')].find((n) => /2P ·/.test(n.textContent || '') && (n.textContent || '').length < 12)
        return el ? el.textContent.trim() : ''
    })
    const rideTxt = () => page.evaluate(() => {
        const chips = [...document.querySelectorAll('[data-ride-chip]')]
        const sel = chips.find((c) => !/0\.45/.test(getComputedStyle(c).color))
        return sel ? sel.getAttribute('data-ride-chip') : ''
    })
    await page.keyboard.press('KeyC'); await wait(300)
    const chipOn = await chipTxt()
    ok('the taught verb seats: C flips the chip ON', /ON$/.test(chipOn), chipOn)
    const r0 = await rideTxt()
    await page.keyboard.press('KeyR'); await wait(250)
    const r1 = await rideTxt()
    ok('the taught verb cycles: R moves the rider seat', r0 !== '' && r0 !== r1, `${r0}->${r1}`)
    await page.keyboard.press('KeyC'); await wait(300)
    const chipOff = await chipTxt()
    ok('C seats and unseats again', /OFF$/.test(chipOff), chipOff)
    for (let i = 0; i < 3 && (await rideTxt()) !== 'KAI'; i++) { await page.keyboard.press('KeyR'); await wait(200) }
    ok('the seat and the rider are put back for the solo legs', (await rideTxt()) === 'KAI' && /OFF$/.test(await chipTxt()), await rideTxt())

    // --- solo baseline: the centre band and the countdown sit at 50%
    await page.mouse.click(640, 400)
    await page.waitForFunction(() => window.__tidalTest.probe().screen === 'play', { timeout: 8000 })
    await wait(600)
    let R = await rects(page)
    const seamS = R.layer ? R.layer.x + R.layer.w / 2 : NaN
    ok('solo mid centred', R.mid && Math.abs(centre(R.mid) - seamS) < 4, R.mid ? `centre ${centre(R.mid).toFixed(0)} want ${seamS.toFixed(0)}` : 'no mid')
    ok('solo countdown centred', R.count && Math.abs(centre(R.count) - seamS) < 4, R.count ? `centre ${centre(R.count).toFixed(0)} want ${seamS.toFixed(0)}` : 'no count')
    // #10615: solo carries ONE sprint bar, centred at the seam — the second
    // (P2 chip) bar is unmounted while the seat is off.
    ok('solo sprint bar centred', R.boost && Math.abs(centre(R.boost) - seamS) < 4, R.boost ? `centre ${centre(R.boost).toFixed(0)} want ${seamS.toFixed(0)}` : 'no bar')
    ok('solo carries one sprint bar', R.p2boost === null, R.p2boost ? `stray bar at x ${R.p2boost.x.toFixed(0)}` : '')
    // NOTE: no band-level "mid clear of col1" assertion — the mid band is a
    // full-width flex container BY DESIGN (that is how the toast centres);
    // only its children (toast/legend/countdown) carry pixels. The split
    // assertions below test the lit toast rect, which is the real paint.

    // quit to the bay, seat P2 with C, race again in the split
    await page.keyboard.press('?'); await wait(600)
    await page.keyboard.press('ArrowDown'); await wait(250); await page.keyboard.press('Enter')
    await wait(900)
    await page.keyboard.press('KeyC'); await wait(400)
    const chip = await page.evaluate(() => {
        const el = [...document.querySelectorAll('div, span, button')].find((n) => /2P ·/.test(n.textContent || '') && (n.textContent || '').length < 12)
        return el ? el.textContent.trim() : ''
    })
    ok('C seats P2', /ON/.test(chip), chip)
    await page.mouse.click(640, 400)
    await page.waitForFunction(() => window.__tidalTest.probe().screen === 'play', { timeout: 8000 })
    await wait(400)

    // --- split leg: the centre cluster rides the LEFT EYE of the HUD layer
    //     (rail-inset; the seam is the layer centre, not the window centre)
    R = await rects(page)
    const seam = R.layer ? R.layer.x + R.layer.w / 2 : NaN
    const eyeC = R.layer ? R.layer.x + R.layer.w / 4 : NaN
    ok('split mid edge on seam', R.mid && Math.abs(R.mid.right - seam) < 2, R.mid ? `mid.right ${R.mid.right.toFixed(0)} seam ${seam.toFixed(0)}` : 'no mid')
    ok('split mid rides left eye', R.mid && Math.abs(centre(R.mid) - eyeC) < 4, R.mid ? `centre ${centre(R.mid).toFixed(0)} want ${eyeC.toFixed(0)}` : 'no mid')
    ok('split countdown clear of col1', !hit(R.count, R.col1), R.count && R.col1 ? `count ${R.count.x.toFixed(0)}-${R.count.right.toFixed(0)} col1 ${R.col1.x.toFixed(0)}-${R.col1.right.toFixed(0)}` : 'missing')
    ok('split countdown in left eye', R.count && R.count.right < seam, R.count ? `right ${R.count.right.toFixed(0)}` : 'no count')
    // #10615: the sprint bar leaves the seam. P1's stack rides the LEFT eye
    // (#9346's law — the bar no longer straddles the split), and the P2 chip
    // carries the second bar inside the RIGHT eye. Two bars in the split.
    ok('split sprint bar in left eye', R.boost && R.boost.right < seam && Math.abs(centre(R.boost) - eyeC) < 4, R.boost ? `bar ${R.boost.x.toFixed(0)}-${R.boost.right.toFixed(0)} centre ${centre(R.boost).toFixed(0)} want ${eyeC.toFixed(0)} seam ${seam.toFixed(0)}` : 'no bar')
    ok('split carries a second bar in the right eye', R.p2boost && R.p2boost.x > seam, R.p2boost ? `x ${R.p2boost.x.toFixed(0)} seam ${seam.toFixed(0)}` : 'no P2 bar')
    // #12858 scout round 34: the right eye reads the START LIGHTS too. The
    // countdown column was P1's alone, so P2 timed the rocket start by ear;
    // the split now carries the same dots and GO stamp at 75% — one law,
    // two eyes. Rect, lit-dot and GO-window legs, in the same frame order.
    const eyeC2 = R.layer ? R.layer.x + (R.layer.w * 3) / 4 : NaN
    ok('split lights ride the right eye', R.p2count && R.p2count.x > seam && Math.abs(centre(R.p2count) - eyeC2) < 4, R.p2count ? `centre ${centre(R.p2count).toFixed(0)} want ${eyeC2.toFixed(0)} seam ${seam.toFixed(0)}` : 'no P2 lights')
    const dotsLit = await page.evaluate(() => {
        const b = (sel) => { const el = document.querySelector(sel); return el ? getComputedStyle(el).backgroundColor : null }
        return { p1: b('[data-hud="countDot0"]'), p2: b('[data-hud="p2countDot0"]') }
    })
    ok('split countdown lights both eyes', /255, 95, 95/.test(dotsLit.p1 || '') && /255, 95, 95/.test(dotsLit.p2 || ''), JSON.stringify(dotsLit))
    await page.waitForFunction(() => window.__tidalTest.probe().t > 1.6, { timeout: 8000 })
    await wait(200)
    const goBoth = await page.evaluate(() => {
        const t = (sel) => { const el = document.querySelector(sel); return el ? el.textContent : null }
        const o = (sel) => { const el = document.querySelector(sel); return el ? +getComputedStyle(el).opacity : null }
        return { t1: t('[data-hud="countText"]'), t2: t('[data-hud="p2countText"]'), o1: o('[data-hud="count"]'), o2: o('[data-hud="p2count"]') }
    })
    ok('split GO reads in both eyes', goBoth.t1 === 'GO' && goBoth.t2 === 'GO' && goBoth.o1 === 1 && goBoth.o2 === 1, JSON.stringify(goBoth))

    // --- #10615 feed leg: the P2 bar is LIVE-fed from seat 1's boost — the
    //     place hook writes the meter and the chip's bar must read it back
    //     (two writes, two reads: the bar follows the sim, not a static
    //     style). The couch P2 pad is dead here, so the hull never crosses a
    //     gate line: no drain, no miss penalty — the write is stable.
    await page.evaluate(() => window.__tidalTest.place([{ id: 1, boost: 0.66 }]))
    await wait(250)
    const feed1 = await page.evaluate(() => { const el = document.querySelector('[data-hud="p2boost"]'); return el ? el.style.width : null })
    ok('P2 bar fed from seat 1 boost', feed1 === '66%', `width ${feed1}`)
    await page.evaluate(() => window.__tidalTest.place([{ id: 1, boost: 0.25 }]))
    await wait(250)
    const feed2 = await page.evaluate(() => { const el = document.querySelector('[data-hud="p2boost"]'); return el ? el.style.width : null })
    ok('P2 bar follows the next write', feed2 === '25%', `width ${feed2}`)

    // --- miss-toast leg: straight into the first gate line skips it, the
    //     toast lights, and it must stay in the left eye, off col1
    await page.keyboard.down('ArrowUp')
    let pop = null
    for (let i = 0; i < 100; i++) {
        await wait(200)
        R = await rects(page)
        if (R.pop && R.pop.op > 0.5 && (R.pop.w > 20)) { pop = R.pop; break }
        if (i === 40) await page.keyboard.down('ArrowLeft') // force the miss if straight did not
        if (i === 60) await page.keyboard.up('ArrowLeft')
    }
    await page.keyboard.up('ArrowUp')
    ok('miss toast lit', !!pop, pop ? `w ${pop.w.toFixed(0)}` : 'never lit')
    if (pop) {
        ok('split toast clear of col1', !hit(pop, R.col1), `pop ${pop.x.toFixed(0)}-${pop.right.toFixed(0)} col1 ${R.col1.x.toFixed(0)}-${R.col1.right.toFixed(0)}`)
        ok('split toast inside left eye', pop.right < seam, `right ${pop.right.toFixed(0)} seam ${seam.toFixed(0)}`)
    }

    // --- retire leg: leaving RACE retires the seat; the centre rides 50% again
    await page.keyboard.press('?'); await wait(600)
    await page.keyboard.press('ArrowDown'); await wait(250); await page.keyboard.press('Enter')
    await wait(900)
    await page.keyboard.press('ArrowUp'); await wait(300) // race -> series: the seat retires
    await page.keyboard.press('ArrowDown'); await wait(300) // series -> race
    const chip2 = await page.evaluate(() => {
        const el = [...document.querySelectorAll('div, span, button')].find((n) => /2P ·/.test(n.textContent || '') && (n.textContent || '').length < 12)
        return el ? el.textContent.trim() : ''
    })
    ok('leaving race retires seat', /OFF/.test(chip2), chip2)
    await page.mouse.click(640, 400)
    await page.waitForFunction(() => window.__tidalTest.probe().screen === 'play', { timeout: 8000 })
    await wait(600)
    R = await rects(page)
    const seamR = R.layer ? R.layer.x + R.layer.w / 2 : NaN
    ok('retired mid centred again', R.mid && Math.abs(centre(R.mid) - seamR) < 4, R.mid ? `centre ${centre(R.mid).toFixed(0)} want ${seamR.toFixed(0)}` : 'no mid')
    // #10615: retiring the seat unmounts the chip — one bar again.
    ok('retired split carries one bar again', R.p2boost === null, R.p2boost ? `stray bar at x ${R.p2boost.x.toFixed(0)}` : '')
    ok('zero pageerrors', errors.length === 0, errors.slice(0, 3).join(';'))
    await page.close()

    // --- #13478 scout r39: the couch seat is a desktop keyboard law. On a
    // coarse pointer the picker must not offer a mode this device cannot
    // play: no 2P chip to flip, no P2 keyboard row, and the verb line names
    // the law in plain words. Pre-fix (chip mounted, verbs teaching R/C)
    // this leg FAILS on all three pins.
    {
        const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
        const perr = []
        phone.on('pageerror', (e) => perr.push(e.message))
        await phone.goto(`${BASE}/tidal-rush?lite=1`, { waitUntil: 'domcontentloaded' })
        await phone.waitForFunction('window.__tidalTest', { timeout: 30000 })
        await wait(900)
        const coarse = await phone.evaluate(() => window.matchMedia('(pointer: coarse)').matches)
        ok('the phone viewport is a coarse pointer', coarse === true, String(coarse))
        const chip = await phone.evaluate(() => {
            const el = [...document.querySelectorAll('div, span, button')].find((n) => /2P ·/.test(n.textContent || '') && (n.textContent || '').length < 12)
            return el ? el.textContent.trim() : ''
        })
        ok('the phone picker carries no 2P chip', chip === '', chip)
        const verbs = await phone.evaluate(() => (document.querySelector('[data-picker-verbs]') || {}).textContent || '')
        ok('the phone picker names the couch law', /2P SEATS ON A DESKTOP KEYBOARD/.test(verbs), verbs)
        const couchLine = await phone.evaluate(() => /P2 RIDES MAKO/.test(document.body.innerText))
        ok('the phone picker prints no P2 keyboard row', couchLine === false, String(couchLine))
        // and no touch path seats the dead mode: tap where the chip rode,
        // tap the water — the seat must stay unseated and the app alive.
        const cdp = await phone.context().newCDPSession(phone)
        const tap = async (x, y) => {
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 9 }] })
            await wait(70)
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
            await wait(250)
        }
        await tap(330, 300) // the chip's old slot in the 2x2 mode grid
        await tap(195, 700) // open water: tap-to-start
        await wait(900)
        const chip2 = await phone.evaluate(() => {
            const el = [...document.querySelectorAll('div, span, button')].find((n) => /2P ·/.test(n.textContent || '') && (n.textContent || '').length < 12)
            return el ? el.textContent.trim() : ''
        })
        ok('no touch path seats the couch mode', chip2 === '' && perr.length === 0, `${chip2} ${perr.slice(0, 2).join(';')}`)
        await phone.close()
    }
} finally {
    await browser.close()
}
console.log(out.join('\n'))
console.log(out.every((l) => l.startsWith('PASS')) ? 'TIDAL COUCH CHECK GREEN' : 'TIDAL COUCH CHECK RED')
process.exit(process.exitCode || 0)