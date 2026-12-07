// grindfallprice — THE CLOCK READS THE GROUND, PROVEN ON THE PAGE
// (#3941 slice 147). grindcheck pins the pricing laws in the sim; this
// drives the LIVE page: seat the board on a named rail, let the drift wash
// it out at height, and read the priced bail off the running loop — the
// wreck channel arms at BAIL_T × lipPay(height), the pill names the
// premium (×1.7 / ×1.9), bailRisk rides the wire during the tumble and
// dies on resume. The same wash-out on the plaza pays base: no premium,
// no byte, no risk.
// Slice 148 funds the till (armFall(id, 500) + a seeded two-name line): the
// line banks mid-ride, and the crash then bills the bank — score drops by
// EXACTLY the bailCut the wire speaks, the pill wears `GROUND TAKES n`, and
// the plaza wash still collects NOTHING even when funded (the bank only grows).
// Slice 149 reads the WARNING side of the same lip: riskTell climbs toward the
// lip's premium while the board still stands and dies the tick it falls, plaza
// never speaks it, and armTell(id, bal) seats a held-balance line so the wire
// pins round(bal × the lip's percent) on the page — 0 at plaza, 34 at roof,
// 46 at deckedge — with the rig leaning deeper on the pricier steel.
//
// Advisory: only the CI `static` job blocks merges (AGENTS.md rule 3).
// Run: npm run grindfallprice   (needs `npm run dev`; DEV_PORT names the port)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { lipPay, BAIL_T } from '../src/games/GrindCity/sim.js'
import { RAILS } from '../src/games/GrindCity/park.js'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindfallprice')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

