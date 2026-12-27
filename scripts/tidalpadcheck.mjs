// tidalpadcheck — #6777: the DEFAULT touch pad must reach the sim.
//
// The registry declares method 'stick' (#420), so VirtualControls writes THE
// one pad (holder) — but readPad used to read only keys + padState, and the
// game never read the holder: measured on a phone viewport with real CDP
// touch, stick-up 2.5 s moved the hull 0.8 m of swell drift while ArrowUp
// covered 9.8 m at 6.7 m/s. The whole default touch pad was a knob with no
// wire (only the 'full' pad type worked — its stick writes padState).
//
// This check drives the default pad with real touch events (CDP, two
// pointers at once where the game needs two) and proves, through the sim:
//   1. stick-up  = throttle  (speed + distance the hull actually covers)
//   2. stick-left = steer    (heading actually turns)
//   3. stick-up + BRAKE button = the HANDSTAND commit bytes — brake AND
//      throttle > 0.5 in the same sample (the frozen sim law #3276/#3281:
//      that pair, airborne, is the +150/0.4 s handstand; tidaldrive proves
//      the law on keys, this proves the touch path into it)
//   4. SPIN / BOOST buttons land on the pad the sim reads (held.a / held.b),
//      each release clears its field, and SPIN leaves b alone — BOOST runs
//      FIRST on a fresh pad: the old A-then-B order proved the #9780 release
//      latch (fieldOf mapped null to 'b'), not the button
//   5. the BRAKE button alone lands brake (its own rail — #2324)
//   6. airborne, a deliberate mid-size diagonal throw (raw |steer| 0.639 —
//      BELOW the sim's 0.7 air-lock) still LOCKS the barrel roll: game-side
//      capture shaping floors it at 0.75 (#6792 item 2; keys always delivered
//      ±1, the analog touch throw could not). Pre-fix this leg FAILS — it is
//      the regression signal.
//   7. the SAME throw on water stays RAW (< 0.7) — capture is airborne-only
//   8. the storm lock, end-to-end on touch (#6907 item 3): a rival hull is
//      placed astern (the grindRun geometry tidalcheck forces at sim level),
//      the stick is held on the gas with real CDP touch, and the contact
//      economy must READ through the #6777 wire — bumpLaw fires with the hero
//      attributed, the episode ledger fills to BUMP_EP_SINK, and the capped
//      voice (item 1's wiring) lands on the pad-driven sim. Item 2's HUD tell
//      rides the same leg: the pop line must NAME both economy states
//      (RAMMED — TOLL PAID on the paying flip, SHOVED — NO DAMAGE on the
//      spent-budget flip), recorded by a MutationObserver so no poll gap can
//      miss a flip.
// Advisory lane tool (#6777). Needs `npm run dev`; DEV_PORT selects the port.
import { openGame, launch } from './lib/harness.mjs'

