// CIVILIZATION V — the tilted 3D hex map (three.js). Renders at screen
// resolution (the ART rule for 3D titles). Terrain is one instanced hex prism
// relief (elevation reads like Civ V), per-instance colour carries terrain +
// fog-of-war dimming + the owner's border tint. Forest cones, rivers, cities and
// units are instanced/groups kept in sync with the pure sim state every frame;
// units lerp toward their logical tile so movement animates. No assets, no
// Math.random at render time (terrain jitter is a hash of the tile).

import * as THREE from 'three'
import { CFG, T, CIVS, RES, RES_IDS, resRevealed, WONDER_IDS, suppliedSea, workedYieldMap, neighbors } from './sim.js'

const SQ3 = Math.sqrt(3)
export const HEX = 1
export function hexToWorld(c, r) {
    return { x: HEX * SQ3 * (c + 0.5 * (r & 1)), z: HEX * 1.5 * r }
}
export function worldToHex(x, z) {
    const r = Math.round(z / (HEX * 1.5))
    const c = Math.round(x / (HEX * SQ3) - 0.5 * (r & 1))
    return [c, r]
}
const hash2 = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }

const H = { [T.OCEAN]: 0.02, [T.COAST]: 0.05, [T.GRASS]: 0.14, [T.PLAINS]: 0.13, [T.DESERT]: 0.12, [T.HILLS]: 0.36, [T.MOUNTAIN]: 0.72 }
// #5991 art pass: day grade. The old palette was muted enough that, under the
// explored-but-dim multiplier and the dark fog, grass/plains/hills differed by a
// few percent of value and the board read as night at turn 7. Lifted toward the
// era's hues with more separation between terrains; SHROUD derives from COL and
// keeps its 0.19 max-channel cap, so the unseenMin > 0.10 floor still holds.
// #7609 art pass: that grade still rendered as dusk — the light budget (sun 1.3 /
// hemi 0.68) ate the saturation before the screen ever saw it, so grass, plains
// and hills converged to one olive. Sun+hemi lifted to day energy and every hue
// pushed further from its neighbours: grass pure green, plains golden wheat,
// hills warm brown-olive, coast turquoise against a deeper blue sea. SHROUD and
// the unseenMin > 0.10 floor still derive from COL and hold.
const COL = {
    [T.OCEAN]: [0.05, 0.19, 0.46], [T.COAST]: [0.14, 0.5, 0.68], [T.GRASS]: [0.27, 0.74, 0.22],
    [T.PLAINS]: [0.78, 0.7, 0.28], [T.DESERT]: [0.9, 0.78, 0.42], [T.HILLS]: [0.52, 0.46, 0.22],
    [T.MOUNTAIN]: [0.62, 0.62, 0.7],
}
// #13074 water pass: the ocean's depth grade — seven steps from the coast's
// turquoise shelf (one step under COL[COAST], so the shoreline stays continuous)
// to open-water navy with a bottom. Index is land-distance in rings (BFS,
// cached per view): shelf water reads bright at the coast, the deep reads as
// floor, and the gradient gives the water a surface with depth instead of a
// carpet of one blue. Explored ocean only; the shroud derives from COL, not this.
const SEA_LUT = (() => {
    const a = []
    for (let d = 0; d < 7; d++) {
        const t = d / 6
        a.push([0.1 + (0.02 - 0.1) * t, 0.42 + (0.08 - 0.42) * t, 0.62 + (0.26 - 0.62) * t])
    }
    return a
})()
// #10517 gap 1: relief heights for the hillshade — a pseudo-elevation per tile
// (terrain band + seeded noise) so flat biomes still carry landform and the
// continent stops reading as one flat pastel sheet. Art-only: never read by sim.
const TERRH = {
    [T.OCEAN]: 0, [T.COAST]: 0.08, [T.GRASS]: 0.3, [T.PLAINS]: 0.34,
    [T.DESERT]: 0.28, [T.HILLS]: 0.72, [T.MOUNTAIN]: 1,
}
// #5549 art pass: the fog shroud keeps each terrain's hue family. The old shroud
// painted every unseen land tile the same cold slate, so a turn-2 board read as
// one featureless grey field — terrain identity only existed after exploration.
// Each unseen tile now mixes a small share of its explored hue (COL) into the
// cold base, capped so the shroud stays clearly darker than explored-but-dim
// (×0.72) and the unseenMin > 0.10 floor holds with sun+shimmer headroom.
// #7621 gap 4: the hue family survived the mix but not the SCALE — at the map
// edge an unseen continent read as a second ocean, because the sea shroud was
// uncapped (its blue reached 0.214, BRIGHTER than the 0.19 land cap) so the two
// families sat at one brightness and the cold fog blend flattened what was
// left. Now the sea sinks (mix 0.22 → 0.10, capped at 0.16) and the land keeps
// a stronger hue share (0.42 → 0.52): unexplored water is a darker void and
// unexplored land a raised hue-family mass above it, two cues instead of one.
// #13074 water pass: the 0.16 cap still scaled the sea shroud to the SAME
// perceived lightness as the 0.19 land cap, so fogged water and fogged land
// converged into one pale mass. The sea sinks further (mix 0.07, cap 0.12):
// unseen water is a cold void under every land shroud, the two-cue read lands.
const SHROUD = (() => {
    const COLD = [0.085, 0.105, 0.145]
    const out = []
    for (const t of [T.OCEAN, T.COAST, T.GRASS, T.PLAINS, T.DESERT, T.HILLS, T.MOUNTAIN]) {
        const sea = t === T.OCEAN || t === T.COAST
        const m = sea ? 0.07 : 0.52   // sea sinks toward the void; land keeps a stronger hue family
        const cap = sea ? 0.12 : 0.19   // #13074: 0.16 sat at the land family's lightness after scaling
        const c = COL[t]
        const v = [COLD[0] + (c[0] - COLD[0]) * m, COLD[1] + (c[1] - COLD[1]) * m, COLD[2] + (c[2] - COLD[2]) * m]
        const s = Math.min(1, cap / Math.max(v[0], v[1], v[2]))
        out[t] = [v[0] * s, v[1] * s, v[2] * s]
    }
    return out
})()

function hexPrismGeometry(size) {
    const p = []; const cl = []   // positions + baked vertex shade (#10517 gap 1)
    const top = []; const bot = []
    for (let i = 0; i < 6; i++) { const a = Math.PI / 180 * (60 * i); const vx = size * Math.cos(a), vz = size * Math.sin(a); top.push([vx, 1, vz]); bot.push([vx, 0, vz]) }
    // #10517 gap 1: the prism carried no per-vertex shade, so every wall met its
    // neighbour at the same value and the lattice vanished at play scale. The top
    // fan stays at 1.0; walls get a height ramp (0.9 at the rim → 0.5 at the base)
    // so each hex reads as a lit crown on a shaded flank — one rim language for
    // the whole board. Multiplies instanceColor (three.js folds both into vColor);
    // tops are untouched, so palette, fog grades and the unseenMin floor hold.
    const tri = (a, b, c, sa, sb, sc) => { p.push(...a, ...b, ...c); cl.push(sa, sa, sa, sb, sb, sb, sc, sc, sc) }
    for (let i = 1; i < 5; i++) tri(top[0], top[i + 1], top[i], 1, 1, 1)    // top fan (normals up)
    for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; tri(top[i], bot[j], bot[i], 0.9, 0.5, 0.5); tri(top[i], top[j], bot[j], 0.9, 0.9, 0.5) } // walls (normals outward)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3))
    // #6679 art pass: planar (x,z) UVs so the shared grain texture can speak on
    // every face — the prism had no uv attribute at all, so any map was dead.
    const uv = []
    for (let i = 0; i < p.length; i += 3) uv.push(p[i] * 0.9 + 0.5, p[i + 2] * 0.9 + 0.5)
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.computeVertexNormals()
    return g
}

// #6679 art pass: one seeded grain texture for the whole board — ART.md bar #3,
// "texture, not flat fills". 64×64 luminance noise (seeded hash, generated in
// code) stretched once per ~1.5 hexes: sub-tile grain on tops and walls, the
// same language on every tile. Multiplies the per-instance colour, never
// replaces it, so palette, fog grades and the unseenMin floor are untouched.
function grainTexture() {
    const cv = document.createElement('canvas')
    cv.width = 64; cv.height = 64
    const cx = cv.getContext('2d')
    const img = cx.createImageData(64, 64)
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
        const v = 228 + Math.floor(hash2(x, y, 11) * 27)   // 228..255 — a ±5% luminance weave
        const o = (y * 64 + x) * 4
        img.data[o] = v; img.data[o + 1] = v; img.data[o + 2] = v; img.data[o + 3] = 255
    }
    cx.putImageData(img, 0, 0)
    const t = new THREE.CanvasTexture(cv)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.colorSpace = THREE.SRGBColorSpace
    return t
}

// #1783 item 3: the ghost-star question — who founded this seat, and does another
// hand hold it? origCapOf is the founder register (sim sets it at founding, and
// it never moves); city.civ is the current owner. Zero = nothing to remember.
function exOrigFounder(gs, city) {
    if (!city.orig) return 0
    for (const c of gs.civs) if (!c.barb && !c.cs && gs.origCapOf[c.id] === city.id && city.civ !== c.id) return c.id
    return 0
}

