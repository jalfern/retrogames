// gardendrive (#4052): live integration proof of the wave lead-in with REAL
// events — start from attract, plant a daisy, then the dread window: the
// "A HUGE WAVE IS COMING" state lights BEFORE the big wave's first spawn, the
// screen visibly changes across the lead (pennant + pulse + ribbon), and the
// arrival hardens it. The rule itself is pinned by gardencheck §12 (Node);
// this proves the shipping build carries it in the browser, zero page errors,
// and restarts clean.
//
// Run: npm run dev in another terminal (DEV_PORT, default 5173), then
//      node scripts/gardendrive.mjs
import { launchChrome } from './lib/chromeboot.mjs'
import { Report } from './lib/harness.mjs'

const URL = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/garden-guard`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await launchChrome({ channel: process.env.SHOT_CHANNEL || 'chrome', extraArgs: ['--autoplay-policy=no-user-gesture-required'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const r = new Report('gardendrive')
const errs = []
page.on('pageerror', (e) => { if (!/AudioContext encountered an error from the audio device/i.test(String(e))) errs.push(String(e)) })

const probe = () => page.evaluate(() => window.__gardenTest.probe())

await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction('!!window.__gardenTest', null, { timeout: 30000 })
r.check('boots to attract', (await probe()).screen === 'attract')

// real key starts the game; a real digit + space plants the first daisy
await page.keyboard.press('Space')
for (let i = 0; i < 40 && (await probe()).screen !== 'play'; i++) await sleep(100)
r.check('a real key starts a live game', (await probe()).screen === 'play')
await page.keyboard.press('Digit1')
await sleep(200)
for (let i = 0; i < 5 && (await probe()).plants === 0; i++) { await page.keyboard.press('Space'); await sleep(200) }
r.check('digit + SPACE plants a daisy', (await probe()).plants === 1, `plants=${(await probe()).plants}`)

// wait out the ordinary waves, then watch the dread window
let warnSeen = null, preShot = null
for (let i = 0; i < 240 && !warnSeen; i++) {
    const p = await probe()
    if (p.warn) warnSeen = p
    else if (p.spawned > 0 && !preShot) preShot = await page.screenshot({ path: '/tmp/garden-pre-warn.png' })
    await sleep(150)
}
r.check('the lead-in fires before the horde', !!warnSeen, warnSeen ? `spawned=${warnSeen.spawned}/${warnSeen.total}` : 'no warn window in 36s')

if (warnSeen) {
    const spawnedAtWarn = warnSeen.spawned
    const warnShot = await page.screenshot({ path: '/tmp/garden-warn.png' })
    // the painted frame pairs the logical state at capture time: the screen we
    // just drew is the dread window, per the sim
    const pair = await probe()
    r.check('drawn frame pairs the logical warn state', pair.warn === true && pair.screen === 'play', `warn=${pair.warn}`)
    await sleep(1200) // still inside the 3 s lead
    const mid = await probe()
    r.check('the dread holds while the player preps (no spawn yet)', mid.warn && mid.spawned === spawnedAtWarn,
        `warn=${mid.warn} spawned=${mid.spawned} vs ${spawnedAtWarn}`)
    const arrived = { p: null }
    for (let i = 0; i < 60 && !arrived.p; i++) { const p = await probe(); if (p.big) arrived.p = p; await sleep(100) }
    r.check('arrival: big wave up and the lead-in clears', !!arrived.p && !arrived.p.warn, arrived.p ? `spawned=${arrived.p.spawned}` : 'never arrived')
    const bigShot = await page.screenshot({ path: '/tmp/garden-big.png' })
    if (preShot) {
        r.check('the lead-in visibly changes the screen (not a frozen frame)',
            Buffer.compare(preShot, warnShot) !== 0 && Buffer.compare(warnShot, bigShot) !== 0,
            'pre/warn/big frames all differ')
    } else {
        r.skip('pre-warn baseline capture', 'no painted frame before the lead')
    }
}

// contract restart: reset lands on tick 0, release hands the clock back
const zero = await page.evaluate(() => window.__game.reset(7))
r.check('reset(7) returns to the opening tick', zero.tick <= 2 && zero.plants === 0, `tick=${zero.tick}`)
await page.evaluate(() => window.__game.release())
await sleep(400)
r.check('release() resumes the loop', (await probe()).tick > 0)

r.check('zero page errors across the drive', errs.length === 0, errs.join(' | '))
await browser.close()
process.exit(r.exit())
