// grindflare — THE FREEZE CRACKLES, THE GROAN ECHOES, THE PURSE SHOUTS (#3941 slice 157 / #5556).
// grindcheck pins the three cabinet-local tells headlessly; this drives the LIVE
// cabinet through two legs. LEG 1 — the stall comb: armStall seats a frozen
// board on the deckedge lip at a HELD balance (drift 0 — the meter neither
// grows nor washes); the quiet seat (bal 0.3 → tell 23, under TELL_WARN) throws
// the slow comb and the loud re-seat (bal 0.9 → tell 70, over the warn line)
// the tightened hot comb. The grind fan is silent while stalled, so EVERY live
// spark in the pool is the comb's — the sparkProbe sighting is the proof.
// LEG 2 — the groan re-cross + the paid pill: armTell seats the rail at bal
// 0.9 (tell 81) — the groan owns the first crossing (slice 149); the sampler
// then drops the tell under WARN WITHOUT re-arming (bal 0.35 → tell 32, above
// HALF-warn) and re-crosses it upward (bal 0.53 → tell 48) — one tick, "still
// hot", while the chip shouts the paid purse `DARE +<n>` in seal gold on every
// sample (slice 157: at/over the pay floor 160 the simmer ladder stops
// whispering). tellVoices() drains the counters — the leg counts voices, never
// hears them. Waits are world-state conditions, never setTimeout; the timeouts
// are generous ceilings for software rendering.
// Advisory: only the CI `static` job blocks merges.
// Run: npm run grindflare (dev server; DEV_PORT).
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindflare')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

