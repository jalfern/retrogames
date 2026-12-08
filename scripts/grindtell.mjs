// grindtell — THE BOARD TELLS THE FALL, PROVEN ON THE PAGE (#3941 slice 149).
// grindcheck pins the tell's math and sites; this drives the LIVE loop: seat
// the board on pipe coping at a NAMED balance (armTell, drift pinned so the
// drive owns the danger), and read the tell off the running cabinet — the
// danger ladder (0 below the band, 0.5 at the middle, ~0.888 near the wash),
// the mirrored sign, ONE groan per entry into the band, the PTS pill wearing
// the bill's red only above the band, and the spark mean running HOT (bluer
// gone) while the board is in danger — the same steel, the same rail, only
// the balance different. Advisory: only the CI `static` job blocks merges.
// Run: npm run grindtell   (needs `npm run dev`; DEV_PORT names the port)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { RAILS } from '../src/games/GrindCity/park.js'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindtell')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

await page.evaluate(() => window.localStorage.clear())
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
await page.keyboard.press('Space')
await page.waitForTimeout(700)
const started = await page.evaluate(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' })
r.check('a real tap starts a run (the tell rides a live board, not a menu)', started)

// Seat at a named bal; sample the cabinet's OWN derivation + spark mean +
// pill ink through the whole ride until the rail spits the board out.
const tellLeg = async (bal) => {
    await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' && s.wreck === 0 && !s.grinding }, { timeout: 15000 })
    const okArm = await page.evaluate((b) => { const tv0 = window.__grindTest.tellView(); return { ok: window.__grindTest.armTell('pipe-near', b), c0: tv0.creaks } }, bal)
    if (!okArm.ok) r.check(`armTell(${bal}) seated the live board on pipe-near`, false, 'armTell refused (not in play?)')
    await page.evaluate(() => {
        window.__tp = []
        window.__ti = setInterval(() => {
            const s = window.__grindTest.state()
            const tv = window.__grindTest.tellView()
            const sp = window.__grindTest.sparkProbe ? window.__grindTest.sparkProbe() : null
            const pill = document.querySelector('[data-q="pts"]')
            if (s && tv) window.__tp.push({ g: !!s.grinding, d: tv.d, s: tv.s, l: tv.lean, f: tv.fan, h: tv.heat, c: tv.creaks,
                hue: sp && sp.sparks ? [sp.sparks.r, sp.sparks.g, sp.sparks.b] : null, steel: sp && sp.steel,
                ink: pill ? getComputedStyle(pill).color : '', txt: pill ? pill.textContent : '' })
        }, 16)
    })
    let rode = false
    try { await page.waitForFunction(() => (window.__tp || []).some((p) => p.g), { timeout: 4000 }); rode = true } catch { /* report through samples */ }
    let done = false
    try { await page.waitForFunction(() => window.__tp.some((p) => p.g) && window.__tp[window.__tp.length - 1].g === false, { timeout: 9000 }); done = true } catch { /* report through samples */ }
    await page.screenshot({ path: `/tmp/forge/gc149-bal${String(bal).replace('.', 'p')}.png` })
    const out = await page.evaluate(() => { clearInterval(window.__ti); return window.__tp })
    return { out: out.filter((p) => p.g), rode, done, c0: okArm.c0 }
}

// — below the band: the tell sleeps. Zero danger, zero creak, white ink.
const low = await tellLeg(0.3)
const lowCreaks = low.out.length ? low.out[low.out.length - 1].c - low.c0 : -1
r.check('a settled grind says NOTHING: d 0, lean 0, no groan, the pill keeps its white ink',
    low.rode && low.done && low.out.length > 30 && low.out.every((p) => p.d === 0 && p.l === 0) && lowCreaks === 0
    && low.out.every((p) => p.ink !== 'rgb(255, 107, 107)'),
    `${low.out.length} samples, max d ${Math.max(...low.out.map((p) => p.d))}, creaks +${lowCreaks}, ink ${JSON.stringify(low.out.at(-1) && low.out.at(-1).ink)}`)

// — the ladder on the live loop: the cabinet's d matches riskTell exactly.
const mid = await tellLeg(0.775)
const midCreaks = mid.out.length ? mid.out[mid.out.length - 1].c - mid.c0 : -1
r.check('d 0.775 rides d = 0.5 EXACTLY on the live loop and groans EXACTLY once entering the band',
    mid.rode && mid.done && mid.out.length > 30 && mid.out.every((p) => p.d === 0.5) && mid.out.every((p) => Math.abs(p.l - 0.08) < 1e-9) && midCreaks === 1,
    `${mid.out.length} samples, d set ${JSON.stringify([...new Set(mid.out.map((p) => p.d))])}, lean ${mid.out.at(-1) && mid.out.at(-1).l}, creaks +${midCreaks}`)

const hot = await tellLeg(0.95)
const hotCreaks = hot.out.length ? hot.out[hot.out.length - 1].c - hot.c0 : -1
{
    const want = (0.95 - 0.55) / 0.45   // raw — tellView speaks the unrounded ladder
    r.check(`near the wash the board SCREAMS: d = ${want.toFixed(3)} (clamped ladder), lean/fan/heat all ride d, and the pill wears the bill's red through the ride — one groan at entry`,
        hot.rode && hot.done && hot.out.length > 30 && hot.out.every((p) => Math.abs(p.d - want) < 1e-9 && p.s === 1 && p.h > 0.6)
        && hot.out.every((p) => p.ink === 'rgb(255, 107, 107)') && hotCreaks === 1,
        `${hot.out.length} samples, d ${hot.out.at(-1) && hot.out.at(-1).d}, heat ${hot.out.at(-1) && hot.out.at(-1).h}, red ${hot.out.filter((p) => p.ink === 'rgb(255, 107, 107)').length}/${hot.out.length}, creaks +${hotCreaks}`)
}

// — the mirror: the failing side flips.
const mir = await tellLeg(-0.9)
{
    const want = (0.9 - 0.55) / 0.45
    r.check('the mirrored board tips the OTHER way: s −1, lean and fan strictly negative, d unchanged across the mirror',
        mir.rode && mir.done && mir.out.length > 30 && mir.out.every((p) => p.s === -1 && Math.abs(p.d - want) < 1e-9 && p.l < 0 && p.f < 0),
        `${mir.out.length} samples, d ${mir.out.at(-1) && mir.out.at(-1).d}, lean ${mir.out.at(-1) && mir.out.at(-1).l}, fan ${mir.out.at(-1) && mir.out.at(-1).f}`)
}

// — the heat is VISIBLE: same rail, same steel, the spark mean runs redder
// while the board is in danger than while it is settled (blueness falls).
{
    const blueOf = (leg) => { const hs = leg.out.filter((p) => p.hue && p.hue[2] != null); return hs.length ? hs.reduce((a, p) => a + p.hue[2], 0) / hs.length : null }
    const b03 = blueOf(low), b95 = blueOf(hot)
    const steels = new Set([...low.out, ...hot.out].map((p) => p.steel))
    r.check('the fan runs HOT where the board is losing it: the live spark mean on the SAME coping rail carries a lower blue while bal 0.95 (ember side of the mix) than while bal 0.3 — and both legs rode the same steel',
        b03 != null && b95 != null && b95 < b03 - 0.04 && steels.size === 1 && steels.has('coping'),
        `blue b0.3 ${b03 && b03.toFixed(3)} vs b0.95 ${b95 && b95.toFixed(3)}, steels ${JSON.stringify([...steels])}`)
}

r.check('the live page threw no errors across four told rides', errors.length === 0, errors.slice(0, 3).join(' | '))

r.exit(browser)
