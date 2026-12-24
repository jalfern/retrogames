// grindshopdrive — #3941 slice 16+17 in real Chrome: the claims only a browser
// can make. grindcheck owns the shop math; this leg proves the loop players feel:
//   - gems collected in a run bank into the wallet the tick the run ends,
//   - the wallet chip lights, the till opens from it, and the shelf speaks in
//     four slots — decks, helms, pads, skates,
//   - the socks beat: cash the born-wearing socks in, once, and the till says
//     SOLD forever,
//   - purchases spend exactly, auto-equip their own slot, persist through the
//     page, and the store carries socks + wear in v3 shape,
//   - an honest slice-16 v1 store migrates on load — wallet, decks, badge,
//   - the ladder opens past THE GAME (slice 218, #7970): a saved v2 finale
//     grandfathers through the v2→v3 door — badge re-derived by the crown law,
//     wallet whole, the saved store never rewritten — and the wall's top rung
//     buys, equips and rides from that grandfathered shelf,
//   - keys wait at the counter (Space never starts a run through an open till),
//   - the keeper (#3941 slice 18): greets by context with pinned precedence,
//     refuses honestly, celebrates the socks sale, blesses each slot's buy,
//     chatters after a quiet beat, unmounts with the till, and starts blank on
//     every page — contract and bubble agree at every step,
//   - the deeper shelf (#3941 slice 19): every catalog row renders in the till,
//     new rungs price honestly, and a mid-tier buy dresses, persists and speaks
//     by slot just like the founding rows,
//   - keeper round 2 (#4121): every row shows its own 24px preview painted from
//     the catalog's colours, the hero decks name themselves, and the buy that
//     completes the fitout gets the wow — then the keeper greets it,
//   - the dressed shelf (#4126): the nine slice-19 rungs speak brand lines,
//     the shelf stands as a two-column wall at ≥768px, the whole till fits a
//     phone at 375×667, and the buy chime walks by shelf root + tier rung
//     (the pitch law itself is grindcheck's),
//   - the SPOT LINE (#3941 slice 21): the stair rail really latches, the chip
//     walks its sentence unpaid, the manual at the foot banks +600 gold, and
//     the run card carries the line,
//   - zero page errors across the whole ride.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { SLOTS, freshShop, bankGems, buy, packShop, gearOf } from '../src/games/GrindCity/shop.js'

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
    try { return JSON.parse(window.localStorage.getItem('grindcity.shop.v3')) } catch { return null }
})
const rowText = (id) => page.evaluate((gid) => {
    const row = document.querySelector(`[data-q="gear-${gid}"]`)
    return row ? row.textContent.replace(/\s+/g, ' ') : ''
}, id)
// #3941 slice 18 — the keeper: contract and bubble must agree, every event.
const keeperDom = () => page.evaluate(() => {
    const k = document.querySelector('[data-q="keeper"]')
    const l = document.querySelector('[data-q="keeper-line"]')
    return k && l ? { mood: k.getAttribute('data-mood'), text: l.textContent.trim() } : null
})
// skate a line: DEV teleport onto gems (collection still runs through the real
// sim's proximity law), then force the clock to expire for an honest finish.
const skateGems = async (gems, total) => {
    await page.evaluate(() => window.__grindTest.start())
    await page.waitForFunction(() => window.__grindTest.state().screen === 'play', { timeout: 5000 })
    for (const [x, z] of gems) {
        const want = await page.evaluate(() => window.__grindTest.state().gems) + 1
        await page.evaluate(([xx, zz]) => {
            window.__grindTest.teleport({ x: xx, z: zz, y: 0.2, heading: 0, speed: 0 })
        }, [x, z])
        // wait on the world, not the wall: software-rendered Chrome can miss a
        // fixed-ms beat, but collection lands within a few ticks of proximity
        await page.waitForFunction((n) => window.__grindTest.state().gems >= n, want, { timeout: 4000 }).catch(() => {})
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

// clean slate for the till — both store generations
await page.evaluate(() => {
    try { window.localStorage.removeItem('grindcity.shop.v3'); window.localStorage.removeItem('grindcity.shop.v2'); window.localStorage.removeItem('grindcity.shop.v1') } catch { /* no store */ }
})
await page.reload()
await waitForHook()
{
    const f = await st()
    r.check('a fresh device has no wallet and no chip — first-timers never see a till',
        f.shop.wallet === 0 && (await chipText()) === null)
    r.check('speech is not property: before the till has been opened, the keeper holds no line (not across a reload either)',
        f.keeper === null, JSON.stringify(f.keeper))
    r.check('the skater is born dressed for the part: socks on, cap on, board plain',
        f.shop.socks === true && f.shop.wear.helm === 'cap' && f.shop.wear.pad === 'none'
        && f.shop.wear.skate === 'socks' && f.shop.deck === 'plain', JSON.stringify(f.shop))
}

// run 1: two far-corner gems → bank 2
await skateGems([[-40, -16], [18, -14]], 2)
const b1 = await bankLine()
r.check('the over card prints what landed', (b1 || '').includes('+2'), b1)
r.check('the wallet chip lights: 2 ◆ and an open invite', (await chipText())?.includes('2') === true, await chipText())
const s1 = await shopStore()
r.check('the store round-trips the banked wallet in v3 shape',
    s1 && s1.v === 3 && s1.wallet === 2 && s1.deck === 'plain' && s1.socks === true
    && s1.wear.skate === 'socks', JSON.stringify(s1))

// open the till from the chip (real pointer)
await page.click('[data-q="shop-chip"]')
r.check('the till opens on the card you just earned', (await walletLine()) === '◆ 2 GEMS', await walletLine())
{
    const k = await st()
    const kd = await keeperDom()
    r.check('the keeper greets the first timer and means it: greet-new on the contract, hello on the frame, and the bubble prints the greeting',
        k.keeper && k.keeper.id === 'greet-new' && k.keeper.mood === 'hello'
        && kd && kd.mood === k.keeper.mood && kd.text.includes('Gems off the line'),
        `${JSON.stringify(k.keeper)} ${JSON.stringify(kd)}`)
}
// #4115 item 1 — the clerk has a body: the portrait is head-and-torso with
// hands on the bar, not a floating head over a plank.
r.check('#4115 — the keeper stands behind the counter: portrait viewBox grew to the full body frame',
    await page.evaluate(() => document.querySelector('[data-q="keeper"] svg')?.getAttribute('viewBox') === '0 0 40 58'))
// #4115 item 2 — the bubble types: the full line lives in the DOM (the drive
// reads it mid-reveal), and the clip anim is armed for one step per character.
r.check('#4115 — the clerk types: gc-type armed on the line at ~40 ms per character, text complete in the DOM',
    await page.evaluate(() => {
        const el = document.querySelector('[data-q="keeper-line"]')
        if (!el || !el.textContent.includes('Gems off the line')) return false
        const cs = getComputedStyle(el)
        return cs.animationName === 'gc-type' && Math.abs(parseFloat(cs.animationDuration) * 1000 - el.textContent.length * 40) <= 40
    }))
r.check('the shelf is a catalog: all four slot headers render', await page.evaluate(() =>
    ['deck', 'helm', 'pad', 'skate'].every(k => !!document.querySelector(`[data-q="slot-${k}"]`))))
r.check('the shelf tells the truth: NEON reads NEED 4 MORE ◆ at two gems',
    (await rowText('neon')).includes('NEED 4 MORE ◆') && (await rowText('neon')).includes('6'), await rowText('neon'))

// unaffordable clicks change nothing
await page.click('[data-q="gear-foam"] [role="button"]')
await page.waitForTimeout(120)
r.check('a click the till cannot honour spends nothing',
    (await st()).shop.wallet === 2 && (await shopStore())?.wallet === 2)
{
    const k = await st()
    const kd = await keeperDom()
    r.check('the keeper says the no out loud, and says the true price of it: refuse-short, mood no, "Short by 2 ◆" — the honest gap between wallet and price',
        k.keeper && k.keeper.id === 'refuse-short' && k.keeper.mood === 'no'
        && kd && kd.mood === 'no' && kd.text.includes('Short by 2 ◆'),
        `${JSON.stringify(k.keeper)} ${JSON.stringify(kd)}`)
}
// #4115 item 4 — a locked row must READ tappable: the press lands on the row
// (data-press) and the border blinks amber even though this buy will be refused.
{
    const press = await page.evaluate(() => {
        const btn = document.querySelector('[data-q="gear-halo"] [role="button"]')
        const row = btn.closest('.gc-press')
        btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }))
        const cs = getComputedStyle(btn)
        return { attr: row.dataset.press, border: cs.borderTopColor, color: cs.color }
    })
    r.check('#4115 — the locked row answers the press: amber under the finger, refused out loud',
        press.attr === '1' && press.border === 'rgb(255, 179, 71)' && press.color === 'rgb(255, 179, 71)', JSON.stringify(press))
    await page.waitForTimeout(420)
    r.check('#4115 — the cue is a blink, not a burn: the amber clears itself',
        await page.evaluate(() => document.querySelector('[data-q="gear-halo"]').dataset.press == null))
}

