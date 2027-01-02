// MYST — procedural canvas textures. Every surface is generated: fbm value
// noise shaded per material palette (the IronKeep / RaccoonHeist doctrine).

import * as THREE from 'three'

function rng(seed) {
  let t = seed >>> 0
  return () => { t = (t * 1664525 + 1013904223) >>> 0; return t / 4294967296 }
}

function noiseGrid(n, seed) {
  const r = rng(seed)
  const g = new Float32Array(n * n)
  for (let i = 0; i < n * n; i++) g[i] = r()
  return g
}

function sample(g, n, x, y) {
  const xi = Math.floor(x), yi = Math.floor(y)
  const xf = x - xi, yf = y - yi
  const s = (t) => t * t * (3 - 2 * t)
  const a = g[((yi % n) + n) % n * n + ((xi % n) + n) % n]
  const b = g[((yi % n) + n) % n * n + ((xi + 1) % n + n) % n]
  const c = g[(((yi + 1) % n) + n) % n * n + ((xi % n) + n) % n]
  const d = g[(((yi + 1) % n) + n) % n * n + ((xi + 1) % n + n) % n]
  return a + (b - a) * s(xf) + (c - a) * s(yf) + (a - b - c + d) * s(xf) * s(yf)
}

// canvas-based fbm texture
export function texNoise(size, oct, seed, palette, opts = {}) {
  const grids = []
  for (let o = 0; o < oct; o++) grids.push(noiseGrid(2 ** (o + 3), seed + o * 7919))
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0, amp = 1, tot = 0
      for (let o = 0; o < oct; o++) {
        const scale = 2 ** (o + 3) / size
        v += sample(grids[o], 2 ** (o + 3), x * scale * (opts.freq || 1), y * scale * (opts.freq || 1)) * amp
        tot += amp; amp *= 0.55
      }
      v /= tot
      if (opts.streak !== undefined) v = v * (1 - opts.streak) + (Math.sin(y * 0.35 + v * 8) * 0.5 + 0.5) * opts.streak
      if (opts.strata !== undefined) v = v * (1 - opts.strata) + (Math.sin(x * 0.42 + v * 7) * 0.5 + 0.5) * opts.strata
      if (opts.mortar) v = Math.min(1, v + (Math.abs(((x / size) * 8) % 1 - 0.5) > 0.44 || Math.abs(((y / size) * 5) % 1 - 0.5) > 0.42 ? opts.mortar : 0))
      const i = (y * size + x) * 4
      const p = palette(v)
      img.data[i] = p[0]; img.data[i + 1] = p[1]; img.data[i + 2] = p[2]; img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

export const PAL = {
  rock: (v) => mix([92, 74, 60], [168, 160, 142], v),
  stoneD: (v) => mix([58, 62, 72], [142, 146, 154], v),
  wood: (v) => mix([44, 26, 14], [138, 92, 50], v),
  plank: (v) => mix([70, 44, 24], [164, 118, 68], v),
  sea: (v) => mix([24, 60, 86], [116, 182, 198], v),
  moss: (v) => mix([18, 38, 16], [86, 128, 54], v),
  sand: (v) => mix([92, 76, 52], [206, 188, 150], v),
  brass: (v) => mix([64, 44, 12], [212, 168, 74], v),
  iron: (v) => mix([24, 24, 28], [96, 98, 104], v),
  // #10326 — slate-and-moss stone (the look page's Selenitic ground family):
  // slate base with moss patches where the noise peaks, so the Age's rings and
  // boulders read as built rock under the green sky instead of green stickers.
  selen: (v) => (v < 0.62 ? mix([46, 52, 50], [104, 112, 106], v / 0.62) : mix([58, 92, 64], [98, 142, 88], (v - 0.62) / 0.38)),
  grey: (v) => mix([44, 46, 52], [150, 152, 158], v),
  mech: (v) => mix([40, 26, 10], [190, 138, 52], v),
  chand: (v) => mix([16, 40, 44], [96, 170, 150], v),
  // #7885 — ground must leave its sky's hue family: slate-and-moss stone under
  // the green Selenitic sky, rust iron under the amber Mechanical one, bark-and-
  // moss earth under teal Channelwood, wet dark slate under the grey Atlantic.
  selenG: (v) => mix([40, 48, 45], [108, 122, 114], v),
  mechG: (v) => mix([52, 32, 16], [142, 98, 50], v),
  chandG: (v) => mix([30, 36, 20], [84, 96, 54], v),
  stoneG: (v) => mix([26, 30, 36], [88, 96, 104], v),
  // #9835 — the Stoneship arrival's bed: the same wet-slate family as stoneG
  // (blue over green over red) with 2-3x the linear headroom. The shore tint
  // multiplies the bed by ~0.45x the sea's teal, and stoneG's low albedo read
  // as a void under it; the deck and observatory keep stoneG, dry above the
  // tint band. #7885's pairwise ground distances stay intact.
  slateG: (v) => mix([50, 56, 76], [140, 148, 176], v),
  shelf: (v) => mix([30, 18, 10], [96, 60, 32], v),
  pageR: (v) => mix([70, 8, 10], [190, 40, 34], v),
  pageB: (v) => mix([10, 18, 70], [40, 70, 190], v),
}

export const SKIES = {
  dusk: [[26, 16, 46], [214, 96, 52], [70, 40, 70]],
  day: [[52, 96, 168], [176, 214, 236], [120, 150, 190]],
  interior: [[18, 14, 12], [52, 40, 30], [30, 22, 16]],
  selenitic: [[10, 40, 30], [120, 220, 150], [40, 90, 60]],
  stoneship: [[70, 76, 88], [168, 172, 180], [110, 116, 126]],
  mechanical: [[40, 22, 10], [200, 120, 40], [90, 50, 20]],
  channelwood: [[12, 44, 52], [140, 220, 210], [60, 110, 110]],
  // the rocket shaft: a slit of dusk far overhead, no sunset floor wash
  silo: [[14, 10, 22], [48, 30, 54], [22, 15, 28]],
  // D'ni, deep under the earth: no sky at all — the dome IS the cavern, a
  // green-black rock haze with the city's gold-green glow banked at the
  // horizon. No stars: the ceiling is stone, and stone does not twinkle.
  dni: [[3, 10, 7], [16, 52, 34], [5, 18, 12]],
}

// QA art pass (#6780) — the sky was a 3-stop gradient with radial smudges:
// one flat field and two faint blobs on every exterior frame. The dome now
// wears the weather: shaped cumulus clusters (lit crown, shaded belly, bright
// rim), cirrus streaks, a glow band hugging the horizon and an under-horizon
// haze band tinted to each Age's own fog colour, so the sea melts into the
// sky instead of cutting against it. Same palettes, same star counts.
const SKY_HAZE = {
  dusk: [56, 38, 62], day: [168, 190, 216], interior: [20, 16, 11],
  selenitic: [18, 58, 42], stoneship: [108, 116, 130], mechanical: [89, 48, 26],
  channelwood: [38, 82, 86], silo: [36, 26, 40],
}

// [crown, belly, rim] per sky that carries clouds
const CLOUD_TINT = {
  day: [[255, 255, 255], [146, 166, 194], [255, 255, 255]],
  dusk: [[255, 206, 162], [110, 62, 76], [255, 234, 206]],
  stoneship: [[236, 240, 246], [114, 122, 136], [246, 250, 254]],
}

const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`

// The gradient is built in the LOCAL space, after the translate: a canvas
// gradient's coordinates live in the user space at PAINT time, so the old
// code's gradient — created around (x, y) but filled under translate(x, y) —
// centred its circles at (2x, 2y) and every arc sampled the transparent outer
// stop. That is why #6780's cumulus and cirrus never drew (only puffs near the
// canvas origin survived), and why round 41's soft star puffs came out empty
// while the old fillRect squares (no transform) wore the sky as slabs.
function puff(ctx, x, y, r, col, a, squash) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1, squash)
  const g = ctx.createRadialGradient(0, 0, r * 0.12, 0, 0, r)
  g.addColorStop(0, rgba(col, a))
  g.addColorStop(0.72, rgba(col, a * 0.55))
  g.addColorStop(1, rgba(col, 0))
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.restore()
}

export function texSky(name) {
  const [top, hor, low] = SKIES[name] || SKIES.day
  const S = 512
  const c = document.createElement('canvas')
  c.width = c.height = S
  const ctx = c.getContext('2d')
  const g = ctx.createLinearGradient(0, 0, 0, S)
  g.addColorStop(0, `rgb(${top.join(',')})`)
  g.addColorStop(0.3, `rgb(${mix(top, hor, 0.4).map(Math.round).join(',')})`)
  g.addColorStop(0.5, `rgb(${hor.join(',')})`)
  g.addColorStop(0.55, `rgb(${mix(hor, low, 0.45).map(Math.round).join(',')})`)
  g.addColorStop(1, `rgb(${low.join(',')})`)
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S)
  const stars = { dusk: 150, selenitic: 220, mechanical: 70, stoneship: 50, day: 0, channelwood: 0, interior: 0 }[name] || 0
  if (stars) {
    const r = rng(name.length * 7919 + name.charCodeAt(0) * 131)
    for (let i = 0; i < stars; i++) {
      const x = r() * S, y = r() * S * 0.5, a = 0.25 + r() * 0.75, big = r() < 0.12
      // Scout round 41: one canvas texel here is ≈0.7° of sky (512px wrapped
      // on a 900-radius dome), so the old hard fillRect squares stretched into
      // 10–30px white slabs — the dusk bay's first view wore floating debris.
      // A star at this resolution must be a soft point, never an edge: a small
      // radial bloom (≈2–3° on screen, peak alpha mid-faint), the brightest
      // 12% a touch larger. Same counts, same positions — the rng sequence is
      // untouched, so #6780's "same star counts" law still holds.
      puff(ctx, x, y, big ? 2.8 : 2.0, [255, 250, 240], (big ? 0.7 : 0.55) * (0.55 + a * 0.45), 1)
    }
  }
  const clouds = { day: 14, stoneship: 16, dusk: 10 }[name] || 0
  const tint = CLOUD_TINT[name]
  if (clouds && tint) {
    const r = rng(name.charCodeAt(1) * 31337)
    for (let i = 0; i < clouds; i++) {
      // visible band: a horizon-level view sees canvas y ≈ 0.33–0.50, so the
      // clusters live there — anything higher rides above the frame
      const cx = r() * S, cy = S * (0.34 + r() * 0.12), w = S * (0.05 + r() * 0.08)
      const k = 5 + ((r() * 5) | 0)
      for (let j = 0; j < k; j++) {
        const fall = 1 - (Math.abs(j - (k - 1) / 2) / k) * 0.75
        const px = cx + (j - (k - 1) / 2) * w * 0.52 + (r() - 0.5) * w * 0.3
        const py = cy + (r() - 0.5) * w * 0.34
        const pr = w * (0.6 + r() * 0.5) * fall
        for (const dx of [0, -S, S]) { // wrap: the dome seam must not clip a cloud
          if (dx && (px + dx + pr < 0 || px + dx - pr > S)) continue
          puff(ctx, px + dx, py + pr * 0.3, pr, tint[1], 0.38, 0.5) // belly
          puff(ctx, px + dx, py, pr * 0.92, tint[0], 0.45, 0.46) // crown
          puff(ctx, px + dx - pr * 0.14, py - pr * 0.3, pr * 0.55, tint[2], 0.36, 0.4) // rim
        }
      }
    }
    // cirrus: thin stretched streaks high in the dome
    for (let i = 0; i < 5; i++) {
      const x = r() * S, y = S * (0.32 + r() * 0.13), w = S * (0.12 + r() * 0.16)
      for (const dx of [0, -S, S]) {
        if (dx && (x + dx + w < 0 || x + dx - w > S)) continue
        puff(ctx, x + dx, y, w, tint[0], 0.1, 0.07)
      }
    }
  }
  // glow band hugging the horizon, then the haze band that wears the fog colour:
  // together they dissolve the sea/sky cut on every exterior view.
  const glow = mix(hor, [255, 240, 214], name === 'dusk' ? 0.3 : 0.18)
  let hg = ctx.createLinearGradient(0, S * 0.36, 0, S * 0.5)
  hg.addColorStop(0, rgba(glow, 0)); hg.addColorStop(1, rgba(glow, 0.34))
  ctx.fillStyle = hg; ctx.fillRect(0, S * 0.36, S, S * 0.14)
  hg = ctx.createLinearGradient(0, S * 0.5, 0, S * 0.58)
  hg.addColorStop(0, rgba(glow, 0.34)); hg.addColorStop(1, rgba(glow, 0))
  ctx.fillStyle = hg; ctx.fillRect(0, S * 0.5, S, S * 0.08)
  const haze = SKY_HAZE[name] || SKY_HAZE.day
  hg = ctx.createLinearGradient(0, S * 0.42, 0, S * 0.62)
  hg.addColorStop(0, rgba(haze, 0)); hg.addColorStop(0.4, rgba(haze, 0.42)); hg.addColorStop(1, rgba(haze, 0))
  ctx.fillStyle = hg; ctx.fillRect(0, S * 0.42, S, S * 0.2)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function texPages(color) {
  return texNoise(64, 3, color === 'red' ? 91 : 47, color === 'red' ? PAL.pageR : PAL.pageB)
}