// #11648 scout round 1: Civ V's map language is its named cities — the seat
// wears the city name in the realm's colour, so a second seat, a captured seat
// or a rival capital reads at a glance instead of as another anonymous blob.
// One canvas-texture sprite per city, rebuilt with the city sig (fog already
// gates the whole group), disposed by disposeObj like every other child.
function nameplate(city, h) {
    const name = String(city.name || '').toUpperCase()
    if (!name) return null
    const col = CIVS[city.civ].hex
    const cv = document.createElement('canvas')
    const cx = cv.getContext('2d')
    const fs = 56
    const font = `700 ${fs}px Georgia, 'Times New Roman', serif`
    cx.font = font
    const tw = Math.ceil(cx.measureText(name).width)
    cv.width = Math.max(96, tw + 48); cv.height = 96
    // rounded pill: dark plate, realm-coloured rim, name lifted toward white so
    // the colour reads as a border, not as low-contrast text (ART.md readability)
    const rr = 24
    cx.beginPath()
    if (cx.roundRect) cx.roundRect(4, 4, cv.width - 8, cv.height - 8, rr)
    else cx.rect(4, 4, cv.width - 8, cv.height - 8)
    cx.fillStyle = 'rgba(10, 12, 18, 0.82)'
    cx.fill()
    cx.lineWidth = 5
    cx.strokeStyle = col
    cx.stroke()
    cx.font = font
    cx.textAlign = 'center'
    cx.textBaseline = 'middle'
    cx.fillStyle = new THREE.Color(col).lerp(new THREE.Color(0xffffff), 0.55).getStyle()
    cx.fillText(name, cv.width / 2, cv.height / 2 + 2)
    const tex = new THREE.CanvasTexture(cv)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 2
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }))
    // hold the plate near tile width; long names grow it, never past the gap
    // between neighbouring seats (hex pitch 1.73 wide, 1.5 deep). The base
    // height is the size that reads at the default camera fit (dist 46).
    const sy = 1.05
    const sx = Math.min(4.4, sy * (cv.width / cv.height))
    sp.scale.set(sx, sy, 1)
    sp.position.set(0, 2.55 + h, 0) // above the capital star (1.78) and flags
    sp.userData = { nameplate: true, sx, sy } // updateView rescales by cam dist (#11648)
    return sp
}

function buildCity(city, h, exOrig) {
    const g = new THREE.Group()
    const { x, z } = hexToWorld(city.c, city.r)
    const col = new THREE.Color(CIVS[city.civ].hex)
    const plate = nameplate(city, h)
    if (plate) g.add(plate)
    // #9344: the city is the game's visual anchor, so it reads as a settlement:
    // warm stone houses in a ring with civ-coloured pyramid roofs (owner at a
    // glance), the plaza centre left empty so a worker parked inside stays
    // visible, and a curtain wall from size 3 so growth shows on the board.
    const roof = col.clone().lerp(new THREE.Color(0xffffff), 0.2)
    const n = Math.min(6, 1 + city.size)
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.55, rr = 0.44
        const bh = 0.46 + hash2(i, city.id, 3) * 0.42
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.36, bh, 0.36), new THREE.MeshStandardMaterial({ color: 0xd8cfba, flatShading: true, roughness: 0.85 }))
        b.position.set(Math.cos(a) * rr, bh / 2 + h, Math.sin(a) * rr)
        b.rotation.y = -a
        g.add(b)
        const rf = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.26, 4), new THREE.MeshStandardMaterial({ color: roof, flatShading: true, roughness: 0.7 }))
        rf.position.set(Math.cos(a) * rr, bh + 0.13 + h, Math.sin(a) * rr)
        rf.rotation.y = -a + Math.PI / 4
        g.add(rf)
    }
    if (city.size >= 3) {
        // curtain wall just outside the house ring (corners reach 0.695) and
        // inside the hex's 0.866 in-radius, so it reads as a ring, not clutter
        const wall = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.06, 6, 24), new THREE.MeshStandardMaterial({ color: 0xbfb69f, flatShading: true, roughness: 0.9 }))
        wall.rotation.x = Math.PI / 2
        wall.position.y = 0.1 + h
        g.add(wall)
    }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 5), new THREE.MeshStandardMaterial({ color: 0x2a2a2a }))
    pole.position.set(0.45, 0.65 + h, -0.4); g.add(pole)
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.32), new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide, emissive: col, emissiveIntensity: 0.3 }))
    flag.position.set(0.7, 1.1 + h, -0.4); g.add(flag)
    // raised above the house roofs and the neighbour-tile tree canopies, or the
    // capital marker hides behind forest on half the board (#9344)
    if (city.capital) { const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshStandardMaterial({ color: 0xffe66b, emissive: 0xffcf4a, emissiveIntensity: 1.1 }))
        star.position.set(0, 1.78 + h, 0); g.add(star) }
    // #9344: place the group on its own tile — it was never positioned before,
    // so every city stacked at the world origin and the board showed none.
    // Children bake in the terrain height `h`, so the group itself stays y = 0.
    g.position.set(x, 0, z)
    // set before the blocks below so their userData attachments survive
    g.userData = { x, z, h, id: city.id }
    // #1783 item 3: the founder's first seat held by another hand wears a dimmed
    // ghost-star outline — the pill counts these falls; the board now shows them.
    // Wireframe + MeshBasic so it reads as an outline at any light, never a claim.
    if (exOrig) { const ghost = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: 0xb0a891, transparent: true, opacity: 0.45, wireframe: true }))
        ghost.position.set(0, 1.48 + h, 0); g.add(ghost); g.userData.ghostStar = ghost }
    if (city.cs) {
        // lighthouse stands beyond the wall ring so it never shares a lot with a house
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.72, 8), new THREE.MeshStandardMaterial({ color: 0xe8e4d8, flatShading: true, roughness: 0.85 }))
        tower.position.set(-0.6, 0.36 + h, 0.44); g.add(tower)
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffd870, emissiveIntensity: 1.4 }))
        beacon.position.set(-0.6, 0.8 + h, 0.44); g.add(beacon)
        g.userData.beacon = beacon
    }
    return g
}

