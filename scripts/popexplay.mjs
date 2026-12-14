// popexplay — the advisory browser driver for PRINCE OF PERSIA EX (stages 1 +
// 2a + 2b of #7243): boot into the attract demo, real-key start, real-key run
// + jump, a staged fatal fall, the court restarting under the running hour —
// then the second court: the bottomless shaft and the spike crown killing in
// the browser, each restarting on the terrace; then the third court: the
// guard's wind-up, the held-block parry, the riposte that kills him and
// clears the post — with zero page errors and screenshots for the eye.
// Needs `npm run dev` (or POPEX_URL).
import { launch, openGame, Report, opt } from './lib/harness.mjs'

const URL = process.env.POPEX_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/prince-of-persia-ex`
const r = new Report('popexplay')
const browser = await launch({ headless: opt(process.argv, '--headful', true) === false })
const page = await openGame(browser, { url: URL, hook: '__popexTest', start: false, viewport: { width: 960, height: 620 } })

const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
const probe = () => page.evaluate(() => window.__popexTest.probe())
const hash = () => page.evaluate(() => window.__popexTest.hash())

// 1. attract: the demo is alive, and it is the game's own brain driving
let p = await probe()
r.check('boots into attract', p.attract === true && p.status === 'play', `attract=${p.attract} status=${p.status}`)
const h1 = await hash()
await page.waitForTimeout(700)
const h2 = await hash()
r.check('the court demonstrates itself (attract autopilot)', h1 !== h2, `hash ${h1} -> ${h2}`)
await page.screenshot({ path: 'scripts/.shots/popex-attract.png' })

// 2. any key starts the run
await page.keyboard.press('Space')
await page.waitForTimeout(250)
p = await probe()
r.check('any key starts the run', p.attract === false && p.status === 'play', `attract=${p.attract}`)
const clock0 = p.clock
// the hour is 216000 ticks — one hour at the 60 Hz clock the sim runs on
r.check('the hour begins at 60:00', clock0 > 215000 && clock0 <= 216000, `clock=${clock0}`)

// 3. real-key play: the run covers ground, a held jump leaves and lands
const x0 = p.x
await page.keyboard.down('ArrowRight')
await page.waitForTimeout(600)
p = await probe()
r.check('running covers ground', p.x > x0 + 60, `x ${x0.toFixed(1)} -> ${p.x.toFixed(1)}`)
await page.keyboard.down('Space')
await page.waitForTimeout(120)
const air = await probe()
r.check('the jump leaves the ground', !air.onGround, `state=${air.state} vy=${air.vy.toFixed(1)}`)
await page.keyboard.up('Space')
await page.waitForTimeout(900)
await page.keyboard.up('ArrowRight')
p = await probe()
r.check('the jump lands back on the floor', p.onGround, `state=${p.state} y=${p.y.toFixed(1)}`)
await page.screenshot({ path: 'scripts/.shots/popex-play.png' })

// 4. death: a staged fatal fall, then the court restarts under the hour
await page.evaluate(() => window.__popexTest.plunge())
let sawDying = false
for (let i = 0; i < 40 && !sawDying; i++) {
    await page.waitForTimeout(100)
    p = await probe()
    if (p.status === 'dying') sawDying = true
}
r.check('a deep fall is fatal', sawDying, `status=${p.status}`)
for (let i = 0; i < 60 && p.status !== 'play'; i++) {
    await page.waitForTimeout(100)
    p = await probe()
}
r.check('the court restarts him', p.status === 'play', `status=${p.status}`)
r.check('the death did not end the run (no lives)', p.hp === 3, `hp=${p.hp}`)
r.check('the hour kept running through the death', p.clock < clock0, `clock ${clock0} -> ${p.clock}`)
r.check('he is back at the start marker', Math.abs(p.x - 72) < 2 && Math.abs(p.y - 432) < 2, `x=${p.x.toFixed(1)} y=${p.y.toFixed(1)}`)
await page.screenshot({ path: 'scripts/.shots/popex-restart.png' })

// 5. the second court: the shaft and the spikes kill in the browser too
await page.evaluate(() => window.__popexTest.goto(1))
await page.waitForTimeout(250)
p = await probe()
r.check('the driver reaches the moon terrace', p.level === 1 && p.status === 'play', `level=${p.level} status=${p.status}`)
await page.screenshot({ path: 'scripts/.shots/popex-terrace.png' })
// the staged plunge drops at col 10 — solid ground on the first court, but a
// hole in the floor row here: the same fall, a different death
await page.evaluate(() => window.__popexTest.plunge())
sawDying = false
for (let i = 0; i < 60 && !sawDying; i++) {
    await page.waitForTimeout(100)
    p = await probe()
    if (p.status === 'dying') sawDying = true
}
r.check('the shaft is bottomless', sawDying && p.deathReason === 'void', `status=${p.status} why=${p.deathReason}`)
for (let i = 0; i < 60 && p.status !== 'play'; i++) {
    await page.waitForTimeout(100)
    p = await probe()
}
r.check('the shaft restarts him on the terrace', p.status === 'play' && p.level === 1, `status=${p.status} level=${p.level}`)
// and the crown: standing on the spike row kills — no safe rim
await page.evaluate(() => window.__popexTest.spike())
sawDying = false
for (let i = 0; i < 40 && !sawDying; i++) {
    await page.waitForTimeout(100)
    p = await probe()
    if (p.status === 'dying') sawDying = true
}
r.check('the spikes kill on contact', sawDying && p.deathReason === 'spike', `status=${p.status} why=${p.deathReason}`)
for (let i = 0; i < 60 && p.status !== 'play'; i++) {
    await page.waitForTimeout(100)
    p = await probe()
}
r.check('the spikes restart him on the terrace', p.status === 'play' && p.level === 1 && p.hp === 3, `status=${p.status} hp=${p.hp}`)
await page.screenshot({ path: 'scripts/.shots/popex-spikes.png' })

// 6. the third court: the guard duel — telegraph, parry, riposte, death
await page.evaluate(() => window.__popexTest.goto(2))
await page.waitForTimeout(250)
p = await probe()
r.check('the driver reaches the guard post', p.level === 2 && p.status === 'play' && p.guards.length === 1, `level=${p.level} guards=${p.guards.length}`)
// stage the prince a stride from the post (the audit's own staging), then let
// the guard notice him. Block goes up and stays up: the parry is sampled
// inside the swing window, so a held block catches the first wind-up (and
// any retry), and the riposte strikes underneath it.
await page.evaluate(() => window.__popexTest.duel())
await page.keyboard.down('ArrowUp')
let sawWind = false
let sawParry = false
for (let i = 0; i < 200 && !sawParry; i++) {
    await page.waitForTimeout(50)
    p = await probe()
    const gd = p.guards[0]
    if (gd.state === 'wind') sawWind = true
    if (gd.state === 'stunned') sawParry = true
}
r.check('the guard winds up before he swings', sawWind, `guards=${JSON.stringify(p.guards[0])}`)
r.check('a block held through the wind-up parries him', sawParry, `state=${p.guards[0].state}`)
await page.screenshot({ path: 'scripts/.shots/popex-parry.png' })
// riposte: every time he reels, strike — three hearts, three swings. Block
// stays held through wind-ups (the strike has no up-gate). Between reels the
// guard backs off out of blade range, and his wind-up whiffs at the old
// module's dead band (wind at REACH, blade at REACH-4 — the same 4 px the
// 1989 rebuild had); the faithful answer is footwork: step in during his cool
// beat, never during the wind-up, and block again before the blade starts.
let swings = 0
const seenStates = {}
for (let i = 0; i < 600 && !p.guards[0].dead; i++) {
    const gd = p.guards[0]
    seenStates[gd.state] = (seenStates[gd.state] || 0) + 1
    if (gd.state === 'stunned') {
        await page.keyboard.down('KeyX')
        await page.waitForTimeout(60)
        await page.keyboard.up('KeyX')
        swings++
        await page.waitForTimeout(300) // the live window plays out inside the reel
    } else if (gd.state === 'wind') {
        await page.waitForTimeout(50) // block is up — the parry samples inside
    } else if (Math.abs(gd.x - p.x) > 40) {
        // cool (or alert far out): step in, block off while walking
        await page.keyboard.up('ArrowUp')
        await page.keyboard.down('ArrowRight')
        for (let j = 0; j < 40; j++) {
            await page.waitForTimeout(20)
            const pr = await probe()
            if (Math.abs(pr.guards[0].x - pr.x) <= 40 || pr.guards[0].state === 'wind' || pr.guards[0].state === 'stunned') break
        }
        await page.keyboard.up('ArrowRight')
        await page.keyboard.down('ArrowUp')
    } else {
        await page.waitForTimeout(50)
    }
    p = await probe()
}
await page.keyboard.up('ArrowUp')
r.check('the riposte bites: three swings, three hearts', p.guards[0].hp === 0 && p.guards[0].dead,
    `hp=${p.guards[0].hp} swings=${swings} states=${JSON.stringify(seenStates)} end=${JSON.stringify(p.guards[0])} prince=${p.x.toFixed(0)},hp${p.hp},block=${p.block},strikeT=${p.strikeT}`)
r.check('the prince stands unharmed over the fallen guard', p.hp === 3, `hp=${p.hp}`)
await page.screenshot({ path: 'scripts/.shots/popex-guarddown.png' })
// and the post clears: walk east to the exit. The end card confirms on a fresh
// press, so the held ArrowRight cannot insta-restart the run on the win frame.
await page.keyboard.down('ArrowRight')
for (let i = 0; i < 200 && p.status !== 'won'; i++) {
    await page.waitForTimeout(100)
    p = await probe()
}
await page.keyboard.up('ArrowRight')
r.check('the fallen post clears the court', p.status === 'won', `status=${p.status}`)
await page.screenshot({ path: 'scripts/.shots/popex-post-cleared.png' })

// 7. the whole drive left no trace in the console
r.check('zero page errors', errors.length === 0, errors.join(' | '))

r.exit(browser)