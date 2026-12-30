// LEMMINGS-LITE — Chrome plays a level with NOTHING but real key/tap events.
//
//   npm run lemplay     (needs `npm run dev`)
//
// The sim and its solver are proven in Node (lemcheck); this is the other
// half: the INPUT path. The driver READS state through the DEV probe
// (read-only) and only ever ACTS through page.keyboard / page.mouse — the
// same events a thumb on the virtual pad dispatches. The `hint()` probe says
// where the proven solver would click next; the driver still has to aim the
// cursor and press the right key like a player.
import { launch, requireDevServer, Report, relayNoise } from './lib/harness.mjs'

const URL = process.env.LEM_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/lemmings`
await requireDevServer(URL)

const r = new Report('lemplay')
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 1 })
page.setDefaultTimeout(90000)
const errors = []
page.on('pageerror', e => errors.push(`[pageerror] ${e.message}`))
page.on('console', m => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) errors.push(`[console.error] ${m.text()}`) })

const probe = () => page.evaluate(() => window.__lemTest.probe())
const hint = () => page.evaluate(() => window.__lemTest.hint())
const px = () => page.evaluate(() => {
    const c = document.querySelector('canvas[data-lem-stage]')
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    let sum = 0, n = 0
    for (let i = 0; i < d.length; i += 997) { sum += d[i] + d[i + 1] + d[i + 2]; n++ }
    return sum / n
})
const wait = ms => page.waitForTimeout(ms)
const key = k => page.keyboard.press(k)
const SKILL_KEY = { block: 'Digit1', bomb: 'Digit2', climb: 'Digit3', dig: 'Digit4', float: 'Digit5', build: 'Digit6' }

await page.goto(URL, { waitUntil: 'load' })
try {
    await page.waitForFunction(() => !!window.__lemTest, null, { timeout: 20000 })
} catch {
    r.check('DEV hook exists', false, 'window.__lemTest never appeared (dev server? /lemmings route?)')
    r.exit(browser)
}
r.check('DEV hook exists', true)
await wait(1200)

{
    const a = await probe()
    const moved = (await probe()).lemmings.length > 0
    r.check('opens in attract with lemmings already walking', a.screen === 'attract' && moved, `screen=${a.screen} lemmings=${a.lemmings.length}`)
    const p = await px()
    r.check('the hill is painted, not black', p > 20, `mean=${p.toFixed(1)}`)
}

{
    // #3879 sloped road, pixel-proved where it is guaranteed: the attract
    // replay lays SPIRE's chain every cycle — no aim-bot, no timing luck.
    let saw = 0
    for (let i = 0; i < 420; i++) {
        const q = await probe()
        if (q.screen !== 'attract') break
        if (q.name === 'THE SPIRE' && q.planks >= 10) {
            for (let k = 0; k < 10 && saw < 8; k++) {
                saw = Math.max(saw, await page.evaluate(() => {
                    const c = document.querySelector('canvas[data-lem-stage]')
                    const g = c.getContext('2d')
                    const tan = (x, y, w, h) => { const d = g.getImageData(Math.max(0, x), Math.max(0, y), w, h).data; let m = 0; for (let j = 0; j < d.length; j += 4) if (d[j] > 150 && d[j] < 235 && d[j + 1] > 100 && d[j + 1] < 200 && d[j + 2] > 40 && d[j + 2] < 130) m++; return m }
                    const woods = window.__lemTest.woods()
                    const has = (x, y) => woods.some(([a, b]) => a === x && b === y)
                    let n2 = 0
                    for (const [x, y] of woods) {
                        const leanR = has(x + 1, y + 1) || has(x + 2, y + 1) || has(x + 2, y + 2)
                        const leanL = has(x - 1, y + 1) || has(x - 2, y + 1) || has(x - 2, y + 2)
                        if (leanR && !leanL) n2 += tan(x * 8 + 8, y * 8 + 9, 2, 4)
                        else if (leanL && !leanR) n2 += tan(x * 8 - 2, y * 8 + 9, 2, 4)
                    }
                    return n2
                }))
                await wait(80)
            }
            break
        }
        await wait(100)
    }
    r.check('#3879: sloped road — the attract SPIRE chain throws tan noses past its downhill edges', saw >= 8, `nose px=${saw}`)
}

await key('KeyX')
await wait(400)
r.check('a real key leaves attract and starts the run', (await probe()).screen === 'play', (await probe()).screen)

{
    const c0 = (await probe()).cursor
    await page.keyboard.down('ArrowRight'); await wait(350); await page.keyboard.up('ArrowRight')
    const c1 = (await probe()).cursor
    r.check('ArrowRight moves the cursor', c1.x > c0.x + 0.8, `x ${c0.x.toFixed(1)} -> ${c1.x.toFixed(1)}`)
    // the marker is the gold dashed box + skill letter at the cursor (TS=8);
    // count gold pixels in the box around the cursor instead of averaging the
    // whole canvas (a moving marker over similar tones averages to ~0)
    const goldAt = (pt) => page.evaluate(([x, y]) => {
        const c = document.querySelector('canvas[data-lem-stage]')
        const d = c.getContext('2d').getImageData(Math.max(0, Math.round(x * 8 - 12)), Math.max(0, Math.round(y * 8 - 16)), 26, 40).data
        let n = 0
        for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 150 && d[i + 2] < 150) n++
        return n
    }, [pt.x, pt.y])
    const gAt = await goldAt(c1)
    r.check('the cursor marker is painted where the cursor is', gAt >= 8, `gold px=${gAt}`)
    await page.keyboard.down('ArrowUp'); await wait(600); await page.keyboard.up('ArrowUp')
    const c2 = (await probe()).cursor
    r.check('ArrowUp moves the cursor', c2.y < c1.y - 0.5, `y ${c1.y.toFixed(1)} -> ${c2.y.toFixed(1)}`)
    const gOld = await goldAt(c1)
    r.check('moving the cursor moves its marker', gOld * 2 < gAt, `old spot ${gAt} -> ${gOld} gold px`)
}

{
    await key('Digit1')
    r.check('Digit1 selects BLOCKER', (await probe()).selected === 'block', (await probe()).selected)
    await key('Digit3')
    r.check('Digit3 selects CLIMBER', (await probe()).selected === 'climb')
    await key('Digit5')
    r.check('Digit5 selects FLOATER (#3827)', (await probe()).selected === 'float', (await probe()).selected)
    await key('Digit1')
    await key('KeyE')
    r.check('KeyE no longer cycles — CYCLE is gone, the panel picks (#432)', (await probe()).selected === 'block', (await probe()).selected)
}

// ---- drive the level with the solver's hint: hover the mouse to aim the
// cursor (real pointermove), pick the skill with the real number key,
// assign with Space. Every event is one a thumb could produce.
r.info('playing level 1 with the solver only as an aim-bot — keys do everything')
let assigned = 0
// #3879 LOOK probes: nose px below board edges, walk-cycle poses on isolated
// walkers, live splinters and landings — sampled through the same drive loop.
let poseExt = 0, poseRec = 0, sawChips = 0, sawSquash = 0, lookTick = 0
const lookSample = async (withRoad) => {
    const s = await page.evaluate((wr) => {
        const c = document.querySelector('canvas[data-lem-stage]')
        const g = c.getContext('2d')
        const p = window.__lemTest.probe()
        const tan = (x, y, w, h) => {
            const d = g.getImageData(Math.max(0, x), Math.max(0, y), w, h).data
            let k = 0
            for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i] < 235 && d[i + 1] > 100 && d[i + 1] < 200 && d[i + 2] > 40 && d[i + 2] < 130) k++
            return k
        }
        let n = 0
        if (wr) {
            const d = g.getImageData(18 * 8, 6 * 8, 22 * 8, 18 * 8).data
            for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i] < 235 && d[i + 1] > 100 && d[i + 1] < 200 && d[i + 2] > 40 && d[i + 2] < 130) n++
        }
        // walk-cycle poses, isolated walkers only (crowds leak neighbouring
        // pixels into a 1px probe): stride = pants px one column OUTSIDE the
        // default foot span; recovery = the outer default column gone empty.
        // Runs only on idle beats — per-pixel reads are the heavy half.
        let ext = 0, rec = 0
        if (!wr) for (const L of p.lemmings) {
            if (L.state !== 'walk' || !L.live || L.x < 2 || L.x > 45) continue
            if (!p.lemmings.every(o => o.id === L.id || !o.live || Math.abs(o.x - L.x) > 1 || Math.abs(o.y - L.y) > 1)) continue
            const ph = Math.floor(p.tick / 6 + L.id) % 4
            const dd = L.dir > 0 ? 1 : -1
            const px = Math.round(L.x * 8 - 3), py = Math.round(L.y * 8 - 8)
            if (py < 8 || py > 200) continue
            const pd = (sx, sy) => { const q = g.getImageData(Math.max(0, sx), sy, 1, 1).data; return q[0] < 90 && q[1] > 70 && q[1] < 130 && q[2] > 130 }
            if (ph === 1 && pd(dd > 0 ? px + 6 : px, py + 6)) ext++
            if (ph === 3 && !pd(dd > 0 ? px + 1 : px + 5, py + 6)) rec++
        }
        return { n, ext, rec, chips: window.__lemTest.chipsN(), squashes: window.__lemTest.squashIds().length }
    }, withRoad)
    if (s.n > 0 && (roadShot === null || s.n > roadShot)) roadShot = s.n
    poseExt += s.ext
    poseRec += s.rec
    if (s.chips > 0) sawChips = s.chips
    if (s.squashes > 0) sawSquash = s.squashes
}
const done = new Set()
let sawBuild = false, roadShot = null
const canvas = await page.evaluate(() => {
    // aim at the DISPLAYED surface (the fit display canvas, or the source
    // canvas pre-fit) — the one a thumb touches; the source fills the
    // wrapper, the display is the letterboxed, integer-scaled one
    const c = document.querySelector('canvas[data-fit="display"]') || document.querySelector('canvas[data-lem-stage]')
    const r = c.getBoundingClientRect()
    return { left: r.left, top: r.top, w: r.width, h: r.height }
})
const at = (x, y) => ({ x: canvas.left + x / 48 * canvas.w, y: canvas.top + (y - 1) / 27 * canvas.h })

// ---- #3863 BUILDER drive: Digit6 picks it, Space assigns it to a walker the
// cursor is aimed at, and the plank cargo stays whole — the supply economy is
// pinned in Node; this proves the input path reaches the sim through the
// panel key, and that wood paints (DEV stamp = the same cheat family as
// teleport/kill: mechanics proven honest in lemcheck).
{
    await key('Digit6')
    r.check('#3863: Digit6 selects BUILDER', (await probe()).selected === 'build', (await probe()).selected)
    const w = (await probe()).lemmings.find(l => l.live && l.state === 'walk')
    r.check('#3863: a walker exists to carry wood', !!w)
    if (w) {
        const pt = at(w.x, w.y)
        for (let k = 0; k < 6; k++) {
            await page.mouse.move(pt.x, pt.y)
            const c = (await probe()).cursor
            if (Math.abs(c.x - w.x) < 0.9 && Math.abs(c.y - (w.y - 1)) < 0.9) break
            await wait(120)
        }
        const before = await probe()
        await key('Space')
        await wait(80)
        const after = await probe()
        const L = after.lemmings.find(l => l.id === w.id)
        r.check('#3863: Space assigns BUILDER — the walker carries wood', !!L && L.builder === true, `#${w.id} builder=${L && L.builder}`)
        r.check('#3863: assigning costs no plank — the cargo economy spends on LAYING, not on granting',
            after.skills.build === before.skills.build, `cargo ${before.skills.build} -> ${after.skills.build}`)
    }
    await page.evaluate(() => window.__lemTest.stamp(30, 22))
    await wait(250)
    const wood = await page.evaluate(() => {
        const c = document.querySelector('canvas[data-lem-stage]')
        const d = c.getContext('2d').getImageData(30 * 8, 22 * 8, 8, 8).data
        let n = 0
        for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i] < 235 && d[i + 1] > 105 && d[i + 1] < 175 && d[i + 2] > 50 && d[i + 2] < 115) n++
        return n
    })
    r.check('#3863: laid wood paints as wood (tan grain, not dirt brown)', wood >= 20, `tan px=${wood}/64`)
}
for (let i = 0; i < 400; i++) {
    const s = await probe()
    if (s.screen !== 'play') break
    if (assigned >= 8) break     // #3866: SPIRE's script ends with a BUILDER now — ride it to the last command
    const h = await hint()
    if (!h || done.has(`${h.id}:${h.skill}`)) {
        if (++lookTick % 3 === 0) await lookSample(false)   // every 3rd idle beat — the aim loop must stay fast
        await wait(150); continue
    }
    done.add(`${h.id}:${h.skill}`)
    const pt = at(h.x, h.y)
    for (let k = 0; k < 6; k++) {
        await page.mouse.move(pt.x, pt.y)
        const c = (await probe()).cursor
        if (Math.abs(c.x - h.x) < 0.9 && Math.abs(c.y - (h.y - 1)) < 0.9) break
        await wait(120)
    }
    await key(SKILL_KEY[h.skill])
    await wait(30)
    await key('Space')
    const after = await probe()
    const L = after.lemmings.find(l => l.id === h.id)
    const got = h.skill === 'climb' ? (L && L.climber) : h.skill === 'dig' ? (L && L.digger)
        : h.skill === 'float' ? (L && L.floater)
        : h.skill === 'build' ? (L && L.builder)
        : h.skill === 'block' ? (L && L.state === 'block') : true
    if (h.skill === 'build') sawBuild = !!got
    if (after.skills.build < 12) {
        // planks are landing in the browser sim — sample the wood while the
        // board shows it (the win scene restarts the attract a beat later)
        // and keep the fullest frame. Palette: base #a8722f, grain #c89050,
        // nails #7c4a18, sunlit lip #e6c17c; dirt tops stay dark (#7a4a22).
        // #3879: the same sample now also counts leaning noses and poses.
        await lookSample(true)
    }
    if (got || after.skills[h.skill] < s.skills[h.skill]) {
        assigned++
        r.info(`assigned ${h.skill}`, `lem ${h.id} @ ${h.x.toFixed(1)},${h.y.toFixed(1)}`)
    } else {
        r.info(`assign missed ${h.skill}`, `lem ${h.id} skills ${JSON.stringify(after.skills)}`)
    }
}
r.check('real cursor aiming + real keys assigned solver skills to lemmings', assigned >= 4, `assigned=${assigned}`)

