// pitfallcheck — the jungle can finally be WON (#4894).
//
// PITFALL shipped without an ending: `gameOver` could only ever mean the clock
// hit zero or the last life went out. This gate proves the escape endings the
// 1982 original scored at the canopy ladder:
//
//   * screen 0 is the way home — plain ground, a cream ladder at the left edge,
//     a dark opening punched in the canopy above it (pixel-proven, not asserted);
//   * climbing to the canopy ENDS the run escaped, and the bonus is the law:
//     0–9 treasures → no bonus, exactly 10 → +10,000, 31 → +10,000,
//     all 32 → +20,000;
//   * the ladder cannot be reached by jumping (apex check), climbing it mid-run
//     can be broken off sideways or downward without escaping, and the
//     attract-mode AI can never escape (it pins Up false — a self-winning
//     demo is a broken demo);
//   * a keypress after the win restarts a clean run, and the state hash is
//     honest: same script twice → same hash.
//
// `--mutate` re-plants eight load-bearing lies (tiers swapped, 10-threshold
// moved, escape disabled, and the four river laws — sunk mount, swim-not-
// cave, width-coupled gangs, mercy; #4915/#4921); each MUST turn this file
// red. Commit before running mutants (plant() rewrites tracked files —
// mutateguard, #2047).
//
//   npm run dev            (slot port; DEV_PORT is read)
//   npm run pitfallcheck
//   npm run pitfallcheck -- --mutate

import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { launch, requireDevServer, Report, opt } from './lib/harness.mjs'
import { plant, pull } from './lib/mutateguard.mjs'

const ARGV = process.argv.slice(2)
const GAME_URL = opt(ARGV, '--url', `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/pitfall`)
const GAME_FILE = 'src/games/Pitfall/index.jsx'
const RIVER_FILE = 'src/games/Pitfall/river.js'

const sleep = (ms) => new Promise(res => setTimeout(res, ms))
await requireDevServer(GAME_URL)
const browser = await launch()
const r = new Report('pitfallcheck')
const errors = []
const page = await browser.newPage()
page.on('pageerror', (e) => errors.push(String(e.message || e)))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await page.goto(GAME_URL, { waitUntil: 'networkidle' })

// wait for the contract to expose itself
let up = false
for (let i = 0; i < 100 && !up; i++) {
    try { up = await page.evaluate(() => window.__game?.meta?.id === 'pitfall') } catch { /* booting */ }
    if (!up) await sleep(100)
}
r.check('boots: contract __game.meta.id === pitfall', up)
r.check('page errors: none', errors.length === 0, errors.slice(0, 3).join(' | '))

const S = () => page.evaluate(() => window.__game.state())

// drive helper: walk to the ladder and climb until done or guard ticks run out
const climbToTop = (guard = 500) => page.evaluate(async (g) => {
    const g1 = window.__game
    let s = g1.state()
    let n = 0
    while (s.x > 42 && n < 40 && !s.done) { g1.step({ left: true }); s = g1.state(); n++ }
    while (!s.done && n < g) { g1.step({ up: true }); s = g1.state(); n++ }
    return s
}, guard)

const escapeWith = async (nTreasures) => {
    await page.evaluate((n) => {
        window.__game.reset(0)
        if (n > 0) window.__pitfallTest.collect(n)
    }, nTreasures)
    return climbToTop()
}

// ------------------------------------------------------------------- rules ----
r.check('screen 0 is plain ground (the way home is not a trap)', (await S()).room === 'ground' || (await page.evaluate(() => window.__game.reset(0).room)) === 'ground')

{ // up-key at the start (x=50, outside the ladder zone) must grab nothing
    const s0 = await page.evaluate(() => window.__game.reset(0))
    const s = await page.evaluate(() => { for (let i = 0; i < 40; i++) window.__game.step({ up: true }); return window.__game.state() })
    r.check('no accidental escape: Up at spawn climbs nothing', !s.escaped && !s.done && s.pstate !== 'climb', `pstate=${s.pstate} x=${s.x}`)
    r.check('reset is clean (score 2000, lives 3, screen 0, tick 0)', s0.tick === 0 && s0.score === 2000 && s0.lives === 3 && s0.screen === 0 && !s0.done)
}

