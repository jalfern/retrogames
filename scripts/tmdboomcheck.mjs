// tmdboomcheck — #12100 gap 1 gate: the death moment MOVES. drawBoom is a
// pure function of (tick) — this drives it through a recording context and
// pins the motion law: the nine columns RISE into place over ~14 ticks
// (ease-out), then SHEAR apart per tick, and debris chips arc off each crown
// — deterministically (same tick, same rects, byte for byte; no Math.random
// inside the draw). Plus the wiring pin: the pumpHud 'boom' event arms the
// screen shake, so the blast shakes the block it glows through.
//
//   npm run tmdboomcheck    (pure Node — no browser, no dev server)
import { readFileSync } from 'node:fs'

let pass = 0, fail = 0
const ok = (name, cond, extra = '') => {
    if (cond) { pass++; console.log(`  ok  ${name}`) }
    else { fail++; console.log(`  FAIL ${name}${extra ? ' — ' + extra : ''}`) }
}

const { drawBoom, W, H } = await import('../src/games/TalkMeDown/art.js')

// recording context: the only surface drawBoom touches
const record = (tick) => {
    const calls = []
    let style = ''
    const g = {
        set fillStyle(v) { style = v }, get fillStyle() { return style },
        fillRect: (x, y, w, h) => calls.push({ style, x, y, w, h }),
        beginPath: () => {}, fill: () => {},
        arc: (x, y, r) => calls.push({ style, arc: true, x, y, r }),
    }
    drawBoom(g, tick)
    return calls
}
const cols = (calls) => calls.filter((c) => c.w === 54 && c.h >= 20) // the nine skyline columns
const chips = (calls) => calls.filter((c) => c.w === 4 && c.h === 4) // debris chips
const sig = (calls) => JSON.stringify(calls)

// 1. determinism: same tick, byte-identical rect stream (the motion is a
//    function of tick — nothing stochastic hides in the draw)
{
    const a = record(17), b = record(17)
    ok('drawBoom is deterministic (same tick, same rects)', sig(a) === sig(b))
}

// 2. the columns RISE: at tick 0 they stand at a fraction of full height,
//    and by tick 20 they have reached the original skyline (60 + (i*37)%40)
{
    const t0 = cols(record(0))
    const t20 = cols(record(20))
    const full = Array.from({ length: 9 }, (_, i) => 60 + ((i * 37) % 40))
    ok('nine columns are drawn', t0.length === 9 && t20.length === 9, `got ${t0.length}/${t20.length}`)
    ok('columns rise (tick 0 is below full height)', t0.every((c, i) => c.h < full[i] - 1),
        `tick0 heights ${t0.map((c) => Math.round(c.h)).join(',')} vs full ${full.join(',')}`)
    ok('columns reach the original skyline by tick 20', t20.every((c, i) => Math.abs(c.h - full[i]) < 0.5))
    ok('the rise is monotone (never sinks back)', (() => {
        let prev = -1
        for (let t = 0; t <= 20; t++) {
            const h = cols(record(t)).reduce((s, c) => s + c.h, 0)
            if (h < prev - 1e-9) return false
            prev = h
        }
        return true
    })())
}

// 3. the shear: after the rise lands, columns part ways — odd columns drift
//    right, even columns drift left — and stay on the canvas
{
    const t0 = cols(record(0))
    const t30 = cols(record(30))
    ok('columns shear apart after the rise (x moves)', t0.some((c, i) => Math.abs(c.x - t30[i].x) > 4))
    ok('shear keeps the skyline on canvas', t30.every((c) => c.x > -20 && c.x + c.w < W + 20))
}

// 4. debris chips: none at tick 0 (the still frame), arcs off the crowns once
//    the blast is underway — same two orange hues the boom already speaks
{
    ok('no debris at the still frame (tick 0)', chips(record(0)).length === 0)
    const mid = chips(record(12))
    ok('debris chips arc off the crowns mid-blast', mid.length > 0, `got ${mid.length}`)
    ok('debris wears the boom palette', mid.every((c) => /255,\s*(120|90),\s*(40|30)/.test(c.style)))
    ok('debris stays inside the frame band', mid.every((c) => c.y > 0 && c.y < H))
}

// 5. the wiring pin: the boom event arms the shake (index.jsx pumpHud)
{
    const jsx = readFileSync(new URL('../src/games/TalkMeDown/index.jsx', import.meta.url), 'utf8')
    ok('the boom event arms the screen shake', /f\.k === 'boom'[\s\S]{0,120}?hud\.shake = Math\.max\(hud\.shake, \d+\)/.test(jsx))
    ok('the shake still decays on the over screen', /screenRef\.current === 'play' \|\| screenRef\.current === 'over'[\s\S]{0,4000}?hud\.shake -= 0\.5/.test(jsx))
}

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
