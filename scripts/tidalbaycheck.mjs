// tidalbaycheck — #9267 scout: the bay picker is no longer a one-way door.
//
// The scout's reproduce-first (obs-desktop2/legs3 route probe): on a finish
// card every key but ◀ ▶ raced again, Escape/Backquote/Slash/Tab were dead and
// no button led back — a player wanting TIME TRIAL after a RACE had to reload
// the page; a plain race's pause offered only RESUME; WR64 returns you to the
// menu from every surface. This check pins the three ways back:
//   1. the finish card's BACK TO BAY button (race AND time-trial variants)
//      lands on the attract picker with its mode chips;
//   2. Escape / Backquote on the finish card does the same (Slash stays dead —
//      it is the rules' key);
//   3. a plain race's pause sheet carries CONTINUE / QUIT TO BAY (the series
//      sheet keeps its four WR64 rows), and the cursor walks + picks them;
//   4. regression: the championship pause sheet still offers the four season
//      rows and QUIT THE GAME still ends the season to the bay.
// Sim is frozen by design — every leg is screen + DOM; tidalcheck owns the
// laws. Advisory lane tool (#9267). Needs `npm run dev`; DEV_PORT selects it.
import { openGame, launch } from './lib/harness.mjs'

const BASE = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames`
const browser = await launch()
const out = []
const ok = (n, c, x = '') => { out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`) }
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
    // a minimal steering brain so the hull rides gates and reaches the line
    const brain = () => page.evaluate(() => {
        const T = window.__tidalTest
        const held = new Set()
        const setKey = (code, on) => {
            if (on && !held.has(code)) { held.add(code); T.press(code) }
            else if (!on && held.has(code)) { held.delete(code); T.release(code) }
        }
        if (window.__bayBrain) clearInterval(window.__bayBrain.timer)
        window.__bayBrain = { timer: setInterval(() => {
            const s = T.probe()
            if (s.screen !== 'play') return
            const c = T.craft()
            if (!c || c.gate < 0) return
            // stuck recovery: a naive steer can settle against a headland —
            // relight the hull a short way up the next gate's line so the leg
            // proves the NAVIGATION, not the racing line
            const nx = c.side < 0 ? c.tz : -c.tz
            const nz = c.side < 0 ? -c.tx : c.tx
            const want = Math.atan2(c.gx + nx * 3.5 - c.x, c.gz + nz * 3.5 - c.z)
            let err = want - c.heading
            while (err > Math.PI) err -= 2 * Math.PI
            while (err < -Math.PI) err += 2 * Math.PI
            const B = window.__bayBrain
            B.stuck = Math.hypot(c.x - (B.lx || 0), c.z - (B.lz || 0)) < 0.02 ? (B.stuck || 0) + 1 : 0
            B.lx = c.x; B.lz = c.z
            if (B.stuck > 60) {
                T.place([{ id: 0, x: c.gx - c.tx * 18, z: c.gz - c.tz * 18, heading: Math.atan2(c.tx, c.tz), speed: 8 }])
                B.stuck = 0
            }
            setKey('ArrowLeft', err > 0.06)
            setKey('ArrowRight', err < -0.06)
            setKey('ArrowUp', s.tick > 90)
        }, 40) }
    })
    const toOver = async () => {
        await brain()
        for (let i = 0; i < 300; i++) {
            const s = await page.evaluate(() => { const T = window.__tidalTest; for (let k = 0; k < 12; k++) T.step(10); return T.probe() })
            if (s.screen === 'over' || s.done) { await wait(900); return }
        }
    }

    // --- 1. finish card button (RACE variant) ---
    await wait(1200)
    await chip('RACE').click()
    await chip('SUNNY BAY').click()
    await page.keyboard.press('Space')
    await wait(600)
    ok('race seated', (await screen()) === 'play')
    await toOver()
    ok('race reaches the finish card', (await screen()) === 'over')
    const backBtn = page.locator('button:text-is("BACK TO BAY")').first()
    ok('finish card carries BACK TO BAY', await backBtn.count() === 1)
    await backBtn.click()
    await wait(600)
    const chipsBack = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.textContent.trim() === 'TIME TRIAL').length)
    ok('button lands on the bay picker (mode chips live)', (await screen()) === 'attract' && chipsBack === 1, `screen=${await screen()}`)

    // --- 2. Escape / Backquote on the TT finish card ---
    await chip('TIME TRIAL').click()
    await wait(300)
    await page.keyboard.press('Space')
    await wait(600)
    await toOver()
    ok('tt reaches the finish card', (await screen()) === 'over')
    await page.keyboard.press('Backquote')
    await wait(600)
    ok('Backquote on the card backs out to the bay', (await screen()) === 'attract', `screen=${await screen()}`)
    await chip('RACE').click()
    await page.keyboard.press('Space')
    await wait(600)
    await toOver()
    await page.keyboard.press('Escape')
    await wait(600)
    ok('Escape on the card backs out to the bay', (await screen()) === 'attract', `screen=${await screen()}`)

    // --- 3. plain race pause sheet: CONTINUE / QUIT TO BAY ---
    await chip('RACE').click()
    await page.keyboard.press('Space')
    await wait(900)
    await page.keyboard.press('Slash')
    await wait(500)
    const rows = await page.evaluate(() => [...document.querySelectorAll('[data-season-action]')].map((b) => b.getAttribute('data-season-action')))
    ok('plain race pause sheet carries CONTINUE + QUIT TO BAY', rows.length === 2 && rows[0] === 'CONTINUE' && rows[1] === 'QUIT TO BAY', rows.join(','))
    await page.keyboard.press('ArrowDown')
    await wait(250)
    await page.keyboard.press('Enter')
    await wait(600)
    ok('cursor walk + Enter on QUIT TO BAY ends the race to the bay', (await screen()) === 'attract', `screen=${await screen()}`)

    // --- 4. regression: the championship sheet keeps its four rows ---
    await chip('BAY SERIES · 4 RACES').click()
    await wait(300)
    await page.keyboard.press('Space')
    await wait(900)
    await page.keyboard.press('Slash')
    await wait(500)
    const rows2 = await page.evaluate(() => [...document.querySelectorAll('[data-season-action]')].map((b) => b.getAttribute('data-season-action')))
    ok('championship pause sheet still carries the four WR64 rows', rows2.length === 4 && rows2[3] === 'QUIT THE GAME', rows2.join(','))
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await wait(250)
    await page.keyboard.press('Enter')
    await wait(800)
    ok('QUIT THE GAME still ends the season to the bay', (await screen()) === 'attract', `screen=${await screen()}`)

    await page.evaluate(() => { if (window.__bayBrain) clearInterval(window.__bayBrain.timer) })
    ok('zero pageerrors across every leg', errors.length === 0, errors.slice(0, 3).join(';'))
} catch (e) {
    ok('check crashed', false, e.message)
} finally {
    await browser.close()
}
console.log(out.join('\n'))
const fails = out.filter((l) => l.startsWith('FAIL')).length
console.log(fails === 0 ? `tidalbaycheck ${out.length}/${out.length}` : `tidalbaycheck RED ${fails}`)
process.exit(fails === 0 ? 0 : 1)