{ // the ladder is DRAWN — cream rungs on screen 0, dark canopy hole above.
    // The canvas letterboxes the 800x600 world at scale*0.9 with trans offsets
    // (draw()'s own math) — reproduce it exactly, then sample a rung (24px of
    // world width survives device scaling) and the hole's centre well inside
    // the content box, so letterbox black can never answer for either.
    await page.evaluate(() => window.__game.reset(0))
    await sleep(120)
    const px = await page.evaluate(() => {
        const c = document.querySelector('canvas')
        const g = c.getContext('2d')
        const dpr = window.devicePixelRatio || 1
        const sc = Math.min(c.width / dpr / 800, c.height / dpr / 600) * 0.9
        const tx = (c.width / dpr - 800 * sc) / 2
        const ty = (c.height / dpr - 600 * sc) / 2
        const at = (wx, wy) => {
            const x = Math.round((tx + wx * sc) * dpr)
            const y = Math.round((ty + wy * sc) * dpr)
            const p = g.getImageData(x, y, 2, 2).data
            return [p[0], p[1], p[2]]
        }
        return { rung: at(30, 269), hole: at(30, 135), ground: at(60, 420) }
    })
    const near = (c, t) => Math.abs(c[0] - t[0]) <= 16 && Math.abs(c[1] - t[1]) <= 16 && Math.abs(c[2] - t[2]) <= 16
    r.check('the WAY OUT ladder paints cream rungs on screen 0', near(px.rung, [0xEC, 0xEC, 0xEC]), JSON.stringify(px.rung))
    r.check('a dark opening sits above the ladder top, in content not letterbox', near(px.hole, [0, 0, 0]) && px.ground[0] + px.ground[1] + px.ground[2] > 90, JSON.stringify(px))
}

{ // escape with nothing: ends the run, no bonus (a finish, not a win-tier)
    const s = await escapeWith(0)
    r.check('climb to canopy ends the run escaped', s.done && s.escaped, `done=${s.done} escaped=${s.escaped}`)
    r.check('0 treasures → no bonus', s.bonus === 0 && s.score === 2000, `bonus=${s.bonus} score=${s.score}`)
    r.check('0 treasures escapes the tier below ten (9 → no bonus)', (await escapeWith(9)).bonus === 0)
    r.check('exactly 10 → +10,000', await (async () => { const s = await escapeWith(10); return s.bonus === 10000 && s.score === 12000 })())
    r.check('31 treasures → still the 10k tier', (await escapeWith(31)).bonus === 10000)
    const sAll = await escapeWith(32)
    r.check('ALL 32 → +20,000', sAll.bonus === 20000 && sAll.score === 22000, `bonus=${sAll.bonus} score=${sAll.score}`)
}

{ // climbing is breakable: sideways step-off at mid-height must not escape
    await page.evaluate(() => window.__game.reset(0))
    const s = await page.evaluate(() => {
        const g = window.__game
        let st = g.state()
        let n = 0
        while (st.x > 42 && n < 40) { g.step({ left: true }); st = g.state(); n++ }
        for (let i = 0; i < 30; i++) g.step({ up: true }) // ~60px up the ladder
        g.step({ right: true })
        return g.state()
    })
    r.check('step-off sideways mid-climb leaves the ladder, run continues', s.pstate === 'jump' && !s.escaped && !s.done, `pstate=${s.pstate}`)
}

{ // Down at the foot grabs and immediately steps off — no fall, no escape
    const s = await page.evaluate(() => {
        window.__game.reset(0)
        for (let i = 0; i < 6; i++) window.__game.step({ down: true })
        return window.__game.state()
    })
    r.check('Down at the ladder foot grabs and steps off (bottom IS the ground)', s.pstate === 'idle' && !s.done && !s.escaped, `pstate=${s.pstate}`)
}

{ // the canopy is out of jump-reach: no accidental escapes via the top
    const apex = await page.evaluate(() => {
        window.__game.reset(0)
        let minY = 999
        for (let i = 0; i < 40; i++) { window.__game.step({ a: i < 2 }); const y = window.__game.state().y; if (y < minY) minY = y }
        return minY
    })
    r.check('jump apex stays below the canopy rung (y > 140)', apex > 140, `apex y=${apex}`)
}

