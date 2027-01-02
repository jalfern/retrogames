// tidalbaycheck — #9267 scout: the bay picker is no longer a one-way door.
//
// The scout's reproduce-first (obs-desktop2/legs3 route probe): on a finish
// card every key but ◀ ▶ raced again, Escape/Backquote/Slash/Tab were dead and
// no button led back — a player wanting TIME TRIAL after a RACE had to reload
// the page; a plain race's pause offered only RESUME; WR64 returns you to the
// menu from every surface. This check pins the ways back:
//   1. #13372 scout r38: the bay behind a SOLO run (TT/STUNT strike both
//      rivals) carries one hull — the picker's seat verbs used to index the
//      missing swap seat and unmount the app on one R press; the picker now
//      stays field-blind and the solo-field picker keeps working;
//   2. the finish card's BACK TO BAY button (race AND time-trial variants)
//      lands on the attract picker with its mode chips;
//   3. Escape / Backquote on the finish card does the same (Slash stays dead —
//      it is the rules' key);
//   4. a plain race's pause sheet carries CONTINUE / QUIT TO BAY (the series
//      sheet keeps its four WR64 rows), and the cursor walks + picks them;
//   5. regression: the championship pause sheet still offers the four season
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

    // --- 1. #13372 scout r38: the bay picker survives the solo field ---
    // TT and STUNT strike both rivals through THE CUT's out law, so the bay
    // behind a solo run carries ONE hull — and the picker's seat verbs (R,
    // the MAKO/TUNDRA chips) indexed the missing swap seat inside the hull
    // repaint effect: one R press unmounted the app (black screen). The
    // picker stays field-blind — WR64's menu seats the full roster — and a
    // pick on a solo field is a no-op on the water that wears at the line
    // (#10141). This leg rides the exact repro: solo run -> bay -> RACE ->
    // R -> the app lives, the seat moves, and a race still seats. autoDrive
    // (not the brain) so the leg is deterministic and never blocks the rest.
    await chip('TIME TRIAL').click()
    await wait(300)
    await page.keyboard.press('Space')
    await wait(600)
    for (let i = 0; i < 70; i++) {
        await page.evaluate(() => window.__tidalTest.autoDrive(150))
        await wait(40)
        if ((await screen()) === 'over') break
    }
    ok('solo run reaches the finish card', (await screen()) === 'over', `screen=${await screen()}`)
    await page.keyboard.press('Backquote')
    await wait(600)
    ok('the solo card backs out to the bay on a ONE-hull field', (await screen()) === 'attract', `screen=${await screen()}`)
    await chip('RACE').click()
    await wait(300)
    const litRide = () => page.evaluate(() => {
        const c = [...document.querySelectorAll('[data-ride-chip]')].find((b) => b.style.borderColor)
        return c ? c.getAttribute('data-ride-chip') : 'NONE'
    })
    const seat0 = await litRide()
    await page.keyboard.press('KeyR')
    await wait(300)
    const seat1 = await litRide()
    ok('R moves the rider seat on the solo-field picker (app alive)', seat0 === 'KAI' && seat1 === 'MAKO' && errors.length === 0, `${seat0}->${seat1} errors=${errors.length}`)
    await page.keyboard.press('Space')
    await wait(600)
    ok('a race still seats from the solo-field picker', (await screen()) === 'play', `screen=${await screen()}`)
    // leave the bay clean for the legs below: seat back to KAI, race ended
    await page.keyboard.press('Slash')
    await wait(400)
    await page.evaluate(() => {
        const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').includes('QUIT TO BAY'))
        if (b) b.click()
    })
    await page.waitForFunction(() => window.__tidalTest.probe().screen === 'attract', { timeout: 8000 })
    await chip('RACE').click()
    await wait(300)
    await page.keyboard.press('KeyR')
    await page.keyboard.press('KeyR')
    await wait(300)

    // --- 2. finish card button (RACE variant) ---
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

    // --- 3. Escape / Backquote on the TT finish card ---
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

    // --- 4. plain race pause sheet: CONTINUE / QUIT TO BAY ---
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

    // --- 5. regression: the championship sheet keeps its four rows ---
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