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
//   - #3941 slice 105, the WHOLE whisper doctrine under drive: skip before
//     the beat -> the card inherits and names; skip mid-beat -> nobody repeats
//     it (amnesia yes, wreckage no); a run-start kill hands it back at the
//     second door and the next flight re-boards the same names (beat fires
//     again); once consumed, no flight re-arms and the card stays silent;
//     salvage without a replay line mourns on a flightless first card
//     (slice-104's honest gap, now a live leg);
//   - #3941 slice 107, the whisper's last three PAGES under drive: every
//     slice-105 leg seeded the same two-name salvage, so the strings the merge
//     code prints beyond two names were node-only. O19 drives the `+N` tail
//     (five names in two corpses — habits-first order, cross-store dedupe, the
//     cap of three) and reads the chip's echo and the card's flash as one and
//     the same string; O20 drives the LAST CENSUS standing — the exact
//     `IT HELD` count retiring the tail; O21 drives the lie-censor — a mirror
//     claiming fewer words than the corpse spells goes silent and `+N` rides;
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
// #3941 slice 105 — the card's two grief lines, read as DOM (what the player
// SEES, not just the state swap the node laws already legislate).
const flashText = (q) => page.evaluate((qq) => {
    const el = document.querySelector(`[data-q="${qq}"]`)
    return el ? el.textContent : null
}, q)
const wreckage = () => flashText('wreckage-flash')
const amnesia = () => flashText('amnesia-flash')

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

// ── Rides 5-9 — #3941 slice 105: the WHOLE whisper doctrine, driven ────────
// Slice 104 proved the five-path flow as node laws and one live leg (O13,
// crane-says). The other doors were node-only. Here the same page, the same
// closed loop lock and real Space keys walk every voice the doctrine has:
// inherit on a before-beat skip, silence on a mid-beat skip, re-board after
// the run-start kill, no phantom beat once consumed, and the flightless card
// that names the dead when no line was worth re-flying.
// A salvage page with a CLEAN slate: O13's landed flight wrote a dwell census,
// and a surviving mirror would trade the whisper's `+N` tail for an exact
// `IT HELD` count — the names, not the arithmetic, are what these legs law.
async function seedWreckFresh() {
    await page.evaluate(() => {
        window.localStorage.clear()
        window.localStorage.setItem('grindcity.habit.v2', '"KERRY":')
        window.localStorage.setItem('grindcity.dwells.v1', '"TOE":')
    })
    await page.reload()
    await waitForHook()
}
const waitOver = () => page.waitForFunction(() => window.__grindTest.state().screen === 'over', null, { timeout: 8000 }).catch(() => {})

// Ride 5 — skip BEFORE the beat: the card inherits.
await seedWreckFresh()
const bell14 = await driveToBell(['S', 'K', 'A', 'T', 'E'])
let pre14 = false
if (bell14 === 'replay') {
    const b14 = await driveThrough('replay')
    if (b14.screen === 'flight') {
        for (let k = 0; k < 300; k++) {
            const f = await flight()
            if (!f.on) break
            if (!f.said && f.echo !== '' && f.t > 0.25 && f.t < f.totSec - 1.4) { pre14 = true; break }
            await page.evaluate(() => window.__game.step({}, 12))
        }
        if (pre14) await page.keyboard.press('Space')   // slice-75 skip law, real key
        await waitOver()
    }
}
{
    const w = await wreckage(), a = await amnesia(), f = await flight()
    r.check('O14 skip BEFORE the beat hands the names back — the card inherits and mourns AND names',
        bell14 === 'replay' && pre14 && (await probe()).screen === 'over' && f.on === false && f.echo === '' &&
        !!w && w.includes('KERRY') && w.includes('TOE') && !!a,
        `bell=${bell14} pre=${pre14} wreckage=${JSON.stringify(w)} amnesia=${!!a}`)
}

// Ride 6 — skip MID-BEAT: names glimpsed on the chip are never printed twice.
await seedWreckFresh()
const bell15 = await driveToBell(['S', 'K', 'A', 'T', 'E'])
let mid15 = false
if (bell15 === 'replay') {
    const b15 = await driveThrough('replay')
    if (b15.screen === 'flight') {
        for (let k = 0; k < 400; k++) {
            const f = await flight()
            if (!f.on) break
            if (f.said && f.t < f.totSec - 0.05) { mid15 = true; break }
            await page.evaluate(() => window.__game.step({}, 12))
        }
        if (mid15) await page.keyboard.press('Space')
        await waitOver()
    }
}
{
    const w = await wreckage(), a = await amnesia()
    r.check('O15 skip MID-BEAT: the apology is due but the names stay withheld — a begun beat counts as spoken',
        bell15 === 'replay' && mid15 && (await probe()).screen === 'over' && w === null && !!a,
        `bell=${bell15} mid=${mid15} wreckage=${JSON.stringify(w)} amnesia=${!!a}`)
}