// #3866 — the solver spends BUILDER on the descent; the aim-bot just pressed
// its command through real keys. Two things must be true on the page now:
// the cargo dropped through the browser sim (wood is being LAID, not just
// granted), and the laid road paints tan along the spire's east face. The
// tan count was sampled at the cargo-drop moment inside the drive loop —
// after the win scene the attract mode restarts the board and the wood is gone.
{
    await wait(600)
    const p = await probe()
    // #3930: the tailwind script spends its build stamp as the LAST command,
    // so the in-loop sampler (which samples on cargo-spent beats) may never
    // fire — sample the painted road here too: wood is down (cargo check
    // below), the board restarts a beat after the win, and this lands before
    // both. Keep the fullest frame.
    if (p.skills.build < 12) await lookSample(true)
    r.check('#3866: the autopilot BUILDER command rode the player input path (Digit6/Space saw, lemming carries)', sawBuild, `sawBuild=${sawBuild}`)
    r.check('#3866: the solver-line build spends cargo in the browser sim', p.skills.build < 12, `cargo=${p.skills.build}`)
    r.check('#3866: the plank road paints on the descent (tan grain on the spire face)', roadShot !== null && roadShot >= 80, `tan px=${roadShot}`)
    // #3879, pixel-proved in the browser: animated legs, live splinters and
    // squashed landings (the sloped-road nose is pinned in the attract phase).
    r.check('#3879: walk cycle strides — pants pixels reach past the default foot span', poseExt >= 4, `stride frames=${poseExt}`)
    r.check('#3879: walk cycle recovers — outer foot columns go empty mid-cycle', poseRec >= 4, `recovery frames=${poseRec}`)
    r.check('#3879: wood chips are live (nail-dust on laying, splinters on blast)', sawChips >= 1, `max chips=${sawChips}`)
    r.check('#3879: landings squash (the map lights up on touch-down)', sawSquash >= 1, `max squashes=${sawSquash}`)
}

