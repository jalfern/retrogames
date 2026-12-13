// tidalseriescheck — #6792 item 4: the BAY SERIES attract chips on real touch.
//
// The attract picker has two chip rows — SUNNY/STORM BAY and RACE/BAY SERIES —
// wired as React buttons whose onPointerDown stopPropagation keeps the root's
// tap-to-start from firing on a chip (#6777's pad-up pipeline: a tap on the
// water takes the seat, a tap on a chip only picks). Nobody had driven that
// flow end-to-end with real touch: this check taps the chips with CDP touch
// events on a phone viewport and proves, through the sim and the HUD:
//   1. the STORM BAY chip tap selects the bay — the attract preview re-rolls
//      to the storm sea (probe().stage), and the race does NOT start
//   2. the BAY SERIES chip tap selects the season (chip highlights, the hint
//      band reads BAYS ALTERNATE), and the race still does NOT start
//   3. a tap on the water takes the seat — screen flips to 'play'
//   4. the season reaches the RACE: race 1 rides the tapped bay
//      (probe().stage === 'storm') and the HUD season chip reads
//      SERIES 1/4 — the chip that is empty in RACE mode (#6168), so its
//      text is the proof modeRef survived the tap-to-start
// Legs 1–2 are the regression signal: if a chip tap ever leaks to the root
// handler (or onClick stops landing on touch), the seat is taken with the
// wrong bay/mode and this check goes red.
// Advisory lane tool (#6792). Needs `npm run dev`; DEV_PORT selects the port.
import { openGame, launch } from './lib/harness.mjs'

const BASE = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames`
const browser = await launch()
const out = []
const ok = (n, c, x = '') => { out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
try {
    const page = await openGame(browser, {
        url: `${BASE}/tidal-rush?lite=1`, hook: '__tidalTest', touch: true,
        viewport: { width: 420, height: 800 },
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.waitForFunction('window.__game', { timeout: 20000 })
    ok('boots clean', errors.length === 0, errors.join(';'))

    const cdp = await page.context().newCDPSession(page)
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts })
    const probe = async () => { try { return await page.evaluate(() => window.__tidalTest.probe()) } catch { return null } }
    // a real tap: CDP touchStart + touchEnd on the chip's centre — the same
    // events a thumb generates; the browser synthesizes the click that lands
    // the chip's onClick
    const tapChip = async (text) => {
        const loc = page.locator(`button:has-text("${text}")`).first()
        let b = null
        try { b = await loc.boundingBox({ timeout: 4000 }) } catch { /* missing chip */ }
        if (!b) return false
        await touch('touchStart', [{ x: b.x + b.width / 2, y: b.y + b.height / 2, id: 9 }])
        await wait(60)
        await touch('touchEnd', [])
        return true
    }

    await page.waitForFunction(() => window.__tidalTest.probe().screen === 'attract', { timeout: 5000 })
    const p0 = await probe()

    // --- 1. the bay chip: picks, never seats ---------------------------------
    const tappedStorm = await tapChip('STORM BAY')
    await wait(350)
    const p1 = await probe()
    ok('STORM BAY chip tap picks the bay (preview re-rolls to the storm sea)',
        tappedStorm && !!p1 && p1.stage === 'storm',
        `stage ${p0 && p0.stage} → ${p1 && p1.stage}${tappedStorm ? '' : ' (chip not found)'}`)
    ok('chip tap does not take the seat (screen stays attract)',
        !!p1 && p1.screen === 'attract', `screen=${p1 && p1.screen}`)

    // --- 2. the season chip: picks, never seats ------------------------------
    const tappedSeries = await tapChip('BAY SERIES')
    await wait(350)
    const seriesChipClass = await page.locator('button:has-text("BAY SERIES")').first()
        .getAttribute('class').catch(() => '')
    const hintHasAlternates = await page.locator('p', { hasText: 'BAYS ALTERNATE' }).count() > 0
    const p2 = await probe()
    ok('BAY SERIES chip tap picks the season (chip lit, hint reads BAYS ALTERNATE)',
        tappedSeries && /border-yellow-300/.test(seriesChipClass || '') && hintHasAlternates,
        `lit=${/border-yellow-300/.test(seriesChipClass || '')} hint=${hintHasAlternates}${tappedSeries ? '' : ' (chip not found)'}`)
    ok('season chip tap does not take the seat (screen stays attract)',
        !!p2 && p2.screen === 'attract', `screen=${p2 && p2.screen}`)

    // --- 3. a tap on the water takes the seat --------------------------------
    // (210, 640): below the whole text stack — the container is
    // pointer-events-none, so the root div's tap-to-start is what answers
    await touch('touchStart', [{ x: 210, y: 640, id: 9 }])
    await touch('touchEnd', [])
    let seated = true
    try {
        await page.waitForFunction(() => window.__tidalTest.probe().screen === 'play', { timeout: 5000 })
    } catch { seated = false }
    ok('a tap on the water takes the seat (screen flips to play)', seated)
    if (!seated) {
        ok('race 1 rides the tapped bay', false, 'never seated — nothing to measure')
        ok('HUD season chip reads SERIES 1/4', false, 'never seated — nothing to measure')
    } else {
        await wait(4200) // countdown + settle, as tidalpadcheck waits it
        // --- 4. the season + bay reach the race -------------------------------
        const p3 = await probe()
        ok('race 1 rides the tapped bay (probe().stage)',
            !!p3 && p3.stage === 'storm', `stage=${p3 && p3.stage}`)
        const seasonText = await page.locator('xpath=//div[starts-with(text(),"LAP")]/following-sibling::div[1]')
            .textContent({ timeout: 4000 }).catch(() => null)
        ok('HUD season chip reads SERIES 1/4 (empty in RACE mode — #6168)',
            (seasonText || '').trim() === 'SERIES 1/4', `chip="${(seasonText || '').trim()}"`)
    }

    ok('no page errors through the run', errors.length === 0, errors.join(';'))
} finally {
    await browser.close()
}
console.log(out.join('\n'))
console.log(out.every((l) => l.startsWith('PASS')) ? 'SERIESCHECK GREEN' : 'SERIESCHECK RED')
process.exitCode = out.every((l) => l.startsWith('PASS')) ? 0 : 1