// Ride 7 — the SECOND door: a run-start kill hands the whisper back (no card
// between), and the next replay-worthy flight re-boards the SAME names — the
// beat fires mid-flight again, then lands consumed. Echoes compared as
// strings: a mid-air skip banks partial dwells, so stop clocks may drift —
// the NAMES are the doctrine, not the seconds.
await seedWreckFresh()
const bell16 = await driveToBell(['S', 'K', 'A', 'T', 'E'])
let w16 = null, killed16 = false, reboarded16 = null, beat16 = false
if (bell16 === 'replay') {
    const b16 = await driveThrough('replay')
    if (b16.screen === 'flight') {
        for (let k = 0; k < 300; k++) {
            const f = await flight()
            if (!f.on) break
            if (!f.said && f.echo !== '' && f.t > 0.25) { w16 = f.echo; break }
            await page.evaluate(() => window.__game.step({}, 12))
        }
        if (w16 !== null) {
            await page.evaluate(() => window.__grindTest.start())   // the line-1095 door
            const fk = await flight()
            killed16 = fk.on === false && (await probe()).screen === 'play'
            const bell16b = await driveToBell(['S', 'K', 'A', 'T', 'E'])
            if (bell16b === 'replay') {
                const b16b = await driveThrough('replay')
                if (b16b.screen === 'flight') {
                    const f2 = await flight()
                    reboarded16 = f2.on ? f2.echo : null
                    for (let k = 0; k < 400; k++) {
                        const f = await flight()
                        if (!f.on) break
                        if (f.said && f.t < f.totSec - 0.05) { beat16 = true; break }
                        await page.evaluate(() => window.__game.step({}, 12))
                    }
                    await driveThrough('flight', 2000)
                }
            }
        }
    }
}
{
    const w = await wreckage()
    r.check('O16 run-start kill is the second door: the whisper is handed back with NO card between and re-boards the next flight (same names, beat fires, lands consumed)',
        bell16 === 'replay' && killed16 && w16 !== null && reboarded16 === w16 && beat16 &&
        (await probe()).screen === 'over' && w === null,
        `killed=${killed16} boarded=${JSON.stringify(reboarded16)} same=${reboarded16 === w16} beat=${beat16} cardWreckage=${JSON.stringify(w)}`)
}

// Ride 8 (same page — the whisper is CONSUMED now): nobody boards, no phantom
// beat, silence at both voices.
const bell17 = await driveToBell(['S', 'K', 'A', 'T', 'E'])
let armedEmpty17 = false, phantom17 = false
if (bell17 === 'replay') {
    const b17 = await driveThrough('replay')
    if (b17.screen === 'flight') {
        const fa = await flight()
        armedEmpty17 = fa.on && fa.echo === '' && !fa.said
        for (let k = 0; k < 400; k++) {
            const f = await flight()
            if (!f.on) break
            if (f.said && f.t < f.totSec - 0.05) phantom17 = true
            await page.evaluate(() => window.__game.step({}, 12))
        }
        await driveThrough('flight', 2000)
    }
}
{
    const w = await wreckage()
    r.check('O17 a consumed whisper never re-arms: the next flight boards empty, said flips only at landing, both voices stay silent',
        armedEmpty17 && !phantom17 && (await probe()).screen === 'over' && w === null,
        `armedEmpty=${armedEmpty17} phantom=${phantom17} cardWreckage=${JSON.stringify(w)}`)
}

// Ride 9 — no replay line, no flight: the slice-102 card mourns AND names
// (slice-104's honest gap "first voice home, unproven live" closed).
await seedWreckFresh()
const bell18raw = await driveToBell(['S'])
let v18 = [bell18raw]
if (bell18raw === 'replay') {
    const b18 = await driveThrough('replay', 2000)
    v18 = b18.visited
}
await waitOver()
{
    const s = await probe(), w = await wreckage(), a = await amnesia(), f = await flight()
    r.check('O18 salvage without a replay line: the flightless first card mourns and names on the slice-102 path',
        s.screen === 'over' && !v18.includes('flight') && f.on === false &&
        !!w && w.includes('KERRY') && w.includes('TOE') && !!a,
        `visited=${v18.join('>')} wreckage=${JSON.stringify(w)} amnesia=${!!a}`)
}

