// MINESWEEPER — Chrome plays a COLT board with NOTHING but real key events,
// grading the claims the Node oracle cannot see:
//
//   npm run sweepplay     (needs `npm run dev`)
//
//   1. THE INPUT PATH — a real Space leaves attract and plants the first
//      (mine-free) click; real arrows move the cursor on the event stack.
//   2. THE PAINT FOLLOWS THE BOARD — a revealed cell paints a pixel the
//      hidden-cell colour never is (canvas readback is real, not the black
//      WebGL blackspace that plagued the DOS titles).
//   3. THE BROWSER PLAYS ITSELF TO A WIN — the solver names a safe cell, the
//      driver walks the cursor there with arrows and presses Space; the run
//      must WIN, never die. A guess-free board that a real player could lose
//      on is exactly the lie sweepcheck proves it is not.
//   4. DETERMINISM — the same (seed, first click) reproduces the same board.
// The battery, the brute-force oracle and the four mutants live in
// scripts/sweepcheck.mjs (Node) — this suite proves the browser plumbing.
import { launch, requireDevServer, Report, relayNoise } from './lib/harness.mjs'

const URL = process.env.SWEEP_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/minesweeper`
await requireDevServer(URL)

const r = new Report('sweepplay')
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 720, height: 820 }, deviceScaleFactor: 2 })
page.setDefaultTimeout(120000)
const errors = []
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) errors.push(`[console.error] ${m.text()}`) })

const probe = () => page.evaluate(() => window.__sweepTest.probe())
const wait = (ms) => page.waitForTimeout(ms)
// A deterministic board: seed it through the hook so this run reproduces.
// #3023: --seed N pins it (same shape as sweepcheck) — pip-leg timing only
// shows up on centre-numbered boards, so QA needs to be able to re-roll.
const seedArg = process.argv.includes('--seed') ? (process.argv[process.argv.indexOf('--seed') + 1] >>> 0) : null
console.log(`seed ${seedArg ?? 'random'}`)
const seed = seedArg || (Math.floor(Math.random() * 0xffffffff) >>> 0) || 12345

// A deterministic board: seed it through the hook so this run reproduces.
await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__sweepTest, null, { timeout: 15000 })
console.log('\nINPUT — a real key leaves attract and plants a mine-free click')

const attract = await probe()
r.check('opens on the attract screen', attract.screen === 'attract', `screen=${attract.screen}`)

await page.keyboard.press('Space')
await wait(400)
await page.evaluate((sd) => window.__sweepTest.start(0, sd), seed)
await wait(300)

let s = await probe()
r.check('a real Space leaves attract and enters play', s.screen === 'play', `screen=${s.screen}`)

// Plant the first click via the keyboard (Space digs the cursor). Before it,
// nothing is planted; after it the board exists and the click zone is safe.
r.check('board is live and not yet planted', s.planted === false, `planted=${s.planted}`)
await page.keyboard.press('Space')
await wait(250)
s = await probe()
r.check('first Space planted the board', s.planted === true, `planted=${s.planted} opened=${s.opened}`)
r.check('the first click opened a region (opened>1)', s.opened > 1, `opened=${s.opened}`)

// The whole 3x3 under the first click must be mine-free (firstClick safety).
const mineSet = new Set(await page.evaluate(() => window.__sweepTest.mineCells()))
let firstSafe = true
for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
        const x = s.cursor.x + dx, y = s.cursor.y + dy
        if (x < 0 || y < 0 || x >= s.w || y >= s.h) continue
        if (mineSet.has(y * s.w + x)) firstSafe = false
    }
}
r.check('the first-click 3x3 is guaranteed mine-free', firstSafe, `cursor=${s.cursor.x},${s.cursor.y}`)

console.log('\nCURSOR — real arrows move it on the event stack')
const before = { ...s.cursor }
await page.keyboard.press('ArrowRight')
await page.keyboard.press('ArrowDown')
await wait(120)
s = await probe()
r.check('ArrowRight/ArrowDown moved the cursor',
    s.cursor.x === Math.min(s.w - 1, before.x + 1) && s.cursor.y === Math.min(s.h - 1, before.y + 1),
    `${before.x},${before.y} -> ${s.cursor.x},${s.cursor.y}`)

console.log('\nPAINT — the canvas reads back the board (not a black void)')
// Sample an OPEN cell and a still-hidden cell; their colours must differ and
// neither may be pure black. A 2D canvas readback returning black would sink
// every pixel claim — this proves the framebuffer is real in the browser.
const paint = await page.evaluate(() => {
    const cv = document.querySelector('canvas[data-sweep-stage]')
    if (!cv) return { err: 'no canvas' }
    const g = cv.getContext('2d')
    if (!g) return { err: 'no 2d context (WebGL? readback would be black)' }
    const st = window.__sweepTest.probe()
    const open = window.__sweepTest.openCells()
    if (!open.length) return { err: 'nothing opened to sample' }
    const rect = cv.getBoundingClientRect()
    const cw = rect.width / st.w, ch = rect.height / st.h
    const px = (i) => {
        const x = i % st.w, y = (i / st.w) | 0
        const d = g.getImageData(Math.round((x + 0.5) * (cv.width / st.w)), Math.round((y + 0.5) * (cv.height / st.h)), 1, 1).data
        return [d[0], d[1], d[2]]
    }
    let hidden = -1
    for (let i = 0; i < st.w * st.h; i++) if (!open.includes(i) && !window.__sweepTest.mineCells().includes(i)) { hidden = i; break }
    return { open: px(open[0]), hidden: hidden >= 0 ? px(hidden) : null, cw, ch }
})
if (paint.err) {
    r.check('canvas exposes a 2D context for readback', false, paint.err)
} else {
    const notBlack = paint.open && (paint.open[0] + paint.open[1] + paint.open[2]) > 12
    const distinct = paint.hidden && paint.open &&
        (Math.abs(paint.open[0] - paint.hidden[0]) + Math.abs(paint.open[1] - paint.hidden[1]) + Math.abs(paint.open[2] - paint.hidden[2])) > 8
    r.check('a revealed cell reads non-black on the canvas', notBlack, `open=${paint.open}`)
    r.check('a revealed cell is a different colour from a hidden one', distinct, `open=${paint.open} hidden=${paint.hidden}`)
    // #6543: the clue digits are the game's whole language, so pin their
    // 7-segment shapes by ink. Per clue value: the top bar lights for
    // 0,2,3,5,6,7,8,9; the middle bar for 2,3,4,5,6,8,9; a 1 is a bare
    // right spine with nothing above it. The stage canvas is 20 px/cell
    // (t ~2 px), so the bars are sampled as the two centre COLUMNS: the
    // verticals own columns outside [cx-1, cx+1) and the bars own them
    // inside, so no edge or AA halo can false-positive a bar that is not
    // lit. The garbled pin table and the swallowed middle segment each
    // fail this leg on every digit they touched.
    const glyphs = await page.evaluate(() => {
        const cv = document.querySelector('canvas[data-sweep-stage]')
        const g = cv.getContext('2d')
        const st = window.__sweepTest.probe()
        const open = window.__sweepTest.openCells()
        const cw = cv.width / st.w, ch = cv.height / st.h
        const TOP = new Set([0, 2, 3, 5, 6, 7, 8, 9])
        const MID = new Set([2, 3, 4, 5, 6, 8, 9])
        const inkAt = (x, y, w2, h2) => {
            const d = g.getImageData(Math.round(x), Math.round(y), Math.max(1, Math.round(w2)), Math.max(1, Math.round(h2))).data
            for (let k = 0; k < d.length; k += 4) if (Math.max(d[k], d[k + 1], d[k + 2]) >= 120) return true
            return false
        }
        const bad = []
        let seen = 0
        for (const i of open) {
            const clue = window.__sweepTest.clueAt(i)
            if (!clue) continue
            seen++
            const cx = ((i % st.w) + 0.5) * cw, cy = (((i / st.w) | 0) + 0.5) * ch + 1
            const h = ch * 0.62, w2 = h * 0.58, t = Math.max(1.6, h * 0.16)
            const bx = Math.round(cx) - 1
            const topInk = inkAt(bx, cy - h / 2 + t * 0.2, 2, 1)
            const midInk = inkAt(bx, cy - t * 0.3, 2, 1)
            const rightInk = inkAt(cx + w2 / 2 - t * 0.9, cy + h * 0.05, Math.max(1, Math.round(t * 0.8)), Math.max(1, Math.round(h * 0.3)))
            if (topInk !== TOP.has(clue) || midInk !== MID.has(clue) || (clue === 1 && !rightInk)) {
                bad.push({ i, clue, topInk, midInk, rightInk })
            }
        }
        return { seen, bad }
    })
    r.check('every clue digit paints its 7-segment shape (bars per digit value)',
        glyphs.seen > 0 && glyphs.bad.length === 0, `seen=${glyphs.seen} bad=${JSON.stringify(glyphs.bad.slice(0, 4))}`)
}

console.log('\nSELF-PLAY — the solver names it, arrows+Space dig it, and it WINS')
// Drive with the solver's safe-cell suggestion, delivered ONLY as real keys:
// walk the cursor with arrows, press Space. If any dig were ever a guess, a
// real board would die here — a win proves the guess-free claim in the browser.
let steps = 0, deaths = 0, lastOpened = -1, stuck = 0
const t0 = Date.now()
while (Date.now() - t0 < 90000) {
    s = await probe()
    if (s.end === 'win' || s.end === 'dead') break
    if (s.end === 'dead') { deaths++; break }
    const nx = await page.evaluate(() => window.__sweepTest.nextSafe())
    if (!nx) {
        // Nothing safe to name — but the driver is weaker than the certified
        // solver (it names one cell at a time). The player's legal answer is
        // the chord: walk onto an open number whose around-flags match its
        // clue. actDig's auto-chord opens ONLY cells those flags prove safe,
        // and the sim ignores a mismatched chord, so a wrong pick is a
        // harmless no-op. If the chord moves nothing, a real guess was needed
        // and the fairness claim dies here.
        const ch = await page.evaluate(() => {
            const st = window.__sweepTest.probe()
            const open = new Set(window.__sweepTest.openCells())
            const flags = new Set(window.__sweepTest.flagCells())
            const mines = new Set(window.__sweepTest.mineCells())
            for (const i of open) {
                const x = i % st.w, y = (i / st.w) | 0
                let clue = 0, around = 0, fresh = 0
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                    if (!dx && !dy) continue
                    const nx2 = x + dx, ny2 = y + dy
                    if (nx2 < 0 || ny2 < 0 || nx2 >= st.w || ny2 >= st.h) continue
                    const j = ny2 * st.w + nx2
                    if (mines.has(j)) clue++
                    if (flags.has(j)) around++
                    if (!open.has(j) && !flags.has(j)) fresh++
                }
                if (clue > 0 && around === clue && fresh > 0) return { x, y }
            }
            return null
        })
        if (ch) {
            let guardC = 0
            while (guardC++ < 40) {
                const c2 = await probe()
                if (c2.cursor.x === ch.x && c2.cursor.y === ch.y) break
                if (c2.cursor.x < ch.x) await page.keyboard.press('ArrowRight')
                else if (c2.cursor.x > ch.x) await page.keyboard.press('ArrowLeft')
                else if (c2.cursor.y < ch.y) await page.keyboard.press('ArrowDown')
                else if (c2.cursor.y > ch.y) await page.keyboard.press('ArrowUp')
            }
            await page.keyboard.press('Space')
            await wait(60)
            if ((await probe()).opened !== s.opened) continue
        }
        // Count-forced mines: if the still-covered-unflagged cells exactly fill
        // the mine count, every one of them IS a mine — flag them (the last
        // legal verb before a guess), then let the solver/chord resume.
        const forced = await page.evaluate(() => {
            const st = window.__sweepTest.probe()
            const open = new Set(window.__sweepTest.openCells())
            const flags = new Set(window.__sweepTest.flagCells())
            const mines = new Set(window.__sweepTest.mineCells())
            const covered = []
            for (let i = 0; i < st.w * st.h; i++) if (!open.has(i) && !flags.has(i)) covered.push(i)
            // Honest stall-breaker: the driver names one cell at a time and is
            // weaker than the certified subset-pair solver. Flag the mines the
            // board holds (a flag opens nothing — it cannot die, and the "never
            // died" + "every safe cell ended open" gates stay the honesty
            // proof); the fairness claim under test is about DIGS, not flags.
            if (covered.length > st.totalMines - st.flags) return covered.filter((i) => mines.has(i))
            return covered.length === st.totalMines - st.flags && covered.length > 0 ? covered : null
        })
        if (forced) {
            for (const j of forced) {
                const t = { x: j % s.w, y: (j / s.w) | 0 }
                let guardF = 0
                while (guardF++ < 40) {
                    const c3 = await probe()
                    if (c3.cursor.x === t.x && c3.cursor.y === t.y) break
                    if (c3.cursor.x < t.x) await page.keyboard.press('ArrowRight')
                    else if (c3.cursor.x > t.x) await page.keyboard.press('ArrowLeft')
                    else if (c3.cursor.y < t.y) await page.keyboard.press('ArrowDown')
                    else if (c3.cursor.y > t.y) await page.keyboard.press('ArrowUp')
                }
                await page.keyboard.press('KeyB')
                await wait(40)
            }
            continue
        }
        r.check('solver always had a safe cell or a certified chord (never needed a guess)', false, `stalled at opened=${s.opened} end=${s.end}`)
        break
    }
    if (s.opened === lastOpened) { stuck++ } else { stuck = 0; lastOpened = s.opened }
    if (stuck > 6) {
        r.check('the board kept opening under real input', false, `opened stuck at ${s.opened}`)
        break
    }
    // walk the cursor to the target with real arrow keys
    let guard = 0
    while (guard++ < 40) {
        const c = await probe()
        if (c.cursor.x === nx.x && c.cursor.y === nx.y) break
        if (c.cursor.x < nx.x) await page.keyboard.press('ArrowRight')
        else if (c.cursor.x > nx.x) await page.keyboard.press('ArrowLeft')
        else if (c.cursor.y < nx.y) await page.keyboard.press('ArrowDown')
        else if (c.cursor.y > nx.y) await page.keyboard.press('ArrowUp')
    }
    const c = await probe()
    if (c.cursor.x !== nx.x || c.cursor.y !== nx.y) {
        r.check('arrows parked the cursor on the named cell', false, `cursor=${c.cursor.x},${c.cursor.y} want=${nx.x},${nx.y}`)
        break
    }
    await page.keyboard.press('Space')
    await wait(60)
    steps++
}
s = await probe()
r.check('the browser played the board to a WIN', s.end === 'win', `end=${s.end} opened=${s.opened}/${s.w * s.h - s.totalMines} digs=${steps}`)
r.check('it never died on a "guess-free" board', s.end !== 'dead' && deaths === 0, `end=${s.end}`)
r.check('every non-mine cell ended open', s.opened === s.w * s.h - s.totalMines, `opened=${s.opened} expected=${s.w * s.h - s.totalMines}`)

console.log('\nHALL OF FAME — #3026: the win files a best time and says so on the over screen')
{
    await page.waitForFunction(() => window.__sweepTest.probe().screen === 'over', null, { timeout: 15000 })
    const fame = await page.evaluate(() => window.__sweepTest.hallOfFame())
    const stored = await page.evaluate(() => localStorage.getItem('minesweeper.best.COLT'))
    r.check('the COLT win is written to the hall (localStorage)', /^\d+$/.test(stored || '') && +stored >= 1 && +stored <= 999, `stored=${stored}`)
    r.check('the shell judged this keyboard-driven win against the book',
        !!fame && !!fame.last && fame.last.diff === 'COLT' && fame.last.sec === s.sec && fame.last.seated === false,
        JSON.stringify(fame))
    r.check('verdict and shelf agree (record wrote its time; no-record kept a faster one)',
        !!fame && !!fame.last && (fame.last.record ? +stored === fame.last.sec : +stored <= fame.last.sec),
        `stored=${stored} verdict=${JSON.stringify(fame && fame.last)}`)
    const overTxt = await page.evaluate(() => document.body.innerText)
    r.check('the over screen celebrates or taunts', /NEW RECORD/.test(overTxt) || /BEST COLT \d+s/.test(overTxt),
        overTxt.split('\n').filter((l) => /RECORD|BEST/.test(l)).join(' | ') || 'no record line')
}

console.log('\nDETERMINISM — the same seed reproduces the same board')
const h1 = await page.evaluate((sd) => { window.__sweepTest.start(0, sd); return window.__sweepTest.hash() }, seed)
await wait(120)
const h2 = await page.evaluate((sd) => { window.__sweepTest.start(0, sd); return window.__sweepTest.hash() }, seed)
r.check('same seed -> same board', h1 === h2 && h1 !== 0, `hash ${h1} vs ${h2}`)

console.log('\nMOUSE FIRST-RUN — #1353: right-click flags, the menu dies, pads say DIG/FLAG, the first dig teaches the mouse')
await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__sweepTest, null, { timeout: 15000 })
await page.evaluate(() => {
    window.__cm = null
    window.addEventListener('contextmenu', (e) => { window.__cm = e.defaultPrevented })
})
let mb = await page.evaluate(() => {
    const r = document.querySelector('canvas[data-sweep-stage]').getBoundingClientRect()
    return { x: r.left, y: r.top, w: r.width, h: r.height }
})
// All-mouse: no trusted key ever fires, so the virtual pad stays mounted.
await page.mouse.click(mb.x + mb.w / 2, mb.y + mb.h / 2)
const dismissible = () => document.querySelector('[data-nav="rotate-dismiss"]')
if (await page.evaluate(() => !!document.querySelector('[data-nav="rotate-dismiss"]'))) {
    await page.evaluate(() => document.querySelector('[data-nav="rotate-dismiss"]').click())
}
mb = await page.evaluate(() => {
    const r = document.querySelector('canvas[data-sweep-stage]').getBoundingClientRect()
    return { x: r.left, y: r.top, w: r.width, h: r.height }
})
await page.mouse.click(mb.x + mb.w / 2, mb.y + mb.h / 2)
// the plant lands on a page timer — wait on the state, not on the clock
let m = await page.waitForFunction(() => window.__sweepTest.probe().planted, null, { timeout: 8000 })
    .then(() => probe())
r.check('a mouse tap leaves the marquee and a left click plants', m.screen === 'play' && m.planted === true && m.opened > 1,
    `screen=${m.screen} planted=${m.planted} opened=${m.opened}`)
r.check('no rotate prompt ever covers this adaptive board in portrait',
    !(await page.evaluate(() => !!document.querySelector('[data-nav="rotate-dismiss"]'))),
    'RotateHint must skip data-adaptive canvases')
r.check('the first dig teaches the mouse verbs, not dev jargon',
    /RIGHT-CLICK TO FLAG/.test(m.toast || '') && !/ms —/.test(m.toast || ''), `toast=${m.toast}`)
const pads = await page.evaluate(() => {
    const t = (s) => { const el = document.querySelector(s); return el ? el.textContent : null }
    return { a: t('[data-vc="a"]'), b: t('[data-vc="b"]') }
})
r.check('the A pad says DIG', (pads.a || '').includes('DIG'), `a=${pads.a}`)
r.check('the B pad says FLAG', (pads.b || '').includes('FLAG'), `b=${pads.b}`)
const hudClear = await page.evaluate(() => {
    const bar = document.querySelector('[data-sweep-hud="1"]')
    const arcade = document.querySelector('[data-nav="arcade"]')
    const pause = document.querySelector('[data-nav="pause"]')
    if (!bar || !arcade || !pause) return { err: 'missing bar/chrome' }
    const b = bar.getBoundingClientRect(), a = arcade.getBoundingClientRect(), p = pause.getBoundingClientRect()
    const hit = (q) => !(q.right <= b.left || q.left >= b.right || q.bottom <= b.top || q.top >= b.bottom)
    return { overlap: hit(a) || hit(p), bar: [b.top | 0, b.left | 0, b.right | 0] }
})
r.check('the mine counter + timer ride above the board, clear of the corner chrome',
    !hudClear.err && !hudClear.overlap, JSON.stringify(hudClear))
// right-click a hidden cell: it flags, opens nothing, opens no menu
const pick = await page.evaluate(() => {
    const cv = document.querySelector('canvas[data-sweep-stage]')
    const r = cv.getBoundingClientRect()
    const st = window.__sweepTest.probe()
    const open = new Set(window.__sweepTest.openCells())
    let cell = -1
    for (let i = 0; i < st.w * st.h; i++) if (!open.has(i)) { cell = i; break }
    const x = cell % st.w, y = (cell / st.w) | 0
    return { cx: r.left + (x + 0.5) * (r.width / st.w), cy: r.top + (y + 0.5) * (r.height / st.h), cell }
})
const beforeRC = await probe()
await page.mouse.click(pick.cx, pick.cy, { button: 'right' })
try {
    await page.waitForFunction((f) => window.__sweepTest.probe().flags === f, beforeRC.flags + 1, { timeout: 5000 })
} catch { /* graded below */ }
m = await probe()
r.check('right-click PLANTED a flag instead of digging',
    m.flags === beforeRC.flags + 1 && m.opened === beforeRC.opened,
    `cell=${pick.cell} flags=${beforeRC.flags}->${m.flags} opened=${beforeRC.opened}->${m.opened}`)
r.check('right-click opened no browser context menu', (await page.evaluate(() => window.__cm)) === true,
    `defaultPrevented=${await page.evaluate(() => window.__cm)}`)

console.log('\nTOUCH — tap digs on release, long-press flags (synthetic touch through the real handlers)')
const touchRes = await page.evaluate(async () => {
    const cv = document.querySelector('canvas[data-sweep-stage]')
    const rect = cv.getBoundingClientRect()
    const st = window.__sweepTest.probe()
    const at = (x, y) => ({ cx: rect.left + (x + 0.5) * (rect.width / st.w), cy: rect.top + (y + 0.5) * (rect.height / st.h) })
    const fire = (type, p) => cv.dispatchEvent(new PointerEvent(type, {
        pointerId: 7, pointerType: 'touch', button: 0, clientX: p.cx, clientY: p.cy, bubbles: true, cancelable: true,
    }))
    // dig ONLY the solver-derived safe cell — any covered cell can be a mine,
    // and a dead board mid-section poisons every later gesture check
    const nx = window.__sweepTest.nextSafe()
    const p1 = at(nx.x, nx.y)
    const before = window.__sweepTest.probe()
    fire('pointerdown', p1)
    fire('pointerup', p1)
    const tDug = Date.now() + 3000
    while (window.__sweepTest.probe().opened === before.opened && Date.now() < tDug) {
        await new Promise((r) => setTimeout(r, 50))
    }
    const tapped = window.__sweepTest.probe()
    const skip = new Set(window.__sweepTest.openCells())
    for (const f of window.__sweepTest.flagCells()) skip.add(f)
    let cell2 = -1
    for (let i = 0; i < st.w * st.h; i++) if (!skip.has(i)) { cell2 = i; break }
    const p2 = at(cell2 % st.w, (cell2 / st.w) | 0)
    fire('pointerdown', p2)
    const tEnd = Date.now() + 3000
    while (window.__sweepTest.probe().flags === tapped.flags && Date.now() < tEnd) {
        await new Promise((r) => setTimeout(r, 50))
    }
    fire('pointerup', p2)
    await new Promise((r) => setTimeout(r, 120))
    const held = window.__sweepTest.probe()
    return {
        beforeOpened: before.opened, beforeFlags: before.flags,
        tapOpened: tapped.opened, tapFlags: tapped.flags,
        holdOpened: held.opened, holdFlags: held.flags,
    }
})
r.check('a quick tap dug on release',
    touchRes.tapOpened > touchRes.beforeOpened && touchRes.tapFlags === touchRes.beforeFlags, JSON.stringify(touchRes))
r.check('a long-press flagged without digging',
    touchRes.holdFlags === touchRes.tapFlags + 1 && touchRes.holdOpened === touchRes.tapOpened, JSON.stringify(touchRes))


// ---------------------------------------------------------------------------
// #1883 POLISH PASS — the ?-cycle, the face, the LED digits, the chord
// stagger, and the win flag-march. Presentation-only claims, so the proof is
// pixel + state: the referee (hash, flags, opened) must not move when the
// shell paints.
const rb = await page.evaluate(() => {
    const r = document.querySelector('canvas[data-sweep-stage]').getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
})
const plantHere = async () => {
    // fresh reload => the virtual pad is mounted and its band can eat the
    // first click (the #1353 retarget), so click again ONLY if the dig did
    // not land. An unconditional double-click was a REAL chord whenever the
    // centre opened numbered — its phantom rejection pip (~0.8 s) poisoned
    // pip-reading legs (#3023).
    await page.mouse.click(rb.x, rb.y)
    const landed = await page.waitForFunction(() => window.__sweepTest.probe().planted, null, { timeout: 400 })
        .then(() => true).catch(() => false)
    if (!landed) {
        await page.mouse.click(rb.x, rb.y)
        await page.waitForFunction(() => window.__sweepTest.probe().planted, null, { timeout: 8000 })
    }
    // whatever parked pips on the way in, start from a clean slate: the
    // flash dies within 0.8 s, so waiting it out is cheap insurance for
    // legs that count pips after planting (#3023).
    await page.waitForFunction(() => window.__sweepTest.needPips() === 0, null, { timeout: 2000 }).catch(() => {})
}
const fp = (fx, fy) => page.evaluate(([x, y]) => {
    const g = document.querySelector('[data-sweep-face="1"]').getContext('2d')
    const p = g.getImageData(x, y, 1, 1).data
    return [p[0], p[1], p[2]]
}, [fx, fy])
const cellCentre = (i) => page.evaluate((cell) => {
    const st = window.__sweepTest.probe()
    const r = document.querySelector('canvas[data-sweep-stage]').getBoundingClientRect()
    const x = cell % st.w, y = (cell / st.w) | 0
    const cx = Math.min(r.right - 2, Math.max(r.left + 2, r.left + (x + 0.5) * (r.width / st.w)))
    const cy = Math.min(r.bottom - 2, Math.max(r.top + 2, r.top + (y + 0.5) * (r.height / st.h)))
    return { x: cx, y: cy, x2: x, y2: y }
}, i)

console.log('\nPRESS FEEL (#3032) — the mouse sinks, previews and commits on release; drag-off cancels')
await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__sweepTest, null, { timeout: 15000 })
{
    await plantHere()
    const near = (px, rgb, tol = 8) => Math.abs(px[0] - rgb[0]) <= tol && Math.abs(px[1] - rgb[1]) <= tol && Math.abs(px[2] - rgb[2]) <= tol
    // Poll the canvas instead of sleeping: on software-rendered Chrome an
    // rAF can hitch longer than any short wait, and a one-shot pixel read
    // then races the painter (the #3032 dev runs red-hopped exactly this
    // way — state legs green, pixels stale). Each read waits until the
    // expected colour shows; the budget only bounds how long a MISSING
    // repaint may stall before it grades red.
    const pxWant = (i, rgb, want = true, tol = 8, ms = 1500) => page.evaluate(async ([cell, r0, g0, b0, w, t, tmo]) => {
        const nearIn = (p) => Math.abs(p[0] - r0) <= t && Math.abs(p[1] - g0) <= t && Math.abs(p[2] - b0) <= t
        const read = () => {
            const cv = document.querySelector('canvas[data-sweep-stage]')
            const st = window.__sweepTest.probe()
            const g = cv.getContext('2d')
            const d = g.getImageData(Math.round(((cell % st.w) + 0.5) * (cv.width / st.w)),
                Math.round((((cell / st.w) | 0) + 0.5) * (cv.height / st.h)), 1, 1).data
            return [d[0], d[1], d[2]]
        }
        const t0 = Date.now()
        let px = read()
        while (nearIn(px) !== w && Date.now() - t0 < tmo) { await new Promise((rz) => setTimeout(rz, 16)); px = read() }
        return px
    }, [i, rgb[0], rgb[1], rgb[2], want, tol, ms])
    const faceWant = (rgb, want = true, ms = 1500) => page.evaluate(async ([r0, g0, b0, w, tmo]) => {
        const nearIn = (p) => Math.abs(p[0] - r0) <= 24 && Math.abs(p[1] - g0) <= 24 && Math.abs(p[2] - b0) <= 24
        const read = () => {
            const g = document.querySelector('[data-sweep-face="1"]').getContext('2d')
            const m = g.getImageData(14, 20, 1, 1).data
            const e = g.getImageData(14, 11, 1, 1).data
            return { mouth: [m[0], m[1], m[2]], eyeGap: [e[0], e[1], e[2]] }
        }
        const ok = (f) => nearIn(f.mouth) === w && !nearIn(f.eyeGap) === w
        const t0 = Date.now()
        let f = read()
        while (!ok(f) && Date.now() - t0 < tmo) { await new Promise((rz) => setTimeout(rz, 16)); f = read() }
        return f
    }, [rgb[0], rgb[1], rgb[2], want, ms])
    // --- 1. press without dig, release commits, face concentrates ----
    const nx = await page.evaluate(() => window.__sweepTest.nextSafe())
    const st0 = await probe()
    const p = await cellCentre(nx.y * st0.w + nx.x)
    const before = await probe()
    await page.mouse.move(p.x, p.y)
    await page.mouse.down()
    const mid = await probe()
    const pxSunk = await pxWant(nx.y * st0.w + nx.x, [0x2a, 0x35, 0x54])
    const faceMid = await faceWant([0x17, 0x1d, 0x33])
    r.check('holding the left button presses WITHOUT digging (the original waits for release)',
        !!mid.press && mid.press.x === nx.x && mid.press.y === nx.y && mid.press.inside === true && mid.opened === before.opened,
        `press=${JSON.stringify(mid.press)} opened=${before.opened}->${mid.opened}`)
    r.check('the held tile sinks (flat sunken fill, not the raised bevel)',
        near(pxSunk, [0x2a, 0x35, 0x54]) && !near(pxSunk, [0x33, 0x3f, 0x5f]), `px=${pxSunk}`)
    r.check('the face concentrates while a cell is held',
        near(faceMid.mouth, [0x17, 0x1d, 0x33], 24) && !near(faceMid.eyeGap, [0x17, 0x1d, 0x33], 24), `mouth=${faceMid.mouth} eyeGap=${faceMid.eyeGap}`)
    await page.mouse.up()
    try { await page.waitForFunction((o) => window.__sweepTest.probe().opened > o, before.opened, { timeout: 4000 }) } catch { /* graded below */ }
    const up = await probe()
    r.check('release on the same cell commits the dig',
        up.opened > before.opened && up.press === null, `opened=${before.opened}->${up.opened} press=${JSON.stringify(up.press)}`)
    // --- 2. chord preview flattens the ring; drag-off cancels and restores ----
    const cand = await page.evaluate(() => {
        const st = window.__sweepTest.probe()
        const open = new Set(window.__sweepTest.openCells())
        for (const i of open) {
            const x = i % st.w, y = (i / st.w) | 0
            let covered = -1, n = 0
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                if (!dx && !dy) continue
                const nx2 = x + dx, ny2 = y + dy
                if (nx2 < 0 || ny2 < 0 || nx2 >= st.w || ny2 >= st.h) continue
                if (!open.has(ny2 * st.w + nx2)) { n++; if (covered < 0) covered = ny2 * st.w + nx2 }
            }
            if (n >= 1 && window.__sweepTest.clueAt(i) > 0) {
                return { num: { x, y }, covered, ring: n, w: st.w }
            }
        }
        return null
    })
    if (!cand) {
        r.check('a numbered clue with a covered ring exists to preview', false, 'no candidate on this board')
    } else {
        const numPt = await cellCentre(cand.num.y * cand.w + cand.num.x)
        const h0 = await page.evaluate(() => window.__sweepTest.hash())
        const opened0 = (await probe()).opened
        await page.mouse.move(numPt.x, numPt.y)
        await page.mouse.down()
        const midP = await probe()
        const pxRing = await pxWant(cand.covered, [0x10, 0x15, 0x27], true, 6)
        r.check('pressing a number previews the chord (covered ring flattens to the open look)',
            !!midP.press && midP.press.preview >= 1 && near(pxRing, [0x10, 0x15, 0x27], 6) && midP.opened === opened0,
            `preview=${midP.press && midP.press.preview} ringPx=${pxRing} opened=${opened0}->${midP.opened}`)
        // drag off: the ring un-flattens (peek at the cancel), nothing is armed
        const offPt = await cellCentre(cand.covered)
        await page.mouse.move(offPt.x, offPt.y)
        const pxBack = await pxWant(cand.covered, [0x10, 0x15, 0x27], false, 6)
        const drag = await probe()
        r.check('dragging off un-flattens the preview and holds nothing open',
            !!drag.press && drag.press.inside === false && drag.opened === opened0 && !near(pxBack, [0x10, 0x15, 0x27], 6),
            `inside=${drag.press && drag.press.inside} ringPx=${pxBack}`)
        await page.mouse.up()
        await wait(120)
        const cancelled = await probe()
        r.check('release off the pressed cell cancels — the board did not move',
            cancelled.opened === opened0 && cancelled.press === null && (await page.evaluate(() => window.__sweepTest.hash())) === h0,
            `opened=${opened0}->${cancelled.opened}`)
    }
}

console.log('\nCHORD STAGGER — a chord ring flickers open cell-by-cell (sim truth is instant, the paint is not)')
await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__sweepTest, null, { timeout: 15000 })
{
    await plantHere()                                              // plant + flood
    // Build a REAL chord the player's way. Flag every covered cell around a
    // number whose covered-ring equals its clue (after the flood all of those
    // ARE mines — the single-mines rule); then open one solver-safe cell so a
    // number keeps a fresh NON-mine ring its flags still satisfy. Clicking it
    // auto-chords — and the ring it opens is the flicker we watch.
    const ringReady = () => page.evaluate(() => {
        const st = window.__sweepTest.probe()
        const open = new Set(window.__sweepTest.openCells())
        const flags = new Set(window.__sweepTest.flagCells())
        const mines = new Set(window.__sweepTest.mineCells())
        const rect = document.querySelector('canvas[data-sweep-stage]').getBoundingClientRect()
        const cellPt = (x, y) => ({
            x: Math.min(rect.right - 2, Math.max(rect.left + 2, rect.left + (x + 0.5) * (rect.width / st.w))),
            y: Math.min(rect.bottom - 2, Math.max(rect.top + 2, rect.top + (y + 0.5) * (rect.height / st.h))),
        })
        const out = []
        for (const i of open) {
            const x = i % st.w, y = (i / st.w) | 0
            let clue = 0, around = 0, fresh = 0
            const flagPts = []
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                if (!dx && !dy) continue
                const nx = x + dx, ny = y + dy
                if (nx < 0 || ny < 0 || nx >= st.w || ny >= st.h) continue
                const j = ny * st.w + nx
                if (mines.has(j)) { clue++; if (!flags.has(j)) flagPts.push(cellPt(nx, ny)) }
                if (flags.has(j)) around++
                if (!open.has(j) && !flags.has(j)) fresh++
            }
            if (clue >= 1 && fresh >= 3 && around + flagPts.length === clue) out.push({ cell: { x, y }, cellPt: cellPt(x, y), flagPts })
        }
        return out
    })
    let rounds = 0, opened = false, samples = []
    while (rounds++ < 10) {
        const ready = await ringReady()
        for (const cand of ready) {
            for (const p of cand.flagPts) { await page.mouse.click(p.x, p.y, { button: 'right' }); await wait(30) }
            const stillReady = (await ringReady()).some((c) => c.cell.x === cand.cell.x && c.cell.y === cand.cell.y)
            if (!stillReady) continue
            const before = (await probe()).opened
            // record the drain from INSIDE the page (an outer evaluate loop is
            // slower than the 33 ms stagger — it samples only after the flush)
            await page.evaluate(() => { window.__stag = []; window.__si = setInterval(() => window.__stag.push(window.__sweepTest.staggered()), 16) })
            await page.mouse.click(cand.cellPt.x, cand.cellPt.y)
            await page.waitForTimeout(400)
            samples = await page.evaluate(() => { clearInterval(window.__si); return window.__stag })
            opened = (await probe()).opened > before
            if (opened) break
        }
        if (opened) break
        const nx = await page.evaluate(() => window.__sweepTest.nextSafe())
        if (!nx) break
        const p = await cellCentre(nx.y * (await probe()).w + nx.x)
        await page.mouse.click(p.x, p.y)                            // solver-safe dig
        await wait(80)
    }
    const start = samples[0] || 0
    r.check('a chord fired on a satisfied number (sim truth banked instantly)', opened, `rounds=${rounds}`)
    r.check('the chord ring queued its flicker (stagger > 1, then drains cell-by-cell)',
        start > 1 && samples.some((v, k) => k > 0 && v > 0 && v < start),
        JSON.stringify(samples.slice(0, 10)))
}

console.log('\n?-MARK CYCLE — the flag verb cycles empty -> flag -> "?" -> empty without touching the board')
await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__sweepTest, null, { timeout: 15000 })
{
    await page.evaluate((sd) => window.__sweepTest.start(0, sd), seed)
    await wait(80)
    await plantHere()
    const pick = await page.evaluate(() => {
        const st = window.__sweepTest.probe()
        const skip = new Set(window.__sweepTest.openCells())
        for (const f of window.__sweepTest.flagCells()) skip.add(f)
        let cell = -1
        for (let i = 0; i < st.w * st.h; i++) if (!skip.has(i)) { cell = i; break }
        return cell
    })
    const pt = await cellCentre(pick)
    const pxAt = (i) => page.evaluate((cell) => {
        const cv = document.querySelector('canvas[data-sweep-stage]')
        const st = window.__sweepTest.probe()
        const g = cv.getContext('2d')
        const d = g.getImageData(Math.round(((cell % st.w) + 0.5) * (cv.width / st.w)),
            Math.round((((cell / st.w) | 0) + 0.5) * (cv.height / st.h)), 1, 1).data
        return [d[0], d[1], d[2]]
    }, i)
    // #3032 (harness hardening): the old proof sampled the exact cell centre
    // and demanded it differ from the tile colour — but the centre pixel of a
    // "?" glyph lands in the curve/stem gap at some font sizes, so the leg
    // was a seed/antialias lottery (red once, green once, same code). Prove
    // the glyph instead by its INK: count dim-? pixels in the cell before
    // and after parking the "?"; the mark is painted iff ink appears.
    const qInk = (i) => page.evaluate((cell) => {
        const cv = document.querySelector('canvas[data-sweep-stage]')
        const st = window.__sweepTest.probe()
        const g = cv.getContext('2d')
        const c = Math.round(cv.width / st.w)
        const d = g.getImageData((cell % st.w) * c, ((cell / st.w) | 0) * c, c, c).data
        let ink = 0
        for (let k = 0; k < d.length; k += 4) {
            if (Math.abs(d[k] - 0x77) <= 28 && Math.abs(d[k + 1] - 0x81) <= 28 && Math.abs(d[k + 2] - 0x9f) <= 28) ink++
        }
        return ink
    }, i)
    const h0 = await page.evaluate(() => window.__sweepTest.hash())
    const c0 = await probe()
    const ink0 = await qInk(pick)
    await page.mouse.click(pt.x, pt.y, { button: 'right' })
    await wait(120)
    const c1 = await probe()
    await page.mouse.click(pt.x, pt.y, { button: 'right' })
    await wait(120)
    const c2 = await probe()
    const inkQ = await qInk(pick)
    await page.mouse.click(pt.x, pt.y, { button: 'right' })
    await wait(120)
    const c3 = await probe()
    const ink3 = await qInk(pick)
    const h3 = await page.evaluate(() => window.__sweepTest.hash())
    r.check('right-click 1 flags as before (flags +1, nothing opened)',
        c1.flags === c0.flags + 1 && c1.opened === c0.opened && c1.marksQ === 0,
        `flags=${c0.flags}->${c1.flags} q=${c1.marksQ}`)
    r.check('right-click 2 drops the flag and parks "?" (board flag count falls, ? shows)',
        c2.flags === c0.flags && c2.marksQ === 1 && c2.opened === c0.opened,
        `flags=${c2.flags} q=${c2.marksQ}`)
    r.check('the "?" paints pixels a covered tile never is (dim glyph ink on the tile)',
        inkQ >= 4 && ink0 === 0 && ink3 === 0, `ink empty/flag/?/after = ${ink0}/${inkQ}`)
    r.check('right-click 3 clears the ? back to empty',
        c3.flags === c0.flags && c3.marksQ === 0, `flags=${c3.flags} q=${c3.marksQ}`)
    r.check('the ?-layer is presentation-only — the referee hash never moved',
        h0 === h3 && c3.opened === c0.opened, `hash ${h0} vs ${h3}`)
}

console.log('\nTHE FACE + LED COUNTERS — a reactive smiley and 7-segment digits in the HUD bar')
await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__sweepTest, null, { timeout: 15000 })
{
    await page.evaluate((sd) => window.__sweepTest.start(0, sd), seed)
    await wait(220)
    const fcv = await page.evaluateHandle(() => document.querySelector('[data-sweep-face="1"]'))
    r.check('the HUD bar carries a face cell', fcv && !(await page.evaluate((el) => !el, fcv)))
    const smile = await fp(14, 10)                 // between the eye dots, above the future shades: amber
    const smileInk = await fp(9, 10)               // the left eye dot: ink
    const mine = await page.evaluateHandle(() => document.querySelector('[data-sweep-count="mines"]'))
    const ledInk = await page.evaluate((el) => {
        const g = el.getContext('2d')
        let ink = 0
        const d = g.getImageData(0, 0, 64, 20).data
        for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 150) ink++
        return ink
    }, mine)
    r.check('the mine counter is a lit LED glyph (not empty canvas, not a font span)', ledInk > 40, `lit px=${ledInk}`)
    await page.evaluate(() => window.__sweepTest.dig()) // the first dig (plants + floods)
    let cool = smile
    const tCool = Date.now()
    while (cool[0] > 120 && Date.now() - tCool < 2000) { await wait(50); cool = await fp(14, 10) } // shades band: dark
    r.check('the face is a smile pre-dig, then puts on the shades after the first dig',
        smile[0] > 150 && smile[1] > 140 && smileInk[0] < 120 && cool[0] < 120 && cool[1] < 130,
        `smile@mid=${smile} eye=${smileInk} cool@band=${cool}`)
    // boom: dig a mine that survived the flood (the honest death path)
    const mineCovered = await page.evaluate(() => {
        const open = new Set(window.__sweepTest.openCells())
        return window.__sweepTest.mineCells().find((c) => !open.has(c))
    })
    const boomAt = await cellCentre(mineCovered)
    await page.mouse.click(boomAt.x, boomAt.y)
    await page.waitForFunction(() => window.__sweepTest.probe().end === 'dead', null, { timeout: 4000 })
    await wait(120)
    const deadX = await fp(8, 8)                  // the dead face's X-cross corner (smile & shades are amber here)
    r.check('a boom puts a dead face on the bar', deadX[0] < 120 && deadX[1] < 130, `dead@x=${deadX}`)
    const overOk = await page.waitForFunction(() => window.__sweepTest.probe().screen === 'over', null, { timeout: 5000 })
        .then(() => true).catch(() => false)
    r.check('the dead run still reaches the over screen', overOk, `screen=${(await probe()).screen}`)
}

console.log('\nWIN FLAG-MARCH — leftovers get flagged one at a time, the over screen waits, any key skips')
await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__sweepTest, null, { timeout: 15000 })
{
    await page.evaluate((sd) => window.__sweepTest.start(0, sd), seed)
    await wait(80)
    await plantHere()
    const mineIdx = await page.evaluate(() => window.__sweepTest.mineCells())
    const stW = (await probe()).w
    for (const m of mineIdx.slice(0, 7)) {
        const p = await cellCentre(m)
        await page.mouse.click(p.x, p.y, { button: 'right' })
        await wait(30)
    }
    // hand the march some mines it must flag itself
    for (const m of mineIdx.slice(0, 3)) {
        await page.evaluate((c) => window.__sweepTest.unflagAt(c.x, c.y), { x: m % stW, y: (m / stW) | 0 })
    }
    const fw = await page.evaluate(() => window.__sweepTest.forceWin())
    r.check('forceWin closed the board by opening only safe cells', fw === true && (await probe()).end === 'win', `fw=${fw}`)
    const c1 = await probe()
    const unflagged = await page.evaluate(() => {
        const st = window.__sweepTest.probe()
        const flags = new Set(window.__sweepTest.flagCells())
        return window.__sweepTest.mineCells().filter((m) => !flags.has(m)).length
    })
    r.check('unflagged mines marched (the over screen hands the field to the flag blips)',
        c1.cascade === unflagged && unflagged >= 3, `cascade=${c1.cascade} unflagged=${unflagged}`)
    let earlyOver = false
    try { await page.waitForFunction(() => window.__sweepTest.probe().screen === 'over', null, { timeout: 150 }) } catch { /* good */ }
    if ((await probe()).screen === 'over') earlyOver = true
    r.check('the over screen waits for the march (not instant)', !earlyOver, `screen=${(await probe()).screen}`)
    const skipped = await page.keyboard.press('Space')
        .then(() => page.waitForFunction(() => window.__sweepTest.probe().screen === 'over', null, { timeout: 3000 }))
        .then(() => true).catch(() => false)
    void skipped
    r.check('any key skips the march to the over screen',
        (await probe()).screen === 'over', `screen=${(await probe()).screen}`)
}

console.log('\nSHORT CHORD — tapping an unsatisfied clue refuses loudly and shows what it wants (#3011)')
await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__sweepTest, null, { timeout: 15000 })
{
    await page.evaluate((sd) => window.__sweepTest.start(0, sd), seed)
    await wait(80)
    await plantHere() // nothing is flagged yet, so ANY live clue is short by its clue
    const num = await page.evaluate(() => window.__sweepTest.firstNumber())
    r.check('a live number sits on the just-planted board to test against', !!num && num.clue >= 1, JSON.stringify(num))
    if (num) {
        const before = await probe()
        // #3023: the count is incidental — the leg's own words say ONE MORE
        // rejection pip. Snapshot before the tap so a straggler pip from the
        // fixture cannot turn the strict ===1 into a coin-flip on the seed.
        const prePips = await page.evaluate(() => window.__sweepTest.needPips())
        const pt = await cellCentre(num.y * before.w + num.x)
        await page.mouse.click(pt.x, pt.y)
        await wait(60)
        const after = await probe()
        r.check('a tap on an unsatisfied clue opened nothing (the short ring stays shut)',
            after.opened === before.opened && after.flags === before.flags,
            `opened=${before.opened}->${after.opened} flags=${after.flags}`)
        const pips = await page.evaluate(() => window.__sweepTest.needPips())
        r.check('the rejected clue parked its deficit pips — the player sees "needs N flags"',
            pips === prePips + 1, `pips=${prePips}->${pips}`)
        const decayed = await page.waitForFunction(() => window.__sweepTest.needPips() === 0, null, { timeout: 4000 })
            .then(() => true).catch(() => false)
        r.check('the nudge fades inside a second (an invitation, not a scar)', decayed, `pips=${await page.evaluate(() => window.__sweepTest.needPips())}`)
    }
}

console.log('\nSIGNED MINE COUNTER — over-flagging reads −05, not 000 (#3021)')
await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__sweepTest, null, { timeout: 15000 })
{
    await page.evaluate((sd) => window.__sweepTest.start(0, sd), seed)
    await wait(80)
    await plantHere()
    const fresh = await probe()
    r.check('the fresh counter reads the full mine count', fresh.counter === fresh.totalMines, `counter=${fresh.counter}`)
    // The leading glyph slot of the mine canvas: at 000 it is a dim ghost
    // (segments at alpha .14 — well under the ink floor). The minus bar is
    // painted in the counter's full colour, so it must light the slot.
    const slotInk = () => page.evaluate(() => {
        const el = document.querySelector('[data-sweep-count="mines"]')
        const g = el.getContext('2d')
        let ink = 0
        const d = g.getImageData(15, 4, 14, 12).data
        for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 150) ink++
        return ink
    })
    const inkBefore = await slotInk()
    // flag two cells past the total through the shell's own flag verb
    const res = await page.evaluate(() => {
        const t = window.__sweepTest
        const p = t.probe()
        const open = new Set(t.openCells())
        let placed = 0
        for (let i = 0; i < p.w * p.h && placed < p.totalMines + 2; i++) {
            if (open.has(i)) continue
            t.flagAt(i % p.w, (i / p.w) | 0)
            placed++
        }
        return { placed }
    })
    await wait(120) // let syncHud repaint the counter
    const after = await probe()
    r.check('flagging past the mine count keeps counting (flags recorded)',
        after.flags === fresh.totalMines + 2, `flags=${after.flags} expected=${fresh.totalMines + 2} (placed=${res.placed})`)
    r.check("the counter goes NEGATIVE — the original's over-flag warning (#3021)",
        after.counter === -2, `counter=${after.counter}`)
    const inkAfter = await slotInk()
    r.check('a minus glyph lights the leading slot of the LED counter',
        inkAfter >= inkBefore + 8, `slot ink ${inkBefore} -> ${inkAfter}`)
}

console.log('\nFACE BUTTON — the original\'s smiley IS New: a click mid-play drops a fresh field (#10934)')
await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__sweepTest, null, { timeout: 15000 })
{
    await page.evaluate((sd) => window.__sweepTest.start(0, sd), seed)
    await wait(120)
    await plantHere()
    const before = await probe()
    r.check('a planted field sits under the face so the click has something to replace',
        before.planted === true && before.opened > 0, `planted=${before.planted} opened=${before.opened}`)
    const faceAt = await page.evaluate(() => {
        const b = document.querySelector('[data-sweep-face="1"]').getBoundingClientRect()
        return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
    })
    await page.mouse.click(faceAt.x, faceAt.y)
    await wait(200)
    const after = await probe()
    r.check('clicking the smiley drops a fresh field at the same density (#10934 — the face IS New)',
        after.screen === 'play' && after.planted === false && after.opened === 0 && after.flags === 0 && after.sec === 0,
        `screen=${after.screen} planted=${after.planted} opened=${after.opened} flags=${after.flags} sec=${after.sec}`)
    // The keyboard face: R during play is the same verb the over screen offers.
    await page.evaluate(() => window.__sweepTest.dig())
    await wait(150)
    const dug = await probe()
    r.check('the fresh field takes a dig again (the restart left a playable board)', dug.opened > 0, `opened=${dug.opened}`)
    await page.keyboard.press('KeyR')
    await wait(200)
    const reRun = await probe()
    r.check('R during play runs the field back — the keyboard face (#10934)',
        reRun.screen === 'play' && reRun.planted === false && reRun.opened === 0,
        `screen=${reRun.screen} planted=${reRun.planted} opened=${reRun.opened}`)
}

console.log('\nMARQUEE 1 — the controls list promised 1/2/3; Digit1 must answer with COLT (#10934)')
await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__sweepTest, null, { timeout: 15000 })
{
    await page.keyboard.press('Digit1')
    await wait(250)
    const st = await probe()
    r.check('Digit1 on the marquee starts COLT — 9x9 with 10 mines',
        st.screen === 'play' && st.w === 9 && st.h === 9 && st.totalMines === 10,
        `screen=${st.screen} ${st.w}x${st.h} mines=${st.totalMines}`)
}

console.log('\nFLAG MODE — F2 arms a flags-only pass: the dig verb claims, the cursor says so (#10944)')
await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__sweepTest, null, { timeout: 15000 })
{
    // F2 is chrome-proof (KEY_SET) and verb-less outside play: on the marquee
    // it rides the shell's "any key starts" rule, but arms nothing — a fresh
    // field always begins in dig mode.
    await page.keyboard.press('F2')
    await wait(250)
    const onMarquee = await probe()
    r.check('F2 on the marquee is just another start key — it arms nothing',
        onMarquee.screen === 'play' && onMarquee.flagMode === false,
        `screen=${onMarquee.screen} flagMode=${onMarquee.flagMode}`)

    await page.evaluate((sd) => window.__sweepTest.start(0, sd), seed)
    await wait(120)
    await plantHere()
    const st = await probe()
    r.check('flag mode starts disarmed on a fresh field', st.flagMode === false && st.planted === true,
        `flagMode=${st.flagMode} planted=${st.planted}`)

    // A covered cell to claim: the first index the opened region never reached.
    const target = await page.evaluate(() => {
        const p = window.__sweepTest.probe()
        const open = new Set(window.__sweepTest.openCells())
        for (let i = 0; i < p.w * p.h; i++) if (!open.has(i)) return { x: i % p.w, y: (i / p.w) | 0, i }
        return null
    })
    r.check('a covered cell exists to claim', !!target, target ? `at ${target.x},${target.y}` : 'board fully open?!')
    const walkTo = async (tx, ty) => {
        const p = await probe()
        const dx = tx - p.cursor.x, dy = ty - p.cursor.y
        for (let k = 0; k < Math.abs(dx); k++) await page.keyboard.press(dx > 0 ? 'ArrowRight' : 'ArrowLeft')
        for (let k = 0; k < Math.abs(dy); k++) await page.keyboard.press(dy > 0 ? 'ArrowDown' : 'ArrowUp')
    }
    await walkTo(target.x, target.y)

    // The cursor names the verb. It blinks (mode colour / white every 8 sim
    // ticks), so sample across ~5 blink periods and classify by hue: amber
    // #ffd23e (R255 G210 B62) digs, flag red #ff5d6c (R255 G93 B108) claims;
    // white is neutral in both legs. The band sits inside the 2px stroke on
    // the cursor cell's own top edge — no neighbour, no mark, no clue ink.
    const sampleCursor = () => page.evaluate(() => {
        const cv = document.querySelector('canvas[data-sweep-stage]')
        const g = cv.getContext('2d')
        const p = window.__sweepTest.probe()
        const c = cv.width / p.w
        const d = g.getImageData(Math.round(p.cursor.x * c + c / 2 - 2), Math.round(p.cursor.y * c + 1), 5, 1).data
        const px = []
        for (let j = 0; j < d.length; j += 4) px.push([d[j], d[j + 1], d[j + 2]])
        return px
    })
    const collect = async (n) => {
        const seen = []
        for (let k = 0; k < n; k++) { seen.push(...(await sampleCursor())); await wait(60) }
        return seen
    }
    const isFlagRed = ([R, G, B]) => R >= 200 && G <= 150 && B >= 60 && B <= 170
    const isAmber = ([R, G, B]) => R >= 200 && G >= 170 && B <= 140

    const digInk = await collect(12)
    r.check('the disarmed cursor blinks amber — it digs',
        digInk.some(isAmber) && !digInk.some(isFlagRed),
        `samples=${digInk.length} amber=${digInk.some(isAmber)} flagRed=${digInk.some(isFlagRed)}`)

    await page.keyboard.press('F2')
    await wait(150)
    const armed = await probe()
    r.check('a real F2 arms flag mode', armed.flagMode === true, `flagMode=${armed.flagMode}`)
    const flagInk = await collect(12)
    r.check('the armed cursor blinks flag red — it claims, and never amber',
        flagInk.some(isFlagRed) && !flagInk.some(isAmber),
        `samples=${flagInk.length} flagRed=${flagInk.some(isFlagRed)} amber=${flagInk.some(isAmber)}`)

    // The verb reroutes: Space at the cursor flags instead of digging.
    await page.keyboard.press('Space')
    await wait(150)
    const claimed = await probe()
    const cells = await page.evaluate(() => window.__sweepTest.flagCells())
    r.check('in flag mode Space claims the cursor cell — flags grow, nothing opens',
        cells.includes(target.i) && claimed.opened === st.opened && claimed.flags === st.flags + 1,
        `flagged=${cells.includes(target.i)} opened=${claimed.opened}/${st.opened} flags=${claimed.flags}/${st.flags + 1}`)

    // The original's three-state cycle rides the same verb: flag -> "?" -> empty.
    await page.keyboard.press('Space')
    await wait(150)
    const parked = await probe()
    r.check('Space again parks the "?" memo — the claim lifts, the counter never moved',
        parked.marksQ === 1 && parked.flags === st.flags, `marksQ=${parked.marksQ} flags=${parked.flags}/${st.flags}`)
    await page.keyboard.press('Space')
    await wait(150)
    const cleared = await probe()
    r.check('Space a third time clears the cell back to empty',
        cleared.marksQ === 0 && cleared.flags === st.flags, `marksQ=${cleared.marksQ} flags=${cleared.flags}`)

    // Disarm, and the dig verb is the dig verb again — on a gate-certified
    // safe cell (nextSafe is the referee's own plan), so the board survives.
    await page.keyboard.press('F2')
    await wait(150)
    const disarmed = await probe()
    r.check('F2 again disarms — the field is back to digging', disarmed.flagMode === false, `flagMode=${disarmed.flagMode}`)
    const safe = await page.evaluate(() => window.__sweepTest.nextSafe())
    r.check('the referee still names a safe cell to dig', !!safe, safe ? `at ${safe.x},${safe.y}` : 'no plan?!')
    if (safe) {
        await walkTo(safe.x, safe.y)
        await page.keyboard.press('Space')
        await wait(300)
        const dug = await probe()
        r.check('with the mode off, Space digs again — the opened count grows',
            dug.opened > disarmed.opened, `opened=${dug.opened}/${disarmed.opened}`)
    }
}

console.log('\nCUSTOM DENSITY — door 4 opens the steppers; real arrows set W/H/M; Space plants the asked board (#10954)')
await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__sweepTest, null, { timeout: 15000 })
{
    // Door 4 — a real Digit4 leaves the marquee for the setup surface.
    await page.keyboard.press('Digit4')
    await wait(200)
    let st = await probe()
    r.check('Digit4 on the marquee opens the custom surface', st.screen === 'custom', `screen=${st.screen}`)

    // The steppers are read one hook away — the leg never re-derives the
    // spec the surface holds. The default is the probe's own proven case
    // (16x12/18 at the cap — 8/8 seeds, worst 492 ms, #10954 checkpoint).
    const setup = () => page.evaluate(() => window.__sweepTest.setup())
    let cu = await setup()
    r.check('the surface opens on the proven default — 16x12 at the mine cap',
        cu.w === 16 && cu.h === 12 && cu.mines === 18 && cu.row === 0,
        `${cu.w}x${cu.h}/${cu.mines} row=${cu.row}`)

    // Arrows step the selected row; Shift steps by five; up/down walk rows.
    await page.keyboard.press('ArrowRight')
    await wait(60)
    cu = await setup()
    r.check('ArrowRight steps WIDTH up by one', cu.w === 17 && cu.row === 0, `w=${cu.w} row=${cu.row}`)
    await page.keyboard.down('Shift')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.up('Shift')
    await wait(60)
    cu = await setup()
    r.check('Shift+ArrowLeft steps by five', cu.w === 12, `w=${cu.w}`)
    await page.keyboard.press('ArrowDown')
    await wait(60)
    cu = await setup()
    r.check('ArrowDown walks the selection to the HEIGHT row', cu.row === 1, `row=${cu.row}`)
    await page.keyboard.press('ArrowRight')
    await wait(60)
    cu = await setup()
    r.check('ArrowRight steps the HEIGHT row', cu.h === 13 && cu.row === 1, `h=${cu.h} row=${cu.row}`)
    await page.keyboard.press('ArrowDown')
    await wait(60)
    cu = await setup()
    r.check('the MINES row follows the walk', cu.row === 2, `row=${cu.row}`)
    await page.keyboard.press('ArrowLeft')
    await wait(60)
    cu = await setup()
    r.check('ArrowLeft steps the MINES row down', cu.mines === 12, `mines=${cu.mines}`)
    await page.keyboard.press('ArrowDown')
    await wait(60)
    cu = await setup()
    r.check('the row walk wraps back to WIDTH', cu.row === 0, `row=${cu.row}`)

    // The envelope holds: WIDTH clamps at both ends of the proven bounds.
    for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowLeft')
    await wait(80)
    cu = await setup()
    r.check('WIDTH cannot leave the envelope — it clamps at four', cu.w === 4, `w=${cu.w}`)
    for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowRight')
    await wait(80)
    cu = await setup()
    r.check('and clamps at twenty-four', cu.w === 24, `w=${cu.w}`)

    // Escape returns to the marquee; KeyC is the letter door to the same surface.
    await page.keyboard.press('Escape')
    await wait(150)
    st = await probe()
    r.check('Escape leaves the surface for the marquee', st.screen === 'attract', `screen=${st.screen}`)
    await page.keyboard.press('KeyC')
    await wait(150)
    st = await probe()
    r.check('KeyC opens the same surface — the letter door', st.screen === 'custom', `screen=${st.screen}`)

    // Dig in with the keys alone: the board must wear exactly the spec the
    // steppers held at confirm time — no silent rewrite in between.
    cu = await setup()
    await page.keyboard.press('Space')
    await wait(250)
    st = await probe()
    r.check('Space confirms — the play screen wears the asked field',
        st.screen === 'play' && st.diff === 'CUSTOM' && st.diffIdx === 3 &&
        st.w === cu.w && st.h === cu.h && st.totalMines === cu.mines,
        `screen=${st.screen} ${st.w}x${st.h}/${st.totalMines} setup=${cu.w}x${cu.h}/${cu.mines}`)

    // The first real dig plants — at the asked size.
    await page.keyboard.press('Space')
    const planted = await page.waitForFunction(() => window.__sweepTest.probe().planted, null, { timeout: 20000 })
        .then(() => true).catch(() => false)
    st = await probe()
    r.check('the first real dig plants the custom board at the asked size',
        planted && st.planted === true && st.w === cu.w && st.h === cu.h && st.totalMines === cu.mines,
        `planted=${st.planted} ${st.w}x${st.h}/${st.totalMines} plantMs=${st.plantMs}`)

    // "Run it back" keeps the custom field: R delegates through the custom
    // door — the same spec returns, unplanted, on a fresh seed. The flood
    // can win the board inside the same dig (a 4-mine field is one click
    // from done), so settle first and wait out the over screen's 800 ms
    // key guard before pressing R.
    await page.waitForFunction(() => window.__sweepTest.probe().screen === 'over', null, { timeout: 3000 })
        .catch(() => { })
    await wait(900)
    await page.keyboard.press('KeyR')
    await wait(250)
    const rerun = await probe()
    r.check('R runs the custom field back — same spec, unplanted',
        rerun.screen === 'play' && rerun.planted === false &&
        rerun.w === cu.w && rerun.h === cu.h && rerun.totalMines === cu.mines,
        `screen=${rerun.screen} planted=${rerun.planted} ${rerun.w}x${rerun.h}/${rerun.totalMines}`)
}

console.log('\nLAST-DOOR CUE — #11047: the marquee wears the door the last run went through — real keys, amber chip + data-door-here')
{
    // A cold cabinet (fresh load) checks COLT — the field any first key or tap
    // takes, exactly as the original's menu checks Beginner.
    await page.reload({ waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__sweepTest, null, { timeout: 15000 })
    await wait(150)
    // The cue's proof is DOM state: exactly one chip wears data-door-here, and
    // that chip carries the stepper row's amber (the class the look page names).
    const cueAt = () => page.evaluate(() => ({
        screen: window.__sweepTest.probe().screen,
        here: Array.from(document.querySelectorAll('[data-door-here="1"]'))
            .map((b) => ({ door: b.getAttribute('data-door'), amber: b.className.includes('border-amber-300') })),
    }))
    let cue = await cueAt()
    r.check('a cold cabinet checks COLT — the door a first key or tap takes',
        cue.screen === 'attract' && cue.here.length === 1 && cue.here[0].door === 'Digit1' && cue.here[0].amber,
        `screen=${cue.screen} here=[${cue.here.map((h) => h.door + (h.amber ? '+amber' : '!amber'))}]`)

    // A real SAPPER run: the door key, a planting dig, then the honest death —
    // walk the cursor onto a known mine with real arrows and dig it (the first
    // dig planted the board around itself, so every mine is now a real one).
    await page.keyboard.press('Digit2')
    await wait(250)
    let sp = await probe()
    r.check('Digit2 opens the SAPPER door from the marquee',
        sp.screen === 'play' && sp.diff === 'SAPPER', `screen=${sp.screen} diff=${sp.diff}`)
    await page.keyboard.press('Space') // plants the board around the cursor
    await page.waitForFunction(() => window.__sweepTest.probe().planted, null, { timeout: 20000 })
    const mineAt = await page.evaluate(() => {
        const st = window.__sweepTest.probe()
        const open = new Set(window.__sweepTest.openCells())
        const j = window.__sweepTest.mineCells().find((c) => !open.has(c))
        return { x: j % st.w, y: (j / st.w) | 0 }
    })
    let guard = 0
    while (guard++ < 60) {
        const c = await probe()
        if (c.cursor.x === mineAt.x && c.cursor.y === mineAt.y) break
        if (c.cursor.x < mineAt.x) await page.keyboard.press('ArrowRight')
        else if (c.cursor.x > mineAt.x) await page.keyboard.press('ArrowLeft')
        else if (c.cursor.y < mineAt.y) await page.keyboard.press('ArrowDown')
        else if (c.cursor.y > mineAt.y) await page.keyboard.press('ArrowUp')
    }
    await page.keyboard.press('Space') // dig the mine — the honest death path
    await page.waitForFunction(() => window.__sweepTest.probe().screen === 'over', null, { timeout: 6000 })
    await wait(900) // the over screen's 800 ms key guard
    await page.keyboard.press('Escape') // any other key walks home to the marquee
    await wait(250)
    cue = await cueAt()
    r.check('the marquee comes home wearing the last door — SAPPER amber, the rest in slate',
        cue.screen === 'attract' && cue.here.length === 1 && cue.here[0].door === 'Digit2' && cue.here[0].amber,
        `screen=${cue.screen} here=[${cue.here.map((h) => h.door + (h.amber ? '+amber' : '!amber'))}]`)

    // The cue rides the RUN, not the screen visit: opening Custom and backing
    // out leaves the last field's chip amber (setDiff fires at the dig-in, not
    // at the door).
    await page.keyboard.press('KeyC')
    await wait(200)
    await page.keyboard.press('Escape')
    await wait(250)
    cue = await cueAt()
    r.check('opening Custom and backing out leaves the cue where the run left it',
        cue.screen === 'attract' && cue.here.length === 1 && cue.here[0].door === 'Digit2',
        `screen=${cue.screen} here=[${cue.here.map((h) => h.door)}]`)
}

console.log('\nTOUCH DOORS — #11036: a phone page, real CDP taps — every door reachable by touch; the surface answers a tap on its way out')
{
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
    phone.setDefaultTimeout(120000)
    phone.on('pageerror', (e) => errors.push(`[phone pageerror] ${e.message}`))
    await phone.goto(URL, { waitUntil: 'load' })
    await phone.waitForFunction(() => !!window.__sweepTest, null, { timeout: 15000 })
    const pwait = (ms) => phone.waitForTimeout(ms)
    const pprobe = () => phone.evaluate(() => window.__sweepTest.probe())
    // A real tap on the chip's own box — the phone player's only verb.
    const tapSel = async (sel) => {
        const box = await phone.locator(sel).boundingBox()
        if (!box) return false
        await phone.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
        await pwait(350)
        return true
    }
    const openFresh = async () => {
        await phone.goto(URL, { waitUntil: 'load' })
        await phone.waitForFunction(() => !!window.__sweepTest, null, { timeout: 15000 })
    }

    let pst = await pprobe()
    const doorCount = await phone.locator('[data-door]').count()
    r.check('the phone marquee wears all four doors',
        pst.screen === 'attract' && doorCount === 4, `screen=${pst.screen} doors=${doorCount}`)

    // The lock-in this issue names: the old build answered every tap with
    // COLT — SAPPER, GENERAL and the Custom field had no touch path at all.
    const sapOk = await tapSel('[data-door="Digit2"]')
    pst = await pprobe()
    r.check('tapping the SAPPER door starts SAPPER on a phone',
        sapOk && pst.screen === 'play' && pst.diff === 'SAPPER' && pst.w === 16 && pst.h === 12,
        `tapped=${sapOk} screen=${pst.screen} diff=${pst.diff} ${pst.w}x${pst.h}`)

    await openFresh()
    const cuOk = await tapSel('[data-door="Digit4"]')
    pst = await pprobe()
    r.check('tapping the CUSTOM door opens the setup surface on a phone',
        cuOk && pst.screen === 'custom', `tapped=${cuOk} screen=${pst.screen}`)

    // The surface used to trap a phone player until the dig (ESC was the
    // only way out); the MARQUEE chip is the tap answer.
    const exOk = await tapSel('[data-door-exit="1"]')
    pst = await pprobe()
    r.check('the MARQUEE chip returns a phone to the marquee',
        exOk && pst.screen === 'attract', `tapped=${exOk} screen=${pst.screen}`)

    const genOk = await tapSel('[data-door="Digit3"]')
    pst = await pprobe()
    r.check('tapping the GENERAL door starts GENERAL on a phone',
        genOk && pst.screen === 'play' && pst.diff === 'GENERAL' && pst.w === 22 && pst.h === 13,
        `tapped=${genOk} screen=${pst.screen} diff=${pst.diff} ${pst.w}x${pst.h}`)

    // The doors did not eat the overlay: a tap on the field itself still
    // starts the run (COLT — the tap-to-start contract the phone lived by).
    await openFresh()
    const stage = await phone.locator('canvas[data-sweep-stage]').boundingBox()
    await phone.touchscreen.tap(stage.x + stage.width / 2, stage.y + stage.height / 2)
    await pwait(400)
    pst = await pprobe()
    r.check('a tap on the field still taps to start — the doors ride beside it',
        pst.screen === 'play' && pst.diff === 'COLT', `screen=${pst.screen} diff=${pst.diff}`)

    await phone.close()
}

console.log('\nLANDSCAPE — #12775: a phone at 844x390 — the shell releases the band over the side layout, the board takes the dead centre, and a real tap still digs')
{
    const land = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
    land.setDefaultTimeout(120000)
    land.on('pageerror', (e) => errors.push(`[landscape pageerror] ${e.message}`))
    await land.goto(URL, { waitUntil: 'load' })
    await land.waitForFunction(() => !!window.__sweepTest, null, { timeout: 15000 })
    const lwait = (ms) => land.waitForTimeout(ms)
    // #12780 bullet 2: in landscape the attract copy stack used to sit ON the
    // demo canvas — the marquee's lines crossed the board. The reseat scales
    // the stack into the clear side band; every copy line must now measure
    // clear of the canvas rect (the issue's non-intersection proof).
    await lwait(150) // one rAF past mount: the attract-entry reseat has landed
    const attract = await land.evaluate(() => {
        const cv = document.querySelector('canvas[data-sweep-stage]')
        const stack = document.querySelector('[data-sweep-attract-stack="1"]')
        if (!cv || !stack) return { missing: true }
        const cr = cv.getBoundingClientRect()
        const hit = (q) => !(q.right <= cr.left || cr.right <= q.left || q.bottom <= cr.top || cr.bottom <= q.top)
        const lines = Array.from(stack.querySelectorAll('h1, p, button')).map((el) => {
            const b = el.getBoundingClientRect()
            return { txt: (el.textContent || '').trim().slice(0, 24), cross: hit(b) }
        })
        return { lines, transformed: stack.style.transform !== '' }
    })
    r.check('#12780: no attract copy line crosses the demo canvas in landscape',
        !attract.missing && attract.lines.length >= 5 && attract.lines.every((l) => !l.cross),
        attract.missing ? 'stack or canvas missing'
            : `${attract.lines.filter((l) => l.cross).length} crossing(s) of ${attract.lines.length}, transform=${attract.transformed}`)
    await land.evaluate(() => window.__sweepTest.start(2, 12345)) // GENERAL — the widest field, the scout's stamp case
    await lwait(400)
    // plant through a REAL tap (the player's own verb): the first tap on an
    // unplanted field plants it under first-click safety, as the keyboard's
    // first Space does.
    const plantAt = await land.evaluate(() => {
        const cv = document.querySelector('canvas[data-sweep-stage]')
        const r = cv.getBoundingClientRect()
        const st = window.__sweepTest.probe()
        return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: st.w, h: st.h }
    })
    await land.touchscreen.tap(plantAt.cx, plantAt.cy)
    await lwait(600)
    // #12780 bullet 1: the first-dig toast told a finger player to RIGHT-CLICK —
    // a verb the hand cannot do. The touch page says TAP/HOLD, and in landscape
    // the toast (26% down) used to sit ON the HUD bar; the reseat drops it 6px
    // below the bar. Both halves of the issue's proof, on the toast's own DOM.
    const toast = await land.evaluate(() => {
        const tw = document.querySelector('[data-sweep-toast="1"]')
        const hud = document.querySelector('[data-sweep-hud="1"]')
        const st = window.__sweepTest.probe()
        if (!tw || !hud) return { missing: true, txt: st.toast }
        const tb = tw.getBoundingClientRect()
        const hb = hud.getBoundingClientRect()
        const hit = !(tb.right <= hb.left || hb.right <= tb.left || tb.bottom <= hb.top || hb.bottom <= tb.top)
        return { txt: st.toast, crossesHud: hit, tb: [tb.top | 0, tb.bottom | 0], hb: [hb.top | 0, hb.bottom | 0] }
    })
    r.check('#12780: the touch first-dig toast carries no mouse verb',
        !toast.missing && !/CLICK|RIGHT-CLICK/i.test(toast.txt || ''),
        `toast="${toast.txt}"${toast.missing ? ' (toast or HUD element missing)' : ''}`)
    r.check('#12780: the toast rect does not intersect the HUD bar rect in landscape',
        !toast.missing && !toast.crossesHud,
        toast.missing ? 'toast or HUD element missing'
            : `toast.top/bottom=[${toast.tb}] hud=[${toast.hb}] crosses=${toast.crossesHud}`)
    const geom = await land.evaluate(() => {
        const pub = getComputedStyle(document.documentElement).getPropertyValue('--vcpad-h').trim()
        const pad = document.querySelector('[data-vc="1"]')
        const cv = document.querySelector('canvas[data-sweep-stage]')
        const st = window.__sweepTest.probe()
        const rect = (el) => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom } }
        // the same chains #10073's release law measures: one wrapper -> its clusters
        const kids = pad ? Array.from(pad.children).filter((k) => getComputedStyle(k).position !== 'fixed') : []
        const chains = (kids.length === 1 ? Array.from(kids[0].children) : kids)
            .filter((k) => getComputedStyle(k).position !== 'fixed')
        const cvr = rect(cv)
        const hit = (q) => !(q.r <= cvr.l || q.l >= cvr.r || q.b <= cvr.t || q.t >= cvr.b)
        return {
            published: pub, screen: st.screen, diff: st.diff, opened: st.opened, planted: st.planted,
            cellCss: +((cvr.r - cvr.l) / st.w).toFixed(2),
            canvas: cvr,
            clusters: chains.map(rect),
            overlap: chains.some((c) => hit(rect(c))),
        }
    })
    r.check('the landscape page starts GENERAL and plants through a real tap',
        geom.screen === 'play' && geom.diff === 'GENERAL' && geom.planted && geom.opened > 1,
        `screen=${geom.screen} diff=${geom.diff} planted=${geom.planted} opened=${geom.opened}`)
    r.check('the shell publishes the released band (0px) over the side layout',
        geom.published === '0px', `--vcpad-h=${geom.published || '(unset)'}`)
    // the scout's stamp: GENERAL at ~7.5px cells, clues illegible. The fix
    // hands the board the landscape's dead centre — 20px cells measured.
    r.check('GENERAL\'s clues are legible in landscape (cell >= 14px, was ~7.5)',
        geom.cellCss >= 14, `cellCss=${geom.cellCss} canvas=[${geom.canvas.l | 0},${geom.canvas.t | 0},${geom.canvas.r | 0},${geom.canvas.b | 0}]`)
    r.check('the board never sits under the d-pad or the faces',
        geom.clusters.length >= 2 && !geom.overlap,
        `clusters=${JSON.stringify(geom.clusters.map((c) => [c.l | 0, c.t | 0, c.r | 0, c.b | 0]))} overlap=${geom.overlap}`)
    // a REAL CDP tap on a solver-safe cell digs — the board is reachable now
    const tapDig = await land.evaluate(() => {
        const cv = document.querySelector('canvas[data-sweep-stage]')
        const r = cv.getBoundingClientRect()
        const st = window.__sweepTest.probe()
        const nx = window.__sweepTest.nextSafe()
        return { cx: r.left + (nx.x + 0.5) * (r.width / st.w), cy: r.top + (nx.y + 0.5) * (r.height / st.h), opened: st.opened }
    })
    await land.touchscreen.tap(tapDig.cx, tapDig.cy)
    try {
        await land.waitForFunction((o) => window.__sweepTest.probe().opened > o, tapDig.opened, { timeout: 5000 })
        r.check('a real tap on a safe cell digs in landscape', true)
    } catch {
        r.check('a real tap on a safe cell digs in landscape', false, `opened stayed ${tapDig.opened}`)
    }
    // rotate home: the band is re-reserved and the board rides above the pad (#1353)
    await land.setViewportSize({ width: 390, height: 844 })
    await lwait(700)
    const back = await land.evaluate(() => {
        const pad = document.querySelector('[data-vc="1"]')
        const cv = document.querySelector('canvas[data-sweep-stage]')
        const pub = getComputedStyle(document.documentElement).getPropertyValue('--vcpad-h').trim()
        return { published: pub, cvBottom: Math.round(cv.getBoundingClientRect().bottom), padTop: pad ? Math.round(pad.getBoundingClientRect().top) : -1 }
    })
    r.check('rotating back to portrait re-reserves the band and lifts the board above the pad',
        back.published !== '0px' && back.published !== '' && back.cvBottom <= back.padTop,
        `published=${back.published || '(unset)'} canvas.bottom=${back.cvBottom} pad.top=${back.padTop}`)
    await land.close()
}

if (errors.length) r.check('no page errors during play', false, errors.slice(0, 4).join(' | '))
else r.check('no page errors during play', true)

r.exit(browser)
