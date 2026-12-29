// mctouchdrive (#9407 scout) — the phone fire path, in real Chrome on real
// trusted CDP touch. The scout measured the leak: a touch tap on ANY element
// synthesizes compat mouse events ~5 ms after touchend, and the shell's
// window-level mouse handlers drank them — a FIRE tap spent TWO interceptors
// (pad Space keydown + compat mousedown at the crosshair its own compat
// mousemove had teleported off-board), the crosshair stayed invisible in the
// void, and the starting gesture (click OR tap) spent a missile through the
// run it had just opened. This drive grades the shield + clamp + the board's
// own tap-to-fire and the desktop laws that must NOT move:
//
//   phone 390x844, hasTouch, dsf 1:
//     1. tap-to-start opens the raid at a FULL magazine (start never fires)
//     2. the stick drag aims on-board (~545 px/s measured by the scout)
//     3. one FIRE tap = exactly ONE interceptor, from the silo nearest the
//        aim, and the crosshair stays where the stick left it, on the board
//     4. a second FIRE tap with no re-aim: still one, still on-board
//     5. a touch tap on the board aims AND fires at the tapped point (one shot)
//     6. FAST spends the center magazine only, one per tap
//   desktop 1280x720:
//     7. click-to-start opens at a FULL magazine
//     8. single Space = one shot; a mouse click = one shot at the click point
//     9. a mouse parked below the canvas clamps the crosshair onto the board
//    10. holding Space never machine-guns — a held button is ONE press
//        (#9540 item 4: the arcade's discrete-press law; browser auto-repeat
//        re-delivers keydown with repeat=true and the handler swallows them)
//   landscape 844x390 / 667x375 (#12464 gap 1, the band-fit):
//     11. the 4:3 board fits the shell and clears the footer band on top and
//         the pad bar on the bottom — no more 60 px crop, no chrome over the
//         SCORE row — and stays a playable size, not a stamp
//   zero pageerrors on every page.
//
// Prove-red: neuter touchRecently() (the shield) and legs 3/4/6 go red; drop
// the justStarted() guard and leg 7 goes red; drop the e.repeat guard and
// leg 10 goes red (12 repeat keydowns each spend an interceptor); drop the
// .mc-stage landscape cap and leg 11 goes red (the board crops back).
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = `http://localhost:${process.env.DEV_PORT || 5181}/retrogames/missilecommand`
const rep = new Report('mctouchdrive')
await requireDevServer(BASE)
const browser = await launch()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const errors = []
const watch = (page) => {
    page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message.slice(0, 120)}`))
}
const clientOf = (page) => async (gx, gy) => page.evaluate(({ gx, gy }) => {
    // the board's own draw transform, forward: draw() centers the 800x600
    // board at 0.95 scale — a point here is where the player SEES game (gx,gy)
    const canvas = document.querySelector('canvas')
    const rect = canvas.getBoundingClientRect()
    const scale = Math.min(rect.width / 800, rect.height / 600) * 0.95
    const transX = (rect.width - 800 * scale) / 2
    const transY = (rect.height - 600 * scale) / 2
    return { x: rect.left + transX + gx * scale, y: rect.top + transY + gy * scale }
}, { gx, gy })

// ---------------- phone ----------------
{
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
    page.setDefaultTimeout(180000)
    watch(page)
    const cdp = await page.context().newCDPSession(page)
    await page.goto(BASE, { waitUntil: 'domcontentloaded' })
    await sleep(1500)
    const probe = () => page.evaluate(() => window.__mcTest.probe())
    const screen = () => page.evaluate(() => window.__mcTest.screen())
    const tap = async (x, y) => {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
        await sleep(60)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    const box = await page.evaluate(() => {
        const r = document.querySelector('canvas').getBoundingClientRect()
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    })
    await tap(box.x, box.y)
    await sleep(500)
    const s0 = await probe()
    rep.check('tap-to-start opens the raid at a FULL magazine (the start gesture never fires)',
        (await screen()) === 'play' && s0.ammo === 30, `ammo ${s0.ammo}`)

    const stick = await page.evaluate(() => {
        const el = document.querySelector('[data-vc="stick"],[data-vc="fixedstick"]')
        if (!el) return null
        const r = el.getBoundingClientRect()
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    })
    rep.check('the stick zone exists on the phone pad', !!stick)
    if (stick) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: stick.x, y: stick.y }] })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: stick.x + 70, y: stick.y }] })
        await sleep(1000)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await sleep(200)
    }
    const aimed = (await probe()).crosshair
    rep.check('the stick drag aims on-board', aimed[0] > 500 && aimed[1] >= 0 && aimed[1] <= 600, JSON.stringify(aimed))

    const fire = await page.evaluate(() => {
        const el = document.querySelector('[data-vc="a"]')
        const r = el.getBoundingClientRect()
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    })
    {
        const before = await probe()
        await tap(fire.x, fire.y)
        await sleep(150)
        const after = await probe()
        rep.check('one FIRE tap = exactly ONE interceptor', before.ammo - after.ammo === 1,
            `spent ${before.ammo - after.ammo}`)
        rep.check('the FIRE tap launches from the silo nearest the aim',
            after.origins.length > 0 && after.origins[0] === 760, JSON.stringify(after.origins))
        rep.check('the FIRE tap leaves the crosshair where the stick put it, ON the board',
            after.crosshair[0] === aimed[0] && after.crosshair[1] === aimed[1]
            && after.crosshair[0] <= 800 && after.crosshair[1] <= 600,
            `${JSON.stringify(aimed)} -> ${JSON.stringify(after.crosshair)}`)
    }
    {
        const before = await probe()
        await tap(fire.x, fire.y)
        await sleep(150)
        const after = await probe()
        rep.check('a second FIRE tap with no re-aim still spends one and stays on-board',
            before.ammo - after.ammo === 1 && after.crosshair[1] <= 600,
            `spent ${before.ammo - after.ammo} crosshair ${JSON.stringify(after.crosshair)}`)
    }
    {
        // the board's RIGHT half is the tappable region — the left half is the
        // stick zone's territory (shelf-wide pad layout: dragging there aims,
        // a tap there anchors the stick and does not fire). Tap drawn (520,300).
        const cOf = clientOf(page)
        const pt = await cOf(520, 300)
        const before = await probe()
        await tap(pt.x, pt.y)
        await sleep(150)
        const after = await probe()
        rep.check('a touch tap on the board aims AND fires at the tapped point (one shot)',
            before.ammo - after.ammo === 1 && Math.abs(after.crosshair[0] - 520) <= 3
            && Math.abs(after.crosshair[1] - 300) <= 3 && after.origins[0] === 400,
            `spent ${before.ammo - after.ammo} crosshair ${JSON.stringify(after.crosshair)} origins ${JSON.stringify(after.origins)}`)
    }
    {
        const fast = await page.evaluate(() => {
            const el = document.querySelector('[data-vc="b"]')
            const r = el.getBoundingClientRect()
            return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
        })
        const before = await probe()
        await tap(fast.x, fast.y)
        await sleep(150)
        const after = await probe()
        rep.check('FAST spends the center magazine only, one per tap',
            before.ammo - after.ammo === 1 && after.silosAmmo[1] === before.silosAmmo[1] - 1
            && after.silosAmmo[0] === before.silosAmmo[0] && after.silosAmmo[2] === before.silosAmmo[2],
            `silos ${JSON.stringify(before.silosAmmo)} -> ${JSON.stringify(after.silosAmmo)}`)
    }
    await page.close()
}

// ---------------- desktop ----------------
{
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
    page.setDefaultTimeout(180000)
    watch(page)
    await page.goto(BASE, { waitUntil: 'domcontentloaded' })
    await sleep(1500)
    const probe = () => page.evaluate(() => window.__mcTest.probe())
    const box = await page.evaluate(() => {
        const r = document.querySelector('canvas').getBoundingClientRect()
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, bottom: r.y + r.height + 40 }
    })
    await page.mouse.move(box.x, box.y)
    await page.mouse.down(); await page.mouse.up()
    await sleep(450)
    const s0 = await probe()
    rep.check('click-to-start opens the raid at a FULL magazine (the start gesture never fires)',
        s0.ammo === 30, `ammo ${s0.ammo}`)
    {
        const before = await probe()
        await page.keyboard.press('Space')
        await sleep(200)
        const mid = await probe()
        rep.check('a single Space is still one shot (desktop law intact)',
            before.ammo - mid.ammo === 1, `spent ${before.ammo - mid.ammo}`)
        const pt = await clientOf(page)(300, 250)
        await page.mouse.move(pt.x, pt.y)
        await page.mouse.down(); await page.mouse.up()
        await sleep(200)
        const after = await probe()
        rep.check('a mouse click is still one shot at the click point (nearest-battery law intact)',
            mid.ammo - after.ammo === 1 && Math.abs(after.crosshair[0] - 300) <= 3
            && Math.abs(after.crosshair[1] - 250) <= 3,
            `spent ${mid.ammo - after.ammo} crosshair ${JSON.stringify(after.crosshair)}`)
    }
    await page.mouse.move(box.x, box.bottom)
    await sleep(200)
    const ch = (await probe()).crosshair
    rep.check('a mouse parked below the canvas clamps the crosshair onto the board',
        ch[1] <= 600 && ch[0] <= 800, JSON.stringify(ch))
    {
        // #9540 item 4 — the arcade's discrete-press law: one press, one
        // interceptor, and a held button is one press. The scout measured the
        // leak: holding Space machine-gunned 13 missiles in 0.55 s because the
        // handler fired on EVERY keydown and the browser re-delivers held keys
        // as auto-repeat. Dispatch one genuine press then 12 auto-repeats
        // (repeat=true, the shape real held-key events carry) and count the
        // magazine: exactly one may be spent.
        const before = await probe()
        await page.evaluate(() => {
            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true }))
            for (let i = 0; i < 12; i++)
                window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', repeat: true, bubbles: true }))
        })
        await sleep(200)
        const mid = await probe()
        rep.check('holding Space never machine-guns — a held button is one press (#9540 discrete-press law)',
            before.ammo - mid.ammo === 1, `spent ${before.ammo - mid.ammo}`)
    }
    await page.close()
}

// ---------------- landscape stage-fit (#12464 gap 1) ----------------
{
    // The stage scaled to width with no height cap, so a phone-landscape shell
    // cropped the 4:3 board 60 px (canvas t:-28 b:422 at 844x390) and the shell
    // footer band printed over the SCORE row. The --shell-h cap (#12007
    // GravelYard / #12483 IronKeep family) seats the board in the free band the
    // chrome leaves: inside the viewport, clear of the footer band on top and
    // the pad bar on the bottom, and still a playable size. Portrait and desktop
    // keep their shelf (the media query never binds there).
    // Prove-red: drop the landscape media query (or the --shell-h term) and the
    // board crops back to t:-28 b:422 — the fit and chrome-dodge pins go red.
    for (const vp of [{ width: 844, height: 390 }, { width: 667, height: 375 }]) {
        const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
        page.setDefaultTimeout(180000)
        watch(page)
        await page.goto(BASE, { waitUntil: 'domcontentloaded' })
        await sleep(1200)
        // a tap opens the raid — the pad only renders in play, and the fit is
        // graded against the pad bar it has to clear
        await page.evaluate(() => {
            const c = document.querySelector('canvas')
            const b = c.getBoundingClientRect()
            c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: b.x + b.width / 2, clientY: Math.max(b.y, 0) + 40 }))
        })
        await sleep(600)
        const box = await page.locator('canvas').boundingBox()
        const chrome = await page.evaluate(() => {
            const r = (s) => { const el = document.querySelector(s); if (!el) return null; const b = el.getBoundingClientRect(); return { y: b.y, b: b.bottom } }
            return { footer: r('[data-footer="1"]'), pad: r('[data-vc="1"]') }
        })
        const tag = `${vp.width}x${vp.height}`
        rep.check(`#12464 landscape ${tag}: the board fits the shell, not cropped`,
            box !== null && box.y >= -0.5 && box.y + box.height <= vp.height + 0.5,
            box ? `${Math.round(box.width)}x${Math.round(box.height)} y=${Math.round(box.y)} b=${Math.round(box.y + box.height)}` : 'no box')
        rep.check(`#12464 landscape ${tag}: the board clears the footer band`,
            box !== null && chrome.footer !== null && box.y >= chrome.footer.b - 0.5,
            box && chrome.footer ? `board.y=${Math.round(box.y)} footer.b=${Math.round(chrome.footer.b)}` : 'missing chrome')
        rep.check(`#12464 landscape ${tag}: the board clears the pad bar`,
            box !== null && chrome.pad !== null && box.y + box.height <= chrome.pad.y + 0.5,
            box && chrome.pad ? `board.b=${Math.round(box.y + box.height)} pad.y=${Math.round(chrome.pad.y)}` : 'missing chrome')
        rep.check(`#12464 landscape ${tag}: the board is a playable size, not a stamp`,
            box !== null && box.width >= 280 && box.height >= 200,
            box ? `${Math.round(box.width)}x${Math.round(box.height)}` : 'no box')
        await page.close()
    }
}

rep.check('zero pageerrors on every page', errors.length === 0, errors.slice(0, 3).join(' | '))
rep.exit(browser)