function buildUnit(u) {
    const g = new THREE.Group()
    const col = new THREE.Color(CIVS[u.civ].hex)
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 12), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, roughness: 0.6 }))
    base.position.y = 0.03; g.add(base)
    if (u.kind === 'SETTLER') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.28), new THREE.MeshStandardMaterial({ color: 0xe8e2d0, flatShading: true, roughness: 0.8 }))
        body.position.y = 0.16; g.add(body)
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 6, 12), new THREE.MeshStandardMaterial({ color: 0x5a4326 }))
        wheel.position.set(0.22, 0.1, 0); g.add(wheel)
        const w2 = wheel.clone(); w2.position.x = -0.22; g.add(w2)
    } else if (u.kind === 'ARCHER') {
        const body = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 7), new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color(0x1c2b14), 0.25), flatShading: true, roughness: 0.7 }))
        body.position.y = 0.27; g.add(body)
        const helm = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshStandardMaterial({ color: 0xcfc8ae }))
        helm.position.y = 0.48; g.add(helm)
        const bow = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 5, 10, Math.PI * 1.2), new THREE.MeshStandardMaterial({ color: 0x6b4a24 }))
        bow.position.set(0.18, 0.3, 0.05); bow.rotation.z = -Math.PI / 2; g.add(bow)
        const quiv = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.24, 6), new THREE.MeshStandardMaterial({ color: 0x4a3820 }))
        quiv.position.set(-0.12, 0.3, -0.1); quiv.rotation.x = 0.4; g.add(quiv)
    } else if (u.kind === 'CATAPULT') {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.3), new THREE.MeshStandardMaterial({ color: 0x6b4a24, flatShading: true, roughness: 0.9 }))
        frame.position.y = 0.16; g.add(frame)
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x4a3418, roughness: 0.9 })
        const w1 = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 6, 12), wheelMat)
        w1.rotation.y = Math.PI / 2; w1.position.set(0.2, 0.13, 0.17); g.add(w1)
        const w2 = w1.clone(); w2.position.x = -0.2; w2.position.z = -0.17; g.add(w2)
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.52, 0.05), new THREE.MeshStandardMaterial({ color: 0x8a6a3e, flatShading: true, roughness: 0.8 }))
        arm.position.set(-0.04, 0.42, 0); arm.rotation.z = 0.7; g.add(arm)
        const bucket = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), new THREE.MeshStandardMaterial({ color: 0x2c2c30, roughness: 0.6 }))
        bucket.position.set(0.16, 0.58, 0); g.add(bucket)
    } else if (u.kind === 'WORKER') {
        const cart = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.3), new THREE.MeshStandardMaterial({ color: 0x8a6a3e, flatShading: true, roughness: 0.9 }))
        cart.position.y = 0.16; g.add(cart)
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x4a3418, roughness: 0.9 })
        const w1 = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 6, 10), wheelMat)
        w1.rotation.y = Math.PI / 2; w1.position.set(0.18, 0.11, 0.14); g.add(w1)
        const w2 = w1.clone(); w2.position.x = -0.18; w2.position.z = -0.14; g.add(w2)
        const spade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.4, 0.04), new THREE.MeshStandardMaterial({ color: 0x9aa2ab, metalness: 0.5, roughness: 0.4 }))
        spade.position.set(-0.16, 0.34, 0); spade.rotation.z = 0.55; g.add(spade)
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.02), new THREE.MeshStandardMaterial({ color: 0xb8c0ca, metalness: 0.6, roughness: 0.3 }))
        blade.position.set(-0.34, 0.5, 0); blade.rotation.z = 0.55; g.add(blade)
    } else if (u.kind === 'CHARIOT') {
        const hull = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.26), new THREE.MeshStandardMaterial({ color: 0x7a5a30, flatShading: true, roughness: 0.85 }))
        hull.position.y = 0.18; g.add(hull)
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.3), new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color(0xffffff), 0.2), flatShading: true }))
        curb.position.set(-0.14, 0.3, 0); g.add(curb)
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x4a3418, roughness: 0.9 })
        const w1 = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.028, 6, 12), wheelMat)
        w1.rotation.y = Math.PI / 2; w1.position.set(0.12, 0.15, 0.18); g.add(w1)
        const w2 = w1.clone(); w2.position.z = -0.18; g.add(w2)
        const bow = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 5, 10, Math.PI * 1.1), new THREE.MeshStandardMaterial({ color: 0x6b4a24 }))
        bow.position.set(0.2, 0.4, 0.02); bow.rotation.z = -Math.PI / 2; g.add(bow)
    } else if (u.kind === 'LEGION') {
        const body = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.46, 7), new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color(0x000000), 0.05), flatShading: true, roughness: 0.65 }))
        body.position.y = 0.29; g.add(body)
        const helm = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd8b23a, metalness: 0.6, roughness: 0.35 }))
        helm.position.y = 0.52; g.add(helm)
        const crest = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.26), new THREE.MeshStandardMaterial({ color: 0xa02020, roughness: 0.8 }))
        crest.position.y = 0.62; g.add(crest)
        const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 10), new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color(0xffd76a), 0.4), metalness: 0.4, roughness: 0.4 }))
        shield.position.set(0.2, 0.34, 0.08); shield.rotation.z = Math.PI / 2; shield.rotation.x = -0.3; g.add(shield)
        const gladius = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.03), new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 0.8, roughness: 0.25 }))
        gladius.position.set(-0.2, 0.32, 0); gladius.rotation.z = 0.45; g.add(gladius)
    } else if (u.kind === 'MUSKET') {
        const body = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.46, 7), new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color(0x101828), 0.35), flatShading: true, roughness: 0.65 }))
        body.position.y = 0.29; g.add(body)
        const shako = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0x1c2230, roughness: 0.7 }))
        shako.position.y = 0.58; g.add(shako)
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.16), new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color(0xffffff), 0.35), metalness: 0.5, roughness: 0.4 }))
        plate.position.y = 0.7; g.add(plate)
        const stock = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.05), new THREE.MeshStandardMaterial({ color: 0x5a3d1e, roughness: 0.85 }))
        stock.position.set(0.16, 0.38, 0.14); stock.rotation.z = 0.28; g.add(stock)
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.46, 6), new THREE.MeshStandardMaterial({ color: 0x9aa2ab, metalness: 0.8, roughness: 0.3 }))
        barrel.rotation.z = Math.PI / 2 - 0.28; barrel.position.set(0.52, 0.5, 0.14); g.add(barrel)
        const flash = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), new THREE.MeshStandardMaterial({ color: 0xffd870, emissive: 0xff9020, emissiveIntensity: 0.0 }))
        flash.position.set(0.76, 0.57, 0.14); g.add(flash)
        g.userData.flash = flash
    } else if (u.kind === 'GALLEON') {
        const hull = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.18, 0.26), new THREE.MeshStandardMaterial({ color: 0x5a3d1e, flatShading: true, roughness: 0.9 }))
        hull.position.y = 0.13; g.add(hull)
        const stern = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.24), new THREE.MeshStandardMaterial({ color: 0x6b4a24, flatShading: true }))
        stern.position.set(-0.34, 0.3, 0); g.add(stern)
        const prow = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.32, 4), new THREE.MeshStandardMaterial({ color: 0x7a5a30, flatShading: true }))
        prow.rotation.z = -Math.PI / 2; prow.position.set(0.52, 0.16, 0); g.add(prow)
        for (const mx of [-0.14, 0.08, 0.3]) for (const s of [-1, 1]) {
            const port = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), new THREE.MeshStandardMaterial({ color: 0x2a2018 }))
            port.position.set(mx, 0.16, s * 0.135); g.add(port)
        }
        for (const [mx, hgt] of [[-0.12, 0.62], [0.26, 0.48]]) {
            const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, hgt, 6), new THREE.MeshStandardMaterial({ color: 0x4a3418 }))
            mast.position.set(mx, 0.2 + hgt / 2, 0); g.add(mast)
            const sail = new THREE.Mesh(new THREE.PlaneGeometry(hgt * 0.55, hgt * 0.5), new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color(0xffffff), 0.5), side: THREE.DoubleSide, emissive: col, emissiveIntensity: 0.12 }))
            sail.position.set(mx - 0.02, 0.24 + hgt * 0.55, 0); sail.rotation.y = Math.PI / 2; g.add(sail)
        }
    } else if (u.kind === 'GALLEY') {
        const hull = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.22), new THREE.MeshStandardMaterial({ color: 0x6b4a24, flatShading: true, roughness: 0.9 }))
        hull.position.y = 0.12; g.add(hull)
        const prow = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 4), new THREE.MeshStandardMaterial({ color: 0x8a6a3e, flatShading: true }))
        prow.rotation.z = -Math.PI / 2; prow.position.set(0.42, 0.14, 0); g.add(prow)
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.5, 6), new THREE.MeshStandardMaterial({ color: 0x4a3418 }))
        mast.position.y = 0.4; g.add(mast)
        const sail = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.3), new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color(0xffffff), 0.45), side: THREE.DoubleSide, emissive: col, emissiveIntensity: 0.12 }))
        sail.position.set(-0.06, 0.46, 0); sail.rotation.y = Math.PI / 2; g.add(sail)
        const oarMat = new THREE.MeshStandardMaterial({ color: 0x9a7a4a })
        for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
            const oar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.02), oarMat)
            oar.position.set(-0.18 + k * 0.16, 0.08, s * 0.2); oar.rotation.y = s * 0.5; g.add(oar)
        }
    } else {
        const body = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.44, 7), new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color(0x000000), 0.15), flatShading: true, roughness: 0.7 }))
        body.position.y = 0.28; g.add(body)
        const helm = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd8d2c0 }))
        helm.position.y = 0.5; g.add(helm)
        const sword = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.03), new THREE.MeshStandardMaterial({ color: 0xcfd6dd, metalness: 0.7, roughness: 0.3 }))
        sword.position.set(0.2, 0.32, 0); sword.rotation.z = -0.5; g.add(sword)
    }
    // health bar: dark tray + fill that shrinks and reddens with hp
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.05), new THREE.MeshStandardMaterial({ color: 0x1a0a0a, emissive: 0x000000 }))
    tray.position.y = 0.72; g.add(tray)
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.055), new THREE.MeshStandardMaterial({ color: 0x49d24a, emissive: 0x1c6b1e, emissiveIntensity: 0.6 }))
    bar.position.set(0, 0.72, 0); g.add(bar)
    g.userData.bar = bar
    if (u.naval) {
        // #2065 supply lines: a hull beyond its ports' reach wears a pulsing
        // amber warning ring on the water — the crew's own distress flare.
        // #2075: brighter amber + wider band — the old 0.36-0.46 ring washed
        // out against bright water at phone scale (375px, ?lite=1).
        const warn = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.5, 22),
            new THREE.MeshBasicMaterial({ color: 0xffb84d, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }))
        warn.rotation.x = -Math.PI / 2; warn.position.y = 0.02; warn.visible = false
        g.add(warn); g.userData.warnRing = warn
    }
    return g
}

// ---- Stage 6: completed wonders rise as landmarks over their city ----
function buildWonder(id, city, h) {
    const g = new THREE.Group()
    const { x, z } = hexToWorld(city.c, city.r)
    const ox = 0.52, oz = -0.5
    if (id === 'PYRAMIDS') {
        const mat = new THREE.MeshStandardMaterial({ color: 0xd8bd85, flatShading: true, roughness: 0.9 })
        const p = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.95, 4), mat)
        p.rotation.y = Math.PI / 4; p.position.set(ox, h + 0.47, oz); g.add(p)
        const p2 = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.55, 4), mat)
        p2.rotation.y = Math.PI / 4; p2.position.set(ox + 0.55, h + 0.27, oz + 0.28); g.add(p2)
    } else if (id === 'STONEHENGE') {
        const mat = new THREE.MeshStandardMaterial({ color: 0x9aa08c, flatShading: true, roughness: 0.95 })
        for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2
            const st = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42 + (i % 2) * 0.08, 0.1), mat)
            st.position.set(ox + Math.cos(a) * 0.34, h + 0.21, oz + Math.sin(a) * 0.34)
            st.rotation.y = a; g.add(st)
            if (i % 2 === 0) { const lin = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.12), mat); lin.position.set(ox + Math.cos(a) * 0.34, h + 0.47, oz + Math.sin(a) * 0.34); lin.rotation.y = a; g.add(lin) }
        }
    } else if (id === 'HANGING_GARDENS') {
        const stoneMat = new THREE.MeshStandardMaterial({ color: 0xb9ae92, flatShading: true, roughness: 0.9 })
        const leaf = new THREE.MeshStandardMaterial({ color: 0x3e8a3e, flatShading: true, roughness: 0.9 })
        const tiers = [[0.78, 0.22], [0.56, 0.34], [0.36, 0.46]]
        for (const [w, y] of tiers) {
            const t = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, w), stoneMat); t.position.set(ox, h + y, oz); g.add(t)
            const gr = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.08, w * 0.82), leaf); gr.position.set(ox, h + y + 0.09, oz); g.add(gr)
        }
    } else if (id === 'GREAT_LIBRARY') {
        const marble = new THREE.MeshStandardMaterial({ color: 0xe2dcc8, flatShading: true, roughness: 0.7 })
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.42, 0.5), marble); body.position.set(ox, h + 0.21, oz); g.add(body)
        for (const s of [-1, 1]) { const col = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), marble); col.position.set(ox + s * 0.22, h + 0.25, oz + 0.28); g.add(col) }
        const ped = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.22, 4), marble); ped.rotation.y = Math.PI / 4; ped.scale.set(1, 1, 0.72); ped.position.set(ox, h + 0.52, oz); g.add(ped)
    } else if (id === 'COLOSSUS') {
        const bronze = new THREE.MeshStandardMaterial({ color: 0xb0782e, metalness: 0.65, roughness: 0.4, flatShading: true })
        const legs = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.5, 0.18), bronze); legs.position.set(ox, h + 0.25, oz); g.add(legs)
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.2), bronze); torso.position.set(ox, h + 0.7, oz); g.add(torso)
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), bronze); head.position.set(ox, h + 0.98, oz); g.add(head)
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.08), bronze); arm.position.set(ox + 0.24, h + 0.86, oz); arm.rotation.z = -0.9; g.add(arm)
        const flame = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), new THREE.MeshStandardMaterial({ color: 0xffcf5a, emissive: 0xffaa20, emissiveIntensity: 1.6 })); flame.position.set(ox + 0.4, h + 1.06, oz); g.add(flame)
        g.userData.flame = flame
    } else if (id === 'GREAT_WALL') {
        const grey = new THREE.MeshStandardMaterial({ color: 0xa8a294, flatShading: true, roughness: 0.95 })
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + 0.4
            const seg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.24, 0.1), grey)
            seg.position.set(ox + Math.cos(a) * 0.4, h + 0.12, oz + Math.sin(a) * 0.4); seg.rotation.y = a + Math.PI / 2; g.add(seg)
            if (i === 0) { const tower = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.18), grey); tower.position.set(ox + Math.cos(a) * 0.4, h + 0.22, oz + Math.sin(a) * 0.4); g.add(tower) }
        }
    }
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.68, 22), new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }))
    halo.rotation.x = -Math.PI / 2; halo.position.set(ox, h + 0.02, oz); g.add(halo)
    g.userData.x = x; g.userData.z = z; g.userData.h = h
    return g
}

