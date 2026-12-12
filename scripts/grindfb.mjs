// grindfb — THE FRAMEBUFFER ANSWERS: the page's OWN pixels vs the law (#3941 slice 214).
//
// Slice 215 grows the witness a COLOR axis: the film's shader signs the
// band's share (1 − ratio) with RIPPLE_INK's emissive light — the one
// wire-dependent channel the probe's unlit render carries (lights hidden,
// the FloatType target skips tone mapping and answers linear, the IBL is
// wire-independent) — so (rgbA − rgbB) IS INK3 × share, signed per pixel at
// the same 1e-3 gate as the alpha. The legs below now answer colorBad /
// colorMaxDelta / shareMax beside mismatches / bBad / maxDelta.
//
// The chain so far proved the yield law everywhere EXCEPT the pixels: slice
// 205 composed the FIELD, 206 the INK, 207 made the yield PER-VERTEX, 208
// moved the carrier into the FRAGMENT SHADER (PER-PIXEL), 209 fed it per-ring
// uniforms, 210–211 signed the crowd and the three-way identity, 212–213
// locked the band's inner ratio and the pool's size to ONE source each.
// grindcheck runs the REAL module in Node (the walk, the composite, the
// feed); alphaProbe samples the SAME law at the SAME lattice points on the
// page. Slice 214 is the chain's first witness that is the page's pixels:
// the probe renders each ring alone TWICE into a FloatType render target —
// A on the live wire (the peers feed the shader's point test) and B on the
// lever's REST state (`peerYield(it, [])`: count 0, slots rj = −1 — the
// point test d ≤ rj can NEVER cover, so B is the ring ALONE and αB IS the
// opacity), reads the per-pixel alpha back, and answers the SAME law on a
// CPU mirror (coveringPeak + yieldRatio over a SNAPSHOT of the field) at
// each pixel's OWN unprojected world position. Every footprint pixel must
// answer αA = op × ratio within 1e-3, and the lever must never fail.
//
// The legs are grindalpha's own geography, gear for gear: teleport onto the
// pipe's basin floor and roll at 2.4 m/s; the joint poll catches the FIRST
// moment rings ≥ 2 AND thin < 0.999 (the yield is live) and runs fbProbe()
// IN THE SAME evaluate — the framebuffer reads the water the lattice just
// signed. Then the CONTROLLED TRIPLE: A(cx,cz) + B(cx+1.2·rA, cz) SAME age
// (the tie's bit-identical fade) + C(cx−1.5·rA, cz) younger, aged through
// the law's OWN step() — all THREE branches of the law must fire on the
// page: write-over where C's younger band covers A, the lone far arcs, and
// the IDENTITY at A∩B (208's 1−(1−b)^(1/2)). Then THE REST — grindswell's
// own exit: a FAST pass (speed 10) carries the board out, the last ring
// dies, and the still pond carries no phantom film AND no phantom yield
// (rings 0, thin 1, share 0).
//
// Advisory: only the CI `static` job blocks merges (AGENTS.md rule 3).
// Run: DEV_PORT=5173 node scripts/grindfb.mjs   (needs `npm run dev`)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindfb')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

const probe = () => page.evaluate(() => window.__grindTest.alphaProbe())

// ── the run starts, the board rolls SLOW through the pipe's basin
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
r.check('the run starts from the attract with a real key', true)

// The same basin as grindalpha, gear for gear: 2.4 m/s over the gate's own
// floor of 2 — the splash still throws, and the 0.35 s cooldown spaces the
// rings ~0.85 m: inside the crossing bands' reach.
await page.evaluate(() => window.__grindTest.teleport({ x: -35, z: -14, y: -2.8, heading: Math.PI / 2, speed: 2.4, vy: 0 }))

