// gcstatscheck — #9542 (GRIND CITY squad slice, lane mini): the career ledger.
// The slice's own judgment: DOM-UI class — the canvas pair-leg cannot see it
// (#8342), so the check plays a run, opens the stats screen, and asserts the
// counters render and match `sim.stats`; the automated record IS the judgment.
//
// Shape: a FRESH book per run (the ledger key is cleared before any page
// script reads it), so run 1's banked book must equal run 1's own counts
// EXACTLY — tricks/grinds summed from zero, bestChain maxed from zero. That
// equality is also the proof the attract bots never bank (their lines return
// above). Run 2 rides a different trick that banks a SMALLER chain, so the
// book laws are visible: sums ADD across runs, the chain PEAKS (max, never a
// total — a chain is a peak). The screen is opened by clicking the real
// THE LEDGER chip (attract and over), read by its data-q counters, and closed
// by Escape like the till. The drive is the contract (reset/step/state) under
// the harness's synchronous step — seed + pads replay identical hashes.
// Run: npm run gcstatscheck   (needs `npm run dev` on DEV_PORT)
import { launch, requireDevServer } from './lib/harness.mjs'

const port = process.env.DEV_PORT || 5173
const URL = `http://localhost:${port}/retrogames/grind-city`
await requireDevServer(URL)

const browser = await launch()
let pass = 0
const fails = []
const ok = (m, c, x = '') => { if (c) { pass++; console.log(`  ok  ${m}${x ? ' — ' + x : ''}`) } else { fails.push(m); console.log(`  FAIL ${m}${x ? ' — ' + x : ''}`) } }

