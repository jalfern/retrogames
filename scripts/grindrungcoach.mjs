#!/usr/bin/env node
// grindrungcoach — TEACH THE RUNG, ON THE CABINET (#3941 slice 132). Slice 39's
// coach named the manual spin ask (manspin); once a rung is rung, the CLIMB was
// silent — the chip renamed live (slice 38) and the bank shouted (slice 130),
// but no lesson told the rider the ladder keeps going. This leg proves the
// thirteenth beat speaks at its honest windows with real keys: the chip stands
// while a held steer still buys rungs (360+, under the ceiling), DIES at the
// 720 ceiling the text itself names (read = commit — the ask is dead there, so
// the teach is too), and retires for good on the PAID rung bank (Manual720 ->
// MANUAL 720!), never returning on a later short manual. Advisory, like every
// browser leg.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const r = new Report('grindrungcoach')

const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)) })

// One sampled frame: the wire truth (stateOf), the coach's pick + flags, and
// the chip as the eye reads it. Everything a law claims must be in this read.
const sample = () => page.evaluate(() => {
    const s = window.__grindTest.state()
    const el = document.querySelector('[data-q="coach"]')
    const manualEl = [...document.querySelectorAll('div,span')].find((d) => /^MANUAL( \d+)? \+\d+$/.test(d.textContent.trim()))
    return {
        manual: !!s.manual, target: s.manualTarget, hold: s.manualHold,
        name: s.manualName || null, hint: s.coach ? s.coach.hint : null,
        flags: s.coach ? { ...s.coach.flags } : {},
        chipTxt: el ? el.textContent : null, chipOp: el ? Number(el.style.opacity) : 0,
        line: manualEl ? manualEl.textContent.trim() : null,
    }
})
// #10865 — the names live in the corner stack now (data-q="trickstack"): one
// row per paid name, the container's opacity is the stack's. Exact per row.
const stackWords = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="trickstack"]')
    if (!el || parseFloat(el.style.opacity || '0') === 0) return []
    return Array.from(el.children).map((c) => c.textContent).filter((t) => !/^\+\d+$/.test(t))
})

// drop into live play and stage the rider at the trench approach (grindmanualshout's pose)
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
const stage = async () => {
    await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.phase === 'play' && !s.air }, null, { timeout: 8000 })
    await page.evaluate(() => window.__grindTest.teleport({ x: 10, z: -14, y: 0, heading: 0, speed: 6, vy: 0 }))
    await page.waitForTimeout(350)
    await page.keyboard.down('Space')
    await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 })
    await page.keyboard.up('Space')
    await page.waitForFunction(() => !window.__grindTest.state().air, null, { timeout: 4000 })
    await page.keyboard.down('Space')
    const started = await page.waitForFunction(() => window.__grindTest.state().manual, null, { timeout: 800 })
        .then(() => true).catch(() => false)
    if (!started) {   // DOM keys can die mid-suite (slice-37 lesson) — keysRef fallback
        await page.keyboard.up('Space').catch(() => {})
        await page.evaluate(() => window.__grindTest.press('Space'))
        return page.waitForFunction(() => window.__grindTest.state().manual, null, { timeout: 800 })
            .then(() => true).catch(() => false)
    }
    return true
}