// ── 1) THE JOINT MOMENT — the framebuffer reads the water the lattice just
// signed. One evaluate owns the wait (grindswell's lesson): the rings live
// 0.7 s and CDP round-trips would lose them. The poll resolves on rings ≥ 2
// AND thin < 0.999 (crossAlpha(): some lattice point yields — the peer's
// band covers it), then runs fbProbe() IN THE SAME FRAME: the A/B renders
// and the mirror answer the SAME live field the alpha probe just signed.
// The +0.5 s nudge is the leg's safety, not the law's — the natural second
// splash lands there on its own.
const joint = await page.evaluate(() => new Promise((res) => {
    const t0 = performance.now()
    let rethrown = false
    const iv = setInterval(() => {
        const a = window.__grindTest.alphaProbe()
        if (a.rings >= 2 && a.thin < 0.999) {
            clearInterval(iv)
            res({ ...a, fb: window.__grindTest.fbProbe(), ms: Math.round(performance.now() - t0) })
        } else if (!rethrown && performance.now() - t0 > 500) {
            rethrown = true
            window.__grindTest.teleport({ x: -35, z: -12.5, y: -2.8, heading: Math.PI / 2, speed: 2.4, vy: 0 })
        } else if (performance.now() - t0 > 6000) {
            clearInterval(iv)
            res({ ...a, fb: null, ms: Math.round(performance.now() - t0), timeout: true })
        }
    }, 25)
}))
r.info('the joint moment, caught in-page', joint.timeout ? `TIMEOUT — no crossing within 6 s (rings=${joint.rings} thin=${joint.thin})`
    : `caught at +${joint.ms} ms (rings=${joint.rings} thin=${joint.thin})`)