{ // attract mode can never win: fresh page, contract up-steps must climb nothing
    const page2 = await browser.newPage()
    await page2.goto(GAME_URL, { waitUntil: 'networkidle' })
    let up2 = false
    for (let i = 0; i < 100 && !up2; i++) {
        try { up2 = await page2.evaluate(() => !!window.__game) } catch { /* booting */ }
        if (!up2) await sleep(100)
    }
    const s2 = await page2.evaluate(() => { for (let i = 0; i < 200; i++) window.__game.step({ up: true }); return window.__game.state() })
    r.check('attract mode cannot escape (self-winning demo is a broken demo)', up2 && !s2.escaped && !s2.done, `done=${s2.done}`)
    await page2.close()
}

{ // real keypress after the win restarts a clean run (human path, real event)
    await escapeWith(10)
    await page.keyboard.press('Enter')
    await sleep(50)
    const s = await S()
    r.check('keypress after ESCAPED! restarts clean (score 2000, tick 0, not escaped)', s.tick === 0 && s.score === 2000 && !s.done && !s.escaped && s.treasures === 0, JSON.stringify({ t: s.tick, sc: s.score, d: s.done, e: s.escaped }))
}

{ // determinism: same script twice → same hash (the fixed jungle promises this)
    const script = []
    for (let i = 0; i < 240; i++) {
        const p = i % 72
        script.push({ left: p < 5, up: p >= 8 && p < 38, down: p >= 38 && p < 68, right: p >= 68, a: p % 24 === 4 })
    }
    const runOnce = () => page.evaluate((sc) => {
        window.__game.reset(0)
        for (const pad of sc) window.__game.step(pad)
        return window.__game.state()
    }, script)
    const a = await runOnce()
    const b = await runOnce()
    r.check('same script twice → same tick and hash', a.tick === b.tick && a.hash === b.hash, `${a.tick} vs ${b.tick}`)
    r.check('the smoke script itself stays win-free and death-free (ticks flow, lives 3)', a.lives === 3 && !a.done)
}

