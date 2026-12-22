// Bowser / bridge / axe regression for Super Mario world 1-4 (#9943).
//
// The world-final boss runs on the original's laws, and those laws are the
// check's spec:
//   - the bridge is a declared BRIDGE span over a declared lava pool, with the
//     axe standing on solid ground just past its far end;
//   - Bowser spawns on the planks, patrols the pool's width (his leash is the
//     lava span), hops, and breathes fire at Mario's side;
//   - fire is CONSUMED on him — dead on contact, no damage, no score (only the
//     axe kills; a pass-through flame would fly on to the flag block near
//     col 160, which is how this check tells consumed from ignored);
//   - ANY contact hurts Mario — stomp included — and the room reloads whole
//     (bridge re-hung, Bowser back at his post), as in the original's restart;
//   - the axe is the one kill: touching it drops the bridge, Bowser loses his
//     floor, falls, and one splash ends him. No score — the fall is the payoff.
//
// Usage:
//   npm run bowsercheck
//   node scripts/bowsercheck.mjs [--url <url>]
//
// Prereqs: `npm install`, a running `npm run dev`.

import { opt, requireDevServer, launch, openMario, Report, URL_DEFAULT } from './lib/harness.mjs'

const args = process.argv.slice(2)
const url = opt(args, '--url', URL_DEFAULT)

await requireDevServer(url)
const browser = await launch()
const r = new Report('bowsercheck')

const page = await openMario(browser, { url })
const T = (fn, ...a) => page.evaluate(fn, ...a)

// Start and jump to 1-4 (LEVELS = [1-1, 1-3, 1-4]; gotoLevel forces past the
// intro freeze so every measurement below is of the level, not the countdown).
await T(() => window.__marioTest.start())
await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
await T(() => window.__marioTest.gotoLevel(2))
await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
await T(() => window.__marioTest.setTimer(999)) // the clock must not end the probe

// 1. The level declares the fight: bridge span, axe column, lava under it.
{
    const info = await T(() => window.__marioTest.levelInfo())
    r.check('1-4 declares the bridge span', Array.isArray(info.bridge) && info.bridge[0] === 141 && info.bridge[1] === 154, JSON.stringify(info.bridge))
    r.check('1-4 declares the axe column', info.axeCol === 155, `axeCol=${info.axeCol}`)
    r.check('the bridge sits over declared lava', (info.lava || []).some(([a, b]) => a === 141 && b === 154), JSON.stringify(info.lava))
}

// 2. Bowser spawns on the planks, leashed to the pool, bridge intact.
{
    const b = await T(() => window.__marioTest.boss())
    r.check('Bowser spawns on the bridge', b.alive === true && Math.abs(b.col - 148) < 0.5 && b.y === 184, `col=${b.col} y=${b.y}`)
    r.check('his leash is the lava pool', b.minX === 141 && b.maxX === 153.5, `minX=${b.minX} maxX=${b.maxX} (the pool in tiles)`)
    r.check('bridge intact at spawn', b.bridgeDown === false && b.axeTaken === false && b.fires.length === 0)
}

// 3. Fire is consumed on Bowser — the flame dies on him, he takes nothing.
//    Run first, while he is certainly grounded (his first hop is ~2.5 s in):
//    point-blank from two tiles left, facing the spawn default (right).
{
    const scoreBefore = await T(() => window.__marioTest.getState().score)
    await T(() => {
        const t = window.__marioTest
        t.setStar(999)        // stand-proof: his breath and body cannot end the probe mid-flight
        t.setPower('fire')
        t.teleport(145, 13)   // two planks left of his spawn
        t.throwFire()
    })
    let sawFire = false, lastFireCol = null, fireGone = false
    const t0 = Date.now()
    while (Date.now() - t0 < 1500) {
        const s = await T(() => ({ f: window.__marioTest.fireballs(), b: window.__marioTest.boss() }))
        if (s.f.length) { sawFire = true; lastFireCol = s.f[0].col }
        else if (sawFire) { fireGone = true; break }
        await page.waitForTimeout(25)
    }
    const after = await T(() => ({ b: window.__marioTest.boss(), score: window.__marioTest.getState().score }))
    r.check('the flame was thrown', sawFire, lastFireCol != null ? `last col=${lastFireCol}` : 'never observed')
    // Consumed at his body: the flame's last sighting is at Bowser's flank.
    // An ignored flame keeps flying — the nearest terrain to its right is the
    // flag block at col 160 row 12, so a pass-through dies near 159-160.
    r.check('the flame died ON Bowser, not through him',
        fireGone && lastFireCol != null && lastFireCol <= after.b.col + 2,
        `last fire col=${lastFireCol}, Bowser col=${after.b.col} (a pass-through would reach ~159)`)
    r.check('fire does not harm Bowser', after.b.alive === true, `alive=${after.b.alive}`)
    r.check('fire pays no score on Bowser', after.score === scoreBefore, `${scoreBefore} -> ${after.score}`)
}