// the socks beat — cash in the born-wearing pair, once
r.check('the socks row invites the sale: BORN IN THEM — CASH IN',
    (await rowText('socks')).includes('SELL — 2 ◆'), await rowText('socks'))
await page.click('[data-q="gear-socks"] [role="button"]')
await page.waitForFunction(() => window.__grindTest.state().shop.socks === false, { timeout: 3000 })
{
    const o = await st()
    const dom = await rowText('socks')
    r.check('socks sold: +2 ◆ exactly, the row says SOLD, and bare feet step onto the plaza',
        o.shop.wallet === 4 && o.shop.socks === false && dom.includes('SOLD') && dom.includes('BAREFEET'),
        `wallet ${o.shop.wallet} row ${dom}`)
    r.check('the sale stamps the store — the gag never comes back', (await shopStore())?.socks === false, JSON.stringify(await shopStore()))
    r.check('four gems in pocket and the shelf knows it: CRANIUM reads YOU CAN AFFORD IT',
        (await rowText('cranium')).includes('YOU CAN AFFORD IT'), await rowText('cranium'))
    const kd = await keeperDom()
    r.check('the sock sale gets its own celebration: sell-socks, mood happy, and the bubble quotes the two gems it just paid',
        o.keeper && o.keeper.id === 'sell-socks' && o.keeper.mood === 'happy'
        && kd && kd.mood === 'happy' && kd.text.includes('gems for the socks'),
        `${JSON.stringify(o.keeper)} ${JSON.stringify(kd)}`)
}

// close (keyboard) and shop some more on the next visit
await page.keyboard.press('Escape')
await page.waitForTimeout(150)
r.check('Escape closes the till back to the plaza', (await walletLine()) === null)
r.check('the keeper goes home with the till: the whole counter block unmounts, no stray bubble over the plaza', (await keeperDom()) === null)

// run 2: four more gems → wallet 8
await skateGems([[-40, -16], [18, -14], [30, 14], [-16, 9]], 8)

await page.click('[data-q="shop-chip"]')
{
    const k = await st()
    const kd = await keeperDom()
    r.check('the keeper reads the room on the way back in: sold socks and still barefoot outranks the fat wallet — greet-barefoot, mood no',
        k.keeper && k.keeper.id === 'greet-barefoot' && k.keeper.mood === 'no'
        && kd && kd.mood === 'no' && kd.text.includes('No shoes'),
        `${JSON.stringify(k.keeper)} ${JSON.stringify(kd)}`)
}
// buy across two slots — the shelf v2 signature
await page.click('[data-q="gear-foam"] [role="button"]')
await page.waitForFunction(() => window.__grindTest.state().shop.wear.skate === 'foam', { timeout: 3000 })
r.check('FOAM RUNNERS: 4 spent, shoes on the feet the tick they are paid for',
    (await st()).shop.wallet === 4 && (await rowText('foam')).includes('WORN'), await rowText('foam'))
{
    const k = await st()
    const kd = await keeperDom()
    r.check('the purchase gets its slot-specific blessing: buy-skate, mood happy, first push promised',
        k.keeper && k.keeper.id === 'buy-skate' && k.keeper.mood === 'happy'
        && kd && kd.mood === 'happy' && kd.text.includes('first push'),
        `${JSON.stringify(k.keeper)} ${JSON.stringify(kd)}`)
}
await page.click('[data-q="gear-cranium"] [role="button"]')
await page.waitForFunction(() => window.__grindTest.state().shop.wear.helm === 'cranium', { timeout: 3000 })
{
    const k = await st()
    r.check('the helm buys its own headline: buy-helm, mood happy (the keeper never re-uses a slot line across slots)',
        k.keeper && k.keeper.id === 'buy-helm' && k.keeper.mood === 'happy', JSON.stringify(k.keeper))
}
{
    const o = await st()
    const s2 = await shopStore()
    r.check('a visit buys across slots: helm and skates both worn, deck untouched, each price spent exactly',
        o.shop.wallet === 0 && o.shop.wear.helm === 'cranium' && o.shop.wear.skate === 'foam'
        && o.shop.deck === 'plain' && o.shop.owned === 2, JSON.stringify(o.shop))
    r.check('the v3 store carries the whole fitout', s2 && s2.wallet === 0 && s2.socks === false
        && s2.wear.helm === 'cranium' && s2.wear.skate === 'foam' && s2.owned.helm.join(',') === 'cranium'
        && s2.owned.skate.join(',') === 'foam', JSON.stringify(s2))
}