{ // ------------------------------------------------ the river (#4915/#4921) ----
    // The timed swim, in real contract ticks: entering the croc scene is
    // water, not a cave fall; surfaced backs ride, the sink warns, submersion
    // takes the rider; the banks release you. Screens 1–2 are pinned away with
    // the DEV warp — these legs test the crossing law itself. #4921 removed
    // the uniform pool: every croc screen hashes its own width (160–320) and
    // gang (1–7 crocs), so these legs read pool, croc positions and phases
    // from state — and the shelf-wide legs below prove the variety is real,
    // deterministic, and always fair enough to cross.
    const W = (n) => page.evaluate((w) => { window.__game.reset(0); return window.__pitfallTest.warpScreen(w) }, n)
    const stepRight = (k, extra = {}) => page.evaluate(({ k, extra }) => {
        const g = window.__game
        let s = g.state()
        for (let i = 0; i < k && s.screen === 3 && s.pstate !== 'dead'; i++) { g.step({ right: true, ...extra }); s = g.state() }
        return s
    }, { k, extra })
    const stepIdle = (k) => page.evaluate((k) => {
        const g = window.__game
        for (let i = 0; i < k; i++) g.step({})
        return g.state()
    }, k)
    // the east-crossing bot, river-agnostic (#4921): stroke when swimming,
    // hop off a mount before its sink, run otherwise, stop at the far bank.
    const crossEast = (screen, budget = 1400) => page.evaluate(({ screen, budget }) => {
        const g = window.__game
        g.reset(0)
        window.__pitfallTest.warpScreen(screen)
        let s = g.state(), n = 0
        const bank = s.pool.right
        while (n < budget && s.screen === screen && s.lives === 3) {
            if (s.pstate === 'swim') g.step({ right: true })
            else if (s.pstate === 'ride') {
                const cx = Math.round(s.x)
                const ph = s.crocPhases[s.crocXs.findIndex((x) => Math.abs(x - cx) < 2)] ?? 0
                g.step(ph >= 98 ? { right: true, a: true } : {})
            } else if (s.x >= bank && (s.pstate === 'run' || s.pstate === 'idle')) break
            else g.step({ right: true })
            s = g.state(); n++
        }
        return { ...s, n, bank }
    }, { screen, budget })

    await W(3)
    const geo = await S()
    r.check('the screen carries its own pool geometry (#4921)', !!geo.pool && geo.pool.width >= 160 && geo.pool.width <= 320 && geo.crocXs.length === geo.crocPhases.length, JSON.stringify(geo.pool))
    const expPhases = geo.crocPhases.map((_, i) => Math.round((i * 180) / geo.crocPhases.length) % 180)
    r.check('the gang staggers i·(180/count) on the 180-tick clock', JSON.stringify(geo.crocPhases) === JSON.stringify(expPhases), JSON.stringify(geo.crocPhases))
    await stepIdle(145) // stand on the bank — the gang cycles untouched
    const cyc1 = await S()
    r.check('the cycle holds: croc0 at the sinking/sunk boundary at t=145', cyc1.crocPhases[0] === 145, JSON.stringify(cyc1.crocPhases))
    await stepIdle(60)
    r.check('the cycle wraps: croc0 back at 25 after 205 ticks', (await S()).crocPhases[0] === 25)

    await W(3)
    const enter = await stepRight(63)
    r.check('walking into the river puts you in water, not the cave',
        ['swim', 'ride'].includes(enter.pstate) && enter.room === 'croc_pit' && enter.lives === 3, `pstate=${enter.pstate}`)

    // swim back out onto the near bank: walk in, and the moment the water
    // takes him stroke west — the near bank releases a swimmer unharmed.
    {
        await W(3)
        const out = await page.evaluate(() => {
            const g = window.__game
            let s = g.state(), swam = false
            const left = s.pool.left
            for (let i = 0; i < 200 && s.screen === 3 && s.lives === 3; i++) {
                if (swam && (s.pstate === 'run' || s.pstate === 'idle') && s.x < left) break // back on solid ground
                if (s.pstate === 'swim') { swam = true; g.step({ left: true }) }
                else if (s.pstate === 'ride') g.step({ left: true, a: true }) // hop off, drifting west
                else g.step({ right: true })
                s = g.state()
            }
            return { ...s, swam, left }
        })
        r.check('the bank releases a swimmer without harm',
            out.swam && out.pstate !== 'swim' && out.pstate !== 'ride' && out.x < out.left && out.lives === 3,
            `pstate=${out.pstate} x=${out.x} swam=${out.swam}`)
    }

    // ride: board and sit — surfaced backs hold until the sink takes them
    await W(3)
    await stepRight(75)
    const ride = await S()
    r.check('a surfaced croc carries its rider (ride state holds)',
        ride.riding && ride.lives === 3 && ride.x === geo.crocXs[0], `riding=${ride.riding} x=${ride.x}`)
    {
        const sunk = await page.evaluate(() => {
            const g = window.__game
            let s = g.state()
            for (let i = 0; i < 260 && s.lives === 3; i++) { g.step({}); s = g.state() } // never hop
            return s
        })
        r.check('a mount that sinks takes its rider (a life, not a splash)', sunk.lives === 2 && sunk.room === 'croc_pit', `lives=${sunk.lives}`)
    }

    // a sunk croc is fatal to touch: walk to the brink, hold croc0 under, go in
    await W(3)
    {
        const touched = await page.evaluate(() => {
            const g = window.__game
            let s = g.state()
            for (let i = 0; i < 120 && s.pstate === 'idle'; i++) { g.step({ right: true }); s = g.state() } // to the brink
            for (let i = 0; i < 80 && s.pstate !== 'dead' && s.lives === 3; i++) {
                window.__pitfallTest.setCrocPhase(0, 145) // croc0 stays under as we enter
                g.step({ right: true }); s = g.state()
            }
            return s
        })
        r.check('swimming into a sunk croc is fatal', touched.pstate === 'dead' || touched.lives === 2, `pstate=${touched.pstate} lives=${touched.lives}`)
    }

    // the crossing is crossable: hop the gang east on contract ticks
    {
        const crossed = await crossEast(3)
        r.check('the swim crosses east: far bank reached alive',
            crossed.x >= crossed.bank && crossed.lives === 3 && ['run', 'idle'].includes(crossed.pstate),
            `x=${crossed.x} lives=${crossed.lives} pstate=${crossed.pstate}`)
    }

    // #4921 — the shelf-wide layout law: hash-fixed, width-coupled, staggered.
    const shelf = await page.evaluate(() => {
        const rows = []
        for (let i = 0; i < 255; i++) {
            window.__pitfallTest.warpScreen(i)
            const s = window.__game.state()
            if (s.room === 'croc_pit' && s.pool) {
                rows.push({ i, width: s.pool.width, left: s.pool.left, right: s.pool.right, xs: s.crocXs, phases: s.crocPhases, variants: s.crocVariants, scales: s.crocScales })
            }
        }
        window.__game.reset(0)
        return rows
    })
    {
        const widths = new Set(), counts = new Set()
        let bad = null
        for (const row of shelf) {
            widths.add(row.width); counts.add(row.xs.length)
            if (row.width < 160 || row.width > 320 || row.width % 40 !== 0) bad = bad || `w${row.width}@${row.i}`
            if (row.xs.length < 1 || row.xs.length > 7) bad = bad || `n${row.xs.length}@${row.i}`
            for (let k = 1; k < row.xs.length; k++) {
                if (row.xs[k] - row.xs[k - 1] < 39) bad = bad || `tight@${row.i}` // step >= 40px
            }
            if (row.xs[0] - row.left < 26 || row.right - row.xs[row.xs.length - 1] < 26) bad = bad || `edge@${row.i}`
            const exp = row.phases.map((_, k) => Math.round((k * 180) / row.phases.length) % 180)
            if (JSON.stringify(row.phases) !== JSON.stringify(exp)) bad = bad || `phase@${row.i}`
        }
        r.check(`all ${shelf.length} croc screens obey the layout law (width 160-320 step 40, gangs 1-7 coupled, step >= 40, phases staggered)`, !bad, bad || '')
        r.check('the shelf really varies: widths span 160..320 and gangs span 1..7',
            widths.has(160) && widths.has(320) && counts.has(1) && counts.has(7),
            `widths=${[...widths].sort((a, b) => a - b)} counts=${[...counts].sort((a, b) => a - b)}`)
        // #4927 — identity law: the scale follows the river's width (big slow
        // backs on the wide ones), and a gang of 3+ never repeats one silhouette.
        let idBad = null
        for (const row of shelf) {
            const wantScale = row.width >= 280 ? 4 : 3
            if (row.scales.some(sc => sc !== wantScale)) idBad = idBad || `scale@${row.i}`
            if (row.xs.length >= 3 && new Set(row.variants).size < 2) idBad = idBad || `flat@${row.i}`
        }
        r.check('#4927 the gang reads as individuals: scale follows width, gangs >= 3 rotate silhouettes', !idBad, idBad || '')
    }

    // #4927 — weight and escape: boarding squashes the back (and decays), and
    // hopping a mount paddles off (and decays).
    {
        const weight = await page.evaluate(() => {
            const g = window.__game, T = window.__pitfallTest
            let target = -1
            for (let i = 0; i < 255; i++) {
                T.warpScreen(i)
                if (g.state().room === 'croc_pit') { target = i; break }
            }
            T.warpScreen(target)
            T.setCrocPhase(0, 20) // croc0 up and waiting
            let s = g.state(), boarded = null
            for (let i = 0; i < 200 && !boarded; i++) { g.step({ right: true }); s = g.state(); if (s.riding) boarded = s }
            const squashAtBoard = !!boarded && boarded.crocSquash.some(q => q > 0)
            for (let i = 0; i < 14; i++) g.step({})
            const squashGone = g.state().crocSquash.every(q => q === 0)
            g.step({ a: true })
            const hop = g.state()
            const paddled = hop.paddling && hop.pstate === 'jump'
            for (let i = 0; i < 20; i++) g.step({})
            const paddleGone = !g.state().paddling
            window.__game.reset(0)
            return { target, squashAtBoard, squashGone, paddled, paddleGone }
        })
        r.check('#4927 boarding squashes the back and the squash decays', weight.squashAtBoard && weight.squashGone, JSON.stringify(weight))
        r.check('#4927 hopping a mount paddles off and the strokes decay', weight.paddled && weight.paddleGone, JSON.stringify(weight))
    }

    // #4921 — same screen, same river: the layout is hash-fixed, not rolled.
    {
        const twice = await page.evaluate(() => {
            const screens = []
            for (let i = 0; i < 255 && screens.length < 8; i++) {
                window.__pitfallTest.warpScreen(i)
                if (window.__game.state().room === 'croc_pit') screens.push(i)
            }
            const grab = () => screens.map((i) => {
                window.__pitfallTest.warpScreen(i)
                const s = window.__game.state()
                return `${s.pool.width}|${s.crocXs.join(',')}|${s.crocPhases.join(',')}`
            }).join(' ')
            const a = grab(), b = grab()
            window.__game.reset(0)
            return { a, b }
        })
        r.check('the river is hash-fixed: the same screens lay out identically twice', twice.a === twice.b, twice.a.slice(0, 60))
    }

    // #4921 — the mercy law: straddling a sunk back beside a dry one mounts
    // the dry back; the order of the gang array must not decide who drowns.
    {
        const crowd = shelf.find((row) => row.xs.length > 1 && row.xs[1] - row.xs[0] < 52)
        const verdict = await page.evaluate(({ i, k }) => {
            window.__game.reset(0)
            window.__pitfallTest.warpScreen(i)
            window.__pitfallTest.setCrocPhase(k, 145)    // the near back stays under
            window.__pitfallTest.setCrocPhase(k + 1, 5)   // the next one is up
            const s = window.__game.state()
            const mid = (s.crocXs[k] + s.crocXs[k + 1]) / 2
            return { straddle: window.__pitfallTest.mercyProbe(mid),
                aloneUnder: window.__pitfallTest.mercyProbe(s.crocXs[k]),
                xs: s.crocXs }
        }, { i: crowd.i, k: 0 })
        r.check('mercy: a sunk back beside a surfaced one mounts the dry back',
            verdict.straddle.mountX === verdict.xs[1] && !verdict.straddle.fatal,
            JSON.stringify(verdict.straddle))
        r.check('no mercy when nothing is up: a lone sunk back drowns you',
            verdict.aloneUnder.mountX === null && verdict.aloneUnder.fatal,
            JSON.stringify(verdict.aloneUnder))
    }

    // #4921 — the biggest river on the shelf still crosses alive: swim stays
    // the escape at every width, and the big gangs still carry a rider east.
    {
        const widest = shelf.reduce((a, b) =>
            (b.xs.length > a.xs.length || (b.xs.length === a.xs.length && b.width > a.width)) ? b : a, shelf[0])
        const crossed = await crossEast(widest.i, 2000)
        r.check(`the widest river (screen ${widest.i}, ${widest.width}px x ${widest.xs.length} crocs) crosses east alive`,
            crossed.x >= crossed.bank && crossed.lives === 3 && ['run', 'idle'].includes(crossed.pstate),
            `x=${crossed.x} lives=${crossed.lives} pstate=${crossed.pstate} n=${crossed.n}`)
    }

    await page.evaluate(() => window.__game.reset(0))
    await sleep(100)
}

