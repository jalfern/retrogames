// drive autobattle end to end in headless Chrome with REAL key events:
// boot, attract→play (real key), the world-map walk with real arrows into
// the adjacency snap, a real arena knight jump (the piece moves), the brain
// plays out (the auto hook — the same planner autobattlecheck graduates on),
// the over screen names the outcome, real KeyR restarts, zero page errors.
// Slice 2: the dark side fields the BISHOP — it strides the diagonals while
// the light knight (and this drive's arrows) keep the L-jump.
// Slice 3: SPACE deploys the DORMANT ROOK — a real key wakes it, a held arrow
// strides it two cardinals, the bishop diverts to the closest deployed piece,
// and the engaged rook's form rides into the arena.
//
// Usage: npm run autobattledrive   (needs `npm run dev` on DEV_PORT)
import { openGame, launch } from './lib/harness.mjs'

const BASE = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames`
const browser = await launch()
const out = []
const ok = (n, c, x = '') => { out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const st = (page) => page.evaluate(() => window.__autobattleTest.probe())

// one real key press: hold long enough for the 60 Hz step to see the edge
const press = async (page, key, ms = 70) => {
    await page.keyboard.down(key)
    await wait(ms)
    await page.keyboard.up(key)
    await wait(40)
}

try {
    const page = await openGame(browser, { url: `${BASE}/autobattle?lite=1`, hook: '__autobattleTest' })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await wait(400)
    ok('boots clean', errors.length === 0, errors.join(';'))

    const a0 = await st(page)
    ok('opens on attract', a0.screen === 'attract' && a0.phase === 'world', `screen=${a0.screen} phase=${a0.phase}`)

    // real key out of attract
    await press(page, 'ArrowRight')
    await wait(300)
    const s1 = await st(page)
    ok('real key takes the field', s1.screen === 'play' && s1.phase === 'world', `screen=${s1.screen} phase=${s1.phase}`)

    // Slice 3: SPACE deploys the dormant rook and puts the pad on its 2-square
    // cardinal stride. The rook waits dormant until the player toggles — the
    // bot never toggles, so the slice-2 dynamics hold until this choice.
    ok('the rook waits dormant at boot', s1.rook && !s1.rook.deployed && !s1.rook.active,
        s1.rook ? `rook=${s1.rook.c},${s1.rook.r} deployed=${s1.rook.deployed}` : 'no rook in probe')
    await press(page, 'Space')
    await wait(200)
    const r1 = await st(page)
    ok('real SPACE deploys the rook', r1.phase === 'world' && r1.rook && r1.rook.deployed && r1.rook.active,
        r1.rook ? `deployed=${r1.rook.deployed} active=${r1.rook.active}` : 'no rook in probe')

    // the stride: a short held arrow moves the ROOK two squares east — the
    // idle knight holds its square while the rook walks
    const rc0 = { c: r1.rook.c, r: r1.rook.r }
    await press(page, 'ArrowRight', 120)
    await wait(100)
    const r2 = await st(page)
    ok('the deployed rook strides two squares east', r2.rook && r2.rook.c === rc0.c + 2 && r2.rook.r === rc0.r,
        `${rc0.c},${rc0.r} -> ${r2.rook ? r2.rook.c + ',' + r2.rook.r : '?'}`)

    // real-arrow world walk: hold east in chunks until the planes snap — the
    // dark bishop strides the greedy diagonals toward the CLOSEST deployed
    // piece (now the rook), and the two meet on the rank
    let snapped = null
    const t0 = Date.now()
    while (Date.now() - t0 < 20000) {
        const s = await st(page)
        if (s.phase === 'snap' || s.phase === 'arena') { snapped = s; break }
        await page.keyboard.down('ArrowRight')
        await wait(240)
        await page.keyboard.up('ArrowRight')
        await wait(60)
    }
    ok('real arrows walk the world map into the snap', !!snapped,
        snapped ? `phase=${snapped.phase} tick=${snapped.tick} engaged=${snapped.engaged} L=${snapped.light.c},${snapped.light.r} D=${snapped.dark.c},${snapped.dark.r}` : 'timeout — never adjacent')

    // the transition builds the arena (30 ticks ≈ 500 ms)
    await wait(900)
    const s2 = await st(page)
    ok('the snap builds the arena', s2.phase === 'arena' && s2.light.hp === 3 && s2.dark.hp === 3,
        `phase=${s2.phase} hp=${s2.light.hp}/${s2.dark.hp}`)
    ok('the engaged rook rides into the arena', snapped && snapped.engaged === 'rook' && s2.light.form === 'rook',
        `engaged=${snapped && snapped.engaged} arena form=${s2.light.form}`)

    // real arena jump: hold a direction, the engaged piece leaps its contract
    // (the rook's 2-cardinal stride, not the knight's L-jump)
    const before = { c: s2.light.c, r: s2.light.r }
    await press(page, 'ArrowRight', 400) // the rook's contract: (+2, 0)
    await wait(500)
    const s3 = await st(page)
    ok('real arrow launches the arena jump', s3.jumps > 0 && (s3.light.c !== before.c || s3.light.r !== before.r),
        `jumps=${s3.jumps} ${before.c},${before.r} -> ${s3.light.c},${s3.light.r}`)

    // the brain plays out: the auto hook IS the bot — synchronous fast-forward
    // through its plan (single-threaded; the rAF loop cannot interleave). Reset
    // to the attract seed IN THE SAME evaluate so no frame can slip between the
    // reset and the auto — the win is then the PINNED trajectory (seed 1, tick
    // 168) the check proves, not whatever mid-duel state the real-key walk
    // happened to leave. The greedy policy can lose a bad engagement, and that
    // is the game, not a broken shell.
    const res = await page.evaluate(() => {
        window.__game.reset(1)
        return window.__autobattleTest.auto()
    })
    await wait(400)
    const s4 = await st(page)
    ok('the duel resolves (auto = the bot)', /phase=won/.test(res), res)
    ok('the bot possesses the dark bishop (seed 1)', s4.winner === 'light' && s4.score >= 1000 && s4.tick === 168,
        `winner=${s4.winner} score=${s4.score} tick=${s4.tick} clashes=${s4.clashes}`)

    // the over screen names the outcome (DOM)
    const dom = await page.evaluate(() => [...document.querySelectorAll('h2')].map((e) => e.textContent || '').join('|'))
    ok('the over screen names the outcome', /POSSESSION|THE DARK HOLDS/.test(dom), dom)

    // real KeyR restarts (the over screen eats input for its first 800 ms)
    await wait(1000)
    await press(page, 'KeyR')
    await wait(400)
    const s5 = await st(page)
    ok('real R duels again from the over screen', s5.screen === 'play' && s5.phase === 'world' && s5.score === 0,
        `screen=${s5.screen} phase=${s5.phase} score=${s5.score}`)

    ok('zero page errors across the whole drive', errors.length === 0, errors.join(';'))
} catch (e) {
    out.push(`FAIL driver threw: ${e.message}`)
} finally {
    await browser.close().catch(() => {})
}

let bad = 0
for (const l of out) { if (l.startsWith('FAIL')) bad++; console.log(l) }
console.log(`\nautobattledrive: ${out.length - bad}/${out.length} checks passed${bad ? ' — FAILED' : ' — OK'}`)
process.exit(bad ? 1 : 0)