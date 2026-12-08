#!/usr/bin/env node
// grindkick — THE PURSE BUYS SPEED, PROVEN ON THE PAGE (#3941 slice 155).
// grindcheck pins the mapping headlessly; this drives the LIVE cabinet with
// NO KEYS AT ALL: ?style=12 origins the attract ladder on the DARE loop and
// the untouched page shows the hunt cash its purse — and the settle tick's
// roll BUYS the kick the byte bought. The wire grades what the wire can
// honestly show: the speed jump at the cash stands inside the family's band
// (≥ 1.0 m/s — BASE 1.2 minus the tick's own friction, ≤ CAP + 0.1 for a
// straddled downhill sample), the score still moves by the byte ALONE (read =
// commit — the kick is momentum, never money), and the roll never breaches the
// ceiling (MAXV 11.5 + sampler slack — the clamp lives in the physics, so the
// wire can never exceed it). The kick has no DOM face on the cabinet (the
// honest gap — the sfx is its only voice, and the wire delta is that voice's
// proof here). Advisory: only the CI `static` job blocks merges.
// Run: npm run grindkick (dev server; DEV_PORT).
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?style=12`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindkick')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

await page.evaluate(() => { try { localStorage.clear() } catch { /* private mode */ } })
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })

// the 16 ms sampler rides the WHOLE hunt: the wire's purse (dare), the roll
// (speed — the stateOf wire carries it rounded to 2dp), the score and the
// wreck flag. Waits are world-state conditions, never setTimeout.
await page.evaluate(() => {
    window.__kp = []
    window.__ki = setInterval(() => {
        const s = window.__grindTest.state()
        if (s) window.__kp.push({ d: s.dare || 0, sp: s.speed || 0, sc: s.score, wk: s.wreck })
    }, 16)
})

// the cash: the wire's purse dies (>0 → 0) exactly when the feet pay.
let settled = false
try {
    await page.waitForFunction(() => {
        const p = window.__kp
        return p.some((q) => q.d > 0) && p.some((q, i) => i > 0 && p[i - 1].d > 0 && q.d === 0)
    }, { timeout: 60000 })
    settled = true
} catch { /* report through samples */ }
await page.waitForTimeout(3000)   // the ride-out keeps rolling — sample it too
const out = await page.evaluate(() => { clearInterval(window.__ki); return window.__kp })

{
    const armedS = out.filter((p) => p.d > 0)
    const lastW = armedS.length ? armedS[armedS.length - 1].d : 0
    const cashI = out.findIndex((p, i) => i > 0 && out[i - 1].d > 0 && p.d === 0)
    const payTick = cashI > 0 ? out[cashI] : null
    const spJump = payTick ? Math.round((payTick.sp - out[cashI - 1].sp) * 100) / 100 : 0
    const scJump = payTick ? payTick.sc - out[cashI - 1].sc : 0
    // the kick band: BASE 1.2 minus the cash tick's friction (measured 1.81–1.94
    // on the sim's own wire; the band keeps slack for a sampler straddling two
    // ticks) below, the CAP's word plus a downhill straddle's slack above.
    const bandOk = spJump >= 1.0 && spJump <= 2.6
    r.check(`the LIVE hunt's cash buys the roll — the board cashes the purse on its own (no keys): ${armedS.length} armed wire samples, the settle tick paying the byte into the score (read = commit — +${scJump} for a wire purse of ${lastW}, the kick is momentum, never money) AND the SAME tick's roll standing inside the kick's band (+${spJump} m/s; ≥ 1.0 = BASE 1.2 minus the tick's friction, ≤ CAP + 0.1 = the family's safety word with straddle slack)`,
        settled && armedS.length > 200 && payTick && scJump === lastW && lastW > 0 && bandOk,
        `armed=${armedS.length} lastW=${lastW} scJump=${scJump} spJump=${spJump} bandOk=${bandOk} settled=${settled}`)
}

{
    const cashI = out.findIndex((p, i) => i > 0 && out[i - 1].d > 0 && p.d === 0)
    const tail = cashI >= 0 ? out.slice(cashI) : []
    const maxSp = tail.length ? Math.max(...tail.map((p) => p.sp)) : 0
    const wrecked = tail.some((p) => p.wk > 0.5)
    r.check('the kicked roll never breaches the ceiling — across every post-cash sample the wire\'s speed stays at or below MAXV 11.5 + sampler slack (the clamp lives in the physics — the kick adds to the roll, never past the ceiling), the board keeps riding (no wreck in the tail)',
        tail.length > 30 && maxSp <= 11.51 && !wrecked,
        `tail=${tail.length} maxSp=${maxSp} wrecked=${wrecked}`)
}

r.check('the live page threw no errors across the hunt and the kicked ride-out', errors.length === 0, errors.slice(0, 3).join(' | '))

r.exit(browser)