{ // HUD urgency + treasure tiers (#4901) — the clock flashes heat under 1:00,
    // and the count colors by its tier. Pinned via the DEV warp hook; the pixels
    // are sampled through the letterbox math like the ladder checks.
    const sampleHud = () => page.evaluate(() => {
        const c = document.querySelector('canvas')
        const g = c.getContext('2d')
        const dpr = window.devicePixelRatio || 1
        const sc = Math.min(c.width / dpr / 800, c.height / dpr / 600) * 0.9
        const tx = (c.width / dpr - 800 * sc) / 2
        const ty = (c.height / dpr - 600 * sc) / 2
        const scan = (wx0, wy0, wx1, wy1) => {
            const out = []
            for (let wx = wx0; wx <= wx1; wx += 2)
                for (let wy = wy0; wy <= wy1; wy += 2) {
                    const x = Math.round((tx + wx * sc) * dpr)
                    const y = Math.round((ty + wy * sc) * dpr)
                    const p = g.getImageData(x, y, 1, 1).data
                    out.push([p[0], p[1], p[2]])
                }
            return out
        }
        return { timer: scan(360, 10, 440, 28), counter: scan(360, 33, 440, 46) }
    })
    const red = (px) => px[0] > 200 && px[1] < 120 && px[2] < 110
    const amber = (px) => px[0] > 220 && px[1] > 120 && px[1] < 210 && px[2] < 60
    const green = (px) => px[0] > 90 && px[0] < 160 && px[1] > 160 && px[1] < 200 && px[2] > 90 && px[2] < 160
    await page.evaluate(() => window.__game.reset(0))
    await page.evaluate(() => window.__pitfallTest.warpTime(45))
    await sleep(150)
    const hud = await sampleHud()
    r.check('timer flashes heat under 1:00', hud.timer.some(red), `${hud.timer.filter(red).length} red px / ${hud.timer.length} scanned`)
    await page.evaluate(() => window.__pitfallTest.warpTime(1200))
    await page.evaluate(() => window.__pitfallTest.collect(10))
    await sleep(150)
    const hud2 = await sampleHud()
    r.check('treasure counter tiers amber at 10+', hud2.counter.some(amber), `${hud2.counter.filter(amber).length} amber px / ${hud2.counter.length} scanned`)
    await page.evaluate(() => window.__pitfallTest.collect(32))
    await sleep(150)
    const hud3 = await sampleHud()
    r.check('treasure counter tiers green at 32', hud3.counter.some(green), `${hud3.counter.filter(green).length} green px / ${hud3.counter.length} scanned`)
    await page.evaluate(() => window.__game.reset(0))
    await sleep(100)
}

