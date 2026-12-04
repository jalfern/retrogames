// grindoverdrive — #4806: the end-of-run chain in real Chrome, UNDER DRIVE.
// grindcheck owns the replay/recap laws (node); this leg proves the one thing
// the browser alone can: that a harness driving through the contract — step()
// closed the loop lock and NEVER releases it — walks the whole chain
// play → replay → recap flight → over-card with real keys only at the plaza
// door. Before #4806 the driven tick always ran simTick while the tape and
// the crane clock advanced only in the rAF loop, so every replay-worthy run
// parked on screen='replay' headless and the flight/card doctrine was
// unprovable live. Checks:
//   - a run driven to the bell lands on its replay, and the tape plays to
//     its end on driven ticks alone (the stall is gone);
//   - the tape hands off to the recap flight (armed, stops, crane clock);
//   - the flight lands into the over-card, step() only; the watched seconds
//     commit (the dwell census counts the ride);
//   - the whole chain repeats byte-honest: seed 7 driven twice flies the
//     same stops onto the same card;
//   - a boarded whisper (seeded wreckage) fires its beat mid-flight under
//     drive and lands consumed — chip speaks, card silent (the mirror owns
//     slice 104's beat too);
//   - the skip law survives the fix: real Space ends a replay, real Space
//     lands a flight;
//   - the loop lock stayed shut through the whole ride (viewClock.hold — the
//     rAF never ran a tick; the contract drove every one);
//   - zero page errors across every ride.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
const URL = BASE.includes('style=') ? BASE : BASE + (BASE.includes('?') ? '&' : '?') + 'style=4'
await requireDevServer(URL)
const browser = await launch()
const page = await openGame(browser, { url: URL, hook: '__grindTest', wait: 400 })
const r = new Report('grindoverdrive')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
const probe = () => page.evaluate(() => window.__grindTest.state())
const flight = () => page.evaluate(() => window.__grindTest.flight())
const waitForHook = () => page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
const dwellCensus = () => page.evaluate(() => {
    try { return JSON.parse(window.localStorage.getItem('grindcity.dwell.census.v1')) } catch { return null }
})
const dwellStore = () => page.evaluate(() => {
    try { return Object.keys(JSON.parse(window.localStorage.getItem('grindcity.dwells.v1') || '{}')) } catch { return [] }
})

// Fresh page: cold storages (the census/dwell stores must not ride over).
async function cleanBoot() {
    await page.evaluate(() => window.localStorage.clear())
    await page.reload()
    await waitForHook()
}

// Drive the sim to the timer bell with the contract only — never release().
// `letters` (if given) are teleported in so the line is worth re-flying.
async function driveToBell(letters) {
    await page.evaluate(() => { window.__grindTest.start() })
    await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
    if (letters) await page.evaluate((ls) => {
        const L = {}
        for (const k of ls) L[k] = true
        window.__grindTest.teleport({ x: 5, z: 7, y: -2.2, speed: 6, heading: 0, letters: L, gapDone: false })
    }, letters)
    await page.evaluate(() => {
        for (let i = 0; i < 76 && window.__grindTest.state().phase === 'play'; i++) window.__game.step({}, 100)
    })
    const s = await probe()
    return s.screen
}

// Tick the driven machine forward in small chunks until the screen leaves
// `from`, recording every screen it visited. The loop lock stays shut the
// whole time — only step() moves the world.
async function driveThrough(from, budget = 4000) {
    const visited = []
    let n = 0
    while (n < budget) {
        await page.evaluate(() => window.__game.step({}, 10))
        n += 10
        const s = await probe()
        if (!visited.includes(s.screen)) visited.push(s.screen)
        if (s.screen !== from) break
    }
    return { visited, ticks: n, screen: visited[visited.length - 1] || from }
}

// ── Ride 1 — five letters: the full chain, driven ─────────────────────────
await cleanBoot()
r.check('O1 the plaza takes a real Space and drops in',
    (await probe()).screen === 'attract' && (await page.keyboard.press('Space'), (await probe()).screen === 'play'))

const bell = await driveToBell(['S', 'K', 'A', 'T', 'E'])
r.check('O2 a replay-worthy run driven to the bell lands on its replay',
    bell === 'replay', `screen=${bell}`)
{
    // The hold flag rides the rAF frame, and software-render Chrome draws slowly —
    // wait for a frame to witness the closed lock rather than race it.
    const locked = await page.waitForFunction(() => window.__grindTest.viewClock().hold === true, null, { timeout: 8000 }).then(() => true).catch(() => false)
    r.check('O3 the loop lock stays shut under drive (the contract owns the clock)', locked)
}

const { visited: v1, ticks: t1 } = await driveThrough('replay')
r.check('O4 the 600-tick tape plays to its end on driven ticks alone (#4806 stall gone)',
    v1.includes('flight'), `visited=${v1.join('>')} after ${t1} ticks`)

{
    const f = await flight()
    r.check('O5 the tape hands off to an armed recap flight (crane on, ≥2 stops)',
        (await probe()).screen === 'flight' && f.on === true && f.n >= 2 && f.pending === false && Array.isArray(f.stops) && f.stops.length === f.n,
        `n=${f.n} t=${f.t}/${f.totSec}`)
}

