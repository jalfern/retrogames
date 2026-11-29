// grindshopdrive — #3941 slice 16 in real Chrome: the claims only a browser
// can make. grindcheck owns the shop math; this leg proves the loop players feel:
//   - gems collected in a run bank into the wallet the tick the run ends,
//   - the wallet chip lights, the till opens from it, and a purchase spends
//     exactly the price, equips the deck, and paints the live rig,
//   - the shelf survives the page (store round-trip through the UI),
//   - keys wait at the counter (Space never starts a run through an open till),
//   - zero page errors across the whole ride.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
const URL = BASE.includes('style=') ? BASE : BASE + (BASE.includes('?') ? '&' : '?') + 'style=4'
await requireDevServer(URL)
const browser = await launch()
const page = await openGame(browser, { url: URL, hook: '__grindTest', wait: 400 })
const r = new Report('grindshopdrive')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
const st = () => page.evaluate(() => window.__grindTest.state())
const waitForHook = () => page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
const walletLine = () => page.evaluate(() => {
    const w = document.querySelector('[data-q="shop-wallet"]')
    return w ? w.textContent.trim() : null
})
const chipText = () => page.evaluate(() => {
    const c = document.querySelector('[data-q="shop-chip"]')
    return c ? c.textContent.replace(/\s+/g, ' ').trim() : null
})
const bankLine = () => page.evaluate(() => {
    const b = document.querySelector('[data-q="gem-bank"]')
    return b ? b.textContent.replace(/\s+/g, ' ').trim() : null
})
const shopStore = () => page.evaluate(() => {
    try { return JSON.parse(window.localStorage.getItem('grindcity.shop.v1')) } catch { return null }
})
// skate a line: DEV teleport onto gems (collection still runs through the real
// sim's proximity law), then force the clock to expire for an honest finish.
const skateGems = async (gems, total) => {
    await page.evaluate(() => window.__grindTest.start())
    await page.waitForFunction(() => window.__grindTest.state().screen === 'play', { timeout: 5000 })
    for (const [x, z] of gems) {
        await page.evaluate(([xx, zz]) => {
            window.__grindTest.teleport({ x: xx, z: zz, y: 0.2, heading: 0, speed: 0 })
        }, [x, z])
        await page.waitForTimeout(90)
    }
    const s = await st()
    r.check(`the line collects ${gems.length} gems through the real gate`, s.gems === gems.length, `gems ${s.gems}`)
    await page.evaluate(() => window.__grindTest.teleport({ timeLeft: 0.01, speed: 0 }))
    await page.waitForFunction(() => window.__grindTest.state().screen === 'over', { timeout: 4000 })
    const o = await st()
    r.check(`the tick the run ends, ${o.gems} gems land in the wallet (total ${total})`,
        o.shop.wallet === total, `wallet ${o.shop.wallet}`)
    return o
}

// clean slate for the till
await page.evaluate(() => { try { window.localStorage.removeItem('grindcity.shop.v1') } catch { /* no store */ } })
await page.reload()
await waitForHook()
r.check('a fresh device has no wallet and no chip — first-timers never see a till',
    (await st()).shop.wallet === 0 && (await chipText()) === null)

// run 1: two far-corner gems → bank 2
await skateGems([[-40, -16], [18, -14]], 2)
const b1 = await bankLine()
r.check('the over card prints what landed', (b1 || '').includes('+2'), b1)
r.check('the wallet chip lights: 2 ◆ and an open invite', (await chipText())?.includes('2') === true, await chipText())
const s1 = await shopStore()
r.check('the store round-trips the banked wallet', s1 && s1.v === 1 && s1.wallet === 2 && s1.deck === 'plain', JSON.stringify(s1))

// open the till from the chip (real pointer)
await page.click('[data-q="shop-chip"]')
r.check('the till opens on the card you just earned', (await walletLine()) === '◆ 2', await walletLine())
const afford1 = await page.evaluate(() => [...document.querySelectorAll('[data-q^="gear-"]')]
    .map((n) => ({ id: n.dataset.q, txt: n.textContent.replace(/\s+/g, ' ') })))
const neonRow = afford1.find((n) => n.id === 'gear-neon')
r.check('the shelf tells the truth: NEON is 4 ◆ short at two gems',
    (neonRow?.txt || '').includes('4 ◆ SHORT') && (neonRow?.txt || '').includes('6'), neonRow?.txt)

// unaffordable clicks change nothing
await page.click('[data-q="gear-neon"] [role="button"]')
await page.waitForTimeout(120)
r.check('a click the till cannot honour spends nothing',
    (await st()).shop.wallet === 2 && (await shopStore())?.wallet === 2)

// close (keyboard) and buy on the next visit
await page.keyboard.press('Escape')
await page.waitForTimeout(150)
r.check('Escape closes the till back to the plaza', (await walletLine()) === null)

// run 2: four more gems → wallet 6, enough for NEON
await skateGems([[-40, -16], [18, -14], [30, 14], [-16, 9]], 6)

await page.click('[data-q="shop-chip"]')
r.check('at six gems the shelf says IN BUDGET',
    (await page.evaluate(() => {
        const row = document.querySelector('[data-q="gear-neon"]')
        return row ? row.textContent.replace(/\s+/g, ' ') : ''
    })).includes('IN BUDGET'))
await page.click('[data-q="gear-neon"] [role="button"]')
await page.waitForFunction(() => window.__grindTest.state().shop.deck === 'neon', { timeout: 3000 })
const o2 = await st()
const s2 = await shopStore()
r.check('the purchase: exactly 6 spent, NEON owned and riding, store stamped',
    o2.shop.wallet === 0 && o2.shop.deck === 'neon' && o2.shop.owned === 1
    && s2 && s2.wallet === 0 && s2.deck === 'neon' && s2.owned.join(',') === 'neon',
    `state ${JSON.stringify(o2.shop)} store ${JSON.stringify(s2)}`)
r.check('the bought deck reads RIDING on the receipt',
    (await page.evaluate(() => {
        const row = document.querySelector('[data-q="gear-neon"]')
        return row ? row.textContent.replace(/\s+/g, ' ') : ''
    })).includes('RIDING'))

// the paint rides: reload, the board remembers the purchase
await page.reload()
await waitForHook()
const o3 = await st()
r.check('the shelf outlives the page: wallet 0, NEON riding, badge honest',
    o3.shop.wallet === 0 && o3.shop.deck === 'neon' && o3.shop.owned === 1 && o3.shop.buyback === false,
    JSON.stringify(o3.shop))

// keys wait at the counter: Space at an open till must not drop in
await page.click('[data-q="shop-chip"]')
r.check('the chip reopens the till from the lobby', (await walletLine()) === '◆ 0', await walletLine())
await page.keyboard.press('Space')
await page.waitForTimeout(150)
r.check('Space at the till does not start a run', (await st()).screen !== 'play' && (await walletLine()) === '◆ 0')
await page.keyboard.press('Escape')
await page.waitForTimeout(150)

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