function buildCamp(camp, h) {
    const g = new THREE.Group()
    const { x, z } = hexToWorld(camp.c, camp.r)
    const damaged = camp.hp < CFG.campHp * 0.55
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.32, 0.52), new THREE.MeshStandardMaterial({ color: damaged ? 0x463322 : 0x6b4f30, flatShading: true, roughness: 1 }))
    wall.position.y = h + 0.16; g.add(wall)
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.36, 4), new THREE.MeshStandardMaterial({ color: damaged ? 0x2c2016 : 0x8a6a3e, flatShading: true, roughness: 1 }))
    roof.position.y = h + 0.48; roof.rotation.y = Math.PI / 4; g.add(roof)
    const spearMat = new THREE.MeshStandardMaterial({ color: 0x3b2c1a, roughness: 0.9 })
    const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 4), spearMat)
    s1.position.set(0.34, h + 0.26, 0.3); s1.rotation.z = 0.5; g.add(s1)
    const s2 = s1.clone(); s2.position.x = -0.34; s2.rotation.z = -0.5; g.add(s2)
    const ember = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), new THREE.MeshStandardMaterial({ color: 0xff7a2a, emissive: 0xff5a10, emissiveIntensity: 1.4 }))
    ember.position.set(0, h + 0.05, 0.36); g.add(ember)
    g.userData = { x, z, h, id: camp.id, ember }
    return g
}

// ---- Stage 4 ground works: roads, farms, mines, resource tokens ----
const NN6 = [[+1, 0], [0, -1], [-1, -1], [-1, 0], [-1, +1], [0, +1]]
const NN6E = [[+1, 0], [+1, -1], [0, -1], [-1, 0], [0, +1], [+1, +1]]

function buildRoads(gs) {
    const g = new THREE.Group()
    const mat = new THREE.MeshStandardMaterial({ color: 0x8a6f47, roughness: 1, flatShading: true })
    for (const tl of gs.tiles) {
        if (!tl.road) continue
        if (!gs.explored[0][tl.r * CFG.W + tl.c]) continue
        const { x, z } = hexToWorld(tl.c, tl.r)
        const h = (tl._h || 0.14) + 0.02
        const nb = (tl.r & 1 ? NN6 : NN6E).filter(([dc, dr]) => {
            const c = tl.c + dc, r = tl.r + dr
            if (c < 0 || r < 0 || c >= CFG.W || r >= CFG.H) return false
            const q = gs.tiles[r * CFG.W + c]
            return q.road || q.city >= 0 || q.res >= 0
        })
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.025, 0.3), mat)
        box.position.set(x, h, z); g.add(box)
        for (const [dc, dr] of nb) {
            const b = hexToWorld(tl.c + dc, tl.r + dr)
            const dx = b.x - x, dz = b.z - z
            const len = Math.sqrt(dx * dx + dz * dz)
            const seg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.022, len / 2 + 0.18), mat)
            seg.position.set(x + dx * 0.36, h, z + dz * 0.36)
            seg.rotation.y = Math.atan2(dx, dz)
            g.add(seg)
        }
    }
    return g
}

function buildWorks(gs) {
    const g = new THREE.Group()
    const soil = new THREE.MeshStandardMaterial({ color: 0x9c7b33, roughness: 1, flatShading: true })
    const furrow = new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 1 })
    const rock = new THREE.MeshStandardMaterial({ color: 0x2e2a26, roughness: 1, flatShading: true })
    const timber = new THREE.MeshStandardMaterial({ color: 0x6b4a24, roughness: 0.95 })
    for (const tl of gs.tiles) {
        if (!tl.imp) continue
        if (!gs.explored[0][tl.r * CFG.W + tl.c]) continue
        const { x, z } = hexToWorld(tl.c, tl.r)
        const h = (tl._h || 0.14)
        if (tl.imp === 'FARM') {
            const patch = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.03, 0.62), soil)
            patch.position.set(x, h + 0.015, z); g.add(patch)
            for (let n = 0; n < 3; n++) {
                const f = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.022, 0.06), furrow)
                f.position.set(x, h + 0.03, z - 0.17 + n * 0.17); g.add(f)
            }
        } else if (tl.imp === 'MINE') {
            const pit = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.36), rock)
            pit.position.set(x, h + 0.06, z); g.add(pit)
            for (const sgn of [-1, 1]) {
                const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 5), timber)
                leg.position.set(x + sgn * 0.14, h + 0.24, z)
                leg.rotation.z = -sgn * 0.38; g.add(leg)
            }
            const beam = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.05), timber)
            beam.position.set(x, h + 0.42, z); g.add(beam)
            const tail = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09), rock)
            tail.position.set(x + 0.26, h + 0.05, z + 0.14); g.add(tail)
        }
    }
    return g
}

function buildResources(gs, civ) {
    const g = new THREE.Group()
    for (const tl of gs.tiles) {
        if (tl.res < 0) continue
        const i = tl.r * CFG.W + tl.c
        if (!resRevealed(gs, civ, i)) continue
        const spec = RES[RES_IDS[tl.res]]
        const { x, z } = hexToWorld(tl.c, tl.r)
        const h = (tl._h || 0.14)
        const lit = gs.visible[0][i] ? 1 : 0.55
        const mat = new THREE.MeshStandardMaterial({ color: spec.color, emissive: spec.color, emissiveIntensity: 0.55 * lit, roughness: 0.4, metalness: spec.strategic ? 0.7 : 0.15 })
        let tok
        if (spec.strategic) {
            tok = new THREE.Mesh(tl.res === RES_IDS.indexOf('HORSES') ? new THREE.ConeGeometry(0.12, 0.26, 6) : new THREE.BoxGeometry(0.24, 0.14, 0.2), mat)
            tok.rotation.y = 0.5
            tok.position.set(x, h + (tl.res === RES_IDS.indexOf('HORSES') ? 0.13 : 0.08), z)
        } else {
            tok = new THREE.Mesh(new THREE.OctahedronGeometry(0.14), mat)
            tok.position.set(x, h + 0.16, z)
        }
        g.add(tok)
    }
    return g
}

// #11679: yield badges — Civ V's map language is its yield icons: the tiles a
// city works wear what they give (food / production / gold), so the economy
// reads on the board instead of only in the HUD. Here every worked tile of the
// player's realm floats a small dark pill at its front edge carrying code-drawn
// glyphs — a wheat sheaf (food), a cog (production), a coin (gold) — in the
// nameplate's plate language. Original marks drawn in code: no assets, no
// tracing of Civ V's icon art. The seat keeps its own plate (the city group
// owns that tile); the ring keeps the yields. Fresh canvas texture per sprite:
// disposeObj disposes maps, and a shared cache would die with the first
// rebuild (the nameplate law).
const YIELD_COL = { f: '#e4c46a', p: '#a9bccc', g: '#f2c14e' }
function yieldGlyph(cx, kind, x, y, s) {
    cx.save()
    cx.translate(x, y)
    cx.lineCap = 'round'
    if (kind === 'f') {
        // wheat sheaf: three fanned stalks, each carrying grain pairs
        cx.strokeStyle = YIELD_COL.f; cx.fillStyle = YIELD_COL.f; cx.lineWidth = 3
        for (const a of [-0.32, 0, 0.32]) {
            cx.save(); cx.rotate(a)
            cx.beginPath(); cx.moveTo(0, s * 0.36); cx.lineTo(0, -s * 0.06); cx.stroke()
            for (let k = 0; k < 3; k++) {
                const gy = -s * 0.1 - k * s * 0.15
                cx.beginPath(); cx.ellipse(-s * 0.09, gy, s * 0.07, s * 0.11, 0.5, 0, 6.283); cx.fill()
                cx.beginPath(); cx.ellipse(s * 0.09, gy, s * 0.07, s * 0.11, -0.5, 0, 6.283); cx.fill()
            }
            cx.restore()
        }
    } else if (kind === 'p') {
        // cog: eight teeth on a ring, hub at the centre
        cx.strokeStyle = YIELD_COL.p; cx.fillStyle = YIELD_COL.p
        const r = s * 0.28
        for (let k = 0; k < 8; k++) {
            cx.save(); cx.rotate((k / 8) * 6.283)
            cx.fillRect(-s * 0.055, -r - s * 0.14, s * 0.11, s * 0.17)
            cx.restore()
        }
        cx.lineWidth = s * 0.12
        cx.beginPath(); cx.arc(0, 0, r, 0, 6.283); cx.stroke()
        cx.beginPath(); cx.arc(0, 0, s * 0.09, 0, 6.283); cx.fill()
    } else {
        // coin: a disc with an inner ring
        cx.fillStyle = YIELD_COL.g
        cx.beginPath(); cx.arc(0, 0, s * 0.34, 0, 6.283); cx.fill()
        cx.strokeStyle = 'rgba(92, 64, 12, 0.95)'; cx.lineWidth = s * 0.08
        cx.beginPath(); cx.arc(0, 0, s * 0.19, 0, 6.283); cx.stroke()
    }
    cx.restore()
}
function yieldBadge(kinds) {
    const n = kinds.length
    const cv = document.createElement('canvas')
    cv.width = 24 + n * 34; cv.height = 64
    const cx = cv.getContext('2d')
    // the nameplate's pill language: dark plate, faint rim — the glyphs carry the colour
    cx.beginPath()
    if (cx.roundRect) cx.roundRect(2, 10, cv.width - 4, 44, 13)
    else cx.rect(2, 10, cv.width - 4, 44)
    cx.fillStyle = 'rgba(10, 12, 18, 0.78)'
    cx.fill()
    cx.lineWidth = 3
    cx.strokeStyle = 'rgba(255, 255, 255, 0.22)'
    cx.stroke()
    for (let k = 0; k < n; k++) yieldGlyph(cx, kinds[k], 12 + k * 34 + 17, 32, 32)
    const tex = new THREE.CanvasTexture(cv)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 2
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }))
    // readable minimum at map zoom — the #11648 plate law: updateView rescales by labelK
    const sy = 0.62
    const sx = Math.min(1.5, sy * (cv.width / cv.height))
    sp.scale.set(sx, sy, 1)
    sp.userData = { badge: true, sx, sy }
    return sp
}
function buildYields(gs) {
    const g = new THREE.Group()
    for (const [i, y] of workedYieldMap(gs)) {
        if (!gs.explored[0][i]) continue
        const tl = gs.tiles[i]
        if (tl.city >= 0) continue   // the seat wears its own plate
        const kinds = (y.f > 0 ? 'f' : '') + (y.p > 0 ? 'p' : '') + (y.g > 0 ? 'g' : '')
        if (!kinds) continue
        const { x, z } = hexToWorld(tl.c, tl.r)
        const sp = yieldBadge(kinds)
        sp.position.set(x, (tl._h || 0.14) + 0.5, z + 0.5)
        sp.userData.i = i
        sp.userData.kinds = kinds
        g.add(sp)
    }
    return g
}

