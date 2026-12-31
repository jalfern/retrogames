// GALAGA — Chrome plays the hive with NOTHING but real key events, and the
// claims a Node harness cannot see are graded in PIXELS:
//
//   npm run galactplay     (needs `npm run dev`)
//
//   1. THE INPUT PATH — arrows move, Space fires, on the real event stack.
//   2. THE PAINT FOLLOWS PHYSICS — the fighter is sampled at the exact
//      canvas pixel the sim reports, before and after a real move.
//   3. THE CAPTURE CHAIN END TO END IN THE BROWSER — the real Flagship
//      drops a real beam, a real keypress steers the fighter into it, the
//      next stage carries a real captive, gunfire frees it and a real
//      dodge-under-the-falling-fighter earns the DOUBLE.
//   4. DEATH AND RESTART loop back to attract and to a fresh run.
// The path audit, tree pins, slack rule and determinism live in
// scripts/galactcheck.mjs (Node) — this suite proves the browser plumbing.
import { launch, requireDevServer, Report, relayNoise } from './lib/harness.mjs'

const URL = process.env.GALAGA_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/galaga`
await requireDevServer(URL)

const r = new Report('galactplay')
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 620, height: 900 }, deviceScaleFactor: 1 })
page.setDefaultTimeout(180000)
const errors = []
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) errors.push(`[console.error] ${m.text()}`) })

const probe = () => page.evaluate(() => window.__galagaTest.probe())
const wait = (ms) => page.waitForTimeout(ms)
const waitEv = async (type, tries = 600) => {
    for (let i = 0; i < tries; i++) {
        const s = await probe()
        if (s.evLog.some((e) => e.type === type)) return s
        await wait(50)
    }
    return null
}

await page.goto(URL, { waitUntil: 'load' })
try {
    await page.waitForFunction(() => !!window.__galagaTest, null, { timeout: 30000 })
} catch {
    r.check('DEV hook exists', false, 'window.__galagaTest never appeared (dev server? /galaga route?)')
    r.exit(browser)
}
r.check('DEV hook exists', true)
await wait(800)

// ---- attract: the autopilot's proven run plays itself in a real tab ----
{
    const a = await probe()
    r.check('opens in attract mode', a.screen === 'attract', `screen=${a.screen}`)
    let kills = 0, tickGrew = false
    const t0 = a.tick
    // #12934: the proven run's first kill lands at sim tick 257 (offline replay:
    // 6615 inputs, kill at tick 257, score 3245 at script end). A fixed 25×160 ms
    // window samples ~240-255 ticks and closes BEFORE the first kill — kills=0 on
    // any box whose probe latency is cheap (the #12912 pair moved the volley
    // economy later; this window was sized before that). Poll until the first kill
    // lands or a tick budget expires: the window grows with the machine, the claim
    // stays. A frozen sim still fails both checks — the tick never grows and the
    // kill never lands.
    const KILL_BUDGET = 1200 // ticks ≈ 20 s of sim at 60 Hz — 4.7× the first kill's tick
    for (let i = 0; i < 150; i++) {
        const s = await probe()
        tickGrew = tickGrew || s.tick > t0 + 60
        kills = Math.max(kills, s.evLog.filter((e) => e.type === 'kill').length)
        if (kills > 0 || s.tick > t0 + KILL_BUDGET) break
        await wait(160)
    }
    r.check('attract sim is live (the proven run replays)', tickGrew, `tick ${t0} -> ${(await probe()).tick}`)
    r.check('the autopilot demo is actually KILLING bees', kills > 0, `kills=${kills} inside a ${KILL_BUDGET}-tick window`)
}

// ---- a real key starts a fresh run ----
await page.keyboard.press('KeyZ')
await wait(300)
{
    const a = await probe()
    r.check('a real key starts a fresh run', a.screen === 'play' && a.lives === 3 && a.wave === 0, `screen=${a.screen} lives=${a.lives}`)
    let live = null
    for (let i = 0; i < 100 && !live; i++) {
        const s = await probe()
        live = s.player.state === 'alive' && s.enemies.length > 0
        if (!live) await wait(100)
    }
    r.check('the fighter goes live after the stage banner, fleet on formation', !!live, JSON.stringify((await probe()).player))
}

// ---- arrows move, Space fires ----
{
    const a = await probe()
    await page.keyboard.down('ArrowRight')
    await wait(500)
    const b = await probe()
    await page.keyboard.up('ArrowRight')
    r.check('ArrowRight moves the fighter (real keys)', b.player.x > a.player.x + 15, `${a.player.x} -> ${b.player.x}`)
    await page.keyboard.press('Space')
    await wait(120)
    const c = await probe()
    r.check('Space fires (bullets in flight)', c.player.shots > 0 || c.evLog.some((e) => e.type === 'fire' && e.tick > b.tick), `shots=${c.player.shots}`)
}

// ---- paint follows physics ----
{
    await page.evaluate(() => window.__galagaTest.setup({ player: { x: 60, y: 258, state: 'alive', invuln: 0 } }))
    await wait(120)
    const sample = () => page.evaluate(() => {
        const q = window.__galagaTest.probe()
        const g = document.querySelector('canvas[data-galaga-stage]').getContext('2d')
        const d = g.getImageData(Math.max(0, q.player.x - 6), Math.max(0, q.player.y - 8), 13, 15).data
        let red = 0
        for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] < 110 && d[i + 2] < 110) red++
        return { red, x: q.player.x, st: q.player.state }
    })
    const maxRed = async () => {
        let best = 0
        for (let i = 0; i < 6; i++) { best = Math.max(best, (await sample()).red); await wait(90) }
        return best
    }
    const red1 = await maxRed()
    await page.keyboard.down('ArrowRight')
    await wait(700)
    await page.keyboard.up('ArrowRight')
    const s2 = await sample()
    const red2 = await maxRed()
    r.check('the fighter is PAINTED at the pixel the physics reports, before and after a real move',
        red1 >= 2 && red2 >= 2 && s2.x > 60 + 15, `red ${red1}/${red2} at x 60->${s2.x.toFixed(0)} (${s2.st})`)
    // #12937: bees flap on a 21-frame (~350 ms) three-beat cycle, so a single-frame
    // sample lands on whichever beat the moment falls in — tucked beats read 47-64 px
    // against the >60 threshold and flipped red run-to-run with no code change. Take
    // the max across a window covering one full beat cycle (8 x 60 ms = 480 ms): every
    // beat is seen, and a fleet with no bees drawn still never clears it.
    let fleetMin = Infinity, fleetMax = 0
    for (let i = 0; i < 8; i++) {
        const fleet = await page.evaluate(() => {
            const g = document.querySelector('canvas[data-galaga-stage]').getContext('2d')
            const d = g.getImageData(0, 20, 224, 180).data
            let yellow = 0
            for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 150 && d[i + 2] < 110) yellow++
            return yellow
        })
        fleetMin = Math.min(fleetMin, fleet)
        fleetMax = Math.max(fleetMax, fleet)
        await wait(60)
    }
    r.check('the fleet is drawn (yellow bee pixels on the board)', fleetMax > 60, `max ${fleetMax} px across the beat cycle (min ${fleetMin})`)
}

// ---- THE CAPTURE CHAIN, end to end, real keys only ----
{
    // #5911: invulnerable pilot through the capture phase — fleet fire cannot steal the
    // beam. The capture restart rewinds invuln to 100 ticks (sim.js endStage 'capture'),
    // so the chain tops it back up once after the restart, below. This section proves the
    // capture/rescue MECHANICS with real keys, not survivability: section 4 proves
    // lethality separately, and the Node galactcheck chain runs invulnerable the same way.
    await page.evaluate(() => window.__galagaTest.setup({ wave: 1, player: { x: 112, y: 258, state: 'alive', invuln: 1e9 }, lives: 9 }))
    // the band is a fixed band on a scripted path: STEER into it with real keys
    let capped = null
    for (let i = 0; i < 1200 && !capped; i++) {
        const st = await probe()
        if (st.evLog.some((e) => e.type === 'captured')) { capped = st; break }
        if (st.player.state === 'alive' && st.beam > 0) {
            const dx = st.beam - st.player.x
            if (Math.abs(dx) > 4) {
                await page.keyboard.down(dx > 0 ? 'ArrowRight' : 'ArrowLeft')
                await wait(60)
                await page.keyboard.up(dx > 0 ? 'ArrowRight' : 'ArrowLeft')
            } else await wait(30)
        } else await wait(50)
        capped = null
    }
    r.check('the Flagship real-beamed a real fighter (real keys steered into it)', !!capped, capped ? `lives now ${(await probe()).lives}` : 'no capture in 60 s')
    if (capped) {
        let s = null
        for (let i = 0; i < 200; i++) {
            s = await probe()
            if (s.enemies.some((e) => e.kind === 'captive')) break
            await wait(60)
        }
        r.check('a captured fighter becomes a captive escort on the restarted stage',
            s.escorts >= 1 && s.enemies.some((e) => e.kind === 'captive'), `escorts=${s.escorts} captive-in-fleet=${s.enemies.some((e) => e.kind === 'captive')}`)
        // #5911: the capture restart reset invuln to 100 ticks; top the pilot back up ONCE
        // here — after the restart, before the dive/catch phases. No `wave` key, so setup
        // merges the player field without rebuilding the stage, and evLog holds only the
        // already-consumed 'captured' event: the clear cannot race the 'fighterloose' /
        // 'rescued' detections below (both fire later). A death mid-fall (deadT 90 ticks
        // outlives the pod fall) would only steal the catch this section is about.
        await page.evaluate(() => window.__galagaTest.setup({ player: { invuln: 1e9 } }))
        // wait for the CAPTOR PAIR to dive (the captive's dive pulls its Boss
        // Galaga down with it), then shoot the BOSS with REAL Space presses —
        // the rescue is the boss mid-dive, never the captive itself
        let loose = null
        for (let i = 0; i < 500 && !loose; i++) {
            const st = await probe()
            // while a captive lives, Rule 3 grounds the whole roster — the
            // ONLY boss that can be diving is the one holding the captive
            const bs = st.enemies.find((e) => e.kind === 'boss' && e.state === 'dive')
            const capt = st.enemies.find((e) => e.kind === 'captive')
            if (bs) {
                const dx = bs.x - st.player.x
                // fire only when the captive is NOT in the bullet's lane — a
                // stray hit on your own captive is the loss, not the rescue
                const clear = !capt || Math.abs(capt.x - bs.x) > 14
                if (Math.abs(dx) > 6) {
                    await page.keyboard.down(dx > 0 ? 'ArrowRight' : 'ArrowLeft')
                    await wait(90)
                    await page.keyboard.up(dx > 0 ? 'ArrowRight' : 'ArrowLeft')
                } else if (st.player.shots === 0 && clear) {
                    // #5911: fire only with no bullet in flight. A stray bullet still
                    // travelling at the kill moment shoots down the just-released falling
                    // fighter — the game's real friendly-fire rule — and the catch never
                    // lands (diag: lostfighter 4 ticks after fighterloose, pod 2px away).
                    await page.keyboard.press('Space')
                    await wait(90)
                } else {
                    await wait(40) // bullet in flight or lane blocked; let it resolve
                }
            } else {
                await wait(50)
            }
            loose = (await probe()).evLog.find((e) => e.type === 'fighterloose') || null
        }
        r.check('gunfire (real Space) takes down the Boss Galaga diving with YOUR fighter', !!loose)
        if (loose) {
            let resc = null
            for (let i = 0; i < 400 && !resc; i++) {
                const st = await probe()
                if (st.player.state === 'alive') {
                    if (st.fallers.length) {
                        // steer under the real falling fighter with real keys
                        const fx = st.fallers[0]
                        const dx = fx - st.player.x
                        if (Math.abs(dx) > 5) {
                            await page.keyboard.down(dx > 0 ? 'ArrowRight' : 'ArrowLeft')
                            await wait(60)
                            await page.keyboard.up(dx > 0 ? 'ArrowRight' : 'ArrowLeft')
                        }
                    }
                }
                resc = (await probe()).evLog.find((e) => e.type === 'rescued') || null
                await wait(30)
            }
            r.check('catching the falling fighter with a real ship earns the DOUBLE', !!resc, `double=${(await probe()).double}`)
        }
    }
}

// ---- death and restart ----
{
    await page.evaluate(() => window.__galagaTest.setup({ wave: 0, player: { x: 112, y: 258, state: 'alive', invuln: 0 }, lives: 1 }))
    const died = await waitEv('death', 800)
    r.check('the hive can kill a motionless player (the sim is not rigged in the browser)', !!died)
    let over = null
    for (let i = 0; i < 400 && !over; i++) { over = (await probe()).screen === 'over'; if (!over) await wait(50) }
    r.check('the last life ends the game (over screen)', over)
    await wait(1500)
    await page.keyboard.press('KeyZ')
    await wait(400)
    const mid = await probe()
    if (mid.screen === 'attract') { await page.keyboard.press('KeyZ'); await wait(400) }
    const fresh = await probe()
    r.check('a real key restarts from the attract screen into a fresh run', fresh.screen === 'play' && fresh.lives === 3, `screen=${fresh.screen} lives=${fresh.lives}`)
}

// ---- the pause door ----
{
    await page.keyboard.press('Shift+Slash')
    await wait(300)
    r.check('a real ? opens the pause overlay', (await page.locator('text=RESUME GAME').count()) > 0)
    await page.keyboard.press('Shift+Slash')
    await wait(250)
    r.check('a real ? closes it again', (await page.locator('text=RESUME GAME').count()) === 0)
}

// ---- #5912 HUD-in-canvas: the banner reads are PIXELS, state-tied ----
// The DOM box is gone; score/lives/stage are drawn into the canvas' reserved
// banner band at sim resolution. Prove them three ways: a positive signal per
// read (red 1UP, hull-white score digits), a state-tied law (reserves paint
// ship icons iff lives > 1, under a strict hull-white predicate no star,
// nebula or enemy pixel reaches), and the phone-width chrome clearance on the
// canvas band rect the reads sit in — on a phone shape the canvas fills the
// width, so the fixed ARCADE/FEEDBACK (top-left) and PAUSE/mute (top-right)
// chrome sit directly over the band; the reads must stay clear of it (#3358).
await page.setViewportSize({ width: 390, height: 844 })
await wait(400)
{
    const gone = await page.evaluate(() => !document.querySelector('[data-hud="box"]'))
    r.check('the DOM HUD box is gone — the reads are canvas pixels now', gone)
    const px = await page.evaluate(() => {
        const g = document.querySelector('canvas[data-galaga-stage]').getContext('2d')
        const count = (x, y, w, h, pred) => {
            const d = g.getImageData(x, y, w, h).data
            let n = 0
            for (let i = 0; i < d.length; i += 4) if (pred(d[i], d[i + 1], d[i + 2])) n++
            return n
        }
        const red = (R, G, B) => R > 200 && G < 110 && B < 110
        const hull = (R, G, B) => R > 230 && G > 230 && B > 240
        return {
            up: count(8, 3, 18, 7, red),
            score: count(8, 12, 36, 7, hull),
        }
    })
    r.check('the banner reads are painted: red 1UP, hull-white score digits',
        px.up > 8 && px.score > 8, `1UP red=${px.up} score white=${px.score}`)
    await page.evaluate(() => window.__galagaTest.setup({ lives: 3 }))
    await wait(150)
    const lifeRowWhite = () => page.evaluate(() => {
        const g = document.querySelector('canvas[data-galaga-stage]').getContext('2d')
        const d = g.getImageData(6, 20, 73, 10).data
        let n = 0
        for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] > 230 && d[i + 2] > 240) n++
        return n
    })
    const withReserves = await lifeRowWhite()
    await page.evaluate(() => window.__galagaTest.setup({ lives: 1 }))
    await wait(150)
    const noReserves = await lifeRowWhite()
    r.check('reserves paint ship icons in the life row iff lives > 1',
        withReserves > 20 && noReserves === 0, `white px ${withReserves} (lives 3) vs ${noReserves} (lives 1)`)
    const hits = await page.evaluate(() => {
        const cr = document.querySelector('canvas[data-galaga-stage]').getBoundingClientRect()
        const band = { l: cr.left, r: cr.right, t: cr.top, b: cr.top + cr.height * (30 / 288) }
        const out = []
        for (const sel of ['[data-nav="arcade"]', '[data-nav="pause"]', '[data-feedback="open"]', '[aria-label="Mute"]']) {
            const el = document.querySelector(sel)
            if (!el) continue
            const c = el.getBoundingClientRect()
            if (c.width === 0 || c.height === 0) continue
            if (band.l < c.right && band.r > c.left && band.t < c.bottom && band.b > c.top) out.push(sel)
        }
        return out
    })
    r.check('the canvas banner band (where the reads live) clears all fixed chrome at phone width',
        hits.length === 0, hits.join(', ') || 'clear')
}
await page.setViewportSize({ width: 620, height: 900 })
await wait(300)

r.check('zero page errors across the whole playthrough', errors.length === 0, errors.slice(0, 4).join(' | '))
r.exit(browser)
