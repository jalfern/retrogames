// grindmistcheck — #9113: THE CARVE MIST WEARS THE GROUND'S LANGUAGE, PROVEN
// ON THE PAGE.
//
// The finding: the hill run's recorded frames carried a row of flat, evenly
// spaced, pure-white cool quads lying on the ground. Reproduce-first named
// the family at the repro camera (rayAt + scene projection, tick 840): the
// spray pool's points — the carve-spray emitter (index.jsx) threw them
// SILENT, so every slot was painted with the pool's carving-white base
// (0xe8ecf0), whose 0.8-1.2 flare jitter clamps to pure white, and an
// untextured PointsMaterial draws hard squares. Three laws now carry the fix:
//   1. PRESENCE — the carve mist trail exists on the hill run (the writer is
//      wired; splice it and this row reds on its absence).
//   2. HUE — every live trail particle wears a NAMED family (warm concrete
//      mist or cool water drop, ordered r/g/b) and no channel clamps to white
//      (≤0.9 linear). The pre-fix base (cool, clamping to 1.0) reddens it.
//   3. CHIPS — the repro frame's quad box (the #9113 finding's own pixels,
//      1800x1240 space, x[0,320] y[740,880]) carries ZERO cool near-white
//      pixels: the white chip row is dead on the page, not just in the source.
//   4. ON THE PAGE — an A/B pair (spray pool visible vs hidden) must change
//      the box: the mist paints, it does not merely exist in the pool.
//   5. WEIGHT — #9182: the ground's own mist draws as a VEIL (GROUND_WEIGHT
//      0.22 at 1.5x size), not the shared 0.9 at 1x. A pale chip is a pixel
//      the spray pool brightens by >= 54 (sum of channels) INTO a pale,
//      near-desaturated value; zero may ride the box (2289 at the fix head —
//      dot centers (195,187,175) over (123,100,89) ground: the #9113 hue was
//      named, the VALUE still sat above the ground's band and the row still
//      read as chips; at 1x size the trail stays discrete dots at ANY hue).
//      At the veil weight and size the overlapping puffs fuse into one dust
//      band drawing (158,143,130) — inside the plaza's warm concrete language.
// Plus the source pins (the writer names CONCRETE_MIST; the carving-white base
// literal is gone; the particle material's white-on-vertex-colors law stands)
// and zero page errors.
//
// Advisory: only the CI `static` job blocks merges (AGENTS.md rule 3).
// Run: DEV_PORT=5182 node scripts/grindmistcheck.mjs   (needs `npm run dev`)
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { STREAMS, CHARS } from './lib/grindbaseline-streams.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE, hook: '__game', wait: 500, viewport: { width: 900, height: 620 }, dsf: 2 })
const r = new Report('grindmistcheck')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

// Ride the hill run's frozen pads to frame-08's tick (markFrom 600 + 8*30).
const TICK = 840
await page.evaluate(async ({ tick, pat, chars }) => {
    const g = window.__game
    g.reset(7)
    const padAt = (i) => {
        const b = chars.indexOf(pat[i])
        const m = b < 0 ? 0 : b
        return { left: !!(m & 1), right: !!(m & 2), up: !!(m & 4), down: !!(m & 8), a: !!(m & 16), b: !!(m & 32) }
    }
    for (let t = 0; t < tick; t++) g.step(padAt(t), 1)
    await new Promise((res) => setTimeout(res, 50))
    await new Promise((res) => requestAnimationFrame(res))
}, { tick: TICK, pat: STREAMS.v0h.slice(0, TICK), chars: CHARS })