// the fitout rides: reload, the skater remembers
await page.reload()
await waitForHook()
{
    const o3 = await st()
    r.check('the shelf outlives the page: wallet 0, both purchases still worn, socks still gone, badge honest',
        o3.shop.wallet === 0 && o3.shop.wear.helm === 'cranium' && o3.shop.wear.skate === 'foam'
        && o3.shop.socks === false && o3.shop.owned === 2 && o3.shop.buyback === false,
        JSON.stringify(o3.shop))
}

// the v1 door: yesterday's store migrates today — wallet, decks and all
await page.evaluate(() => {
    try { window.localStorage.setItem('grindcity.shop.v1', JSON.stringify({ v: 1, wallet: 7, owned: ['neon'], deck: 'neon', buyback: false }))
        ; window.localStorage.removeItem('grindcity.shop.v2'); window.localStorage.removeItem('grindcity.shop.v3') } catch { /* no store */ }
})
await page.reload()
await waitForHook()
{
    const o4 = await st()
    r.check('an honest slice-16 store walks through: 7 ◆, NEON riding, the new slots born-wearing',
        o4.shop.wallet === 7 && o4.shop.deck === 'neon' && o4.shop.owned === 1 && o4.shop.socks === true
        && o4.shop.wear.helm === 'cap' && o4.shop.wear.skate === 'socks', JSON.stringify(o4.shop))
    r.check('and the keeper starts the fresh page with nothing to say — no line survives the reload', o4.keeper === null, JSON.stringify(o4.keeper))
}

// keys wait at the counter: Space at an open till must not drop in
await page.click('[data-q="shop-chip"]')
r.check('the chip reopens the till from the lobby', (await walletLine()) === '◆ 7 GEMS', await walletLine())
{
    const k = await st()
    r.check('a returning customer with a deck on the shelf gets the short welcome: greet-hi (not the new-skater speech)',
        k.keeper && k.keeper.id === 'greet-hi' && k.keeper.mood === 'hello', JSON.stringify(k.keeper))
    await page.waitForFunction(() => window.__grindTest.state().keeper && window.__grindTest.state().keeper.id.startsWith('chat-'), { timeout: 9000 }).catch(() => {})
    const kc = await st()
    const kcd = await keeperDom()
    r.check('and if the customer browses, the keeper fills the quiet: an idle chatter line takes the bubble, mood idle, DOM agreeing',
        kc.keeper && kc.keeper.id.startsWith('chat-') && kc.keeper.mood === 'idle'
        && kcd && kcd.mood === 'idle' && kcd.text.length > 0, JSON.stringify(kc.keeper))
}
await page.keyboard.press('Space')
await page.waitForTimeout(150)
r.check('Space at the till does not start a run', (await st()).screen !== 'play' && (await walletLine()) === '◆ 7 GEMS')
await page.keyboard.press('Escape')
await page.waitForTimeout(150)

// ── slice 19 — DEEPER SHELF: the wall in the browser ──────────────────────
// one chip open, every row of the deeper catalog real and honest at 7 ◆.
await page.click('[data-q="shop-chip"]')
{
    const ids = SLOTS.flatMap((s) => s.items.map((g) => g.id))
    r.check('the wall is wall-to-wall: every catalog id renders its own row in the till — nothing on the shelf is invisible to the player',
        await page.evaluate((list) => list.every((id) => !!document.querySelector(`[data-q="gear-${id}"]`))
            && document.querySelectorAll('[data-q^="gear-"]').length === list.length, ids),
        `${ids.length} catalog ids`)
    r.check('new rungs read honest at seven gems: SWIM CAP reads YOU CAN AFFORD IT, MAPLE DISTRICT exactly NEED 1 MORE ◆',
        (await rowText('swim')).includes('YOU CAN AFFORD IT') && (await rowText('maple')).includes('NEED 1 MORE ◆'),
        `${await rowText('swim')} | ${await rowText('maple')}`)
    await page.click('[data-q="gear-swim"] [role="button"]')
    await page.waitForFunction(() => window.__grindTest.state().shop.wear.helm === 'swim', { timeout: 3000 })
    {
        const o = await st()
        const k = o.keeper
        const kd = await keeperDom()
        r.check('a mid-tier buy is a first-class buy: SWIM CAP spends 6 (wallet 1), dresses the head, persists, and the keeper names its brand (buy-brand-swim — #4126)',
            o.shop.wallet === 1 && o.shop.owned === 2 && (await shopStore())?.owned.helm.join(',') === 'swim'
            && (await rowText('swim')).includes('WORN')
            && k && k.id === 'buy-brand-swim' && k.mood === 'happy' && kd && kd.mood === 'happy' && kd.text.includes('SWIM CAP'),
            `${JSON.stringify(o.shop)} ${JSON.stringify(k)}`)
    }
    await page.click('[data-q="gear-maple"] [role="button"]')
    await page.waitForTimeout(120)
    {
        const o = await st()
        const kd = await keeperDom()
        r.check('the deep shelf never oversells: MAPLE at one gem refuses out loud with the true shortfall (Short by 7 ◆), nothing spent',
            o.keeper && o.keeper.id === 'refuse-short' && o.keeper.mood === 'no'
            && kd && kd.text.includes('Short by 7 ◆') && o.shop.wallet === 1,
            `${JSON.stringify(o.keeper)} ${JSON.stringify(kd)}`)
    }
}
    // #3941 slice 20 — the shelf prints the physics it sells: every paid row
    // carries its exact wink next to the price (read = commit), freebies don't.
    {
        const game = await rowText('game'), cranium = await rowText('cranium')
        const fullkit = await rowText('fullkit'), flats = await rowText('flats')
        const cap = await rowText('cap'), plain = await rowText('plain')
        const none = await rowText('none'), socks = await rowText('socks')
        r.check('the paid rows speak their stats: the crown deck prints OLLIE +0.30 · SPEED +8%, a paid helm sells the save, the full kit its degrees, the flats their speed and land',
            game.includes('OLLIE +0.30') && game.includes('SPEED +8%') && cranium.includes('SAVES ONE FALL PER RUN')
            && fullkit.includes('LAND +16°') && flats.includes('SPEED +8%') && flats.includes('LAND +8°'),
            `${game} | ${cranium} | ${fullkit} | ${flats}`)
        const canaryRow = await rowText('canary'), hiwayRow = await rowText('hiway'), neonRow = await rowText('neon')
        r.check('#3941 slice 22 brand lines sell personalities the ladder can\'t: CANARY is pure pop (OLLIE +0.15, no speed), HIGHWAY is pure road (SPEED +8%, no ollie), NEON LINE opens the shelf with one unit of speed',
            canaryRow.includes('OLLIE +0.15') && !/SPEED/.test(canaryRow)
            && hiwayRow.includes('SPEED +8%') && !/OLLIE/.test(hiwayRow)
            && neonRow.includes('SPEED +4%') && !/OLLIE/.test(neonRow),
            `${canaryRow} | ${hiwayRow} | ${neonRow}`)
        const bareLine = (t) => !/OLLIE|SAVES ONE FALL|LAND \+|SPEED \+/.test(t)
        r.check('born-wearing rows carry no wink line — the cap that saves nobody is silent about saving',
            bareLine(cap) && bareLine(plain) && bareLine(none) && bareLine(socks),
            `${cap} | ${plain} | ${none} | ${socks}`)
    }