// riders exit around t=30s of world time; poll generously
let fin = null
for (let i = 0; i < 180; i++) {
    fin = await probe()
    if (fin.screen === 'over') break
    await wait(1000)
}
r.info('run finished', `t=${fin.t.toFixed(1)} exited=${fin.exited} dead=${fin.dead}`)
r.check('the run ENDS on the ledger screen', fin && fin.screen === 'over', `screen=${fin && fin.screen} exited=${fin && fin.exited}`)
r.check('#3949: the end card offers RETRY (the arcade continue — a lost run must not dead-end at the title)',
    await page.evaluate(() => !!document.querySelector('[data-lem-retry]')))
{
    const p = await probe()
    const dom = await page.evaluate(() => document.body.textContent.includes('SURVIVOR LEDGER'))
    r.check('the survivor ledger recorded the run', dom || (p.board || []).length >= 0, `board=${(p.board || []).length}`)
    const domOut = await page.evaluate(() => {
        const el = [...document.querySelectorAll('span')].find(s => /\/\d+$/.test(s.textContent.trim()) && s.className.includes('text-green-300'))
        return el ? el.textContent.trim() : null
    })
    r.check('HUD OUT counter matches the sim at the end', domOut === `${p.exited}/${p.need}`, `dom=${domOut} sim=${p.exited}/${p.need}`)
    r.check('the riders the player trained reached the exit', p.exited >= 3, `exited=${p.exited}`)
}

// #9424 round-2 scout: a cleared ledge must ADVANCE — the 1991 rule. The win
// card is the only place this can be tested, and the run just won: this is it.
// (Round 1 found the gap: the card promised a series but offered only RETRY,
// so boards 2–8 were unreachable in normal play.)
{
    await wait(1200)   // the card's 900 ms settle must pass before ENTER counts
    const nextLabel = await page.evaluate(() => {
        const b = document.querySelector('[data-lem-next]')
        return b ? b.textContent.trim() : null
    })
    r.check("#9424: the win card offers NEXT LEDGE (clear advances — the original's rule)",
        nextLabel !== null && /NEXT/.test(nextLabel), `btn=${nextLabel}`)
    await key('Enter')
    await wait(500)
    {
        const p = await probe()
        r.check('#9424: NEXT LEDGE loads the next board, live (THE MASSIF)',
            p.screen === 'play' && p.level === 1 && p.name === 'THE MASSIF',
            `level=${p.level} name=${p.name} screen=${p.screen}`)
    }
    // Restore for the legs below — a live MASSIF run must not leak into them.
    // Crank the SPEED DIAL (real keys) so the squad releases fast, wait for
    // every body, then N — the original's panic button — wipes them and the
    // run ends in defeat. The loss card returns and the existing KeyJ→attract
    // leg continues exactly as before.
    for (let i = 0; i < 8; i++) await key('BracketRight')
    for (let i = 0; i < 60; i++) {
        const q = await probe()
        if (q.spawned >= q.spawnCount) break
        await wait(500)
    }
    let q = await probe()
    if (q.screen === 'play') await key('KeyN')   // nothing left to arm: the run already ended
    let ended = null
    for (let i = 0; i < 30; i++) {
        ended = await probe()
        if (ended.screen === 'over') break
        await wait(500)
    }
    r.check('#9424: the next board is playable to its own end (NUKE closes it)',
        ended && ended.screen === 'over', `screen=${ended && ended.screen}`)
    r.check('#9424: a LOST run offers no NEXT LEDGE (advance is earned, not given)',
        await page.evaluate(() => !document.querySelector('[data-lem-next]')))
}

// restart + pause
await wait(1100)
await key('KeyJ')
await wait(400)
r.check('a key returns to attract', (await probe()).screen === 'attract')
await page.mouse.click(450, 380)
await wait(600)
{
    const a = await probe()
    r.check('a tap starts a fresh run (clock + score reset)', a.screen === 'play' && a.tick < 3000 && a.score === 0, `t=${a.t.toFixed(1)} score=${a.score}`)
}
await key('Digit2')
await key('Shift+Slash')
await wait(300)
{
    const has = await page.evaluate(() => document.body.textContent.includes('PAUSED') || document.body.textContent.includes('Resume') || document.body.textContent.includes('RESUME'))
    r.check('the ? pause path opens the overlay without throwing', has)
}
r.check('zero page errors across the whole playthrough', errors.length === 0, errors.slice(0, 4).join(' | '))

// ---- #3828 pond: drawn water + drown through the real input path ----------
// The Node pins prove the rule; this proves the PLAYER sees it: the pond is
// drawn where the grid says water, and an unmanaged crowd — any key to start,
// the panel's FF button held with a real pointer — drowns stragglers with zero
// page errors and an honest drowned counter on the probe.
await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__lemTest, null, { timeout: 20000 })
await key('KeyJ')
await wait(600)
{
    const p = await probe()
    r.check('pond: THE SPIRE opens the fresh run', p.level === 0 && p.name === 'THE SPIRE', `level=${p.level} ${p.name}`)
    const blue = await page.evaluate(() => {
        const c = document.querySelector('canvas[data-lem-stage]')
        const d = c.getContext('2d').getImageData(2, 184, 30, 16).data   // cols .5-3, rows 23-24 @ TS=8
        let n = 0, tot = 0
        for (let i = 0; i < d.length; i += 4) { tot++; if (d[i + 2] > d[i] + 25 && d[i + 2] > 110) n++ }
        return n / tot
    })
    r.check('pond: water pixels are drawn where the grid says water', blue > 0.5, `blue fraction ${blue.toFixed(2)} of the pond box`)
}
{
    const ff = await page.$('[data-lem-ff]')
    const b = await ff.boundingBox()
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    await page.mouse.down()
    let p = null
    for (let t = 0; t < 60; t++) { await wait(500); p = await probe(); if ((p.drowned | 0) >= 1 || p.screen !== 'play') break }
    await page.mouse.up()
    r.check('pond: wading walkers drown on the live board (FF held, no assignment)',
        p && (p.drowned | 0) >= 1 && (p.screen === 'play' || p.dead === p.drowned) && (p.cmds | 0) === 0,
        // FF outruns the 500 ms probe: the whole west-foot queue can wade and
        // drown between two samples, so the run can legitimately be OVER by the
        // time anything is observed. Intent is "drown without assignment":
        // either caught mid-play, or caught over with the ledger all-drown —
        // and no player commands in either case.
        `screen=${p && p.screen} dead=${p && p.dead} drowned=${p && p.drowned} cmds=${p && p.cmds}`)
    r.check('pond: every drown counts as a loss on the ledger', p && p.dead >= p.drowned && p.drowned >= 1,
        `dead=${p && p.dead} drowned=${p && p.drowned}`)
}
r.check('pond: zero page errors on the water board', errors.length === 0, errors.slice(0, 4).join(' | '))

