// grindalpha — THE CROSSING KEEPS ONE ALPHA, PROVEN ON THE PAGE (#3941 slice 206).
//
// Slice 205 composed the FIELD (every ring's vertices read the whole swell,
// so crossing rings share one surface). Slice 206 composes the INK: where k
// films share a pixel they composite to ONE film's density — each ring's
// opacity yields by 1 − (1−fade)^(1/k) so the src-over sum lands on the fade
// base exactly. grindcheck pins the law in Node (the pair/far/nested+hole
// runtime proofs with an independent triangle re-derivation); this leg proves
// the YIELD on the page: the same slow basin drive as grindfilm throws rings
// ~0.85 m apart (the 0.35 s cooldown at 2.4 m/s), and an in-page poll catches
// the FIRST moment the JOINT condition is live — rings >= 2, cross > 0.005 m
// (slice 205's film leg: the field composes) AND thin < 0.999 (slice 206's
// ink leg: crossAlpha(), the min opacity/fade ratio over the live field, is
// below 1 — some ring is yielding because its bands cross a peer's). The two
// legs are read from ONE field in ONE frame, and at the joint moment the
// geometric crossing (bands sharing a pixel) and the visible braid coincide.
// A poll that watched only one of the
// two would prove less: the swell kernel (r ± BAND/2) is WIDER than the
// ink band ([0.82r, r]), so a kernel tail can lift a vertex (> 5 mm) while
// the bands are still disjoint (thin = 1) — and a lone fringe can yield
// where the camera sees nothing. The JOINT read catches the frame where
// the geometric crossing (bands sharing a pixel — the yield's condition)
// and the visible braid coincide: at ~0.85 m spacing the bands overlap
// over a wide arc mid-crossing, and the vertices on that arc read the
// other ring's crest in the same frame the yield is live.
//
// The drive is grindfilm's own geography, gear for gear: teleport onto the
// pipe's floor and roll at 2.4 m/s; if friction drags the board under the
// gate before the second splash, one re-teleport at +0.5 s back onto the
// basin's floor finishes the throw. Then THE REST — grindswell's own exit:
// a FAST pass (speed 10) carries the board out of the water (the ellipse ends
// at z = +2); once the board is out the gate is dry and the last ring dies
// (RIPPLE_LIFE_S = 0.7 s): rings 0 and thin 1 — no phantom film AND no
// phantom yield left on a still pond (crossAlpha() answers exactly 1 while
// nothing lives or nothing crosses).
//
// Advisory: only the CI `static` job blocks merges (AGENTS.md rule 3).
// Run: DEV_PORT=5173 node scripts/grindalpha.mjs   (needs `npm run dev`)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindalpha')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

const probe = () => page.evaluate(() => window.__grindTest.alphaProbe())

// ── the run starts, the board rolls SLOW through the pipe's basin
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
r.check('the run starts from the attract with a real key', true)

// The same basin as grindfilm, gear for gear: 2.4 m/s over the gate's own
// floor of 2 — the splash still throws, and the 0.35 s cooldown spaces the
// rings ~0.85 m: inside the crossing bands' reach.
await page.evaluate(() => window.__grindTest.teleport({ x: -35, z: -14, y: -2.8, heading: Math.PI / 2, speed: 2.4, vy: 0 }))

// ── 1) THE JOINT MOMENT — catch the field composing AND the ink yielding at
// the same instant. One evaluate owns the wait (grindswell's lesson): the
// rings live 0.7 s and CDP round-trips would lose them. The poll resolves on
// the JOINT condition (rings >= 2 && cross > 0.005 && thin < 0.999) — filmProbe
// and alphaProbe read the same live field in the same frame, so the two legs
// cannot disagree about the water. The +0.5 s nudge is the leg's safety, not
// the law's — the natural second splash lands there on its own.
const joint = await page.evaluate(() => new Promise((res) => {
    const t0 = performance.now()
    let rethrown = false
    const iv = setInterval(() => {
        const a = window.__grindTest.alphaProbe()
        const f = window.__grindTest.filmProbe()
        if (a.rings >= 2 && f.cross > 0.005 && a.thin < 0.999) {
            clearInterval(iv)
            res({ ...a, cross: f.cross, ms: Math.round(performance.now() - t0) })
        } else if (!rethrown && performance.now() - t0 > 500) {
            rethrown = true
            window.__grindTest.teleport({ x: -35, z: -12.5, y: -2.8, heading: Math.PI / 2, speed: 2.4, vy: 0 })
        } else if (performance.now() - t0 > 6000) {
            clearInterval(iv)
            res({ ...a, cross: f.cross, ms: Math.round(performance.now() - t0), timeout: true })
        }
    }, 25)
}))
r.info('the joint moment, caught in-page', joint.timeout ? `TIMEOUT — no crossing within 6 s (rings=${joint.rings} cross=${joint.cross} thin=${joint.thin})`
    : `caught at +${joint.ms} ms (rings=${joint.rings} cross=${joint.cross} m thin=${joint.thin})`)
await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/alpha-braid.png` })
r.check('the slow crossing throws TWO living rings — the board\'s own splashes (grounded, over the gate\'s floor of 2, standing water), the 0.35 s cooldown spacing them ~0.85 m apart; no injected event',
    !joint.timeout && joint.rings >= 2, joint.timeout ? 'timeout' : `rings ${joint.rings}`)
r.check('THE CROSSING KEEPS ONE ALPHA — the yield is live on the page: crossAlpha() (the min opacity/fade ratio over the live field) reads < 0.999 at the joint moment — some ring\'s bands cross a peer\'s, so it paints thinner and the src-over sum lands on the fade base; slice 205\'s unyielded films would read exactly 1 here',
    !joint.timeout && joint.thin < 0.999, `thin ${joint.thin}`)
r.check('the two legs fire at the SAME instant — the field composes (cross > 0.005 m, slice 205) exactly where the ink yields (thin < 0.999, slice 206): at ~0.85 m spacing the bands overlap over a wide arc mid-crossing, and the vertices on that arc read the other ring\'s crest in the same frame the yield is live (the probes read one field, one frame)',
    !joint.timeout && joint.cross > 0.005, `cross ${joint.cross} m`)

// ── 2) THE REST — grindswell's own exit: a FAST pass (speed 10) through the
// basin throws one last ring and carries the board OUT of the water. Once the
// board is out the gate is dry and the last ring dies: rings 0 and thin 1 —
// no phantom film AND no phantom yield on a still pond.
await page.evaluate(() => window.__grindTest.teleport({ x: -35, z: -14, y: -2.8, heading: Math.PI / 2, speed: 10, vy: 0 }))
await page.waitForTimeout(3000)
const rest = await probe()
r.info('the probe after the board exited the basin', `rings=${rest.rings} thin=${rest.thin}`)
r.check('the still pond carries no phantom film and no phantom yield — once the board is out and the last ring has died, the field is empty and crossAlpha() answers exactly 1',
    rest.rings === 0 && rest.thin === 1, `rings=${rest.rings} thin=${rest.thin}`)
await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/alpha-rest.png` })

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean')

r.exit(browser)