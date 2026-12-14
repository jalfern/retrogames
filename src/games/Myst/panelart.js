// PANEL & BOOK INTERIORS (#7200 item 3) — an opened surface is an OBJECT,
// not a flat card: a generated material (seeded mottle, grain, strata, brush,
// fibre, inked scorch) tiled under a beveled frame with rivets and a seam of
// the surface's own light. The CSS half of textures.js — same seeded-grain
// idea, dataURL side, so the DOM overlay can wear it. All code, no assets
// (docs/ART.md); nothing here changes a rule, a control or a difficulty.

const cache = new Map()

function rng(seed) {
  let s = (seed >>> 0) || 1
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const rgba = (h, a) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})` }

// One material per family, in the world's own palette (textures.js PAL in
// spirit): stone slabs, iron plate, brass, and vellum page for the books.
const MATS = {
  stone: { seed: 11, base: '#26221c', hi: '#8d8474', lo: '#100e0b', mottle: 90, strata: 7 },
  iron: { seed: 23, base: '#1b1e23', hi: '#8f959e', lo: '#0b0c0e', mottle: 60, streak: 70, axis: 'v' },
  brass: { seed: 37, base: '#3a2c12', hi: '#c89b4a', lo: '#171004', mottle: 50, streak: 56, axis: 'h' },
  page: { seed: 53, base: '#c9b78d', hi: '#e8dcb8', lo: '#8a744e', mottle: 40, fibre: 150 },
}

// Frame vocabulary: one stroke language for every opened surface — a metal
// edge, a top-light bevel, corner rivets (the page wears a binding instead).
export const PANEL_FRAME = {
  stone: { edge: '#6b6257', hi: 'rgba(255,240,210,0.22)', rivets: true },
  iron: { edge: '#59606b', hi: 'rgba(220,232,244,0.25)', rivets: true },
  brass: { edge: '#8a6a2a', hi: 'rgba(255,224,150,0.28)', rivets: true },
  page: { edge: '#6d4f2a', hi: 'rgba(255,244,214,0.35)', rivets: false },
}

// The tile: base wash, seeded mottle, grain, then the material's own stroke
// (strata / brush / fibre), a light from above, and an inked scorch at the
// edges — the book's ink from link.js when the surface asks for it.
export function panelSkin(mat, ink = '') {
  const key = `${mat}|${ink}`
  if (cache.has(key)) return cache.get(key)
  const m = MATS[mat] || MATS.stone
  const S = 128
  const c = document.createElement('canvas')
  c.width = c.height = S
  const ctx = c.getContext('2d')
  const r = rng(m.seed + ink.length * 131)
  ctx.fillStyle = m.base
  ctx.fillRect(0, 0, S, S)
  for (let i = 0; i < m.mottle; i++) {
    const x = r() * S, y = r() * S, rad = 6 + r() * 22
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
    g.addColorStop(0, rgba(r() < 0.5 ? m.hi : m.lo, 0.10))
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  if (m.strata) for (let i = 0; i < m.strata; i++) {
    const y = (i + 0.5) * (S / m.strata) + (r() - 0.5) * 6
    ctx.fillStyle = rgba(r() < 0.5 ? m.hi : m.lo, 0.07)
    ctx.fillRect(0, y, S, 1 + r() * 3)
  }
  if (m.streak) for (let i = 0; i < m.streak; i++) {
    ctx.fillStyle = rgba(r() < 0.5 ? m.hi : m.lo, 0.06)
    if (m.axis === 'v') ctx.fillRect(r() * S, 0, 1, S)
    else ctx.fillRect(0, r() * S, S, 1)
  }
  if (m.fibre) for (let i = 0; i < m.fibre; i++) {
    ctx.fillStyle = rgba(r() < 0.5 ? m.hi : m.lo, 0.08)
    ctx.fillRect(r() * S, r() * S, 4 + r() * 14, 1)
  }
  for (let i = 0; i < 1500; i++) {
    ctx.fillStyle = rgba(r() < 0.5 ? m.hi : m.lo, 0.05)
    ctx.fillRect((r() * S) | 0, (r() * S) | 0, 1, 1)
  }
  const light = ctx.createLinearGradient(0, 0, 0, S)
  light.addColorStop(0, 'rgba(255,250,235,0.10)')
  light.addColorStop(0.5, 'rgba(0,0,0,0)')
  light.addColorStop(1, 'rgba(0,0,0,0.22)')
  ctx.fillStyle = light
  ctx.fillRect(0, 0, S, S)
  const scorch = ctx.createRadialGradient(S / 2, S / 2, S * 0.32, S / 2, S / 2, S * 0.74)
  scorch.addColorStop(0, 'rgba(0,0,0,0)')
  scorch.addColorStop(1, ink ? rgba(ink, 0.34) : 'rgba(0,0,0,0.42)')
  ctx.fillStyle = scorch
  ctx.fillRect(0, 0, S, S)
  const url = c.toDataURL()
  cache.set(key, url)
  return url
}