export function createView(gs) {
    const scene = new THREE.Scene()
    // #4094 art pass: the void was the world's own colour — fog equal to the
    // backdrop (0x05070f, near 55) dissolved the continent into flat black past
    // mid-map, so the globe never kept a silhouette. The haze now sits BEHIND
    // the map: a cold steel-blue a step brighter than the deeper black backdrop
    // (a horizon band to read against), starting past the near field so the
    // relief you look at is the terrain, not the weather.
    // #4096: the backdrop is the #4096 gradient + seeded-star texture below —
    // the old flat colour is superseded there.
    const W = CFG.W, RH = CFG.H
    scene.fog = new THREE.Fog(0x0c1728, 90, 170)

    // #4096 art pass: a seeded starfield behind the globe (RALLY #4083 pattern —
    // a gradient + seeded stars on the backdrop, not a 3D shell). The camera looks
    // down at the terrain, so 3D points at parallax distance either fall behind the
    // camera or below the horizon and the void stays flat black; a backdrop texture
    // reads as the sky the world floats in. The horizon band matches the fog colour
    // so the globe dissolves INTO the sky instead of into a flat void.
    {
        const skyCanvas = document.createElement('canvas')
        skyCanvas.width = 512; skyCanvas.height = 1024
        const ctx = skyCanvas.getContext('2d')
        const skyGrad = ctx.createLinearGradient(0, 0, 0, 1024)
        skyGrad.addColorStop(0, '#04060a')
        skyGrad.addColorStop(0.42, '#070d1a')
        skyGrad.addColorStop(0.72, '#0a1426')
        skyGrad.addColorStop(1, '#0c1728') // matches the fog colour
        ctx.fillStyle = skyGrad
        ctx.fillRect(0, 0, 512, 1024)
        // seeded stars — static, sparse, but readable on low-contrast screens
        for (let i = 0; i < 220; i++) {
            const sx = hash2(i, 11, gs.seed) * 512
            const sy = hash2(i, 17, gs.seed) * hash2(i, 19, gs.seed) * 1024 * 0.62
            const big = hash2(i, 23, gs.seed) > 0.85
            const alpha = 0.35 + hash2(i, 29, gs.seed) * 0.5
            ctx.fillStyle = `rgba(226,238,255,${alpha})`
            ctx.fillRect(sx, sy, big ? 2 : 1, big ? 2 : 1)
            if (big) { ctx.fillStyle = `rgba(226,238,255,${alpha * 0.4})`; ctx.fillRect(sx - 1, sy, 4, 1); ctx.fillRect(sx, sy - 1, 1, 4) }
        }
        const skyTex = new THREE.CanvasTexture(skyCanvas)
        skyTex.colorSpace = THREE.SRGBColorSpace
        scene.background = skyTex
    }

    // #7609: day energy. The #5991 grade lifted the palette but the light budget
    // kept the render at dusk; sun+hemi now land the day hue on screen.
    const sun = new THREE.DirectionalLight(0xfff2d8, 2.1); sun.position.set(-40, 70, 30); scene.add(sun)
    scene.add(new THREE.HemisphereLight(0x9ec3ff, 0x20160a, 0.95))

    // ---- terrain: instanced hex prism, per-instance colour ----
    const count = W * RH
    const hexMat = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.92, metalness: 0.02, map: grainTexture(), vertexColors: true })   // #10517 gap 1: vertexColors carries the baked rim shade
    const hexes = new THREE.InstancedMesh(hexPrismGeometry(0.985), hexMat, count)
    hexes.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3)
    hexes.frustumCulled = false
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion()
    for (let i = 0; i < count; i++) {
        const c = i % W, r = (i - c) / W, { x, z } = hexToWorld(c, r)
        const tl = gs.tiles[i]
        const jit = (hash2(c, r, gs.seed) - 0.5) * 0.04
        const h = Math.max(0.02, H[tl.terr] + jit * (tl.terr >= T.GRASS ? 1 : 0))
        tl._h = h
        mtx.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(1, h, 1))
        hexes.setMatrixAt(i, mtx)
    }
    hexes.instanceMatrix.needsUpdate = true
    scene.add(hexes)

    // ---- forest: instanced cones (2 per forested tile) ----
    const fCells = gs.tiles.filter((tl) => tl.forest && tl.terr >= T.GRASS && tl.terr <= T.PLAINS)
    const fcount = fCells.length * 2
    // #7621 gap 3: white material — the per-instance colour IS the albedo. The old dark
    // 0x1f4d22 material multiplied the instance forest-green down to ~0.02 and the canopy
    // rendered as near-black dirt specks instead of a biome mass.
    const cones = new THREE.InstancedMesh(new THREE.ConeGeometry(0.28, 0.7, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 1 }), fcount)
    cones.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(fcount * 3), 3)
    cones.frustumCulled = false
    {
        let k = 0
        for (const tl of fCells) {
            const { x, z } = hexToWorld(tl.c, tl.r)
            for (let n = 0; n < 2; n++) {
                const ox = n ? 0.28 : -0.22, oz = n ? -0.2 : 0.24
                // #7621 gap 3: crown size varies per cone (seeded, build-time) so a forest
                // tile clusters into a canopy mass instead of two equal specks; the base
                // stays on the tile top because the cone half-height scales with it.
                const s = 0.85 + hash2(tl.c, tl.r, k + 91) * 0.55
                const m4 = new THREE.Matrix4().compose(new THREE.Vector3(x + ox, tl._h + 0.35 * s, z + oz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, hash2(tl.c, tl.r, k) * 6.28, 0)), new THREE.Vector3(s, s, s))
                cones.setMatrixAt(k++, m4)
            }
        }
    }
    if (fcount) cones.instanceMatrix.needsUpdate = true
    scene.add(cones)

    // ---- rivers: instanced thin ribbon across each river tile ----
    const rCells = gs.tiles.filter((tl) => tl.river)
    const ribbons = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.04, 1.15), new THREE.MeshStandardMaterial({ color: 0x3a8fd0, roughness: 0.25, metalness: 0.1, emissive: 0x0a2233, emissiveIntensity: 0.4 }), Math.max(1, rCells.length))
    ribbons.frustumCulled = false
    {
        let k = 0
        for (const tl of rCells) {
            const { x, z } = hexToWorld(tl.c, tl.r)
            const m4 = new THREE.Matrix4().compose(new THREE.Vector3(x, tl._h + 0.02, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, hash2(tl.c, tl.r, 7) * Math.PI, 0)), new THREE.Vector3(1, 1, 1))
            ribbons.setMatrixAt(k++, m4)
        }
    }
    if (rCells.length) ribbons.instanceMatrix.needsUpdate = true
    scene.add(ribbons)

    // ---- groups rebuilt as the world changes ----
    const cityGroup = new THREE.Group(); scene.add(cityGroup)
    const campGroup = new THREE.Group(); scene.add(campGroup)
    const unitGroup = new THREE.Group(); scene.add(unitGroup)
    const fxGroup = new THREE.Group(); scene.add(fxGroup)   // selection / range rings
    const roadGroup = new THREE.Group(); scene.add(roadGroup)
    const workGroup = new THREE.Group(); scene.add(workGroup)
    const resGroup = new THREE.Group(); scene.add(resGroup)
    const yieldGroup = new THREE.Group(); scene.add(yieldGroup)   // #11679: yield badges on worked tiles
    const wonderGroup = new THREE.Group(); scene.add(wonderGroup)

    const unitMeshes = new Map()
    const unitAnim = new Map()
    const cityMeshes = new Map()
    const campMeshes = new Map()

    const ringGeo = new THREE.RingGeometry(0.5, 0.72, 24)
    const selRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }))
    selRing.rotation.x = -Math.PI / 2; selRing.visible = false; fxGroup.add(selRing)
    const reachGeo = new THREE.RingGeometry(0.6, 0.82, 20)
    const reachPool = []
    for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(reachGeo, new THREE.MeshBasicMaterial({ color: 0x6fe3ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; fxGroup.add(m); reachPool.push(m) }

    // combat FX pools: expanding impact rings + spark bursts + arrows
    const fxPool = []
    for (let i = 0; i < 14; i++) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.5, 20), new THREE.MeshBasicMaterial({ color: 0xffcf5a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }))
        ring.rotation.x = -Math.PI / 2; ring.visible = false; fxGroup.add(ring)
        const sparks = []
        for (let n = 0; n < 6; n++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), new THREE.MeshBasicMaterial({ color: 0xff9a3a, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; fxGroup.add(s); sparks.push(s) }
        fxPool.push({ ring, sparks, ttl: 0 })
    }
    const arrowPool = []
    for (let i = 0; i < 12; i++) {
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.5), new THREE.MeshStandardMaterial({ color: 0xe8dfc0, emissive: 0x443311, emissiveIntensity: 0.5 }))
        shaft.visible = false; fxGroup.add(shaft)
        arrowPool.push({ mesh: shaft, t: 1, from: [0, 0, 0], to: [0, 0, 0] })
    }
    // #2075 wreck beat: a hull lost at sea leaves drifting, sinking debris and a
    // slow foam ring — the 14-tick combat impact is too quick for a drowning.
    const wreckPool = []
    for (let i = 0; i < 6; i++) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.62, 22), new THREE.MeshBasicMaterial({ color: 0xcfe8f0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }))
        ring.rotation.x = -Math.PI / 2; ring.visible = false; fxGroup.add(ring)
        const planks = []
        for (let n = 0; n < 5; n++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.05), new THREE.MeshBasicMaterial({ color: 0x8a6a3a, transparent: true, opacity: 0, depthWrite: false })); p.visible = false; fxGroup.add(p); planks.push(p) }
        wreckPool.push({ ring, planks, ttl: 0 })
    }

    return {
        scene, hexes, cones, ribbons, cityGroup, campGroup, unitGroup, fxGroup, roadGroup, workGroup, resGroup, yieldGroup, wonderGroup, selRing, reachPool,
        unitMeshes, unitAnim, cityMeshes, campMeshes, fxPool, arrowPool, wreckPool,
        hexToWorld, worldToHex,
    }
}

