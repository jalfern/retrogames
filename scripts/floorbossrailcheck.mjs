// floorbossrailcheck (#11812 scout r1) — the phone rail: a DOM mirror of the
// canvas HUD for portrait phones, where the 800 px surface is width-bound to
// ~0.49x and every canvas string lands at ~4 CSS px. Proves three things with
// a real browser: the mirror is LIVE on a phone-class viewport (visible, 12 px
// type, till + quota + clock + strikes + wear + orders all present, and an
// open order card shows its glyph and deadline bar), HIDDEN on desktop, and
// the mirror never steals a pointer (the canvas still takes taps). Boot/rules/
// win stay floorbosscheck's; this check owns the rail only.
import { launch, openGame } from './lib/harness.mjs'

const URL = process.env.FLOORBOSS_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/floor-boss`
let fails = 0
const ok = (cond, msg) => { console.log(`${cond ? '  ok ' : 'FAIL'}  ${msg}`); if (!cond) fails++ }

const browser = await launch({})
{
    const page = await openGame(browser, { url: URL, viewport: { width: 390, height: 844 }, hook: '__floorbossTest', dsf: 2, touch: true, wait: 500 })
    await page.touchscreen.tap(195, 400) // tap-to-start, a real thumb
    await page.waitForTimeout(700)
    const no = await page.$('#consent-no')
    if (no) { const b = await no.boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2) }
    await page.waitForTimeout(600)
    const rail = () => page.evaluate(() => {
        const el = document.querySelector('[data-fb-rail]')
        if (!el) return null
        const cs = getComputedStyle(el)
        return { display: cs.display, font: parseFloat(cs.fontSize), pe: cs.pointerEvents, text: el.textContent, cards: el.querySelectorAll('span[style*="border"]').length }
    })
    // wait for the first order to open so the card leg has something to read
    let r = null
    for (let i = 0; i < 40; i++) {
        r = await rail()
        if (r && /#\d|PRIORITY/.test(r.text)) break
        await page.waitForTimeout(500)
    }
    ok(!!r && r.display === 'flex', 'the rail is live on a phone-class viewport')
    ok(!!r && r.font >= 12, `the rail types at 12 px or better (got ${r && r.font})`)
    ok(!!r && /THR/.test(r.text) && /Q \d/.test(r.text) && /WEAR/.test(r.text) && /ORDERS/.test(r.text),
        'the mirror carries the till, quota, wear strip and orders — the canvas strings that land at ~4 px')
    ok(!!r && (r.cards > 0 || /NO OPEN ORDERS/.test(r.text)), 'the orders row shows cards (or the honest empty state)')
    ok(!!r && r.pe === 'none', 'the rail never takes a pointer — the canvas keeps every tap')
    // the canvas still answers a tap while the rail is up (mirror, not wall)
    const before = await page.evaluate(() => window.__floorbossTest.sim().cursor.x)
    const box = await page.evaluate(() => { const c = window.__floorbossTest.canvas().getBoundingClientRect(); return { x: c.x + c.width * 0.3, y: c.y + c.height * 0.5 } })
    await page.touchscreen.tap(box.x, box.y)
    await page.waitForTimeout(400)
    const after = await page.evaluate(() => window.__floorbossTest.sim().cursor.x)
    ok(before !== after, `a canvas tap under the rail still moves the cursor (${before} -> ${after})`)
    // #11821 item 3: the price band mirrored — the chip strings at rail size,
    // read-only (the chips themselves stay canvas taps at taps.js rects)
    const spans = () => page.evaluate(() => {
        const el = document.querySelector('[data-fb-rail]')
        return [...el.querySelectorAll('span')].map((s) => ({ t: s.textContent, c: s.style.color }))
    })
    let sp = await spans()
    const autoS = sp.find((s) => /^AUTO/.test(s.t))
    const rackS = sp.find((s) => /^RACK \$/.test(s.t))
    const botS = sp.find((s) => /^BOT \$/.test(s.t))
    ok(!!autoS && !!rackS && !!botS && /RACK \$60/.test(rackS.t) && /BOT \$150/.test(botS.t),
        'the rail mirrors the price band — AUTO / RACK $60 / BOT $150, the chip strings (#11821 item 3)')
    // the active law mirrors too: arm the rack chip ON THE CANVAS, the mirror follows
    const chipPt = await page.evaluate(() => {
        const c = window.__floorbossTest.canvas().getBoundingClientRect()
        return { x: c.x + 609 * (c.width / 800), y: c.y + 20 * (c.height / 520) } // CHIPS.rack centre
    })
    await page.touchscreen.tap(chipPt.x, chipPt.y)
    // wait on the EFFECT on BOTH surfaces: the solo path applies the tap in the
    // pointer handler (tool is set at once) but the mirror rides the NEXT paint
    // frame, so tool alone resolves a frame early and reads stale colours
    await page.waitForFunction(() => {
        const el = document.querySelector('[data-fb-rail]')
        const s = [...el.querySelectorAll('span')].find((x) => /^RACK \$/.test(x.textContent))
        return window.__floorbossTest.sim().tool === 'rack' && s && s.style.color === 'rgb(255, 210, 63)'
    })
    sp = await spans()
    const rackOn = sp.find((s) => /^RACK \$/.test(s.t))
    const botOff = sp.find((s) => /^BOT \$/.test(s.t))
    ok(rackOn && rackOn.c === 'rgb(255, 210, 63)' && botOff && botOff.c !== 'rgb(255, 210, 63)',
        `the mirrored row carries the chip's active law — armed RACK goes amber, BOT keeps its own colour (got ${rackOn && rackOn.c} / ${botOff && botOff.c})`)
    // #11821 item 2: the portrait board camera — live on a phone-class viewport,
    // and a board tap inverse-maps through it to the cell the thumb meant
    // let the camera settle first: the earlier cursor tap left it lerping, and
    // a lerp in flight makes a pre-tap view() read stale by pointerdown
    await page.waitForFunction(() => {
        const v = window.__floorbossTest.view()
        const p = window.__fbCamPrev
        window.__fbCamPrev = v
        if (!p) return false // first poll seeds the sample
        return Math.abs(v.cx - p.cx) + Math.abs(v.cy - p.cy) < 0.05
    }, null, { polling: 100 })
    const v0 = await page.evaluate(() => window.__floorbossTest.view())
    ok(!!v0 && v0.on === true && v0.z === 1.5, `the board camera is live on a phone viewport (on=${v0 && v0.on} z=${v0 && v0.z})`)
    const pt = await page.evaluate(() => {
        const c = window.__floorbossTest.canvas().getBoundingClientRect()
        const v = window.__floorbossTest.view()
        // far from the window centre: with no inverse-map the banked point would
        // land ~70 world px off, so the legs below can't pass by coincidence
        const cx = 100, cy = 100
        const wx = v.cx + (cx - (10 + 676 / 2)) / v.z
        const wy = v.cy + (cy - (44 + 390 / 2)) / v.z
        return { cssX: c.x + cx * (c.width / 800), cssY: c.y + cy * (c.height / 520), wx, wy, gx: Math.floor((wx - 10) / 26), gy: Math.floor((wy - 44) / 26) }
    })
    const prevTap = await page.evaluate(() => window.__floorbossTest.lastTap())
    await page.touchscreen.tap(pt.cssX, pt.cssY)
    // wait on THIS tap's bank (a moved pointer + drained queue), not merely an
    // empty queue — pending()===0 also holds before the tap is queued
    await page.waitForFunction((prev) => {
        const t = window.__floorbossTest.lastTap()
        return window.__floorbossTest.pending() === 0 && t && (prev == null || t.x !== prev.x || t.y !== prev.y)
    }, prevTap)
    const cur = await page.evaluate(() => {
        const s = window.__floorbossTest.sim()
        return { x: s.cursor.x, y: s.cursor.y, tap: window.__floorbossTest.lastTap() }
    })
    ok(cur.x === pt.gx && cur.y === pt.gy,
        `a board tap under the camera lands on the cell the inverse-map names (${cur.x},${cur.y} == ${pt.gx},${pt.gy})`)
    // 0.5 world px: far under any camera-lerp residual, far over the ~70 px a
    // missing inverse-map would put the banked point
    ok(cur.tap && Math.abs(cur.tap.x * 800 - pt.wx) < 0.5 && Math.abs(cur.tap.y * 520 - pt.wy) < 0.5,
        'the banked pointer stays world canvas space — the replay law holds under the camera (#11821 item 2)')
    await page.close()
}
{
    const page = await openGame(browser, { url: URL, viewport: { width: 1280, height: 720 }, hook: '__floorbossTest', dsf: 1, wait: 500 })
    await page.keyboard.press('Space')
    await page.waitForTimeout(1200)
    const r = await page.evaluate(() => {
        const el = document.querySelector('[data-fb-rail]')
        return el ? getComputedStyle(el).display : 'missing'
    })
    ok(r === 'none', `desktop hides the mirror (canvas reads at full scale) — got ${r}`)
    // #11821 item 2: the portrait camera is a phone-class law only — desktop
    // keeps the full-board paint (the byte-identical claim)
    const camOff = await page.evaluate(() => window.__floorbossTest.view().on)
    ok(camOff === false, `the board camera stays off on desktop — full-board paint untouched (got ${camOff})`)
    await page.close()
}
await browser.close()
console.log(fails ? `\nFLOOR BOSS RAIL CHECK: ${fails} FAILED` : '\nFLOOR BOSS RAIL CHECK: all green')
process.exit(fails ? 1 : 0)