await page.evaluate(() => window.localStorage.clear())
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
await page.keyboard.press('Space')
await page.waitForTimeout(700)
const started = await page.evaluate(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' })
r.check('a real tap starts a run (the drive washes a live board, not a menu)', started)

// Sit at the rail, wash out at height. Poll every frame: arm when the
// wreck channel wakes, wait out the whole priced tumble before returning
// so the next leg starts on clean ground.
const fallLeg = async (id, fund = 0) => {
    await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' && s.wreck === 0 }, { timeout: 15000 })
    const okArm = await page.evaluate(([rid, f]) => window.__grindTest.armFall(rid, f), [id, fund])
    if (!okArm) r.check(`${id}: armFall seated the live board on the rail`, false, 'armFall refused (not in play?)')
    await page.evaluate(() => {
        window.__fp = []
        window.__fi = setInterval(() => {
            const s = window.__grindTest.state()
            if (s) window.__fp.push({ w: s.wreck, k: s.bailRisk, m: s.msg, c: s.bailCut, sc: s.score, t: s.riskTell })
        }, 16)
    })
    let armed = false
    try {
        await page.waitForFunction(() => (window.__fp || []).some((s) => s.w > 0), { timeout: 12000 })
        armed = true
    } catch { /* report through the samples */ }
    await page.screenshot({ path: `/tmp/forge/gc147-${id}-fall.png` })
    let rested = false
    try {
        await page.waitForFunction(() => { const l = window.__fp[window.__fp.length - 1]; return l && l.w === 0 && l.k === 0 }, { timeout: 12000 })
        rested = true
    } catch { /* report through the samples */ }
    await page.waitForTimeout(200)
    const out = await page.evaluate(() => { clearInterval(window.__fi); return window.__fp })
    return { out, armed, rested }
}

const expect = (id) => {
    const r0 = RAILS.find((x) => x.id === id)
    const rk = lipPay(r0.ay + 0.02)
    return { t: BAIL_T * rk, rk, byte: Math.round((rk - 1) * 100) }
}

// — plaza: the honest floor. Base clock, no premium words, zero risk wire —
// AND the till never pays: funded (500 + a banked line), the score still only
// ever grows across the wash (#3941 slice 148).
const plaza = await fallLeg('plaza', 500)
const plArmed = plaza.out.filter((s) => s.w > 0)
{
    r.check('a plaza wash-out pays base: the wreck arms at ~1.15 s, the pill says BAILED with NO premium, bailRisk never wakes — and the FUNDED till never pays (score never dips, bailCut never wakes, no GROUND TAKES words)',
        plaza.armed && plaza.rested && plArmed.length >= 40 && plArmed[0].w >= 1.1 && plArmed[0].w <= 1.16
        && plaza.out.some((s) => s.m && s.m.includes('BAILED') && !s.m.includes('×'))
        && plaza.out.every((s) => s.k === 0)
        && plaza.out.every((s, i) => i === 0 || s.sc >= plaza.out[i - 1].sc)
        && plaza.out.every((s) => s.c === 0)
        && !plaza.out.some((s) => s.m && s.m.includes('GROUND TAKES'))
        && plaza.out.every((s) => s.t === 0),
        `${plArmed.length} armed, first ${plArmed[0] && plArmed[0].w}, pill ${JSON.stringify((plaza.out.find((s) => s.m && s.m.includes('BAILED')) || {}).m)}, max risk ${Math.max(...plaza.out.map((s) => s.k))}, max cut ${Math.max(...plaza.out.map((s) => s.c))}, score ${plaza.out[0] && plaza.out[0].sc}→${plaza.out.at(-1).sc}`)
}

// The bill, read off the running loop: score drops on one frame while the
// rider is down; that drop must equal the bailCut the wire speaks, and the
// pill must name the SAME number.
const billOf = (out) => {
    for (let i = 1; i < out.length; i++) {
        if (out[i].w > 0 && out[i].sc < out[i - 1].sc) {
            const dec = out[i - 1].sc - out[i].sc
            return { dec, n: out[i].c, held: out.filter((s) => s.w > 0).every((s) => s.c === Math.max(out[i].c, 0)), pill: out.find((s) => s.m && s.m.includes('GROUND TAKES')) }
        }
    }
    return null
}

// — roof: the same wash-out, 67 m of air below it. Priced, spoken, wired.
const roof = await fallLeg('roof', 500)
const rfArmed = roof.out.filter((s) => s.w > 0)
{
    const e = expect('roof')
    const pill = roof.out.find((s) => s.m && s.m.includes('×'))
    const bill = billOf(roof.out)
    r.check(`a roof wash-out is ${e.rk.toFixed(3)}x honest in the same money: the wreck arms at ~${e.t.toFixed(2)} s (not 1.15), the pill carries ×${e.rk.toFixed(1)}, and bailRisk rides the wire at ~${e.byte}`,
        roof.armed && rfArmed.length >= 90 && rfArmed[0].w >= e.t - 0.05 && rfArmed[0].w <= e.t + 0.01
        && !!pill && pill.m.includes(`×${e.rk.toFixed(1)}`)
        && Math.max(...roof.out.map((s) => s.k)) >= e.byte - 2,
        `${rfArmed.length} armed, first ${rfArmed[0] && rfArmed[0].w} (want ${e.t.toFixed(4)}), pill ${JSON.stringify(pill && pill.m)}, max risk ${Math.max(...roof.out.map((s) => s.k))} (want ~${e.byte})`)
    const decay = rfArmed.every((v, i) => i === 0 || v.w <= rfArmed[i - 1].w + 1e-9)
    r.check('the stretched flight still decays monotonically to zero — a longer tumble, same honest settle',
        roof.rested && decay,
        `decay ${decay}, tail ${JSON.stringify(roof.out.slice(-3).map((s) => [s.w, s.k]))}`)
    r.check('the roof ground bills the funded till on the page: score drops by EXACTLY the bailCut the wire speaks (>0), holds it through the tumble, and the pill names the same number',
        !!bill && bill.n > 0 && bill.dec === bill.n && bill.held && !!bill.pill && bill.pill.m.includes(`GROUND TAKES ${bill.n}`),
        bill ? `drop ${bill.dec}, wire ${bill.n}, held ${bill.held}, pill ${JSON.stringify(bill.pill && bill.pill.m)}` : 'no drop sample found')
    // #3941 slice 149 — the WARNING rides BEFORE the crash and dies with it.
    const alive = roof.out.filter((s) => s.w === 0)
    const down = rfArmed
    r.check('slice 149 the roof warns before it bills: riskTell climbs toward ~67 while the board still stands on the lip (max >= 65), and the instant the wreck arms the warning is dead — tell 0 on every tumble sample (the bill owns the aftermath)',
        Math.max(...alive.map((s) => s.t || 0)) >= e.byte - 2 && Math.max(...alive.map((s) => s.t || 0)) <= e.byte
        && down.every((s) => (s.t || 0) === 0),
        `climb max ${Math.max(...alive.map((s) => s.t || 0))} (want ~${e.byte}), down-max ${Math.max(0, ...down.map((s) => s.t || 0))}`)
}

// — deckedge: above the roof's lip — more expensive still.
const edge = await fallLeg('deckedge', 500)
const egArmed = edge.out.filter((s) => s.w > 0)
{
    const e = expect('deckedge')
    const pill = edge.out.find((s) => s.m && s.m.includes('×'))
    const bill = billOf(edge.out)
    r.check(`the deck edge outbids the roof on the live page: arms at ~${e.t.toFixed(2)} s ≥ the roof's ${expect('roof').t.toFixed(2)} s, pill ×${e.rk.toFixed(1)}`,
        edge.armed && egArmed.length >= 110 && egArmed[0].w >= e.t - 0.05 && egArmed[0].w <= e.t + 0.01
        && !!pill && pill.m.includes(`×${e.rk.toFixed(1)}`),
        `${egArmed.length} armed, first ${egArmed[0] && egArmed[0].w} (want ${e.t.toFixed(4)}), pill ${JSON.stringify(pill && pill.m)}`)
    r.check('the deckedge collects like the lip it is: a funded bail there bills the bank too — drop equals wire, pill speaks the number',
        !!bill && bill.n > 0 && bill.dec === bill.n && !!bill.pill && bill.pill.m.includes(`GROUND TAKES ${bill.n}`),
        bill ? `drop ${bill.dec}, wire ${bill.n}, pill ${JSON.stringify(bill.pill && bill.pill.m)}` : 'no drop sample found')
    const aliveE = edge.out.filter((s) => s.w === 0)
    r.check('slice 149 the deckedge out-tells the roof — the live warning climbs to ~91 (>= 89, capped at 91) on the pricier lip before the wash, silent once down',
        Math.max(...aliveE.map((s) => s.t || 0)) >= 89 && Math.max(...aliveE.map((s) => s.t || 0)) <= e.byte
        && egArmed.every((s) => (s.t || 0) === 0),
        `climb max ${Math.max(...aliveE.map((s) => s.t || 0))} (want ~91)`)
}

// — #3941 slice 149 — the STEADY tell, held at a known closeness: bal 0.5 on
// plaza steel answers NOTHING (cheap is not danger at any tilt); bal 0.5 on the
// deckedge answers round(0.5 × 91) = 46 tick after tick, and the rig leans it:
// the deck's edge-lift (rigFacing roll) reads clearly deeper into the fall than
// the plaza seat at the SAME wobble. Then the line rides out clean and the
// wire goes back to zero with it.
const tellLeg = async (id, bal) => {
    await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' && s.wreck === 0 && !s.grinding }, { timeout: 15000 })
    const okArm = await page.evaluate(([rid, b]) => window.__grindTest.armTell(rid, b), [id, bal])
    if (!okArm) { r.check(`armTell seated ${id}`, false, 'armTell refused (not in play?)'); return null }
    await page.evaluate(() => {
        window.__tt = []
        window.__ti = setInterval(() => {
            const s = window.__grindTest.state()
            if (s) window.__tt.push({ t: s.riskTell || 0, g: !!s.grinding, lean: (window.__grindTest.rigFacing().lean || 0) })
        }, 16)
    })
    await page.waitForFunction(() => (window.__tt || []).length >= 14, { timeout: 8000 })
    const out = await page.evaluate(() => { clearInterval(window.__ti); return window.__tt })
    return out
}
{
    const pl = await tellLeg('plaza', 0.5)
    const rf = await tellLeg('roof', 0.5)
    const de = await tellLeg('deckedge', 0.5)
    const plSteady = pl && pl.length >= 12 && pl.every((s) => s.t === 0)
    const dePin = 46
    const deSteady = de && de.length >= 12 && de.every((s) => s.t === dePin)
    const rfPin = 34   // round(0.5 × the roof's 67) — the ladder leg the page reproduces
    const rfSteady = rf && rf.length >= 12 && rf.every((s) => s.t === rfPin)
    const med = (a) => { const v = a.map((s) => s.lean).sort((x, y) => x - y); return v[Math.floor(v.length / 2)] }
    r.check('slice 149 the steady tell reads the truth on the page: bal 0.5 at the plaza answers NOTHING on the warning wire (0 every sample — expensive is a property of the lip, not the tilt), bal 0.5 on the roof pins 34 and on the deckedge pins 46 tick after tick (close × the lip\u2019s own percent), and the rig wears its meter at any lip while the steel leans deeper into the fall the pricier it is (median lean plaza ~0.05, deckedge ~0.13 — more than double)',
        plSteady && deSteady && rfSteady && de && pl
        && Math.abs(med(pl) - 0.05) <= 0.01 && Math.abs(med(de) - 0.1317) <= 0.01
        && med(de) > med(pl) * 2 && med(pl) > 0,
        `plaza ${pl && JSON.stringify(pl.slice(0, 4))}, roof ${rf && JSON.stringify(rf.slice(0, 3))}, deckedge ${de && JSON.stringify(de.slice(0, 4))}, leans pl ${pl && med(pl).toFixed(4)} de ${de && med(de).toFixed(4)}`)
    const after = await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' && !s.grinding && (s.riskTell || 0) === 0 }, { timeout: 10000 }).then(() => true).catch(() => false)
    r.check('slice 149 the line rides out clean and the wire returns to zero with it — the steady seat ends at the rail\u2019s end, no tumble, no residual tell', after, after ? 'clean' : 'wire still speaking')
}

r.check('the live page threw no errors across three priced crashes and three tell seats', errors.length === 0, errors.slice(0, 3).join(' | '))

r.exit(browser)