await page.keyboard.press('Escape')
await page.waitForTimeout(150)

// ── #4121 keeper round 2 — previews, hero lines, the fitout read ─────────
await page.click('[data-q="shop-chip"]')
{
    const ids = SLOTS.flatMap((s) => s.items.map((g) => g.id))
    r.check('#4121 — the shelf looks like a shop: every row carries its own 24px preview icon, exactly one per catalog id',
        await page.evaluate((list) => list.every((id) => {
            const row = document.querySelector(`[data-q="gear-${id}"]`)
            const ic = row && row.querySelector(`svg[data-q="icon-${id}"]`)
            return !!ic && ic.getAttribute('viewBox') === '0 0 24 24'
        }) && document.querySelectorAll('[data-q^="icon-"]').length === list.length, ids),
        `${await page.evaluate(() => document.querySelectorAll('[data-q^="icon-"]').length)} icons / ${ids.length} rows`)
    r.check('#4121 — the previews paint straight from the catalog: NEON carries its underside, tape and wheel colours, CRANIUM its helm red, and BARE BONES (kit 0) stays an outline — nothing solid painted',
        await page.evaluate(() => {
            const paint = (id) => [...document.querySelectorAll(`[data-q="icon-${id}"] *`)]
                .flatMap((n) => [n.getAttribute('fill'), n.getAttribute('stroke')].filter(Boolean))
            const neon = paint('neon'); const cranium = paint('cranium'); const bare = paint('none')
            return neon.includes('#7dffb0') && neon.includes('#102018') && neon.includes('#36e0ff')
                && cranium.includes('#e8503a')
                && bare.length > 0 && bare.every((f) => f === 'none' || f === '#ffffff')
        }))
}
await page.keyboard.press('Escape')
await page.waitForTimeout(150)
// honest seeds: the drive paints its own stores, then reloads through the real load door
const seedV3 = async (shop) => {
    await page.evaluate((raw) => { try { window.localStorage.setItem('grindcity.shop.v3', raw) } catch { /* no store */ } }, packShop(shop))
    await page.reload()
    await waitForHook()
    await page.waitForTimeout(250)
}
// hero decks speak for themselves
await seedV3(bankGems(freshShop(), 20).shop)
await page.click('[data-q="shop-chip"]')
await page.click('[data-q="gear-neon"] [role="button"]')
await page.waitForFunction(() => window.__grindTest.state().shop.deck === 'neon', { timeout: 3000 })
{
    const o = await st(); const kd = await keeperDom()
    r.check('#4121 — the hero deck takes its own headline: buy-hero-neon, mood happy, NEON LINE named in the bubble (not the generic plank line)',
        o.keeper && o.keeper.id === 'buy-hero-neon' && o.keeper.mood === 'happy'
        && kd && kd.text.includes('NEON LINE') && kd.text.includes('night shift'), `${JSON.stringify(o.keeper)} ${JSON.stringify(kd)}`)
}
await page.keyboard.press('Escape')
await page.waitForTimeout(150)

// ── #4126 — DRESSED SHELF: brand voices, the two-column wall, phone fit ─────
await seedV3(bankGems(freshShop(), 20).shop)
await page.click('[data-q="shop-chip"]')
await page.click('[data-q="gear-maple"] [role="button"]')
await page.waitForFunction(() => window.__grindTest.state().shop.deck === 'maple', { timeout: 3000 })
{
    const o = await st(); const kd = await keeperDom()
    r.check('#4126 — the deep shelf speaks: MAPLE takes its own brand line — buy-brand-maple, happy, MAPLE DISTRICT in the bubble (not the generic plank)',
        o.keeper && o.keeper.id === 'buy-brand-maple' && o.keeper.mood === 'happy'
        && kd && kd.text.includes('MAPLE DISTRICT'), `${JSON.stringify(o.keeper)} ${JSON.stringify(kd)}`)
}
await page.click('[data-q="gear-swim"] [role="button"]')
await page.waitForFunction(() => window.__grindTest.state().shop.wear.helm === 'swim', { timeout: 3000 })
{
    const o = await st(); const kd = await keeperDom()
    r.check('#4126 — and a brand off another shelf speaks its own words, not maple\'s: buy-brand-swim, SWIM CAP named, exactly 6 spent on top of maple\'s 8',
        o.keeper && o.keeper.id === 'buy-brand-swim' && o.keeper.mood === 'happy'
        && kd && kd.text.includes('SWIM CAP') && o.shop.wallet === 6, `${JSON.stringify(o.shop)} ${JSON.stringify(o.keeper)}`)
}
{
    const cols = await page.evaluate(() => {
        const row = (id) => { const r = document.querySelector(`[data-q="gear-${id}"]`).getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top) } }
        const shelf = document.querySelector('[data-q="shop-shelf"]')
        return { plain: row('plain'), neon: row('neon'), maple: row('maple'),
            hdrW: Math.round(document.querySelector('[data-q="slot-deck"]').getBoundingClientRect().width),
            shelfW: Math.round(shelf.getBoundingClientRect().width), vw: window.innerWidth }
    })
    r.check('#4126 — at desktop width the shelf stands as a wall: deck rows pair up two to a line and the DECKS header spans both columns',
        cols.vw >= 768 && cols.plain.y === cols.neon.y && cols.plain.x < cols.neon.x
        && cols.maple.y > cols.neon.y && cols.hdrW > cols.neon.x - cols.plain.x + 100,
        JSON.stringify(cols))
}
await page.setViewportSize({ width: 375, height: 667 })
await page.waitForTimeout(200)
{
    const fit = await page.evaluate(() => {
        const shelf = document.querySelector('[data-q="shop-shelf"]')
        const row = (id) => { const r = document.querySelector(`[data-q="gear-${id}"]`).getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top) } }
        return { docW: document.documentElement.scrollWidth, plain: row('plain'), neon: row('neon'),
            exitBottom: Math.round(document.querySelector('[data-q="shop-exit"]').getBoundingClientRect().bottom),
            scrollable: shelf.scrollHeight > shelf.clientHeight, vh: window.innerHeight,
            wallet: !!document.querySelector('[data-q="shop-wallet"]') }
    })
    r.check('#4126 — the till fits a phone at 375×667: no horizontal overflow, one honest column, wallet on top, the exit prompt on screen, and the 24 rows scroll inside the till',
        fit.docW <= 375 && fit.plain.x === fit.neon.x && fit.plain.y !== fit.neon.y
        && fit.exitBottom <= fit.vh && fit.scrollable && fit.wallet, JSON.stringify(fit))
    const scrolled = await page.evaluate(() => { const s = document.querySelector('[data-q="shop-shelf"]'); s.scrollTop = 240; return s.scrollTop > 0 })
    r.check('#4126 — deep rows stay behind the counter: the shelf window scrolls to them and no scroll starts a run',
        scrolled && (await st()).screen !== 'play')
}
await page.setViewportSize({ width: 900, height: 760 })
await page.waitForTimeout(150)
await page.keyboard.press('Escape')
await page.waitForTimeout(150)