// 4. He patrols: the span's width is his world, and he never steps off it.
{
    const cols = []
    let alive = true
    for (let i = 0; i < 4; i++) {
        const b = await T(() => window.__marioTest.boss())
        cols.push(b.col)
        alive = alive && b.alive === true
        await page.waitForTimeout(450)
    }
    r.check('Bowser patrols the span', Math.max(...cols) - Math.min(...cols) >= 0.5, `cols=${cols.map(c => c.toFixed(2)).join(' -> ')}`)
    r.check('he never steps off the planks', alive && cols.every(c => c >= 140.9 && c <= 153.6), `range=[${Math.min(...cols).toFixed(2)}, ${Math.max(...cols).toFixed(2)}]`)
}

// 5. He breathes: flames spawn on his breath timer and travel.
{
    let sawBreath = false, breathMoved = false, prevCol = null
    const t0 = Date.now()
    while (Date.now() - t0 < 7000) {
        const b = await T(() => window.__marioTest.boss())
        if (b.fires.length) {
            sawBreath = true
            if (prevCol != null && Math.abs(b.fires[0].col - prevCol) > 0.1) breathMoved = true
            prevCol = b.fires[0].col
        }
        if (sawBreath && breathMoved) break
        await page.waitForTimeout(60)
    }
    r.check('Bowser breathes fire', sawBreath, prevCol != null ? `flame at col=${prevCol}` : 'no flame in 7s')
    r.check('the flame travels', breathMoved, prevCol != null ? `moved from ${prevCol}` : '')
}

// 6. Any contact hurts — stomp included. Small Mario, no star, planted on top
//    of him: the life goes, and the room reloads whole (the original's restart).
{
    // Grounded first, so the hop cannot carry him out from under the plant.
    await page.waitForFunction(() => { const b = window.__marioTest.boss(); return b.alive === true && b.y === 184 }, null, { timeout: 6000 })
    const livesBefore = await T(() => window.__marioTest.getState().lives)
    // One evaluate: read his column and plant Mario on it atomically — his
    // 24px body cannot drift out of Mario's footprint between the two calls.
    await T(() => {
        const t = window.__marioTest
        t.setStar(0)
        t.setPower('small')
        const b = t.boss()
        t.teleport(Math.round(b.col), 13)
    })
    let died = true
    try {
        await page.waitForFunction((n) => window.__marioTest.getState().lives < n, livesBefore, { timeout: 12000 })
    } catch { died = false }
    r.check('touching Bowser costs a life', died, `lives ${livesBefore} -> ${died ? 'decremented' : 'unchanged in 12s'}`)
    if (died) {
        await page.waitForFunction(() => ['intro', 'play'].includes(window.__marioTest.getState().state), null, { timeout: 8000 })
        const b = await T(() => window.__marioTest.boss())
        r.check('the room reloads whole: Bowser back at his post',
            b.alive === true && b.bridgeDown === false && b.axeTaken === false && Math.abs(b.col - 148) < 2.5,
            `col=${b.col} bridgeDown=${b.bridgeDown} axeTaken=${b.axeTaken}`)
    } else {
        r.skip('the room reloads whole', 'no death to reload from')
    }
}

// 7. The axe is the one kill: walk the last plank into it, the bridge drops,
//    Bowser loses his floor and goes with it. Mario stands the collapse out on
//    the solid ground the axe is planted in (star: his breath is still hot).
{
    await page.waitForFunction(() => window.__marioTest.getState().state === 'play', null, { timeout: 8000 })
    await T(() => {
        const t = window.__marioTest
        t.setTimer(999)
        t.setStar(999)
        t.teleport(154, 13) // the last plank before the axe's ground
    })
    await page.keyboard.down('ArrowRight')
    await page.waitForTimeout(300) // reach col ~156: past the axe, short of the flag at 160
    await page.keyboard.up('ArrowRight')
    let took = true
    try {
        await page.waitForFunction(() => window.__marioTest.boss().axeTaken === true, null, { timeout: 4000 })
    } catch { took = false }
    const b = await T(() => window.__marioTest.boss())
    r.check('the axe drops the bridge', took && b.axeTaken === true && b.bridgeDown === true, `axeTaken=${b.axeTaken} bridgeDown=${b.bridgeDown}`)
    // With bridgeDown, solidAt refuses BRIDGE: his patrol floor is air. Gravity
    // and the lava splash do the rest — no score, the fall is the payoff.
    let fell = true
    try {
        await page.waitForFunction(() => window.__marioTest.boss().alive !== true, null, { timeout: 5000 })
    } catch { fell = false }
    r.check('Bowser falls with the bridge', fell, fell ? 'gone from the roster after the splash' : 'still on the bridge 5s after the collapse')
    const st = await T(() => window.__marioTest.getState())
    r.check('Mario stands the collapse out on solid ground', st.state === 'play', `state=${st.state} col=${st.col}`)
}

await r.exit(browser)