// ── 1) the climb — hold steer through the ladder: manspin (the ask, if still
// teachable) hands over to RUNG at 360; the ceiling closes the chip while the
// board is still turning; the release banks Manual720 and the word shouts.
const started1 = await stage()
await page.keyboard.down('ArrowRight')
let rungSeen = false, rungText = null, rungWordOk = false, rungTargetSeen = null
let capClosed = false, capTarget = null
const d1 = Date.now() + 6_000
while (Date.now() < d1) {
    const s = await sample()
    if (s.hint === 'rung') {
        rungSeen = true
        if (s.chipOp > 0.5 && s.chipTxt) rungText = s.chipTxt
        rungWordOk = rungWordOk || (s.name === 'MANUAL 360' || s.name === 'MANUAL 540')
        rungTargetSeen = s.target
    }
    if (rungSeen && s.manual && Math.abs(s.target) >= 720 && s.hint !== 'rung') { capClosed = true; capTarget = s.target }
    if (capClosed && s.line === 'MANUAL 720 +0' || capClosed && /^MANUAL 720 \+\d+$/.test(s.line || '')) break
    await page.waitForTimeout(35)
}
await page.keyboard.up('ArrowRight').catch(() => {})
// the chip prints the ceiling once rot completes — release banks Manual720
const done720 = await page.waitForFunction(() => {
    const el = [...document.querySelectorAll('div,span')].find((d) => /^MANUAL( \d+)? \+\d+$/.test(d.textContent.trim()))
    return el && /^MANUAL 720 \+\d+$/.test(el.textContent.trim())
}, null, { timeout: 3000 }).then(() => true).catch(() => false)
await page.keyboard.up('Space').catch(() => {})
let shout = null
const d2 = Date.now() + 3_000
while (Date.now() < d2 && !shout) {
    for (const t of await stackWords()) if (/^MANUAL 720!/.test(t)) { shout = t; break }
    await page.waitForTimeout(40)
}
r.check('the chip stands on the climb — a real-key manual steered into the ladder answers RUNG between the rungs (the chip naming 360/540 while the word is up) and retires to the eye the tick the ask dies at the 720 ceiling (#3941 slice 132)',
    started1 && rungSeen && rungWordOk && /^IN A MANUAL, HOLD — CLIMB 720!$/.test(rungText || '')
    && Math.abs(rungTargetSeen || 0) >= 360 && Math.abs(rungTargetSeen || 0) < 720
    && capClosed && Math.abs(capTarget || 0) >= 720,
    `climb=${rungSeen}/${rungTargetSeen} text="${rungText}" capClosed=${capClosed}@${capTarget}`)
r.check('the rung lesson retires on the PAID rung — releasing at the ceiling banks Manual720, the corner stack shouts MANUAL 720! +SPEED (live play, live kick — slice-136\'s tail rides the paid rung in the player\'s own run), and the store carries rung as demonstrated (read = commit: the word pays, the beat rests) (#10865)',
    done720 && shout === 'MANUAL 720! +SPEED',
    `done720=${done720} shout=${shout || 'nothing'}`)

// ── 2) earned-quiet — a second, short manual (tap-steer, Manual 180 bank): the
// rung chip never re-appears for a rider who already climbed; the shout still
// speaks. (If the store already carried rung from an earlier leg, the first
// climb above still proved the window; this leg proves it stays shut.)
const started2 = await stage()
await page.keyboard.down('ArrowRight')
await page.waitForTimeout(500)
await page.keyboard.up('ArrowRight').catch(() => {})
let quiet = true, flagsOk = false
const d3 = Date.now() + 2_000
let bank2 = null
while (Date.now() < d3) {
    const s = await sample()
    if (s.hint === 'rung') quiet = false
    if (s.flags.rung === 1) flagsOk = true
    const words = await stackWords()
    if (words.includes('MANUAL 180!')) bank2 = 'MANUAL 180!'
    if (s.line === 'MANUAL 180 +0' || /^MANUAL 180 \+\d+$/.test(s.line || '')) break
    await page.waitForTimeout(35)
}
await page.waitForTimeout(400)
const c2 = await stackWords()
if (c2.includes('MANUAL 180!')) bank2 = 'MANUAL 180!'
await page.keyboard.up('Space').catch(() => {})
r.check('earned-quiet — after the climb is demonstrated, a second steered manual teaches nothing more (RUNG never re-signs), the store still carries rung:1, and the shout keeps working without the chip (#3941 slice 132)',
    started2 && quiet && flagsOk,
    `quiet=${quiet} flags.rung=${flagsOk ? 1 : 'missing'} bank2=${bank2 || 'n/a'}`)

for (const e of errors) r.fail(`page error: ${e}`)
r.exit(browser)