// the fitout: fourteen gems buy the cheapest paid helm+pads+skates (13 ◆) — the
// third purchase completes the fitout and gets the wow, and walking back in
// greets it (a gem left in the pocket keeps the chip lit: a 0-wallet lobby
// honestly hides the till — existing law, not this slice)
await seedV3(bankGems(freshShop(), 14).shop)
await page.click('[data-q="shop-chip"]')
for (const [id, expect, slotKey, wornId] of [['cranium', 'buy-helm', 'helm', 'cranium'], ['shell', 'buy-brand-shell', 'pad', 'shell']]) {
    await page.click(`[data-q="gear-${id}"] [role="button"]`)
    await page.waitForFunction(([k, v]) => window.__grindTest.state().shop.wear[k] === v, [slotKey, wornId], { timeout: 3000 })
    const o = await st()
    r.check(`#4121 — mid-fitout buys still speak their own voice, slot or brand (${expect}): no premature wow`,
        o.keeper && o.keeper.id === expect && o.keeper.mood === 'happy', JSON.stringify(o.keeper))
}
await page.click('[data-q="gear-foam"] [role="button"]')
await page.waitForTimeout(150)
{
    const o = await st(); const kd = await keeperDom()
    r.check('#4121 — the completing buy gets the wow: buy-fitout on the contract, mood wow, and the bubble names the full fitout',
        o.keeper && o.keeper.id === 'buy-fitout' && o.keeper.mood === 'wow'
        && kd && kd.text.includes('fitout') && kd.text.includes('go wreck it'), `${JSON.stringify(o.keeper)} ${JSON.stringify(kd)}`)
}
await page.keyboard.press('Escape')
await page.waitForTimeout(150)
await page.click('[data-q="shop-chip"]')
{
    const o = await st(); const kd = await keeperDom()
    r.check('#4121 — the keeper reads the fitout on the way back in: greet-fitout, mood wow, "you look the part" — worn beats carried',
        o.keeper && o.keeper.id === 'greet-fitout' && o.keeper.mood === 'wow'
        && kd && kd.text.includes('look the part'), `${JSON.stringify(o.keeper)} ${JSON.stringify(kd)}`)
}
await page.keyboard.press('Escape')
await page.waitForTimeout(150)

// #3941 slice 20 — the rig rides the run: a full-kit wallet rigs the physics
// with its rung units, the chip prints them on the line, and a barefoot card
// stays silent on both counts.
const chipRig = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="rig-chip"]')
    return el ? { op: el.style.opacity, text: el.textContent.trim() } : null
})
{
    const kit = {
        v: 2, wallet: 5, socks: false, deck: 'game', buyback: true,
        owned: {
            deck: ['neon', 'maple', 'canary', 'panda', 'feeble', 'violet', 'midnight', 'game'],
            helm: ['cranium', 'swim', 'bucket', 'halo'], pad: ['shell', 'knees', 'crash', 'fullkit'], skate: ['foam', 'hiway', 'court', 'flats'],
        },
        wear: { helm: 'halo', pad: 'fullkit', skate: 'flats' },
    }
    await page.evaluate((k) => { window.localStorage.removeItem('grindcity.shop.v3'); window.localStorage.removeItem('grindcity.shop.v1'); window.localStorage.setItem('grindcity.shop.v2', JSON.stringify(k)) }, kit)
    await page.reload()
    await waitForHook()
    await page.evaluate(() => window.__grindTest.start())
    await page.waitForFunction(() => window.__grindTest.state().screen === 'play', { timeout: 5000 })
    const w = await st()
    r.check('the whole fitout rigs the run: stateOf carries pop 6 / save 1 / land 6 / roll 4 and the save is in the pocket at the drop-in (#3941 slice 22 labels)',
        w.rig.pop === 6 && w.rig.save === 1 && w.rig.land === 6 && w.rig.roll === 4 && w.saveLeft === 1 && w.saveCnt === 0,
        JSON.stringify({ rig: w.rig, saveLeft: w.saveLeft, saveCnt: w.saveCnt }))
    await page.waitForFunction(() => { const el = document.querySelector('[data-q="rig-chip"]'); return !!el && Number(el.style.opacity) > 0 }, { timeout: 4000 }).catch(() => {})
    const c1 = await chipRig()
    r.check('the rig chip rides the line: OLLIE · SPEED · LAND and SLAM SAVE READY, printed in the exact units the sim pays by',
        c1 && Number(c1.op) > 0 && c1.text.includes('OLLIE +0.30') && c1.text.includes('SPEED +16%')
        && c1.text.includes('LAND +24°') && c1.text.includes('SLAM SAVE READY'),
        JSON.stringify(c1))
    await page.evaluate(() => { window.localStorage.removeItem('grindcity.shop.v3'); window.localStorage.removeItem('grindcity.shop.v2'); window.localStorage.removeItem('grindcity.shop.v1') })
    await page.reload()
    await waitForHook()
    await page.evaluate(() => window.__grindTest.start())
    await page.waitForFunction(() => window.__grindTest.state().screen === 'play', { timeout: 5000 })
    const b = await st()
    const c2 = await chipRig()
    r.check('barefoot stays barefoot: a cold card rides zero units and the rig chip never lights',
        b.rig.pop === 0 && b.rig.save === 0 && b.saveLeft === 0 && c2 && Number(c2.op) === 0,
        JSON.stringify({ rig: b.rig, c2 }))
}