// ---- battle FX: called by the shell on sim events ----
export function spawnImpact(view, gs, c, r, hot) {
    const slot = view.fxPool.find((f) => f.ttl <= 0) || view.fxPool[0]
    const { x, z } = hexToWorld(c, r)
    const h = (gs.tiles[r * CFG.W + c]._h || 0) + 0.05
    slot.ttl = 14
    slot.ring.visible = true
    slot.ring.position.set(x, h, z)
    slot.ring.material.color.setHex(hot ? 0xff6a3a : 0xffcf5a)
    slot.sparks.forEach((s, n) => {
        s.visible = true
        const a = (n / 6) * Math.PI * 2
        s.position.set(x + Math.cos(a) * 0.18, h + 0.12, z + Math.sin(a) * 0.18)
        s.userData.vx = Math.cos(a) * 0.05; s.userData.vz = Math.sin(a) * 0.05
    })
}

// #2075 wreck beat: called by the shell when a hull goes down at sea.
export function spawnWreck(view, gs, c, r) {
    const slot = view.wreckPool.find((w) => w.ttl <= 0) || view.wreckPool[0]
    const { x, z } = hexToWorld(c, r)
    const h = (gs.tiles[r * CFG.W + c]._h || 0) + 0.03
    slot.ttl = 36
    slot.ring.visible = true
    slot.ring.position.set(x, h, z)
    slot.planks.forEach((p, n) => {
        p.visible = true
        const a = (n / 5) * Math.PI * 2 + (c + r) * 0.7
        p.position.set(x + Math.cos(a) * 0.1, h + 0.06, z + Math.sin(a) * 0.1)
        p.userData.vx = Math.cos(a) * 0.018; p.userData.vz = Math.sin(a) * 0.018
        p.userData.sp = (n % 2 ? 1 : -1) * 0.12
    })
}

export function spawnArrow(view, gs, from, to) {
    const slot = view.arrowPool.find((a) => a.t >= 1) || view.arrowPool[0]
    const a = hexToWorld(from[0], from[1]); const b = hexToWorld(to[0], to[1])
    const ha = (gs.tiles[from[1] * CFG.W + from[0]]._h || 0) + 0.34
    const hb = (gs.tiles[to[1] * CFG.W + to[0]]._h || 0) + 0.28
    slot.from = [a.x, ha, a.z]; slot.to = [b.x, hb, b.z]; slot.t = 0
    slot.mesh.visible = true
}

// Per-frame sync of every visual against authoritative sim state.
// The tile loop runs W*H times every frame, so nothing in it may allocate:
// the lerp targets and the "never seen" colour are module constants, and the
// rebuild signatures below are rolling integers instead of strings.
// #7621 gap 2: the owner cast is hue/saturation only (see the tile loop below) —
// precompute each civ's HSL once, plus a module-scoped scratch so the per-frame
// loop still allocates nothing.
const CIVHSL = CIVS.map((c) => new THREE.Color(c.hex).getHSL({ h: 0, s: 0, l: 0 }))
const TINT_HSL = { h: 0, s: 0, l: 0 }
const REACHCOL = new THREE.Color(0x6fe3ff)
const HORIZONCOL = new THREE.Color(0x35b5e0)   // #2075: the port's sea-reach, faint cyan on water
const WHITE = new THREE.Color(0xffffff)
// #12162 art pass: the sea's breath was a ±10% luminance pulse keyed to
// gs.tick — it never moved between turns, and at frame scale the ocean read
// as a flat turquoise carpet under the fog haze. The swell now lives in the
// geometry: cresting hexes lift toward the land's elevation band, so the
// whole sea moves in slow diagonal swells. Scratch for the per-frame matrix
// write — the tile loop may not allocate (see the sync note above), and the
// swell only touches instance matrices, never tl._h (ships, cities and the
// pick raycast all read the resting height).
const SWELL_MTX = new THREE.Matrix4()
const SWELL_POS = new THREE.Vector3()
const SWELL_SCL = new THREE.Vector3()
const SWELL_Q = new THREE.Quaternion()   // identity — the swell is height only
const CRESTCOL = new THREE.Color(0x9fdcee)   // a crest catches the light, the way the hillshade does on land