try {
    const page = await browser.newPage({ viewport: { width: 900, height: 760 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    // A fresh book before any page script reads it — the check owns the career.
    await page.addInitScript(() => { try { localStorage.removeItem('grindcity.ledger.v1') } catch { /* no storage — this visit still counts */ } })
    await page.goto(URL, { waitUntil: 'load' })
    await page.waitForFunction('window.__grindTest', { timeout: 30000 })
    ok('boots clean', errors.length === 0, errors.slice(0, 2).join('; '))

    const state = () => page.evaluate(() => window.__grindTest.state())
    const dom = (q) => page.locator(`[data-q="${q}"]`).innerText()
    // The gcdrive shape: the tape must not be stepped past its screen — check
    // before every press; a click also advances replay/over screens.
    const skipTo = async (want) => {
        for (let i = 0; i < 6; i++) {
            const s0 = await state()
            if (s0.screen === want) return s0
            await page.keyboard.press('Space')
            await new Promise((r) => setTimeout(r, 250))
            const s1 = await state()
            if (s1.screen === want) return s1
            await page.mouse.click(300, 300)
            await new Promise((r) => setTimeout(r, 250))
        }
        return state()
    }
    // One run under the contract: reset, the pad sequence, then coast in
    // chunks until the clock flips `done` (#6009 — done and phase='over'
    // flip atomically at clock-out, and checkEnd banks INSIDE that tick).
    const runToClock = (seed, seq) => page.evaluate(([seed, seq]) => {
        const g = window.__game
        g.reset(seed)
        for (const [n, p] of seq) g.step(p, n)
        let end = g.state()
        for (let k = 0; k < 120 && !end.done; k++) { g.step({}, 100); end = g.state() }
        g.release()
        return { stats: { ...end.stats }, done: !!end.done }
    }, [seed, seq])
    const openLedger = async () => {
        await page.locator('[data-q="stats-chip"]').first().click()
        await page.waitForSelector('[data-q="stats-screen"]', { timeout: 5000 })
    }

    // — attract: the chip is worn, the fresh book reads zero, and the bots
    //   skating the lobby have banked NOTHING (their lines return above).
    ok('attract wears the ledger chip', await page.locator('[data-q="stats-chip"]').count() === 1)
    await openLedger()
    ok('the fresh book opens at zero', (await dom('stats-tricks')) === '0' && (await dom('stats-grinds')) === '0' && (await dom('stats-chain')) === '0',
        `${await dom('stats-tricks')}/${await dom('stats-grinds')}/${await dom('stats-chain')}`)
    let s = await state()
    ok('the screen reads the book', s.ledger.tricks === 0 && s.ledger.grinds === 0 && s.ledger.bestChain === 0, JSON.stringify(s.ledger))
    await page.keyboard.press('Escape')
    await page.waitForSelector('[data-q="stats-screen"]', { state: 'detached', timeout: 5000 })
    ok('Escape closes the ledger', true)

    // — run 1: a spin lands, the clock runs out, checkEnd banks the run.
    //   With a fresh book the bank must equal the run EXACTLY.
    const RUN1 = [[240, {}], [20, { a: true }], [50, { a: true, right: true }], [40, { right: true }], [80, {}]]
    const r1 = await runToClock(7, RUN1)
    ok('run 1 reaches the clock', r1.done)
    ok('run 1 lands a trick', r1.stats.tricks >= 1, JSON.stringify(r1.stats))
    s = await state()
    ok('the fresh book banks run 1 exactly', s.ledger.tricks === r1.stats.tricks && s.ledger.grinds === r1.stats.grinds && s.ledger.bestChain === r1.stats.bestChain,
        `ledger=${JSON.stringify(s.ledger)} run=${JSON.stringify(r1.stats)}`)

    // — over screen: skip the tape, open the ledger — the DOM is the book.
    await skipTo('over')
    await openLedger()
    ok('the over screen renders the run\'s counters',
        (await dom('stats-tricks')) === String(r1.stats.tricks) && (await dom('stats-grinds')) === String(r1.stats.grinds) && (await dom('stats-chain')) === String(r1.stats.bestChain),
        `${await dom('stats-tricks')}/${await dom('stats-grinds')}/${await dom('stats-chain')}`)
    const book1 = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('grindcity.ledger.v1')) } catch { return null } })
    ok('the book persists in localStorage', book1 !== null && book1.tricks === r1.stats.tricks && book1.grinds === r1.stats.grinds && book1.bestChain === r1.stats.bestChain, JSON.stringify(book1))
    await page.keyboard.press('Escape')
    await page.waitForSelector('[data-q="stats-screen"]', { state: 'detached', timeout: 5000 })

    // — run 2 rides a pump-spin: a SMALLER chain banks (max law — the book
    //   must peak, never total), while the trick count ADDS (sum law).
    const RUN2 = [[240, {}], [120, { b: true }], [20, { a: true }], [90, { a: true, right: true }], [120, {}]]
    const r2 = await runToClock(7, RUN2)
    ok('run 2 reaches the clock', r2.done)
    s = await state()
    const want = { tricks: r1.stats.tricks + r2.stats.tricks, grinds: r1.stats.grinds + r2.stats.grinds, bestChain: Math.max(r1.stats.bestChain, r2.stats.bestChain) }
    ok('the book sums tricks and peaks the chain',
        s.ledger.tricks === want.tricks && s.ledger.grinds === want.grinds && s.ledger.bestChain === want.bestChain,
        `ledger=${JSON.stringify(s.ledger)} want=${JSON.stringify(want)} runs=${JSON.stringify([r1.stats, r2.stats])}`)
    await skipTo('over')
    await openLedger()
    ok('the screen shows the CAREER, not the last run',
        (await dom('stats-tricks')) === String(want.tricks) && (await dom('stats-chain')) === String(want.bestChain),
        `${await dom('stats-tricks')}/${await dom('stats-grinds')}/${await dom('stats-chain')}`)
    await page.keyboard.press('Escape')
    await page.waitForSelector('[data-q="stats-screen"]', { state: 'detached', timeout: 5000 })
} finally {
    await browser.close()
}

console.log(fails.length === 0
    ? `gcstatscheck: ${pass} ok — the ledger renders, matches the sim, and banks by sum + peak`
    : `gcstatscheck: ${pass} ok, ${fails.length} FAIL — ${fails.join('; ')}`)
process.exit(fails.length === 0 ? 0 : 1)
