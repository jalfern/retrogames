// grindkiss — THE PEAK TIER KISSES, THE EDGE HEATS, THE RISE TICKS (#3941 slice 159 / #5556).
// grindcheck pins the three cabinet-local tells headlessly; this drives the LIVE
// cabinet through six legs. LEG 0 — the walk-by card: the FIRST LINE? coach
// card carries the hunt nudge (`THE DECKEDGE · ITS LIP PAYS 1.9× — HUNT IT`) before
// the first Space, and the hunt card still sells the loop. LEG 1 — the edge
// heats + the rise ticks: armStall seats the deckedge at held balances; the
// bite chip's border ramps with the LIVE tell (α ≈ 0.68 at tell 23 under
// α ≈ 0.98 at tell 39), the proximity tick fires ONCE per approach inside the
// quiet band (tell 39), never re-fires on a hold, and re-arms after a full
// drop back to plaza. Ticks 23/39 are under TELL_WARN — those pops never cash.
// LEG 2 — a plain bank pays silent: bal 0.9 (tell 70 — over warn, UNDER the
// earned tier) cashes the dare green with an EMPTY textShadow and kisses 0.
// LEG 3 — the tier bank kisses: bal 1.14 (tell 89 ≥ the earned 88 — deckedge
// ceiling 90 → round(88/90 × 90) — and under the stall's own 1.15 bail)
// cashes with the white glow on the flash's green third and kisses 1.
// LEG 4/5 — slice 160: THE ROOF EARNS ITS OWN RUNG. The tier rides the seat's
// ceiling (the wire's grindRisk — min(1, |bal|/1.15) × it, at any rt): the
// roof's is 67 → tier 66. LEG 4 seats the roof at bal 0.9 (tell 52 — over
// warn, UNDER 66): the pop cashes SILENT. LEG 5 seats it at bal 1.14 (tell 66
// = the tier, under the 1.15 bail): the kiss — where the old fixed 88 could
// never pay. kissVoices() drains
// both counters — the leg counts voices, never hears them. Waits are
// world-state conditions, never setTimeout; the timeouts are generous ceilings
// for software rendering.
// Advisory: only the CI `static` job blocks merges.
// Run: npm run grindkiss (dev server; DEV_PORT).
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindkiss')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

await page.evaluate(() => { try { localStorage.clear() } catch { /* private mode */ } })
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })

