// grindhold — #3941 slice 40, re-grounded by slice 48, re-grounded again by
// slice 135 (#4284): THE THINKER'S DECISION, SEEN ON THE PAGE. The Node laws
// pin the searched line's manual choice in code; this leg proves the BROWSER:
// the THINKING attract (?style=3) rides the LADDER — slice 135 ("the rung pays
// in speed") re-ranked the searched line: the rung out-bids the plain feed at
// the gate, spin lives on the wire, the rung arms (target past 180), Manual360
// banks and the ear rings 360! exactly once for the rung the sim banked (read
// = ride, both directions). The rung is pinned through the WIRE (manualTarget)
// and the EAR (announce msg) — never through a mid-manual HUD-name read: the
// name window is shorter than the page-clock sampling interval (#4284 — the
// fixed-timestep sim runs several ticks per frame on a loaded box, and the
// rung's name is skipped whole). Then the same wire pays the secret (>1000
// pts) that the decision bought. The coach chip stays silent throughout (v3
// performs, teaches nothing — slice-13's gate). The ladder machinery itself
// stays proven by grindcheck's rung rows, which drive it directly. Sampling the
// contract view + the real msg DOM at rAF cadence — never pixel guesses.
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
            secret: !!s.secret,
        })
    }, 16)
})

// slice-135 re-ground: on this line the value law lets the ladder out-bid the
// plain feed — the wire shows spin alive (target 180) and the rung ARMING
// (target past 180 → Manual360 banks); then the ride pays the secret and the
// score jumps. The rung's HUD name is NOT read here (#4284): its window is
// shorter than this sampler's cadence, so the rung is pinned through the wire
// (extend) and the ear (360!) instead.
const manualGone = await page.waitForFunction(() => {
    const s = window.__grindTest.state()
    return !s.manual && window.__s40.some((x) => x.manual)
}, null, { timeout: 25000 }).then(() => true).catch(() => false)
// ride ~8 s past the bank — to see the secret open and the ride pay
await page.waitForTimeout(8000)

// the bank: spin lives, the rung arms, the ear rings 360! for the rung the sim
// banked (and never 540!/720! — no phantom ladder above the bank), and the
// real line's announce + payoff reach the wire.
const seen = await page.evaluate(() => {
    const out = { m180: false, extend: false, rungName: false, spoke: {}, score0: 0, score1: 0, secret: false }
    for (const s of window.__s40) {
        if (s.manual && s.target === 180) out.m180 = true
        if (s.manual && s.target >= 360) out.extend = true
        if (/MANUAL [3-9]/.test(s.name)) out.rungName = true
        if (['360!', '540!', '720!'].includes(s.msg)) out.spoke[s.msg] = true
        if (s.secret) out.secret = true
    }
    const man = window.__s40.filter((s) => s.manual)
    out.score0 = man.length ? man[0].score : 0
    out.score1 = window.__s40[window.__s40.length - 1].score
    return out
})
await page.evaluate(() => { clearInterval(window.__s40iv); return true })
const samples = await page.evaluate(() => window.__s40)
const coachQuiet = samples.filter((s) => s.manual).every((s) => s.coachHint == null)

r.check('the thinker rides the ladder — spin lives on the wire and the rung arms (target past 180; slice 135 re-ranked the searched line — the rung pays in speed and out-bids the plain feed at the gate; grindcheck re-grounded 28 laws to this line)',
    manualGone && seen.extend, `gone=${manualGone} t180=${seen.m180} extend=${seen.extend} rungName=${seen.rungName} (rungName info-only: #4284 — the name window outruns the page clock)`)
r.check('the watcher hears the rung the sim banked — 360! rings for the armed rung (slice 135: read = ride, both directions), and 540!/720! never sound — no phantom ladder above the bank',
    seen.spoke['360!'] === true && !seen.spoke['540!'] && !seen.spoke['720!'], `spoke=${JSON.stringify(seen.spoke)}`)
r.check('the ride pays what it decided — the secret opens on the wire (latched state field, not a transient msg) and the score gains ≥ 1000 from the manual bank onward (hoard + plant + Mega)',
    seen.secret && seen.score1 - seen.score0 >= 1000, `secret=${seen.secret} dScore=${seen.score1 - seen.score0}`)
r.check('v3 performs but teaches nothing — the coach chip stayed silent through every manual tick (slice-13 gate intact)',
    coachQuiet, `manualTicks=${samples.filter((s) => s.manual).length}`)
r.check('zero page errors across the whole leg', errors.length === 0, errors.slice(0, 2).join(' | '))
r.exit(browser)
