// grindhold — #3941 slice 40, re-grounded by slice 48: THE THINKER'S DECISION,
// SEEN ON THE PAGE. The Node laws pin the searched line's manual choice in code;
// this leg proves the BROWSER: the THINKING attract (?style=3) rides a PLAIN
// manual (spin lives and dies on the wire, no rung ever arms, no rung announce
// ever sounds — slice 48's value law keeps the feed for the bowl's crest plant),
// then the same wire speaks OFF THE MAP! and pays the hoard + plant + Mega
// (>1000 pts) that the decision bought. The coach chip stays silent throughout
// (v3 performs, teaches nothing — slice-13's gate). The ladder machinery itself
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

// slice 48 re-ground: on this line the value law keeps the feed and rides the
// PLAIN manual — the wire shows spin alive (target 180) and NO extension ever
// arming (no 360 rung, no extend announce); then the bowl pays the crest the
// plain bank bought: OFF THE MAP! rings and the score jumps by the hoard +
// plant + Mega. The ladder stays proven where it is driven (grindcheck rungs).
const manualGone = await page.waitForFunction(() => {
    const s = window.__grindTest.state()
    return !s.manual && window.__s40.some((x) => x.manual)
}, null, { timeout: 25000 }).then(() => true).catch(() => false)
// ride ~8 s past the bank — to see the secret open and the crest pay
await page.waitForTimeout(8000)

// the bank: plain spin only (never past one half-turn), no phantom ladder,
// and the real line's announce + payoff reach the wire.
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

r.check('the thinker rides the plain manual — spin lives and dies on the wire, and NO rung ever arms (no target past 180, no rung name; grindcheck pins the bank trick:Manual:58 — value law kept the feed for the crest)',
    manualGone && !seen.extend && !seen.rungName, `gone=${manualGone} t180=${seen.m180} extend=${seen.extend} rungName=${seen.rungName}`)
r.check('the watcher hears no phantom ladder — the announce speaks 360!/540!/720! never, because nothing extended',
    Object.keys(seen.spoke).length === 0, `spoke=${JSON.stringify(seen.spoke)}`)
r.check('the ride pays what it decided — the secret opens on the wire (latched state field, not a transient msg) and the score gains ≥ 1000 from the manual bank onward (hoard + plant + Mega)',
    seen.secret && seen.score1 - seen.score0 >= 1000, `secret=${seen.secret} dScore=${seen.score1 - seen.score0}`)
r.check('v3 performs but teaches nothing — the coach chip stayed silent through every manual tick (slice-13 gate intact)',
    coachQuiet, `manualTicks=${samples.filter((s) => s.manual).length}`)
r.check('zero page errors across the whole leg', errors.length === 0, errors.slice(0, 2).join(' | '))
r.exit(browser)