// Fly the crane by ticking, watching the lens walk the stops.
let maxI = 0
let tPrev = -1
let mono = true
for (let k = 0; k < 400; k++) {
    const f = await flight()
    if (!f.on) break
    if (f.i > maxI) maxI = f.i
    if (f.t < tPrev) mono = false
    tPrev = f.t
    await page.evaluate(() => window.__game.step({}, 12))
}
r.check('O6 the crane flies its stops under drive (stop index walks, clock rises)',
    maxI >= 1 && mono, `maxI=${maxI} tEnd=${tPrev}`)

const land = await driveThrough('flight', 2000)
const fAfter = await flight()
r.check('O7 the flight lands into the over-card — step() only',
    land.screen === 'over' && fAfter.on === false, `visited=${land.visited.join('>')}`)

{
    const cen = await dwellCensus()
    const store = await dwellStore()
    r.check('O8 landing commits the watched seconds (dwell store + census banked)',
        !!cen && cen.v === 1 && cen.n >= 1 && store.length >= 1, `census=${JSON.stringify(cen)}`)
}

r.check('O9 Space on the card returns to the plaza',
    (await page.keyboard.press('Space'), (await probe()).screen === 'attract'))

// ── Ride 2+3 — the whole driven chain is deterministic: seed 7, twice ──────
// The issue's proof-of-reach deserves a proof-of-repeat: the same seed, reset
// clean (the contract's reset wipes the habit/dwell stores, so both rides arm
// the crane from the same table), driven through the SAME chain by step()
// alone, must fly the same stops to the same card.
async function seedChain(seed) {
    await page.evaluate((sd) => window.__game.reset(sd), seed)
    await page.evaluate(() => {
        window.__grindTest.teleport({ x: 5, z: 7, y: -2.2, speed: 6, heading: 0, letters: { S: true, K: true, A: true, T: true, E: true }, gapDone: false })
        for (let i = 0; i < 76 && window.__grindTest.state().phase === 'play'; i++) window.__game.step({}, 100)
    })
    const b = await driveThrough('replay')
    const f = await flight()
    const stops = f.stops ? f.stops.join('|') : null
    const l = await driveThrough('flight', 2000)
    return { chain: [bellScreen(b), f.on, l.screen].join('>'), stops, tot: f.totSec, end: l.screen }
}
const bellScreen = (b) => b.visited[0] || 'replay'
const c1 = await seedChain(7)
const c2 = await seedChain(7)
r.check('O10 the driven chain repeats: seed 7 rides replay>flight>over twice with identical stops',
    c1.end === 'over' && c2.end === 'over' && c1.chain === c2.chain && c1.stops !== null && c1.stops === c2.stops && c1.tot === c2.tot,
    `A=${c1.chain} B=${c2.chain} stops=${c1.stops === c2.stops ? 'same' : `${c1.stops} vs ${c2.stops}`}`)

// ── Ride 3 — the skip law under real keys ──────────────────────────────────
const bell3 = await driveToBell(['S', 'K'])
await page.keyboard.press('Space')   // skip law: Space ends the replay…
const afterSkip = await probe()
const skipsFlight = afterSkip.screen === 'flight'
await page.keyboard.press('Space')   // …and Space lands the flight
await page.waitForFunction(() => window.__grindTest.state().screen !== 'flight', null, { timeout: 8000 }).catch(() => {})
const skipEnd = await probe()
r.check('O11 skip law survives the fix: real Space ends a replay, real Space lands the flight',
    bell3 === 'replay' && skipsFlight && skipEnd.screen === 'over',
    `bell=${bell3} skip=${afterSkip.screen} end=${skipEnd.screen}`)

// ── Ride 4 — the whisper beat under drive (the mirror's slice-104 leg) ───
// Dead bytes that spell names seed the salvage; the recap flight must BOARD
// the whisper (the only way the beat can fire at all), the driven tick must
// FIRE the beat mid-flight (said=true while the crane still owns the
// screen), and landing must CONSUME it — echo='' at the card, the card
// mourns in silence, exactly the watched path. Without the mirror's beat
// branch, said only flips at landing: this leg is the live bite.
async function seedWreckage() {
    await page.evaluate(() => {
        window.localStorage.setItem('grindcity.habit.v2', '"KERRY":')
        window.localStorage.setItem('grindcity.dwells.v1', '"TOE":')
    })
    await page.reload()
    await waitForHook()
}
await seedWreckage()
const bell4 = await driveToBell(['S', 'K', 'A', 'T', 'E'])
let beatMid = false
let totSeeded = 0
if (bell4 === 'replay') {
    const b4 = await driveThrough('replay')
    if (b4.screen === 'flight') {
        totSeeded = (await flight()).totSec
        for (let k = 0; k < 400; k++) {
            const f4 = await flight()
            if (!f4.on) break
            if (f4.said && f4.t < f4.totSec - 0.05) { beatMid = true; break }
            await page.evaluate(() => window.__game.step({}, 12))
        }
        await driveThrough('flight', 2000)
    }
}
const f4end = await flight()
r.check('O13 a boarded whisper beats mid-flight and lands consumed (chip speaks, card silent)',
    bell4 === 'replay' && beatMid && (await probe()).screen === 'over' && f4end.echo === '' && totSeeded > 0,
    `bell=${bell4} beatMid=${beatMid} echo=${JSON.stringify(f4end.echo)} tot=${totSeeded}`)

r.check('O12 zero page errors across every ride', errors.length === 0, errors.slice(0, 3).join(' | '))

await page.evaluate(() => window.__game.release())
r.exit(browser)
