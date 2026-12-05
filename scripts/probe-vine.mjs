// probe-vine — #4985: the late-release law, end to end.
// grab (timed off the pendulum phase) → clean release → re-grab → late
// release → spin → stun → input lockout → recovery.
import { launch, requireDevServer } from './lib/harness.mjs'

const URL = `http://localhost:${process.env.DEV_PORT || 5174}/retrogames/pitfall`
await requireDevServer(URL)
const browser = await launch()
const page = await browser.newPage()
await page.goto(URL, { waitUntil: 'networkidle' })
for (let i = 0; i < 100; i++) {
    try { if (await page.evaluate(() => window.__game?.meta?.id === 'pitfall')) break } catch { /* */ }
    await new Promise(r => setTimeout(r, 100))
}

const out = await page.evaluate(() => {
    const g = window.__game
    const T = window.__pitfallTest
    const fails = []
    const ok = (cond, msg) => { if (!cond) fails.push(msg) }
    const S = () => g.state()
    const late = (s) => {
        if (s.vineAngle == null) return false
        const dir = Math.sign(s.vineVAngle) || Math.sign(s.vineAngle) || 1
        return Math.sin(s.vineAngle) * dir > 0.19
    }
    // step until pred(s) or budget; reports death separately
    const wait = (pred, budget, pad = {}) => {
        for (let t = 0; t < budget; t++) {
            g.step(pad)
            const s = S()
            if (s.pstate === 'dead') return { dead: true, t, s }
            if (pred(s)) return { done: true, t, s }
        }
        return { done: false, t: budget, s: S() }
    }
    const fresh = () => { g.reset(0); T.warpScreen(2); T.warpTo(400) }

    // Grab: stand under the vine in the tar-safe window (tick%300 < 50 keeps
    // the swell under 0.45 through the jump), jump when the tip is coming
    // home to the bottom of its arc.
    const grab = () => {
        for (let attempt = 0; attempt < 30; attempt++) {
            const r = wait(s => (s.tick % 300) < 50 && s.tarPhase <= 0.45 &&
                s.vineAngle != null && Math.abs(s.vineAngle) > 0.08 && Math.abs(s.vineAngle) < 0.3 &&
                s.vineAngle * s.vineVAngle < 0, 400)
            if (r.dead) { fresh(); continue }
            if (!r.done) { fresh(); continue }
            g.step({ a: true })          // jump
            g.step({})                    // let go of A before the grab tick
            const r2 = wait(s => s.pstate === 'swing', 35)
            if (r2.dead) { fresh(); continue }
            if (r2.done) return r2.s
        }
        return null
    }

    fresh()
    // --- A: clean release near the bottom stays a jump -------------------
    const sA = grab()
    ok(!!sA, 'A: never grabbed the vine')
    if (sA) {
        ok(sA.pstate === 'swing', `A: grab gave ${sA.pstate}`)
        const rel = wait(s => s.pstate !== 'swing', 3, { a: true })
        ok(rel.s.pstate === 'jump', `A: clean release gave ${rel.s.pstate}, want jump`)
    }

    // --- B: late release spins, lands dizzy, recovers ---------------------
    fresh()
    const sB = grab()
    ok(!!sB, 'B: never grabbed the vine')
    if (sB) {
        const w = wait(late, 140)
        ok(w.done && !w.dead, `B: late phase never came (done=${w.done} dead=${w.dead})`)
        if (w.done) {
            const rel = wait(s => s.pstate !== 'swing', 3, { a: true })
            ok(rel.s.pstate === 'spin', `B: late release gave ${rel.s.pstate}, want spin`)
            const tum = wait(s => s.spinT > 3, 6)
            ok(tum.s.spinT > 3, `B: spinT never advanced (${tum.s.spinT})`)
            const land = wait(s => s.pstate === 'stun' || s.pstate === 'dead', 90)
            ok(land.s.pstate === 'stun', `B: spin landed as ${land.s.pstate}, want stun`)
            if (land.s.pstate === 'stun') {
                ok(land.s.stunT > 0 && land.s.stunT <= 30, `B: stunT out of range (${land.s.stunT})`)
                // input lockout: left + jump for 10 ticks changes nothing
                const x0 = land.s.x
                const lock = wait(s => false, 10, { left: true, a: true })
                ok(lock.s.pstate === 'stun', `B: lockout broke stun (${lock.s.pstate})`)
                ok(lock.s.x === x0, `B: lockout moved Harry (${x0} → ${lock.s.x})`)
                const rec = wait(s => s.pstate === 'idle', 40)
                ok(rec.done && rec.s.pstate === 'idle', `B: no recovery (${rec.s.pstate})`)
            }
        }
    }
    return { fails, final: S() }
})

console.log(JSON.stringify(out, null, 1))
await browser.close()
process.exit(out.fails.length ? 1 : 0)