// #4583 stage C leg — the LEASE truth on the live page (slice 80):
// the three leases card their word, and FOOT's chip honestly lights
// K moved because home slid down the lip row while FOOT keeps the point.
// One-off stage verification (the standing laws live in grindcheck).
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const r = new Report('grindstagesc')

const CASES = [
    { seed: 3, tag: 'THE DRAIN', line: 'S DRAIN · K LIP · A LAND · T FLOOR · E DOOR', movers: [false, false, false, false, false] },
    { seed: 1, tag: 'THE TIP', line: 'S TIP · K LAND · A FLOOR · T RAIL · E DOOR', movers: [true, true, true, true, false] },
    { seed: 2, tag: 'THE FOOT', line: 'S FOOT · K LIP · A LAND · T FLOOR · E DOOR', movers: [true, true, false, false, false] },
]

for (const c of CASES) {
    const page = await openGame(browser, { url: `${BASE}?seed=${c.seed}`, hook: '__grindTest', wait: 400 })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.evaluate(() => window.localStorage.clear())
    await page.reload()
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    // REAL key to start (tap-to-start law: any key on attract)
    await page.keyboard.press('Space')
    await page.waitForFunction(() => window.__grindTest.state().screen === 'play', { timeout: 15000 })
    // the card reveals on the world clock — wait for all five words
    let spell = null
    try {
        spell = await page.waitForFunction(() => {
            const s = window.__grindTest.leaseSpell()
            return s && s.n >= 5 ? s : null
        }, null, { timeout: 20000 }).then((h) => h.jsonValue())
    } catch { spell = null }
    r.check(`seed ${c.seed}: the spell completes five words on the card clock`, !!spell, JSON.stringify(spell))
    r.check(`seed ${c.seed}: the chip's movers tell the slice-80 truth`,
        !!spell && JSON.stringify(spell.movers) === JSON.stringify(c.movers),
        `got ${JSON.stringify(spell && spell.movers)} want ${JSON.stringify(c.movers)}`)
    const dom = await page.evaluate(() => ({
        tag: document.querySelector('[data-q="lease-tag"]')?.textContent || '',
        line: document.querySelector('[data-q="lease-line"]')?.textContent || '',
    }))
    r.check(`seed ${c.seed}: the card names ${c.tag}`, dom.tag === c.tag, `tag="${dom.tag}"`)
    r.check(`seed ${c.seed}: the card line reads the lease`, dom.line === c.line, `line="${dom.line}"`)
    r.check(`seed ${c.seed}: zero page errors`, errors.length === 0, errors.slice(0, 2).join(' | '))
    await page.close()
}

r.exit(browser)