// the DOM normalizes hex colors to rgb() on read-back — grade against that.
const toRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})` }
const GREEN = toRgb('#6bff5e')
const BITE_TXT = 'A HOT RAIL CAN BITE — RIDE CLEAN'
// the edge ramp's alpha, read back from the inline borderColor
const alphaOf = (bc) => { const m = /rgba\(255, 209, 102, ([\d.]+)\)/.exec(bc || ''); return m ? parseFloat(m[1]) : -1 }

// ── LEG 0 — THE WALK-BY CARD NAMES THE PRIZE (attract, before the first Space) ──
let cardOk = false
try {
    await page.waitForFunction(() => !!document.querySelector('[data-q="coach-hunt"]'), { timeout: 8000 })
    cardOk = true
} catch { /* grade through the read below */ }
const card = await page.evaluate(() => {
    const nudge = document.querySelector('[data-q="coach-hunt"]')
    const hunt = document.querySelector('[data-q="hunt-card"]')
    return { nudge: nudge ? nudge.textContent : null, hunt: hunt ? hunt.textContent : null }
})
r.check('the walk-by card names the prize — the FIRST LINE? coach card carries the hunt nudge `THE DECKEDGE · ITS LIP PAYS 1.9× — HUNT IT` (data-q="coach-hunt") and the hunt card still sells THE HUNT over THE DECKEDGE · ITS LIP PAYS 1.9×, before a single byte of play (#10633 re-pin — the words slice read the price as a sentence)',
    cardOk && card.nudge === 'THE DECKEDGE · ITS LIP PAYS 1.9× — HUNT IT' && !!card.hunt && card.hunt.includes('THE HUNT') && card.hunt.includes('THE DECKEDGE · ITS LIP PAYS 1.9×'),
    `nudge=${JSON.stringify(card.nudge)} hunt=${JSON.stringify(card.hunt)}`)

await page.keyboard.press('Space')
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' }, { timeout: 15000 })

// ── LEG 1 — THE EDGE HEATS, THE RISE TICKS ───────────────────────────────────
// sample the coach chip over a held seat: bite samples only (a non-bite beat
// resets the edge flat), alpha graded against the wire's own tell.
const sampleChip = (ticks) => page.evaluate(async (n) => {
    const gt = window.__grindTest
    const bites = []
    let maxTell = 0
    for (let i = 0; i < n; i++) {
        const s = gt.state()
        if (s) maxTell = Math.max(maxTell, s.riskTell || 0)
        const el = document.querySelector('[data-q="coach"]')
        if (el && Number(el.style.opacity) > 0.5 && el.textContent === 'A HOT RAIL CAN BITE — RIDE CLEAN') bites.push({ bc: el.style.borderColor, bs: el.style.boxShadow })
        await new Promise((res) => setTimeout(res, 20))
    }
    return { bites, maxTell }
}, ticks)

await page.evaluate(() => window.__grindTest.kissVoices())   // drain
const seatA = await page.evaluate(() => window.__grindTest.armStall('deckedge', 0.3))
if (!seatA) { r.check('armStall(deckedge, 0.3) seated the quiet seat (edge leg)', false, 'armStall refused') }
const rideA = await sampleChip(50)
const vA = await page.evaluate(() => window.__grindTest.kissVoices())
const aA = rideA.bites.length ? alphaOf(rideA.bites[rideA.bites.length - 1].bc) : -1

const seatB = await page.evaluate(() => window.__grindTest.armStall('deckedge', 0.5))
const rideB = await sampleChip(50)
const vB = await page.evaluate(() => window.__grindTest.kissVoices())
const aB = rideB.bites.length ? alphaOf(rideB.bites[rideB.bites.length - 1].bc) : -1

r.check('the edge heats with the live tell — the quiet seat (bal 0.3 → tell 23) wears the bite chip at α ≈ 0.68 and the loud re-seat (bal 0.5 → tell 39, inside the quiet band) at α ≈ 0.98: the chip itself warns before the groan does, and the ordering is the tell\'s own',
    seatA && seatB && rideA.bites.length >= 10 && rideB.bites.length >= 10
    && Math.abs(aA - 0.681) < 0.06 && Math.abs(aB - 0.981) < 0.04 && aA < aB,
    `bites=${rideA.bites.length}/${rideB.bites.length} α(0.3)=${aA.toFixed(3)} α(0.5)=${aB.toFixed(3)} maxTell=${rideA.maxTell}/${rideB.maxTell}`)

r.check('the proximity tick fires once per approach and never on a hold — the quiet seat (tell 23, under the 30 band) ticks ZERO, the re-seat into the band (tell 39) ticks ONCE and the held second does not re-fire (kissVoices proxTicks 0 then 1)',
    vA.proxTicks === 0 && vB.proxTicks === 1 && rideA.maxTell < 30 && rideB.maxTell >= 30 && rideB.maxTell < 40,
    `proxTicks=${vA.proxTicks}/${vB.proxTicks} tells=${rideA.maxTell}/${rideB.maxTell}`)

// pop into plaza: tell drops to 0 → the latch re-arms; a fresh approach ticks again.
await page.evaluate(() => { window.__grindTest.press('Space'); window.__grindTest.release('Space') })
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' && !s.stall && !s.grinding && (s.riskTell || 0) === 0 }, { timeout: 30000 })
const seatC = await page.evaluate(() => window.__grindTest.armStall('deckedge', 0.5))
const rideC = await sampleChip(25)
const vC = await page.evaluate(() => window.__grindTest.kissVoices())
r.check('the latch re-arms after a full drop — pop to plaza (tell 0, under half the band) re-arms it, and the fresh approach to bal 0.5 ticks ONCE more (kissVoices proxTicks 1)',
    seatC && vC.proxTicks === 1 && rideC.maxTell >= 30 && rideC.maxTell < 40,
    `proxTicks=${vC.proxTicks} tell=${rideC.maxTell}`)

// pop + settle back to plaza (no cash: tell 39 < TELL_WARN — the peak never arms)
await page.evaluate(() => { window.__grindTest.press('Space'); window.__grindTest.release('Space') })
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' && !s.stall && !s.grinding && (s.riskTell || 0) === 0 }, { timeout: 30000 })

// ── LEG 2 — A PLAIN BANK PAYS SILENT ─────────────────────────────────────────
// bal 0.9 → tell 70: over the warn line (the purse arms, the pop CASHES) but
// UNDER the earned tier (deckedge ceiling 90 → round(88/90 × 90) = 88). The
// flash's green third wears NO glow; kisses 0.
await page.evaluate(() => window.__grindTest.kissVoices())   // drain (plain ride owes nothing)
const seat2 = await page.evaluate(() => window.__grindTest.armStall('deckedge', 0.9))
if (!seat2) { r.check('armStall(deckedge, 0.9) seated the plain bank', false, 'armStall refused') }
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && (s.riskTell || 0) >= 65 }, { timeout: 10000 })
await page.evaluate(() => { window.__grindTest.press('Space'); window.__grindTest.release('Space') })
// wait for the CASH frame's flash: the green third at full light
let plain = null
try {
    await page.waitForFunction(() => {
        const el = document.querySelector('[data-q="flash"]')
        if (!el || Number(el.style.opacity) < 0.9) return false
        return el.style.color === 'rgb(107, 255, 94)'
    }, { timeout: 30000 })
    plain = await page.evaluate(() => {
        const el = document.querySelector('[data-q="flash"]')
        return { txt: el.textContent, col: el.style.color, glow: el.style.textShadow, voices: window.__grindTest.kissVoices() }
    })
} catch { /* grade through the read below */ }
r.check('a plain bank pays silent — bal 0.9 (tell 70, over warn but UNDER the earned 88 tier — deckedge ceiling 90) cashes the dare: the flash\'s green third shows +<n> with an EMPTY textShadow and kissVoices reads kisses 0 (the tier\'s voice belongs to the peak alone)',
    !!plain && plain.col === GREEN && /^\+\d+/.test(plain.txt || '') && plain.glow === '' && plain.voices.kisses === 0,
    plain ? `txt=${plain.txt} col=${plain.col} glow='${plain.glow}' kisses=${plain.voices.kisses}` : 'no cash flash sighted')

// settle back to plaza before the tier seat
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && !s.air && !s.stall && !s.grinding && (s.riskTell || 0) === 0 }, { timeout: 30000 })
// stale-flash guard: LEG 2's green third still burns for its 1.2 s window —
// let it die before seating, or the tier wait matches the PLAIN bank's flash.
await page.waitForFunction(() => { const el = document.querySelector('[data-q="flash"]'); return !el || Number(el.style.opacity) < 0.1 }, { timeout: 15000 })

// ── LEG 3 — THE TIER BANK KISSES ─────────────────────────────────────────────
// bal 1.14 → tell 89 ≥ the earned tier (deckedge ceiling 90 → 88; and under
// the stall's own 1.15 bail): the
// pop CASHES and the green third wears the white glow for the sim's own 1.2 s
// window; kisses 1.
await page.evaluate(() => window.__grindTest.kissVoices())   // drain
// The flash DEATH guard: LEG 2's bank flash still burns ~1.2 s after cash —
// first wait it out (opacity < 0.1), else LEG 3's green flash read is the
// stale one. Settle, then seat.
try {
    await page.waitForFunction(() => {
        const el = document.querySelector('[data-q="flash"]')
        return !el || Number(el.style.opacity) < 0.1
    }, { timeout: 10000 })
} catch { /* leg-graded */ }
const seat3 = await page.evaluate(() => window.__grindTest.armStall('deckedge', 1.14))
if (!seat3) { r.check('armStall(deckedge, 1.14) seated the tier bank', false, 'armStall refused') }
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && (s.riskTell || 0) >= 85 }, { timeout: 10000 })
await page.evaluate(() => { window.__grindTest.press('Space'); window.__grindTest.release('Space') })
let tier = null
try {
    await page.waitForFunction(() => {
        const el = document.querySelector('[data-q="flash"]')
        if (!el || Number(el.style.opacity) < 0.9) return false
        return el.style.color === 'rgb(107, 255, 94)'
    }, { timeout: 30000 })
    tier = await page.evaluate(() => {
        const el = document.querySelector('[data-q="flash"]')
        const m = /rgba\(255, 255, 255, ([\d.]+)\)/.exec(el.style.textShadow || '')
        return { txt: el.textContent, col: el.style.color, glow: el.style.textShadow, alpha: m ? parseFloat(m[1]) : -1, voices: window.__grindTest.kissVoices() }
    })
} catch { /* grade through the read below */ }
r.check('the tier bank kisses — bal 1.14 (tell 89 ≥ the earned 88 tier — deckedge ceiling 90 → round(88/90 × 90) — under the 1.15 bail) cashes with the glow ON: the green third wears the additive white textShadow (α ≥ 0.5 at the read) and kissVoices reads kisses 1 — the same earned rung the voice struck',
    !!tier && tier.col === GREEN && /^\+\d+/.test(tier.txt || '') && tier.alpha >= 0.5 && tier.voices.kisses === 1,
    tier ? `txt=${tier.txt} α=${tier.alpha} glow='${tier.glow}' kisses=${tier.voices.kisses}` : 'no cash flash sighted')

// ── LEG 4 — THE ROOF EARNS A LOWER RUNG, AND PAYS SILENT BELOW IT (slice 160) ──
// bal 0.9 on the roof → tell 52 (min(1, 0.9/1.15) × the 67 ceiling): over the
// warn line (the purse arms, the pop CASHES) but UNDER the roof's earned tier
// (round(88/90 × 67) = 66). The green third wears NO glow; kisses 0 — the
// fixed-88 era would have called this silent too, for the wrong reason.
await page.evaluate(() => window.__grindTest.kissVoices())   // drain
// settle back off the seat + stale-flash guard (LEG 3's glow still burns ~1.2 s)
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && !s.air && !s.stall && !s.grinding && (s.riskTell || 0) === 0 }, { timeout: 30000 })
try {
    await page.waitForFunction(() => {
        const el = document.querySelector('[data-q="flash"]')
        return !el || Number(el.style.opacity) < 0.1
    }, { timeout: 10000 })
} catch { /* leg-graded */ }
const seat4 = await page.evaluate(() => window.__grindTest.armStall('roof', 0.9))
if (!seat4) { r.check('armStall(roof, 0.9) seated the roof silent bank', false, 'armStall refused') }
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && (s.riskTell || 0) >= 45 }, { timeout: 10000 })
await page.evaluate(() => { window.__grindTest.press('Space'); window.__grindTest.release('Space') })
let roofPlain = null
try {
    await page.waitForFunction(() => {
        const el = document.querySelector('[data-q="flash"]')
        if (!el || Number(el.style.opacity) < 0.9) return false
        return el.style.color === 'rgb(107, 255, 94)'
    }, { timeout: 30000 })
    roofPlain = await page.evaluate(() => {
        const el = document.querySelector('[data-q="flash"]')
        return { txt: el.textContent, col: el.style.color, glow: el.style.textShadow, voices: window.__grindTest.kissVoices() }
    })
} catch { /* grade through the read below */ }
r.check('the roof earns its own rung and pays silent below it — bal 0.9 (tell 52: min(1, 0.9/1.15) × the 67 ceiling, over warn but UNDER the roof\'s tier of 66) cashes the dare: the flash\'s green third shows +<n> with an EMPTY textShadow and kissVoices reads kisses 0 — a cheaper steel earns a cheaper rung, and the rung is the law',
    !!roofPlain && roofPlain.col === GREEN && /^\+\d+/.test(roofPlain.txt || '') && roofPlain.glow === '' && roofPlain.voices.kisses === 0,
    roofPlain ? `txt=${roofPlain.txt} col=${roofPlain.col} glow='${roofPlain.glow}' kisses=${roofPlain.voices.kisses}` : 'no cash flash sighted')

// ── LEG 5 — THE ROOF KISSES AT ITS OWN RUNG (slice 160) ───────────────────────
// bal 1.14 → tell 66 = the roof's earned tier (round(88/90 × 67) = 66; and
// under the stall's own 1.15 bail): the pop CASHES and the green third wears
// the white glow; kisses 1. Under the old fixed 88 this seat could NEVER
// kiss — the earned rung is what makes the roof's best line a prize.
await page.evaluate(() => window.__grindTest.kissVoices())   // drain
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && !s.air && !s.stall && !s.grinding && (s.riskTell || 0) === 0 }, { timeout: 30000 })
try {
    await page.waitForFunction(() => {
        const el = document.querySelector('[data-q="flash"]')
        return !el || Number(el.style.opacity) < 0.1
    }, { timeout: 10000 })
} catch { /* leg-graded */ }
const seat5 = await page.evaluate(() => window.__grindTest.armStall('roof', 1.14))
if (!seat5) { r.check('armStall(roof, 1.14) seated the roof kiss', false, 'armStall refused') }
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && (s.riskTell || 0) >= 60 }, { timeout: 10000 })
await page.evaluate(() => { window.__grindTest.press('Space'); window.__grindTest.release('Space') })
let roofKiss = null
try {
    await page.waitForFunction(() => {
        const el = document.querySelector('[data-q="flash"]')
        if (!el || Number(el.style.opacity) < 0.9) return false
        return el.style.color === 'rgb(107, 255, 94)'
    }, { timeout: 30000 })
    roofKiss = await page.evaluate(() => {
        const el = document.querySelector('[data-q="flash"]')
        const m = /rgba\(255, 255, 255, ([\d.]+)\)/.exec(el.style.textShadow || '')
        return { txt: el.textContent, col: el.style.color, glow: el.style.textShadow, alpha: m ? parseFloat(m[1]) : -1, voices: window.__grindTest.kissVoices() }
    })
} catch { /* grade through the read below */ }
r.check('the roof kisses at its own rung — bal 1.14 (tell 66 = the earned tier: round(88/90 × the 67 ceiling), under the 1.15 bail) cashes with the glow ON: the green third wears the additive white textShadow (α ≥ 0.5 at the read) and kissVoices reads kisses 1 — the same earned rung the voice struck, where the fixed-88 rule could never pay',
    !!roofKiss && roofKiss.col === GREEN && /^\+\d+/.test(roofKiss.txt || '') && roofKiss.alpha >= 0.5 && roofKiss.voices.kisses === 1,
    roofKiss ? `txt=${roofKiss.txt} α=${roofKiss.alpha} glow='${roofKiss.glow}' kisses=${roofKiss.voices.kisses}` : 'no cash flash sighted')

r.check('the live page threw no errors across all six kiss legs', errors.length === 0, errors.slice(0, 3).join(' | '))

r.exit(browser)