await page.evaluate(() => { try { localStorage.clear() } catch { /* private mode */ } })
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
await page.keyboard.press('Space')
await page.waitForTimeout(700)
r.check('a real tap starts a run (the flare rides a live board)', await page.evaluate(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' }))

// the DOM normalizes hex colors to rgb() on read-back — grade against that.
const toRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})` }

// ── LEG 1 — THE STALL CRACKLES ──────────────────────────────────────────────
// seat a quiet freeze, sight the comb's sparks over a second (the beat fires
// every 0.15 s — the pool must hold live slots); re-seat loud, sight the hot
// comb. The wire's own tell grades the band (deckedge is y-constant: tell =
// round(min(1, |bal|/1.15) × 90) — 23 quiet, 70 loud). The seat is read AFTER
// the sampling window: the sim recomputes the tell inside its own stall tick,
// so an immediate read races the first tick (a stale tell from the previous
// seat); a second of held-balance samples is well inside the 4 s auto-pop.
const leg1 = async (bal, wantLoud) => {
    const armed = await page.evaluate((b) => window.__grindTest.armStall('deckedge', b), bal)
    if (!armed) { r.check(`armStall(deckedge, ${bal}) seated the live freeze`, false, 'armStall refused'); return null }
    // sample the spark pool for a second — the comb's beats must land in it
    const comb = await page.evaluate(async () => {
        const gt = window.__grindTest
        let peak = 0, sightings = 0
        for (let i = 0; i < 40; i++) {
            const p = gt.sparkProbe()
            if (p && p.sparks && p.sparks.n > 0) { peak = Math.max(peak, p.sparks.n); sightings++ }
            await new Promise((res) => setTimeout(res, 25))
        }
        return { peak, sightings }
    })
    const seat = await page.evaluate(() => {
        const s = window.__grindTest.state()
        return s && { stall: s.stall === true, bal: s.stallBal, tell: s.riskTell || 0, grind: !!s.grinding }
    })
    return { seat, comb, bal, wantLoud }
}

const quiet = await leg1(0.3, false)
r.check('the quiet freeze crackles under the warn line — armStall seats bal 0.3 with the tell at 23 (under TELL_WARN 40, the slow comb\'s band), the grind fan silent, and the spark pool holds the comb\'s beats (live slots sighted on every sample)',
    quiet && quiet.seat.stall && Math.abs(quiet.seat.bal - 0.3) < 0.01 && quiet.seat.tell < 40 && !quiet.seat.grind && quiet.comb.sightings >= 30 && quiet.comb.peak > 0,
    quiet ? `stall=${quiet.seat.stall} bal=${quiet.seat.bal} tell=${quiet.seat.tell} grind=${quiet.seat.grind} peak=${quiet.comb.peak} sightings=${quiet.comb.sightings}/40` : 'no seat')

const loud = await leg1(0.9, true)
r.check('the loud freeze screams over the warn line — the re-seat to bal 0.9 speaks tell 70 (≥ TELL_WARN, the hot comb\'s band) and the tightened comb still throws (the pool holds live slots on every sample)',
    loud && loud.seat.stall && Math.abs(loud.seat.bal - 0.9) < 0.01 && loud.seat.tell >= 40 && loud.comb.sightings >= 30 && loud.comb.peak > 0,
    loud ? `stall=${loud.seat.stall} bal=${loud.seat.bal} tell=${loud.seat.tell} peak=${loud.comb.peak} sightings=${loud.comb.sightings}/40` : 'no seat')

// pop the freeze clean (a press pops with a hop — the sim's own exit), then
// let the board ride plaza quiet before leg 2 seats the rail.
await page.evaluate(() => { window.__grindTest.press('Space'); window.__grindTest.release('Space') })
await page.waitForFunction(() => {
    const s = window.__grindTest.state()
    return s && s.screen === 'play' && !s.stall && !s.grinding && (s.riskTell || 0) === 0
}, { timeout: 30000 })

// ── LEG 2 — THE GROAN GETS A RE-CROSS + THE PAID PURSE SHOUTS ───────────────
// drain the counters (leg 1's own crossing may have groaned), seat the rail at
// bal 0.9 (tell 81 — the groan owns the first crossing), then the in-page
// sampler owns the WHOLE ride: drop to bal 0.35 (tell 32 — under WARN, above
// HALF-warn, no re-arm), hold quiet, re-cross up to bal 0.53 (tell 48 — one
// tick), sighting the chip's DOM every sample.
const drained = await page.evaluate(() => window.__grindTest.tellVoices())
const armed2 = await page.evaluate(() => window.__grindTest.armTell('deckedge', 0.9))
if (!armed2) { r.check('armTell(deckedge, 0.9) seated the live rail (re-cross leg)', false, 'armTell refused') } else {
    await page.evaluate(() => {
        const gt = window.__grindTest
        window.__rc = { samples: [], chips: [], phase: 'down', hold: 0, done: false }
        window.__si = setInterval(() => {
            const s = gt.state()
            if (!s) return
            const m = window.__rc
            const b = s.grindBal || 0
            m.samples.push({ rt: s.riskTell || 0, bal: b, d: s.dare || 0 })
            const chipEl = document.querySelector('[data-q="simmer-chip"]')
            if (chipEl && Number(chipEl.style.opacity) > 0.5) m.chips.push({ txt: chipEl.textContent, col: chipEl.style.color, d: s.dare || 0 })
            if (m.phase === 'down') {
                if (b > 0.35) { gt.press('ArrowLeft'); gt.release('ArrowRight') }
                else { gt.release('ArrowLeft'); gt.release('ArrowRight'); m.phase = 'quiet'; m.hold = 0 }
            } else if (m.phase === 'quiet') {
                m.hold++
                if (m.hold > 30) m.phase = 'up'   // ~0.5 s of held quiet
            } else if (m.phase === 'up') {
                if (b < 0.53) { gt.press('ArrowRight'); gt.release('ArrowLeft') }
                else { gt.release('ArrowRight'); gt.release('ArrowLeft'); m.phase = 'done'; m.done = true }
            }
        }, 16)
    })
    let rode = false
    try {
        await page.waitForFunction(() => window.__rc && window.__rc.done, { timeout: 30000 })
        rode = true
    } catch { /* grade through samples */ }
    await page.waitForTimeout(400)
    const out = await page.evaluate(() => {
        clearInterval(window.__si)
        window.__grindTest.release('ArrowLeft'); window.__grindTest.release('ArrowRight'); window.__grindTest.release('Space')
        const voices = window.__grindTest.tellVoices()
        return { m: window.__rc, voices }
    })
    const m = out.m
    const first = m.samples.find((q) => q.rt >= 70)             // the seat's own loud frame
    const quietS = m.samples.filter((q, i) => i > 0 && m.samples[i - 1].bal <= 0.36 && q.bal <= 0.36 && q.rt > 20 && q.rt < 40)
    const upS = m.samples.find((q) => q.rt >= 40 && q.rt < 70 && q.bal >= 0.5)
    const paidChips = m.chips.filter((c) => c.d >= 160)
    const shoutOk = paidChips.length >= 20 && paidChips.every((c) => c.txt === `DARE +${c.d}` && c.col === toRgb('#ffd166'))
    r.check('the groan owns the first crossing and the re-cross ticks once — the seat (tell 81) groans ONCE, the countered drop to bal 0.35 rides quiet (tell 32: under WARN, above HALF-warn — no re-arm, no tick), the upward re-cross to bal 0.53 (tell 48) ticks ONCE, and tellVoices reads groans 1 / recrossTicks 1 with the armed latch still false',
        rode && m.samples.length > 60 && first && quietS.length >= 10 && upS
        && out.voices.groans === 1 && out.voices.recrossTicks === 1 && out.voices.armed === false && out.voices.loud === true && out.voices.tell >= 40,
        `rode=${rode} samples=${m.samples.length} first=${first ? first.rt : '-'} quietS=${quietS.length} up=${upS ? upS.rt : '-'} voices=${JSON.stringify(out.voices)}`)
    r.check('the paid purse shouts its number — on every sample the purse stands at/over the pay floor (160) the chip is the BARE shout `DARE +<n>` in seal gold (no SIMMER tail; the pending voice belongs below the floor), sighted on 20+ samples while the ride runs',
        shoutOk,
        `paidChips=${paidChips.length}/${m.chips.length} last=${paidChips.length ? paidChips[paidChips.length - 1].txt : '-'} col=${paidChips.length ? paidChips[paidChips.length - 1].col : '-'}`)
}

r.check('the live page threw no errors across both flare legs', errors.length === 0, errors.slice(0, 3).join(' | '))

r.exit(browser)