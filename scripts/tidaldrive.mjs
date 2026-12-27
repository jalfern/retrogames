// drive tidal-rush end to end in headless Chrome: real key/tap events for
// start, steer, pause, bay-pick and restart; the contract drives the long
// race forward fast. Proves boot, live front in browser state, HUD ≡ state,
// pixels alive, over → restart. Advisory lane tool (#3104 rung 3).
import { openGame, launch } from './lib/harness.mjs'

const { TT_COURSES } = await import('../src/games/TidalRush/sim.js')

const BASE = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames`
const browser = await launch()
const out = []
const ok = (n, c, x = '') => { out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
try {
    const page = await openGame(browser, { url: `${BASE}/tidal-rush?lite=1`, hook: '__tidalTest' })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.waitForFunction('window.__game', { timeout: 20000 })
    ok('boots clean', errors.length === 0, errors.join(';'))

    const a1 = await page.evaluate(() => window.__tidalTest.probe())
    await wait(1200)
    const a2 = await page.evaluate(() => window.__tidalTest.probe())
    ok('attract auto-drives', a2.tick > a1.tick + 30, `${a1.tick}→${a2.tick}`)

    // real key: ◀ ▶ picks the bay on the menu
    await page.keyboard.press('ArrowRight')
    await wait(300)
    const bayStorm = await page.evaluate(() => window.__tidalTest.probe().stage)
    ok('menu ◀ ▶ picks STORM BAY (real key)', bayStorm === 'storm', `stage=${bayStorm}`)

    // real key: throttle up — held from the REDS on purpose, pressed the
    // instant the click lands (no wait between: the mark cannot lose the 84-tick
    // reds to real-time drift). #6788 rung 36 makes that hold a jump; this leg
    // proves the law end to end. The read chunk-steps until the choke pays
    // (world clock may run slow OR fast — both directions covered), then the
    // speed pin still builds once the choke pays out.
    await page.mouse.click(320, 240)
    await page.keyboard.down('ArrowUp')
    const jumped = await page.evaluate(() => {
        const T = window.__tidalTest
        if (T.probe().penalty === true) return true // already past GO, choke burning
        for (let i = 0; i < 30; i++) {
            T.step(4)
            if (T.probe().penalty === true) return true
        }
        return T.probe().penalty
    })
    ok('holding throttle through the reds pays the false-start choke at GO (#6788)', jumped === true, `penalty=${jumped}`)
    await wait(400)
    const started = await page.evaluate(() => window.__tidalTest.probe())
    ok('tap starts the race', started.screen === 'play', `screen=${started.screen}`)
    await wait(2500)
    const fast = await page.evaluate(() => window.__tidalTest.probe())
    await page.keyboard.up('ArrowUp')
    ok('throttle builds speed', fast.speed > 8, `speed=${fast.speed}m/s`)

    // HUD matches state (drawn ≡ logical): km/h text
    const hud = await page.evaluate(() => {
        const el = [...document.querySelectorAll('div')].find((d) => d.className.includes('text-2xl') && d.textContent.includes('km/h'))
        return el ? el.textContent : ''
    })
    ok('HUD speed matches sim state', Math.abs(parseInt(hud, 10) - Math.round(fast.speed * 3.6)) <= 2, `hud="${hud.trim()}" state=${Math.round(fast.speed * 3.6)}`)

    // #7070 the seat press is transition, not input: the menus say PRESS ANY
    // KEY and the gas key is one of them. Start WITH KeyW held and the rung-36
    // choke stays unpaid — the shell eats the seat press; the same key lifted
    // and re-pressed is gas again, and a fresh press before GO still marks and
    // pays (the law is untouched). simTick reads the pad itself, so the
    // chunk-step below proves it in world time — leg 1's shape, no rAF race.
    {
        await page.evaluate(() => window.__tidalTest.setMode('attract'))
        await page.keyboard.down('KeyW') // the demanded press takes the seat
        const seat = await page.evaluate(() => {
            const T = window.__tidalTest
            for (let i = 0; i < 30; i++) {
                T.step(4)
                if (T.probe().tick >= 100) break // past GO (tick 84), inside any choke
            }
            return { pad: T.pad().throttle, ...T.probe() }
        })
        ok('the seat press reads as no gas — pad throttle 0 while the start key is held (#7070)', seat.pad === 0, `throttle=${seat.pad}`)
        ok('holding the START key through the reds pays nothing (#7070)', seat.screen === 'play' && seat.penalty !== true, `screen=${seat.screen} penalty=${seat.penalty} tick=${seat.tick}`)
        await page.keyboard.up('KeyW')
        await page.keyboard.down('KeyW') // fresh press — input again
        const gas = await page.evaluate(() => {
            const T = window.__tidalTest
            T.step(2)
            const th = T.pad().throttle
            for (let i = 0; i < 40; i++) { T.step(4); if (T.probe().speed > 2) break }
            return { th, speed: T.probe().speed }
        })
        ok('the same key re-pressed after the seat is gas again', gas.th === 1 && gas.speed > 2, `throttle=${gas.th} speed=${gas.speed}m/s`)
        await page.keyboard.up('KeyW')
        // and the law itself: a fresh press before GO still marks and pays
        await page.evaluate(() => window.__tidalTest.setMode('attract'))
        await page.keyboard.down('KeyW') // seat press — eaten again
        await page.evaluate(() => window.__tidalTest.step(20)) // into the reds
        await page.keyboard.up('KeyW')
        await page.keyboard.down('KeyW') // fresh press, still before GO (tick 84)
        const paid = await page.evaluate(() => {
            const T = window.__tidalTest
            for (let i = 0; i < 30; i++) { T.step(4); if (T.probe().penalty === true) return true }
            return T.probe().penalty
        })
        ok('a fresh press before GO still marks — the swallow does not blunt the law (#6788)', paid === true, `penalty=${paid}`)
        await page.keyboard.up('KeyW')
    }

    // #6513 residual 1 (rung 52): the tap is a seat press too — every menu
    // says TAP / PRESS ANY KEY. Hold ◀ (the bay picker: it steers the menu,
    // it never starts a race) and TAP with the mouse: the held key must read
    // as no steer until the physical lift, and a fresh press after the seat
    // is input again. Pre-#6513 the tap sites called seriesAdvance()/startRace()
    // without the sweep, so a menu-steering key landed live in the controls
    // at tick 0. Same world-time chunk-step shape as the #7070 leg.
    {
        await page.evaluate(() => window.__tidalTest.setMode('attract'))
        // ◀ toggles the bay picker, so capture it first and restore it after —
        // reset(seed) races bayRef.current, and the legs downstream (the
        // contract drive's reset(7)) must see the bay they saw before this leg.
        // The chips only render on the attract screen, so wait for the flush.
        await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.textContent.includes('SUNNY BAY')), { timeout: 5000 })
        const bayBefore = await page.evaluate(() => {
            const chip = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('SUNNY BAY'))
            return chip && chip.className.includes('border-yellow-300') ? 'sunny' : 'storm'
        })
        await page.keyboard.down('ArrowLeft') // a menu key — picks the bay, never starts
        await page.mouse.click(320, 240)      // the TAP takes the seat
        const seat = await page.evaluate(() => {
            const T = window.__tidalTest
            for (let i = 0; i < 30; i++) {
                T.step(4)
                if (T.probe().tick >= 100) break // past GO (tick 84), inside any choke
            }
            return { steer: T.pad().steer, ...T.probe() }
        })
        ok('tap seat-press with a menu key held reads no steer (#6513)', seat.steer === 0, `steer=${seat.steer}`)
        ok('the tap started the race and the held key rides no input (#6513)', seat.screen === 'play', `screen=${seat.screen}`)
        await page.keyboard.up('ArrowLeft')
        await page.keyboard.down('ArrowLeft') // fresh press — input again
        const steer2 = await page.evaluate(() => {
            const T = window.__tidalTest
            T.step(2)
            return T.pad().steer
        })
        // #6168 handflip: the input boundary now maps ◀ to +1 (the chase cam
        // projects world +X to screen-left, so sim-space steer must flip to make
        // ◀ mean screen-left). The leg pins the MAPPING, whatever its sign.
        ok('the same key re-pressed after a tap seat is steer again (#6513)', steer2 === 1, `steer=${steer2}`)
        await page.keyboard.up('ArrowLeft')
        await page.evaluate((b) => window.__tidalTest.pickBay(b), bayBefore) // leave reset(7) its bay
    }

    // #6168 handflip pin — the whole human→screen chain on real keys. The
    // chase cam projects world +X to screen-LEFT (three.js replica of the cam
    // block: NDC x = −0.38 facing +Z), the sim turns heading += steer·TURN_K,
    // so the input boundary flips steer: ▶ must read −1 AND swing the nose
    // screen-RIGHT (Δheading < 0) at speed. The pad().steer pin above covers
    // only the mapping half; this leg goes red if the flip is ever undone.
    {
        // #7780: contract reset() holds the loop lock — release() hands the
        // world back to rAF, else the tick wait below never advances.
        await page.evaluate(() => { window.__game.reset(7); window.__game.release() })
        await page.waitForFunction('window.__tidalTest.probe().tick >= 90', { timeout: 30000 })
        await page.keyboard.down('ArrowUp')
        await page.waitForFunction('window.__tidalTest.craft().speed > 9', { timeout: 30000 })
        const h0 = (await page.evaluate(() => window.__tidalTest.craft())).heading
        await page.keyboard.down('ArrowRight')
        await page.waitForTimeout(600)
        const leg = await page.evaluate(() => ({ steer: window.__tidalTest.pad().steer, heading: window.__tidalTest.craft().heading }))
        await page.keyboard.up('ArrowRight')
        await page.keyboard.up('ArrowUp')
        ok('#6168 ▶ reads −1 and swings the nose screen-RIGHT (Δheading < 0)', leg.steer === -1 && leg.heading - h0 < -0.2,
            `steer=${leg.steer} Δh=${(leg.heading - h0).toFixed(3)}`)
    }

    // #3276 real keys: the two pitch verbs, driven by evidence the sim itself
    // reports — HANDSTAND first (gas stays on the whole time: press brake
    // airborne, watch hsPaid tick to ≥1 mid-air), FLIP second (brake ALONE
    // airborne: watch positive pitch wind ≥5 rad, then bank ≥300 on landing).
    // Natural kickers vary by seed, so the leg retries up to 4 seeds; keys are
    // always released in the finally, never stuck into the racing lines.
    {
        const popNow = () => page.evaluate(() => {
            const el = [...document.querySelectorAll('div')].find((d) => d.className.includes('text-xl') && d.className.includes('font-black') && d.className.includes('text-cyan-200'))
            return el && parseFloat(getComputedStyle(el).opacity) > 0.5 ? el.textContent : ''
        })
        const flipOk = { done: false, det: '' }
        const handOk = { done: false, det: '' }
        try {
            for (let seed = 5; seed < 9 && !(flipOk.done && handOk.done); seed++) {
                await page.evaluate((sd) => { window.__game.reset(sd); window.__game.release() }, seed >>> 0)
                await wait(4200) // countdown out
                const base = (await page.evaluate(() => window.__tidalTest.probe())).score
                let last = base, hsSeen = 0, arm = false
                const dl = Date.now() + 50000
                await page.keyboard.down('ArrowUp')
                while (Date.now() < dl && !(flipOk.done && handOk.done)) {
                    const s = await page.evaluate(() => window.__tidalTest.probe())
                    if (s.airborne) {
                        // handstand phase rides the gas; flip phase lifts it (brake ALONE)
                        if (handOk.done) await page.keyboard.up('ArrowUp')
                        else await page.keyboard.down('ArrowUp')
                        await page.keyboard.down('ArrowDown')
                        if (!handOk.done) { if (s.hsPaid >= 1) { hsSeen = s.hsPaid; handOk.det = `seed=${seed} hs=${hsSeen} pop="${await popNow()}"` } }
                        else if (s.flip >= 5.0) arm = true
                        continue
                    }
                    await page.keyboard.down('ArrowUp'); await page.keyboard.up('ArrowDown')
                    if (!handOk.done && hsSeen >= 1) handOk.done = true
                    else if (handOk.done && !flipOk.done && arm && s.score - last >= 300) flipOk.done = true
                    arm = false
                    last = s.score
                }
            }
        } finally {
            await page.keyboard.up('ArrowDown').catch(() => {})
            await page.keyboard.up('ArrowUp').catch(() => {})
        }
        ok('HANDSTAND pays on real keys (gas+brake airborne ≥0.5 s inverted)', handOk.done, handOk.det)
        ok('BACK FLIP completes on real keys (brake alone, +300 banked)', flipOk.done, flipOk.det)
    }

    // #6168 rider-limb slice — drawn == logical on the limb chain. The pose
    // hook sets the cosmetic windows by hand; the MESH joints read back. POP
    // pays through the hip + toe point with a STRAIGHT knee (a grounded hull
    // has no tuck and no jolt, so that knee is exactly zero — decay-proof);
    // ABSORB pays through the knee fold + heel kick. The windows decay while
    // we read, so the pose is re-set every frame and every bound is a range
    // over the decay, never a single value.
    {
        await page.evaluate(() => { window.__game.reset(7); window.__game.release() })
        await wait(4200) // countdown out, hulls grounded and still
        const limb = await page.evaluate(async () => {
            const T = window.__tidalTest
            const raf = () => new Promise((r) => requestAnimationFrame(r))
            const read = async (o) => {
                for (let i = 0; i < 3; i++) { T.pose(o); await raf() } // re-set each frame: decay stays ~1 tick
                const j = T.joints()
                return { knee: j.legs[0].knee, foot: j.legs[0].foot, hip: j.hip }
            }
            const p = await read({ pop: 1, absorb: 0 })
            const a = await read({ pop: 0, absorb: 1 })
            return { p, a }
        })
        ok('#6168 pop pays through hip + toe with a STRAIGHT knee',
            Math.abs(limb.p.knee) < 0.005 && limb.p.foot >= 0.27 && limb.p.hip >= 0.09,
            JSON.stringify(limb.p))
        ok('#6168 absorb pays through the knee fold + heel kick',
            limb.a.knee <= -0.24 && limb.a.foot <= -0.1 && limb.a.hip <= -0.065,
            JSON.stringify(limb.a))
        ok('#6168 the two moments differ at the KNEE — different joints, not one depth',
            limb.p.knee - limb.a.knee >= 0.23 && limb.p.foot - limb.a.foot >= 0.38,
            `knee ${limb.p.knee.toFixed(3)}→${limb.a.knee.toFixed(3)} foot ${limb.p.foot.toFixed(3)}→${limb.a.foot.toFixed(3)}`)
        await wait(700) // the windows die on their schedule (#3351)
        const rest = await page.evaluate(() => window.__tidalTest.joints())
        ok('#6168 rest pose settles back to zero — the chain is not wallpaper',
            Math.abs(rest.legs[0].knee) < 0.005 && Math.abs(rest.legs[0].foot) < 0.005 && Math.abs(rest.hip) < 0.005,
            JSON.stringify(rest))
    }

    // #6581 rider-limb slice, second joint: the elbow chain. The arm is a
    // two-bone chain now (art.js mkArm), collinear at rest, and the elbow
    // pays the pitch verbs the shoulder can't — TUCK folds deep with the
    // bike-tuck, FLIP folds off the rail, HANDSTAND keeps a light reach-bend,
    // ABSORB adds the landing squeeze. POP keeps the arm straight (#6168's
    // law: extension, not fold). Every read pins ALL windows the formula
    // reads (tuck/grab/absorb) — a residual from the previous read would
    // bend the elbow out of range; bounds are ranges over the one-frame
    // decay (tuck smoother rate 6, grab lerp kG≈0.21).
    {
        await page.evaluate(() => { window.__game.reset(7); window.__game.release() })
        await wait(4200) // countdown out, hulls grounded and still
        const limb = await page.evaluate(async () => {
            const T = window.__tidalTest
            const raf = () => new Promise((r) => requestAnimationFrame(r))
            const read = async (o) => {
                for (let i = 0; i < 3; i++) { T.pose(o); await raf() } // re-set each frame: decay stays ~1 tick
                return T.joints().arms[0].elbow
            }
            const tk = await read({ tuck: 1.3, grab: 'none', pop: 0, absorb: 0 })
            const fl = await read({ grab: 'flip', tuck: 0, pop: 0, absorb: 0 })
            const hs = await read({ grab: 'handstand', tuck: 0, pop: 0, absorb: 0 })
            const pp = await read({ pop: 1, tuck: 0, grab: 'none', absorb: 0 })
            return { tk, fl, hs, pp }
        })
        ok('#6581 tuck folds the elbow deep with the bike-tuck',
            limb.tk <= -0.55 && limb.tk >= -0.9, `elbow ${limb.tk.toFixed(3)}`)
        ok('#6581 flip folds the elbow off the rail — deeper than handstand',
            limb.fl <= -0.2 && limb.fl >= -0.5 && limb.fl < limb.hs,
            `flip ${limb.fl.toFixed(3)} handstand ${limb.hs.toFixed(3)}`)
        ok('#6581 handstand keeps a light reach-bend',
            limb.hs <= -0.1 && limb.hs >= -0.32, `elbow ${limb.hs.toFixed(3)}`)
        ok('#6581 pop keeps the arm STRAIGHT — extension, not fold (#6168 law)',
            Math.abs(limb.pp) < 0.005, `elbow ${limb.pp.toFixed(4)}`)
        await wait(700) // the windows die on their schedule (#3351)
        const rest = await page.evaluate(() => window.__tidalTest.joints())
        ok('#6581 rest pose settles back to zero — the chain is not wallpaper',
            Math.abs(rest.arms[0].elbow) < 0.005 && Math.abs(rest.legs[0].knee) < 0.005,
            JSON.stringify({ elbow: rest.arms[0].elbow, knee: rest.legs[0].knee }))
    }

    // real key: pause freezes sim, resume unfreezes
    await page.keyboard.press('Slash')
    await wait(250)
    const p1 = await page.evaluate(() => window.__tidalTest.probe().tick)
    await wait(600)
    const p2 = await page.evaluate(() => window.__tidalTest.probe().tick)
    await page.keyboard.press('Slash')
    await wait(600)
    const p3 = await page.evaluate(() => window.__tidalTest.probe().tick)
    ok('? pauses and resumes the sim', p2 === p1 && p3 > p2, `${p1}/${p2}/${p3}`)

    // contract drive: steer through gates to the squall and past the finish
    const drive = await page.evaluate(async () => {
        window.__game.reset(7)
        window.__game.release()
        let frontSeen = 0, frontMax = 0
        for (let i = 0; i < 150; i++) {
            const s = window.__tidalTest.autoDrive(60)
            if (s.frontPct > 0 && s.frontPct < 100) { frontSeen = 1; frontMax = Math.max(frontMax, s.frontPct) }
            if (s.done) break
        }
        return { end: window.__tidalTest.probe(), frontSeen, frontMax }
    })
    ok('front goes live in the browser mid-race', drive.frontSeen === 1 && drive.frontMax > 5, `max=${drive.frontMax}%`)
    ok('the race can be WON from the browser', drive.end.done === true, `rank=${drive.end.rank} score=${drive.end.score} t=${drive.end.t}`)
    ok('rival pack races too (all finish)', drive.end.rank >= 1 && drive.end.rank <= 3)

    // pixels: renderer alive, sea reads blue
    const px = await page.evaluate(async () => {
        const url = window.__game.frame()
        const img = new Image()
        img.src = url
        await img.decode()
        const c = document.createElement('canvas')
        c.width = 64; c.height = 40
        const x = c.getContext('2d')
        x.drawImage(img, 0, 0, 64, 40)
        const d = x.getImageData(0, 0, 64, 24).data
        let s = 0, b = 0, r = 0
        for (let i = 0; i < d.length; i += 4) { s += d[i] + d[i + 1] + d[i + 2]; b += d[i + 2]; r += d[i] }
        return { lum: s / (d.length / 4), blue: b / (d.length / 4), red: r / (d.length / 4) }
    })
    ok('scene renders (not black)', px.lum > 40, `mean lum=${px.lum.toFixed(1)}`)
    ok('sea reads blue', px.blue > px.red, `b=${px.blue.toFixed(1)} r=${px.red.toFixed(1)}`)

    // #7342 FIELD RESULT: the solo RACE over screen books the WHOLE field at
    // the hero's line — finished hulls by time, hulls still on the water by
    // progress with NO invented times, YOU on the hero row. The drive leg
    // above left the page at the hero's finish (screen 'over'); the sheet is
    // frozen at that tick — the field races on behind it, the book does not.
    {
        const fr = await page.evaluate(() => {
            const el = document.querySelector('[data-field-result]')
            if (!el) return null
            return {
                head: el.textContent.includes('FIELD RESULT'),
                rows: [...el.querySelectorAll('[data-field-row]')].map((r) => ({
                    rank: +r.getAttribute('data-rank'),
                    name: r.getAttribute('data-name'),
                    finished: r.getAttribute('data-finished') === '1',
                    you: r.getAttribute('data-you') === '1',
                    text: r.textContent,
                })),
            }
        })
        ok('FIELD RESULT sheet renders on the solo RACE over screen',
            !!fr && fr.head && fr.rows.length === 3, `head=${fr && fr.head} rows=${fr && fr.rows.length}`)
        const kai = fr && fr.rows.find((r) => r.name === 'KAI')
        ok('YOU marks the hero row — and only the hero row',
            !!kai && kai.you && fr.rows.filter((r) => r.you).length === 1 &&
            fr.rows.every((r) => r.you === (r.name === 'KAI')),
            JSON.stringify(fr && fr.rows.map((r) => [r.name, r.you])))
        ok('the hero row is finished at the line — a real time, no lap marker',
            !!kai && kai.finished && /\d:\d\d\.\d/.test(kai.text) && !/LAP/.test(kai.text),
            kai && kai.text)
        ok('the book reads finished-first — no hull on the water above a finished one',
            !!fr && fr.rows.every((r, i) => i === 0 || (fr.rows[i - 1].finished || !r.finished)),
            JSON.stringify(fr && fr.rows.map((r) => r.finished)))
        const water = fr && fr.rows.filter((r) => !r.finished)
        ok('hulls still on the water read LAP x/3 — no invented times',
            !!fr && water.every((r) => /LAP \d\/3/.test(r.text) && !/\d:\d\d\.\d/.test(r.text)),
            JSON.stringify(water && water.map((r) => r.text)))
        ok('the sheet ranks the field P1..P3',
            !!fr && fr.rows.every((r, i) => r.rank === i + 1),
            JSON.stringify(fr && fr.rows.map((r) => r.rank)))
    }

    // real key: over → press any key restarts
    const over = await page.evaluate(() => window.__tidalTest.probe().screen)
    await page.keyboard.press('Space')
    await wait(500)
    const restarted = await page.evaluate(() => window.__tidalTest.probe())
    ok('over → any key restarts', over === 'over' && restarted.screen === 'play', `over=${over} now=${restarted.screen}`)

    // #10663 round 17 — #9267's law, finished: on a PLAIN finish card ◀ ▶
    // back out to the bay (the same door Escape/Backquote open). Before the
    // fix they fell through to the bay-pick law and silently rerolled the
    // preview sim under the still-up card. This leg fails on the old code:
    // the card stayed up. Finishes the restarted race on the autopilot.
    {
        for (let i = 0; i < 40; i++) {
            const s = await page.evaluate(() => window.__tidalTest.probe().screen)
            if (s === 'over') break
            await page.evaluate(() => window.__tidalTest.autoDrive(600))
            await wait(120)
        }
        const card = await page.evaluate(() => window.__tidalTest.probe().screen)
        await page.keyboard.press('ArrowLeft')
        await wait(400)
        const backed = await page.evaluate(() => window.__tidalTest.probe().screen)
        ok('over card: ◀ backs out to the bay (#9267 law)', card === 'over' && backed === 'attract', `card=${card} now=${backed}`)
    }

    // #6168 BAY SERIES — a full 4-race season in the browser. Real keys pick
    // the mode, the bay and every start; the game's OWN autopilot fast-forwards
    // each race; THE CUT (slice 2) must land at the season midpoint; the
    // season's voice (sheet → THE CUT → NEXT RACE → champion) is read off the
    // DOM, and the carried table is read back through seriesState().
    {
        await page.evaluate(() => window.__tidalTest.setMode('attract'))
        await wait(400)
        // real key: ▲ on the menu picks BAY SERIES
        await page.keyboard.press('ArrowUp')
        await wait(250)
        const chipOn = await page.evaluate(() => {
            const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('BAY SERIES'))
            return !!b && b.className.includes('border-yellow-300')
        })
        ok('menu ▲▼ picks BAY SERIES (real key)', chipOn)
        // real key: the bay picker still means something — race 1 rides it.
        // The legs above leave the bay wherever they left it, so read it,
        // flip it, and assert against the flip — never a hardcoded bay.
        const bay0 = await page.evaluate(() => window.__tidalTest.probe().stage)
        await page.keyboard.press('ArrowRight')
        await wait(250)
        const bay1 = await page.evaluate(() => window.__tidalTest.probe().stage)
        ok('menu ◀ ▶ still flips the bay under the series picker', bay1 !== bay0, `${bay0}→${bay1}`)
        // real key: start the season
        await page.keyboard.press('Space')
        await wait(600)
        let st = await page.evaluate(() => window.__tidalTest.seriesState())
        const seed0 = await page.evaluate(() => window.__tidalTest.probe().seed)
        ok('season starts on race 1, the picked bay, the schedule seed',
            !!st && st.settled === 0 && st.schedule[0].bay === bay1 && seed0 === st.schedule[0].seed,
            `bay=${st && st.schedule[0].bay}/${bay1} seed=${seed0}/${st && st.schedule[0].seed}`)
        // #11453: the chip has read `SERIES <n>/4 · <TIER>` since the #11108
        // tier picker (index.jsx writes the tier label after ` · `), so the
        // find AND the pin both tolerate the suffix — race 1 of 4 is the law.
        const hudSeries = await page.evaluate(() => {
            const el = [...document.querySelectorAll('div')].find((d) => /^SERIES \d\/4( · .+)?$/.test(d.textContent.trim()))
            return el ? el.textContent.trim() : ''
        })
        ok('HUD carries the SERIES chip', /^SERIES 1\/4( · .+)?$/.test(hudSeries), `hud="${hudSeries}"`)
        // race 1: the contract autopilot drives to the FIELD settle
        const r1 = await page.evaluate(() => {
            for (let i = 0; i < 60 && window.__tidalTest.seriesState().settled === 0; i++) window.__tidalTest.autoDrive(2000)
            return window.__tidalTest.seriesState()
        })
        ok('race 1 settles on the FIELD, not the hero line', !!r1 && r1.settled === 1 && r1.race === 1,
            JSON.stringify(r1 && { settled: r1.settled, race: r1.race }))
        const sheet = await page.evaluate(() => document.body.textContent)
        const race2Bay = bay1 === 'storm' ? 'SUNNY' : 'STORM'
        ok('series sheet shows results + standings + the next-race voice',
            sheet.includes('RACE 1/4 — RESULTS') && sheet.includes('STANDINGS') && sheet.includes(`RACE 2/4: ${race2Bay} BAY`), '')
        // real key: NEXT RACE — bay and seed follow the schedule
        await page.keyboard.press('Space')
        await wait(600)
        st = await page.evaluate(() => window.__tidalTest.seriesState())
        const seed1 = await page.evaluate(() => window.__tidalTest.probe().seed)
        const stage1 = await page.evaluate(() => window.__tidalTest.probe().stage)
        ok('NEXT RACE rides schedule race 2 (flipped bay, its own seed)',
            st.settled === 1 && seed1 === st.schedule[1].seed && stage1 === race2Bay.toLowerCase(),
            `seed=${seed1}/${st && st.schedule[1].seed} stage=${stage1}`)
        // race 2: fast-forward to the settle — THE CUT must land at the
        // season midpoint (#6168 slice 2).
        const r2 = await page.evaluate(() => {
            for (let i = 0; i < 60 && window.__tidalTest.seriesState().settled === 1; i++) window.__tidalTest.autoDrive(2000)
            return window.__tidalTest.seriesState()
        })
        ok('race 2 settles at the season midpoint', !!r2 && r2.settled === 2 && r2.race === 2,
            JSON.stringify(r2 && { settled: r2.settled, race: r2.race }))
        const cutSheet = await page.evaluate(() => document.body.textContent)
        ok('THE CUT sheet names the struck hull', cutSheet.includes('THE CUT —') && cutSheet.includes('IS OUT'), '')
        const st2 = await page.evaluate(() => window.__tidalTest.seriesState())
        ok('THE CUT takes a CPU (autoPad wins P1 — the hero is never bottom)',
            !!st2 && st2.out.length === 1 && st2.out[0] !== 0 && st2.eliminated === false,
            JSON.stringify(st2 && { out: st2.out, eliminated: st2.eliminated }))
        // real key: NEXT RACE — the back half lines up with the field the
        // cut leaves; the struck hull never returns to the grid.
        await page.keyboard.press('Space')
        await wait(600)
        const field3 = await page.evaluate(() => window.__tidalTest.probe().field)
        ok('race 3 lines up with 2 hulls — the cut hull never returns', field3 === 2, `field=${field3}`)
        // races 3-4: fast-forward to the crown (dispatched keys mirror the
        // real ones; keyup rides along so nothing sticks in the pad). Space
        // is the season's voice ONLY while races remain — one autoDrive burst
        // can settle the FINAL race inside the same iteration, and pressing
        // Space on the champion sheet would clear the season before we read.
        const season = await page.evaluate(async () => {
            for (let i = 0; i < 120; i++) {
                const s = window.__tidalTest.seriesState()
                if (!s || s.done) break
                window.__tidalTest.autoDrive(2000)
                const s2 = window.__tidalTest.seriesState()
                if (window.__tidalTest.probe().screen === 'over' && s2 && !s2.done) {
                    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
                    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }))
                }
                await new Promise((r) => setTimeout(r, 0))
            }
            return window.__tidalTest.seriesState()
        })
        ok('the season completes all 4 races', !!season && season.done && season.settled === 4,
            JSON.stringify(season && { settled: season.settled, done: season.done }))
        // #10438: this leg pinned copy the sheet no longer wears — the
        // champion heading reads `GP COMPLETE` over `GP CHAMPION · BAY
        // SERIES` (the old `CHAMPION —` string exists nowhere in the app on
        // origin/main). Pin the current words; same intent: crowned + table.
        const crown = await page.evaluate(async () => {
            for (let i = 0; i < 20; i++) {
                const t = document.body.textContent
                if (t.includes('GP COMPLETE')) return t
                await new Promise((r) => setTimeout(r, 100))
            }
            return document.body.textContent
        })
        ok('GP COMPLETE crowns a champion with the carried table', crown.includes('GP COMPLETE') && crown.includes('GP CHAMPION'), '')
        const ptsTotal = season ? season.standings.reduce((a, r) => a + r.pts, 0) : -1
        ok('season points conserve 13 + 13 + 11 + 11 = 48 (the cut shrinks the back half)', ptsTotal === 48, `total=${ptsTotal}`)
        // real key: the champion sheet returns to the bay
        await page.keyboard.press('Space')
        await wait(500)
        const back = await page.evaluate(() => window.__tidalTest.probe().screen)
        ok('champion screen → any key returns to the attract', back === 'attract', `screen=${back}`)
    }

    // #10610 — a race carries only the season that created it. Drive a season
    // to the champion sheet, leave the bay through the harness-only path that
    // keeps the ref (setMode moves the screen, nothing else — no player exit
    // can do this), pick RACE with real keys and start: the plain race must
    // carry no season — no SERIES chip on the HUD, the plain two-row pause
    // card, and its own settle sheet at the line. Against the unfixed
    // fall-through this leg is red three ways AND the stale season's settle
    // crashes (its recap maps five results over the four-race schedule).
    {
        await page.evaluate(() => window.__tidalTest.setMode('attract'))
        await wait(400)
        // real keys: cycle the mode picker to BAY SERIES (▼ wraps the order)
        for (let i = 0; i < 4; i++) {
            const on = await page.evaluate(() => {
                const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('BAY SERIES'))
                return !!b && b.className.includes('border-yellow-300')
            })
            if (on) break
            await page.keyboard.press('ArrowDown')
            await wait(200)
        }
        // real key: start the season
        await page.keyboard.press('Space')
        await wait(600)
        const stS = await page.evaluate(() => window.__tidalTest.seriesState())
        ok('#10610 leg: a fresh season starts', !!stS && stS.settled === 0,
            JSON.stringify(stS && { settled: stS.settled }))
        // the season to the crown — the leg above's shape (autoDrive bursts,
        // dispatched Space between sheets)
        const seasonS = await page.evaluate(async () => {
            for (let i = 0; i < 120; i++) {
                const s = window.__tidalTest.seriesState()
                if (!s || s.done) break
                window.__tidalTest.autoDrive(2000)
                const s2 = window.__tidalTest.seriesState()
                if (window.__tidalTest.probe().screen === 'over' && s2 && !s2.done) {
                    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
                    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }))
                }
                await new Promise((r) => setTimeout(r, 0))
            }
            return window.__tidalTest.seriesState()
        })
        ok('#10610 leg: the season crowns', !!seasonS && seasonS.done && seasonS.settled === 4,
            JSON.stringify(seasonS && { settled: seasonS.settled, done: seasonS.done }))
        // the harness-only return: the screen moves to the bay, the dead
        // season stays in seriesRef (the state no player action can reach)
        await page.evaluate(() => window.__tidalTest.setMode('attract'))
        await wait(300)
        const keptS = await page.evaluate(() => window.__tidalTest.seriesState())
        ok('#10610 leg: the abandon path keeps the dead season (precondition)', !!keptS && keptS.done,
            JSON.stringify(keptS && { done: keptS.done }))
        // real keys: cycle to RACE — the chip's text is exactly 'RACE' (the
        // BAY SERIES chip says RACES, so the match is exact)
        let raceChipS = false
        for (let i = 0; i < 4; i++) {
            raceChipS = await page.evaluate(() => {
                const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'RACE')
                return !!b && b.className.includes('border-yellow-300')
            })
            if (raceChipS) break
            await page.keyboard.press('ArrowDown')
            await wait(200)
        }
        ok('#10610 leg: menu ▲▼ picks RACE (real key)', raceChipS === true, '')
        // real key: start the plain race — the fall-through under test
        await page.keyboard.press('Space')
        await wait(600)
        const midS = await page.evaluate(() => ({
            screen: window.__tidalTest.probe().screen,
            series: window.__tidalTest.seriesState(),
            chip: (() => {
                // #11453: same tier-suffix-tolerant pattern as the BAY SERIES
                // leg — a plain race must carry NO chip, tier suffix or not.
                const el = [...document.querySelectorAll('div')].find((d) => /^SERIES \d\/4( · .+)?$/.test(d.textContent.trim()))
                return el ? el.textContent.trim() : ''
            })(),
        }))
        ok('#10610 law: the plain race carries no season', midS.screen === 'play' && midS.series === null,
            `screen=${midS.screen} series=${midS.series ? 'kept' : 'null'}`)
        ok('#10610 symptom 1: no SERIES chip rides the plain race HUD', midS.chip === '', `chip="${midS.chip}"`)
        // the pause card — the plain two-row sheet, never the championship's
        await page.keyboard.press('Escape')
        await wait(400)
        const pauseS = await page.evaluate(() => document.body.textContent)
        ok('#10610 symptom 3: the plain pause card, not CHAMPIONSHIP',
            pauseS.includes('QUIT TO BAY') && !pauseS.includes('CHAMPIONSHIP') && !pauseS.includes('START FROM BEGINNING'),
            `champ=${pauseS.includes('CHAMPIONSHIP')} quitToBay=${pauseS.includes('QUIT TO BAY')}`)
        await page.keyboard.press('Escape')
        await wait(300)
        // the finish — the race's own sheet. The unfixed path CRASHES here
        // (settleSeriesRace's recap maps five results over the four-race
        // schedule), so the burst catches the throw: a thrown settle fails.
        const finS = await page.evaluate(async () => {
            let threw = null
            for (let i = 0; i < 60; i++) {
                try {
                    window.__tidalTest.autoDrive(2000)
                } catch (e) { threw = String((e && e.message) || e); break }
                if (window.__tidalTest.probe().screen === 'over') break
                await new Promise((r) => setTimeout(r, 0))
            }
            return { screen: window.__tidalTest.probe().screen, text: document.body.textContent, threw }
        })
        ok('#10610 symptom 2: the race settles on its own sheet',
            finS.threw === null && finS.screen === 'over' && !finS.text.includes('GP COMPLETE'),
            `screen=${finS.screen} gp=${finS.text.includes('GP COMPLETE')} threw=${finS.threw || 'none'}`)
        // leave the bay clean for the next leg (over → Escape → the picker)
        await page.keyboard.press('Escape')
        await wait(300)
    }

    // #6168 slice 3 — the WR64 championship pause menu + the record law, in
    // two fresh seasons. A: race 1 settles normally (first crossings RECORD,
    // the sheet carries BEST), then the menu opens on the pause sheet and
    // QUITs the season. B: RETIRE mid-race 1 (the round settles at zero),
    // then START FROM BEGINNING (same seed, race 1, table cleared), then
    // QUIT. Every pick rides REAL keys: Slash opens, ▲▼ walks the cursor,
    // Space picks — the menu is the WR64 pause sheet, keyboard first.
    {
        await page.evaluate(() => window.__tidalTest.setMode('attract'))
        await wait(300)
        await page.evaluate(() => window.__tidalTest.setPlayMode('series'))
        await page.keyboard.press('Space')
        await wait(600)
        const mstA = await page.evaluate(() => window.__tidalTest.seriesState())
        ok('menu leg A: a fresh season starts for the pause menu', !!mstA && mstA.settled === 0,
            JSON.stringify(mstA && { settled: mstA.settled }))
        // race 1: the contract autopilot drives to the FIELD settle — all
        // three cross, and a first crossing IS the record (best starts at ∞)
        await page.evaluate(() => {
            for (let i = 0; i < 60 && window.__tidalTest.seriesState().settled === 0; i++) window.__tidalTest.autoDrive(2000)
        })
        const recSheet = await page.evaluate(() => ({ text: document.body.textContent, st: window.__tidalTest.seriesState() }))
        const heroBest = recSheet.st && recSheet.st.standings.find((r) => r.id === 0)
        ok('first crossings RECORD and the sheet carries the BEST column',
            recSheet.text.includes('RECORD') && recSheet.text.includes('BEST') && !!heroBest && heroBest.best !== null,
            `heroBest=${heroBest && heroBest.best}`)
        // NEXT RACE, then the real pause key: the championship menu rides it
        await page.keyboard.press('Space')
        await wait(600)
        await page.keyboard.press('Slash')
        await wait(400)
        const menu = await page.evaluate(() => {
            const m = document.querySelector('[data-season-menu]')
            return m ? [...m.querySelectorAll('[data-season-action]')].map((b) => b.getAttribute('data-season-action')) : null
        })
        ok('Slash pauses into the championship menu (real key), in WR64 order',
            !!menu && menu.join('|') === 'CONTINUE|RETIRE|START FROM BEGINNING|QUIT THE GAME', JSON.stringify(menu))
        const t1 = await page.evaluate(() => window.__tidalTest.probe().tick)
        await wait(600)
        const t2 = await page.evaluate(() => window.__tidalTest.probe().tick)
        ok('the pause menu freezes the bay', t1 === t2, `${t1}→${t2}`)
        // CONTINUE: the cursor starts on it; Space resumes, the season rides on
        await page.keyboard.press('Space')
        await wait(400)
        const cont = await page.evaluate(() => ({ screen: window.__tidalTest.probe().screen, menu: !!document.querySelector('[data-season-menu]'), st: window.__tidalTest.seriesState() }))
        ok('CONTINUE resumes the race, the season rides on',
            cont.screen === 'play' && !cont.menu && !!cont.st && cont.st.settled === 1,
            JSON.stringify(cont.st && { settled: cont.st.settled }))
        // QUIT THE GAME: ▼▼▼ + Space — the season leaves for the bay
        await page.keyboard.press('Slash')
        await wait(300)
        for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown')
        await page.keyboard.press('Space')
        await wait(600)
        const quitA = await page.evaluate(() => ({ screen: window.__tidalTest.probe().screen, st: window.__tidalTest.seriesState() }))
        ok('QUIT THE GAME ends the season and returns to the bay',
            quitA.screen === 'attract' && quitA.st === null, JSON.stringify(quitA))

        // ---- season B: the retire law ----
        await page.evaluate(() => window.__tidalTest.setPlayMode('series'))
        await page.keyboard.press('Space')
        await wait(600)
        const seedB = await page.evaluate(() => window.__tidalTest.probe().seed)
        // mid-race RETIRE: ▼ + Space — WR64 abandons the round: it settles
        // now, the hero is paid ZERO, the field that raced keeps its pay.
        // (Race 1 keeps THE CUT out of the picture — one settled race only.)
        await page.keyboard.press('Slash')
        await wait(300)
        await page.keyboard.press('ArrowDown')
        await page.keyboard.press('Space')
        await wait(600)
        const ret = await page.evaluate(() => ({ screen: window.__tidalTest.probe().screen, text: document.body.textContent, st: window.__tidalTest.seriesState() }))
        const retHero = ret.st && ret.st.standings.find((r) => r.id === 0)
        ok('RETIRE settles the round now: hero RETIRED at zero, sheet says so',
            ret.screen === 'over' && !!retHero && retHero.pts === 0 && retHero.best === null
                && ret.text.includes('RETIRED') && ret.text.includes('ZERO POINTS THIS ROUND'),
            JSON.stringify(retHero))
        ok('RETIRE still pays the field that raced (7 + 4 = 11)',
            !!ret.st && ret.st.standings.reduce((a, r) => a + r.pts, 0) === 11,
            `total=${ret.st && ret.st.standings.reduce((a, r) => a + r.pts, 0)}`)
        // NEXT RACE, then START FROM BEGINNING: the same GP again — same
        // schedule seed, race 1, the carried table cleared.
        await page.keyboard.press('Space')
        await wait(600)
        await page.keyboard.press('Slash')
        await wait(300)
        await page.keyboard.press('ArrowDown')
        await page.keyboard.press('ArrowDown')
        await page.keyboard.press('Space')
        await wait(600)
        const rest = await page.evaluate(() => ({ screen: window.__tidalTest.probe().screen, seed: window.__tidalTest.probe().seed, st: window.__tidalTest.seriesState() }))
        ok('START FROM BEGINNING restarts the GP: same seed, race 1, table cleared',
            !!rest.st && rest.screen === 'play' && rest.st.settled === 0 && rest.st.race === 0
                && rest.st.standings.length === 0 && rest.st.schedule[0].seed === seedB && rest.seed === seedB,
            JSON.stringify(rest.st && { settled: rest.st.settled, standings: rest.st.standings.length, seed: rest.st.schedule[0].seed }))
        // and the menu still walks after a restart — QUIT out
        await page.keyboard.press('Slash')
        await wait(300)
        for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown')
        await page.keyboard.press('Space')
        await wait(600)
        const quitB = await page.evaluate(() => ({ screen: window.__tidalTest.probe().screen, st: window.__tidalTest.seriesState() }))
        ok('QUIT THE GAME after a restart — the bay takes the season back',
            quitB.screen === 'attract' && quitB.st === null, JSON.stringify(quitB))
    }

    // #6249 item 2 — the hero-cut drive: the one season where KAI is THE CUT
    // hull. sink() drives the hero deliberately last (weakest skill, rivals on
    // their own pads), so the field settles exactly as under real play and the
    // sheet pays exactly as it would under real play. The ELIMINATED sheet is
    // read off the DOM; ◀ hands the dead season back; a real Space re-draws a
    // FRESH season (a NEW base); RETRY THE SEASON reuses the SAME base —
    // seriesSeeds is pure, so race 1 lines up on the same water, full field.
    {
        await page.evaluate(() => window.__tidalTest.setMode('attract'))
        await wait(400)
        await page.evaluate(() => window.__tidalTest.setPlayMode('series'))
        await page.keyboard.press('Space')
        await wait(600)
        let hs = await page.evaluate(() => window.__tidalTest.seriesState())
        ok('a fresh season starts full-field: nobody out, no cut yet',
            !!hs && hs.settled === 0 && hs.out.length === 0 && hs.eliminated === false
                && hs.standings.length === 0,
            JSON.stringify(hs && { settled: hs.settled, out: hs.out, standings: hs.standings.length }))
        const seedA = hs ? hs.schedule[0].seed : -1
        // race 1: sink — the hero deliberately last, the field settles for real
        const h1 = await page.evaluate(() => {
            for (let i = 0; i < 5 && window.__tidalTest.seriesState().settled === 0; i++) window.__tidalTest.sink()
            return window.__tidalTest.seriesState()
        })
        const hero1 = h1 ? h1.standings.find((r) => r.id === 0) : null
        ok('sunk race 1 settles: hero LAST with 2 pts, nobody out yet',
            !!h1 && h1.settled === 1 && h1.out.length === 0 && h1.eliminated === false
                && !!hero1 && hero1.pts === 2,
            JSON.stringify(h1 && { settled: h1.settled, hero: hero1 }))
        // real key: NEXT RACE — the midpoint ride
        await page.keyboard.press('Space')
        await wait(600)
        const h2 = await page.evaluate(() => {
            for (let i = 0; i < 5 && window.__tidalTest.seriesState().settled === 1; i++) window.__tidalTest.sink()
            return window.__tidalTest.seriesState()
        })
        ok('THE CUT takes the hero at the midpoint: KAI struck, season over',
            !!h2 && h2.settled === 2 && h2.out.length === 1 && h2.out[0] === 0 && h2.eliminated === true,
            JSON.stringify(h2 && { settled: h2.settled, out: h2.out, eliminated: h2.eliminated }))
        const el = await page.evaluate(() => ({
            text: document.body.textContent,
            struck: [...document.querySelectorAll('span')].some((s) => s.className.includes('line-through') && s.textContent === 'KAI'),
            badge: [...document.querySelectorAll('span')].some((s) => s.textContent === 'OUT' && s.className.includes('bg-red-400')),
        }))
        ok('ELIMINATED sheet: season voice + struck KAI + OUT badge + retry',
            el.text.includes('SEASON OVER')
                && el.text.includes("ELIMINATED — QUALIFY OR IT'S GAME OVER")
                && el.text.includes('THE CUT TAKES KAI AT THE MIDPOINT')
                && el.text.includes('RETRY THE SEASON') && el.struck && el.badge,
            `struck=${el.struck} badge=${el.badge}`)
        // real key: ◀ quits the dead season back to the bay
        await page.keyboard.press('ArrowLeft')
        await wait(400)
        const hBack = await page.evaluate(() => ({ screen: window.__tidalTest.probe().screen, st: window.__tidalTest.seriesState() }))
        ok('ELIMINATED ◀ returns to the attract and gives the season back',
            hBack.screen === 'attract' && hBack.st === null, JSON.stringify(hBack))
        // real key: Space starts a FRESH season — a NEW base, full field
        await page.keyboard.press('Space')
        await wait(600)
        const hb = await page.evaluate(() => window.__tidalTest.seriesState())
        ok('a fresh season after the cut: NEW base, nobody out',
            !!hb && hb.settled === 0 && hb.out.length === 0 && hb.eliminated === false
                && hb.schedule[0].seed !== seedA,
            `seedA=${seedA} seedB=${hb && hb.schedule[0].seed}`)
        const seedB = hb ? hb.schedule[0].seed : -1
        // sink season B to the same midpoint — the cut law is base-blind
        const b1 = await page.evaluate(() => {
            for (let i = 0; i < 5 && window.__tidalTest.seriesState().settled === 0; i++) window.__tidalTest.sink()
            return window.__tidalTest.seriesState()
        })
        await page.keyboard.press('Space')
        await wait(600)
        const b2 = await page.evaluate(() => {
            for (let i = 0; i < 5 && window.__tidalTest.seriesState().settled === 1; i++) window.__tidalTest.sink()
            return window.__tidalTest.seriesState()
        })
        ok('season B sinks to the same midpoint cut (the law is base-blind)',
            !!b1 && b1.settled === 1 && !!b2 && b2.settled === 2 && b2.out.length === 1 && b2.out[0] === 0
                && b2.eliminated === true,
            JSON.stringify(b2 && { settled: b2.settled, out: b2.out }))
        // real key: RETRY THE SEASON — same base, race 1, full field
        await page.keyboard.press('Space')
        await wait(600)
        const rt = await page.evaluate(() => ({
            screen: window.__tidalTest.probe().screen,
            seed: window.__tidalTest.probe().seed,
            field: window.__tidalTest.probe().field,
            st: window.__tidalTest.seriesState(),
        }))
        ok('RETRY THE SEASON reuses the SAME base: race 1, full field, table cleared',
            rt.screen === 'play' && !!rt.st && rt.st.settled === 0 && rt.st.out.length === 0
                && rt.st.eliminated === false && rt.st.schedule[0].seed === seedB
                && rt.seed === seedB && rt.field === 3,
            JSON.stringify({ screen: rt.screen, seed: rt.seed, field: rt.field, settled: rt.st && rt.st.settled }))
        // and the retry season is playable: sink race 1 — it settles, no cut
        const r1 = await page.evaluate(() => {
            for (let i = 0; i < 5 && window.__tidalTest.seriesState().settled === 0; i++) window.__tidalTest.sink()
            return window.__tidalTest.seriesState()
        })
        ok('the retry season races: sunk race 1 settles, no cut at race 1',
            !!r1 && r1.settled === 1 && r1.out.length === 0 && r1.eliminated === false,
            JSON.stringify(r1 && { settled: r1.settled, out: r1.out }))
    }

    ok('zero page errors end-to-end', errors.length === 0, errors.join(';'))

    // #3365 phone chrome clearance — the centre bay/gate banner must stay on
    // one line and keep an 8px gap from every shared chrome pill (ARCADE /
    // FEEDBACK stack, PAUSE) at 390px. The old left-1/2 column was capped at
    // half-viewport wide: it wrapped and touched the FEEDBACK pill at 0px.
    {
        // #7491 gates the relay probe for localhost/CI test browsers, so the
        // FEEDBACK pill never mounts on its own here — ?feedback=1 is the QA
        // force-on every chrome-clearance script uses (#737). Without it the
        // vacuity guard below only ever sees two pills.
        const p2 = await openGame(browser, { url: `${BASE}/tidal-rush?lite=1&feedback=1`, hook: '__tidalTest', viewport: { width: 390, height: 844 } })
        await p2.waitForFunction('window.__game', { timeout: 20000 })
        await p2.keyboard.press('Enter')
        await wait(4800)
        const clear = await p2.evaluate(() => {
            const rc = (el) => el.getBoundingClientRect()
            const pills = [...document.querySelectorAll('button,div')]
                .filter((d) => /^(ARCADE|FEEDBACK|PAUSE)$/.test(d.textContent.trim()))
                .map((d) => ({ r: rc(d), t: d.textContent.trim() }))
            const hud = [...document.querySelectorAll('div')]
            const find = (re) => hud.filter((d) => re.test(d.textContent) && d.children.length <= 3 && d.textContent.trim().length < 60)
                .sort((a, b) => { const A = rc(a), B = rc(b); return A.width * A.height - B.width * B.height })[0]
            const boxes = [find(/RED RIGHT|YELLOW LEFT/), find(/^SUNNY BAY$|^STORM BAY ·/)].filter(Boolean)
            let gap = 1e9, worst = ''
            for (const b of boxes) for (const q of pills) {
                const r = rc(b)
                const gx = Math.min(r.right, q.r.right) - Math.max(r.left, q.r.left)
                const gy = Math.min(r.bottom, q.r.bottom) - Math.max(r.top, q.r.top)
                const g = Math.hypot(Math.max(0, -gx), Math.max(0, -gy))
                if (g < gap) { gap = g; worst = `"${b.textContent.trim().slice(0, 20)}"↔"${q.t}"` }
            }
            const banner = find(/RED RIGHT|YELLOW LEFT/)
            return { gap: Math.round(gap), worst, bannerH: banner ? Math.round(rc(banner).height) : 0, nPills: pills.length, nBoxes: boxes.length }
        })
        // vacuity guards first: an audit that saw no pills or no HUD proves nothing
        ok('390px page shows chrome + HUD (#3365)', clear.nPills >= 3 && clear.nBoxes >= 2, `pills=${clear.nPills} boxes=${clear.nBoxes}`)
        ok('phone HUD keeps 8px clear of chrome pills (#3365)', clear.gap >= 8, `gap=${clear.gap}px ${clear.worst}`)
        ok('gate hint stays one line at 390px (#3365)', clear.bannerH > 0 && clear.bannerH < 36, `h=${clear.bannerH}`)
        await p2.close()
    }

    // #3389 score-column chrome clearance — the two side HUD columns compose the
    // safe-area vars exactly like the shared pills do. Measured at inset 0 (must be
    // unchanged from the old pixels) and with a simulated notch (--sat 59px, the
    // standalone-PWA case where ARCADE/FEEDBACK/PAUSE used to land ON the score):
    // the columns must ride down WITH the pills — no overlap, ≥8px gap preserved,
    // and both columns' top must actually MOVE with the inset (composition proven,
    // not luck of distance).
    {
        const p3 = await openGame(browser, { url: `${BASE}/tidal-rush?lite=1`, hook: '__tidalTest', viewport: { width: 640, height: 426 } })
        await p3.waitForFunction('window.__game', { timeout: 20000 })
        await p3.keyboard.press('Enter')
        await wait(4800)
        const meas = async () => p3.evaluate(() => {
            const rc = (el) => el.getBoundingClientRect()
            const pills = [...document.querySelectorAll('button')].filter((d) => /^(ARCADE|FEEDBACK|PAUSE|PADS)$/.test(d.textContent.trim()))
            const cols = [...document.querySelectorAll('div')].filter((d) => { const st = d.getAttribute('style') || ''; return st.indexOf('calc(5.25rem') >= 0 && st.indexOf('var(--sat, 0px)') >= 0 && st.indexOf('top:') >= 0 })
            let gap = 1e9, worst = ''
            const tops = []
            for (const c of cols) {
                const r = rc(c); tops.push(Math.round(r.top))
                for (const q of pills) {
                    const qr = rc(q)
                    const gx = Math.min(r.right, qr.right) - Math.max(r.left, qr.left)
                    const gy = Math.min(r.bottom, qr.bottom) - Math.max(r.top, qr.top)
                    const g = Math.hypot(Math.max(0, -gx), Math.max(0, -gy))
                    if (g < gap) { gap = g; worst = `"${c.textContent.trim().slice(0, 16)}"↔"${q.textContent.trim()}"` }
                }
            }
            return { gap: Math.round(gap), worst, tops: tops.join('/'), nPills: pills.length, nCols: cols.length }
        })
        const sat0 = await meas()
        ok('#3389 page shows chrome pills + both HUD columns (vacuity)', sat0.nPills >= 3 && sat0.nCols === 2, `pills=${sat0.nPills} cols=${sat0.nCols}`)
        ok('#3389 columns clear of pills at inset 0', sat0.gap >= 8, `gap=${sat0.gap}px ${sat0.worst}`)
        await p3.evaluate(() => { const s = document.documentElement.style; s.setProperty('--sat', '59px'); s.setProperty('--sal', '47px'); s.setProperty('--sar', '47px') })
        await wait(350)
        const notch = await meas()
        ok('#3389 columns still clear at notch inset (sat 59)', notch.gap >= 8, `gap=${notch.gap}px ${notch.worst}`)
        const moved = notch.tops.split('/').map(Number)
        const before = sat0.tops.split('/').map(Number)
        ok('#3389 both columns ride DOWN with the inset (≥55px)', moved.length === 2 && before.length === 2 && moved.every((t, i) => t - before[i] >= 55 && t - before[i] <= 61), `sat0=${sat0.tops} notch=${notch.tops}`)
        await p3.close()
    }

    // #3395 notch tail: the centre band rides --sat with the chrome...
    {
        const p4 = await openGame(browser, { url: `${BASE}/tidal-rush?lite=1`, hook: '__tidalTest', viewport: { width: 640, height: 426 } })
        await p4.waitForFunction('window.__game', { timeout: 20000 })
        await p4.keyboard.press('Enter')
        await wait(4800)
        const bayTop = () => p4.evaluate(() => { const el = [...document.querySelectorAll('div')].find((d) => /^(SUNNY|STORM) BAY( · .*)?$/.test(d.textContent.trim())); return el ? Math.round(el.getBoundingClientRect().top) : -1 })
        const t0 = await bayTop()
        await p4.evaluate(() => { document.documentElement.style.setProperty('--sat', '59px') })
        await wait(350)
        const t1 = await bayTop()
        ok('#3395 centre bay rides DOWN with the inset (≥55px)', t1 - t0 >= 55 && t1 - t0 <= 61, `sat0=${t0} notch=${t1}`)
        await p4.close()
    }
    // ...and at phone width the LINK PADS waiting state is a pill, not the 418px
    // card: pill exists, card absent, pill clears PAUSE (stacked one row below,
    // house ARCADE→FEEDBACK pattern) and both HUD columns; tap expands the card,
    // BACK collapses it while the room survives.
    {
        const p5 = await openGame(browser, { url: `${BASE}/tidal-rush?lite=1&pads=1`, hook: '__tidalTest', viewport: { width: 320, height: 568 } })
        await p5.waitForFunction('window.__game', { timeout: 20000 })
        await wait(900)
        const st = await p5.evaluate(() => {
            const rc = (el) => { const r = el.getBoundingClientRect(); return { t: Math.round(r.top), l: Math.round(r.left), r: Math.round(r.right), b: Math.round(r.bottom) } }
            const pill = document.querySelector('[data-linkpads="pill"]')
            const card = document.querySelector('[data-linkpads="card"]')
            const pause = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'PAUSE')
            const col = (t) => [...document.querySelectorAll('div')].filter((d) => d.textContent.trim().startsWith(t) && d.getBoundingClientRect().width < 200).pop()
            const ovl = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 0 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 0
            const pRect = pill && rc(pill), pauseRect = pause && rc(pause)
            const score = col('SCORE'), speed = col('SPEED')
            return {
                hasPill: !!pill, hasCard: !!card,
                clearsPause: !!(pRect && pauseRect && pRect.t >= pauseRect.b),
                clearsCols: !!pRect && !(score && ovl(pRect, rc(score))) && !(speed && ovl(pRect, rc(speed))),
            }
        })
        ok('#3395 phone-width waiting is a pill (card hidden)', st.hasPill && !st.hasCard, JSON.stringify(st))
        ok('#3395 pill stacks below PAUSE, clears both HUD columns', st.clearsPause && st.clearsCols, JSON.stringify(st))
        await p5.click('[data-linkpads="pill"]')
        await wait(300)
        ok('#3395 tap expands the QR card', !!(await p5.$('[data-linkpads="card"]')))
        await p5.click('[data-linkpads="card"] >> text=BACK')
        await wait(300)
        ok('#3395 BACK collapses to pill, room survives', !!(await p5.$('[data-linkpads="pill"]')))
        await p5.close()
    }

    // #6168 rung 27 — THE SEA ANNOUNCES LANDINGS: hop-viz census. Storm bay,
    // gas held: chatter hops (chop kicks) and real sends both happen. The
    // split lives at TOUCHDOWN (airtime is bimodal there; pop saturates and
    // vy overlaps mid-air), counted sim-side per tick and read back through
    // the probe. chipLit/chipSuppressed watch the AIR chip's own gate
    // (HUD_TICKS), so breaking that threshold turns this leg red.
    // #6168 rung 28 — the settle-knot census reads the SAME gate the
    // presentation uses: taxTells counts exactly the plain chatter landings
    // that knot the stern ribbon.
    {
        await page.evaluate(() => { window.__game.reset(11); window.__game.release() })
        await wait(4200) // countdown out
        const hopFull = await page.evaluate(() => {
            const T = window.__tidalTest
            T.press('ArrowUp')
            for (let i = 0; i < 120; i++) T.step(60) // 120 s of world time, synchronous
            T.release('ArrowUp')
            return T.probe().hopViz
        })
        // #6168 rung 30 — the full-series receipt: the emitted (absorb,
        // sheet) pairs stay OUT of the detail string (every PASS line would
        // carry the whole series), but the monotonicity legs read them.
        // #6168 rung 31 — same for the jolt pairs (the second impact read).
        const { slamSeries, slamSeriesCapped, joltSeries, joltSeriesCapped, ...hop } = hopFull
        ok('hop-viz census separates chatter from sends at touchdown',
            hop.hopLandings > 0 && hop.sendLandings > 0 && hop.chipLit > 0 && hop.chipSuppressed > 0,
            JSON.stringify(hop))
        // structural bounds, never seed-derived: a knot fires only where the
        // census says chatter (so it can never exceed hopLandings — an
        // inverted or removed gate knots sends too and breaks this), and it
        // must fire at all over 120 s of world time.
        ok('settle-knot census fires on plain chatter landings only',
            hop.taxTells > 0 && hop.taxTells <= hop.hopLandings,
            JSON.stringify(hop))
        // #6168 rung 29 — the slam read's census: within the send class the
        // splash must VARY and rise with impact (the disease was one constant
        // sheet while absorb spanned 0.2→1.0), and never read below the quiet
        // chatter sheet. Structural bounds from the constants, never seed
        // values: hand-break by reverting the scaling to a constant sheet
        // turns the first half red (slamHi == slamLo); restore turns it green.
        ok('slam read varies with impact and never reads below chatter',
            hop.slamCount > 0 && hop.slamHi > hop.slamLo && hop.slamHiA >= hop.slamLoA
                && hop.slamLo > hop.chatterSheet,
            JSON.stringify(hop))
        // #6168 rung 30 — the receipt rung 29 could not give: the extremes
        // leg passes a mapping that is correct at BOTH ends but bowed in
        // the middle. Count inversions over the WHOLE emitted series (a pair
        // inverts when absorb order and sheet order disagree) and check the
        // series covers every send. Structural bounds from the constants:
        // absorb is clamped to [0,1] and the sheet spans
        // round(14+16·0.35)=20 .. round(14+16·1)=30 — never seed values.
        // The 512 below mirrors the game's SLAM_SERIES_CAP.
        let inversions = 0
        let serLoA = Infinity; let serHiA = -Infinity
        for (const [a] of slamSeries) { if (a < serLoA) serLoA = a; if (a > serHiA) serHiA = a }
        for (let i = 0; i < slamSeries.length; i++) {
            const [a1, s1] = slamSeries[i]
            for (let j = i + 1; j < slamSeries.length; j++) {
                const [a2, s2] = slamSeries[j]
                if ((a1 < a2 && s1 > s2) || (a1 > a2 && s1 < s2)) inversions++
            }
        }
        ok('slam series covers every send (rung 30)',
            slamSeriesCapped ? slamSeries.length === 512 : slamSeries.length === hop.slamCount,
            `series=${slamSeries.length} sends=${hop.slamCount} capped=${slamSeriesCapped}`)
        ok('slam read is monotone over the full emitted series',
            slamSeries.length > 0 && inversions === 0
                && slamSeries.every(([a, s]) => a >= 0 && a <= 1 && s >= 20 && s <= 30),
            `inversions=${inversions} absorb=[${serLoA.toFixed(3)},${serHiA.toFixed(3)}] n=${slamSeries.length}`)
        // #6168 rung 31 — the jolt read's receipt: rung 29 emitted a SECOND
        // impact read (jolt 0.55+0.5·slam ∈ 0.725..1.05, "under the flip
        // (1.15) and handstand (1.35)"), but only the sheet got the
        // whole-series receipt. A bowed jolt with exact extremes was a
        // blind spot — no leg read it. Same disease, same proof: coverage +
        // whole-series inversions + the constant-derived band
        // (0.55+0.5·0.35=0.725 .. 0.55+0.5·1=1.05), plus the hierarchy law
        // a send's jolt never reaches the flip's 1.15. Trick landings are
        // excluded by design: their jolt is a constant, not the mapping.
        // Structural bounds, never seed values.
        let jInv = 0
        let jLo = Infinity; let jHi = -Infinity
        for (const [, j] of joltSeries) { if (j < jLo) jLo = j; if (j > jHi) jHi = j }
        for (let i = 0; i < joltSeries.length; i++) {
            const [a1, j1] = joltSeries[i]
            for (let k = i + 1; k < joltSeries.length; k++) {
                const [a2, j2] = joltSeries[k]
                if ((a1 < a2 && j1 > j2) || (a1 > a2 && j1 < j2)) jInv++
            }
        }
        ok('jolt series covers every plain send (rung 31)',
            hop.joltCount > 0 && (joltSeriesCapped ? joltSeries.length === 512 : joltSeries.length === hop.joltCount),
            `series=${joltSeries.length} plainSends=${hop.joltCount} capped=${joltSeriesCapped}`)
        ok('jolt read is monotone over the full emitted series, under the trick jolts',
            joltSeries.length > 0 && jInv === 0
                && joltSeries.every(([a, j]) => a >= 0 && a <= 1 && j >= 0.725 && j <= 1.05 && j < 1.15),
            `inversions=${jInv} jolt=[${jLo.toFixed(3)},${jHi.toFixed(3)}] n=${joltSeries.length}`)
    }

    // #6168 rung 32 — THE CAP RECEIPT: the census cap is the receipt's memory
    // guard, but no natural session reaches it (measured, seed 11: a 3-lap
    // race tops out ≈104 sends and ends ≈184 s in; attract plateaus ≈67–69
    // once the demo hulls finish — launch is gated by !finished, and the
    // census is per-race: startRaceWith and the harness reset both clear it).
    // So the cap PATH is proven at a scaled threshold: the mechanism is
    // threshold-independent, and the DEV-only cap hook is the only way to
    // exercise reset-after-cap — a reset that forgets the capped flag would
    // poison the next session's coverage read. Structural bounds, never
    // seed values; the 30 below mirrors the leg's own cap(30) call.
    // Rung 42 (#6870) moved the scaled threshold 48 → 30: the gate-settle
    // law rides the HEAD, and a settled hull chatters less — the knot census
    // (plain chatter landings) dropped 60 → 39 inside the forced 100 s
    // window and tops out at 41 over the whole race, so no window reaches
    // 48 again. The cap mechanism is threshold-independent (the production
    // cap is 512, untouched); 30 keeps all five series past the cap on every
    // leg (the knot series is the binder: 39 in window, 41 at race end).
    // #7083 re-measured at the live tip across five drive runs: the window
    // counts came back slam=95 jolt=94 exitQ=128 knot=34 (two runs,
    // byte-identical, on the OLD shared cap), 81/80/88/8 under heavy CPU
    // load, 95/94/128/34 idle on the first per-series run, and 85/84/100/16
    // on the shipped run — the census moves with the run in ways the
    // landing laws do not explain (the adjacent rung-33 window measured
    // 63/63/63 across all of them), so the threshold sits below EVERY
    // observed census, not below the filing's number. History: 60 → 39 →
    // 22 at the filing's tip. The cap is now PER-SERIES: the three
    // abundant series keep 30 (observed floor 80, 2.7× margin), the knot
    // binder caps at 5 — below the observed floor of 8, and a would-be
    // collapse (census under 5, never observed) still goes red. The
    // assertions are strict equalities, so a dead or misplaced cap goes red
    // at any threshold; the mechanism is threshold-independent and the
    // production cap is 512, untouched. The binder no longer gates the
    // other four's cap proof; the survival leg's detail carries the raw
    // race-end census (observed 8, 34–36, 39) so every run re-measures it.
    {
        await page.evaluate(() => { window.__tidalTest.cap(30); window.__tidalTest.cap(5, 'knot'); window.__game.reset(11); window.__game.release() })
        await wait(4200) // countdown out
        await page.evaluate(() => { window.__tidalTest.press('ArrowUp'); window.__tidalTest.step(6000) }) // 100 s of world time — measured up to 95/94/128 sends/jolts/exit-Q past the 30 cap, up to 34 knots past the 5
        const capFull = await page.evaluate(() => window.__tidalTest.probe().hopViz)
        const { slamSeries, slamSeriesCapped, joltSeries, joltSeriesCapped, exitQSeries, exitQSeriesCapped, knotSeries, knotSeriesCapped, ...capHop } = capFull
        ok('census cap fires at the threshold (rung 32)',
            slamSeriesCapped && slamSeries.length === 30 && capHop.slamCount > 30
                && joltSeriesCapped && joltSeries.length === 30 && capHop.joltCount > 30
                && exitQSeriesCapped && exitQSeries.length === 30 && capHop.exitQCount > 30
                && knotSeriesCapped && knotSeries.length === 5 && capHop.knotCount > 5,
            `slam=${slamSeries.length}/${capHop.slamCount} capped=${slamSeriesCapped} jolt=${joltSeries.length}/${capHop.joltCount} capped=${joltSeriesCapped} exitQ=${exitQSeries.length}/${capHop.exitQCount} capped=${exitQSeriesCapped} knot=${knotSeries.length}/${capHop.knotCount} capped=${knotSeriesCapped}`)
        // the truncated series stays a valid receipt: zero inversions over
        // the whole truncated series, the same structural bounds rungs 30/31
        // carry — the cap truncates the receipt, it never bows it.
        let capInv = 0
        for (let i = 0; i < slamSeries.length; i++) {
            for (let j = i + 1; j < slamSeries.length; j++) {
                const [a1, s1] = slamSeries[i]
                const [a2, s2] = slamSeries[j]
                if ((a1 < a2 && s1 > s2) || (a1 > a2 && s1 < s2)) capInv++
            }
        }
        ok('the truncated slam series stays monotone in band (rung 32)',
            capInv === 0 && slamSeries.every(([a, s]) => a >= 0 && a <= 1 && s >= 20 && s <= 30),
            `inversions=${capInv} n=${slamSeries.length}`)
        let capJInv = 0
        for (let i = 0; i < joltSeries.length; i++) {
            for (let j = i + 1; j < joltSeries.length; j++) {
                const [a1, j1] = joltSeries[i]
                const [a2, j2] = joltSeries[j]
                if ((a1 < a2 && j1 > j2) || (a1 > a2 && j1 < j2)) capJInv++
            }
        }
        ok('the truncated jolt series stays monotone under the trick jolts (rung 32)',
            capJInv === 0 && joltSeries.every(([a, j]) => a >= 0 && a <= 1 && j >= 0.725 && j <= 1.05 && j < 1.15),
            `inversions=${capJInv} n=${joltSeries.length}`)
        // the cap state SURVIVES the race ending — it is the record of the
        // session that produced it. Run the 3 laps out, read it on `over`.
        // The raw knot count rides the detail: the race-end census is the
        // second constraint on the knot series' scaled threshold (#7083).
        const runOut = await page.evaluate(() => {
            const T = window.__tidalTest
            for (let i = 0; i < 8; i++) {
                T.step(3600)
                if (T.probe().screen === 'over') break
            }
            const p = T.probe()
            return { screen: p.screen, capped: p.hopViz.slamSeriesCapped, n: p.hopViz.slamSeries.length,
                eqCapped: p.hopViz.exitQSeriesCapped, eqN: p.hopViz.exitQSeries.length,
                knotCapped: p.hopViz.knotSeriesCapped, knotN: p.hopViz.knotSeries.length, knotCount: p.hopViz.knotCount }
        })
        ok('the cap survives the race ending (rung 32)',
            runOut.screen === 'over' && runOut.capped === true && runOut.n === 30
                && runOut.eqCapped === true && runOut.eqN === 30
                && runOut.knotCapped === true && runOut.knotN === 5,
            JSON.stringify(runOut))
        // race-start path AFTER the cap: restart from `over`, and the census
        // (series, flags, counts) must come back zero — the capped state of
        // the finished race never meets the next one.
        await page.evaluate(() => { window.__tidalTest.press('ArrowUp'); window.__tidalTest.step(2) })
        const restart = await page.evaluate(() => window.__tidalTest.probe().hopViz)
        ok('race start clears the cap state (rung 32)',
            restart.slamSeries.length === 0 && restart.slamSeriesCapped === false && restart.slamCount === 0
                && restart.joltSeries.length === 0 && restart.joltSeriesCapped === false && restart.joltCount === 0
                && restart.exitQSeries.length === 0 && restart.exitQSeriesCapped === false && restart.exitQCount === 0
                && restart.knotSeries.length === 0 && restart.knotSeriesCapped === false && restart.knotCount === 0,
            `slam=${restart.slamSeries.length}/${restart.slamCount} capped=${restart.slamSeriesCapped} jolt=${restart.joltSeries.length}/${restart.joltCount} capped=${restart.joltSeriesCapped} exitQ=${restart.exitQSeries.length}/${restart.exitQCount} capped=${restart.exitQSeriesCapped} knot=${restart.knotSeries.length}/${restart.knotCount} capped=${restart.knotSeriesCapped}`)
        // harness-reset path AFTER the cap: refill to the cap (the restarted
        // race is running; 100 s ≈ 65 sends > 30), then harness-reset.
        await page.evaluate(() => { window.__tidalTest.step(6000) })
        const refill = await page.evaluate(() => window.__tidalTest.probe().hopViz)
        ok('the refilled race reaches the cap again (rung 32)',
            refill.slamSeriesCapped === true && refill.slamSeries.length === 30,
            `n=${refill.slamSeries.length} capped=${refill.slamSeriesCapped}`)
        await page.evaluate(() => { window.__game.reset(13); window.__game.release() })
        const hreset = await page.evaluate(() => window.__tidalTest.probe().hopViz)
        ok('harness reset clears the cap state (rung 32)',
            hreset.slamSeries.length === 0 && hreset.slamSeriesCapped === false && hreset.slamCount === 0
                && hreset.joltSeries.length === 0 && hreset.joltSeriesCapped === false && hreset.joltCount === 0
                && hreset.exitQSeries.length === 0 && hreset.exitQSeriesCapped === false && hreset.exitQCount === 0
                && hreset.knotSeries.length === 0 && hreset.knotSeriesCapped === false && hreset.knotCount === 0,
            `slam=${hreset.slamSeries.length}/${hreset.slamCount} capped=${hreset.slamSeriesCapped} jolt=${hreset.joltSeries.length}/${hreset.joltCount} capped=${hreset.joltSeriesCapped} exitQ=${hreset.exitQSeries.length}/${hreset.exitQCount} capped=${hreset.exitQSeriesCapped} knot=${hreset.knotSeries.length}/${hreset.knotCount} capped=${hreset.knotSeriesCapped}`)
        await page.evaluate(() => window.__tidalTest.cap()) // restore the default cap for whatever runs after
        // #11781: the block's restart press (from `over`, above) landed in the
        // game's keys AND swallow sets, and reset() clears neither — only a
        // physical keyup or T.release lifts a swallow. Left held, every leg
        // after this block ran with the hero's gas swallowed: the pad byte
        // read 0, the craft never left the water, and the census legs went
        // red three assertions deep (taxTells=0). The block owns its press —
        // release it at the exit so no later leg inherits it.
        await page.evaluate(() => window.__tidalTest.release('ArrowUp'))
    }

    // #6168 rung 33 — THE exitQ RECEIPT: the third player-visible read. Slice 6's
    // exit quality q (the cosmetic twin of the landing multiplier) feeds the
    // settle knot, the rooster plume gate (q > 0.7) and the sound split — but
    // rungs 30/31 receipted only the sheet and the jolt. The law's brake term is
    // input-side (per hull, per path), so the receipt records the craft-side
    // triple the law read — post-cap throttle, lean, clamped absorb — plus the
    // q consumed. The leg re-derives the law's commit grid from hand-copied
    // constants (never seed values): every consumed read must sit exactly on
    // 0.55·{EXIT_BRAKE, EXIT_COAST, gas} + 0.35·level + 0.10·(1−absorb),
    // clamped. A stale (decayed), constant, transposed, or
    // multiplier-instead-of-quality read falls off the grid — the probe
    // (probe-tidal-exitq.mjs) measured 3027/3027 grid passes on the healthy
    // read across 12 natural races and 0/3027 for all three diseases.
    // Variation needs no separate leg: a constant read fails the grid (the
    // rung-29 disease, third read, subsumed). Trick landings are excluded by
    // design: the sim sets their exitQ but the presentation never consumes it.
    {
        await page.evaluate(() => { window.__game.reset(11); window.__game.release() })
        await wait(4200) // countdown out
        // #11781: the leg states its context at the door — the bay is racing
        // (reset opened a race, the countdown is out) and the leg's own press
        // reaches the sim as gas. A leaked hold (a swallowed throttle from an
        // earlier block) fails HERE, at the cause, instead of surfacing as a
        // census zero several assertions later. The gas read is the sim's own
        // pad byte one second into the leg — the press, not a hope.
        const eqFull = await page.evaluate(() => {
            const T = window.__tidalTest
            const ctx = T.probe()
            T.press('ArrowUp')
            T.step(60) // 1 s of gas — then read the pad byte the sim consumed
            const gas = T.pad().throttle
            for (let i = 1; i < 120; i++) T.step(60) // 120 s of world time total, synchronous
            T.release('ArrowUp')
            return { hopViz: T.probe().hopViz, screen: ctx.screen, stage: ctx.stage, gas }
        })
        ok('the rung-33 leg opens on a racing bay with its gas through (#11781)',
            eqFull.screen === 'play' && eqFull.gas === 1,
            `screen=${eqFull.screen} stage=${eqFull.stage} gas=${eqFull.gas}`)
        const { exitQSeries, exitQSeriesCapped, ...eqHop } = eqFull.hopViz
        // hand-copied from sim.js (slice 6 + rung 8 constants) — the leg's own
        // mirror, the tidalcheck §21 discipline applied to the presentation read.
        const EXIT_COMMIT = 0.55; const EXIT_LEVEL = 0.35; const EXIT_SOFT = 0.10
        const EXIT_BRAKE = 0.2; const EXIT_COAST = 0.5; const LEAN_MAX = 0.62
        const EPS = 1e-12
        const onGrid = (th, lean, a, q) => {
            const level = 1 - Math.min(1, Math.abs(lean) / LEAN_MAX)
            return [EXIT_BRAKE, EXIT_COAST, 1].some((commit) => {
                const expect = Math.min(1, Math.max(0, EXIT_COMMIT * commit + EXIT_LEVEL * level + EXIT_SOFT * (1 - a)))
                return Math.abs(expect - q) < EPS
            })
        }
        const gridFails = exitQSeries.filter(([th, lean, a, q]) => !onGrid(th, lean, a, q)).length
        ok('exitQ series covers every consumed landing (rung 33)',
            eqHop.exitQCount > 0 && (exitQSeriesCapped ? exitQSeries.length === 512 : exitQSeries.length === eqHop.exitQCount),
            `series=${exitQSeries.length} consumed=${eqHop.exitQCount} capped=${exitQSeriesCapped}`)
        ok('every consumed exit-Q read sits on the law commit grid (rung 33)',
            exitQSeries.length > 0 && gridFails === 0
                && exitQSeries.every(([, , , q]) => q >= 0 && q <= 1),
            `gridFails=${gridFails} n=${exitQSeries.length}`)
        // the receipt ties to the census it rides with: the settle-knot fires
        // are chatter landings, a proper subset of consumed reads (sends
        // consume q too — they just never knot). Structural, never seed values.
        ok('exit-Q receipt ties to the settle-knot census (rung 33)',
            eqHop.taxTells > 0 && eqHop.taxTells < eqHop.exitQCount,
            `taxTells=${eqHop.taxTells} consumed=${eqHop.exitQCount} hops=${eqHop.hopLandings}`)
    }

    // #6168 rung 34 — THE KNOT RECEIPT: the fourth player-visible read. Rung 28
    // pinned the settle knot's COUNT (taxTells — a knot is written on every
    // plain chatter landing) but never its VALUE. The knot is the law's
    // retention renormalized, written from the SAME consumed exitQ as the wake
    // and the ring and consumed at the stern stitch (ribbon = KNOT_L · knot).
    // The leg re-checks the FULL renormalization (1−(EMIN+q·(EMAX−EMIN)))/
    // (1−EMIN) from hand-copied constants — algebraically 1−q at today's
    // constants, but the formula is pinned so any move of the law constants
    // moves the tell with it. A drifted floor (the 0.92-era write → 0.4−0.4q)
    // or an inverted read (knot′ = retention) falls off the law. The probe
    // (probe-tidal-knot.mjs) measured 1833/1833 law passes across 12 natural
    // races and 0 passes for all four diseases. The tie leg is the only catcher
    // of a silently dropped receipt: today, dropping the count/push leaves
    // every other pin green. Trick landings never knot — the write sits in the
    // plain branch, and the probe measured 0 trick-chatter landings.
    {
        await page.evaluate(() => { window.__game.reset(11); window.__game.release() })
        await wait(4200) // countdown out
        // #11781: same door check as the rung-33 leg — the context is stated
        // and the gas is proven at the sim's own pad byte before the census
        // is trusted. A swallowed throttle fails here, not three assertions
        // into the next block.
        const knotFull = await page.evaluate(() => {
            const T = window.__tidalTest
            const ctx = T.probe()
            T.press('ArrowUp')
            T.step(60) // 1 s of gas — then read the pad byte the sim consumed
            const gas = T.pad().throttle
            for (let i = 1; i < 120; i++) T.step(60) // 120 s of world time total, synchronous
            T.release('ArrowUp')
            return { hopViz: T.probe().hopViz, screen: ctx.screen, stage: ctx.stage, gas }
        })
        ok('the rung-34 leg opens on a racing bay with its gas through (#11781)',
            knotFull.screen === 'play' && knotFull.gas === 1,
            `screen=${knotFull.screen} stage=${knotFull.stage} gas=${knotFull.gas}`)
        const { knotSeries, knotSeriesCapped, ...knotHop } = knotFull.hopViz
        // hand-copied from sim.js — the leg's own mirror, the tidalcheck §21
        // discipline applied to the presentation's knot write. If the law
        // constants ever move, this hand-copy goes red before the write side
        // (which imports them) can silently follow.
        const EXIT_MIN = 0.80; const EXIT_MAX = 1.00
        const EPS = 1e-12
        const lawKnot = (q) => (1 - (EXIT_MIN + q * (EXIT_MAX - EXIT_MIN))) / (1 - EXIT_MIN)
        const lawFails = knotSeries.filter(([q, k]) => Math.abs(k - lawKnot(q)) > EPS).length
        ok('knot series covers every written knot (rung 34)',
            knotHop.knotCount > 0 && (knotSeriesCapped ? knotSeries.length === 512 : knotSeries.length === knotHop.knotCount),
            `series=${knotSeries.length} written=${knotHop.knotCount} capped=${knotSeriesCapped}`)
        ok('every written knot sits on the retention law (rung 34)',
            knotSeries.length > 0 && lawFails === 0
                && knotSeries.every(([, k]) => k >= 0 && k <= 1),
            `lawFails=${lawFails} n=${knotSeries.length}`)
        // the receipt rides exactly where the tell fires: every taxTells event
        // writes one knot. Structural, never seed values.
        ok('knot receipt ties to the settle-knot tell (rung 34)',
            knotHop.knotCount === knotHop.taxTells && knotHop.taxTells > 0,
            `knotCount=${knotHop.knotCount} taxTells=${knotHop.taxTells}`)
    }

    // #6846 TIME TRIALS — the solo clock attack in the browser. Real keys walk
    // the three-mode picker and start the run; the game's OWN autopilot runs
    // the fixed course; the record book lives in localStorage and the HUD and
    // the finish sheet read it back. The book only ever improves.
    {
        await page.evaluate(() => window.__tidalTest.setMode('attract'))
        await wait(400)
        const ttChip = () => page.evaluate(() => {
            const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('TIME TRIAL'))
            return !!b && b.className.includes('border-yellow-300')
        })
        const raceChip = () => page.evaluate(() => {
            const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'RACE')
            return !!b && b.className.includes('border-yellow-300')
        })
        // #10438: the fourth mode chip — the picker is four wide now.
        const stuntChip = () => page.evaluate(() => {
            const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'STUNT')
            return !!b && b.className.includes('border-yellow-300')
        })
        // real keys: ▼ walks the four-mode cycle backwards, whatever mode the
        // legs above left behind — the cycle must visit TIME TRIAL (#10438:
        // RACE → BAY SERIES → TIME TRIAL → STUNT).
        let chipOn = false
        for (let i = 0; i < 4 && !chipOn; i++) {
            await page.keyboard.press('ArrowDown')
            await wait(200)
            chipOn = await ttChip()
        }
        ok('menu ▼ walks to TIME TRIAL (real key)', chipOn)
        // real key: ▲ steps forward to STUNT — the fourth mode rides the cycle
        await page.keyboard.press('ArrowUp')
        await wait(200)
        ok('menu ▲ steps forward to STUNT', await stuntChip())
        // real key: ▲ again wraps STUNT back to RACE — the picker is a cycle,
        // not a wall (▼ walks backwards, ▲ forwards, both wrap)
        await page.keyboard.press('ArrowUp')
        await wait(200)
        ok('menu ▲ wraps back to RACE', await raceChip())
        // real key: ▼ steps back one stop at a time — STUNT, then the clock
        await page.keyboard.press('ArrowDown')
        await wait(200)
        ok('menu ▼ steps back to STUNT', await stuntChip())
        await page.keyboard.press('ArrowDown')
        await wait(200)
        ok('menu ▼ returns to TIME TRIAL', await ttChip())
        // #6861 item 4: the picker previews the FIXED course — the mode's
        // identity is learning a course that never changes, so the picker
        // shows its gate rhythm before the line. N_GATES dots + the gate-0
        // ring = 11 circles; the preview rides the bay chip.
        const preview = () => page.evaluate(() => {
            const svg = document.querySelector('svg[data-tt-preview]')
            if (!svg) return null
            const lab = document.querySelector('[data-tt-preview-label]')
            return {
                key: svg.getAttribute('data-tt-preview'),
                circles: svg.querySelectorAll('circle').length,
                label: lab ? lab.textContent.trim() : '',
            }
        })
        // #6861 item 5: in TIME TRIALS the chips pick the COURSE, not the bay —
        // land on SUNNY deterministically (the mode walk above may have
        // arrived on either bay's first course).
        await page.evaluate(() => {
            const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'SUNNY')
            if (b) b.click()
        })
        await wait(250)
        let pv = await preview()
        ok('picker: TIME TRIAL previews the fixed course (gate rhythm)',
            !!pv && pv.circles === 11 && /FIXED COURSE 1\/3 · SUNNY · SAME EVERY ATTEMPT/.test(pv.label),
            JSON.stringify(pv))
        // real keys: ◀ ▶ cycle the three courses — ▶ walks SUNNY → STORM →
        // STORM II → SUNNY, and the preview rides the course.
        for (const [want, label] of [
            ['storm', 'FIXED COURSE 2/3 · STORM · SAME EVERY ATTEMPT'],
            ['storm2', 'FIXED COURSE 3/3 · STORM II · SAME EVERY ATTEMPT'],
            ['sunny', 'FIXED COURSE 1/3 · SUNNY · SAME EVERY ATTEMPT'],
        ]) {
            await page.keyboard.press('ArrowRight')
            await wait(250)
            pv = await preview()
            ok(`picker: ▶ cycles the course to ${want}`,
                !!pv && pv.key === want && pv.label === label, JSON.stringify(pv))
        }
        const courseKey = await page.evaluate(() => window.__tidalTest.ttCourse())
        const courseSeed = TT_COURSES.find((c) => c.key === courseKey).seed
        await page.evaluate((k) => localStorage.removeItem(`tidalrush.tt.${k}`), courseKey)
        // real key: start — solo field on the course's FIXED seed
        await page.keyboard.press('Space')
        await wait(600)
        const started = await page.evaluate(() => window.__tidalTest.probe())
        ok('TIME TRIAL starts solo on the course\'s fixed seed',
            started.screen === 'play' && started.field === 1 && started.seed === courseSeed,
            `field=${started.field} seed=${started.seed} want=${courseSeed} course=${courseKey}`)
        const bestChip = () => page.evaluate(() => {
            const el = [...document.querySelectorAll('div')].find((d) => /^BEST /.test(d.textContent.trim()))
            return el ? el.textContent.trim() : ''
        })
        ok('HUD: the rank chip is the BEST chip on a fresh book', (await bestChip()) === 'BEST —', `hud="${await bestChip()}"`)
        // run 1: autopilot takes the clock — the line writes the book
        await page.evaluate(() => {
            for (let i = 0; i < 80 && !window.__tidalTest.probe().done; i++) window.__tidalTest.autoDrive(2000)
        })
        await wait(400)
        const rec1 = await page.evaluate((k) => Number(localStorage.getItem(`tidalrush.tt.${k}`)), courseKey)
        const sheet1 = await page.evaluate(() => document.body.textContent)
        ok('run 1 records: the line writes the course\'s best', Number.isFinite(rec1) && rec1 > 0, `rec=${rec1}`)
        ok('run 1 sheet: the course name rides the line',
            sheet1.includes('SUNNY · FIXED COURSE · 3 LAPS') && sheet1.includes('NEW RECORD'), '')
        // run 2: the book is open — the BEST chip carries the record, and the
        // book never regresses (a slower run leaves the record standing).
        await page.keyboard.press('Space')
        await wait(600)
        ok('run 2 HUD: the BEST chip carries the record', /^BEST \d/.test(await bestChip()), `hud="${await bestChip()}"`)
        await page.evaluate(() => {
            for (let i = 0; i < 80 && !window.__tidalTest.probe().done; i++) window.__tidalTest.autoDrive(2000)
        })
        await wait(400)
        const rec2 = await page.evaluate((k) => Number(localStorage.getItem(`tidalrush.tt.${k}`)), courseKey)
        const sheet2 = await page.evaluate(() => document.body.textContent)
        ok('run 2: the book only ever improves', Number.isFinite(rec2) && rec2 <= rec1, `rec2=${rec2} rec1=${rec1}`)
        ok('run 2 sheet: the clock answers — NEW RECORD or the BEST delta',
            sheet2.includes('NEW RECORD') || sheet2.includes('BEST '), '')
        // #6861 item 9: the DNF leg — a run abandoned before the line writes the
        // book NOTHING and shows no record sheet. The book-only-improves law had
        // the run-2 leg; this is its DNF sibling. The voice side (the sting rides
        // the record guard) is pinned in tidalcheck.
        const bookBefore = await page.evaluate((k) => localStorage.getItem(`tidalrush.tt.${k}`), courseKey)
        await page.keyboard.press('Space')
        await wait(600)
        // under way, nowhere near the line — a few seconds of autopilot on a
        // ~minute course; the leg is only a DNF if the run truly has not finished
        await page.evaluate(() => window.__tidalTest.autoDrive(600))
        const mid = await page.evaluate(() => window.__tidalTest.probe())
        ok('DNF: the run was under way and had not reached the line',
            mid.screen === 'play' && !mid.done, `screen=${mid.screen} done=${mid.done}`)
        // abandon: the rider leaves — the run never crosses, the book never hears
        await page.evaluate(() => window.__tidalTest.setMode('attract'))
        await wait(500)
        const bookAfter = await page.evaluate((k) => localStorage.getItem(`tidalrush.tt.${k}`), courseKey)
        const sheet3 = await page.evaluate(() => document.body.textContent)
        ok('DNF: an abandoned run writes the book nothing', bookAfter === bookBefore,
            `before=${bookBefore} after=${bookAfter}`)
        ok('DNF: no record sheet for a run that never reached the line',
            !sheet3.includes('NEW RECORD'), '')
        // #6861 item 5: the third course — STORM II, the measured winner of the
        // rung-39 sweep (seed 0x74740017, storm bay). The mode persists through
        // the DNF abandon, so the course chips are still up: pick STORM II,
        // race it, and the book gains its third column.
        await page.evaluate(() => {
            const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'STORM II')
            if (b) b.click()
        })
        await wait(250)
        pv = await preview()
        ok('picker: the STORM II chip carries its own preview',
            !!pv && pv.key === 'storm2' && /FIXED COURSE 3\/3 · STORM II · SAME EVERY ATTEMPT/.test(pv.label),
            JSON.stringify(pv))
        await page.keyboard.press('Space')
        await wait(600)
        const started2 = await page.evaluate(() => window.__tidalTest.probe())
        const key2 = await page.evaluate(() => window.__tidalTest.ttCourse())
        ok('STORM II starts solo on its measured seed',
            started2.screen === 'play' && started2.field === 1 && started2.seed === 0x74740017 && key2 === 'storm2',
            `field=${started2.field} seed=${started2.seed} course=${key2}`)
        await page.evaluate(() => {
            for (let i = 0; i < 80 && !window.__tidalTest.probe().done; i++) window.__tidalTest.autoDrive(2000)
        })
        await wait(400)
        const rec3 = await page.evaluate(() => Number(localStorage.getItem('tidalrush.tt.storm2')))
        const sheet4 = await page.evaluate(() => document.body.textContent)
        ok('STORM II records: the third column writes', Number.isFinite(rec3) && rec3 > 0, `rec=${rec3}`)
        ok('STORM II sheet: the course name rides the line',
            sheet4.includes('STORM II · FIXED COURSE · 3 LAPS'), '')
    }

    if (process.env.SHOTS) {
        await page.evaluate(() => window.__tidalTest.setMode('attract'))
        await wait(700)
        await page.screenshot({ path: 'shots/tidal-r3-attract.png' })
    }
    console.log(out.join('\n'))
    console.log(out.every((l) => l.startsWith('PASS')) ? 'DRIVE GREEN' : 'DRIVE RED')
    process.exitCode = out.every((l) => l.startsWith('PASS')) ? 0 : 1
} finally {
    await browser.close()
}