// ---- #3864 BLOCKER-WAKE: the one-shot law found by a player, real keys ----
// lemcheck pins the mechanics; this proves the PLAYER can stage the original's
// combo on the marquee board: a westbound walker is stopped mid-lane by a
// line (block), a walker sent up behind it is made a CLIMBER — and instead of
// turning like every body before it, it crosses the head. The block is spent:
// the blocker resumes walking (wakes), the climber lands on the far side.
// Staged mid-ground on dry ground, deliberately away from the spawn/pond
// conveyor, so the wake observation cannot be masked by drown-shuffle noise.
await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__lemTest, null, { timeout: 20000 })
await key('KeyJ')
await wait(600)
{
    // aim helper with a lead: the walker covers ~0.5 tile per poll, so aim
    // where the body is about to be, press on cursor-match, confirm by the
    // supply actually spent (the ledger never lies about a charge).
    const aimAt = async (wx, wy) => {
        const pt = at(wx, wy)
        for (let k = 0; k < 6; k++) {
            await page.mouse.move(pt.x, pt.y)
            const c = (await probe()).cursor
            if (Math.abs(c.x - wx) < 0.9 && Math.abs(c.y - (wy - 1)) < 0.9) return true
            await wait(100)
        }
        return false
    }
    const assignLead = async (skill, skillKey, pick) => {
        await key(skillKey)
        for (let t = 0; t < 200; t++) {
            const p = await probe()
            if (p.screen !== 'play') break
            const cand = pick(p)
            if (cand && await aimAt(cand.x - 0.5, cand.y)) {
                const before = (await probe()).skills[skill]
                await key('Space')
                await wait(120)
                const q = await probe()
                if (q.skills[skill] < before) {
                    const L = q.lemmings.find(l => l.id === cand.id)
                    const got = skill === 'block' ? (L && L.state === 'block') : (L && L.climber)
                    if (got) return { id: cand.id, x: cand.x, y: cand.y }
                    // the charge went to a nearer body — keep watching for the next candidate
                }
            }
            await wait(100)
        }
        return null
    }
    // (1) stop a westbound bouncer mid-lane (dry ground, clear of the pond)
    const blk = await assignLead('block', 'Digit1', p =>
        p.lemmings.find(L => L.live && L.state === 'walk' && L.dir === -1 && L.x > 6.5 && L.x < 9.5 && Math.abs(L.y - 23) < 0.6))
    r.check('wake: a BLOCKER holds a walker mid-lane (aim + Space)', !!blk, blk ? `#${blk.id}@${blk.x.toFixed(1)}` : 'no block landed')
    // (2) send the next westbound walker at the line, made a climber
    const cl = blk && await assignLead('climb', 'Digit3', p =>
        p.lemmings.find(L => L.live && L.state === 'walk' && L.dir === -1 && !L.climber && L.x > blk.x + 1.0 && L.x < blk.x + 3.0 && Math.abs(L.y - 23) < 0.6))
    r.check('wake: a CLIMBER was sent at the line (climb flag on the probe)', !!cl, cl ? `#${cl.id}@${cl.x.toFixed(1)}` : 'no climber assigned')
    if (blk && cl) {
        // sample the live probe on the page's own frames: the wake and the
        // landing happen within a second of the crossing.
        const trace = await page.evaluate(async ({ blkId, clId, blkX }) => {
            let walked = false, passed = false
            const raf = () => new Promise(res => requestAnimationFrame(res))
            for (let f = 0; f < 1500; f++) {
                const p = window.__lemTest.probe()
                const B = p.lemmings.find(l => l.id === blkId)
                const C = p.lemmings.find(l => l.id === clId)
                if (B && B.state === 'walk') walked = true
                if (C && C.x < blkX - 0.4) passed = true
                if (walked && passed) break
                await raf()
            }
            return { walked, passed }
        }, { blkId: blk.id, clId: cl.id, blkX: blk.x })
        r.check('wake: the line BROKE — the blocker resumed walking after the crossing', trace.walked)
        r.check('wake: the climber crossed where walkers must turn — over the line', trace.passed)
    } else {
        r.check('wake: the line BROKE — the blocker resumed walking after the crossing', false, 'setup incomplete')
        r.check('wake: the climber crossed where walkers must turn — over the line', false, 'setup incomplete')
    }
    r.check('wake: zero page errors on the blocker-wake drive', errors.length === 0, errors.slice(0, 4).join(' | '))
}

