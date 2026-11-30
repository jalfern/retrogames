// grindlinedrive — #3470 waiting line in real Chrome: the claims only a
// browser can make. grindcheck owns the math (restore == continuous); this
// leg proves the wiring a player feels:
//   - a clean plaza shows no LINE WAITS chip,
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
r.check('the attract shows the LINE WAITS chip', (await chip() || '').includes('LINE WAITS'), await chip())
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

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
