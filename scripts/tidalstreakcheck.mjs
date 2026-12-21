// tidalstreakcheck — #9375 scout round: the RECORD BOOK was a flat ledger.
//
// The scout's reproduce-first (play legs, 2026-12-20): two CONSECUTIVE record
// runs on SUNNY (2:14.94 then 2:07.91) and the picker's book row still read
// `SUNNY 2:07.91` in the same plain style as a months-old best — no streak
// mark anywhere; the finish pill celebrated the moment but never the run of
// records behind it. WR64's trial book carried the improvement, not just the
// time. This check pins the streak law end to end on real keys:
//   1. a first record books with NO chip (a streak of one is not a streak);
//   2. the second consecutive record books `×2` on the row AND the card pill
//      names `STREAK ×2`; the third books `×3`;
//   3. a run that does not beat the book zeroes the ledger — row chip gone,
//      streak key gone from the machine;
//   4. RESET BOOK erases the streak with the book (one ledger, one erase);
//   5. regression: race mode never writes a streak byte.
// The steering brain is the proven playlegs pattern: Node-side decisions,
// real keyboard events, 80 sim steps per decision (~130 s runs). The record
// legs seed the book slower than any honest run so the streak law is
// deterministic — seeding moves `prev`, never the ledger. Sim is frozen by
// design; tidalcheck owns the laws. Advisory lane tool (#3104 rung 3).
// Needs `npm run dev`; DEV_PORT selects it.
import { openGame, launch } from './lib/harness.mjs'

const BASE = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames`
const browser = await launch()
const out = []
const ok = (n, c, x = '') => { out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`); if (!c) process.exitCode = 1 }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