// ── Rides 10-12 — #3941 slice 107: the whisper's last three pages, driven ──
// Slice 105 drove the whisper's five PATHS, but every leg seeded the same
// two-name salvage (KERRY + TOE), so every string the merge code prints beyond
// two names was node-only: slice 102's cap of three with its `+N` tail, and
// slice 103's census — the exact `IT HELD` count when the mirror stands, and
// the censor that shuts a lying mirror up. These rides read those pages as DOM:
// the chip's echo mid-flight and the card's flash after a before-beat skip
// (slice-75 law, real Space) must be the SAME string, characters and all —
// habits-first order, cross-store dedupe, cap and tail ride that equality.
const WORDS = 'THE WRECKAGE STILL SAYS: '
async function seedPage(hab, dw, censusH = null) {
    await page.evaluate((s) => {
        window.localStorage.clear()
        window.localStorage.setItem('grindcity.habit.v2', s.hab)
        window.localStorage.setItem('grindcity.dwells.v1', s.dw)
        if (s.censusH !== null) window.localStorage.setItem('grindcity.habit.census.v1', s.censusH)
    }, { hab, dw, censusH })
    await page.reload()
    await waitForHook()
}
// Fly a seeded whisper and skip the flight BEFORE its beat so the card
// inherits; returns the chip's echo string as seen mid-flight (null = missed).
async function skipBeforeBeat() {
    const b = await driveThrough('replay')
    if (b.screen !== 'flight') return { chip: null, ok: false }
    for (let k = 0; k < 300; k++) {
        const f = await flight()
        if (!f.on) break
        if (!f.said && f.echo !== '' && f.t > 0.25 && f.t < f.totSec - 1.4) {
            await page.keyboard.press('Space')
            await waitOver()
            return { chip: f.echo, ok: true }
        }
        await page.evaluate(() => window.__game.step({}, 12))
    }
    return { chip: null, ok: false }
}

// Ride 10 (O19) — five names, two corpses: order, dedupe, cap and `+2`.
await seedPage('"KERRY":"TOE":"OLGA":', '"TOE":"MILO":"PIKE":')
const bell19 = await driveToBell(['S', 'K', 'A', 'T', 'E'])
const tail19 = WORDS + 'KERRY, TOE, OLGA+2'
const r19 = bell19 === 'replay' ? await skipBeforeBeat() : { chip: null, ok: false }
{
    const w = await wreckage()
    r.check('O19 five names in two corpses: habits-first, deduped across stores, capped at three, `+2` for the rest — chip and card speak the identical whisper',
        bell19 === 'replay' && r19.ok && (await probe()).screen === 'over' && r19.chip === tail19 && w === tail19,
        `bell=${bell19} chip=${JSON.stringify(r19.chip)} card=${JSON.stringify(w)}`)
}

// Ride 11 (O20) — the census stands: exact count, `+N` retires.
await seedPage('"KERRY":"OLGA":', '"TOE":', '{"v":1,"n":5}')
const bell20 = await driveToBell(['S', 'K', 'A', 'T', 'E'])
const held20 = WORDS + 'KERRY, OLGA, TOE — IT HELD 5 WORDS'
const r20 = bell20 === 'replay' ? await skipBeforeBeat() : { chip: null, ok: false }
{
    const w = await wreckage()
    r.check('O20 the LAST CENSUS stands live: the mirror names the exact count and `+N` retires (node-only since slice 103)',
        bell20 === 'replay' && r20.ok && (await probe()).screen === 'over' && r20.chip === held20 && w === held20 && !(w || '').includes('+'),
        `bell=${bell20} chip=${JSON.stringify(r20.chip)} card=${JSON.stringify(w)}`)
}

// Ride 12 (O21) — the mirror lies (n=2 for four spelled words): censored,
// no `IT HELD`, and the tail rides the salvage instead.
await seedPage('"KERRY":"OLGA":"MILO":', '"PIKE":', '{"v":1,"n":2}')
const bell21 = await driveToBell(['S', 'K', 'A', 'T', 'E'])
const lie21 = WORDS + 'KERRY, OLGA, MILO+1'
const r21 = bell21 === 'replay' ? await skipBeforeBeat() : { chip: null, ok: false }
{
    const w = await wreckage()
    r.check('O21 a mirror claiming fewer words than the corpse spells is censored: no `IT HELD`, the `+N` tail rides instead',
        bell21 === 'replay' && r21.ok && (await probe()).screen === 'over' && r21.chip === lie21 && w === lie21 && !(w || '').includes('HELD'),
        `bell=${bell21} chip=${JSON.stringify(r21.chip)} card=${JSON.stringify(w)}`)
}

r.check('O12 zero page errors across every ride', errors.length === 0, errors.slice(0, 3).join(' | '))

await page.evaluate(() => window.__game.release())
r.exit(browser)