export function updateView(view, gs, extra = {}) {
    const { hexes, cones, cityGroup, campGroup, unitGroup, roadGroup, workGroup, resGroup, yieldGroup, wonderGroup } = view
    const col = new THREE.Color()
    const animate = !extra.lite
    const wt = performance.now() * 0.001   // #12162: the swell's clock — art-only, the sim never reads it
    const sunK = (i) => { const r = Math.floor(i / CFG.W); return 0.88 + 0.12 * (1 - r / CFG.H) }   // gentle north light (#5991: floor lifted with the day grade)
    // #6679 art pass: per-tile seeded grain — ART.md bar #3, "texture, not flat
    // fills". The hex tops were single-colour cards; a ±8% luminance wobble per
    // tile (seeded hash, precomputed once, no Math.random, no per-frame alloc)
    // gives the board a hand-painted surface in one grain language. Floor-safe:
    // the dimmest ocean shroud reads ≈0.21 against the unseenMin > 0.10 bar.
    const grain = view._grain || (view._grain = (() => {
        const g = new Float32Array(gs.tiles.length)
        for (let i = 0; i < g.length; i++) {
            const h = (((Math.sin(i * 12.9898 + 78.233) * 43758.5453) % 1) + 1) % 1   // seeded hash in [0,1)
            g[i] = 0.92 + 0.16 * h
        }
        return g
    })())
    // #10517 gap 1: hillshade. Pseudo-elevation per tile (TERRH band + seeded
    // noise), cached once like the grain; each explored land tile is lit by one
    // northwest sun — slopes rising to the east/south catch the light, slopes
    // falling away from it dim. The continent stops reading as one flat pastel
    // sheet: every biome carries landform, hills and mountains read as mass.
    // Ocean/coast stay flat (water has no relief) and the shroud is never
    // touched, so the unseenMin floor and the fog grades hold. Art-only: the
    // sim never reads colours.
    const elev = view._elev || (view._elev = (() => {
        const e = new Float32Array(gs.tiles.length)
        for (let i = 0; i < e.length; i++) {
            const c = i % CFG.W, r = (i - c) / CFG.W
            e[i] = TERRH[gs.tiles[i].terr] + (hash2(c, r, 5) - 0.5) * 0.22
        }
        return e
    })())
    const E = (c, r) => (c < 0 || c >= CFG.W || r < 0 || r >= CFG.H ? 0 : elev[r * CFG.W + c])
    // #13074 water pass: depth from land — multi-source BFS over water tiles from
    // every land tile, cached once like grain/elev (coastlines never move mid-view).
    // -1 means unreached (open-ocean core): clamps to the far end of SEA_LUT.
    const depth = view._depth || (view._depth = (() => {
        const d = new Int8Array(gs.tiles.length).fill(-1)
        const q = []
        for (let i = 0; i < gs.tiles.length; i++) {
            const t = gs.tiles[i].terr
            if (t !== T.OCEAN && t !== T.COAST) { d[i] = 0; q.push(i) }
        }
        for (let h = 0; h < q.length; h++) {
            const i = q[h]
            if (d[i] >= 12) continue
            const c0 = i % CFG.W, r0 = (i - c0) / CFG.W
            for (const [nc, nr] of neighbors(c0, r0)) {
                const n = nr * CFG.W + nc
                if (d[n] === -1) { d[n] = d[i] + 1; q.push(n) }
            }
        }
        return d
    })())
    let hz = 0   // #2075 probe: how many sea tiles carried the horizon tint last frame
    let swellDirty = false   // #12162: any sea hex lifted this frame → re-upload instance matrices
    for (let i = 0; i < gs.tiles.length; i++) {
        const tl = gs.tiles[i]
        // #13074 water pass: explored ocean carries the depth grade instead of one
        // flat blue; coast keeps its turquoise (the shoreline read already works)
        let base = COL[tl.terr]
        if (tl.terr === T.OCEAN) base = SEA_LUT[depth[i] < 0 ? 6 : Math.min(6, depth[i] >> 1)]
        let k = sunK(i)
        const fogv = gs.explored[0][i] ? (gs.visible[0][i] ? 1 : 0.52) : 0.0   // in-sight / explored / unexplored(dim world)
        // #12162 the sea breathes — and now the breath is visible. One wave per
        // hex, phase-shifted along a diagonal so swells travel across the ocean;
        // it drives both the luminance pulse (the old ±10%, now continuous —
        // keyed to gs.tick it never moved between turns) and the swell below:
        // cresting hexes lift toward the land's elevation band, so the ocean
        // reads as a moving surface, not a painted carpet.
        let swellW = 0
        if (animate && (tl.terr === T.OCEAN || tl.terr === T.COAST)) {
            const wc = i % CFG.W, wr = (i - wc) / CFG.W
            swellW = Math.sin(wt * 1.3 + wc * 0.45 + wr * 0.7 + ((wc + wr) & 1) * 0.5)
            k *= 0.88 + 0.12 * swellW   // #13074: troughs deepen a touch harder — water reads as depth, not just crest
            // the swell itself: crest +amp above the resting sea, trough back
            // at rest (asymmetric — crests read, troughs just deepen the blue).
            // Amplitude caps at 0.12: an ocean crest reaches exactly the grass
            // band (0.14) and never a hill; coast swells shallower.
            const amp = tl.terr === T.OCEAN ? 0.12 : 0.06
            const hy = H[tl.terr] + amp * (0.5 + 0.5 * swellW)
            SWELL_POS.set(HEX * SQ3 * (wc + 0.5 * (wr & 1)), 0, HEX * 1.5 * wr)
            SWELL_SCL.set(1, hy, 1)
            SWELL_MTX.compose(SWELL_POS, SWELL_Q, SWELL_SCL)
            hexes.setMatrixAt(i, SWELL_MTX)
            swellDirty = true
        }
        if (fogv === 0) {
            // #4096/#5549 — the unexplored world reads as a shroud, not as a
            // black mass, and not as one grey mass either: SHROUD (mixed from the
            // explored palette) keeps every unseen tile's hue family so the
            // continent reads at a glance; darker than explored and above the
            // unseenMin > 0.10 floor, so relief, coastlines and forest silhouettes
            // survive the fog too.
            const s = SHROUD[tl.terr]
            const g0 = grain[i]
            col.setRGB(s[0] * k * g0, s[1] * k * g0, s[2] * k * g0)
        } else {
            const g0 = grain[i]
            col.setRGB(base[0] * k * g0, base[1] * k * g0, base[2] * k * g0)
            // #10517 gap 1: hillshade — one northwest light, slopes read as landform
            if (tl.terr !== T.OCEAN && tl.terr !== T.COAST) {
                const c0 = i % CFG.W, r0 = (i - c0) / CFG.W
                const sh = 1 + 0.5 * ((E(c0 + 1, r0) - E(c0 - 1, r0)) + (E(c0, r0 + 1) - E(c0, r0 - 1)))
                col.multiplyScalar(Math.min(1.14, Math.max(0.84, sh)))
            }
            const owner = tl.owner
            if (owner >= 0) {
                // #7621 gap 2: the hue-preserving owner cast. The old flat RGB lerp
                // (0.22 in sight / 0.12 explored) dragged every owned tile toward the
                // civ's flat colour — the capital's grass, forest and sand converged
                // into one pale monochrome patch exactly where the player looks. Now the
                // tile slides its hue a short arc toward the owner's, saturation nudges
                // a third of the way, and lightness is never touched: the land stays
                // land, ownership reads as a cast on it.
                const k = gs.visible[0][i] ? 1 : 0.5
                col.getHSL(TINT_HSL)
                const ch = CIVHSL[owner]
                let dh = ch.h - TINT_HSL.h
                if (dh > 0.5) dh -= 1
                else if (dh < -0.5) dh += 1
                let h2 = TINT_HSL.h + dh * 0.3 * k
                h2 -= Math.floor(h2)
                col.setHSL(h2, TINT_HSL.s + (ch.s - TINT_HSL.s) * 0.3 * k, TINT_HSL.l)
            }
            col.multiplyScalar(fogv >= 1 ? 1 : 0.86)   // #5991: explored-but-dim lifted 0.72 → 0.86; the dim-vs-in-sight step stays
        }
        // #12162 crest highlight: the top of a swell catches the light — the
        // same move the land's hillshade makes. Explored water only: the
        // fogged sea keeps its shroud read, the swell carries it.
        // #13074: at 0.65 the wash bleached crests to pale sky-teal stains at
        // board scale; halved, the crest reads as light ON the water, in-hue.
        if (swellW > 0.6 && fogv > 0) col.lerp(CRESTCOL, (swellW - 0.6) * 0.28)
        // selection reach highlight
        if (extra.reach && extra.reach.has(i) && gs.visible[0][i]) col.lerp(REACHCOL, 0.42)
        // #2075: while a hull is selected, its flag's whole port horizon sits on
        // the water as a faint tint — the ≤6-step law should read before it bites.
        // Explored-only: the horizon never paints terrain the player hasn't seen.
        if (extra.horizon && extra.horizon.has(i) && gs.explored[0][i] && (tl.terr === T.OCEAN || tl.terr === T.COAST)) { col.lerp(HORIZONCOL, 0.14); hz++ }
        if (extra.hover === i) col.lerp(WHITE, 0.35)
        hexes.setColorAt(i, col)
    }
    hexes.instanceColor.needsUpdate = true
    if (swellDirty) hexes.instanceMatrix.needsUpdate = true   // #12162: the swell moved — upload the sea's new heights
    view._horizonPaint = hz

    const fr = view.forestRefs || (view.forestRefs = collectForest(view, gs))
    for (let n = 0; n < fr.length; n++) {
        const i = fr[n].i
        const explored = gs.explored[0][i]
        const g0 = grain[i]   // #6679: one grain language — cones carry the same seeded wobble as their tile
        if (!explored) col.setRGB(0.04 * g0, 0.115 * g0, 0.07 * g0)   // #5549 dim forest green, darker than every land shroud — silhouette survives, never pure black
        else {
            // #7621 gap 3: the instance colour is the albedo now (white material), and each
            // cone sits on a seeded two-tone ramp between deep forest and sunlit canopy —
            // a forest tile reads as a mass of crowns, never as dirt dots. Grass is
            // (0.27, 0.74, 0.22): the ramp stays clearly below it, so forest still reads
            // as forest; the unseenMin floor lives in the hex buffer and is untouched.
            const t = fr[n].t
            col.setRGB((0.1 + 0.075 * t) * g0, (0.3 + 0.16 * t) * g0, (0.13 + 0.06 * t) * g0)
                .multiplyScalar(gs.visible[0][i] ? 1 : 0.86)
        }
        cones.setColorAt(n, col)
    }
    if (cones.instanceColor) cones.instanceColor.needsUpdate = true

    // cities: rebuild when count/size/ownership changed (rolling integer sig — a
    // string per frame churned garbage; and the turn no longer rides in the sig,
    // so an untouched board stops rebuilding every city every turn)
    let cisig = 0
    for (const c of gs.cities) cisig = (cisig * 33 + c.id + c.size * 13 + (c.alive ? 7 : 0) + c.c * 3 + c.r * 29 + c.civ * 71) | 0
    if (cisig !== view._citySig) {
        view._citySig = cisig
        for (const child of [...cityGroup.children]) { disposeObj(child); cityGroup.remove(child) }
        view.cityMeshes.clear()
        for (const city of gs.cities) {
            if (!city.alive) continue
            if (!gs.explored[0][city.r * CFG.W + city.c]) continue
            const g = buildCity(city, gs.tiles[city.r * CFG.W + city.c]._h, exOrigFounder(gs, city))
            cityGroup.add(g); view.cityMeshes.set(city.id, g)
        }
    }
    // #11648: the plates keep a readable minimum at map zoom — Civ V's labels
    // never shrink to dots. index.jsx sends cam.dist/46 (1 at the default fit,
    // 2.4 at the far end of the wheel), so a plate is never smaller than the
    // size that read at the default framing.
    const lk = Math.max(1, Math.min(2.4, extra.labelK || 1))
    for (const [, cg] of view.cityMeshes) {
        const plate = cg.children.find((m) => m.userData && m.userData.nameplate)
        if (!plate) continue
        plate.scale.set(plate.userData.sx * lk, plate.userData.sy * lk, 1)
        plate.position.y = 2.55 + (cg.userData.h || 0) + (lk - 1) * 0.6 // lift as it grows, off the star
    }
    // camps: rebuild when any changes
    let capS = 0
    for (const cp of gs.camps) capS = (capS * 33 + cp.id + (cp.alive ? 7 : 0) + Math.ceil(cp.hp / 20) * 101) | 0
    if (capS !== view._campSig) {
        view._campSig = capS
        for (const child of [...campGroup.children]) { disposeObj(child); campGroup.remove(child) }
        view.campMeshes.clear()
        for (const cp of gs.camps) {
            if (!cp.alive) continue
            if (!gs.explored[0][cp.r * CFG.W + cp.c]) continue
            const g = buildCamp(cp, gs.tiles[cp.r * CFG.W + cp.c]._h)
            campGroup.add(g); view.campMeshes.set(cp.id, g)
        }
    }
    for (const [id, m] of view.campMeshes) {
        const cp = gs.camps[id]
        if (animate && m.userData.ember) m.userData.ember.material.emissiveIntensity = 1.0 + 0.6 * Math.sin(gs.tick * 0.22 + id)
        if (!cp || !cp.alive) { disposeObj(m); campGroup.remove(m); view.campMeshes.delete(id) }
    }
    for (const [, m] of view.cityMeshes) {
        if (animate && m.userData.beacon) m.userData.beacon.material.emissiveIntensity = 1.1 + 0.55 * Math.sin(gs.tick * 0.09 + m.position.x)
    }

    // Stage 4 ground layers: rebuild only when the land itself changes
    let rsig = 0, wsig = 0, xsig = 0
    for (const tl of gs.tiles) {
        const i = tl.r * CFG.W + tl.c
        const ex = gs.explored[0][i] ? 1 : 0
        rsig = (rsig * 31 + (tl.road ? ex + 1 : 0)) | 0
        wsig = (wsig * 31 + (tl.imp ? (tl.imp === 'FARM' ? 8 : 16) + ex + 1 : (tl.build ? 24 + (tl.build.left & 7) * 2 : 0))) | 0
        xsig = (xsig * 31 + (tl.res >= 0 ? (resRevealed(gs, 0, i) ? tl.res + 2 : 1) : 0)) | 0
    }
    if (rsig !== view._roadSig) { view._roadSig = rsig; for (const c of [...roadGroup.children]) { disposeObj(c); roadGroup.remove(c) }; roadGroup.add(buildRoads(gs)) }
    if (wsig !== view._workSig) { view._workSig = wsig; for (const c of [...workGroup.children]) { disposeObj(c); workGroup.remove(c) }; workGroup.add(buildWorks(gs)) }
    if (xsig !== view._resSig) { view._resSig = xsig; for (const c of [...resGroup.children]) { disposeObj(c); resGroup.remove(c) }; resGroup.add(buildResources(gs, 0)) }
    // #11679: yield badges — rebuild when the worked set, its yields, the fog or
    // the seat ownership changes. The map IS the sig's source: set, masks,
    // explored and city-ness all fold in, so nothing draws stale.
    let ysig = 0
    for (const [i, y] of workedYieldMap(gs)) {
        ysig = (ysig * 31 + i * 7 + (y.f > 0 ? 3 : 0) + (y.p > 0 ? 5 : 0) + (y.g > 0 ? 9 : 0) + (gs.explored[0][i] ? 17 : 0) + (gs.tiles[i].city >= 0 ? 23 : 0)) | 0
    }
    if (ysig !== view._yieldSig) { view._yieldSig = ysig; for (const c of [...yieldGroup.children]) { disposeObj(c); yieldGroup.remove(c) } yieldGroup.add(buildYields(gs)) }
    // the badges keep the plate law's readable minimum (#11648) — rescaled here,
    // after the rebuild, so a fresh badge never flashes at base scale. The
    // sprites live one group deep (buildYields returns a group, like every
    // other builder), so walk for them: scaling the wrapper would NaN the
    // whole pill — the clip-shot caught invisible badges the readbacks could
    // not see (#11679 art pass).
    view.yieldGroup.traverse((o) => {
        if (o.userData && o.userData.badge) o.scale.set(o.userData.sx * lk, o.userData.sy * lk, 1)
    })

    // Stage 6 landmarks: rebuild when the wonder board (or what you can see) changes
    let mwsig = 0
    for (const id of WONDER_IDS) {
        const b = gs.wonders[id]
        if (b == null) { mwsig = (mwsig * 31 + 0) | 0; continue }
        const home = gs.cities.find((c) => c.alive && c.civ === b && c.capital) || gs.cities.find((c) => c.alive && c.civ === b)
        mwsig = (mwsig * 31 + (home ? 1 + b * 3 + (gs.explored[0][home.r * CFG.W + home.c] ? 8 : 0) : 100)) | 0
    }
    if (mwsig !== view._wonderSig) {
        view._wonderSig = mwsig
        for (const c of [...wonderGroup.children]) { disposeObj(c); wonderGroup.remove(c) }
        for (const id of WONDER_IDS) {
            const b = gs.wonders[id]
            if (b == null) continue
            const home = gs.cities.find((c) => c.alive && c.civ === b && c.capital) || gs.cities.find((c) => c.alive && c.civ === b)
            if (!home || !gs.explored[0][home.r * CFG.W + home.c]) continue
            wonderGroup.add(buildWonder(id, home, gs.tiles[home.r * CFG.W + home.c]._h))
        }
    }
    for (const m of wonderGroup.children) {
        const flame = m.userData.flame
        if (animate && flame) flame.material.emissiveIntensity = 1.4 + 0.5 * Math.sin(gs.tick * 0.18)
    }

    // units: create/remove, animate position toward logical tile
    const liveIds = new Set()
    const seaSupply = new Map()   // #2065: one port horizon per flag per frame
    for (const u of gs.units) {
        if (!u.alive) continue
        const ti = u.r * CFG.W + u.c
        const visible = u.civ === 0 ? (gs.visible[0][ti] || gs.explored[0][ti]) : gs.visible[0][ti]
        liveIds.add(u.id)
        let m = view.unitMeshes.get(u.id)
        if (!m) { m = buildUnit(u); view.unitMeshes.set(u.id, m); unitGroup.add(m); const s0 = hexToWorld(u.c, u.r); view.unitAnim.set(u.id, { x: s0.x, z: s0.z }) }
        const tgt = hexToWorld(u.c, u.r)
        const a = view.unitAnim.get(u.id)
        const sp = 0.34
        a.x += (tgt.x - a.x) * sp; a.z += (tgt.z - a.z) * sp
        m.visible = !!visible
        if (visible) {
            m.position.set(a.x, gs.tiles[ti]._h, a.z)
            if (u.naval) {
                m.position.y += 0.02 + Math.sin(gs.tick * 0.12 + u.id) * 0.03
                // #2065 supply lines: the amber ring pulses while the hull sits
                // beyond the reach of every friendly port.
                // #2075: the flare is OURS — hostile hulls never wear it. Ringing
                // enemy ships read as a leak of the player's own distress signal,
                // and the original never shows a rival's supply state anyway.
                const wr = m.userData.warnRing
                if (wr) {
                    if (u.civ === 0) {
                        let sup = seaSupply.get(u.civ)
                        if (sup === undefined) { sup = suppliedSea(gs, u.civ); seaSupply.set(u.civ, sup) }
                        wr.visible = !sup.has(ti)
                        wr.material.opacity = 0.42 + 0.24 * Math.sin(gs.tick * 0.22 + u.id)
                    } else wr.visible = false
                }
            }
            m.rotation.y = gs.tick * 0.02 + u.id
            if (u.path && u.path.length) m.position.y += 0.02 + Math.abs(Math.sin(gs.tick * 0.3)) * 0.05
            const bar = m.userData.bar
            if (bar) {
                const f = Math.max(0.04, u.hp / u.maxHp)
                bar.scale.x = f
                bar.position.x = -0.25 * (1 - f)
                bar.material.color.setHex(u.hp > 60 ? 0x49d24a : u.hp > 30 ? 0xd8c23a : 0xd84a3a)
                bar.material.emissive.setHex(u.hp > 60 ? 0x1c6b1e : u.hp > 30 ? 0x6b5a10 : 0x6b1410)
            }
        }
    }
    for (const [id, m] of view.unitMeshes) if (!liveIds.has(id)) { disposeObj(m); unitGroup.remove(m); view.unitMeshes.delete(id); view.unitAnim.delete(id) }

    // selection ring + reach pool
    const sel = gs.units.find((u) => u.id === gs.selected && u.alive && u.civ === 0)
    if (sel) { view.selRing.visible = true; view.selRing.position.set(a0(view, sel).x, gs.tiles[sel.r * CFG.W + sel.c]._h + 0.02, a0(view, sel).z); view.selRing.scale.setScalar(animate ? 1 + Math.sin(gs.tick * 0.12) * 0.06 : 1) }
    else view.selRing.visible = false
    const reach = extra.reach
    let ri = 0
    if (reach && sel) {
        for (const tIdx of reach) {
            if (ri >= view.reachPool.length) break
            const c = tIdx % CFG.W, r = (tIdx - (tIdx % CFG.W)) / CFG.W
            const ring = view.reachPool[ri++]
            ring.visible = true
            ring.position.set(HEX * SQ3 * (c + 0.5 * (r & 1)), gs.tiles[tIdx]._h + 0.015, HEX * 1.5 * r)
            ring.scale.setScalar(0.9)
        }
    }
    for (let i = ri; i < view.reachPool.length; i++) view.reachPool[i].visible = false

    // combat FX: impact rings + sparks + arrows, driven by the shell
    for (const f of view.fxPool) {
        if (f.ttl <= 0) continue
        f.ttl--
        const p = f.ttl / 14
        f.ring.material.opacity = p * 0.8
        f.ring.scale.setScalar(1 + (1 - p) * 1.4)
        if (f.ttl <= 0) { f.ring.visible = false; f.sparks.forEach((s) => { s.visible = false }) }
        for (const s of f.sparks) {
            s.position.x += s.userData.vx; s.position.z += s.userData.vz
            s.position.y += 0.02 - (1 - p) * 0.05
            s.material.opacity = p
            s.rotation.y += 0.4
        }
    }
    // #2075 wreck beat: debris drifts outward and sinks, foam ring spreads slow.
    for (const w of view.wreckPool) {
        if (w.ttl <= 0) continue
        w.ttl--
        const p = w.ttl / 36
        w.ring.material.opacity = p * 0.5
        w.ring.scale.setScalar(1 + (1 - p) * 1.8)
        for (const s of w.planks) {
            s.position.x += s.userData.vx; s.position.z += s.userData.vz
            s.position.y -= 0.0035; s.rotation.y += s.userData.sp
            s.material.opacity = p
        }
        if (w.ttl <= 0) { w.ring.visible = false; w.planks.forEach((s) => { s.visible = false }) }
    }
    for (const a of view.arrowPool) {
        if (a.t >= 1) { a.mesh.visible = false; continue }
        a.t = Math.min(1, a.t + 0.16)
        const t = a.t
        a.mesh.position.set(
            a.from[0] + (a.to[0] - a.from[0]) * t,
            a.from[1] + (a.to[1] - a.from[1]) * t + Math.sin(t * Math.PI) * 0.5,
            a.from[2] + (a.to[2] - a.from[2]) * t
        )
        a.mesh.lookAt(a.to[0], a.to[1], a.to[2])
    }
}
function collectForest(view, gs) {
    const refs = []
    // #7621 gap 3: each cone carries a seeded tone mix (deep forest ↔ sunlit canopy) so the
    // two cones on a tile never read as clones; computed once at build, no per-frame cost.
    gs.tiles.forEach((tl, i) => { if (tl.forest && tl.terr >= T.GRASS && tl.terr <= T.PLAINS) { for (let n = 0; n < 2; n++) refs.push({ tl, i, t: hash2(tl.c, tl.r, i * 2 + n + 57) }) } })
    return refs
}
function a0(view, u) { return view.unitAnim.get(u.id) || hexToWorld(u.c, u.r) }
function disposeObj(o) { o.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) { (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => { for (const k of ['map', 'alphaMap']) if (x[k]) x[k].dispose(); x.dispose() }) } }) }

export { disposeObj }
