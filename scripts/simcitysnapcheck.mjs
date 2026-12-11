// SIMCITY-MIN — save/restore (#6211): a snapshot is the city, and restoring
// it re-seats the world state-for-state. The #391 omission ("state holds
// functions JSON can't copy") never applied here — sim.js's city is pure data
// and the engine is deterministic (zero Math.random, citycheck enforces) — so
// the DEV hook now round-trips it. Graded on a PAUSED world driven through
// the DEV hooks, same discipline as simcityfloodcheck:
//
//   npm run simcitysnapcheck     (needs `npm run dev`)
//
//   1. THE SNAPSHOT CROSSES THE WIRE — Playwright serializes it, JSON
//      round-trips it, and the JSON copy restores to the identical hash.
//   2. RESTORE RE-SEATS — hash, tick/year/pop/funds and the selected tool
//      come back exactly; a diverged city is rolled back, not blended.
//   3. THE INBOX HAS NO FUTURE — events stamped after the snapshot's tick are
//      gone; what remains is exactly what the restored city lived through.
//   4. REPLAYS ARE DETERMINISTIC — the same snapshot restored twice and
//      driven the same way lands on the same hash (the sim's own law).
//   5. THE END SCREEN RE-SEATS BOTH WAYS — a snapshot taken on the end screen
//      restores the end screen; the play snapshot restores play.
import { launch, requireDevServer, Report, relayNoise } from './lib/harness.mjs'

const URL = process.env.SC_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/simcity-min`
await requireDevServer(URL)

const r = new Report('simcitysnapcheck')
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
page.setDefaultTimeout(180000)
const errors = []
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) errors.push(`[console.error] ${m.text()}`) })

await page.goto(URL, { waitUntil: 'domcontentloaded' })
for (let i = 0; i < 100; i++) {
    if (await page.evaluate(() => !!window.__scTest)) break
    await page.waitForTimeout(200)
}
r.check('the __scTest hook is live', await page.evaluate(() => !!window.__scTest))
r.check('snapshot/restore are live DEV hooks', await page.evaluate(() =>
    typeof window.__scTest.snapshot === 'function' && typeof window.__scTest.restore === 'function'))

const wait = (ms) => page.waitForTimeout(ms)
// sim.js T constants mirrored (same list as simcityfloodcheck — citycheck goes
// red first if sim.js renames a tile)
const T = { ROAD: 3, PLANT: 4, RES: 5, IND: 7, FIRE: 8, LEVEE: 10 }
const probe = () => page.evaluate(() => window.__scTest.probe())
const step = (inp) => page.evaluate((i) => window.__scTest.step(i), inp)
const years = (n) => page.evaluate((k) => window.__scTest.years(k), n)
const hash = () => page.evaluate(() => window.__scTest.hash())
const snap = () => page.evaluate(() => window.__scTest.snapshot())
const restore = (s) => page.evaluate((x) => window.__scTest.restore(x), s)
const brief = (h) => String(h).slice(0, 20) // hashes carry a grid digest — details stay readable

// start: a real key on the attract screen takes scenario 0 (RIVERBEND)
await page.keyboard.press('Digit1')
await wait(300)
let s = await probe()
r.check('the real key started RIVERBEND in play', s && s.screen === 'play' && s.sc === 0, `screen ${s && s.screen} sc ${s && s.sc}`)
// pause: the world freezes; step/years() then drive it with zero real-time drift
await page.keyboard.press('Shift+Slash')
await wait(200)

// the fixture — the same proven block simcityfloodcheck builds (minus the
// fire station this check does not need): a road spine with industry, homes
// and the plant hanging off it.
for (let x = 13; x <= 17; x++) await step({ tool: T.ROAD, place: [x, 7] })
await step({ tool: T.IND, place: [14, 8] })
await step({ tool: T.RES, place: [15, 8] })
await step({ tool: T.RES, place: [16, 8] })
await step({ tool: T.PLANT, place: [17, 8] })
await step({ tool: T.ROAD, place: [14, 9] })
await years(5)

const h0 = await hash()
const p0 = await probe()
const s0 = await snap()
r.check('the snapshot is plain data with a payload', !!s0 && !!s0.gs && typeof s0.tool === 'number', `tool ${s0 && s0.tool}`)

// 2 — divergence, then the JSON wire copy rolls it back state-for-state
await years(3)
const h1 = await hash()
r.check('three diverged years moved the hash', h1 !== h0, `${brief(h0)} -> ${brief(h1)}`)
const okJson = await restore(JSON.parse(JSON.stringify(s0))) // the wire round-trip, Node side
r.check('restore(JSON copy of the snapshot) is accepted', okJson === true)
const h2 = await hash()
r.check(`the restored city hashes back to the snapshot (${brief(h2)})`, h2 === h0, `${brief(h1)} -> ${brief(h2)}`)
const p2 = await probe()
r.check('tick/year/pop/funds re-seat exactly', p2.tick === p0.tick && p2.year === p0.year && p2.pop === p0.pop && p2.funds === p0.funds,
    `tick ${p0.tick}/${p2.tick} year ${p0.year}/${p2.year} pop ${p0.pop}/${p2.pop} funds ${p0.funds}/${p2.funds}`)
r.check('screen is play after the restore', p2.screen === 'play', `screen ${p2.screen}`)

// the tool comes back with the city, not the cursor history
await page.evaluate(() => window.__scTest.setTool(1))
const tDiv = (await probe()).tool
r.check('the tool can diverge', tDiv !== p0.tool, `${p0.tool} -> ${tDiv}`)
await restore(s0)
const tBack = (await probe()).tool
r.check(`restore re-seats the tool (${tBack})`, tBack === p0.tool, `${tDiv} -> ${tBack}`)

// 3 — the inbox has no future: diverge again, restore, and every remaining
// event was lived by the restored city
await years(3)
await restore(s0)
const inbox = await probe()
const noFuture = inbox.evLog.length > 0 && inbox.evLog.every((e) => e.tick <= inbox.tick)
r.check(`the inbox holds no events from after the snapshot (last tick ${inbox.evLog.length ? inbox.evLog[inbox.evLog.length - 1].tick : 'n/a'} <= ${inbox.tick})`, noFuture)

// 4 — deterministic replay: same snapshot, same script, same hash, twice
await years(2)
const hA = await hash()
await restore(s0)
await years(2)
const hB = await hash()
r.check(`the same snapshot replayed twice lands on one hash (${brief(hA)})`, hA === hB, `${brief(hA)} vs ${brief(hB)}`)

// 5 — the end screen re-seats both ways
await years(50)                                  // RIVERBEND's deadline is 45 years — the city ends one way or the other
s = await probe()
r.check(`the driven city reaches its end (${s.end || 'none'})`, s.screen === 'over' && !!s.end, `screen ${s.screen} end ${s.end}`)
const sEnd = await snap()
await restore(sEnd)
s = await probe()
r.check('a snapshot taken on the end screen restores the end screen', s.screen === 'over' && !!s.end, `screen ${s.screen} end ${s.end}`)
await restore(s0)
const hFinal = await hash()
s = await probe()
r.check('the play snapshot restores play with the original hash', s.screen === 'play' && hFinal === h0, `screen ${s.screen} ${brief(hFinal)} vs ${brief(h0)}`)

// the guard: a bad payload is declined, not applied
r.check('restore(null) is declined', (await restore(null)) === false)
r.check('restore({}) is declined', (await restore({})) === false)

await wait(400)
const clean = errors.filter((e) => !/favicon|Download the React DevTools/i.test(e))
r.check('zero page errors', clean.length === 0, clean.slice(0, 3).join(' | '))

r.exit(browser)