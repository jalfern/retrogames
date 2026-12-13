// defender250drive — the #7057 leg: deal a Meteor Storm, land a REAL bomb
// press among the column, and assert the renderer NAMED every kill at the
// rock's position — the +250 beats sit at the fixed column's altitude
// fingerprint (y ≡ 60 mod 24, drift-exempted), at distinct positions, never
// one ship-anchored beat. Real key events only; the storm deal is the DEV-only
// probe (#4305 killHumans precedent) because rocks are storm-only and wave 5
// is out of a drive's budget.
// Advisory tier — the deterministic gate is defendercheck in `static`.

import { launch, openGame, Report } from './lib/harness.mjs'

const URL = process.env.DEFENDER_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/defender`
const r = new Report('defender250drive')
const HARD = setTimeout(() => { console.error('defender250drive: hard deadline — page wedged'); process.exit(1) }, 180000)
const browser = await launch()
const page = await openGame(browser, { url: URL, viewport: { width: 900, height: 760 }, hook: '__defenderTest' })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

const probe = () => page.evaluate(() => window.__defenderTest.probe())
const settle = async (pred, ms = 5000) => {
    let best = null
    for (let t = 0; t < ms; t += 25) { best = await probe(); if (pred(best)) return best; await page.waitForTimeout(25) }
    return best
}

// start with a real key
await page.keyboard.press('Enter')
let p = await settle((q) => q.screen === 'play')
r.check('a real Enter starts the run', p.screen === 'play', p.screen)

// deal the storm (DEV-only) and remember the tick it landed on
const dealt = await page.evaluate(() => window.__defenderTest.storm())
r.check('the DEV storm deal lays the twelve-rock column', dealt === true, String(dealt))
const t0 = (await probe()).tick

// the column is rand-free and fixed: rock i sits at y 70+24i, x (2600+60i)
// closing west at 8 px/tick. Detonate when the HEAD rock is within 140 of
// the ship: at that tick ~7 rocks sit inside the bomb radius (±500, rocks
// 60px apart), and the blast lands ~30 ticks before rock 5's lane (y 190)
// crosses the ship's default altitude (y 200, contact band ±16) — the first
// approach is the only safe one. Press Shift for real, held long enough for
// the loop to sample the pad, like a thumb would (defenderplay's law).
const W = 4000, SPEED = 8
const wrapAbs = (d) => { d = ((d % W) + W) % W; return d > W / 2 ? W - d : d }
let bombed = false
for (let t = 0; t < 15000 && !bombed; t += 25) {
    const q = await probe()
    if (q.screen !== 'play') break
    const el = q.tick - t0
    const head = wrapAbs(2600 - SPEED * el - q.playerX)
    if (head <= 140) {
        await page.keyboard.down('Shift')
        await page.waitForTimeout(150)
        await page.keyboard.up('Shift')
        bombed = true
        break
    }
    await page.waitForTimeout(25)
}
r.check('a rock closes inside the bomb radius and a REAL Shift press detonates', bombed)

// read the popup array immediately — the beats live 70 ticks (~1.2 s)
p = await probe()
const scored = p.popups.filter((q) => q.text === '+250')
const distinct = new Set(scored.map((q) => `${q.x},${q.y}`)).size
// the column fingerprint: popup y = rockY - 10 = 60 + 24i, then it drifts up
// at 0.35/tick — allow the drift a probe a few frames later can accumulate.
const onColumn = (y) => { for (let i = 0; i < 12; i += 1) { const d = Math.abs(y - (60 + 24 * i)); if (d <= 8) return true } return false }
r.check('the bomb vaporizes rocks — the kills score (+250 each)', scored.length >= 2, JSON.stringify(p.popups))
r.check('every kill is NAMED — one +250 per rock, at distinct positions', distinct === scored.length && distinct >= 2, `${distinct} distinct of ${scored.length}`)
r.check('the beats sit at rock altitudes (the column fingerprint, drift-exempted) — not ship-anchored', scored.every((q) => onColumn(q.y)), scored.map((q) => q.y).join(','))
r.check('zero page errors across start → storm → bomb → named volley', errors.length === 0, errors.join(' | '))

clearTimeout(HARD)
await r.exit(browser)
