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
// `--mutate` re-plants three load-bearing lies (tiers swapped, 10-threshold
// moved, escape disabled); each MUST turn this file red. Commit before running
// mutants (plant() rewrites tracked files — mutateguard, #2047).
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
    const mutants = [
        ['tiers swapped (10k pays 20k, 32 pays 10k)',
            'n >= TOTAL_TREASURES ? 20000 : n >= 10 ? 10000 : 0',
            'n >= TOTAL_TREASURES ? 10000 : n >= 10 ? 20000 : 0'],
        ['the ten-tiers threshold moved to eleven',
            'n >= 10 ? 10000',
            'n >= 11 ? 10000'],
        ['the climb no longer ends the run',
            'escaped = true\n',
            'escaped = false\n'],
    ]
    let caught = 0
    for (const [name, from, to] of mutants) {
        if (!original.includes(from)) { console.log(`FAIL mutant anchor: ${name}`); continue }
        plant(GAME_FILE, original.replace(from, to))
        try {
            const child = spawnSync(process.execPath, [new URL(import.meta.url).pathname], { encoding: 'utf8' })
            const died = child.status !== 0
            if (died) caught++
            console.log(`  ${died ? 'caught ' : 'SURVIVED'} ${name}` +
                (died ? `  (${(child.stdout.match(/FAIL .*/) || [''])[0].trim()})` : ''))
        } finally {
            pull(GAME_FILE)
        }
    }
    console.log(`mutants: ${caught}/${mutants.length} caught`)
    process.exit(caught === mutants.length ? 0 : 1)
}

await r.exit(browser)