// THE PROBE — the spray pool is the SECOND Points in the scene (buildParticles
// adds sparks, spray, burst, dust in that order), every live particle within
// 8 m of the rider with its linear color; the repro frame's quad-box pixels
// with the pool visible, then hidden (an A/B pair: the mist must PAINT the
// page, not just exist in the pool).
const probe = await page.evaluate(() => new Promise((res) => {
    requestAnimationFrame(() => requestAnimationFrame(async () => {
        const dbg = window.__grindTest.__dbg
        const scene = dbg.scene
        const g = window.__game
        const s = g.state()
        const points = []
        scene.traverse((o) => { if (o.type === 'Points') points.push(o) })
        const spray = points[1]
        const trail = []
        if (spray) {
            const pos = spray.geometry.attributes.position.array
            const col = spray.geometry.attributes.color.array
            for (let i = 0; i < pos.length / 3; i++) {
                const y = pos[i * 3 + 1]
                if (y <= -40) continue                                   // dead: parked below the world
                const dx = pos[i * 3] - s.x, dz = pos[i * 3 + 2] - s.z
                if (dx * dx + dz * dz > 64) continue                     // the trail rides with the board
                trail.push({ r: col[i * 3], g: col[i * 3 + 1], b: col[i * 3 + 2] })
            }
        }
        // the repro frame's pixels: full-res readback of the GL canvas, twice
        const cv = document.querySelector('canvas')
        const c2 = document.createElement('canvas')
        c2.width = cv.width; c2.height = cv.height
        const ctx = c2.getContext('2d')
        const box = () => {
            ctx.drawImage(cv, 0, 0)
            return ctx.getImageData(0, 740, 320, 140).data
        }
        const count = (d, pred) => { let n = 0; for (let i = 0; i < d.length; i += 4) if (pred(d[i], d[i + 1], d[i + 2])) n++; return n }
        const white = (r, gg, b) => { const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); return mn > 225 && mx - mn < 22 }
        dbg.renderer.render(scene, dbg.camera)
        const dOn = box()
        if (spray) spray.visible = false
        // the harness's manual step drive leaves the game's own loop idle over
        // a held frame (#7780's heldStable law) — force the redraw so the A/B
        // pair reads two real frames, not one buffer twice
        dbg.renderer.render(scene, dbg.camera)
        const dOff = box()
        if (spray) spray.visible = true
        let changed = 0
        for (let i = 0; i < dOn.length; i += 4) {
            const dl = Math.abs((dOn[i] + dOn[i + 1] + dOn[i + 2]) - (dOff[i] + dOff[i + 1] + dOff[i + 2]))
            if (dl > 36) changed++
        }
        // #9182 — the ground's weight: a pale chip is a pixel the spray pool
        // brightens by >= 54 (sum of channels) INTO a pale, near-desaturated
        // value (mn > 170, spread < 34) — the #9182 scout's own chip read on
        // the page (2289 of them at the fix head, dot centers (195,187,175)
        // over (123,100,89) ground). At the veil (GROUND_WEIGHT 0.22 at 1.5x
        // size) the same pool draws one fused dust band at (158,143,130),
        // inside the plaza's warm concrete language: zero chips.
        let chip = 0
        for (let i = 0; i < dOn.length; i += 4) {
            const ds = (dOn[i] + dOn[i + 1] + dOn[i + 2]) - (dOff[i] + dOff[i + 1] + dOff[i + 2])
            const mn = Math.min(dOn[i], dOn[i + 1], dOn[i + 2])
            const mx = Math.max(dOn[i], dOn[i + 1], dOn[i + 2])
            if (ds >= 54 && mn > 170 && mx - mn < 34) chip++
        }
        res({ trail: trail.length, hues: trail.every((t) => {
            const mx = Math.max(t.r, t.g, t.b)
            const warm = t.r > t.g && t.g > t.b
            const cool = t.b > t.g && t.g > t.r
            return mx <= 0.9 && (warm || cool)                       // a named family, never a clamped white
        }), worst: trail.reduce((m, t) => Math.max(m, Math.max(t.r, t.g, t.b)), 0), white: count(dOn, white), changed, chip, cw: cv.width, ch: cv.height })
    }))
}))

r.check('the carve mist trail exists on the hill run (live spray particles within 8 m of the rider)', probe.trail >= 20, `${probe.trail} live`)
r.check('every trail particle wears a named family (warm mist or cool drop) and never clamps to white', probe.hues, `worst linear channel ${probe.worst.toFixed(2)} (clamp = 1.0)`)
r.check('the repro frame\'s quad box carries zero cool near-white pixels (the white chip row is dead)', probe.white === 0, `${probe.white} cool near-white px in x[0,320] y[740,880] of ${probe.cw}x${probe.ch}`)
r.check('the mist PAINTS the page (A/B: hiding the spray pool changes the box)', probe.changed >= 200, `${probe.changed} px changed by the pool`)
r.check('the played band mist draws at the ground weight (no pale chip the pool brightens past the plaza lit-concrete language)', probe.chip === 0, `${probe.chip} pale chip px in x[0,320] y[740,880] (2289 at the fix head)`)

const artSrc = readFileSync(resolve(HERE, '../src/games/GrindCity/art.js'), 'utf8')
const cabSrc = readFileSync(resolve(HERE, '../src/games/GrindCity/index.jsx'), 'utf8')
r.check('the carve-spray writer names CONCRETE_MIST (no silent caller into the spray pool)', /emit\(fx\.spray,[\s\S]{0,200}?CONCRETE_MIST\)/.test(cabSrc))
r.check('the pools build off named hues (the carving-white base literal is gone from every mk call)', !/(sparks|spray|burst|dust): mk\(N\(\d+\), 0xe8ecf0/.test(artSrc) && /spray: mk\(N\(160\), CONCRETE_MIST, 0\.24,/.test(artSrc))
r.check('art.js exports the named mist hue', /export const CONCRETE_MIST = 0xbfb8ac/.test(artSrc))
r.check('the ground mist pools draw as the veil at GROUND_WEIGHT; steel heat and gem ceremony keep 0.9 at 1x', /export const GROUND_WEIGHT = 0\.22/.test(artSrc) && /spray: mk\(N\(160\), CONCRETE_MIST, 0\.24, GROUND_WEIGHT\)/.test(artSrc) && /dust: mk\(N\(140\), CONCRETE_MIST, 0\.26, GROUND_WEIGHT\)/.test(artSrc) && /sparks: mk\(N\(220\), STEEL_SPARK\.rail, 0\.14\)/.test(artSrc))
r.check('the particle material still runs white-on-vertex-colors (grindcheck\'s slice-143 pin)', /PointsMaterial\(\{ color: 0xffffff,[^}]*vertexColors: true/.test(artSrc))
r.check('zero page errors on the ride', errors.length === 0, errors.slice(0, 2).join(' | '))

r.exit(browser)