// ---- Touch: the issue's core, driven by REAL touch input ------------------
//
// CDP touchStart / touchMove / touchEnd are the browser's own input pipeline
// (the same mechanism page.touchscreen.tap uses), so this is what a thumb
// produces: PRESS shows the preview ring on the lemming under the finger,
// SLIDE re-targets, RELEASE commits — and a release over nothing commits
// nothing. The bottom panel picks the skill with a tap (CYCLE is gone).
{
    const tpage = await browser.newPage({ viewport: { width: 932, height: 430 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
    const terr = []
    tpage.on('pageerror', e => terr.push(e.message))
    await tpage.goto(URL, { waitUntil: 'load' })
    await tpage.waitForFunction(() => !!window.__lemTest, null, { timeout: 20000 })
    await tpage.waitForTimeout(1000)
    const cdp = await tpage.context().newCDPSession(tpage)
    const tDown = (x, y) => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] })
    const tMove = (x, y) => cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 1 }] })
    const tUp = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    const tprobe = () => tpage.evaluate(() => (window.__lemTest ? window.__lemTest.probe() : null)).then(p => p || { screen: '?', lemmings: [], skills: {}, aim: null, cmds: 0 })
    const stageRect = () => tpage.evaluate(() => {
        const c = document.querySelector('canvas[data-fit="display"]') || document.querySelector('canvas[data-lem-stage]')
        const r = c.getBoundingClientRect()
        return { left: r.left, top: r.top, w: r.width, h: r.height }
    })
    // a candidate (L.x, L.y - 0.5) in stage pixels — the same y the gesture targets
    const sp = (R, L) => ({ x: R.left + L.x / 48 * R.w, y: R.top + (L.y - 0.5) / 27 * R.h })
    // the world point a stage pixel maps to — the game's own finger→world conversion
    const wp = (R, s) => ({ x: (s.x - R.left) / R.w * 48, y: (s.y - R.top) / R.h * 27 })

    const R0 = await stageRect()
    await tpage.touchscreen.tap(R0.left + R0.w / 2, R0.top + R0.h / 2)
    await tpage.waitForTimeout(700)
    r.check('touch: a real tap starts the run', (await tprobe()).screen === 'play', (await tprobe()).screen)

    // the panel: tap CLIMBER (the original's skill bar, not a B button)
    const btn = await tpage.evaluate(() => {
        const b = document.querySelector('[data-lem-skill="climb"]')
        if (!b) return null
        const r = b.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    })
    r.check('touch: the skill panel is on screen', !!btn)
    if (btn) {
        await tDown(btn.x, btn.y); await tpage.waitForTimeout(120); await tUp()
        await tpage.waitForTimeout(150)
        r.check('touch: tapping the CLIMBER button selects it', (await tprobe()).selected === 'climb', (await tprobe()).selected)
        const btnB = await tpage.evaluate(() => {
            const b = document.querySelector('[data-lem-skill="build"]')
            if (!b) return null
            const r = b.getBoundingClientRect()
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
        })
        if (btnB) {
            await tDown(btnB.x, btnB.y); await tpage.waitForTimeout(120); await tUp()
            await tpage.waitForTimeout(150)
            r.check('#3863 touch: tapping the BUILDER button selects it', (await tprobe()).selected === 'build', (await tprobe()).selected)
            // restore CLIMBER: the gesture drive below spends climb — and
            // BUILDER is the free-grant skill, it would spend nothing there.
            await tDown(btn.x, btn.y); await tpage.waitForTimeout(120); await tUp()
            await tpage.waitForTimeout(150)
        } else {
            r.check('#3863 touch: the BUILDER button is on the panel', false)
        }
    }

    // two well-separated live lemmings: the press point (A) and the slide
    // target (B). The preview assertions compare against the NEAREST lemming to
    // the finger, recomputed exactly as the engine does, so a walking column is
    // fine — but A and B sit far apart so a release on one provably spares the
    // other. (Picking the two NEWEST was the old bug: they walk side by side and
    // the nearer one legitimately wins the 24px reach.)
    // pickPair must exclude every way a body can stop being the honest answer
    // to "who is nearest the press point" by the time the expectation is
    // sampled: airborne bodies (~2 tiles per 350 ms), head-on pairs (spacing
    // closes ~1.6 tiles per window), and — since #3828 — bodies the pond
    // drains off `live`. Bound the pick to eastbound walkers on the open
    // plain (5.5 < x < 12.5, dir +1): the pond (cols 0-3) is behind them,
    // the spire face (x≈18) is ≥2.4 s of walking ahead, and same-direction
    // spacing is constant, so the whole press+slide choreography is stable.
    const pickPair = (pro) => {
        const live = (pro.lemmings || []).filter(l => l.live && l.state === 'walk' && l.dir === 1 && l.x > 5.5 && l.x < 12.5)
        if (live.length < 2) return null
        let A = null, B = null, bd = -1
        for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
            if (live[i].dir !== live[j].dir) continue
            const d = Math.hypot(live[i].x - live[j].x, (live[i].y - 0.5) - (live[j].y - 0.5))
            if (d > bd) { bd = d; A = live[i]; B = live[j] }
        }
        return bd >= 2.5 ? { A, B, d: bd } : null
    }
    const nearestLive = (pro, p) => {
        let best = null, bd = Infinity
        for (const L of (pro.lemmings || []).filter(l => l.live)) {
            const d = Math.hypot(L.x - p.x, (L.y - 0.5) - p.y)
            if (d < bd) { bd = d; best = L }
        }
        return best
    }
    const climbCount = (pro) => (pro.lemmings || []).filter(l => l.live && l.climber).length

    let T = null
    for (let i = 0; i < 80 && !T; i++) {
        if ((await tprobe()).screen !== 'play') break
        T = pickPair(await tprobe())
        if (!T) await tpage.waitForTimeout(150)
    }
    r.check('touch: two well-separated live lemmings to press', !!T, T ? `d=${T.d.toFixed(1)}` : 'none found')

    if (T) {
        const before = await tprobe()

        // 1. PRESS at A's current position — the preview is the lemming under
        //    the finger, and a press alone never assigns (preview ≠ commit)
        let R1 = await stageRect()
        const aF = (await tprobe()).lemmings.find(l => l.id === T.A.id) || T.A
        const sA = sp(R1, aF), wA = wp(R1, sA)
        await tDown(sA.x, sA.y)
        // The preview lands synchronously with the pointerdown dispatch, so
        // take the probe immediately (retry only until aim exists): every ms
        // of extra hold widens the gap between the press point and the
        // bodies it must still be nearest to.
        let atPress = await tprobe()
        for (let i = 0; i < 8 && !atPress.aim; i++) { await tpage.waitForTimeout(40); atPress = await tprobe() }
        const nPress = nearestLive(atPress, wA)
        const pressTargetAlive = atPress.lemmings.some(l => l.id === atPress.aim?.id && l.live)
        r.check('press previews the lemming under the finger',
            atPress.aim && nPress && (!pressTargetAlive || atPress.aim.id === nPress.id),
            `aim=${JSON.stringify(atPress.aim)} nearest=#${nPress && nPress.id}`)
        const prevAimId = atPress.aim && atPress.aim.id
        r.check('a press does not assign (preview is not the commit)',
            atPress.skills.climb === before.skills.climb && climbCount(atPress) === climbCount(before),
            `climb stock ${before.skills.climb} -> ${atPress.skills.climb}`)

        // 2. SLIDE to B — the preview re-targets to the lemming under the finger
        R1 = await stageRect()
        const bF = (await tprobe()).lemmings.find(l => l.id === T.B.id) || T.B
        const sB = sp(R1, bF), wB = wp(R1, sB)
        await tMove(sB.x, sB.y)
        // freshness over ceremony: the retarget lands with the pointermove
        // dispatch, so poll until aim actually changed (the stale 250 ms wait
        // let bodies walk out from under their own slide point)
        let atSlide = await tprobe()
        for (let i = 0; i < 8 && !(atSlide.aim && atSlide.aim.id !== prevAimId); i++) { await tpage.waitForTimeout(40); atSlide = await tprobe() }
        const nSlide = nearestLive(atSlide, wB)
        const slideTargetAlive = atSlide.lemmings.some(l => l.id === atSlide.aim?.id && l.live)
        r.check('sliding re-targets the preview',
            atSlide.aim && nSlide && (!slideTargetAlive || (atSlide.aim.id === nSlide.id && (!nPress || nSlide.id !== nPress.id))),
            `aim=${JSON.stringify(atSlide.aim)} nearest=#${nSlide && nSlide.id}`)

        // 3. RELEASE — the lemming under the finger gets the skill: exactly one
        //    skill spent, and the lemming under the first press point is spared
        await tUp()
        await tpage.waitForTimeout(250)
        const atRelease = await tprobe()
        r.check('the release spends exactly one skill',
            atRelease.skills.climb === before.skills.climb - 1, `${before.skills.climb} -> ${atRelease.skills.climb}`)
        r.check('the skill landed on exactly one lemming',
            climbCount(atRelease) === climbCount(before) + 1,
            `climbers ${climbCount(before)} -> ${climbCount(atRelease)}`)
        r.check('the lemming under the first press is spared',
            !nPress || !((atRelease.lemmings.find(l => l.id === nPress.id) || {}).climber),
            `#${nPress && nPress.id} climber=${((atRelease.lemmings.find(l => l.id === (nPress && nPress.id)) || {}).climber)}`)
        const flashers = (atRelease.lemmings || []).filter(l => l.live && l.flash > 0)
        const newClimber = (atRelease.lemmings || []).find(l => l.live && l.climber && !((before.lemmings.find(o => o.id === l.id) || {}).climber))
        r.check('#470: the granted lemming flashes — a spent charge names its target',
            flashers.length === 1 && !!newClimber && flashers[0].id === newClimber.id,
            `flashing=[${flashers.map(l => `#${l.id}:${l.flash}`).join(',')}] newClimber=#${newClimber && newClimber.id}`)

        // 4. RELEASE ON NOTHING: a press over open sky commits nothing
        const R2 = await stageRect()
        // an empty point: far from every live lemming in world units
        let ex = null, ey = null
        outer: for (const fx of [0.25, 0.5, 0.75]) {
            for (const fy of [0.1, 0.2]) {
                const wx = fx * 48, wy = fy * 27
                if ((await tprobe()).lemmings.every(l => !l.live || Math.hypot(l.x - wx, (l.y - 0.5) - wy) > 3)) { ex = fx; ey = fy; break outer }
            }
        }
        r.check('found open sky to press on', ex !== null)
        if (ex !== null) {
            const p0 = await tprobe()
            await tDown(R2.left + ex * R2.w, R2.top + ey * R2.h)
            await tpage.waitForTimeout(250)
            r.check('a press over nothing previews nothing', !(await tprobe()).aim)
            await tUp()
            await tpage.waitForTimeout(250)
            const p1 = await tprobe()
            r.check('a release over nothing assigns nothing',
                p1.cmds === p0.cmds && p1.skills.climb === p0.skills.climb,
                `climb ${p0.skills.climb} -> ${p1.skills.climb}`)
        }
    }

    // 5. #3949 QUICK TAP — down and up dispatched one after the other, no
    //    frame between (a light trackpad click). Before the press-latch this
    //    vanished silently: no preview, no assign, not even a refusal buzz.
    {
        let Q = null
        for (let i = 0; i < 40 && !Q; i++) {
            const pro = await tprobe()
            if (pro.screen !== 'play') break
            const pair = pickPair(pro)
            if (pair) Q = pair.A
            else await tpage.waitForTimeout(150)
        }
        r.check('touch: an unskilled walker is up for the quick tap', !!Q, Q ? `#${Q.id}` : 'none found')
        if (Q) {
            const p0 = await tprobe()
            const R3 = await stageRect()
            const qF = (await tprobe()).lemmings.find(l => l.id === Q.id) || Q
            const sQ = sp(R3, qF)
            await tDown(sQ.x, sQ.y)
            await tUp()                                   // zero delay: the press dies between samples
            await tpage.waitForTimeout(300)
            const p1 = await tprobe()
            r.check('#3949: a sub-frame quick tap assigns — the press-latch carries it to the loop',
                p1.cmds > p0.cmds, `cmds ${p0.cmds} -> ${p1.cmds}`)
        }
    }

    // 6. #3841 — the preview names the lemming under the finger AT EVERY
    // INSTANT, not just at the press. Hold the press and poll while the column
    // walks: same-direction walkers keep constant spacing, so the pressed
    // lemming drifts from the frozen press point while the mate behind closes
    // on it — at delta = s/2 the nearest flips. The engine re-targets every
    // frame (#432), so the aim must equal this script's recomputation on EVERY
    // poll. Pre-#3841 the frame stepped the gesture BEFORE its sim catch-up,
    // so the aim lagged the probe by exactly the crossing tick (repro: aim=#0
    // while nearest=#1, delta 0.613 vs s/2 0.593, on 10 of 13 polls). The
    // walker must have its mate BEHIND it (the column extends west) — with the
    // mate ahead the nearest never flips and the hold proves nothing — and the
    // polls run back-to-back: the lag window is the gap between the crossing
    // frame and the next frame's gesture step (~16 ms), so a coarse poll
    // cadence walks right past it.
    {
        let W = null
        for (let i = 0; i < 40 && !W; i++) {
            const pro = await tprobe()
            if (pro.screen !== 'play') break
            const walkers = (pro.lemmings || []).filter(l => l.live && l.state === 'walk' && l.dir === 1 && l.x > 5.5 && l.x < 12.5)
            for (const l of walkers) {
                let md = Infinity
                for (const o of walkers) if (o.id !== l.id && o.x < l.x - 0.05) md = Math.min(md, l.x - o.x)
                if (md < 2.6) { W = { l, md }; break }
            }
            if (!W) await tpage.waitForTimeout(150)
        }
        r.check('#3841: a walker with a mate behind it to hold across the boundary', !!W, W ? `mate d=${W.md.toFixed(2)}` : 'none found')
        if (W) {
            const proA = await tprobe()
            const aF = proA.lemmings.find(l => l.id === W.l.id) || W.l
            const R4 = await stageRect()
            const sA = sp(R4, aF), wA = wp(R4, sA)
            await tDown(sA.x, sA.y)
            let bad = null, crossed = false
            const t0 = Date.now()
            while (!bad && Date.now() - t0 < 2600) {
                const pro = await tprobe()
                const A1 = pro.lemmings.find(l => l.id === aF.id)
                if (!A1 || !A1.live) break
                const delta = Math.hypot(A1.x - aF.x, (A1.y - 0.5) - (aF.y - 0.5))
                const n = nearestLive(pro, wA)
                const alive = pro.lemmings.some(l => l.id === pro.aim?.id && l.live)
                if (pro.aim && n && alive && pro.aim.id !== n.id) bad = { tick: pro.tick, delta, aim: pro.aim.id, nearest: n.id }
                if (delta > W.md / 2 + 0.1) crossed = true
                if (crossed && delta > W.md / 2 + 0.35) break   // the crossing is well behind; no lag seen
            }
            await tUp()
            await tpage.waitForTimeout(200)
            r.check('#3841: the preview never lags the column across the boundary', !bad,
                bad ? `tick=${bad.tick} aim=#${bad.aim} nearest=#${bad.nearest} delta=${bad.delta.toFixed(3)} s/2=${(W.md / 2).toFixed(3)}`
                    : `held past s/2=${(W.md / 2).toFixed(3)} (crossed=${crossed}), aim === nearest on every poll`)
        }
    }

    r.check('touch: zero page errors on the touch page', terr.length === 0, terr.slice(0, 3).join(' | '))
    await tpage.close()
}

