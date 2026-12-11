// sea.js — THE SEA is one analytic table, and there is no second sea.
//
// The same height() the physics samples for wave contact is mirrored EXACTLY
// by the water's vertex shader (art.js carries the GLSL twin, and
// skyhookcheck pins the two formulas against each other). Four directional
// sine components — a main swell plus cross swell and wind chop — seeded per
// run. Storm (0..1) raises amplitude and quickens the components: the sea
// the ship rides IS the sea the screen draws, to the tick.
//
// Pure module: runs in Node (the harness) and in the browser.

// The component count is a fixed 4 — the GLSL twin carries float[4] arrays.
export const SEA_COMPS = 4

// makeSea(rng): build the swell table from the run's seeded rng. The ORDER of
// rng calls is part of the table — determinism law: seed + pads ⇒ identical
// hashes, and identical seas.
export function makeSea(rng) {
    const baseDir = rng() * Math.PI * 2
    const comps = []
    for (let i = 0; i < SEA_COMPS; i++) {
        // Component 0 is the main swell: long, tall, on the base direction.
        // The rest fan around it — cross swell and chop.
        const main = i === 0
        comps.push({
            dir: baseDir + (main ? 0 : (rng() - 0.5) * 1.7),
            amp: main ? 1.0 : 0.3 + rng() * 0.45,
            len: main ? 95 + rng() * 45 : 28 + rng() * 38,
            speed: main ? 0.85 + rng() * 0.3 : 1.1 + rng() * 0.6,
            phase: rng() * Math.PI * 2,
        })
    }
    return { comps, seedBase: baseDir }
}

// Storm scaling, single-sourced: amplitude ×(0.6 + 1.4·storm), frequency
// ×(0.7 + 0.6·storm). The GLSL twin reads the same two lines.
export const stormAmp = (storm) => 0.6 + 1.4 * storm
export const stormRate = (storm) => 0.7 + 0.6 * storm

// seaHeight(sea, x, z, t, storm): meters above mean water level.
export function seaHeight(sea, x, z, t, storm = 0) {
    const a = stormAmp(storm)
    const r = stormRate(storm)
    let h = 0
    for (let i = 0; i < SEA_COMPS; i++) {
        const c = sea.comps[i]
        const k = (Math.PI * 2) / c.len
        const proj = Math.cos(c.dir) * x + Math.sin(c.dir) * z
        h += c.amp * a * Math.sin(k * proj - t * c.speed * r + c.phase)
    }
    return h
}

// The GLSL twin of seaHeight — art.js embeds this string verbatim in the
// water shader so the rendered surface and the physics read ONE formula.
// skyhookcheck pins this string against the shader source.
export const SEA_GLSL = `
float seaHeight(vec2 p, float t, float storm) {
    float h = 0.0;
    for (int i = 0; i < ${SEA_COMPS}; i++) {
        float k = 6.283185307179586 / uLen[i];
        float proj = dot(uDir[i], p);
        h += uAmp[i] * (0.6 + 1.4 * storm) * sin(k * proj - t * uSpd[i] * (0.7 + 0.6 * storm) + uPh[i]);
    }
    return h;
}
`
