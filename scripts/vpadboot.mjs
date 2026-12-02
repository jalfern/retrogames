// vpadboot — the #384 step-1 mount gate, in one real browser.
//
// vpadcheck pins the *decision* (shouldUseStick + the registry's d-pad
// exceptions) in Node. This script pins the *mount*: every route this step
// touched boots with zero page errors, and once its pad is on screen the
// floating-stick zone is present exactly when the registry declares the stick
// — absent for the grid-/menu-driven d-pad exceptions (which may render the
// 150px d-pad or a title's own 2x2 corner pad; #384 only flips the stick
// default, it never re-shapes a title's own left control).
//
// Getting a title to the pad-on-screen state needs its own start gesture
// (tap, select-screen confirm, or a keyboard start), so a bounded ladder of
// generic gestures is tried until the left control appears. A synthetic
// (non-isTrusted) keydown is used for keyboard-only starts on purpose: it
// starts the game without tripping VirtualControls' hide-on-real-keyboard.
//
//   npm run dev          (another terminal, or point VPAD_URL at any dev server)
//   npm run vpadboot

import { launch, requireDevServer, Report } from './lib/harness.mjs'

const BASE = process.env.VPAD_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames`

// The routes #384/#420 touch, with the input method each registry entry
// declares ('stick' | 'dpad' | 'pointer'). A drift here (a silent revert of the
// default, a reason-less d-pad, or a pilot's method flipping) fails the boot,
// not just the Node pin.
const TOUCHED = [
    ['/mario', 'stick'], ['/ironkeep', 'stick'], ['/beezee', 'stick'],
    ['/lemmings', 'pointer'], ['/metroid', 'stick'], ['/polarity', 'stick'],
    ['/simcity-min', 'dpad'], ['/outpost', 'dpad'], ['/papers-please', 'dpad'],
    ['/lode-runner', 'stick'], ['/dogfight', 'stick'], ['/paperboy', 'stick'],
    ['/ten-deep', 'dpad'], ['/spy-hunter', 'stick'], ['/excitebike', 'stick'],
    ['/tetris', 'dpad'], ['/qbert', 'dpad'], ['/zelda', 'stick'],
    ['/minesweeper', 'dpad'], ['/bubble-bobble', 'stick'], ['/gauntlet', 'stick'],
    ['/four-halls', 'stick'], ['/smash-tv', 'stick'], ['/lunar-lander', 'stick'],
    ['/bards-tale', 'dpad'], ['/ssx', 'stick'], ['/prince-of-persia', 'stick'],
    ['/mario-classic', 'stick'], ['/pong', 'stick'], ['/invaders', 'stick'],
    ['/pacman', 'dpad'], ['/asteroids', 'stick'], ['/donkeykong', 'stick'],
    ['/centipede', 'stick'], ['/defender', 'stick'], ['/pitfall', 'stick'],
    ['/boulder-dash', 'stick'], ['/sonar', 'stick'], ['/momentum', 'stick'],
    ['/frogger', 'stick'], ['/tempest', 'stick'], ['/dig-dug', 'stick'],
    ['/adventure', 'stick'], ['/joust', 'stick'], ['/arkanoid', 'stick'],
    ['/missile-battle', 'stick'],
    ['/mario-kart', 'stick'], ['/comet-drift', 'stick'],
    ['/comet-drift-hd', 'stick'], ['/emberwood', 'stick'],
    ['/britannia', 'dpad'],
]

// #906: the drawn face buttons must say the game's verbs — the exact list of
// labels, in draw order (B left, A right), for the games Jon plays most.
const VERBS = {
    '/momentum': ['JUMP'],
    '/comet-drift': ['DRIFT'],
    '/comet-drift-hd': ['DRIFT'],
    '/emberwood': ['BOMB', 'ACT'],
    '/mario-kart': ['DRIFT', 'ITEM'],
}

// The left control VirtualControls renders, tagged with data-vc (the
// component's own testable-markup convention):
//   stick       the legacy floating stick (anchors under the thumb)
//   fixedstick  the always-visible fixed stick (method 'stick')
//   dpadgate    the #439 diamond-gate stick (method 'dpad' + ways)
//   dpad        the legacy fixed d-pad (layout 'dpad' without ways)
//   diag        the 2x2 corner pad (Q*BERT's diag prop)
// A 'stick' registry method renders `stick` or `fixedstick`; a 'dpad' method
// renders one of the three d-pad shapes; a 'pointer' method renders none (the
// canvas is the control surface).
const STICK_VCS = ['stick', 'fixedstick']
const DPAD_VCS = ['dpadgate', 'dpad', 'diag']
const LEFT_VCS = [...STICK_VCS, ...DPAD_VCS]

async function leftCtrl(page) {
    const vcs = await page.evaluate(() =>
        [...document.querySelectorAll('[data-vc]')].map((d) => d.getAttribute('data-vc')))
    return {
        stick: vcs.some((v) => STICK_VCS.includes(v)),
        any: vcs.some((v) => LEFT_VCS.includes(v)),
    }
}

// #2095: the #1711 consent gate raises when a title's start gesture reaches
// humanStart with the store live and the player undecided (every fresh CI
// profile), swallows the ladder's taps, and /gauntlet never leaves attract —
// so no pad ever mounts. Seed the honest DECLINED answer before page scripts:
// plan.ask goes false, no gate. (gauntletplay keeps clicking the real button —
// the gate's own behaviour stays proven there.)
const DECLINED_CONSENT = () => {
    try { localStorage.setItem('retrogames-consent-v1', JSON.stringify({ anon: { motion: false, voice: false, at: Date.now() } })) } catch { /* private mode */ }
}

// Try generic start gestures until a left control is on screen. Bounded, so a
// title that never gets there fails loudly instead of hanging the gate.
async function enterPlay(page) {
    const steps = [
        async () => page.touchscreen.tap(215, 320),          // touch start
        async () => page.evaluate(() => {                    // keyboard start (non-isTrusted)
            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight', bubbles: true }))
            window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowRight', bubbles: true }))
        }),
        async () => page.touchscreen.tap(380, 300),          // select-screen confirm (right side)
        async () => page.evaluate(() => {                    // one more keyboard start
            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true }))
            window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', bubbles: true }))
        }),
    ]
    for (const step of steps) {
        await step()
        await page.waitForTimeout(1200)
        if ((await leftCtrl(page)).any) return
    }
}

await requireDevServer(BASE + '/mario')
const browser = await launch()
const r = new Report('vpadboot')

for (const [path, method] of TOUCHED) {
    const errors = []
    const page = await browser.newPage({
        viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
    })
    page.setDefaultTimeout(60000)
    await page.addInitScript(DECLINED_CONSENT) // #2095
    page.on('pageerror', e => errors.push(String(e.message).slice(0, 200)))
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)) })
    try {
        await page.goto(BASE + path, { waitUntil: 'load' })
        await page.waitForSelector('canvas', { timeout: 20000 })
        await page.waitForTimeout(800) // let the mount settle past the first frames
        await enterPlay(page)
        const { stick, any } = await leftCtrl(page)
        const pageErrors = errors.filter(e => !e.startsWith('console:'))
        r.check(`${path} boots with zero page errors`, pageErrors.length === 0, pageErrors.join(' | ').slice(0, 300))
        if (errors.some(e => e.startsWith('console:')))
            r.info(`${path} console.error`, errors.filter(e => e.startsWith('console:')).join(' | ').slice(0, 200))
        const isPointer = method === 'pointer'
        r.check(`${path} pad is on screen`, any === !isPointer,
            isPointer ? 'pointer game: no left control (tap the field)' : 'no left control after the start ladder')
        r.check(`${path} stick zone ${method === 'stick' ? 'present' : 'absent'}`, stick === (method === 'stick'),
            `stick=${stick} expected=${method === 'stick'}`)
        // #734/#745: the DRAWN action buttons must be tappable — the topmost
        // element at each button's centre is inside the action zone, not chrome
        // overlapping it. (The bottom-right mute toggle once covered the A
        // button's right edge: a tap on A muted the game instead of firing.)
        const tapOk = await page.evaluate(() => {
            const zone = document.querySelector('[data-vc="actzone"]')
            if (!zone) return { pad: false, bad: [], labels: [] }
            const bad = []
            for (const btn of zone.children) {
                const b = btn.getBoundingClientRect()
                const el = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
                if (!zone.contains(el)) bad.push(btn.textContent.trim() + '->' + ((el && el.tagName) || 'null'))
            }
            return { pad: true, bad, labels: [...zone.children].map((b) => b.textContent.trim()) }
        })
        if (tapOk.pad)
            r.check(`${path} action buttons are tappable (no chrome overlap)`, tapOk.bad.length === 0, tapOk.bad.join(' '))
        if (VERBS[path]) {
            r.check(`${path} face buttons say the game's verbs`, JSON.stringify(tapOk.labels) === JSON.stringify(VERBS[path]),
                `drawn ${JSON.stringify(tapOk.labels)}, want ${JSON.stringify(VERBS[path])}`)
        }
    } catch (e) {
        r.check(`${path} boots with zero page errors`, false, String(e.message).slice(0, 200))
        r.check(`${path} pad is on screen`, false, 'boot failed')
        r.check(`${path} stick zone ${method === 'stick' ? 'present' : 'absent'}`, false, 'boot failed')
    } finally {
        await page.close()
    }
}

