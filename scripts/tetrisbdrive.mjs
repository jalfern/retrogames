// tetrisbdrive — the B-TYPE flow (#4265) driven by REAL key/tap events in a
// real browser: attract -> B -> GAME TYPE -> LEVEL/HEIGHT -> play, rubble
// painted, the LINES countdown, the 25th clear paying the bonus, and a
// restart that keeps the mode. Menu steps come from both keyboard AND fat
// tap buttons; the DEV hook only reads state and seeds the win-the-game
// situation. Zero page errors throughout.

import { launch, openGame, Report } from './lib/harness.mjs'

const URL = process.env.TETRIS_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/tetris`
const FX = 88, FY = 48, CELL = 8

const r = new Report('tetrisbdrive')
const HARD_DEADLINE = setTimeout(() => { console.error('tetrisbdrive: hard deadline hit — the page wedged'); process.exit(1) }, 240000)
const browser = await launch()
const page = await openGame(browser, { url: URL, viewport: { width: 900, height: 760 }, hook: '__tetrisTest' })
const probe = () => page.evaluate(() => window.__tetrisTest.probe())
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

const settle = async (pred, ms = 4000) => {
    for (let t = 0; t < ms; t += 50) {
        const p = await probe()
        if (pred(p)) return p
        await page.waitForTimeout(50)
    }
    return probe()
}
const key = async (k, ms = 80) => { await page.keyboard.press(k); await page.waitForTimeout(ms) }
const toAttract = async () => {
    await page.reload()
    await page.waitForFunction(() => window.__tetrisTest && window.__tetrisTest.probe().screen === 'attract', null, { timeout: 15000 })
}

// 1. any key still starts the OLD game instantly (tap-to-start contract kept)
let p = await settle((s) => s.screen === 'attract', 2000)
r.check('attract is up', p.screen === 'attract', p.screen)
await key('ArrowLeft')
p = await settle((s) => s.screen === 'play')
r.check('any key still starts A instantly (contract intact)', p.screen === 'play' && p.mode === 'A', `${p.screen} mode ${p.mode}`)

// 2. B opens GAME TYPE; a TAP on the B button picks it (phones, no keyboard)
await toAttract()
await key('KeyB')
p = await settle((s) => s.screen === 'type')
r.check('B from the attract opens GAME TYPE', p.screen === 'type', p.screen)
r.check('type screen renders both fat tap buttons', await page.evaluate(() => !!document.querySelector('[data-q="type-A"]') && !!document.querySelector('[data-q="type-B"]')))
// #4267 — the setup screens are drawn IN the canvas (3x5 block font; the
// selected option lit white, the other dim #787878). Canvas art appears one
// paint AFTER state flips and headless rAF isn't evenly spaced, so poll the
// bands (all three read in ONE atomic evaluate) until they match, then grade
// the polled value: a DOM-only overlay (the pre-#4267 regression) never
// lights the bands and still fails on timeout.
const bands = () => page.evaluate(() => {
    const cv = document.querySelector('canvas[data-tetris-stage]')
    const g = cv.getContext('2d', { willReadFrequently: true })
    const lit = (y0, y1) => {
        const d = g.getImageData(0, y0, 256, y1 - y0).data
        let n = 0
        for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 200 && d[i + 2] > 200) n++
        return n
    }
    return { title: lit(24, 35), a: lit(76, 87), b: lit(116, 127), h: lit(104, 115) }
})
const bandsUntil = async (pred, ms = 2000) => {
    for (let t = 0; t < ms; t += 50) {
        const v = await bands()
        if (pred(v)) return v
        await page.waitForTimeout(50)
    }
    return bands()
}
let bd = await bandsUntil((v) => v.title > 100 && v.a > 100 && v.b < 30)
r.check('GAME TYPE is painted IN the canvas, A lit B dim', bd.title > 100 && bd.a > 100 && bd.b < 30, `title ${bd.title} / A ${bd.a} / B ${bd.b}`)
await page.click('[data-q="type-B"]')
p = await settle((s) => s.sel.type === 'B')
r.check('tapping B-TYPE selects it', p.sel.type === 'B', p.sel.type)
bd = await bandsUntil((v) => v.b > 100 && v.a < 30)
r.check('the lighting follows the tap (B lit, A dim)', bd.b > 100 && bd.a < 30, `A ${bd.a} / B ${bd.b}`)
await page.click('[data-q="next"]')
p = await settle((s) => s.screen === 'level')
r.check('the OK pill advances to LEVEL/HEIGHT', p.screen === 'level', p.screen)
bd = await bandsUntil((v) => v.title > 100 && v.h > 100) // h: the HEIGHT row — pins it to the LEVEL screen, not a stale GAME TYPE frame
r.check('LEVEL/HEIGHT rows are painted IN the canvas', bd.title > 100 && bd.h > 100, `title ${bd.title} / HEIGHT ${bd.h}`)
r.check('the HEIGHT row appears for B', await page.evaluate(() => !!document.querySelector('[data-q="height"]')))

// 3. keyboard mirrors: LEVEL 5 / HEIGHT 3, START pill into a real B well
for (let i = 0; i < 5; i++) await key('ArrowRight', 40)
for (let i = 0; i < 3; i++) await key('ArrowDown', 40)
p = await settle((s) => s.sel.level === 5 && s.sel.height === 3)
r.check('arrows set LEVEL 5 / HEIGHT 3', p.sel.level === 5 && p.sel.height === 3, `${p.sel.level}/${p.sel.height}`)
await page.click('[data-q="start"]')
p = await settle((s) => s.screen === 'play' && s.mode === 'B')
r.check('START plays B-TYPE L5 H3', p.screen === 'play' && p.mode === 'B' && p.height === 3 && p.level === 5, `${p.screen} ${p.mode} L${p.level} H${p.height}`)
r.check('LINES starts at the countdown 25', p.linesRemain === 25, String(p.linesRemain))
const grayCells = async () => page.evaluate(({ FX, FY, CELL }) => {
    const cv = document.querySelector('canvas[data-tetris-stage]')
    const g = cv.getContext('2d', { willReadFrequently: true })
    let lit = 0
    for (let c = 0; c < 10; c++) {
        const px = g.getImageData(FX + c * CELL + 4, FY + 19 * CELL + 4, 1, 1).data
        if (px[0] > 60 || px[1] > 60 || px[2] > 60) lit++
    }
    return lit
}, { FX, FY, CELL })
// the first painted frame of the new well can trail the state flip (same
// settle doctrine as tetrisplay) — grade once the picture stops changing
let litNow = 0
for (let t = 0; t < 4000 && litNow < 6; t += 50) { litNow = await grayCells(); await page.waitForTimeout(50) }
r.check('the bottom row shows HEIGHT rubble painted (>=6 of 10 cells lit)', litNow >= 6, `lit ${litNow}`)

// 4. the 25th clear ends the game and pays the manual bonus
await page.evaluate(() => window.__tetrisTest.seedBWin())
await page.keyboard.down('ArrowDown')
p = await settle((s) => s.complete || s.screen === 'over', 8000)
await page.keyboard.up('ArrowDown')
r.check('the seeded 25th line completes the game', p.complete === true && p.over === true, `complete=${p.complete} over=${p.over}`)
r.check('score carries the single (40 x 6) + LEVEL/HEIGHT bonus (5+3)x1000', p.score === 40 * 6 + (5 + 3) * 1000, `score ${p.score} (expect ${40 * 6 + 8000})`)
p = await settle((s) => s.screen === 'over', 4000)
r.check('the over screen carries the finished game', p.screen === 'over')

// 5. restart keeps the mode
await page.waitForTimeout(900)
await key('Enter')
p = await settle((s) => s.screen === 'play' && s.mode === 'B')
r.check('ENTER runs it back — still B-TYPE, countdown back to 25', p.screen === 'play' && p.mode === 'B' && p.linesRemain === 25, `${p.screen} ${p.mode} ${p.linesRemain}`)

r.check('zero page errors', errors.length === 0, errors.join(' | '))
clearTimeout(HARD_DEADLINE)
await browser.close()
r.exit()