// #3941 slice 23 — the pocket stacks and pays: a pads-only card (no lid) banks
// its first save off a clean bank line, cashes it on a washed grind, and the
// chip walks READY → BANK {pct}% with the residue it actually holds.
{
    const padsKit = {
        v: 2, wallet: 5, socks: false, deck: 'neon', buyback: false,
        owned: { deck: ['neon'], helm: [], pad: ['fullkit'], skate: ['flats'] },
        wear: { helm: 'cap', pad: 'fullkit', skate: 'flats' },
    }
    await page.evaluate((k) => { window.localStorage.setItem('grindcity.shop.v2', JSON.stringify(k)) }, padsKit)
    await page.reload()
    await waitForHook()
    await page.evaluate(() => window.__grindTest.start())
    await page.waitForFunction(() => window.__grindTest.state().screen === 'play', { timeout: 5000 })
    const p0 = await st()
    r.check('a pads-only card funds nothing yet: land 6, no lid, empty pocket — the chip shows no save tell (#3941 slice 23)',
        p0.rig.land === 6 && p0.rig.save === 0 && p0.saveLeft === 0 && p0.saveBank === 0,
        JSON.stringify({ rig: p0.rig, saveLeft: p0.saveLeft, saveBank: p0.saveBank }))
    await page.evaluate(() => window.__grindTest.teleport({ chain: ['Manual'], chainPts: 10, chainClean: 0 }))
    await page.waitForFunction(() => window.__grindTest.state().saveLeft === 1, { timeout: 4000 })
    const p1 = await st()
    await page.waitForFunction(() => { const el = document.querySelector('[data-q="rig-chip"]'); return !!el && /SLAM SAVE READY/.test(el.textContent) }, { timeout: 4000 }).catch(() => {})
    const pc1 = await chipRig()
    r.check('one banked line buys one save: full-kit pads deposit 1.2, the save lands in the pocket with 0.2 slack, and the chip reads SLAM SAVE READY (#3941 slice 23)',
        p1.saveBank === 0.2 && p1.saveLeft === 1 && pc1 && Number(pc1.op) > 0 && /SLAM SAVE READY/.test(pc1.text) && !/SPENT/.test(pc1.text),
        JSON.stringify({ saveBank: p1.saveBank, pc1 }))
    await page.evaluate(() => window.__grindTest.teleport({ grind: { ri: 0, t: 0.5, bal: 5, vt: 0, travel: 1, trickle: 0, drift: 0 } }))
    await page.waitForFunction(() => window.__grindTest.state().phase === 'tumble', { timeout: 4000 })
    const p2 = await st()
    await page.waitForFunction(() => window.__grindTest.state().phase === 'play', { timeout: 8000 })
    const p3 = await st()
    await page.waitForFunction(() => { const el = document.querySelector('[data-q="rig-chip"]'); return !!el && /NEXT SAVE \d+%/.test(el.textContent) }, { timeout: 4000 }).catch(() => {})
    const pc2 = await chipRig()
    r.check('one save cashes one slam in Chrome: the wash-out spends the pocket (scramble, feet kept) and the chip falls back to NEXT SAVE 20% — the residue it really holds, never a fake SAVE SPENT (#3941 slice 23)',
        p2.saveCnt === 1 && p2.saveLeft === 0 && p3.phase === 'play'
        && pc2 && /NEXT SAVE 20%/.test(pc2.text) && !/SPENT|READY/.test(pc2.text),
        JSON.stringify({ saveCnt: p2.saveCnt, saveLeft: p2.saveLeft, pc2 }))
    await page.evaluate(() => { window.localStorage.removeItem('grindcity.shop.v3'); window.localStorage.removeItem('grindcity.shop.v2'); window.localStorage.removeItem('grindcity.shop.v1') })
}

// #3941 slice 22 — the label rides one board: a canary-only card pays its
// pure-pop vector and nothing else — no roll, no land, no save on the chip.
{
    const canaryKit = {
        v: 2, wallet: 5, socks: true, deck: 'canary', buyback: false,
        owned: { deck: ['canary'], helm: [], pad: [], skate: [] },
        wear: { helm: 'cap', pad: 'none', skate: 'socks' },
    }
    await page.evaluate((k) => { window.localStorage.setItem('grindcity.shop.v2', JSON.stringify(k)) }, canaryKit)
    await page.reload()
    await waitForHook()
    await page.evaluate(() => window.__grindTest.start())
    await page.waitForFunction(() => window.__grindTest.state().screen === 'play', { timeout: 5000 })
    const bw = await st()
    await page.waitForFunction(() => { const el = document.querySelector('[data-q="rig-chip"]'); return !!el && Number(el.style.opacity) > 0 }, { timeout: 4000 }).catch(() => {})
    const cb = await chipRig()
    r.check('a pure-pop board rides a pure-pop line: the canary card reads pop 3 on state and the chip prints ONLY OLLIE +0.15 — the label is the whole story (#3941 slice 22)',
        bw.rig.pop === 3 && bw.rig.roll === 0 && bw.rig.land === 0 && bw.rig.save === 0
        && cb && Number(cb.op) > 0 && cb.text === 'OLLIE +0.15',
        JSON.stringify({ rig: bw.rig, cb }))
    await page.evaluate(() => { window.localStorage.removeItem('grindcity.shop.v3'); window.localStorage.removeItem('grindcity.shop.v2'); window.localStorage.removeItem('grindcity.shop.v1') })
    await page.reload()
    await waitForHook()
}

