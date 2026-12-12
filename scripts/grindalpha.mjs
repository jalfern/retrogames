// grindalpha — THE CROSSING KEEPS ONE ALPHA, PROVEN ON THE PAGE (#3941 slices 206→208).
//
// Slice 205 composed the FIELD (every ring's vertices read the whole swell,
// so crossing rings share one surface). Slice 206 composed the INK (a whole
// ring's opacity yields when its bands share ANY pixel); slice 207 made the
// yield PER-VERTEX; slice 208 moved the carrier into the FRAGMENT SHADER, so
// the yield is PER-PIXEL: the shader counts the peer bands covering EACH
// PIXEL'S OWN world position (the point test 0.82·rj ≤ d ≤ rj, fed by
// per-ring uniforms) and yields ratio = (1 − (1−base)^(1/k)) / base into
// diffuseColor.a — the k-film src-over composite 1 − (1−a')^k solved back to
// the single-film fade base, so the shared pixels land on ONE film's density
// exactly while the far edge keeps the ring's own fade. The probes sample the
// SAME law at the SAME lattice points 207's attribute carried, so this page's
// numbers do not move while the rendered pixels answer the law per-pixel.
// grindcheck pins the law in Node (the lone/pair/born/far/nested+hole runtime
// proofs with an independent point-test re-derivation); this leg proves the
// YIELD on the page: the same
// slow basin drive as grindfilm throws rings ~0.85 m apart (the 0.35 s
// cooldown at 2.4 m/s), and an in-page poll catches the FIRST moment the
// JOINT condition is live — rings >= 2, cross > 0.005 m (slice 205's film
// leg: the field composes) AND thin < 0.999 (crossAlpha(): the min yield
// ratio over the sampled lattice is below 1 — some point yields because a
// peer's band covers it) AND share < 0.999 (thinShare(): the share of yielding
// points stays below 1 — the MIXED ANNULUS: the far edge still answers
// ratio EXACTLY 1, slice 205's law per-pixel). The legs are read from ONE
// field in ONE frame, and at the joint moment the geometric crossing (bands
// sharing pixels) and the visible braid coincide. A poll that watched only
// one of the legs would prove less: the swell kernel (r ± BAND/2) is WIDER
// than the ink band ([0.82r, r]), so a kernel tail can lift a vertex
// (> 5 mm) while the bands are still disjoint (thin = 1) — and a lone fringe
// can yield where the camera sees nothing. The JOINT read catches the frame
// where the geometric crossing (bands sharing pixels — the yield's
// condition) and the visible braid coincide: at ~0.85 m spacing the bands
// overlap over a wide arc mid-crossing, and the vertices on that arc read
// the other ring's crest in the same frame the yield is live — while the
// far arc, outside every peer's band, keeps painting the ring's own fade.
//
// The drive is grindfilm's own geography, gear for gear: teleport onto the
// pipe's floor and roll at 2.4 m/s; if friction drags the board under the
// gate before the second splash, one re-teleport at +0.5 s back onto the
// basin's floor finishes the throw. Then THE REST — grindswell's own exit:
// a FAST pass (speed 10) carries the board out of the water (the ellipse ends
// at z = +2); once the board is out the gate is dry and the last ring dies
// (RIPPLE_LIFE_S = 0.7 s): rings 0, thin 1 and share 0 — no phantom film AND
// no phantom yield left on a still pond (crossAlpha() answers exactly 1 and
// thinShare() answers 0 while nothing lives or nothing crosses).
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
// the JOINT condition (rings >= 2 && cross > 0.005 && thin < 0.999 &&
// share < 0.999) — filmProbe and alphaProbe read the same live field in the
// same frame, so the legs cannot disagree about the water. thin signs that
// SOME point yields (slice 208: the min lattice ratio < 1); share signs
// the MIXED ANNULUS — the yield stays inside the shared band while the far
// edge keeps the ring's own fade (share < 1). The +0.5 s nudge is the leg's
// safety, not the law's — the natural second splash lands there on its own.
const joint = await page.evaluate(() => new Promise((res) => {
    const t0 = performance.now()
    let rethrown = false
    const iv = setInterval(() => {
        const a = window.__grindTest.alphaProbe()
        const f = window.__grindTest.filmProbe()
        if (a.rings >= 2 && f.cross > 0.005 && a.thin < 0.999 && a.share < 0.999) {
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
r.info('the joint moment, caught in-page', joint.timeout ? `TIMEOUT — no crossing within 6 s (rings=${joint.rings} cross=${joint.cross} thin=${joint.thin} share=${joint.share})`
    : `caught at +${joint.ms} ms (rings=${joint.rings} cross=${joint.cross} m thin=${joint.thin} share=${joint.share})`)
await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/alpha-braid.png` })
r.check('the slow crossing throws TWO living rings — the board\'s own splashes (grounded, over the gate\'s floor of 2, standing water), the 0.35 s cooldown spacing them ~0.85 m apart; no injected event',
    !joint.timeout && joint.rings >= 2, joint.timeout ? 'timeout' : `rings ${joint.rings}`)
r.check('THE CROSSING KEEPS ONE ALPHA — the per-PIXEL yield is live on the page: crossAlpha() (the min yield ratio the law answers on the sampled lattice — the same points 207\'s color attribute carried; the carrier is now per-ring uniforms + the fragment shader, effective pixel alpha = fade × ratio) reads < 0.999 at the joint moment — some pixel\'s world position sits inside a peer\'s band (0.82·rj ≤ d ≤ rj), so it paints thinner and the k-film src-over sum lands on the fade base; slice 205\'s unyielded films would read exactly 1 here',
    !joint.timeout && joint.thin < 0.999, `thin ${joint.thin}`)
r.check('THE MIXED ANNULUS — the thinning stays inside the band: thinShare() (the share of the sampled lattice answering ratio < 0.999) is strictly between 0 and 1 at the joint moment — the shared band yields while the FAR edge still answers ratio EXACTLY 1 (slice 205\'s law per-pixel); a ring every point of which a peer covered would double-thin the far edge, and share > 0 follows from thin < 0.999 (the thin point is itself counted)',
    !joint.timeout && joint.share > 0 && joint.share < 0.999, `share ${joint.share}`)
r.check('the legs fire at the SAME instant — the field composes (cross > 0.005 m, slice 205) exactly where the ink yields (thin < 0.999, slices 206→208): at ~0.85 m spacing the bands overlap over a wide arc mid-crossing, and the vertices on that arc read the other ring\'s crest in the same frame the yield is live (the probes read one field, one frame)',
    !joint.timeout && joint.cross > 0.005, `cross ${joint.cross} m`)

// ── 2) THE REST — grindswell's own exit: a FAST pass (speed 10) through the
// basin throws one last ring and carries the board OUT of the water. Once the
// board is out the gate is dry and the last ring dies: rings 0, thin 1 and
// share 0 — no phantom film AND no phantom yield on a still pond.
await page.evaluate(() => window.__grindTest.teleport({ x: -35, z: -14, y: -2.8, heading: Math.PI / 2, speed: 10, vy: 0 }))
await page.waitForTimeout(3000)
const rest = await probe()
r.info('the probe after the board exited the basin', `rings=${rest.rings} thin=${rest.thin} share=${rest.share}`)
r.check('the still pond carries no phantom film and no phantom yield — once the board is out and the last ring has died, the field is empty, crossAlpha() answers exactly 1 and thinShare() answers 0',
    rest.rings === 0 && rest.thin === 1 && rest.share === 0, `rings=${rest.rings} thin=${rest.thin} share=${rest.share}`)
await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/alpha-rest.png` })

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean')

r.exit(browser)