await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/fb-braid.png` })
r.check('the slow crossing throws TWO living rings — the board\'s own splashes (grounded, over the gate\'s floor of 2, standing water), the 0.35 s cooldown spacing them ~0.85 m apart; no injected event',
    !joint.timeout && joint.rings >= 2, joint.timeout ? 'timeout' : `rings ${joint.rings}`)
r.check('the yield is live on the lattice — crossAlpha() (the min yield ratio over the sampled lattice) reads < 0.999 at the joint moment: some pixel\'s world position sits inside a peer\'s band (0.82·rj ≤ d ≤ rj), so the framebuffer leg below has a crossing to answer',
    !joint.timeout && joint.thin < 0.999, `thin ${joint.thin}`)

// ── 2) THE FRAMEBUFFER LEG — the page's OWN pixels against the law. If the
// GPU lacks EXT_color_buffer_float the probe answers { unsupported } and the
// leg skips (the FloatType readback is the probe's home; CI software GL
// usually has it, a locked-down browser may not).
if (joint.timeout || !joint.fb) {
    r.skip('the framebuffer leg', 'no crossing within 6 s — nothing to probe')
} else if (joint.fb.unsupported) {
    r.skip('the framebuffer leg', 'GPU lacks EXT_color_buffer_float — the probe answers { unsupported }')
} else {
    const fb = joint.fb
    r.info('the framebuffer, read at the joint moment', `mode=${fb.mode} rings=${fb.rings} side=${fb.side} sampled=${fb.sampled} mismatches=${fb.mismatches} bBad=${fb.bBad} gated=${fb.gated} maxDelta=${fb.maxDelta} colorBad=${fb.colorBad} colorMaxDelta=${fb.colorMaxDelta} shareMax=${fb.shareMax}`)
    r.check('THE FRAMEBUFFER ANSWERS — the chain\'s first witness that is the page\'s pixels, not the lattice: each live ring rendered alone TWICE into a FloatType target (A on the live wire — the peers feed the shader\'s point test; B on the lever\'s REST state — count 0, slots rj = −1, the point test can never cover, αB IS the opacity), read back per-pixel and answered by the CPU mirror (coveringPeak + yieldRatio over the field SNAPSHOT) at each pixel\'s OWN unprojected world position: every footprint pixel answers αA = op × ratio within 1e-3 (mismatches 0), the sample count is real (> 0) — the framebuffer sees the crossing the lattice signed',
        fb.mismatches === 0 && fb.bBad === 0 && fb.sampled > 0, `sampled ${fb.sampled} mismatches ${fb.mismatches} maxDelta ${fb.maxDelta}`)
    r.check('THE LEVER HOLDS on the live water — B is the ring ALONE at every footprint pixel (αB = the material\'s opacity within 1e-4, bBad 0): the REST state\'s rj = −1 kills the point test itself, so no peer band leaks into B — a bare count-zero lever would NOT (the shader\'s gate step(float(i), uPeerCount) answers 1 at i = 0 even with count 0)',
        fb.bBad === 0, `bBad ${fb.bBad}`)
    r.check('THE INK ANSWERS THE YIELD — slice 215\'s color axis on the page\'s pixels: the film\'s emissive signs the band\'s share (1 − ratio) with RIPPLE_INK, and emissive is the ONE wire-dependent channel the probe\'s unlit render carries (the hide pass kills the lights, the FloatType target skips tone mapping and answers LinearSRGB, the IBL is wire-independent — the base shading cancels EXACTLY in the difference): every footprint pixel answers (rgbA − rgbB) = RIPPLE_INK_linear × share within 1e-3 (colorBad 0), and the yield\'s complement is signed somewhere on the live water (shareMax > 0.4 — the identity ties at ratio ≈ 0.5–0.6, write-over at 0)',
        fb.colorBad === 0 && fb.shareMax > 0.4, `colorBad ${fb.colorBad} colorMaxDelta ${fb.colorMaxDelta} shareMax ${fb.shareMax}`)
}

// ── 3) THE CONTROLLED TRIPLE — the same framebuffer leg on a ring set the
// check builds through the law's OWN sources: api.reset(), spawn A + B
// (SAME tick — the tie's bit-identical fade), step(tA − tC), spawn C (younger),
// step(tC). The probe ages them through api.step() — the SAME advance the
// game runs every tick — so scale, fade, crest, wire and film are the law's
// byte for byte, and its finally kills the triple with api.reset(). All
// THREE branches of the law must fire on the page: write-over where C's
// younger band covers A (base < peak), the lone far arcs (tied = 1), and the
// IDENTITY at A∩B (same age — tied = 2, 208's 1−(1−b)^(1/2)).
const tri = await page.evaluate(() => window.__grindTest.fbProbe({ triple: true, cx: -35, cz: -14 }))
await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/fb-triple.png` })
if (tri.unsupported) {
    r.skip('the controlled-triple leg', 'GPU lacks EXT_color_buffer_float — the probe answers { unsupported }')
} else {
    r.info('the controlled triple, read through the framebuffer', `rings=${tri.rings} side=${tri.side} sampled=${tri.sampled} mismatches=${tri.mismatches} bBad=${tri.bBad} colorBad=${tri.colorBad} colorMaxDelta=${tri.colorMaxDelta} shareMax=${tri.shareMax} branches=${JSON.stringify(tri.branches)}`)
    r.check('the controlled triple builds through the law\'s OWN sources — three living rings (A + B same age, C younger) aged by api.step(), the probe\'s own spawn/step path, identified by exact x',
        tri.rings === 3, `rings ${tri.rings}`)
    r.check('ALL THREE branches of the law fire on the page — write-over where C\'s younger band covers A (base < peak), the lone far arcs (tied = 1), and the IDENTITY at A∩B (same age — tied = 2, 208\'s 1−(1−b)^(1/2) share): the framebuffer sees the whole law, not one branch of it',
        tri.branches.writeover > 0 && tri.branches.lone > 0 && tri.branches.identity > 0, `writeover ${tri.branches.writeover} lone ${tri.branches.lone} identity ${tri.branches.identity}`)
    r.check('the triple\'s framebuffer answers the mirror — every footprint pixel of every ring answers αA = op × ratio within 1e-3 (mismatches 0) and the lever never fails (bBad 0)',
        tri.mismatches === 0 && tri.bBad === 0, `mismatches ${tri.mismatches} bBad ${tri.bBad} maxDelta ${tri.maxDelta}`)
    r.check('the triple\'s INK answers the mirror — the color axis signs every footprint pixel (rgbA − rgbB = RIPPLE_INK_linear × (1 − ratio) within 1e-3, colorBad 0), and the write-over band answers the FULL ink (shareMax > 0.9 — ratio 0 there, share 1): the crossing band reads as COLOR on the page, not only thinner alpha',
        tri.colorBad === 0 && tri.colorMaxDelta <= 1e-3 && tri.shareMax > 0.9, `colorBad ${tri.colorBad} colorMaxDelta ${tri.colorMaxDelta} shareMax ${tri.shareMax}`)
}

// ── 4) THE REST — grindalpha's own exit: a FAST pass (speed 10) through the
// basin throws one last ring and carries the board OUT of the water. Once the
// board is out the gate is dry and the last ring dies: rings 0, thin 1 and
// share 0 — no phantom film AND no phantom yield on a still pond. The triple
// leg already reset the field, so this leg proves the water ends empty.
await page.evaluate(() => window.__grindTest.teleport({ x: -35, z: -14, y: -2.8, heading: Math.PI / 2, speed: 10, vy: 0 }))
await page.waitForTimeout(3000)
const rest = await probe()
r.info('the probe after the board exited the basin', `rings=${rest.rings} thin=${rest.thin} share=${rest.share}`)
r.check('the still pond carries no phantom film and no phantom yield — once the board is out and the last ring has died, the field is empty, crossAlpha() answers exactly 1 and thinShare() answers 0',
    rest.rings === 0 && rest.thin === 1 && rest.share === 0, `rings=${rest.rings} thin=${rest.thin} share=${rest.share}`)
await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/fb-rest.png` })

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean')

r.exit(browser)