/* SPOT LINE (#3941 slice 21): the stair-set spot's chip arms in the real
   browser, the line pays on the manual out, and the run card carries it.
   Geometry mirrors the sim's sentence drive exactly (grindcheck spotDrive):
   roll the stair line from the deck, ollie at z >= -2.45, land out, manual.
   The ride is witnessed by an in-page rAF recorder — cross-process polling
   can miss a 2 s grind behind an exhausted evaluate queue; rAF samples every
   frame the player's eyes see, and the chip text is caught per phase. */
{
    // self-defence: an open till swallows every key (the slice-16 law), and a
    // keeper leg earlier in the ride can leave it mounted — the gear rows are
    // the DOM proof. Close it before skating, whatever came before.
    if (await page.evaluate(() => !!document.querySelector('[data-q^="gear-"]'))) {
        await page.keyboard.press('Escape')
        await page.waitForTimeout(150)
    }
    // and drop focus: the till chip is a role=button whose Space handler
    // stops propagation — focus parked on it from earlier till legs would eat
    // every ollie this leg presses
    await page.evaluate(() => { if (document.activeElement) document.activeElement.blur() })
    await page.evaluate(() => window.__grindTest.start())
    await page.waitForFunction(() => window.__grindTest.state().screen === 'play', { timeout: 5000 })
    await page.evaluate(() => {
        window.__spotRec = { grind: 0, out: 0, done: 0, armedText: '', outText: '', paidText: '', trace: [] }
        const chip = () => {
            const el = document.querySelector('[data-q="spot-chip"]')
            return el ? el.textContent.replace(/\s+/g, ' ').trim() : null
        }
        let n = 0
        const f = () => {
            if (n++ % 3 === 0) {
                const q = window.__grindTest.state()
                if (window.__spotRec.trace.length < 50) window.__spotRec.trace.push({ z: Math.round(q.z * 10) / 10, y: Math.round(q.y * 100) / 100, sp: Math.round(q.speed * 10) / 10, tl: Math.round(q.timeLeft), air: q.air, g: q.grinding, scr: q.screen })
                if (q.grinding) {
                    window.__spotRec.grind++
                    if (!window.__spotRec.armedText) window.__spotRec.armedText = chip() || ''
                }
                if (q.spotOut && !q.grinding && !q.air) {
                    window.__spotRec.out++
                    if (!window.__spotRec.outText) window.__spotRec.outText = chip() || ''
                    // the manual grace after landing is MANUAL_GRACE = 0.34 s
                    // of WORLD time — an IPC round trip can eat it whole. Fire
                    // the press in-page the tick the landing shows, through the
                    // same keysRef a real key feeds; 0.13 s is ~8 world ticks.
                    if (!window.__spotRec.manualFired && window.__grindTest.press) {
                        window.__spotRec.manualFired = true
                        window.__grindTest.press('Space')
                        setTimeout(() => window.__grindTest.release('Space'), 130)
                    }
                }
                if (q.spotDone) {
                    window.__spotRec.done = 1
                    if (!window.__spotRec.paidText) window.__spotRec.paidText = chip() || ''
                }
                if (q.screen !== 'play') return
            }
            requestAnimationFrame(f)
        }
        requestAnimationFrame(f)
    })
    await page.evaluate(() => window.__grindTest.teleport({ x: 15.6, z: -10, y: 1.2, heading: Math.PI / 2, speed: 5 }))
    // ollie as the stair rail arrives — watch the world clock, not the wall:
    // software Chrome drops beats but the sim is fixed-step
    await page.waitForFunction(() => window.__grindTest.state().z >= -2.45, { timeout: 4000 })
    // hold well past a frame: on software Chrome a render spike can span a
    // short press, and the sim only sees the ollie on a tick that samples
    // the held key (250 ms > worst observed frame)
    await page.keyboard.down('Space')
    await page.waitForTimeout(250)
    await page.keyboard.up('Space')
    const latch = await page.waitForFunction(() => window.__spotRec.grind > 0, { timeout: 4000 })
        .then(() => true).catch(() => false)
    const landed = await page.waitForFunction(() => window.__spotRec.out > 0, { timeout: 4000 })
        .then(() => true).catch(() => false)
    const c1 = await page.evaluate(() => ({ ...window.__spotRec }))
    if (!latch) console.log('TRACE', JSON.stringify(c1.trace))
    r.check('the stair set is skateable for real: rolling the line, an ollie latches the stair rail in the browser',
        latch, `grind frames ${c1.grind}`)
    r.check('the spot chip arms at the stair set and never pays early: GRIND IT, +600, no tick',
        /SPOT/.test(c1.armedText) && c1.armedText.includes('+600') && !c1.armedText.includes('✓'), JSON.stringify(c1.armedText))
    r.check('landed out at the foot: the chip switches verb to LAND IT → MANUAL, still unpaid',
        landed && /LAND IT/.test(c1.outText) && c1.outText.includes('+600') && !c1.outText.includes('✓'),
        JSON.stringify({ landed, outText: c1.outText }))
    // and the manual at the foot banks it: SPOT LINE +600, gold chip
    await page.keyboard.down('Space')
    await page.waitForTimeout(250)
    await page.keyboard.up('Space')
    const paid = await page.waitForFunction(() => window.__spotRec.done > 0, { timeout: 3000 })
        .then(() => true).catch(() => false)
    const c2 = await page.evaluate(() => { const { trace, ...rec } = window.__spotRec; const { chain: c, manualT: mt, spotArmed: ar, spotOut: ou, speed: sp, z: zz } = window.__grindTest.state(); return { ...rec, fin: { c, mt, ar, ou, sp, zz } } })
    if (!paid) console.log('SPOTREC', JSON.stringify(c2))
    r.check('the line pays for real: manual out of the stair set lands SPOT LINE +600 on the gold chip',
        paid && /SPOT LINE/.test(c2.paidText) && c2.paidText.includes('+600'), JSON.stringify({ paid, paidText: c2.paidText }))
    // and it rides to the scoresheet
    await page.evaluate(() => window.__grindTest.teleport({ timeLeft: 0.01, speed: 0 }))
    await page.waitForFunction(() => window.__grindTest.state().screen === 'over', { timeout: 4000 })
    const card = await page.evaluate(() => {
        const el = document.querySelector('[data-q="spot-line"]')
        return el ? el.textContent.replace(/\s+/g, ' ').trim() : null
    })
    r.check('the run card carries the line: SPOT LINE +600 · GRIND → LAND → MANUAL',
        !!card && card.includes('SPOT LINE') && card.includes('+600'), JSON.stringify(card))
}