// #1221: iPhone landscape is the collision viewport — the canvas letterboxes
// side-only, so shell chrome and the watermark sit over the playfield and the
// pad. Pin the fixes in a real 844x390 phone: one clean d-pad cross (4 arm
// children, no phantom stick base/dot), one labelled action button, and no
// JALFERN.COM mark anywhere on screen during play.
{
    const errors = []
    const page = await browser.newPage({
        viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
    })
    page.setDefaultTimeout(60000)
    await page.addInitScript(DECLINED_CONSENT) // #2095 — every boot path, one law
    page.on('pageerror', e => errors.push(String(e.message).slice(0, 200)))
    try {
        await page.goto(BASE + '/britannia', { waitUntil: 'load' })
        await page.waitForSelector('canvas', { timeout: 20000 })
        await page.waitForTimeout(1200)
        await page.touchscreen.tap(422, 195)
        await page.waitForSelector('[data-vc="dpad"]', { timeout: 15000 }).catch(() => null)
        // #4471 — nightly 46712767031 read children=1 on this pin, and local
        // replay says it is NO flake: #4325 (#4323 stage 1) replaced the four
        // pill arms with ONE moulded <CrossVisual> (data-vc="dpadcross").
        // The pin counted the dead DOM shape. Re-anchor to the mould law:
        // the cross is complete when the moulded visual lands (wait for the
        // hook), and cleanliness = exactly one child — a stray stick base or
        // centre dot (the #1221 phantom) still shows up as a second child.
        await page.waitForSelector('[data-vc="dpad"] [data-vc="dpadcross"]', { timeout: 15000 }).catch(() => null)
        const g = await page.evaluate(() => {
            const dpad = document.querySelector('[data-vc="dpad"]')
            const zone = document.querySelector('[data-vc="actzone"]')
            const mark = [...document.querySelectorAll('h1')].find((h) => h.textContent.includes('JALFERN.COM'))
            return {
                dpads: document.querySelectorAll('[data-vc="dpad"]').length,
                arms: dpad ? dpad.children.length : -1,
                cross: dpad ? dpad.querySelectorAll('[data-vc="dpadcross"]').length : -1,
                labels: zone ? [...zone.children].map((b) => b.textContent.trim()) : [],
                mark: !!mark,
            }
        })
        r.check('#1221 britannia renders exactly one d-pad', g.dpads === 1, `dpads=${g.dpads}`)
        r.check('#1221 d-pad is one clean cross (moulded visual, no phantom stick)',
            g.arms === 1 && g.cross === 1, `children=${g.arms}, cross=${g.cross} (a 2nd child is the stray stick base/dot; the mould is one child, #4323)`)
        r.check("#1221 action pad shows one labelled button: GATE", JSON.stringify(g.labels) === JSON.stringify(['GATE']), `drawn ${JSON.stringify(g.labels)}`)
        r.check('#1221 no JALFERN.COM watermark over the playfield (footer: none)', g.mark === false, 'footer mark still on screen')
        r.check('#1221 britannia landscape boots with zero page errors', errors.length === 0, errors.join(' | ').slice(0, 300))
    } catch (e) {
        r.check('#1221 britannia landscape page', false, String(e.message).slice(0, 200))
    } finally {
        await page.close()
    }
}

await r.exit(browser)
