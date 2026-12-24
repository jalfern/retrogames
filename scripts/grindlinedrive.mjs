// grindlinedrive — #3470 waiting line in real Chrome: the claims only a
// browser can make. grindcheck owns the math (restore == continuous); this
// leg proves the wiring a player feels:
//   - a clean plaza shows no YOUR RUN WAITS chip,
//   - skating ~3 s auto-saves the run (store + pending),
//   - RELOAD: the attract offers the exact saved tick with a visible chip,
//   - a real R keystroke resumes: play screen, line consumed, the run's
//     score/letters/timeLeft carry over at the packed baseline, and the sim
//     keeps advancing —
//   - zero page errors across the whole ride.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

// #4080 slice 15 origin: style 4 starts the rotation at the RAIL loop, so the
// sign-off lands without the THINKING loop's rollout CPU (the search burns
// frames the sign-off needs at software-render fps). Slice 24's SPOT loop is
// the next one round — the seven-word card (slice 30 added PUSH, lit since
// loop 0) closes by loop 5. Honest ordering is
// grindcheck's job (seeds, not wall time); this leg proves the DOM rhythm.
const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
const URL = BASE.includes('style=') ? BASE : BASE + (BASE.includes('?') ? '&' : '?') + 'style=4'
await requireDevServer(URL)
const browser = await launch()
const page = await openGame(browser, { url: URL, hook: '__grindTest', wait: 400 })
const r = new Report('grindlinedrive')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
const probe = () => page.evaluate(() => window.__grindTest.state())
const pending = () => page.evaluate(() => window.__grindTest.pending())
const chip = () => page.evaluate(() => {
    const c = document.querySelector('[data-q="resume-line"]')
    return c ? c.textContent : null
})
const storageTick = () => page.evaluate(() => {
    try { const r = JSON.parse(window.localStorage.getItem('grindcity.run.v1')); return r && r.tick } catch { return null }
})
const storageMs = () => page.evaluate(() => {
    try { const r = JSON.parse(window.localStorage.getItem('grindcity.run.v1')); return r && r.ms } catch { return null }
})
const waitForHook = () => page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })

// clean slate — no waiting line from a previous visit
await page.evaluate(() => window.localStorage.clear())
await page.reload()
await waitForHook()

r.check('clean plaza offers no resume', (await chip()) === null && (await pending()) === null)

