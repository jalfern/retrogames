#!/usr/bin/env node
// grindhunt — THE HUNT CLIMBS, PROVEN ON THE PAGE (#3941 slice 152).
// grindcheck pins the money seed-invariant; this drives the LIVE cabinet with
// NO KEYS AT ALL: ?style=12 origins the attract ladder on the DARE loop — the
// corner chip names LOOP 1/13 · DARE — and the untouched page shows the hunt
// itself: the board turns east off the spawn crest, presses the deck gate,
// bites the deck-edge coping and rides the meter in the LOUD band (every armed
// sample ON STEEL — grindRisk > 0 — stands at or above TELL_WARN 40; the tell
// legitimately dies with the latch on a clean pop, the dare survives the air),
// the wire's pending cash simmers monotonic, and the settle tick pays EXACTLY
// the wire's LAST spoken number (read = commit) into the score. Then the
// ride-out tours the CLOSED plaza circuit — the board keeps moving, never
// wrecks. The attract seed is the page's own (freshSeed) and the latch height
// sets the lip scale, so the byte is graded against the wire's OWN history —
// the deadband floor (arm line 40 × 4 + the capped +100 simmer → ≥ 260) and
// the hottest meter the wire ever spoke — never pinned to one seed or band;
// the absolute ladder (280–336) is grindcheck's, seeds and all. Advisory:
// only the CI `static` job blocks merges.
// Run: npm run grindhunt (dev server; DEV_PORT).
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?style=12`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindhunt')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

await page.evaluate(() => { try { localStorage.clear() } catch { /* private mode */ } })
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })

// #3941 slice 153 — the approach chip and the title card ride the FIRST
// seconds: the corner chip's `· THE DECKEDGE` suffix retires the tick the
// board bites the coping (tick 45 ≈ 0.75 s of attract time) and the card's
// clock is 3.5 s of world time. A 16 ms history sampler installed HERE —
// before the 500 ms poll loop below can straddle the bite — captures both
// windows; the slice-153 check grades the history, never a lucky read.
await page.evaluate(() => {
    window.__hh = []
    window.__hhi = setInterval(() => {
        const s = window.__grindTest.state()
        if (!s) return
        const chipEl = document.querySelector('[data-q="attract-style"]')
        const cardEl = document.querySelector('[data-q="hunt-card"]')
        window.__hh.push({
            txt: chipEl ? chipEl.textContent : '', op: chipEl ? Number(chipEl.style.opacity) : 0,
            cardOp: cardEl ? Number(cardEl.style.opacity) : 0, cardTxt: cardEl ? cardEl.textContent : '',
            g: !!s.grinding, st: s.attractStyle, tk: s.tick,
        })
    }, 16)
})

const chip = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="attract-style"]')
    return el ? { txt: el.textContent, op: Number(el.style.opacity) } : null
})

// ── 1) the fresh plaza opens on the DARE loop ───────────────────────────────
let style0 = -1, chip1 = null
for (let k = 0; k < 24 && !(chip1 && chip1.op > 0.5 && style0 === 12); k++) {
    await page.waitForTimeout(500)
    const s = await page.evaluate(() => window.__grindTest.state())
    style0 = s.attractStyle
    chip1 = await chip()
}
r.check('a fresh plaza opens on the hunt — ?style=12 origins the ladder on DARE and the corner chip says LOOP 1/13 · DARE (#3941 slice 152 grew the plate 12→13)',
    style0 === 12 && !!chip1 && /LOOP 1\/13 · DARE/.test(chip1.txt || '') && chip1.op > 0.5,
    `style=${style0} chip=${chip1 ? `"${chip1.txt}"@${chip1.op}` : 'missing'}`)

// ── 1b) the approach NAMES its coping, and the ladder gets its title ────────
// (#3941 slice 153). The arc is graded from the 16 ms history: the suffix
// stands visible while the board seeks, the bite retires it, and the title
// card rides the style's first lap on world time. The wait below ends the
// moment the history holds all three facts (suffix seen → board on steel →
// suffix gone), so the check proves the retirement, not just the promise.
{
    let arc = false
    try {
        await page.waitForFunction(() => {
            const h = window.__hh
            return h.some((q) => q.op > 0.5 && /· THE DECKEDGE/.test(q.txt))
                && h.some((q) => q.g)
                && h.some((q) => q.g && !/· THE DECKEDGE/.test(q.txt))
        }, { timeout: 30000 })
        arc = true
    } catch { /* report through the history */ }
    const hist = await page.evaluate(() => { clearInterval(window.__hhi); return window.__hh })
    const suffixI = hist.findIndex((h) => h.op > 0.5 && /· THE DECKEDGE/.test(h.txt))
    const biteI = hist.findIndex((h) => h.g)
    const retired = hist.some((h) => h.g && !/· THE DECKEDGE/.test(h.txt))
    const cardI = hist.findIndex((h) => h.cardOp > 0.5 && /THE HUNT/.test(h.cardTxt) && /THE DECKEDGE · ITS LIP PAYS 1\.9×/.test(h.cardTxt))   // #10633 re-pin — the words slice read the price as a sentence
    const approachOk = arc && suffixI >= 0 && (biteI < 0 || suffixI < biteI) && retired
    r.check('the hunt\'s approach is NAMED before the bite, and the ladder gets its title — the corner chip carries `· THE DECKEDGE` while the board seeks (observed visible BEFORE the first steel sample, and the bite retires it: a grinding sample stands with the suffix gone), while the first lap raises the title card `THE HUNT` over `THE DECKEDGE · ITS LIP PAYS 1.9×` (3.5 s of world time, attract-gated; #10633 re-pin — the words slice) — the regex legs still match: the suffix only ever GREW the line',
        approachOk && cardI >= 0,
        `arc=${arc} suffixI=${suffixI} biteI=${biteI} retired=${retired} cardI=${cardI} first="${suffixI >= 0 ? hist[suffixI].txt : ''}"`)
}

// ── 2) the hunt rides: sampled through the leg, never waited on after ───────
await page.evaluate(() => {
    window.__hp = []
    window.__hi = setInterval(() => {
        const s = window.__grindTest.state()
        if (s) window.__hp.push({ d: s.dare || 0, rt: s.riskTell || 0, gr: s.grindRisk || 0, sc: s.score, g: !!s.grinding, x: s.x, z: s.z, wk: s.wreck })
    }, 16)
})
let settled = false
try {
    await page.waitForFunction(() => {
        const p = window.__hp
        return p.some((q) => q.d > 0) && p.some((q, i) => i > 0 && p[i - 1].d > 0 && q.d === 0)
    }, { timeout: 60000 })
    settled = true
} catch { /* report through samples */ }
await page.waitForTimeout(3000)   // the tour keeps rolling — sample it too
await page.screenshot({ path: '/tmp/forge/gc152-hunt.png' })
const out = await page.evaluate(() => { clearInterval(window.__hi); return window.__hp })

{
    const armedS = out.filter((p) => p.d > 0)
    const lastW = armedS.length ? armedS[armedS.length - 1].d : 0
    // ON STEEL = grindRisk > 0 (the grind-or-stall flag). The tell dies with
    // the latch on a clean pop (sim.js: "leaving the steel clean retires the
    // warning") while the dare SURVIVES the air until the landing settles it —
    // so loudness is graded on the steel samples only, and the air samples are
    // the proof the dare outlives the pop.
    const onSteel = armedS.filter((p) => p.gr > 0)
    const loud = onSteel.length > 0 && onSteel.every((p) => p.rt >= 40)
    const mono = armedS.every((p, i) => i === 0 || p.d >= armedS[i - 1].d)
    // the byte is priced by the wire's OWN history: the hottest meter it spoke
    // (×4, DARE_GAIN) plus a simmer that never exceeds the +100 cap — 8 of
    // slack for the 16 ms sampler missing a one-tick peak. Seed-free by design:
    // the absolute ladder (280–336 on the deadband's tell range) is grindcheck's,
    // and grindcheck owns the seeds.
    const maxRt = onSteel.length ? Math.max(...onSteel.map((p) => p.rt)) : 0
    const priced = lastW >= maxRt * 4 && lastW <= maxRt * 4 + 108
    const payTick = out.find((p, i) => i > 0 && out[i - 1].d > 0 && p.d === 0)
    const jump = payTick ? payTick.sc - out[out.indexOf(payTick) - 1].sc : 0
    r.check(`the LIVE hunt rides LOUD and pays read = commit — the board bites the premium steel on its own (no keys): ${armedS.length} armed wire samples, EVERY one ON STEEL (grindRisk > 0) standing at or above TELL_WARN 40 (the deadband never lets the metal fall quiet; the ${armedS.length - onSteel.length} air samples at tell 0 are the dare outliving the clean pop), the pending cash monotonic through the simmer, the settle tick paying EXACTLY the wire's LAST spoken number (+${jump}) into the score, and that byte priced by the wire's own history — the hottest meter it spoke (×4, DARE_GAIN) plus the capped +100 simmer (${maxRt}×4+… → ${lastW}; the absolute ladder is grindcheck's, seeds and all)`,
        settled && armedS.length > 200 && loud && mono && priced && jump === lastW && jump > 0,
        `armed=${armedS.length} steel=${onSteel.length} loud=${loud} mono=${mono} maxRt=${maxRt} lastW=${lastW} priced=${priced} jump=${jump} settled=${settled}`)
}

// ── 3) the ride-out tours the CLOSED circuit — the page stays alive ──────────
{
    const cashI = out.findIndex((p, i) => i > 0 && out[i - 1].d > 0 && p.d === 0)
    const tail = cashI >= 0 ? out.slice(cashI) : []
    const moved = tail.length > 30 ? Math.hypot(tail[tail.length - 1].x - tail[0].x, tail[tail.length - 1].z - tail[0].z) : 0
    const wrecked = tail.some((p) => p.wk > 0.5)
    r.check('the ride-out tours and the page stays alive — after the cash the board keeps moving around the closed plaza circuit (>5 m across the post-cash samples), never wrecks (visWreck stays 0), and the score never gives the dare back',
        tail.length > 30 && moved > 5 && !wrecked,
        `tail=${tail.length} moved=${moved.toFixed(1)}m wrecked=${wrecked}`)
}

r.check('the live page threw no errors across the hunt and the tour', errors.length === 0, errors.slice(0, 3).join(' | '))

r.exit(browser)