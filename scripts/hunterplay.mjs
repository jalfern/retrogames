// SPY HUNTER — Chrome plays the highway with NOTHING but real key events,
// and the claims a Node harness cannot see are graded in PIXELS:
//
//   npm run hunterplay     (needs `npm run dev`)
//
//   1. THE INPUT PATH — arrows steer, Space guns, X fires a missile, all on
//      the real event stack.
//   2. THE PAINT FOLLOWS PHYSICS — the G-6155 is sampled at the exact canvas
//      pixel the sim reports, before and after a real steering move.
//   3. THE REAL SCRIPT RUNS IN THE BROWSER — oil scripted into the road
//      spins the car (drift sampled from the sim), and a missile fired with
//      a real key kills the gunboat in the river the road cannon can't reach.
//   4. DEATH and restart loop back through the attract screen — which is the
//      autopilot's proven run playing itself, scoring on its own.
// The road audit, ledger, slack rule and mutants live in huntercheck.mjs.
import { launch, requireDevServer, Report, relayNoise } from './lib/harness.mjs'

const URL = process.env.HUNTER_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/spy-hunter`
await requireDevServer(URL)

const r = new Report('hunterplay')
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 620, height: 760 }, deviceScaleFactor: 1 })
page.setDefaultTimeout(180000)
const errors = []
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) errors.push(`[console.error] ${m.text()}`) })

const probe = () => page.evaluate(() => window.__spyTest.probe())
const wait = (ms) => page.waitForTimeout(ms)
const tap = async (key, ms) => { await page.keyboard.down(key); await wait(ms); await page.keyboard.up(key) }

await page.goto(URL, { waitUntil: 'load' })
try {
    await page.waitForFunction(() => !!window.__spyTest, null, { timeout: 30000 })
} catch {
    r.check('DEV hook exists', false, 'window.__spyTest never appeared (dev server? /spy-hunter route?)')
    r.exit(browser)
}
r.check('DEV hook exists', true)
await wait(1000)

// ---- attract: the autopilot's proven run plays itself in a real tab ----
{
    const a = await probe()
    r.check('opens in attract mode', a.screen === 'attract', `screen=${a.screen}`)
    let kills = 0, tickGrew = false
    const t0 = a.tick
    for (let i = 0; i < 110; i++) {   // ~16 s of real attract — long enough to reach the first scripted kill
        const s = await probe()
        tickGrew = tickGrew || s.tick > t0 + 60
        kills = Math.max(kills, s.evLog.filter((e) => e.type === 'kill').length)
        if (kills > 0 && tickGrew) break
        await wait(150)
    }
    r.check('attract sim is live (the proven run replays)', tickGrew, `tick ${t0} -> ${(await probe()).tick}`)
    r.check('the autopilot demo is actually KILLING traffic', kills > 0, `kills=${kills}`)
}

// ---- a real key starts a fresh run ----
await page.keyboard.press('KeyZ')
await wait(400)
{
    const a = await probe()
    r.check('a real key starts a fresh run', a.screen === 'play' && a.lives === 3 && a.stage === 0 && a.tick < 200,
        `screen=${a.screen} lives=${a.lives} stage=${a.stage} tick=${a.tick}`)
}

// ---- arrows steer, Space guns: the real event stack ----
{
    const a = await probe()
    await tap('ArrowRight', 500)
    const b = await probe()
    r.check('ArrowRight steers right (real keys)', b.player.x > a.player.x + 12, `${a.player.x} -> ${b.player.x}`)
    await tap('ArrowLeft', 500)
    const c = await probe()
    r.check('ArrowLeft steers left (real keys)', c.player.x < b.player.x - 12, `${b.player.x} -> ${c.player.x}`)
    await page.keyboard.down('Space')
    await wait(300)
    await page.keyboard.up('Space')
    const d = await probe()
    r.check('Space fires the machine gun', d.shots > 0 || d.heat > 0, `shots=${d.shots} heat=${d.heat.toFixed(1)}`)
}

// ---- paint follows physics: the car is where the sim says, in pixels ----
{
    await page.evaluate(() => window.__spyTest.setup({ player: { x: 120, spin: 0, dead: 0, offT: 0, invuln: 1e9 } }))
    await wait(150)
    const sample = () => page.evaluate(() => {
        const q = window.__spyTest.probe()
        const g = document.querySelector('canvas[data-spy-stage]').getContext('2d')
        const d = g.getImageData(Math.round(q.player.x - 8), 182 - 13, 17, 27).data
        let white = 0
        for (let i = 0; i < d.length; i += 4) if (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 240) white++
        return { white, x: q.player.x }
    })
    const maxWhite = async () => {
        let best = 0
        for (let i = 0; i < 5; i++) { best = Math.max(best, (await sample()).white); await wait(90) }
        return best
    }
    const w1 = await maxWhite()
    await tap('ArrowRight', 700)
    const s2 = await sample()
    const w2 = await maxWhite()
    r.check('the G-6155 is PAINTED at the pixel the physics reports, before and after a real steer',
        w1 >= 15 && w2 >= 15 && s2.x > 120 + 15, `white px ${w1}/${w2} at x 120->${s2.x.toFixed(0)}`)
    const road = await page.evaluate(() => {
        const g = document.querySelector('canvas[data-spy-stage]').getContext('2d')
        const d = g.getImageData(100, 40, 56, 100).data
        let grey = 0
        // the asphalt family is #44444d and its two-step tints (#10586); the
        // original 90-130 window predated that art pass and read the road as
        // absent — grey means r==g==b-ish in the poured-asphalt band
        for (let i = 0; i < d.length; i += 4) if (d[i] > 55 && d[i] < 90 && Math.abs(d[i] - d[i + 1]) < 12) grey++
        return grey
    })
    r.check('the road is drawn under the car (grey asphalt pixels)', road > 3000, `${road} px`)
}

// ---- the scripted road is REAL in the browser: oil scripted into stage 1
//      spins the actual car, and the sim drifts it while steering is dead ----
{
    // invuln must be ZERO here: respawn glass — like the real arcade's — makes
    // the car temporarily immune, and a test that floods immunity cannot see
    // the oil spin at all (it graded an invincible car and called the road dead)
    await page.evaluate(() => window.__spyTest.setup({ stage: 0, player: { x: 169, spin: 0, dead: 0, offT: 0, invuln: 0 } }))
    let spun = null
    for (let i = 0; i < 400 && !spun; i++) {
        const s = await probe()
        if (s.player.spin > 0) { spun = s; break }
        const near = s.oils.find((o) => o.y > 60 && o.y < 175)
        if (near && Math.abs(near.x - s.player.x) > 3) {
            await tap(near.x > s.player.x ? 'ArrowRight' : 'ArrowLeft', 40)
        } else await wait(30)
    }
    r.check('the scripted Road Lake SPINS the car (oil is real in the browser)', !!spun, spun ? `spin=${spun.player.spin}` : 'no spin in 20 s of oil driving')
    if (spun) {
        await wait(350)
        const s = await probe()
        r.check('steering is dead mid-spin (the sim owns the car, not the keys)',
            s.player.spin === 0 || Math.abs(s.player.x - spun.player.x) > 2, `x ${spun.player.x.toFixed(0)} -> ${s.player.x.toFixed(0)} spin=${s.player.spin}`)
    }
}

// ---- the weapons factory is REAL in the browser (#7242 stage 2): the line
//      feeds, real keys destroy a weapon, and nothing in it can kill ----
{
    await page.evaluate(() => window.__spyTest.setup({ stage: 1, player: { x: 112, spin: 0, dead: 0, offT: 0, invuln: 1e9 } }))
    let sawItem = null, killedItem = false
    for (let i = 0; i < 400; i++) {
        const s = await probe()
        if (!sawItem && s.line && s.line.length) sawItem = s
        if (sawItem) {
            // track the nearest weapon with real keys and tap the trigger
            const it = s.line[0]
            if (it && Math.abs(it.x - s.player.x) > 6) await tap(it.x > s.player.x ? 'ArrowRight' : 'ArrowLeft', 40)
            else { await page.keyboard.down('Space'); await wait(80); await page.keyboard.up('Space') }
            if (s.evLog.some((e) => e.type === 'kill' && ['rocket', 'tank', 'chopper', 'speedboat'].includes(e.kind))) { killedItem = true; break }
        } else await wait(50)
    }
    r.check('the factory line SPAWNS weapons in the browser', !!sawItem,
        sawItem ? `line: ${JSON.stringify(sawItem.line.slice(0, 2))}` : 'no weapon on the conveyor in 20 s')
    r.check('real keys DESTROY a line weapon (the gun reaches the conveyor)', killedItem,
        killedItem ? 'a factory weapon exploded under real trigger taps' : 'no factory kill in the intermission')
    // the floor is a breather: parked at the wall with the trigger hot, the
    // intermission spends no lives (walls/grass/river are road hazards)
    await page.evaluate(() => window.__spyTest.setup({ stage: 1, lives: 3, player: { x: 13, spin: 0, dead: 0, offT: 0, invuln: 0 } }))
    await page.keyboard.down('ArrowLeft')
    await page.keyboard.down('Space')
    let factoryDeaths = 0
    for (let i = 0; i < 200; i++) {
        const s = await probe()
        factoryDeaths += s.evLog.filter((e) => e.type === 'death').length
        if (s.lives < 3) break
        await wait(50)
    }
    await page.keyboard.up('ArrowLeft')
    await page.keyboard.up('Space')
    r.check('nothing in the factory can kill (parked at the wall, trigger hot)', factoryDeaths === 0, `deaths=${factoryDeaths}`)
}

// ---- a real X-key missile kills the gunboat — the river the cannon can't reach ----
{
    await page.evaluate(() => window.__spyTest.setup({ stage: 2, lives: 9, missiles: 8, player: { x: 112, spin: 0, dead: 0, offT: 0, invuln: 1e9 } }))
    let boatKill = null
    for (let i = 0; i < 700 && !boatKill; i++) {
        const s = await probe()
        if (s.evLog.some((e) => e.type === 'kill' && e.kind === 'boat')) { boatKill = s; break }
        // the car is invulnerable here (this tests the MISSILE, not the
        // driving): drift toward center and fire every beat — stage 2 traffic
        // is dense enough that a dodge-first loop fired almost nothing
        if (s.player.x < 108) await tap('ArrowRight', 40)
        if (s.player.x > 116) await tap('ArrowLeft', 40)
        // cars can steal a homing missile; if the rack runs dry, restock
        // (re-setup is safe here: a pending kill would have broken the loop)
        if (s.missiles === 0) await page.evaluate(() => window.__spyTest.setup({ stage: 2, missiles: 8, player: { x: 112, invuln: 1e9 } }))
        await page.keyboard.press('KeyX')
        await wait(80)
    }
    r.check('a real X-key MISSILE kills the gunboat in the river', !!boatKill, boatKill ? `missiles left ${(await probe()).missiles}` : 'no boat kill in ~60 s of firing')
}

// ---- intermission two is REAL in the browser (#7242 stage 3): the bridge
//      falls as data and the span is SOLID, the launch books once and clears
//      the bridge's world, and the river fights back (patrols shoot, the gun
//      answers to mines and patrols — never to the water) ----
{
    await page.evaluate(() => window.__spyTest.setup({ stage: 3, player: { x: 112, spin: 0, dead: 0, offT: 0, invuln: 1e9 } }))
    let sawRubble = null, firedAtRubble = false, rubbleKilled = false, launchSeen = null
    for (let i = 0; i < 260; i++) {
        const s = await probe()
        if (s.screen !== 'play') break
        if (s.evLog.some((e) => e.type === 'launch')) launchSeen = s
        if (!sawRubble && s.ents.some((e) => e.kind === 'rubble')) sawRubble = s
        if (sawRubble && !launchSeen) {
            // track the fallen span with real keys and tap the trigger at it
            const rb = s.ents.find((e) => e.kind === 'rubble')
            if (rb && Math.abs(rb.x - s.player.x) > 6) await tap(rb.x > s.player.x ? 'ArrowRight' : 'ArrowLeft', 40)
            else {
                firedAtRubble = true
                await page.keyboard.down('Space'); await wait(80); await page.keyboard.up('Space')
            }
            if (s.evLog.some((e) => e.type === 'kill' && e.kind === 'rubble')) { rubbleKilled = true; break }
        } else await wait(50)
    }
    r.check('the bridge SPAWNS rubble in the browser (the demolition is data)', !!sawRubble,
        sawRubble ? `rubble: ${JSON.stringify(sawRubble.ents.filter((e) => e.kind === 'rubble').slice(0, 2))}` : 'no rubble on the bridge in ~23 s')
    r.check('the gun CANNOT chew a fallen span (rubble is solid)', firedAtRubble && !rubbleKilled,
        rubbleKilled ? 'a rubble kill booked — the solidity law broke' : firedAtRubble ? 'trigger tapped at the span, nothing booked' : 'never reached the span with the trigger')
    if (!launchSeen) {
        for (let i = 0; i < 400 && !launchSeen; i++) {
            const s = await probe()
            if (s.screen !== 'play') break
            if (s.evLog.some((e) => e.type === 'launch')) launchSeen = s
            else await wait(50)
        }
    }
    // the probe is asynchronous: it can only sample the launch event some
    // ticks AFTER it fires, and the river's own traffic starts at t=940 —
    // so "ents empty at the launch tick" is a race, not a law (the sim's
    // clear is pinned deterministically in huntercheck: one launch at
    // bridgeTicks, zero rubble surviving). What holds at ANY sample after
    // the launch: the event is booked, no rubble ever returns (every
    // collapse fired at t<=860 — a surviving span would still show), and
    // the river's roster takes the water.
    let rubbleAfter = false, riverAfter = false
    if (launchSeen) {
        for (let i = 0; i < 40; i++) {
            const s = await probe()
            if (s.screen !== 'play') break
            if (s.ents.some((e) => e.kind === 'rubble')) rubbleAfter = true
            if (s.ents.some((e) => ['log', 'rock', 'mine', 'patrol', 'supporter'].includes(e.kind))) riverAfter = true
            await wait(50)
        }
    }
    r.check('the launch books once and clears the bridge world',
        !!launchSeen && !rubbleAfter && riverAfter,
        launchSeen ? `launch seen; rubble after launch: ${rubbleAfter}; river roster on the water: ${riverAfter}` : 'no launch event in ~45 s')
    // the river: patrols spawn and answer; the gun kills what is a threat
    let patrolSeen = false, patrolFired = false, riverKill = false
    for (let i = 0; i < 250; i++) {
        const s = await probe()
        if (s.screen !== 'play') break
        if (!patrolSeen && s.ents.some((e) => e.kind === 'patrol')) patrolSeen = true
        if (patrolSeen && s.eshots > 0) patrolFired = true
        const th = s.ents.find((e) => e.kind === 'mine' || e.kind === 'patrol')
        if (th && Math.abs(th.x - s.player.x) > 6) await tap(th.x > s.player.x ? 'ArrowRight' : 'ArrowLeft', 40)
        else if (th) { await page.keyboard.down('Space'); await wait(80); await page.keyboard.up('Space') }
        if (s.evLog.some((e) => e.type === 'kill' && ['mine', 'patrol'].includes(e.kind))) riverKill = true
        if (patrolSeen && patrolFired && riverKill) break
        await wait(40)
    }
    r.check('the river SPAWNS patrol boats (the roster is data)', patrolSeen, patrolSeen ? 'a patrol closed on the boat in the browser' : 'no patrol in ~20 s of river')
    r.check('patrol boats SHOOT BACK (the river answers)', patrolFired, patrolFired ? 'an aimed shot crossed the water' : 'the patrol sailed past silent')
    r.check('real keys DESTROY a river threat (mine or patrol)', riverKill, riverKill ? 'a threat exploded under real trigger taps' : 'no river kill in ~20 s')
}

// ---- the full loop (#7242 stage 4): the beat books, the mission loops ----
// The beat is a sim law, so it is graded through the game contract's stepping
// arm (step(pad, n) + release — the same clock the QA bots drive), with the
// ghost camera (invuln); the real-key checks above own the input/paint laws.
{
    await page.evaluate(() => window.__spyTest.setup({ stage: 3, lives: 3, player: { x: 112, spin: 0, dead: 0, offT: 0, invuln: 1e9 } }))
    const beat = await page.evaluate(() => {
        window.__game.step({}, 2450)
        const s = window.__spyTest.probe()
        return { phase: s.phase, loop: s.loop, stage: s.stage }
    })
    r.check('the river clock ends the mission in the MISSION COMPLETE beat (browser)',
        beat.phase === 'mission' && beat.loop === 0 && beat.stage === 3,
        `phase=${beat.phase} loop=${beat.loop} stage=${beat.stage}`)
    const looped = await page.evaluate(() => {
        window.__game.step({}, 320)
        window.__game.release()   // hand the clock back to the rAF loop
        const s = window.__spyTest.probe()
        return { phase: s.phase, loop: s.loop, stage: s.stage, lives: s.lives }
    })
    r.check('the mission LOOPS: stage 1 again in the same credit, the ramp awake (browser)',
        looped.loop === 1 && looped.stage === 0 && looped.phase === 'drive' && looped.lives === 3,
        `loop=${looped.loop} stage=${looped.stage} phase=${looped.phase} lives=${looped.lives}`)
}

// ---- death and restart ----
{
    await page.evaluate(() => window.__spyTest.setup({ stage: 2, lives: 1, player: { x: 55, spin: 0, dead: 0, offT: 0, invuln: 0 } }))
    let died = null
    for (let i = 0; i < 900 && !died; i++) {
        const s = await probe()
        if (s.evLog.some((e) => e.type === 'death')) { died = s; break }
        await wait(60)
    }
    r.check('the highway can kill a motionless player (nothing is rigged in the browser)', !!died)
    let over = null
    for (let i = 0; i < 500 && !over; i++) { over = (await probe()).screen === 'over'; if (!over) await wait(60) }
    r.check('the last life ends the game (over screen)', over)
    await wait(1400)
    await page.keyboard.press('KeyZ')
    await wait(400)
    let mid = await probe()
    if (mid.screen === 'attract') { await page.keyboard.press('KeyZ'); await wait(400); mid = await probe() }
    r.check('a real key restarts from attract into a fresh run', mid.screen === 'play' && mid.lives === 3, `screen=${mid.screen} lives=${mid.lives}`)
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

// ---- #11059: the phone's own heat readout — the GUN chip wears the heat ----
{
    await page.setViewportSize({ width: 390, height: 844 })
    await wait(400)
    let s = await probe()
    if (s.screen !== 'play') { await page.keyboard.press('KeyZ'); await wait(400); s = await probe() }
    // the strip and the chip around it, measured with the sim PAUSED: heat is
    // frozen at the set value, syncHud still runs, so the fraction is exact
    const strip = () => page.evaluate(() => {
        const el = document.querySelector('[data-heat-strip]')
        if (!el) return null
        const chip = el.parentElement
        const cw = chip.getBoundingClientRect().width
        return {
            display: getComputedStyle(el).display,
            frac: cw ? el.getBoundingClientRect().width / cw : 0,
            bg: getComputedStyle(el).backgroundColor,
        }
    })
    await page.keyboard.press('Shift+Slash')
    await wait(250)
    await page.evaluate(() => window.__spyTest.setup({ player: { heat: 0, lock: 0 } }))
    await wait(150)
    let st = await strip()
    r.check('the phone gets its own heat indicator (the gap: display:none)', !!st && st.display !== 'none', st ? `display=${st.display}` : 'no [data-heat-strip] element')
    r.check('the strip starts empty at heat 0', !!st && st.frac < 0.05, st ? `frac=${st.frac.toFixed(2)}` : 'no strip')
    await page.evaluate(() => window.__spyTest.setup({ player: { heat: 12, lock: 0 } }))
    await wait(150)
    st = await strip()
    r.check('the strip fills with the gun heat (half at 12/24)', !!st && st.frac > 0.42 && st.frac < 0.58, st ? `frac=${st.frac.toFixed(2)}` : 'no strip')
    r.check('mid-heat the strip is orange', !!st && st.bg === 'rgb(251, 146, 60)', st ? `bg=${st.bg}` : 'no strip')
    await page.evaluate(() => window.__spyTest.setup({ player: { heat: 24, lock: 80 } }))
    await wait(150)
    st = await strip()
    r.check('the strip reddens before the cold lock (the phone pre-warning)', !!st && st.frac > 0.9 && st.bg === 'rgb(248, 113, 113)', st ? `frac=${st.frac.toFixed(2)} bg=${st.bg}` : 'no strip')
    await wait(500)   // the lock text fades in on a CSS transition — let it land
    const lockVis = await page.evaluate(() => {
        const el = [...document.querySelectorAll('span')].find((e) => e.textContent === 'OVERHEAT!')
        return el ? getComputedStyle(el).opacity : 'missing'
    })
    r.check('the OVERHEAT! lock text lands at phone width', lockVis === '1', `opacity=${lockVis}`)
    await page.evaluate(() => window.__spyTest.setup({ player: { heat: 0, lock: 0 } }))
    await page.keyboard.press('Shift+Slash')
    await wait(250)
    // desktop: the labeled bar stays, the phone strip hides
    await page.setViewportSize({ width: 1280, height: 720 })
    await wait(400)
    const desk = await page.evaluate(() => {
        const el = document.querySelector('[data-heat-strip]')
        const bar = [...document.querySelectorAll('span')].find((e) => (e.textContent || '').startsWith('HEAT'))
        return {
            stripDisplay: el ? getComputedStyle(el).display : 'missing',
            barDisplay: bar ? getComputedStyle(bar).display : 'missing',
        }
    })
    r.check('desktop keeps the labeled HEAT bar and hides the phone strip', desk.stripDisplay === 'none' && desk.barDisplay !== 'none', JSON.stringify(desk))
    await page.keyboard.press('Shift+Slash')
    await wait(250)
    await page.evaluate(() => window.__spyTest.setup({ player: { heat: 23, lock: 0 } }))
    await wait(150)
    const deskFill = await page.evaluate(() => {
        const bar = [...document.querySelectorAll('span')].find((e) => (e.textContent || '').startsWith('HEAT'))
        if (!bar) return -1
        const outer = bar.lastElementChild
        return outer.getBoundingClientRect().width ? outer.lastElementChild.getBoundingClientRect().width / outer.getBoundingClientRect().width : -1
    })
    r.check('the desktop bar still tracks the heat', deskFill > 0.85 && deskFill < 1.0, `frac=${deskFill.toFixed(2)}`)
    await page.keyboard.press('Shift+Slash')
    await wait(200)
    await page.setViewportSize({ width: 620, height: 760 })
    await wait(300)
}

r.check('zero page errors across the whole playthrough', errors.length === 0, errors.slice(0, 4).join(' | '))
r.exit(browser)