try {
    const page = await openGame(browser, { url: `${BASE}/tidal-rush?lite=1`, hook: '__tidalTest', viewport: { width: 1000, height: 700 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.waitForFunction('window.__game', { timeout: 20000 })
    ok('boots clean', errors.length === 0, errors.join(';'))
    const probe = () => page.evaluate(() => window.__tidalTest.probe())
    const screen = async () => (await probe()).screen
    const chip = (label) => page.locator(`button:text-is("${label}")`).first()
    const clearBook = () => page.evaluate(() => {
        for (const k of Object.keys(localStorage)) if (k.startsWith('tidalrush.tt.')) localStorage.removeItem(k)
    })
    const seedBest = (t) => page.evaluate((v) => localStorage.setItem('tidalrush.tt.sunny', String(v)), t)
    const streakKey = () => page.evaluate(() => localStorage.getItem('tidalrush.tt.streak.sunny'))
    // the book row's streak chip, read off the DOM
    const rowChip = () => page.evaluate(() => {
        const el = document.querySelector('[data-tt-streak]')
        return el ? el.textContent.trim() : null
    })
    const cardText = () => page.evaluate(() => document.body.textContent)

    // the playlegs brain: real key events, one decision per 80 sim steps
    const held = new Set()
    const setKey = async (code, on) => {
        if (on && !held.has(code)) { held.add(code); await page.keyboard.down(code) }
        else if (!on && held.has(code)) { held.delete(code); await page.keyboard.up(code) }
    }
    const releaseAll = async () => { for (const c of held) await page.keyboard.up(c); held.clear() }
    const runToLine = async (maxMs = 150000) => {
        const t0 = Date.now()
        const last = { lx: 0, lz: 0, stuck: 0 }
        while (Date.now() - t0 < maxMs) {
            const s = await page.evaluate(() => {
                const T = window.__tidalTest
                for (let k = 0; k < 8; k++) T.step(10)
                return { probe: T.probe(), craft: T.craft() }
            })
            if (s.probe.screen !== 'play') { await releaseAll(); return s.probe }
            const c = s.craft
            if (c && c.gate >= 0) {
                const nx = c.side < 0 ? c.tz : -c.tz
                const nz = c.side < 0 ? -c.tx : c.tx
                const want = Math.atan2(c.gx + nx * 3.5 - c.x, c.gz + nz * 3.5 - c.z)
                let err = want - c.heading
                while (err > Math.PI) err -= 2 * Math.PI
                while (err < -Math.PI) err += 2 * Math.PI
                await setKey('ArrowLeft', err > 0.06)
                await setKey('ArrowRight', err < -0.06)
                await setKey('ArrowUp', true)
                last.stuck = Math.hypot(c.x - last.lx, c.z - last.lz) < 0.02 ? last.stuck + 1 : 0
                last.lx = c.x; last.lz = c.z
                if (last.stuck > 60) {
                    await page.evaluate(() => {
                        const T = window.__tidalTest, c = T.craft()
                        T.place([{ id: 0, x: c.gx - c.tx * 18, z: c.gz - c.tz * 18, heading: Math.atan2(c.tx, c.tz), speed: 8 }])
                    })
                    last.stuck = 0
                }
            }
            await wait(30)
        }
        await releaseAll()
        return await probe()
    }
    const runTT = async () => {
        await chip('TIME TRIAL').click()
        await wait(300)
        await page.keyboard.press('Space')
        await wait(600)
        const fin = await runToLine()
        await wait(900) // the card slams in
        return fin
    }
    const backToBay = async () => {
        await chip('BACK TO BAY').click()
        await wait(600)
    }

    await wait(1200)
    await clearBook()

    // --- 1. first record: no chip (a streak of one is not a streak) ---
    let fin = await runTT()
    ok('tt run 1 reaches the line', fin.screen === 'over', `t=${fin.t}`)
    ok('card names the first record', (await cardText()).includes('FIRST RUN ON THIS MACHINE'))
    await backToBay()
    ok('book row carries no chip on a streak of one', (await rowChip()) === null, `chip=${await rowChip()}`)
    ok('streak books 1', (await streakKey()) === '1', `key=${await streakKey()}`)

    // --- 2. consecutive records: ×2 then ×3 on row and card ---
    // the book is seeded slower than any honest run, so the record legs are
    // deterministic (a brain that stalls once must not flake the streak law):
    // the streak counts consecutive RECORD runs, and seeding only moves
    // `prev`, never the ledger.
    await seedBest(200)
    fin = await runTT()
    ok('tt run 2 reaches the line', fin.screen === 'over', `t=${fin.t}`)
    ok('card names the streak', (await cardText()).includes('STREAK ×2'))
    await backToBay()
    ok('book row chips ×2', (await rowChip()) === '×2', `chip=${await rowChip()}`)

    await seedBest(200)
    fin = await runTT()
    ok('tt run 3 reaches the line', fin.screen === 'over', `t=${fin.t}`)
    ok('card names ×3', (await cardText()).includes('STREAK ×3'))
    await backToBay()
    ok('book row chips ×3', (await rowChip()) === '×3', `chip=${await rowChip()}`)

    // --- 3. a run that does not beat the book zeroes the ledger ---
    await seedBest(45)
    fin = await runTT()
    ok('tt run 4 reaches the line', fin.screen === 'over', `t=${fin.t}`)
    const t4 = await cardText()
    ok('card shows the unbeatable book, no record', t4.includes('BEST 0:45.00') && !t4.includes('NEW RECORD'))
    await backToBay()
    ok('book row drops the chip', (await rowChip()) === null, `chip=${await rowChip()}`)
    ok('streak key gone from the machine', (await streakKey()) === null, `key=${await streakKey()}`)

    // --- 4. RESET BOOK erases the streak with the book ---
    // two taps — the first arms (the label turns red ink), the second erases;
    // the locator must match BOTH labels or the second tap re-arms instead.
    await page.evaluate(() => localStorage.setItem('tidalrush.tt.streak.sunny', '4'))
    const resetBtn = page.locator('button', { hasText: /RESET BOOK|TAP AGAIN/ }).first()
    await resetBtn.click()
    await wait(300)
    await resetBtn.click()
    await wait(500)
    ok('RESET BOOK erases the streak', (await streakKey()) === null, `key=${await streakKey()}`)
    ok('RESET BOOK empties the book', !(await cardText()).match(/SUNNY \d/))

    // --- 5. regression: race mode never writes a streak byte ---
    await chip('RACE').click()
    await wait(250)
    await chip('SUNNY BAY').click()
    await wait(250)
    await page.keyboard.press('Space')
    await wait(600)
    await page.evaluate(() => { const T = window.__tidalTest; for (let k = 0; k < 40; k++) T.step(10) })
    await page.keyboard.press('Escape')
    await wait(400)
    ok('race mode writes no streak byte', (await streakKey()) === null, `key=${await streakKey()}`)

    ok('zero pageerrors', errors.length === 0, errors.join(';'))
    await releaseAll()
    await page.close()
} catch (e) {
    out.push(`ERROR ${e.message}`)
    process.exitCode = 1
} finally {
    await browser.close({ runBeforeUnload: false }).catch(() => {})
    console.log(out.join('\n'))
}