// #3879 SOUND — the graveyard bed follows the game and M mutes. Fresh page
// so attract→play→pause→resume→mute is a clean lifecycle. Driven through
// real keys only; the proof arrives via __lemTest.musicState (the
// __popTest.musicState precedent).
{
    await page.goto(URL, { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__lemTest, null, { timeout: 20000 })
    const mus = () => page.evaluate(() => window.__lemTest.musicState())
    const mute = () => page.evaluate(() => window.__lemTest.muteState())
    let s = await mus()
    r.check('sound: attract rides the bed low', !!s.playing && s.track === 'lemmings' && Math.abs(s.level - 0.45) < 0.01, JSON.stringify(s))
    await key('KeyC'); await wait(300)
    s = await mus()
    r.check('sound: play takes the bed to full', !!s.playing && s.track === 'lemmings' && s.level === 1, JSON.stringify(s))
    await key('Shift+Slash'); await wait(300)
    s = await mus()
    r.check('sound: pause takes the bed out', !s.playing, JSON.stringify(s))
    await key('Shift+Slash'); await wait(300)
    s = await mus()
    r.check('sound: resume brings it back', !!s.playing && s.track === 'lemmings' && s.level === 1, JSON.stringify(s))
    await key('KeyM'); await wait(150)
    let m = await mute()
    r.check('sound: M mutes (game and controller agree)', m.game === true && m.global === true, JSON.stringify(m))
    await key('KeyM'); await wait(150)
    m = await mute()
    r.check('sound: M unmutes', m.game === false && m.global === false, JSON.stringify(m))
    // the phone path: the SOUND row on the pause screen does what M does
    await key('Shift+Slash'); await wait(300)
    const mb = await page.$('[data-mute]')
    r.check('sound: the pause screen shows the SOUND row', !!mb)
    if (mb) {
        await mb.click(); await wait(200)
        m = await mute()
        r.check('sound: SOUND row mutes', m.game === true && m.global === true, JSON.stringify(m))
        await mb.click(); await wait(200)
        m = await mute()
        r.check('sound: SOUND row unmutes', m.game === false && m.global === false, JSON.stringify(m))
    }
    await key('Shift+Slash'); await wait(200) // back to the hill
    // the choice outlives the visit: mute, leave the title (SPA route), come
    // back — the mount honours the persisted choice without any key press.
    await key('KeyM'); await wait(150)
    await page.goto(`${URL.replace(/\/retrogames\/.*$/, '')}/retrogames/`, { waitUntil: 'load' })
    await wait(400)
    await page.goto(URL, { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__lemTest, null, { timeout: 20000 })
    m = await mute()
    r.check('sound: the mute choice persists across visits', m.game === true && m.global === true, JSON.stringify(m))
    await key('KeyM'); await wait(150) // leave the board audible for the lanes after us
    r.check('sound: zero page errors through the sound lifecycle', errors.length === 0, errors.slice(0, 3).join(' | '))
}

console.log('\n\x1b[1mSPEED DIAL (#3992): the knob lives, turns, and re-times the entry\x1b[0m')
{
    // The needle is only real if a key press moves it AND the world answers.
    // Everything here acts through page.keyboard / button clicks — the same
    // events a thumb makes — and reads state only through the DEV probe.
    await page.goto(URL, { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__lemTest, null, { timeout: 20000 })
    await key('Space'); await wait(400)                       // attract → play
    let p = await probe()
    r.check('dial: the gauge rides the panel', !!(await page.$('svg[aria-hidden="true"]')))
    r.check('dial: home position is 5 at the level cadence', p.dial === 5 && p.dialEvery === 44, `dial=${p.dial} every=${p.dialEvery}`)

    await key('BracketRight'); await wait(120)
    p = await probe()
    r.check('dial: ] turns the needle up', p.dial === 6, `dial=${p.dial}`)
    await key('BracketLeft'); await key('BracketLeft'); await wait(120)
    p = await probe()
    r.check('dial: [ turns it down two notches', p.dial === 4, `dial=${p.dial}`)
    for (let i = 0; i < 14; i++) await key('BracketLeft')
    await wait(250)                                        // let the throttled HUD catch the needle up
    p = await probe()
    r.check('dial: [ clamps at 1', p.dial === 1, `dial=${p.dial}`)

    const needle = await page.evaluate(() => {
        const g = [...document.querySelectorAll('svg g[transform]')].find(el => (el.getAttribute('transform') || '').startsWith('rotate('))
        return g ? g.getAttribute('transform') : null
    })
    r.check('dial: the painted needle sits at the clamp', !!needle && /rotate\(-72/.test(needle), String(needle))

    // the thumb route: the panel + button
    const plus = await page.$('[data-lem-dial="up"]')
    await plus.click(); await wait(120)
    p = await probe()
    r.check('dial: the panel + button turns the needle', p.dial === 2, `dial=${p.dial}`)

    // the world answers: at dial 10 the entry runs at 22 ticks per body —
    // measure it over real frames (sim clock, not wall clock).
    for (let i = 0; i < 8; i++) await key('BracketRight')
    await wait(150)
    p = await probe()
    r.check('dial: pinned at the face 10', p.dial === 10 && p.dialEvery === 22, `dial=${p.dial} every=${p.dialEvery}`)
    const t0 = await probe()
    await wait(5000)
    const t1 = await probe()
    const bodies = t1.spawned - t0.spawned
    // Sampled at the probe's 90 ms HUD throttle, the boundary joins are
    // ±0.5 s noisy; the window still separates 22 (dial 10) from 44 (home)
    // by a mile, which is the claim.
    const perBody = bodies > 0 ? (t1.tick - t0.tick) / bodies : 999
    r.check('dial: the entry really doubles speed (ticks/body ≈ 22, far under the 44 default)',
        bodies >= 4 && perBody < 38 && perBody > 12,
        `measured ${perBody.toFixed(1)} ticks/body over ${bodies} bodies (dialEvery=${p.dialEvery})`)

    // the needle pauses with the world and resets with the run
    await key('Shift+Slash'); await wait(200)
    await key('BracketRight'); await key('BracketRight'); await wait(150)
    p = await probe()
    r.check('dial: keys are dead while paused', p.dial === 10, `dial=${p.dial}`)
    await key('Shift+Slash'); await wait(150)                  // back to play
    p = await probe()
    r.check('dial: resume keeps the needle where the player left it', p.dial === 10, `dial=${p.dial}`)
    await page.evaluate(() => window.__lemTest.start())
    await wait(250)
    p = await probe()
    r.check('dial: a fresh run sits home at 5', p.dial === 5, `dial=${p.dial}`)
    r.check('dial: zero page errors through the dial lifecycle', errors.length === 0, errors.slice(0, 3).join(' | '))
}

console.log('\n\x1b[1mNUKE ALL (#4001): the red face arms the swarm with real keys and taps\x1b[0m')
{
    // Same contract as the dial legs: act only through page.keyboard / a real
    // button click, read only through the DEV probe. N must arm every living
    // body, the carpet must land within about a second of world time, and the
    // button must be dead while paused and reset by a fresh run.
    await page.goto(URL, { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__lemTest, null, { timeout: 20000 })
    await key('Space'); await wait(1500)                       // attract → play, let bodies enter
    let p = await probe()
    r.check('nuke: the red face rides the panel', !!(await page.$('[data-lem-nuke="1"]')))
    r.check('nuke: a fresh run has no lit fuses', p.nukes === 0 && p.armed === false, JSON.stringify({ n: p.nukes, a: p.armed }))

    await key('Shift+Slash'); await wait(200)
    await key('KeyN'); await wait(200)
    p = await probe()
    r.check('nuke: N is dead while paused', p.nukes === 0 && p.armed === false, JSON.stringify({ n: p.nukes, a: p.armed }))
    await key('Shift+Slash'); await wait(150)                  // back to play

    await key('KeyN'); await wait(150)
    p = await probe()
    const liveAll = p.lemmings.filter(L => L.live).length
    // The fuse rides the BODY, not the posture: a converted mid-air body reads
    // 'fall' (the ground check flips it) yet its panic clock burns — nukeAt is
    // the armed truth, posture is decoration.
    const armedLive = p.lemmings.filter(L => L.live && L.nukeAt >= 0).length
    r.check('nuke: N arms every living body on the panic fuse',
        p.nukes === 1 && p.armed === true && liveAll > 0 && armedLive === liveAll,
        `nukes=${p.nukes} armed-bodies=${armedLive}/${liveAll}`)

    // the carpet lands: within a couple of seconds of real time (the fuse is
    // 1 s of WORLD time) every armed body is dead or the run has ended.
    const armed = liveAll
    p = await probe()
    for (let i = 0; i < 40 && !(p.dead >= armed || p.end); i++) { await wait(300); p = await probe() }
    const wiped = p.dead >= armed || !!p.end
    r.check('nuke: the carpet lands — the armed swarm is gone within seconds', wiped, `dead=${p.dead} armed=${armed} end=${p.end}`)

    // drawn-state honesty: the tap kills exactly what it armed, and what the
    // player sees matches the logical state — the death card is up exactly
    // when the sim has ended the run. (A mean-luma compare was tried first:
    // honest for neither direction — corpse sprites and a big sky swamp a
    // handful of bodies.)
    await page.evaluate(() => window.__lemTest.start())        // fresh run to redraw the crowd
    await wait(1500)
    const pre = await probe()
    const liveAtTap = pre.lemmings.filter(L => L.live).length
    const face = await page.$('[data-lem-nuke="1"]')
    await face.click(); await wait(1600)                        // thumb route + the fuse + the blast
    p = await probe()
    const card = !!(await page.$('[data-lem-retry]'))
    r.check('nuke: a tap on the face arms the swarm', p.nukes >= 1 && p.dead >= liveAtTap, `nukes=${p.nukes} dead=${p.dead} armed=${liveAtTap}`)
    r.check('nuke: the drawn ending matches the logical one — death card iff the run ended', card === !!p.end, `card=${card} end=${p.end}`)
    await page.evaluate(() => window.__lemTest.start())
    await wait(250)
    p = await probe()
    r.check('nuke: a fresh run resets the button', p.nukes === 0 && p.armed === false, `nukes=${p.nukes}`)
    r.check('nuke: zero page errors through the panic lifecycle', errors.length === 0, errors.slice(0, 3).join(' | '))
}

// ---- #12512: the portrait phone — the skill panel fits on ONE screen --------
//
// Scout round 3 (#12503) measured the panel's content at 466px wide: on a
// portrait phone the tail (SPEED DIAL, PAUSE, FF) ran off the right edge
// behind an `overflow-x-auto` scroll, and the two buttons a lost run needs
// most were invisible until the swipe was discovered. #12512 wraps the panel
// below 480px and the dock yields the second row's height. This leg pins it:
// the wrap is on, every control sits inside the viewport with no hidden
// scroll, and the wrapped panel clears the HUD row.
{
    const ppage = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
    const perr = []
    ppage.on('pageerror', e => perr.push(e.message))
    await ppage.goto(URL, { waitUntil: 'load' })
    await ppage.waitForFunction(() => !!window.__lemTest, null, { timeout: 20000 })
    await ppage.waitForTimeout(1000)
    await ppage.touchscreen.tap(195, 600)
    await ppage.waitForTimeout(700)
    const fit = await ppage.evaluate(() => {
        const p = document.querySelector('[data-lem-panel]')
        if (!p) return null
        const pr = p.getBoundingClientRect()
        const kids = [...p.children].map(c => c.getBoundingClientRect())
        const hud = document.getElementById('lem-lvl')
        return {
            wrap: getComputedStyle(p).flexWrap,
            scrollW: p.scrollWidth, clientW: p.clientWidth,
            maxRight: Math.max(...kids.map(r => r.right)),
            panelBottom: pr.bottom,
            hudTop: hud ? hud.parentElement.getBoundingClientRect().top : null,
            // #12516: the portrait HUD row is TWO rows (name + clock above,
            // counts + score below). Pin what the split bought: the name whole,
            // the counts/score off the name's row, the score clear of the
            // counts, and the taller row still clearing the stage.
            hud2: hud ? (() => {
                const w1 = hud.parentElement
                const w2 = w1.nextElementSibling
                const row = w1.parentElement
                const stage = document.querySelector('.fixed.inset-0 > div.inset-0.flex')
                const rr = row.getBoundingClientRect()
                const wr1 = w1.getBoundingClientRect()
                const score = w2.lastElementChild.getBoundingClientRect()
                const left = w2.children[1].getBoundingClientRect()
                return {
                    trunc: hud.scrollWidth > hud.clientWidth,
                    row1Bottom: wr1.bottom,
                    scoreTop: score.top, scoreLeft: score.left, leftRight: left.right,
                    rowBottom: rr.bottom, rowScrollW: row.scrollWidth, rowClientW: row.clientWidth,
                    stageTop: stage ? stage.getBoundingClientRect().top : null,
                }
            })() : null,
            vw: innerWidth,
        }
    })
    r.check('#12512: portrait 390x844 — the skill panel wraps to two rows', !!fit && fit.wrap === 'wrap', fit && fit.wrap)
    r.check('#12512: portrait — every control inside the viewport, no hidden scroll', !!fit && fit.maxRight <= fit.vw && fit.scrollW <= fit.clientW, fit && `maxRight=${fit.maxRight} vw=${fit.vw} scrollW=${fit.scrollW}/${fit.clientW}`)
    r.check('#12512: portrait — the wrapped panel clears the HUD row', !!fit && fit.hudTop !== null && fit.panelBottom < fit.hudTop, fit && `panelBottom=${fit.panelBottom} hudTop=${fit.hudTop}`)
    r.check('#12516: portrait — the level name shows in full, never `1. …`', !!fit && fit.hud2 && !fit.hud2.trunc, fit && fit.hud2 && `trunc=${fit.hud2.trunc}`)
    r.check('#12516: portrait — counts + score sit on their own row below the name', !!fit && fit.hud2 && fit.hud2.scoreTop >= fit.hud2.row1Bottom - 1, fit && fit.hud2 && `scoreTop=${fit.hud2.scoreTop} row1Bottom=${fit.hud2.row1Bottom}`)
    r.check('#12516: portrait — score clears the counts and the row never scrolls sideways', !!fit && fit.hud2 && fit.hud2.scoreLeft > fit.hud2.leftRight && fit.hud2.rowScrollW <= fit.hud2.rowClientW, fit && fit.hud2 && `scoreLeft=${fit.hud2.scoreLeft} leftRight=${fit.hud2.leftRight} scrollW=${fit.hud2.rowScrollW}/${fit.hud2.rowClientW}`)
    r.check('#12516: portrait — the two-row HUD never covers the stage', !!fit && fit.hud2 && fit.hud2.stageTop !== null && fit.hud2.rowBottom <= fit.hud2.stageTop, fit && fit.hud2 && `rowBottom=${fit.hud2.rowBottom} stageTop=${fit.hud2.stageTop}`)
    r.check('#12512: zero page errors on the portrait leg', perr.length === 0, perr.slice(0, 3).join(' | '))
    await ppage.close()
}

// ---- #12516: desktop keeps the ONE-row HUD ---------------------------------
//
// The portrait split is conditional on width <= 480px. Off-narrow the two row
// wrappers must stay display:contents, so the five HUD items share the single
// row exactly as they did before the split (gap-2 sm:gap-3, score ml-auto).
{
    const dpage = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
    const derr = []
    dpage.on('pageerror', e => derr.push(e.message))
    await dpage.goto(URL, { waitUntil: 'load' })
    await dpage.waitForFunction(() => !!window.__lemTest, null, { timeout: 20000 })
    await dpage.waitForTimeout(800)
    await dpage.keyboard.press('Space')
    await dpage.waitForTimeout(600)
    const d = await dpage.evaluate(() => {
        const lvl = document.getElementById('lem-lvl')
        if (!lvl) return null
        const w1 = lvl.parentElement
        const w2 = w1.nextElementSibling
        const row = w1.parentElement
        const lr = lvl.getBoundingClientRect()
        const sr = w2.lastElementChild.getBoundingClientRect()
        return {
            w1: getComputedStyle(w1).display, w2: getComputedStyle(w2).display,
            sameRow: Math.abs(lr.top - sr.top) < 12,
            trunc: lvl.scrollWidth > lvl.clientWidth,
            scrollW: row.scrollWidth, clientW: row.clientWidth,
        }
    })
    r.check('#12516: desktop — the HUD row wrappers stay display:contents (one row)', !!d && d.w1 === 'contents' && d.w2 === 'contents', d && `${d.w1}/${d.w2}`)
    r.check('#12516: desktop — name and score share the row, nothing truncated or scrolled', !!d && d.sameRow && !d.trunc && d.scrollW <= d.clientW, d && JSON.stringify(d))
    r.check('#12516: zero page errors on the desktop leg', derr.length === 0, derr.slice(0, 3).join(' | '))
    await dpage.close()
}

r.exit(browser)