const BASE = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames`
const browser = await launch()
const out = []
const ok = (n, c, x = '') => { out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
try {
    const page = await openGame(browser, {
        url: `${BASE}/tidal-rush?lite=1`, hook: '__tidalTest', touch: true,
        viewport: { width: 420, height: 800 },
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.waitForFunction('window.__game', { timeout: 20000 })
    ok('boots clean', errors.length === 0, errors.join(';'))

    // the default controller type for a method 'stick' game IS the fixed
    // stick — no ?padtype override: this leg is about the DEFAULT pad
    const cdp = await page.context().newCDPSession(page)
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts })
    const centerOf = async (sel) => {
        try {
            const b = await page.locator(sel).first().boundingBox({ timeout: 4000 })
            return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null
        } catch { return null }
    }

    // real tap starts the race (CDP touch, as the probe proved; the pad only
    // renders once the screen is 'play' — visible={play && !paused})
    await touch('touchStart', [{ x: 210, y: 300, id: 9 }])
    await touch('touchEnd', [])
    await page.waitForFunction(() => window.__tidalTest.probe().screen === 'play', { timeout: 5000 })
    await wait(4200) // countdown + settle

    const stick = await centerOf('[data-vc="fixedstick"]')
    const brakeBtn = await centerOf('[data-vc="c"]')
    const aBtn = await centerOf('[data-vc="a"]')
    const bBtn = await centerOf('[data-vc="b"]')
    ok('default pad draws stick + HOP/BOOST + BRAKE rail',
        !!(stick && brakeBtn && aBtn && bBtn),
        `stick=${!!stick} brake=${!!brakeBtn} a=${!!aBtn} b=${!!bBtn}`)

    // hooks are defensive: a missing hook is a FAIL line, not a crashed run
    const pad = async () => { try { return await page.evaluate(() => window.__tidalTest.pad()) } catch { return null } }
    const craft = async () => { try { return await page.evaluate(() => window.__tidalTest.craft()) } catch { return null } }

    const legs = ['stick-up drives the sim (throttle)',
        'stick-up + BRAKE = the handstand commit bytes (brake ∧ throttle > 0.5)',
        'stick-left steers (heading turns)',
        'A (HOP) button lands on pad.a', 'BOOST button lands on pad.b (fresh, first touch)',
        'BOOST release clears pad.b', 'A (HOP) release clears pad.a and leaves pad.b alone (no latch)',
        'BRAKE rail lands brake',
        'airborne diagonal throw locks the roll (capture shaping)',
        'water steer stays raw (capture is airborne-only)',
        'storm lock driven end-to-end on touch (contact economy reads)']
    if (!stick || !brakeBtn || !aBtn || !bBtn) {
        for (const n of legs) ok(n, false, 'pad element missing — the wire is not there')
    } else {
        // --- 1. stick-up = throttle ------------------------------------------------
        const base = await craft()
        await touch('touchStart', [{ x: stick.x, y: stick.y, id: 1 }])
        await wait(120)
        await touch('touchMove', [{ x: stick.x, y: stick.y - 40, id: 1 }])
        await wait(2500)
        const gas = await craft()
        const pGas = await pad()
        ok('stick-up drives the sim (throttle)',
            !!gas && !!pGas && gas.speed > 4 && pGas.throttle > 0.5,
            gas && pGas ? `speed ${base.speed.toFixed(2)}→${gas.speed.toFixed(2)} m/s, dx ${(gas.x - base.x).toFixed(2)} m, pad.throttle=${pGas.throttle.toFixed(2)}` : 'hook missing')

        // --- 3 (held while the stick is still on the gas): the handstand commit ---
        // two pointers at once — the stick's sectors are exclusive, so brake AND
        // gas can only coexist with a second held code (the #2324 rail)
        await touch('touchStart', [{ x: stick.x, y: stick.y - 40, id: 1 }, { x: brakeBtn.x, y: brakeBtn.y, id: 2 }])
        await wait(350)
        const commit = await pad()
        ok('stick-up + BRAKE = the handstand commit bytes (brake ∧ throttle > 0.5)',
            !!commit && commit.brake === true && commit.throttle > 0.5,
            commit ? `brake=${commit.brake} throttle=${commit.throttle.toFixed(2)}` : 'hook missing')
        await touch('touchEnd', [{ x: stick.x, y: stick.y - 40, id: 1 }]) // release BRAKE only
        await touch('touchEnd', []) // release the stick

        // --- 2. stick-left = steer --------------------------------------------------
        await wait(600)
        const h0 = (await craft()).heading
        await touch('touchStart', [{ x: stick.x, y: stick.y, id: 1 }])
        await wait(120)
        await touch('touchMove', [{ x: stick.x - 40, y: stick.y, id: 1 }])
        await wait(2000)
        const turned = await craft()
        await touch('touchEnd', [])
        ok('stick-left steers (heading turns)', Math.abs(turned.heading - h0) > 0.15,
            `heading ${h0.toFixed(2)}→${turned.heading.toFixed(2)} rad`)

        // --- 4. SPIN / BOOST buttons land on the pad the sim reads ------------------
        // #9780 scout: the old order (A first, then B) PROVED THE LATCH, NOT THE
        // BUTTON — setActCode's fieldOf mapped null to 'b', so every release
        // pressed B: A's touchEnd left held.b=true, and the B touch (whose own
        // press was skipped, pf===nf) read the stale latch. A player tapping
        // BOOST first saw a dead button; a player tapping SPIN got sprint
        // latched on forever. The legs below run BOOST FIRST on a fresh pad and
        // gate the release, then prove SPIN leaves b alone.
        await touch('touchStart', [{ x: bBtn.x, y: bBtn.y, id: 1 }])
        await wait(250)
        const pB = await pad()
        await touch('touchEnd', [])
        await wait(150)
        const pBAfter = await pad()
        ok('BOOST button lands on pad.b (fresh, first touch)', !!pB && pB.b === true, pB ? `b=${pB.b}` : 'hook missing')
        ok('BOOST release clears pad.b', !!pBAfter && pBAfter.b === false, pBAfter ? `b=${pBAfter.b}` : 'hook missing')
        await touch('touchStart', [{ x: aBtn.x, y: aBtn.y, id: 1 }])
        await wait(250)
        const pA = await pad()
        await touch('touchEnd', [])
        await wait(150)
        const pAAfter = await pad()
        ok('A (HOP) button lands on pad.a', !!pA && pA.a === true, pA ? `a=${pA.a}` : 'hook missing')
        ok('A (HOP) release clears pad.a and leaves pad.b alone (no latch)',
            !!pAAfter && pAAfter.a === false && pAAfter.b === false,
            pAAfter ? `a=${pAAfter.a} b=${pAAfter.b}` : 'hook missing')

        // --- 5. the BRAKE rail alone (its own #2324 contract) -----------------------
        await touch('touchStart', [{ x: brakeBtn.x, y: brakeBtn.y, id: 1 }])
        await wait(250)
        const pC = await pad()
        await touch('touchEnd', [])
        ok('BRAKE rail lands brake', !!pC && pC.brake === true, pC ? `brake=${pC.brake}` : 'hook missing')

        // --- 6. airborne capture: a deliberate diagonal throw locks the roll -------
        // #6792 item 2. Keys deliver ±1 (full capture, every tick); an analog
        // throw only crosses the sim's 0.7 air-lock past 41.2 px of the 56 px
        // travel — a mid-size 36 px diagonal (raw |steer| 0.639) never locked,
        // and game-side shapeAirSteer now floors a deliberate airborne push at
        // 0.75. Pre-fix this leg FAILS. Full-throttle warm-up straight up, then
        // poll airborne + steer ATOMICALLY in one evaluate; the instant the hull
        // flies, roll the SAME finger to the diagonal and hold it there.
        let airLocked = false
        let airSamples = 0
        let flightSeen = false
        let lastSteer = null
        await touch('touchStart', [{ x: stick.x, y: stick.y - 56, id: 1 }])
        const t6 = Date.now()
        while (Date.now() - t6 < 30000) {
            const s = await page.evaluate(() => {
                const t = window.__tidalTest
                return { air: !!t.craft().airborne, steer: t.pad().steer }
            })
            lastSteer = s.steer
            if (s.air) {
                if (!flightSeen) {
                    flightSeen = true
                    await touch('touchMove', [{ x: stick.x + 36, y: stick.y - 40, id: 1 }])
                }
                airSamples++
                if (Math.abs(s.steer) > 0.7) { airLocked = true; break }
            }
            await wait(35)
        }
        await touch('touchEnd', [])
        ok('airborne diagonal throw locks the roll (capture shaping)',
            airLocked,
            flightSeen
                ? `locked=${airLocked}, ${airSamples} air samples, last |steer| ${lastSteer == null ? 'n/a' : Math.abs(lastSteer).toFixed(3)} (raw ≈ 0.639 at this throw, floor 0.75)`
                : 'no flight in 30 s — the warm-up never found a kicker')

        // --- 6b. the A face wears the situation verb (#11684 scout r26) -------------
        // The water verb was invisible on every touch surface: the registry's
        // static aLabel read SPIN while the face's resting verb is HOP, and the
        // air verb only existed in the controls prose. The padVerbs store
        // (#8296) now carries the swap, edge-deduped in the game's frame loop.
        // The sim side of the press rides the hook (the trusted wire for pad.a
        // is §4's); this leg pins the FACE: HOP at rest, SPIN in the air, HOP
        // again on landing.
        const faceLeg = await page.evaluate(async () => {
            const t = window.__tidalTest
            const txt = () => (document.querySelector('[data-vc="a"]')?.textContent || '').trim()
            const air = () => !!window.__tidalTest.craft().airborne
            // settle onto water first: §6's loop breaks the instant the roll
            // locks, which is mid-flight — the rest read needs a grounded hull
            const tS = Date.now()
            while (Date.now() - tS < 4000 && air()) await new Promise((r) => setTimeout(r, 60))
            await new Promise((r) => setTimeout(r, 300)) // the face clears on the landing frame
            const rest = txt()
            // Build way on before the hop: §6 leaves the hull in whatever state
            // the throw ended in — sometimes bank-pinned at ~4 m/s, where a hop
            // barely leaves the water and the air word never shows. Throttle 3 s
            // first; at speed the hull flies on kickers and chop by itself.
            t.press('ArrowUp')
            await new Promise((r) => setTimeout(r, 3000))
            // Hop; poll the face for the air word. Retry the press up to 3×:
            // one hop that fizzles must not fail the law.
            let spin = false
            let attempts = 0
            for (; attempts < 3 && !spin; attempts++) {
                t.press('Space')
                const t0 = Date.now()
                while (Date.now() - t0 < 2500) {
                    await new Promise((r) => setTimeout(r, 40))
                    if (txt().includes('SPIN')) { spin = true; break }
                }
                t.release('Space')
                if (!spin) {
                    const tW = Date.now()
                    while (Date.now() - tW < 2500 && air()) await new Promise((r) => setTimeout(r, 60))
                }
            }
            t.release('ArrowUp')
            let back = false
            const t1 = Date.now()
            while (Date.now() - t1 < 4000) {
                await new Promise((r) => setTimeout(r, 50))
                if (txt().includes('HOP')) { back = true; break }
            }
            return { rest, spin, back, attempts }
        })
        ok('the A face reads HOP at rest on the water', faceLeg.rest.includes('HOP'), `face="${faceLeg.rest}"`)
        ok('the A face swaps to SPIN in the air and back to HOP on landing',
            faceLeg.spin && faceLeg.back, `spin=${faceLeg.spin} back=${faceLeg.back} hops=${faceLeg.attempts}`)

        // --- 7. water stays raw -----------------------------------------------------
        // The SAME diagonal throw, but only samples while the hull is ON the
        // water count: capture shaping is airborne-gated, so water steer must
        // stay the raw 0.639-class value (< 0.7). A shaped water steer is a bug.
        // #6168: the sample's `steer` was computed at the LAST TICK through the
        // gate `craft().airborne` AS OF THAT TICK, while `air` here is read NOW
        // — a hull that lands between tick and sample leaks one shaped (0.75 =
        // CAPTURE_FLOOR) steer into the water count. Count only a hull grounded
        // for ≥120 ms straight: the consumed tick then sat inside the grounded
        // window (no hop/kicker air lasts <35 ms, let alone 120).
        let waterSeen = 0
        let waterMax = 0
        let groundedFor = 0
        let lastAt = Date.now()
        await touch('touchStart', [{ x: stick.x, y: stick.y - 56, id: 1 }])
        await wait(150)
        await touch('touchMove', [{ x: stick.x + 36, y: stick.y - 40, id: 1 }])
        const t7 = Date.now()
        while (Date.now() - t7 < 8000 && waterSeen < 8) {
            const s = await page.evaluate(() => {
                const t = window.__tidalTest
                return { air: !!t.craft().airborne, steer: t.pad().steer }
            })
            const now = Date.now()
            groundedFor = s.air ? 0 : groundedFor + (now - lastAt)
            lastAt = now
            if (!s.air && groundedFor >= 120) {
                waterSeen++
                waterMax = Math.max(waterMax, Math.abs(s.steer))
            }
            await wait(35)
        }
        await touch('touchEnd', [])
        ok('water steer stays raw (capture is airborne-only)',
            waterSeen > 0 && waterMax < 0.7,
            waterSeen ? `max |steer| on water ${waterMax.toFixed(3)} over ${waterSeen} samples` : 'no water sample in 8 s')

        // --- 8. the storm lock, end-to-end on touch (#6907 item 3) --------------
        // Nobody had driven a contact lock with the real pad. SETUP: a rival hull
        // goes 2.0 m astern of the hero — inside the 2.4 m BUMP_R bubble, faster
        // (the rammer; the hero is the hull being absorbed) — the same geometry
        // tidalcheck's sim-level grindRun forces; the place hook is instrumentation,
        // the pad is the proof. DRIVE: the stick held on the gas, real CDP touch.
        // READ: the DEV contact hook — the law must fire through the touch-driven
        // sim (bumpLaw with the hero attributed), the hero-rival episode ledger
        // (key 1) must fill to BUMP_EP_SINK, and the capped voice must land. The
        // rival's autopilot steers its own gate line and drifts off, so the leg
        // RE-ARMS the placement when contact lapses (capped at 6 — it fails loudly
        // rather than re-arming forever).
        const CAP = 1.5 // BUMP_EP_SINK — one episode's sink budget, m/s
        let lawHits = 0, cappedHits = 0, ledgerPeak = 0, throttleSamples = 0, rearms = 0
        let lastN = (await page.evaluate(() => window.__tidalTest.contact().n)) || 0
        let lastHit = Date.now()
        // #6907 item 2: record every bump tell the HUD pop writes (the game
        // overwrites the pop channel with gate/trick lines, so polling would
        // race it — the observer sees every mutation, in order).
        await page.evaluate(() => {
            const el = document.querySelector('[data-hud="pop"]')
            window.__bumpPops = []
            if (!el) return
            new MutationObserver(() => {
                const t = el.textContent
                if (t === 'RAMMED — TOLL PAID' || t === 'SHOVED — NO DAMAGE') window.__bumpPops.push(t)
            }).observe(el, { childList: true, characterData: true, subtree: true })
        })
        const arm = () => page.evaluate(() => {
            const T = window.__tidalTest
            const h = T.craft()
            // rival astern on the hero's heading (forward = sin/cos of heading),
            // 2.0 m back — inside the bubble, closing at 2 m/s like grindRun
            T.place([
                { id: 0, speed: 8 },
                { id: 1, x: h.x - 2.0 * Math.sin(h.heading), z: h.z - 2.0 * Math.cos(h.heading), heading: h.heading, speed: 10 },
            ])
        })
        await arm()
        rearms++
        await touch('touchStart', [{ x: stick.x, y: stick.y - 40, id: 1 }])
        const t8 = Date.now()
        // #11684 scout r26: the loop's old exit (sim counters only) raced the
        // #11652 callout queue — the ledger can hit CAP while RAMMED still
        // owns the pop channel, and SHOVED — NO DAMAGE speaks only when the
        // queue drains to it, after touchEnd had already stopped the economy.
        // The leg's law is that the HUD NAMES both states, so the drive holds
        // until both tells have been recorded, sim counters and queue alike.
        let sawPaid = false, sawFree = false
        while (Date.now() - t8 < 30000 && (lawHits === 0 || cappedHits === 0 || ledgerPeak < CAP - 1e-6 || !sawPaid || !sawFree)) {
            await wait(120)
            const s = await page.evaluate((prevN) => {
                const T = window.__tidalTest
                const ct = T.contact()
                const pops = window.__bumpPops || []
                return {
                    fresh: ct.log.slice(-(ct.n - prevN)), // rolling buffer: only what is new since the last poll
                    heroLedger: ct.ledger[1] || 0,        // the hero-rival pair's episode budget
                    throttle: T.pad().throttle,
                    paid: pops.includes('RAMMED — TOLL PAID'),
                    free: pops.includes('SHOVED — NO DAMAGE'),
                }
            }, lastN)
            lastN += s.fresh.length
            ledgerPeak = Math.max(ledgerPeak, s.heroLedger)
            sawPaid = sawPaid || s.paid
            sawFree = sawFree || s.free
            if (s.throttle > 0.5) throttleSamples++
            for (const e of s.fresh) {
                if (e.type === 'bumpLaw' && (e.sinkId === 0 || e.tollId === 0)) { lawHits++; lastHit = Date.now() }
                if (e.type === 'bump' && e.id === 0 && e.capped === true) cappedHits++
            }
            if (Date.now() - lastHit > 1600 && rearms < 6 && (lawHits === 0 || cappedHits === 0 || ledgerPeak < CAP - 1e-6 || !sawPaid || !sawFree)) {
                await arm() // contact lapsed (the rival's line drifted) — re-arm behind the hero and keep driving
                rearms++
                lastHit = Date.now()
            }
        }
        await touch('touchEnd', [])
        const bumpPops = await page.evaluate(() => window.__bumpPops || [])
        ok('storm lock driven end-to-end on touch (contact economy reads)',
            lawHits > 0 && cappedHits > 0 && ledgerPeak >= CAP - 1e-6 && throttleSamples > 0 && sawPaid && sawFree,
            `lawHits=${lawHits} hero-attributed, capped voices=${cappedHits}, hero-rival ledger peak=${ledgerPeak.toFixed(3)}/${CAP} m/s, touch throttle samples=${throttleSamples}, re-arms=${rearms}, HUD tells=${bumpPops.length} (paid=${sawPaid} free=${sawFree})`)
    }

    ok('no page errors through the run', errors.length === 0, errors.join(';'))
} finally {
    await browser.close()
}
console.log(out.join('\n'))
console.log(out.every((l) => l.startsWith('PASS')) ? 'PADCHECK GREEN' : 'PADCHECK RED')
process.exitCode = out.every((l) => l.startsWith('PASS')) ? 0 : 1