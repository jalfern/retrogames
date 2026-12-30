// drive hexwardens end to end in headless Chrome with REAL key/tap events:
// boot, attract→play (real key), cursor walk (real arrows), the one-button
// confirm chain select→move→hold (real Space), cancel + end turn (real X),
// the pointer tap path (real clicks + a touch page), HUD ≡ state, pixels ≡
// state, over → restart (real key). Advisory lane tool (#6167: the input
// layer — step/confirmAt/tapAt — had no driver and no committed one ever).
//
// Usage: npm run hexwardensdrive   (needs `npm run dev` on DEV_PORT)
import { openGame, launch } from './lib/harness.mjs'
import { makeGame, reachable, hexDist, CLASSES, COLS, ROWS, MISSIONS } from '../src/games/Hexwardens/sim.js'

const BASE = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames`
const browser = await launch()
const out = []
const ok = (n, c, x = '') => { out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const st = (page) => page.evaluate(() => window.__hexwardensTest.state())
const units = (page) => page.evaluate(() => window.__hexwardensTest.units())
const cursor = (page) => page.evaluate(() => window.__hexwardensTest.cursor())
const sel = (page) => page.evaluate(() => window.__hexwardensTest.sel())
const tapHex = (page, hex) => page.evaluate((h) => window.__hexwardensTest.hexXY(h.c, h.r), hex)

// one real key press: hold long enough for the 60 Hz step to see the edge
// (a bare press can land between two rAF ticks and vanish)
const press = async (page, key, ms = 70) => {
    await page.keyboard.down(key)
    await wait(ms)
    await page.keyboard.up(key)
    await wait(40)
}
const pressA = (page) => press(page, 'Space')
const pressB = (page) => press(page, 'KeyX')

// walk the cursor to a hex with real arrow presses (row/col law: ←→ walk c, ↑↓ walk r)
const walk = async (page, from, to) => {
    for (let i = 0; i < Math.abs(to.c - from.c); i++) await press(page, to.c > from.c ? 'ArrowRight' : 'ArrowLeft')
    for (let i = 0; i < Math.abs(to.r - from.r); i++) await press(page, to.r > from.r ? 'ArrowDown' : 'ArrowUp')
}

// view-space hex → client coords through the canvas rect (the pointer path's
// own mapping: x = (client - rect.left) * VIEW_W / rect.width). Two view
// laws (#12642): landscape is the classic 480x344 fit; the portrait crop
// maps through the live camera — logical → internal px → client, the exact
// inverse of tapBoardAt.
const clientOf = async (page, hex) => {
    const view = await tapHex(page, hex)
    const geo = await page.evaluate(() => {
        const r = document.querySelector('canvas').getBoundingClientRect()
        return { left: r.left, top: r.top, width: r.width, height: r.height }
    })
    const cam = await page.evaluate(() => window.__hexwardensTest.view())
    if (!cam) return { x: geo.left + (view.x * geo.width) / 480, y: geo.top + (view.y * geo.height) / 344 }
    const ix = cam.w / 2 + (view.x - cam.x) * cam.zoom
    const iy = cam.h / 2 + (view.y - cam.y) * cam.zoom
    return { x: geo.left + (ix * geo.width) / cam.w, y: geo.top + (iy * geo.height) / cam.h }
}

// a gs-shaped reader over the LIVE page state: terrain is static per seed, so
// the ref board's tiles plus the page's live units is exact for reachable()
const reachOf = (ref, pageUnits, u) => reachable({ tiles: ref.tiles, units: pageUnits }, u)
const decode = (keys) => [...keys].map((k) => ({ c: k % COLS, r: (k / COLS) | 0 }))
// the deployed mission's own roster length: one mission per seed (seed %
// MISSIONS.length), so the squad size is a seed lottery — shrine fields 5
// (its own roster), ambush/ford 4. A pinned 4 was a 1/3 chance of a false
// FAIL; the expectation must derive from the mission that deployed.
const rosterLen = (id) => (MISSIONS.find((m) => m.id === id) || { squad: [] }).squad.length

// end the turn with real X presses: the FIRST B deselects if a unit is
// selected, the second ends the turn — the pad law, pressed as a player would
const endTurn = async (page) => {
    for (let i = 0; i < 2; i++) {
        await pressB(page)
        if ((await st(page)).phase === 'cpu') return true
    }
    return (await st(page)).phase === 'cpu'
}

try {
    const page = await openGame(browser, { url: `${BASE}/hexwardens?lite=1`, hook: '__hexwardensTest' })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.waitForFunction('window.__hexwardensTest && window.__hexwardensTest.ready', { timeout: 20000 })
    await wait(400)
    ok('boots clean', errors.length === 0, errors.join(';'))

    const a0 = await st(page)
    ok('opens on attract', a0.st === 'attract', `st=${a0.st}`)

    // real key out of attract
    await press(page, 'ArrowRight')
    await wait(300)
    const s1 = await st(page)
    ok('real key takes the field', s1.st === 'play' && s1.turn === 1 && s1.phase === 'player', `st=${s1.st} turn=${s1.turn}`)
    ok('mission deployed', !!s1.mission && s1.squad === rosterLen(s1.mission), `mission=${s1.mission} squad=${s1.squad}`)

    // HUD ≡ state (drawn text reads the sim)
    const hud = await page.evaluate(() => {
        const txt = [...document.querySelectorAll('div,span')].map((e) => e.textContent || '')
        return {
            turn: txt.find((t) => /^TURN \d+$/.test(t.trim())) || '',
            phase: txt.find((t) => t.trim() === 'YOUR TURN' || t.trim() === 'ENEMY TURN') || '',
            score: txt.find((t) => /^SCORE \d+$/.test(t.trim())) || '',
        }
    })
    ok('HUD turn ≡ state', hud.turn.trim() === `TURN ${s1.turn}`, `hud="${hud.turn}" state=${s1.turn}`)
    ok('HUD phase ≡ state', hud.phase.trim() === 'YOUR TURN', `hud="${hud.phase}"`)
    ok('HUD score ≡ state', hud.score.trim() === `SCORE ${s1.score}`, `hud="${hud.score}" state=${s1.score}`)

    const ref = makeGame(s1.seed)
    let pu = await units(page)

    // real-arrow cursor walk lands on the unit (cursor ≡ logical after input)
    const u0 = pu.find((u) => u.side === 0 && u.alive)
    await walk(page, await cursor(page), { c: u0.c, r: u0.r })
    const cur0 = await cursor(page)
    ok('real arrows walk the cursor onto a unit', cur0.c === u0.c && cur0.r === u0.r, `cur=${cur0.c},${cur0.r} unit=${u0.c},${u0.r}`)

    // the one-button chain: select → move → hold
    await pressA(page)
    let sl = await sel(page)
    ok('A selects the unit under the cursor', sl && sl.id === u0.id && !sl.moved, `sel=${JSON.stringify(sl)}`)

    const land = decode(reachOf(ref, pu, u0).keys())
    const foe = pu.find((u) => u.side === 1 && u.alive)
    const target = land
        .filter((h) => !(h.c === u0.c && h.r === u0.r) && !pu.some((x) => x.alive && x.c === h.c && x.r === h.r))
        .sort((a, b) => hexDist(a.c, a.r, foe.c, foe.r) - hexDist(b.c, b.r, foe.c, foe.r))[0]
    ok('a reachable hex exists to walk to', !!target, target ? `${target.c},${target.r}` : 'none')
    await walk(page, cur0, target)
    await pressA(page)
    pu = await units(page)
    const moved = pu.find((u) => u.id === u0.id)
    ok('A moves the selected unit to the walked hex', moved.c === target.c && moved.r === target.r && moved.moved, `now=${moved.c},${moved.r} want=${target.c},${target.r}`)
    sl = await sel(page)
    ok('selection persists into the moved state', sl && sl.id === u0.id && sl.moved, `sel=${JSON.stringify(sl)}`)

    // pixels ≡ state: after the flight animation settles the puck is drawn
    // where the unit now stands, and the hex it stood on is empty
    await wait(600)
    const pix = await page.evaluate((h) => {
        const cv = document.querySelector('canvas')
        const ctx = cv.getContext('2d')
        const sc = cv.width / 480
        const goldAt = (hex) => {
            const view = window.__hexwardensTest.hexXY(hex.c, hex.r)
            const d = ctx.getImageData(Math.round(view.x * sc) - 2, Math.round(view.y * sc) - 2, 5, 5).data
            let gold = 0
            for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 170 && d[i + 2] < 130) gold++
            return gold
        }
        return { now: goldAt(h.now), was: goldAt(h.was) }
    }, { now: target, was: { c: u0.c, r: u0.r } })
    ok('the drawn puck sits on the unit\'s new hex', pix.now > 0, `gold px=${pix.now}`)
    ok('the hex it left is empty on screen', pix.was === 0, `gold px=${pix.was}`)

    // hold: confirm on own hex = wait
    await pressA(page)
    pu = await units(page)
    const held = pu.find((u) => u.id === u0.id)
    ok('confirm on own hex waits (acted)', held.acted && held.alive, `acted=${held.acted}`)
    ok('hold clears the selection', (await sel(page)) === null)

    // cancel, then end turn: X deselects, second X ends the turn
    const u1 = pu.find((u) => u.side === 0 && u.alive && !u.acted)
    await walk(page, await cursor(page), { c: u1.c, r: u1.r })
    await pressA(page)
    ok('second unit selects', (await sel(page))?.id === u1.id)
    await pressB(page)
    ok('X cancels the selection', (await sel(page)) === null)
    await pressB(page)
    await wait(200)
    ok('second X ends the turn', (await st(page)).phase === 'cpu', `phase=${(await st(page)).phase}`)
    // CPU plays out; wait for the player turn to return
    const t0 = Date.now()
    let back = null
    while (Date.now() - t0 < 20000) {
        const s = await st(page)
        if (s.phase === 'player' && s.turn > s1.turn) { back = s; break }
        await wait(250)
    }
    ok('CPU turn returns to the player', !!back, back ? `turn=${back.turn}` : 'timeout')

    // fight: play real turns until contact, then strike with real keys
    let struck = null
    for (let turn = 0; turn < 8 && !struck; turn++) {
        pu = await units(page)
        const mine = pu.filter((u) => u.side === 0 && u.alive && !u.acted)
        const foes = pu.filter((u) => u.side === 1 && u.alive)
        if (!mine.length || !foes.length) break
        // nearest foe to my nearest unit
        const near = (u) => foes.reduce((b, f) => (hexDist(u.c, u.r, f.c, f.r) < hexDist(u.c, u.r, b.c, b.r) ? f : b), foes[0])
        const fighter = mine.map((u) => ({ u, f: near(u), d: hexDist(u.c, u.r, near(u).c, near(u).r) })).sort((a, b) => a.d - b.d)[0]
        const [lo, hi] = CLASSES[fighter.u.cls].rng
        if (fighter.d >= lo && fighter.d <= hi) {
            const before = (await units(page)).find((u) => u.id === fighter.f.id)
            await walk(page, await cursor(page), { c: fighter.u.c, r: fighter.u.r })
            await pressA(page)
            await walk(page, await cursor(page), { c: fighter.f.c, r: fighter.f.r })
            await pressA(page)
            const after = (await units(page)).find((u) => u.id === fighter.f.id)
            struck = { dmg: before.hp - after.hp, killed: !after.alive, before: before.hp, after: after.hp }
            ok('A strikes the foe in range (hp falls or it dies)', struck.dmg > 0 || struck.killed, `hp ${before.hp}→${after.hp} dmg=${struck.dmg}`)
            break
        }
        // else: walk the nearest fighter one hex toward the foe, then end turn
        const land = decode(reachOf(ref, pu, fighter.u).keys())
            .filter((h) => !pu.some((x) => x.alive && x.c === h.c && x.r === h.r))
        const step = land.sort((a, b) => hexDist(a.c, a.r, fighter.f.c, fighter.f.r) - hexDist(b.c, b.r, fighter.f.c, fighter.f.r))[0]
        if (step) {
            await walk(page, await cursor(page), { c: fighter.u.c, r: fighter.u.r })
            await pressA(page)
            await walk(page, await cursor(page), step)
            await pressA(page)
        }
        await endTurn(page)
        const tt = Date.now()
        while (Date.now() - tt < 20000) {
            const s = await st(page)
            if (s.phase === 'player' && !s.end) break
            if (s.end) break
            await wait(250)
        }
    }
    ok('contact fight happened within 8 turns', !!struck, struck ? `dmg=${struck.dmg}` : 'no contact')

    // pointer tap path: a real click selects, a real click on a land hex moves
    pu = await units(page)
    const t0u = pu.find((u) => u.side === 0 && u.alive && !u.acted)
    if (t0u) {
        await page.mouse.click(...Object.values(await clientOf(page, { c: t0u.c, r: t0u.r })))
        await wait(200)
        ok('real click on a own unit selects it', (await sel(page))?.id === t0u.id, `sel=${JSON.stringify(await sel(page))}`)
        const land2 = decode(reachOf(ref, pu, t0u).keys())
            .filter((h) => !(h.c === t0u.c && h.r === t0u.r) && !pu.some((x) => x.alive && x.c === h.c && x.r === h.r))
        const dst = land2[0]
        if (dst) {
            await page.mouse.click(...Object.values(await clientOf(page, dst)))
            await wait(200)
            const after = (await units(page)).find((u) => u.id === t0u.id)
            ok('real click on a land hex moves the unit', after.c === dst.c && after.r === dst.r, `now=${after.c},${after.r} want=${dst.c},${dst.r}`)
        } else ok('real click on a land hex moves the unit', false, 'no land hex found')
    } else ok('real click on a own unit selects it', false, 'no unacted unit')

    // the phone path: a touch page boots, tap-starts, tap-selects.
    // Two tap paths are covered: the canvas handler (a unit whose tap point is
    // on the canvas) and — since #6608 — the pad bar's transparent gap, which
    // used to swallow taps over the bottom board row and now routes to the
    // board (the gap-route regression below).
    const tpage = await openGame(browser, { url: `${BASE}/hexwardens?lite=1`, hook: '__hexwardensTest', touch: true })
    const terr = []
    tpage.on('pageerror', (e) => terr.push(e.message))
    await tpage.waitForFunction('window.__hexwardensTest && window.__hexwardensTest.ready', { timeout: 20000 })
    await wait(400)
    const tbox = await tpage.evaluate(() => {
        const r = document.querySelector('canvas').getBoundingClientRect()
        return { left: r.left, top: r.top, width: r.width, height: r.height }
    })
    await tpage.touchscreen.tap(tbox.left + tbox.width / 2, tbox.top + tbox.height / 2)
    await wait(300)
    const ts1 = await st(tpage)
    ok('touch tap takes the field', ts1.st === 'play', `st=${ts1.st}`)
    // first own unit whose tap point lands on the canvas (not the pad bar)
    const tu = await tpage.evaluate(() => {
        const rect = document.querySelector('canvas').getBoundingClientRect()
        for (const u of window.__hexwardensTest.units()) {
            if (u.side !== 0 || !u.alive) continue
            const v = window.__hexwardensTest.hexXY(u.c, u.r)
            const x = rect.left + (v.x * rect.width) / 480
            const y = rect.top + (v.y * rect.height) / 344
            const el = document.elementFromPoint(x, y)
            if (el && el.tagName === 'CANVAS') return { id: u.id, c: u.c, r: u.r, x, y }
        }
        return null
    })
    ok('a tappable own unit exists on the touch page', !!tu, tu ? `unit#${tu.id}@${tu.c},${tu.r}` : 'all under the pad')
    if (tu) {
        await tpage.touchscreen.tap(tu.x, tu.y)
        await wait(250)
        ok('touch tap on a unit selects it', (await sel(tpage))?.id === tu.id, `sel=${JSON.stringify(await sel(tpage))}`)
    } else ok('touch tap on a unit selects it', false, 'no tappable unit')

    // #6608 regression: the pad bar's transparent gap (the bar container itself,
    // data-vc="1") used to swallow taps over the bottom board row — the tap never
    // reached the canvas, so row 11 was untappable. The fix routes a tap whose
    // nearest [data-vc] is the bar container to the board. Seed-independent: we
    // scan the grid bottom-row-first for a hex whose centre lands inside the bar
    // rect AND routes via the gap (elementFromPoint's nearest [data-vc] === "1",
    // never a button), tap it, and assert the cursor jumps to that hex.
    const gap = await tpage.evaluate(() => {
        const bar = document.querySelector('[data-vc="1"]')
        if (!bar) return null
        const br = bar.getBoundingClientRect()
        const rect = document.querySelector('canvas').getBoundingClientRect()
        const H = window.__hexwardensTest
        for (let r = 11; r >= 0; r--) {           // bottom rows first — that's the bug
            for (let c = 0; c < 15; c++) {
                const v = H.hexXY(c, r)
                if (!v) continue
                const x = rect.left + (v.x * rect.width) / 480
                const y = rect.top + (v.y * rect.height) / 344
                if (x < br.left || x > br.right || y < br.top || y > br.bottom) continue
                const el = document.elementFromPoint(x, y)
                const vc = el && el.closest ? el.closest('[data-vc]')?.dataset.vc : null
                if (vc === '1') return { c, r, x, y, onCanvas: el.tagName === 'CANVAS' }
            }
        }
        return null
    })
    ok('a bottom-row hex sits in the pad-bar gap (dead band exists)', !!gap && !gap.onCanvas,
        gap ? `hex ${gap.c},${gap.r} onCanvas=${gap.onCanvas}` : 'no hex routes through the gap')
    if (gap) {
        const cur0 = await tpage.evaluate(() => window.__hexwardensTest.cursor())
        await tpage.touchscreen.tap(gap.x, gap.y)
        await wait(250)
        const cur1 = await tpage.evaluate(() => window.__hexwardensTest.cursor())
        ok('tap in the pad-bar gap moves the cursor to the hex under it',
            !!cur1 && cur1.c === gap.c && cur1.r === gap.r,
            `cursor ${cur0 ? cur0.c + ',' + cur0.r : '-'} -> ${cur1 ? cur1.c + ',' + cur1.r : '-'} want ${gap.c},${gap.r}`)
    } else ok('tap in the pad-bar gap moves the cursor to the hex under it', false, 'no gap hex')

    // #12302 leg — the touch strike is foreseen, not committed blind. A phone
    // tap has no hover: before this law ONE tap on an in-range enemy committed
    // the fight unseen and a mis-tap was an irreversible trade in fog. Now the
    // first touch tap on an in-range enemy only rides the cursor there (the
    // deal/take plate reads under it); a second tap on the same hex commits.
    // Seed 7 turn 6 puts an unacted warden beside a live warband unit; every
    // tap below is a REAL touchscreen tap through the #6608 funnel.
    await tpage.evaluate(async () => {
        const H = window.__hexwardensTest
        H.start(7)
        await new Promise((r) => setTimeout(r, 900))
        for (let k = 0; k < 5; k++) { H.endTurn(); await H.simSleep(5) }
    })
    let fpair = null
    for (let k = 0; k < 3 && !fpair; k++) {
        fpair = await tpage.evaluate(() => {
            const H = window.__hexwardensTest
            const rect = document.querySelector('canvas').getBoundingClientRect()
            const onCanvas = (c, r) => {
                const v = H.hexXY(c, r)
                if (!v) return false
                const el = document.elementFromPoint(rect.left + (v.x * rect.width) / 480, rect.top + (v.y * rect.height) / 344)
                return !!el && el.tagName === 'CANVAS'
            }
            const pu = H.units()
            const mine = pu.filter((u) => u.side === 0 && u.alive && !u.acted)
            const foes = pu.filter((u) => u.side === 1 && u.alive)
            for (const m of mine) for (const f of foes) {
                if (H.hexDist(m.c, m.r, f.c, f.r) !== 1) continue
                if (!onCanvas(m.c, m.r) || !onCanvas(f.c, f.r)) continue
                return { m: { id: m.id, c: m.c, r: m.r }, f: { id: f.id, c: f.c, r: f.r } }
            }
            return null
        })
        if (!fpair) {
            await tpage.evaluate(() => window.__hexwardensTest.endTurn())
            await tpage.evaluate(async () => { await window.__hexwardensTest.simSleep(5) })
        }
    }
    ok('foresee: a seed-7 adjacency sits on the canvas', !!fpair,
        fpair ? `w#${fpair.m.id} beside f#${fpair.f.id}` : 'none within 3 more turns')
    if (fpair) {
        const ptOf = (h) => tpage.evaluate((hh) => {
            const rect = document.querySelector('canvas').getBoundingClientRect()
            const v = window.__hexwardensTest.hexXY(hh.c, hh.r)
            return { x: rect.left + (v.x * rect.width) / 480, y: rect.top + (v.y * rect.height) / 344 }
        }, h)
        const mp = await ptOf(fpair.m)
        await tpage.touchscreen.tap(mp.x, mp.y)
        await wait(250)
        ok('foresee: a real tap selects the warden', (await sel(tpage))?.id === fpair.m.id, `sel=${JSON.stringify(await sel(tpage))}`)
        const hpOf = async () => (await units(tpage)).find((u) => u.id === fpair.f.id)
        const f0 = await hpOf()
        const fp = await ptOf(fpair.f)
        await tpage.touchscreen.tap(fp.x, fp.y)
        await wait(300)
        const f1 = await hpOf()
        const cur1 = await tpage.evaluate(() => window.__hexwardensTest.cursor())
        ok('foresee: the first tap on an in-range enemy does not strike',
            !!f1 && f1.hp === f0.hp && f1.alive, `hp ${f0.hp}->${f1 ? f1.hp : 'gone'}`)
        ok('foresee: the first tap rides the cursor to the enemy (the plate reads)',
            !!cur1 && cur1.c === fpair.f.c && cur1.r === fpair.f.r,
            `cursor=${cur1 ? cur1.c + ',' + cur1.r : '-'}`)
        await tpage.touchscreen.tap(fp.x, fp.y)
        await wait(500)
        const f2 = await hpOf()
        ok('foresee: the second tap on the same hex commits the strike',
            !f2 || !f2.alive || f2.hp < f0.hp,
            `hp ${f0.hp}->${f2 ? (f2.alive ? f2.hp : 'fell') : 'gone'}`)
    } else {
        ok('foresee: the first tap on an in-range enemy does not strike', false, 'no pair')
        ok('foresee: the first tap rides the cursor to the enemy (the plate reads)', false, 'no pair')
        ok('foresee: the second tap on the same hex commits the strike', false, 'no pair')
    }
    ok('touch page boots clean', terr.length === 0, terr.join(';'))

    // #12292 scout leg — the phone-portrait board band. On a 390x844 page the
    // 480x344 field is a letterboxed band mid-viewport, and the HUD strip /
    // turn buttons were pinned to the CONTAINER top: the objective line was
    // `hidden sm:inline` (a phone player never saw the mission), the buttons
    // floated in the void above the board, and the shell's top-centre mark
    // printed over the strip. The fix anchors strip+buttons to the band and
    // opts the footer out (topHud). Four pins, seed-independent:
    const ppage = await openGame(browser, { url: `${BASE}/hexwardens?lite=1`, hook: '__hexwardensTest', touch: true, viewport: { width: 390, height: 844 } })
    const perr = []
    ppage.on('pageerror', (e) => perr.push(e.message))
    await ppage.waitForFunction('window.__hexwardensTest && window.__hexwardensTest.ready', { timeout: 20000 })
    await wait(400)
    await ppage.touchscreen.tap(195, 420)
    await wait(500)
    const geo = await ppage.evaluate(() => {
        const r = (el) => { const b = el.getBoundingClientRect(); return { t: b.top, b: b.bottom, h: b.height } }
        const canvas = document.querySelector('canvas')
        const root = canvas.closest('div.fixed') || document.body
        const mission = [...document.querySelectorAll('span')].find((s) => /·/.test(s.textContent || '') && /AMBUSH|FORD|SHRINE|HOLD|SLAY|ESCORT/i.test(s.textContent || ''))
        const led = [...document.querySelectorAll('button')].find((b) => /LEDGER/.test(b.textContent || ''))
        const turn = [...document.querySelectorAll('span')].find((s) => /^TURN \d/.test(s.textContent || ''))
        const foot = document.querySelector('[data-footer]')
        return {
            st: window.__hexwardensTest.state().st,
            canvas: r(canvas),
            mission: mission ? r(mission) : null,
            missionText: mission ? (mission.textContent || '').trim() : '',
            led: led ? r(led) : null,
            turn: turn ? r(turn) : null,
            footOpacity: foot ? getComputedStyle(foot).opacity : 'none',
            hudVar: getComputedStyle(root).getPropertyValue('--hud-top').trim(),
        }
    })
    ok('phone page reaches play', geo.st === 'play', `st=${geo.st}`)
    ok('the objective line is visible on a phone', !!geo.mission && geo.mission.h > 0 && /AMBUSH|FORD|SHRINE|HOLD|SLAY|ESCORT/i.test(geo.missionText), `text="${geo.missionText}" h=${geo.mission ? geo.mission.h : 0}`)
    ok('phone: turn buttons ride under the board band, not the void', !!geo.led && geo.led.t >= geo.canvas.b - 2 && geo.led.t <= geo.canvas.b + 48, `led.t=${geo.led ? geo.led.t : '-'} canvas.b=${geo.canvas.b}`)
    ok('phone: HUD strip rides above the board band', !!geo.turn && geo.turn.b <= geo.canvas.t + 4, `turn.b=${geo.turn ? geo.turn.b : '-'} canvas.t=${geo.canvas.t}`)
    ok('phone: the shell footer yields (topHud)', geo.footOpacity === '0', `opacity=${geo.footOpacity}`)
    ok('phone: resize() set the band anchors', geo.hudVar !== '', `--hud-top="${geo.hudVar}"`)
    ok('phone leg boots clean', perr.length === 0, perr.join(';'))

    // #12642 leg — the portrait field crop. The band era letterboxed the
    // 480x344 field into a 280px strip on 844px of glass and the board never
    // grew (gap hexwardens#0); the crop view renders a portrait canvas at
    // ~2x hex scale with a camera that follows the cursor. Pins: the board
    // grew, the camera is live, and a REAL tap lands on the hex the eye sees
    // THROUGH the camera (the tapBoardAt inversion, proven end to end).
    await wait(1200)   // the camera settles on the cursor before we measure it
    const crop = await ppage.evaluate(() => {
        const cv = document.querySelector('canvas')
        const r = cv.getBoundingClientRect()
        return { dispW: r.width, dispH: r.height, intW: cv.width, intH: cv.height, cam: window.__hexwardensTest.view() }
    })
    ok('phone: the field is a portrait crop, not a band', crop.dispH > 420 && crop.intH > 480, `dispH=${crop.dispH} intH=${crop.intH}`)
    ok('phone: the crop camera is live', !!crop.cam && crop.cam.zoom >= 1.5 && crop.cam.h === crop.intH, JSON.stringify(crop.cam))
    const cropTarget = await ppage.evaluate(({ cols, rows }) => {
        const H = window.__hexwardensTest
        const cam = H.view()
        if (!cam) return null
        const cv = document.querySelector('canvas')
        const r = cv.getBoundingClientRect()
        const occ = new Set(H.units().filter((u) => u.alive).map((u) => `${u.c},${u.r}`))
        for (let rr = 0; rr < rows; rr++) for (let cc = 0; cc < cols; cc++) {
            if (occ.has(`${cc},${rr}`)) continue
            const v = H.hexXY(cc, rr)
            if (!v) continue
            const ix = cam.w / 2 + (v.x - cam.x) * cam.zoom
            const iy = cam.h / 2 + (v.y - cam.y) * cam.zoom
            const x = r.left + (ix * r.width) / cam.w
            const y = r.top + (iy * r.height) / cam.h
            // comfortably inside the canvas, and the canvas owns the point
            // (no chrome, no pad bar) — the tap must reach tapBoardAt itself
            if (x < r.left + 30 || x > r.right - 30 || y < r.top + 30 || y > r.bottom - 30) continue
            const el = document.elementFromPoint(x, y)
            if (!el || el.tagName !== 'CANVAS') continue
            return { c: cc, r: rr, x, y }
        }
        return null
    }, { cols: COLS, rows: ROWS })
    ok('phone: an unoccupied hex sits on the crop canvas', !!cropTarget, cropTarget ? `${cropTarget.c},${cropTarget.r}` : 'none reachable')
    if (cropTarget) {
        await ppage.touchscreen.tap(cropTarget.x, cropTarget.y)
        await wait(250)
        const cur = await ppage.evaluate(() => window.__hexwardensTest.cursor())
        ok('phone: a tap lands on the hex the eye sees, through the camera',
            !!cur && cur.c === cropTarget.c && cur.r === cropTarget.r,
            `cursor=${cur ? cur.c + ',' + cur.r : '-'} want=${cropTarget.c},${cropTarget.r}`)
    } else ok('phone: a tap lands on the hex the eye sees, through the camera', false, 'no target hex')
    // the fill-mode direction: a filled stage keeps the classic pins (no vars)
    const fill = await page.evaluate(() => {
        const canvas = document.querySelector('canvas')
        const root = canvas.closest('div.fixed') || document.body
        return { hudVar: getComputedStyle(root).getPropertyValue('--hud-top').trim(), canvasH: canvas.getBoundingClientRect().height, stageH: root.getBoundingClientRect().height }
    })
    ok('filled stage keeps the classic pins (no band vars)', fill.hudVar === '', `hudVar="${fill.hudVar}" canvasH=${fill.canvasH} stageH=${fill.stageH}`)
    await ppage.close()

    // #6553 item 3 — the WAR LEDGER (rung 15): a real KeyL opens it, the
    // banners are law strings only, countdown tags carry the TOLL/HOT shape,
    // and nothing escapes the panel horizontally — tags wrap BETWEEN spans
    // (whitespace-nowrap), never mid-tag, at the narrowest width. The auto
    // hook's arg is MAX TURNS, so step three turns past the live turn (the
    // field has bled by then; the probe found rows by turn 3-4 on every
    // seed); if the field ended first, restart with a real KeyR (the over
    // screen eats input for its first 900 ms) and step one turn at a time
    // to the first live field past turn 2 — a field that dies on every
    // restart fails the open-check loudly instead of passing vacuously.
    // Banner text
    // is hardcoded here on purpose: a drift between the panel's strings and
    // this list is exactly the regression to catch.
    await page.evaluate(() => {
        const t = window.__hexwardensTest.state().turn
        window.__hexwardensTest.auto(t + 3)
    })
    await wait(300)
    let ledSt = await st(page)
    if (ledSt.st === 'over') {
        await wait(1000)   // the over screen ignores input for its first 900 ms
        await press(page, 'KeyR')
        await wait(400)
        // step one turn at a time to the first live field past turn 2; a
        // fast-wipe seed ends mid-step and gets a fresh restart
        for (let i = 0; i < 8; i++) {
            ledSt = await st(page)
            if (ledSt.st === 'play' && ledSt.turn >= 3) break
            if (ledSt.st === 'over') {
                await wait(1000)
                await press(page, 'KeyR')
                await wait(400)
                continue
            }
            await page.evaluate(() => { const t = window.__hexwardensTest.state().turn; window.__hexwardensTest.auto(t + 1) })
            await wait(250)
        }
        ledSt = await st(page)
    }
    if (ledSt.st !== 'over') {
        await press(page, 'KeyL')
        await wait(250)
        const led = await page.evaluate(() => {
            const panel = [...document.querySelectorAll('div')].find((d) => typeof d.className === 'string' && d.className.includes('w-48') && (d.textContent || '').includes('WAR LEDGER'))
            if (!panel) return { open: false }
            const pr = panel.getBoundingClientRect()
            const banners = [...panel.querySelectorAll('div')].map((d) => d.textContent || '').filter((t) => /LAST STAND|THE BLEED|THE TOLL/.test(t))
            const spans = [...panel.querySelectorAll('span')]
            const tags = spans.map((s) => (s.textContent || '').trim())
            const stray = spans.filter((s) => { const r = s.getBoundingClientRect(); return r.width > 0 && (r.right > pr.right + 1 || r.width > pr.width + 1) }).length
            return { open: true, banners, tags, stray, overflow: panel.scrollWidth > panel.clientWidth + 1 }
        })
        ok('real KeyL opens the WAR LEDGER', led.open === true)
        if (led.open) {
            const LAW = ['LAST STAND — the grief does not cool', 'THE BLEED — the grief does not cool', 'THE TOLL — the grief releases']
            ok('ledger banners are law strings only', led.banners.every((b) => LAW.some((l) => b.includes(l))), led.banners.join('|') || 'none')
            const badTags = led.tags.filter((t) => /\d+t$/.test(t) && !/^(TOLL|HOT) \d+t$/.test(t))
            ok('countdown tags carry the TOLL/HOT shape', badTags.length === 0, badTags.join('|') || `${led.tags.filter((t) => /^(TOLL|HOT) \d+t$/.test(t)).length} countdown tags`)
            ok('ledger panel does not overflow horizontally', !led.overflow)
            ok('no tag span escapes the panel width', led.stray === 0, `stray=${led.stray}`)
        }
        await press(page, 'KeyL')
        await wait(150)
    } else {
        ok('real KeyL opens the WAR LEDGER', false, 'field ended before the ledger check')
    }

    // over → restart with a real key (the auto hook fast-forwards the field)
    await page.evaluate(() => window.__hexwardensTest.auto(400))
    const tOver = Date.now()
    let over = null
    while (Date.now() - tOver < 30000) {
        const s = await st(page)
        if (s.st === 'over') { over = s; break }
        await wait(250)
    }
    ok('the field ends (auto hook fast-forwards)', !!over && !!over.end, over ? `end=${over.end}` : 'timeout')
    if (over) {
        const hudEnd = await page.evaluate(() => {
            const txt = [...document.querySelectorAll('div,span')].map((e) => (e.textContent || '').trim())
            return txt.includes('VICTORY') ? 'VICTORY' : txt.includes('DEFEAT') ? 'DEFEAT' : ''
        })
        ok('HUD shows the outcome', hudEnd === (over.end === 'win' ? 'VICTORY' : 'DEFEAT'), `hud=${hudEnd} end=${over.end}`)
        await wait(1000)   // the over screen ignores input for its first 900 ms
        await press(page, 'KeyR')
        await wait(400)
        const rs = await st(page)
        ok('real R restarts from the over screen', rs.st === 'play' && rs.turn === 1, `st=${rs.st} turn=${rs.turn}`)
    }

    ok('zero page errors across the whole drive', errors.length === 0, errors.join(';'))
} catch (e) {
    out.push(`FAIL driver threw: ${e.message}`)
} finally {
    await browser.close().catch(() => {})
}

let bad = 0
for (const l of out) { if (l.startsWith('FAIL')) bad++; console.log(l) }
console.log(`\nhexwardensdrive: ${out.length - bad}/${out.length} checks passed${bad ? ' — FAILED' : ' — OK'}`)
process.exit(bad ? 1 : 0)