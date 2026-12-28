// tmdphonecheck — the phone's typed mouth (#2287): a TYPE pill opens a real
// soft-keyboard line into the SAME #1894 CALL pipeline. Phone viewport, real
// taps and keystrokes only: pill appears at play (never at attract, never on a
// keyboard box), tap opens the canvas line, typed words reach voiceCall exactly
// once, nonsense is refused with why, Escape/blur/pause put the line away —
// and the seat pads stay COLD while typing (words are not hands: B/W/A/S/D/F/
// Space are seat verbs, "CUT BLUE" has two of them). Zero page errors.
// The #12010 leg pair: portrait pins the pill dock ABOVE the pad (390x844);
// landscape pins the same pair keeping the BOTTOM stack (844x390), clear of
// every pad control — the fix's two halves, each gate-pinned.
//
//   npm run dev  (DEV_PORT=5173)  &&  npm run tmdphonecheck
import { launchChrome } from './lib/chromeboot.mjs'

const URL = process.env.TMD_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/talk-me-down`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let pass = 0, fail = 0
const ok = (name, cond, extra = '') => {
    if (cond) { pass++; console.log(`  ok  ${name}`) }
    else { fail++; console.log(`  FAIL ${name}${extra ? ' — ' + extra : ''}`) }
}

// tap the pill, but a MISSING pill is a FAIL, not a crash — a mutant that
// hides the pill (e.g. leaking Escape into pause) must read RED, not stack-trace.
async function tapPill(tag = '') {
    if (await phone.$('[data-tmd-type-btn]') === null) { ok(`TYPE pill tappable ${tag}`, false, 'pill absent'); return false }
    await phone.tap('[data-tmd-type-btn]')
    return true
}

const browser = await launchChrome({ channel: process.env.SHOT_CHANNEL || 'chrome', extraArgs: ['--autoplay-policy=no-user-gesture-required'] })
const errs = []
const watch = (pg, tag) => {
    pg.on('pageerror', (e) => errs.push(`${tag}: ${e}`))
    pg.on('console', (m) => { if (m.type() === 'error' && !/favicon|DevTools|AutoPlayback/i.test(m.text())) errs.push(`${tag}: ${m.text()}`) })
}
const T = (pg, fn, arg) => pg.evaluate(fn, arg)
// #2095 boot parity: seed the honest DECLINED consent before page scripts run,
// or the auto-record gate swallows the start taps (same law as watchcheck).
const DECLINED_CONSENT = () => {
    try { localStorage.setItem('retrogames-consent-v1', JSON.stringify({ anon: { motion: false, voice: false, at: Date.now() } })) } catch { /* private mode */ }
}
const callLine = (pg) => T(pg, () => window.__tmdTest.callLine())
const typeUI = (pg) => T(pg, () => window.__tmdTest.typeUI())
const screenOf = (pg) => T(pg, () => window.__tmdTest.screen())
const keysNow = (pg) => T(pg, () => window.__tmdTest.keys())
const vlog = (pg) => T(pg, () => window.__tmdTest.voiceLog())

// amber pixels of the CALL line on the canvas (drawCallLine owns that strip)
const lineAmber = (pg) => pg.evaluate(() => {
    const c = document.querySelector('canvas')
    const d = c.getContext('2d').getImageData(18, 316, 384, 14).data
    let n = 0
    for (let i = 0; i < d.length; i += 4) {
        if (d[i] > 200 && d[i + 1] > 160 && d[i + 1] < 235 && d[i + 2] < 140) n++
    }
    return n
})

// ---- phone page ----------------------------------------------------------
const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
watch(phone, 'phone')
await phone.addInitScript(DECLINED_CONSENT)
await phone.goto(`${URL}?touch=1`, { waitUntil: 'load' })
await phone.waitForFunction('!!window.__tmdTest', null, { timeout: 15000 })
await sleep(1000)
ok('boots into attract', (await screenOf(phone)) === 'attract')

const tpill = () => phone.$('[data-tmd-type-btn]')
ok('TYPE pill is NOT offered before play (screen gating)', (await tpill()) === null, JSON.stringify(await typeUI(phone)))

// real taps: attract -> select -> play (seat 1). #10299: at a phone viewport
// the attract chip's WATCH pill — the one pointer-events-auto element in the
// pass-through overlay — sits over the canvas centre, so a dead-centre tap is
// intercepted and Playwright retries until TimeoutError (the same law as
// doscheck's ESC: an intercepted frame is by design until the overlay clears).
// Tap the documented free letterbox band BELOW the chip instead (#4564 /
// ART.md rule 6: "the bottom letterbox stays free"): real tap, real
// transition, off the button. The select screen mounts no overlay, so the
// same point is clean there too.
const tapStart = async () => {
    const box = await (await phone.$('canvas'))?.boundingBox()
    if (!box) { ok('canvas present for the start tap', false, 'no canvas'); return }
    try {
        await phone.tap('canvas', { position: { x: box.width / 2, y: box.height - 30 } })
    } catch (e) {
        // same law as tapPill: an intercepted tap reads RED as a FAIL line,
        // not a stack trace — the message names the intercepting element.
        ok('start tap lands off the WATCH pill', false, String(e.message || e).split('\n')[0])
    }
}
await tapStart(); await sleep(300)
ok('tap at attract lands on select', (await screenOf(phone)) === 'select')
await tapStart(); await sleep(500)
ok('tap at select starts the run', (await screenOf(phone)) === 'play')
ok('TYPE pill shows on a phone at play', (await tpill()) !== null, JSON.stringify(await typeUI(phone)))
ok('MIC pill and TYPE pill coexist (one thumb row)', (await phone.$('[data-voice-coop]')) !== null)

// #12010 scout: the pill pair used to sit ON the pad — measured at 390x844,
// TYPE on PAGE's left edge and MIC·TAP over the d-pad's bottom-right + PAGE's
// bottom-left. A stray TYPE tap opens the soft keyboard, which swallows pad
// keys mid-bomb (#2287's words-are-not-hands law turns a mis-tap into a dead
// pad). The pair now docks in the band above the pad in portrait; these gates
// pin that no pill rect intersects a pad control rect, and that the stack sits
// above the d-pad's top edge. Mutant (measured): `bottom-3` back on the MIC
// pill puts it at 807-832 over PAGE 748-830 — the MIC gate goes red, 41/1;
// the old bottom calc back on TYPE reddens the TYPE gate the same way.
const pillRects = await phone.evaluate(() => {
    const q = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right) } }
    return { mic: q('[data-voice-coop]'), type: q('[data-tmd-type-btn]'), page: q('[data-key="KeyB"]'), dpad: q('[data-vc="dpad"]'), do: q('[data-key="Space"]') }
})
const ov = (a, b) => !!a && !!b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b
ok('TYPE pill clears every pad control (#12010)', !ov(pillRects.type, pillRects.page) && !ov(pillRects.type, pillRects.dpad) && !ov(pillRects.type, pillRects.do), JSON.stringify(pillRects))
ok('MIC pill clears every pad control (#12010)', !ov(pillRects.mic, pillRects.page) && !ov(pillRects.mic, pillRects.dpad) && !ov(pillRects.mic, pillRects.do) && !ov(pillRects.mic, pillRects.type), JSON.stringify(pillRects))
ok('the pill stack docks above the d-pad in portrait (#12010)', !!pillRects.type && !!pillRects.dpad && pillRects.type.b <= pillRects.dpad.t + 1, JSON.stringify({ type: pillRects.type, dpad: pillRects.dpad }))

// tap the pill: the line opens, the keyboard's mouth takes focus
await tapPill(); await sleep(350)
let cl = await callLine(phone)
ok('TYPE tap opens the CALL line (cl.open)', cl.open === true, JSON.stringify(cl))
ok('the soft-keyboard <input> is on screen', (await typeUI(phone)).line === true)
ok('focus sits in the line (keys type words)', (await T(phone, () => document.activeElement?.getAttribute('data-tmd-type') !== null)) === true)
let amber = 0
for (let i = 0; i < 12 && amber === 0; i++) { amber = await lineAmber(phone); await sleep(120) }
ok('the canvas paints the empty CALL line', amber > 0, `amber=${amber}`)

// words are not hands: seat verbs stay COLD while they pass through the mouth
const padsCold = async (code) => {
    await phone.keyboard.down(code)
    const held = await keysNow(phone)
    await phone.keyboard.up(code)
    return Object.values(held).every((v) => !v)
}
ok('KeyB through the line never presses b', await padsCold('KeyB'))
ok('KeyW never presses up', await padsCold('KeyW'))
ok('KeyA never presses left', await padsCold('KeyA'))
ok('KeyD never presses right', await padsCold('KeyD'))
ok('KeyF never presses seat-2 a', await padsCold('KeyF'))
ok('Space through the line never presses a', await padsCold('Space'))
// the probes typed letters into the value (that is what a keyboard does at a
// mouth) — put the line away and reopen so the phrase below starts clean.
await phone.keyboard.press('Escape'); await sleep(200)
await tapPill(); await sleep(250)
ok('reopen after probes starts an empty line', (await callLine(phone)).buf === '')

// type a real call and shout it: exactly ONE bank entry, grammar ran
await phone.keyboard.type('CUT BLUE', { delay: 40 }); await sleep(150)
cl = await callLine(phone)
ok('typed words sit in the line intact', cl.buf === 'CUT BLUE', JSON.stringify(cl))
ok('the line still paints typed text', (await lineAmber(phone)) > 0)
await phone.keyboard.press('Enter'); await sleep(250)
const v1 = await vlog(phone)
const heard = v1.filter((e) => e.said === 'CUT BLUE')
ok('GO shouted the words exactly once (#1415 bank)', heard.length === 1, JSON.stringify(heard))
ok('the grammar heard a CUT', heard[0]?.intent?.kind === 'cut', JSON.stringify(heard[0]))
ok('a banner answered (obey or refuse-with-why)', (await T(phone, () => window.__tmdTest.hud().banner)) !== null)
ok('the line put itself away after GO', (await callLine(phone)).open === false && (await typeUI(phone)).line === false)
ok('focus left the mouth (keyboard down)', (await T(phone, () => document.activeElement?.getAttribute('data-tmd-type') !== null)) === false)
ok('pads still cold after the shout', Object.values(await keysNow(phone)).every((v) => !v))

// nonsense is honest on the phone too
await tapPill(); await sleep(250)
await phone.keyboard.type('ZZZ QQQ', { delay: 30 })
await phone.keyboard.press('Enter'); await sleep(250)
const v2 = await vlog(phone)
const junk = v2.filter((e) => e.said === 'ZZZ QQQ')
ok('typed nonsense reached the mic path once', junk.length === 1, JSON.stringify(junk))
ok('nonsense refused with intent null', junk[0]?.intent === null && junk[0]?.ok === false, JSON.stringify(junk[0]))

// Escape puts the phone's mouth away
await tapPill(); await sleep(250)
await phone.keyboard.type('SET', { delay: 30 })
await phone.keyboard.press('Escape'); await sleep(200)
cl = await callLine(phone)
ok('Escape closes the line and empties it', cl.open === false && cl.buf === '', JSON.stringify(cl))
ok('Escape hides the input', (await typeUI(phone)).line === false)

// blur (keyboard dismissed the phone way) closes it too
await tapPill(); await sleep(250)
await T(phone, () => document.querySelector('[data-tmd-type]')?.blur())
await sleep(200)
ok('blur puts the line away', (await callLine(phone)).open === false && (await typeUI(phone)).line === false)

// pause while typing: the line lives on the panel, not past it. The keyboard
// is DOWN here — the line swallows keys by law — so dismiss the keyboard the
// way a thumb does (blur) before the desktop pause key reaches the game.
await tapPill(); await sleep(250)
await T(phone, () => document.querySelector('[data-tmd-type]')?.blur()); await sleep(150)
await tapPill(); await sleep(250) // line open again, focused
await phone.keyboard.press('Backquote'); await sleep(300) // swallowed by the mouth? paused?
const pausedNow = (await callLine(phone)).paused
if (!pausedNow) { // Backquote stayed at the mouth (correct): blur, then pause
    await T(phone, () => document.querySelector('[data-tmd-type]')?.blur()); await sleep(150)
    await phone.keyboard.press('Backquote'); await sleep(300)
}
ok('pause puts the typed line away', (await callLine(phone)).open === false && (await typeUI(phone)).line === false)
await phone.keyboard.press('Backquote'); await sleep(300) // resume
ok('resume brings the pill back', (await tpill()) !== null)

// ---- landscape page: the bottom stack keeps the pair (#12010) ------------
// The portrait leg pins the dock ABOVE the pad; this pins the landscape half
// of the #12010 fix — the README's claim "landscape keeps the bottom stack,
// where the pills collide with no control" was measured by hand and pinned by
// nothing: a later edit to the landscape classes would leave the pair wrong
// with every portrait gate still green. At 844x390 the pair must sit in the
// bottom band, TYPE stacked over MIC, clear of every pad control.
// Mutant (measured): drop TYPE's `landscape:bottom-[calc(...)]` anchor — the
// anchorless fixed pill falls to its flow position UNDER the centre start tap,
// the tap's click opens the CALL line, the pill vanishes: 46 pass / 3 fail.
const land = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })
watch(land, 'land')
await land.addInitScript(DECLINED_CONSENT)
await land.goto(`${URL}?touch=1`, { waitUntil: 'load' })
await land.waitForFunction('!!window.__tmdTest', null, { timeout: 15000 })
await sleep(900)
// #10299's WATCH-chip intercept is a tall-portrait measurement; at 844x390 the
// canvas centre is clean on attract AND select (measured: two centre taps reach
// play, zero page errors). The bottom band is NOT the free point here — the
// MIC pill docks into it at select — so the centre is landscape's documented
// free tap, and an intercepted tap reads RED as a FAIL line like everywhere.
const landTapStart = async () => {
    const box = await (await land.$('canvas'))?.boundingBox()
    if (!box) { ok('canvas present for the landscape start tap', false, 'no canvas'); return }
    try {
        await land.tap('canvas', { position: { x: box.width / 2, y: box.height / 2 } })
    } catch (e) {
        ok('landscape start tap lands off any overlay pill', false, String(e.message || e).split('\n')[0])
    }
}
await landTapStart(); await sleep(300)
ok('landscape tap at attract lands on select', (await screenOf(land)) === 'select')
await landTapStart(); await sleep(500)
ok('landscape reaches play', (await screenOf(land)) === 'play')
const landRects = await land.evaluate(() => {
    const q = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right) } }
    return { mic: q('[data-voice-coop]'), type: q('[data-tmd-type-btn]'), page: q('[data-key="KeyB"]'), dpad: q('[data-vc="dpad"]'), do: q('[data-key="Space"]'), vh: innerHeight }
})
ok('landscape: both pills present', landRects.type !== null && landRects.mic !== null, JSON.stringify(landRects))
ok('landscape: TYPE clears every pad control (#12010)', !ov(landRects.type, landRects.page) && !ov(landRects.type, landRects.dpad) && !ov(landRects.type, landRects.do), JSON.stringify(landRects))
ok('landscape: MIC clears every pad control (#12010)', !ov(landRects.mic, landRects.page) && !ov(landRects.mic, landRects.dpad) && !ov(landRects.mic, landRects.do) && !ov(landRects.mic, landRects.type), JSON.stringify(landRects))
// "bottom stack" = the pair's bottoms within 80px of the viewport bottom —
// generous for a real notch's safe-area lift (--sab ~21px keeps TYPE at vh-65)
// and tight enough that an anchor-less pill jumping the screen reads red.
const landBand = (el) => !!el && el.b >= landRects.vh - 80
ok('landscape: the pair keeps the bottom stack (#12010)', landBand(landRects.type) && landBand(landRects.mic), JSON.stringify({ type: landRects.type, mic: landRects.mic, vh: landRects.vh }))
ok('landscape: TYPE stacks over MIC (one thumb row)', !!landRects.type && !!landRects.mic && landRects.type.b <= landRects.mic.t, JSON.stringify({ type: landRects.type, mic: landRects.mic }))

// ---- gap 2 (#12100): the landscape pad must not eat the playfield ----------
// At 844x390 the d-pad sits over the first wire lane's lower run (the panel's
// left bay) and PAGE/DO over the manual rail's COLOR MAP footer — measured,
// the bomb is literally half-hidden under the thumbs. The fix is the issue's
// third shape: the bar GHOSTS to BAR_GHOST (0.35) while idle (#7239's law for
// the whole bar, not just the stick) so the playfield reads through it, WAKES
// to full on the first touch, re-ghosts after IDLE_GHOST_MS — and the ghosted
// pad stays tappable (tap-to-start honesty). These gates pin all of it.
// Mutant (measured): drop `idleGhost` from TalkMeDown's VirtualControls — the
// bar rests at opacity 1 over the playfield: the ghost gate and the re-ghost
// gate both go red (52 pass / 2 fail), the wake gate stays trivially green.
const PAD_GHOST_MAX = 0.4 // BAR_GHOST is 0.35; slack for the 150ms fade mid-flight
const gap = await land.evaluate(() => {
    const c = document.querySelector('canvas')
    const cr = c.getBoundingClientRect()
    const sx = cr.width / 640, sy = cr.height / 360
    const box = (x, y, w, h) => ({ l: cr.left + x * sx, t: cr.top + y * sy, r: cr.left + (x + w) * sx, b: cr.top + (y + h) * sy })
    const q = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right) } }
    return {
        wireLane: box(8, 180, 112, 164),    // panel left bay, lower run (art x 8-120, y 180-344)
        railFooter: box(416, 260, 216, 84), // rail bottom band, the COLOR MAP footer (art x 416-632, y 260-344)
        dpad: q('[data-vc="dpad"]'), page: q('[data-key="KeyB"]'), do: q('[data-key="Space"]'),
        barOpacity: parseFloat(getComputedStyle(document.querySelector('[data-vc="1"]')).opacity),
    }
})
ok('landscape: the pad sits on the wire-lane / rail-footer playfield (the gap is real)',
    ov(gap.dpad, gap.wireLane) || ov(gap.page, gap.railFooter) || ov(gap.do, gap.railFooter), JSON.stringify(gap))
ok('landscape: the idle pad GHOSTS so the bomb reads through (#12100)', gap.barOpacity <= PAD_GHOST_MAX, `opacity=${gap.barOpacity}`)
await land.tap('[data-vc="dpad"]'); await sleep(250)
const woke = await land.evaluate(() => parseFloat(getComputedStyle(document.querySelector('[data-vc="1"]')).opacity))
ok('landscape: the pad WAKES to full on touch (#12100)', woke > 0.9, `opacity=${woke}`)
await sleep(1900)
const reghost = await land.evaluate(() => parseFloat(getComputedStyle(document.querySelector('[data-vc="1"]')).opacity))
ok('landscape: the pad re-ghosts after idle (#12100)', reghost <= PAD_GHOST_MAX, `opacity=${reghost}`)
ok('landscape: the ghosted pad stays tappable (tap-to-start honest)',
    await land.evaluate(() => getComputedStyle(document.querySelector('[data-vc="dpad"]')).pointerEvents) === 'auto')

// ---- desktop page: X stays exactly the desktop channel ----------------
const desk = await browser.newPage({ viewport: { width: 900, height: 760 } })
watch(desk, 'desk')
await desk.addInitScript(DECLINED_CONSENT)
await desk.goto(URL, { waitUntil: 'load' })
await desk.waitForFunction('!!window.__tmdTest', null, { timeout: 15000 })
await sleep(900)
await desk.keyboard.press('Space'); await sleep(250)
await desk.keyboard.press('Space'); await sleep(450)
ok('desktop reaches play', (await screenOf(desk)) === 'play')
ok('no TYPE pill on a keyboard box', (await typeUI(desk)).pill === false && (await desk.$('[data-tmd-type-btn]')) === null)
ok('no TYPE input on a keyboard box', (await typeUI(desk)).line === false)
await desk.keyboard.press('KeyX'); await sleep(150)
ok('desktop X still opens the line (untouched)', (await callLine(desk)).open === true)
await desk.keyboard.type('SET', { delay: 30 }); await sleep(100)
ok('desktop typing still intact', (await callLine(desk)).buf === 'set', JSON.stringify(await callLine(desk)))
await desk.keyboard.press('KeyX'); await sleep(150)
ok('X closes what X opened (untouched)', (await callLine(desk)).open === false)

ok('zero page errors across all three boxes', errs.length === 0, errs.join(' | '))

await browser.close()
console.log(`\ntmdphonecheck: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