// #3941 slice 13 — ATTRACT TEACHES: a cold first-visit plaza is a lesson.
// Grown four times: the CLASSIC loop rides pump/PUSH/fly/grab, the MANUAL
// loop arms a real manual, slice 15's RAIL loop latches the plaza rail with a
// Feeble, and slice 24's SPOT loop performs the sentence (+600) — the tally
// completes at seven words (slice 30 grew it) and the lead flips. Poll until
// done; the frame recorder proves each lesson rode the chip.
const cardLead = () => page.evaluate(() => {
    const c = document.querySelector('[data-q="coach-lead"]')
    return c ? c.textContent : null
})
const tallyText = () => page.evaluate(() => {
    const t = document.querySelector('[data-q="coach-tally"]')
    return t ? t.textContent.replace(/\s+/g, ' ') : null
})
const KW = { pump: 'PUMP', push: 'PUSH', ollie: 'FLY', grab: 'GRAB', manual: 'MANUAL', grind: 'GRIND', spot: 'SPOT' }
// #4080 slice 15+: the chips' readability floor is WORLD time, per lesson
// (#4080 item 2: demoFloor stretches the long cards to ~1 s; the air-bound ones
// keep the 0.5 s base grindcheck pins per-tick). At software-render fps rAF can
// starve below a land-bound chip's whole life (the manual window is ~0.45 s of
// world); then the contract's own lit clock is the honest visibility witness,
// while DOM frames corroborate the rhythm whenever the frame clock allows.
const { demoFloor } = await import('../src/games/GrindCity/coach.js')
const cardLead0 = await cardLead()
// record every animation frame from here: the writer (the game loop) and this
// sampler share the frame clock, so a lesson can't slip between polls — and
// the frame count per lesson is the visibility proof itself.
await page.evaluate(() => {
    window.__teachLog = []
    const step = () => {
        const el = document.querySelector('[data-q="coach"]')
        const s = window.__grindTest.state()
        const d = s.coach.demo
        window.__teachLog.push({ h: d.hint, o: el ? el.style.opacity : 'x', t: el ? el.textContent || '' : '', a: s.air, v: s.attractStyle })
        if (d && d.done && !window.__doneAt) window.__doneAt = performance.now()
        // the LAST earned beat still owes its readability floor after the
        // sign-off lands (it re-promises until shown its floor) — keep
        // recording past done so its DOM proof can complete.
        if (!(d && d.done && performance.now() - (window.__doneAt || 0) > 2500)) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
})
let teach = null, teachWait = 0, leadV = cardLead0
while (teachWait < 260000) {   // RAIL signs six at loop 4-origin; SPOT loop 5 lands SPOT (PUSH lit since loop 0) — CI headroom
    teach = await probe()
    if (teach && teach.coach && teach.coach.demo.done) {
        // wait out the last beat's visibility floor before leaving the clock
        const L = teach.coach.demo.lit || {}
        if (['pump', 'push', 'ollie', 'grab', 'manual', 'grind', 'spot'].every((id) => (L[id] || 0) >= demoFloor(id) - 1e-9)) break
    }
    await page.waitForTimeout(200)
    teachWait += 200
}
// the lead flip is a React commit — give it a beat after the done flag lands
await page.waitForTimeout(350)
leadV = await cardLead()
const chipLog = await page.evaluate(() => window.__teachLog)
const litFrames = (kw) => chipLog.filter((e) => e.o === '1' && e.t.includes(kw)).length
const hintFrames = (id) => chipLog.filter((e) => e.h === id).length
console.log('teachlog', chipLog.length, 'frames; air', chipLog.filter((e) => e.a).length, '; off-classic', chipLog.filter((e) => e.v !== 0).length)
r.check('a cold plaza greets a first-timer with the watch-card', /WATCH THE LOCAL/.test(cardLead0 || ''), cardLead0)
const litSec = (teach && teach.coach && teach.coach.demo.lit) || {}
const beatOk = (id, n) => litFrames(KW[id]) >= n || (litSec[id] || 0) >= demoFloor(id) - 1e-9
r.check('the attract teaches every beat across the honest loops: each lesson rode the chip on screen at its per-lesson readable floor (slice 13 + #4080 manual/grind/item-2 + slice 24 spot + slice 30 push; floors are world-time, proven per-tick in grindcheck)',
    beatOk('pump', 4) && beatOk('push', 2) && beatOk('ollie', 4) && beatOk('grab', 4) && beatOk('manual', 3) && beatOk('grind', 3) && beatOk('spot', 2),
    ['pump', 'push', 'ollie', 'grab', 'manual', 'grind', 'spot'].map((id) => `${KW[id]}:${litFrames(KW[id])}f${(litSec[id] || 0) >= demoFloor(id) - 1e-9 ? `~${litSec[id].toFixed(2)}s` : ''}`).join(' '))
r.check('chip DOM and contract agree: hints seen match lit frames beat-for-beat (slice 13; #4080 adds manual + grind; slice 24 spot; slice 30 push)',
    ['pump', 'push', 'ollie', 'grab', 'manual', 'grind', 'spot'].every((id) => (hintFrames(id) > 0) === (litFrames(KW[id]) > 0)),
    ['pump', 'push', 'ollie', 'grab', 'manual', 'grind', 'spot'].map((id) => `${id}:${hintFrames(id)}f`).join(' '))
r.check('the demo signs off: all seven honest beats seen, lead flips, tally checks all seven (slice 13 grown by #4080 twice, slice 24 and slice 30)',
    !!teach && teach.coach.demo.done && teach.coach.demo.seen.pump === 1 && teach.coach.demo.seen.push === 1
    && teach.coach.demo.seen.ollie === 1 && teach.coach.demo.seen.grab === 1 && teach.coach.demo.seen.manual === 1 && teach.coach.demo.seen.grind === 1
    && teach.coach.demo.seen.spot === 1
    && /SEEN IT ALL/.test(leadV || '') && (((await tallyText()) || '').match(/✓/g) || []).length === 7,
    `lead "${leadV}" tally "${await tallyText()}"`)

// start and skate with real keystrokes
await page.keyboard.press('Space')
await page.waitForTimeout(200)
for (let i = 0; i < 4; i++) {
    await page.keyboard.down('ArrowUp'); await page.waitForTimeout(420); await page.keyboard.up('ArrowUp')
    await page.keyboard.press('Space'); await page.waitForTimeout(420)
}
const p1 = await pending()
r.check('live skating auto-saves a waiting line', !!p1 && p1.tick >= 120, `tick ${p1 && p1.tick}`)
r.check('the line survives in storage', (await storageTick()) !== null, `stored tick ${await storageTick()}`)

// walk away: reload the page mid-run
await page.reload()
await waitForHook()
const p2 = await pending()
const st0 = await probe()
r.check('after reload the plaza kept the line', !!p2 && p2.tick >= 120, `tick ${p2 && p2.tick}`)
r.check('the attract shows the YOUR RUN WAITS chip', (await chip() || '').includes('YOUR RUN WAITS'), await chip())
r.check('attract still rides on its own (not stuck on the dead run)', st0.screen === 'attract', st0.screen)

// a real R resumes at the packed instant, with the line consumed
const savedScore = p2 && p2.score
const savedLetters = p2 && p2.letters
await page.keyboard.press('KeyR')
await page.waitForTimeout(500)
const st1 = await probe()
r.check('R resumes into the play screen', st1.screen === 'play', st1.screen)
r.check('the waiting line is consumed on resume', (await pending()) === null || (await pending()).tick > p2.tick)
r.check('the ride carries over its baseline', st1.score >= savedScore && Object.keys(st1.letters).length >= savedLetters && st1.timeLeft <= 120,
    `score ${savedScore}->${st1.score}, letters ${savedLetters}->${Object.keys(st1.letters).length}`)

// the resumed sim keeps living
const t0 = st1.tick
await page.waitForTimeout(500)
const t1 = (await probe()).tick
r.check('resumed sim advances', t1 > t0, `tick ${t0} -> ${t1}`)

// #3476: resume tells the player what it carried (the flash rides sim.msg)
let flash = null
try {
    await page.waitForFunction(() => ((document.querySelector('[data-q="msg"]') || {}).textContent || '').includes('RETURNED AT'), { timeout: 1500 })
} catch { /* fall through to the check below */ }
flash = await page.evaluate(() => ((document.querySelector('[data-q="msg"]') || {}).textContent) || null)
r.check('resume flashes what was carried', (flash || '').includes('RETURNED AT'), flash)

// #3476: pause must not stamp the store — the ms is the tell (the throttle
// saveCd keeps ticking while paused, so without the gate the pack would get a
// fresh ms at the same frozen tick).
await page.evaluate(() => window.__grindTest.forceSave())
const pPaused = await storageTick()
const msPaused = await storageMs()
r.check('a fresh pack is stamped before the pause', pPaused !== null && msPaused !== null, `tick ${pPaused}`)
await page.keyboard.press('Escape')
await page.waitForTimeout(2600)
r.check('paused holds the store (no mid-pause save)', (await storageMs()) === msPaused,
    `ms ${msPaused} -> ${await storageMs()}`)
await page.evaluate(() => {
    const raw = window.localStorage.getItem('grindcity.run.v1')
    if (raw) { const r = JSON.parse(raw); r.ms = Date.now() - 26 * 3600 * 1000; window.localStorage.setItem('grindcity.run.v1', JSON.stringify(r)) }
})
await page.reload()
await waitForHook()
r.check('a day-old line retires instead of waiting',
    (await chip()) === null && (await pending()) === null && (await storageTick()) === null,
    `chip ${await chip()}, stored ${await storageTick()}`)

// #3941 slice 193 — THE RESUME CARRIES THE CONTRACT: the flow state lives in
// the cabinet's render closure (flowPeakTier/flowHolds — never in the sim), so
// before this slice a resumed run lost everything it kept: startGhost re-armed
// both at zero and the pack had nowhere to carry them. gcdrive's giftLeg proved
// the keep in one life; this leg packs a kept REDLINE, walks away (reload), and
// resumes with a real R — the over card must still pay the gift off the PACK's
// contract. The forced ride's line is the sim's OWN trick names (strings):
// flowRead only ever reads chain.length, but validRun demands strings, so the
// packed sim must pass validation on reload or the line would retire.
const carryLeg = await page.evaluate(async () => {
    const g = window.__game, t = window.__grindTest
    const frame = () => new Promise(r => setTimeout(r, 180))
    g.reset(7); t.start(); g.step({}, 1); await frame()
    const wallet0 = t.state().shop.wallet
    // giftLeg's forced world, byte for byte — except the line is three real
    // trick names: 7 sub-steps of 10 stepped ticks re-forcing top speed + the
    // line, then the frame that credits the elapsed ticks to tier 3.
    for (let i = 0; i < 7; i++) { t.teleport({ speed: 9, chain: ['Melon', '50-50', 'Boardslide'], chainClean: 0 }); g.step({}, 10) }
    await frame()
    const kept = t.state().flow
    t.forceSave()
    let stored = null
    try { stored = JSON.parse(window.localStorage.getItem('grindcity.run.v1')) } catch { /* no storage */ }
    return { wallet0, kept, stored }
})
r.check('#3941 live: the forced REDLINE is kept before the save — peak 3, kept 3, gift 4 (giftLeg\'s world, sliced at the boundary)',
    carryLeg.kept && carryLeg.kept.tier === 3 && carryLeg.kept.peak === 3 &&
    carryLeg.kept.kept === 3 && carryLeg.kept.gift === 4,
    JSON.stringify(carryLeg.kept))
r.check('#3941 live: the contract rides the waiting line — the stored pack carries peak 3, the REDLINE hold and a kept second (ticks[3] ≥ 60)',
    carryLeg.stored && carryLeg.stored.flow && carryLeg.stored.flow.peak === 3 &&
    carryLeg.stored.flow.holds && carryLeg.stored.flow.holds.tier === 3 &&
    carryLeg.stored.flow.holds.ticks[3] >= 60,
    JSON.stringify(carryLeg.stored && carryLeg.stored.flow))

// walk away: reload the page mid-run — a pack whose flow key failed validation
// would retire the line (validRun refuses a bad shape), so the chip is the
// proof the contract survived the boundary
await page.reload()
await waitForHook()
r.check('#3941 live: after reload the line still waits — the chip proves the pack validated WITH its flow key',
    (await chip() || '').includes('YOUR RUN WAITS'), await chip())

// a real R resumes — and the resumed run's contract is the PACK's contract
await page.keyboard.press('KeyR')
await page.waitForTimeout(150)
// lock the clock the moment the resume lands: the carried hold credits from the
// pack's own tick (one frame of granularity, the chip's), so a frozen world keeps
// the gift's arithmetic exact — +4, never a bonus drift from wall-clock reading
await page.evaluate(() => window.__game.step({}, 0))
const carried = await probe()
r.check('#3941 live: the real R resume carries the contract — peak 3, kept 3, gift 4 off the pack, not the cabinet\'s zero',
    carried.screen === 'play' && carried.flow && carried.flow.peak === 3 &&
    carried.flow.kept === 3 && carried.flow.gift === 4,
    JSON.stringify(carried.flow))

// #6045 item 3 (slice 201): the resume echo — one framed beat, not a fake
// call. It arms at flowCarry with the CONTRACT's held tier (the pack's, not
// the live chip's), rides the flow chip for FLOW_ECHO_T (2.6 s) of WORLD
// time, and #5918's bar holds: no new words — the beat is a data attribute
// and a tier glow, so the short-viewport collision cannot worsen.
const echoArm = await page.evaluate(() => {
    const el = document.querySelector('[data-q="flow-chip"]')
    const s = window.__grindTest.state()
    return {
        echo: s.flowEcho, attr: el && el.getAttribute('data-echo'),
        shadow: el ? el.style.boxShadow : null,
    }
})
r.check('#6045 live: the resume echo arms at the carried tier with its glow — data-echo="3", tier-3 red — and fakes no call: flow.calls stays the resume\'s single first-read rise',
    echoArm.echo && echoArm.echo.tier === 3 && echoArm.attr === '3' &&
    echoArm.shadow.replace(/\s+/g, '').includes('255,77,77') && carried.flow.calls === 1,
    JSON.stringify({ ...echoArm, calls: carried.flow.calls }))

// the 2.6 s decay window rides WORLD time (the drive's clock-freezing step)
// and cold-teleports first: at speed 0 / empty chain the read speaks tier 0,
// so the window credits ticks[0] and leaves ticks[3] frozen — the +4 gift
// below stays exact (a tier-3 window would credit past FLOW_KEEP_AT and grow
// flowKeepBonus). The screen stays 'play' (timeLeft is minutes), so the
// echo block's own decay is the only thing that can clear it — not the hide
// branch, which only fires off the play screen.
await page.evaluate(() => {
    const t = window.__grindTest
    t.teleport({ speed: 0, chain: [] })
    window.__game.step({}, 160) // > FLOW_ECHO_T * 60 = 156 ticks
})
// the contract carries no draw, so step() banks the ticks but the chip's DOM
// sync rides the rAF loop — open the lock and let ONE frame land: echoAge is
// already past 2.6 s from the banked ticks alone, so the first frame decays
// the echo (the poll is just the frame boundary, not extra world time)
await page.evaluate(() => window.__game.release())
let echoGone = null
for (let i = 0; i < 10; i++) {
    await page.waitForTimeout(200)
    echoGone = await page.evaluate(() => {
        const el = document.querySelector('[data-q="flow-chip"]')
        const s = window.__grindTest.state()
        return { screen: s.screen, echo: s.flowEcho, attr: el && el.getAttribute('data-echo'), shadow: el ? el.style.boxShadow : null }
    })
    if (!echoGone.echo) break
}
r.check('#6045 live: the echo decays on world time and leaves no trace — after 160 ticks flowEcho is null, attribute and glow gone, screen still play (decay cleared it, not the hide branch)',
    echoGone.screen === 'play' && echoGone.echo === null && echoGone.attr === null && echoGone.shadow === '',
    JSON.stringify(echoGone))

// force the clock out — checkEnd banks the KEPT gift off the CARRIED contract
// (the same bankGems call as the collected gems, wallet never score)
await page.evaluate(() => {
    const t = window.__grindTest
    t.teleport({ timeLeft: 0.01 })
    window.__game.step({}, 2)
    window.__game.release()
})
// the card rises with the React commit; Space retires an 'over' card, so poll
// — and only a recap screen ever earns a key
for (let i = 0; i < 8; i++) {
    const s = await page.evaluate(() => window.__grindTest.state().screen)
    if (s === 'over') {
        if (await page.evaluate(() => !!document.querySelector('[data-q="flow-gift"]'))) break
        await page.waitForTimeout(150)
        continue
    }
    if (s === 'replay' || s === 'flight') { await page.keyboard.press('Space'); await page.waitForTimeout(250) }
    else await page.waitForTimeout(150)
}
const giftOver = await page.evaluate(() => {
    const t = window.__grindTest
    const el = document.querySelector('[data-q="flow-gift"]')
    return {
        txt: el ? el.textContent.trim() : null,
        color: el ? el.style.color : null,
        wallet: t.state().shop.wallet, flowKept: t.state().flow.kept,
    }
})
r.check('#3941 live: the over card pays the CARRIED keep — YOUR FLOW HELD REDLINE +4 BANKED in the chip\'s own red, and the wallet holds the gift',
    giftOver.txt === 'YOUR FLOW HELD REDLINE — +4 ◆ BANKED' && giftOver.color === 'rgb(255, 77, 77)' &&
    giftOver.wallet - carryLeg.wallet0 >= 4 && giftOver.flowKept === 3,
    JSON.stringify(giftOver))

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
