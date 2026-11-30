// grindhold — #3941 slice 40: THE THINKER RIDES THE LADDER, SEEN ON THE PAGE.
// The Node laws pin the searched line's Manual720 in code; this leg proves the
// BROWSER: the THINKING attract (?style=3) holds steer through a ground manual,
// the HUD names the rungs as they complete (MANUAL 360 → 540 → 720), the wire
// carries the alive hold, the announce speaks 360! 540! 720!, the bank pays,
// and the coach chip stays silent the whole time (v3 performs, teaches nothing —
// slice-13's gate). Sampling the contract view + the real msg DOM at rAF
// cadence — never pixel guesses (slice-35+ browser doctrine).
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7&style=3', hook: '__grindTest', wait: 500 })
const r = new Report('grindhold')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)); if (errors.length <= 2) console.log('PAGEERROR STACK:', e.stack) })

// cold slate — a stored best line would replace the bot's attract with the
// player's replay and the ladder would ride unseen (grindlinedrive doctrine)
await page.evaluate(() => window.localStorage.clear())
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })

// the thinking rider is on screen, searching
const think = await page.waitForFunction(() => {
    const s = window.__grindTest.state()
    return s.attractStyle === 3 && s.thinks === true && s.screen === 'attract'
}, null, { timeout: 10000 }).then(() => true).catch(() => false)
r.check('the attract opens on the THINKING rider (style v3, thinks=true, attract riding)', think)

// rAF sampler: the manual's live wires + the announce DOM + coach (must stay quiet)
await page.evaluate(() => {
    window.__s40 = []
    window.__s40iv = setInterval(() => {
        const s = window.__grindTest.state()
        window.__s40.push({
            manual: !!s.manual,
            name: s.manualName || '',
            target: Math.abs(s.manualTarget || 0),
            hold: !!s.manualHold,
            score: s.score,
            coachHint: s.coach ? s.coach.hint : null,
            msg: s.msg || '',
        })
    }, 16)
})

// the rung targets climb; the last manual-name lands ~0.45 s after the 720
// target appears (physics completes the final half-turn) — ride past the bank.
const rung = (t) => page.waitForFunction(`Math.abs(window.__grindTest.state().manualTarget || 0) >= ${t}`, null, { timeout: 25000 }).then(() => true).catch(() => false)
const r360 = await rung(360)
const r540 = await rung(540)
const r720 = await rung(720)
await page.waitForFunction(() => !window.__grindTest.state().manual, null, { timeout: 4000 }).catch(() => {})
await page.waitForTimeout(300)

// the bank: manualName read the sizes as they completed, and the announce spoke
const named = await page.evaluate(() => {
    const seen = { m360: false, m540: false, m720: false, hold: false, spoke: {} }
    for (const s of window.__s40) {
        if (s.name === 'MANUAL 360') seen.m360 = true
        if (s.name === 'MANUAL 540') seen.m540 = true
        if (s.name === 'MANUAL 720') seen.m720 = true
        if (s.manual && s.hold) seen.hold = true
        if (['360!', '540!', '720!'].includes(s.msg)) seen.spoke[s.msg] = true
    }
    return seen
})
await page.evaluate(() => { clearInterval(window.__s40iv); window.__s40end = window.__s40.length; return true })
const samples = await page.evaluate(() => window.__s40)
const coachQuiet = samples.filter((s) => s.manual).every((s) => s.coachHint == null)

r.check('the thinker holds — manualHold is alive on the wire through the ride, and manualTarget climbs 360 → 540 → 720',
    r360 && r540 && r720 && named.hold, `360=${r360} 540=${r540} 720=${r720} hold=${named.hold}`)
r.check('the HUD names every rung as physics completes it — MANUAL 360 → MANUAL 540 → MANUAL 720, then the bank',
    named.m360 && named.m540 && named.m720, `360=${named.m360} 540=${named.m540} 720=${named.m720}`)
r.check('the watcher learns it by ear — the announce channel speaks 360!, 540! and 720! on the live page (msg wire on the DEV hook; HUD mounts only in play, attract answers through the same sim)',
    !!(named.spoke['360!'] && named.spoke['540!'] && named.spoke['720!']),
    `spoke=${JSON.stringify(named.spoke)}`)
r.check('the ride pays — score jumped by at least 400 across the manual (the Manual720 bank reaches the run score)',
    (() => {
        const man = samples.filter((s) => s.manual)
        return man.length > 40 && man[man.length - 1].score - man[0].score >= 400
    })(),
    (() => {
        const man = samples.filter((s) => s.manual)
        return man.length ? `ticks=${man.length} dScore=${man[man.length - 1].score - man[0].score}` : 'no manual'
    })())
r.check('v3 performs but teaches nothing — the coach chip stayed silent through every manual tick (slice-13 gate intact)',
    coachQuiet, `manualTicks=${samples.filter((s) => s.manual).length}`)
r.check('zero page errors across the whole leg', errors.length === 0, errors.slice(0, 2).join(' | '))
r.exit(browser)