// ── #4173 — polish pass in the browser: the wall keeps its headers, the clerk
// rides the till width, the rack hangs graphics, branded try-ons speak, and the
// socks sale gets its one-shot strike (chime + bijection laws are grindcheck's;
// these are the claims only a driven page can make) ─────────────────────────
await seedV3(bankGems(freshShop(), 300).shop)
await page.click('[data-q="shop-chip"]')
await page.waitForTimeout(200)
{
    const geo = await page.evaluate(() => {
        const shelf = document.querySelector('[data-q="shop-shelf"]')
        shelf.scrollTop = 160
        const sr = shelf.getBoundingClientRect()
        const hd = document.querySelector('[data-q="slot-deck"]')
        const hr = hd.getBoundingClientRect()
        const st = getComputedStyle(hd)
        const kr = document.querySelector('[data-q="keeper"]').getBoundingClientRect()
        return { stuck: Math.abs(hr.top - sr.top) < 2, pos: st.position, solid: st.backgroundColor === 'rgb(10, 10, 18)', kw: Math.round(kr.width), sw: Math.round(sr.width), scrollable: shelf.scrollHeight > shelf.clientHeight }
    })
    r.check('#4173 — the wall keeps its headers and carries its clerk: scrolled 160px the DECKS plate sticks to the till top on solid ink (rows slide under, the label stays), and the keeper bubble rides the till width — no narrower than the wall it talks over',
        geo.stuck && geo.pos === 'sticky' && geo.solid && geo.scrollable && geo.kw === geo.sw && geo.sw >= 640, JSON.stringify(geo))
    const marks = { neon: 1, maple: 2, canary: 2, panda: 3, feeble: 1, violet: 2, midnight: 3, game: 1, credits: 1, nightbus: 2, city: 1 }
    const kids = await page.evaluate((m) => {
        const out = { plain: document.querySelectorAll('[data-q="icon-plain"] *').length }
        for (const id of Object.keys(m)) out[id] = document.querySelectorAll(`[data-q="icon-${id}"] *`).length
        return out
    }, marks)
    const expect = (id) => 4 + (gearOf(id).glow ? 1 : 0) + (gearOf(id).metal >= 0.4 ? 1 : 0) + marks[id]
    r.check('#4173 — the rack hangs graphics: every paid deck paints its brand marks over the honest plank (exact child count = board + tape + wheels + glow + glint + marks, derived from the catalog), and the born-wearing PLAIN stays a bare board',
        kids.plain === 4 && Object.keys(marks).every((id) => kids[id] === expect(id)), JSON.stringify(kids))
}
for (const [id, expectId] of [['panda', 'buy-brand-panda'], ['maple', 'buy-brand-maple']]) {
    await page.click(`[data-q="gear-${id}"] [role="button"]`)
    await page.waitForTimeout(150)
    const o = await st()
    r.check(`#4173 — the buying clerk still names brands (${id}): ${expectId} on the contract, happy on the frame`,
        o.keeper && o.keeper.id === expectId && o.keeper.mood === 'happy', JSON.stringify(o.keeper))
}
await page.click('[data-q="gear-panda"] [role="button"]')
await page.waitForTimeout(150)
{
    const o = await st(); const kd = await keeperDom()
    r.check('#4173 — the fitting-room mirror talks: re-wearing PANDA PAL from the shelf answers equip-brand-panda (happy, the brand named in the bubble) and the board actually changes',
        o.keeper && o.keeper.id === 'equip-brand-panda' && o.keeper.mood === 'happy'
        && kd && kd.text.includes('PANDA PAL') && o.shop.deck === 'panda' && (await shopStore())?.deck === 'panda',
        `${JSON.stringify(o.keeper)} ${JSON.stringify(kd)}`)
}
await page.click('[data-q="gear-plain"] [role="button"]')
await page.waitForTimeout(150)
{
    const o = await st()
    r.check('#4173 — the basics-wink still outranks the brands: back to PLAIN PLAZA is equip-back, mood idle — the mirror-law precedence holds in the browser',
        o.keeper && o.keeper.id === 'equip-back' && o.keeper.mood === 'idle', JSON.stringify(o.keeper))
}
await page.click('[data-q="gear-swim"] [role="button"]')
await page.waitForTimeout(150)
await page.click('[data-q="gear-bucket"] [role="button"]')
await page.waitForTimeout(150)
await page.click('[data-q="gear-swim"] [role="button"]')
await page.waitForTimeout(150)
{
    const o = await st(); const kd = await keeperDom()
    r.check('#4173 — the mirror talks off the board too: SWIM CAP back on the head answers equip-brand-swim and the wear slot really moves',
        o.keeper && o.keeper.id === 'equip-brand-swim' && o.shop.wear.helm === 'swim' && kd && kd.text.includes('SWIM CAP'),
        `${JSON.stringify(o.keeper)} ${JSON.stringify(kd)}`)
}
await page.click('[data-q="gear-socks"] [role="button"]')
await page.waitForFunction(() => window.__grindTest.state().shop.socks === false, { timeout: 3000 })
{
    const juice = await page.evaluate(() => {
        const strike = document.querySelector('[data-q="sold-strike"]')
        const row = document.querySelector('[data-q="gear-socks"]')
        const name = row && row.querySelector('.truncate')
        return { strike: !!strike, anim: row ? getComputedStyle(row).animationName : null, struck: name ? getComputedStyle(name).textDecorationLine === 'line-through' : false }
    })
    r.check('#4173 — SOLD gets its moment in the browser: the tick the money lands, a strike line paints across the row, the deflate animation runs, and the name takes its strikethrough',
        juice.strike && juice.anim === 'gc-sold' && juice.struck, JSON.stringify(juice))
}
await page.keyboard.press('Escape')
await page.waitForTimeout(700)
await page.click('[data-q="shop-chip"]')
await page.waitForTimeout(200)
{
    const replay = await page.evaluate(() => {
        const row = document.querySelector('[data-q="gear-socks"]')
        const name = row && row.querySelector('.truncate')
        return { strike: !!document.querySelector('[data-q="sold-strike"]'), struck: name ? getComputedStyle(name).textDecorationLine === 'line-through' : false }
    })
    r.check('#4173 — a reopen never replays a dead sale: the strike is gone with its flash, but the truth stays on the row (SOLD still struck through)',
        !replay.strike && replay.struck, JSON.stringify(replay))
}

// ── slice 218 (#7970) — the ladder opens PAST THE GAME ─────────────────────
// A saved v2 finale grandfathers through the migration door — the crown law
// re-derives the badge, the wallet lands whole, the saved store is never
// rewritten on load — and from that grandfathered shelf the wall's top rung
// buys, equips and rides. Badge and wall part ways on purpose: the badge
// means BOUGHT THE GAME, so a past-the-game buy cannot steal it. ───────────
{
    const finale = {
        v: 2, wallet: 142, socks: true, deck: 'game', buyback: true,
        owned: {
            deck: ['neon', 'maple', 'canary', 'panda', 'feeble', 'violet', 'midnight', 'game'],
            helm: ['cranium'], pad: ['shell'], skate: ['foam'],
        },
        wear: { helm: 'cranium', pad: 'shell', skate: 'foam' },
    }
    await page.evaluate((k) => {
        try { window.localStorage.setItem('grindcity.shop.v2', JSON.stringify(k))
            ; window.localStorage.removeItem('grindcity.shop.v3'); window.localStorage.removeItem('grindcity.shop.v1') } catch { /* no store */ }
    }, finale)
    await page.reload()
    await waitForHook()
    {
        const o = await st()
        const raw = await page.evaluate(() => window.localStorage.getItem('grindcity.shop.v2'))
        r.check('slice 218 — a saved v2 finale grandfathers through the door: the crown law re-derives the badge true, the wallet lands whole, THE GAME still rides, and the saved store is never rewritten on load',
            o.shop.buyback === true && o.shop.wallet === 142 && o.shop.deck === 'game' && o.shop.owned === 11
            && raw === JSON.stringify(finale), JSON.stringify({ shop: o.shop }))
    }
    await page.click('[data-q="shop-chip"]')
    await page.click('[data-q="gear-city"] [role="button"]')
    await page.waitForFunction(() => window.__grindTest.state().shop.deck === 'city', { timeout: 3000 })
    {
        const o = await st()
        const s3 = await shopStore()
        r.check('slice 218 — from the grandfathered shelf the wall tops out: GRIND CITY buys for 92 (wallet 50) and rides the foot, the v3 store carries it, and the crown badge survives the past-the-game buy — it means BOUGHT THE GAME, not owned everything',
            o.shop.wallet === 50 && o.shop.deck === 'city' && o.shop.buyback === true && o.shop.owned === 12
            && s3 && s3.v === 3 && s3.deck === 'city' && s3.buyback === true, JSON.stringify({ shop: o.shop, s3 }))
    }
    await page.keyboard.press('Escape')
    await page.waitForTimeout(150)
    await page.evaluate(() => window.__grindTest.start())
    await page.waitForFunction(() => window.__grindTest.state().screen === 'play', { timeout: 5000 })
    {
        const w = await st()
        r.check('slice 218 — and the new board rides: the run carries GRIND CITY\'s own face (pop 5 / roll 6) into the sim',
            w.rig.pop === 5 && w.rig.roll === 6, JSON.stringify({ rig: w.rig }))
    }
    await page.evaluate(() => { window.localStorage.removeItem('grindcity.shop.v3'); window.localStorage.removeItem('grindcity.shop.v2'); window.localStorage.removeItem('grindcity.shop.v1') })
    await page.reload()
    await waitForHook()
}

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