// --------------------------------------------------------------- mutants ----
if (process.argv.includes('--mutate')) {
    await browser.close() // the child launches its own browser
    const original = readFileSync(GAME_FILE, 'utf8')
    const originalRiver = readFileSync(RIVER_FILE, 'utf8')
    const originals = { [GAME_FILE]: original, [RIVER_FILE]: originalRiver }
    const mutants = [
        ['tiers swapped (10k pays 20k, 32 pays 10k)',
            GAME_FILE,
            'n >= TOTAL_TREASURES ? 20000 : n >= 10 ? 10000 : 0',
            'n >= TOTAL_TREASURES ? 10000 : n >= 10 ? 20000 : 0'],
        ['the ten-tiers threshold moved to eleven',
            GAME_FILE,
            'n >= 10 ? 10000',
            'n >= 11 ? 10000'],
        ['the climb no longer ends the run',
            GAME_FILE,
            'escaped = true\n',
            'escaped = false\n'],
        ['a sunk mount no longer takes its rider (#4915)',
            GAME_FILE,
            'if (c.submerged) {\n                    killPlayer(100) // your mount went down',
            'if (false) {\n                    killPlayer(100) // your mount went down'],
        ['the river is a cave pit again — no swim (#4915)',
            GAME_FILE,
            'if (!handled && player.y >= GROUND_Y) {',
            'if (false && player.y >= GROUND_Y) {'],
        ['the croc count ignores the width (#4921: 7 crocs into a 160px stream)',
            GAME_FILE,
            'rand() * Math.min(7, maxCount)',
            'rand() * 7'],
        ['the river stops varying: every screen rebuilds the old uniform pool (#4921)',
            GAME_FILE,
            'river = crocLayout(index)',
            'river = { left: 300, right: 500, width: 200, crocs: crocLayout(index).crocs.slice(0, 3) }'],
        ['mercy off: the first sunk back in reach drowns you beside a dry one (#4921)',
            RIVER_FILE,
            'if (c.submerged) { anySubmerged = true; continue }',
            'if (c.submerged) { return { mount: null, fatal: true } }'],
    ]
    let caught = 0
    for (const [name, file, from, to] of mutants) {
        if (!originals[file].includes(from)) { console.log(`FAIL mutant anchor: ${name}`); continue }
        plant(file, originals[file].replace(from, to))
        try {
            const child = spawnSync(process.execPath, [new URL(import.meta.url).pathname], { encoding: 'utf8' })
            const died = child.status !== 0
            if (died) caught++
            console.log(`  ${died ? 'caught ' : 'SURVIVED'} ${name}` +
                (died ? `  (${(child.stdout.match(/FAIL .*/) || [''])[0].trim()})` : ''))
        } finally {
            pull(file)
        }
    }
    console.log(`mutants: ${caught}/${mutants.length} caught`)
    process.exit(caught === mutants.length ? 0 : 1)
}

await r.exit(browser)
