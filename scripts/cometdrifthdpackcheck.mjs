// cometdrifthdpackcheck — COMET DRIFT HD rival pack identity (#8986 item 4).
//
// Node-only. Proves the seven karts read as seven at chase distance: the
// rear glyph board BUILDS (deterministic primitives, Node-safe), its motifs
// are pairwise distinct (the motif count IS the field size, enforced against
// the real sim), it rides the kart ROOT so it survives the GLB swap, it
// intersects nothing it rides (no vertex inside the wing or the brake lamps;
// the GLB anchor clears the measured rear mass of dune_buggy.glb), the plate
// carries >= 10px at mid-pack on a CI-resolution frame, and the glyph accent
// is emissive and ghost-tagged (dusk legibility law, #8227 — a pale pastel
// alone vanishes in shade).
//
//   npm run cometdrifthdpackcheck
//   npm run cometdrifthdpackcheck -- --mutant   # motif count drops to 6 —
//                                               # two drivers share a tail;
//                                               # this run MUST go red
import { readFileSync } from 'node:fs'
import { plant, pull } from './lib/mutateguard.mjs'
import { spawnSync } from 'node:child_process'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as THREE from 'three'
import { makeGame } from '../src/games/CometDrift/sim.js'
import { buildRearArt, REAR_ART, REAR_MOTIFS, buildKart } from '../src/games/CometDriftHD/scene.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const SELF = fileURLToPath(import.meta.url)
const SCENE_SRC = resolve(HERE, '../src/games/CometDriftHD/scene.js')
const INDEX_SRC = resolve(HERE, '../src/games/CometDriftHD/index.jsx')
const MUTATE = process.argv.includes('--mutant')

let pass = 0; let fail = 0
const ok = (cond, msg) => { if (cond) { pass++; console.log(`  ok  ${msg}`) } else { fail++; console.log(`  FAIL ${msg}`) } }

// mutant: the motif count drops below the field size — variant 6 wraps to 0
// and shares a tail with variant 0. ESM caches the module, so the edited file
// is only observable to a FRESH process: mutate on disk, re-run this check in
// a child, demand it exits red, then restore.
const PAIRS = [
    ['export const REAR_MOTIFS = 7', 'export const REAR_MOTIFS = 6'],
]
if (MUTATE) {
    let src = readFileSync(SCENE_SRC, 'utf8')
    if (!PAIRS.every(([good]) => src.includes(good))) { console.error('MUTATE: load-bearing lines not found — stale code.'); process.exit(2) }
    for (const [good, bad] of PAIRS) src = src.replace(good, bad)
    plant(SCENE_SRC, src)
    console.log('  ..    mutated: two drivers share a tail — the child run MUST be red')
    let done = false
    try {
        const child = spawnSync(process.execPath, [SELF], { encoding: 'utf8' })
        done = child.status !== 0
        console.log(done ? '  ok  mutant detected: child run failed as demanded' : '  FAIL mutant escaped: child run still green')
    } finally {
        pull(SCENE_SRC)
        console.log('  ..    mutation restored')
    }
    process.exit(done ? 0 : 1)
}

// ---- source law: the board rides the ROOT, not the swappable view ----
// The nose motifs live inside buildKart's view, and the GLB swap does
// m.remove(m.userData.view) — anything mounted there dies with the primitive
// kart. The board must behave like the driver (#478 item 3).
{
    const src = readFileSync(INDEX_SRC, 'utf8')
    ok(src.includes('buildRearArt') && src.includes('REAR_ART'), 'index.jsx imports the board builder + anchors')
    ok(src.includes("const rearArt = buildRearArt(ACCENT[k.color] || '#fff', kartMeshes.length)"), 'every kart gets a board, variant = field index')
    ok(src.includes('m.add(rearArt)') && !src.includes('view.add(rearArt)'), 'the board is added to the kart root, never to the view')
    ok(src.includes('m.userData.rearArt.position.set(0, REAR_ART.glb.y, REAR_ART.glb.z)'), 'the GLB swap repositions the board to the authored tail anchor')
    const sceneSrc = readFileSync(SCENE_SRC, 'utf8')
    // the clearance law below reads these constants — pin them so they cannot
    // drift away from the wing the gate proves clearance against.
    ok(sceneSrc.includes('wing.position.set(0, 0.5, -0.52)') && sceneSrc.includes('new THREE.BoxGeometry(0.54, 0.05, 0.22)'), 'wing constants pinned (the clearance law reads them)')
    ok(src.includes('new THREE.PerspectiveCamera(64,'), 'chase cam fov pinned at 64 (the legibility law reads it)')
    ok(src.includes('const back = 4.55'), 'chase cam trail pinned at 4.55u (the legibility law reads it)')
}

// ---- motif law: seven distinct tails, deterministic, wrapping like the field ----
const sig = (g) => {
    g.updateMatrixWorld(true)
    const parts = []
    g.traverse((o) => {
        if (!o.isMesh) return
        const e = o.matrixWorld.elements.map((n) => +n.toFixed(4))
        parts.push(`${o.geometry.type}:${JSON.stringify(o.geometry.parameters)}:${e.join(',')}`)
    })
    return parts.sort().join('|')
}
{
    const field = makeGame(0).karts.length
    ok(REAR_MOTIFS === field, `the motif count IS the field size (${REAR_MOTIFS} motifs, ${field} karts)`)
    const sigs = []
    for (let v = 0; v < field; v++) sigs.push(sig(buildRearArt('#e8c84a', v)))
    let dup = 0
    for (let i = 0; i < sigs.length; i++) {
        for (let j = i + 1; j < sigs.length; j++) if (sigs[i] === sigs[j]) dup++
    }
    ok(dup === 0, `all ${field} rear glyphs are pairwise distinct (${dup} collisions)`)
    ok(sig(buildRearArt('#e8c84a', 3)) === sigs[3], 'the build is deterministic')
    ok(sig(buildRearArt('#e8c84a', field)) === sigs[0] && sig(buildRearArt('#e8c84a', -1)) === sigs[field - 1], 'the variant wraps modulo the motif count')
    // dusk law (#8227): the accent glyph must glow AND mirror in the asphalt
    // smear like the trim does — a flat pastel vanishes in shade at speed.
    const g = buildRearArt('#e8c84a', 0)
    let ghost = 0; let lit = 0
    g.traverse((o) => {
        if (!o.isMesh) return
        const m = o.material
        if (m.userData.ghost) { ghost++; const e = m.emissive; if (e.r + e.g + e.b > 0) lit++ }
    })
    ok(ghost > 0 && lit === ghost, `the glyph is emissive and ghost-tagged (${ghost} materials)`)
}

// ---- clearance, primitive kart: no board vertex may occupy the wing or a
// brake lamp. Real meshes for the lamps; the wing from the pinned constants
// (centre (0, 0.5, -0.52), size 0.54 x 0.05 x 0.22). The board tilts, so an
// AABB-vs-AABB test would lie — vertex-in-box is the physical law.
{
    const kart = buildKart(0xcccccc, '#fff', 0)
    const obstacles = kart.userData.brakes.map((b) => { b.updateMatrixWorld(true); return new THREE.Box3().setFromObject(b) })
    obstacles.push(new THREE.Box3(new THREE.Vector3(-0.27, 0.475, -0.63), new THREE.Vector3(0.27, 0.525, -0.41)))
    const EPS = 1e-6
    const inside = (pt, box) => pt.x > box.min.x + EPS && pt.x < box.max.x - EPS
        && pt.y > box.min.y + EPS && pt.y < box.max.y - EPS
        && pt.z > box.min.z + EPS && pt.z < box.max.z - EPS
    let hits = 0
    const v = new THREE.Vector3()
    for (let n = 0; n < REAR_MOTIFS; n++) {
        const g = buildRearArt('#e8c84a', n)
        g.position.set(0, REAR_ART.primitive.y, REAR_ART.primitive.z)
        g.updateMatrixWorld(true)
        g.traverse((o) => {
            if (!o.isMesh) return
            const pos = o.geometry.attributes.position
            for (let i = 0; i < pos.count; i++) {
                v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)
                for (const box of obstacles) if (inside(v, box)) { hits++; break }
            }
        })
    }
    ok(hits === 0, `no board vertex lands in the wing or a brake lamp (${hits} hits, ${REAR_MOTIFS} variants)`)
}

// ---- clearance, authored GLB: measured against dune_buggy.glb's rear mass
// (root units, x0.48): the cage/paint meshes never pass z -0.73, the chrome
// exhaust tail ends at z -0.77, the whole model tops out at y 0.74, and the
// exhaust outlets exit at y 0.221. The board must sit behind the cage mass,
// under the top line, and above the pipes.
{
    const g = buildRearArt('#e8c84a', 0)
    g.position.set(0, REAR_ART.glb.y, REAR_ART.glb.z)
    g.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(g)
    ok(box.max.z < -0.73, `board sits behind the cage/paint mass (front edge ${box.max.z.toFixed(3)} < -0.730)`)
    ok(box.max.y < 0.74, `board stays under the model's top line (${box.max.y.toFixed(3)} < 0.740)`)
    ok(box.min.y > 0.321, `board clears the exhaust outlets (bottom ${box.min.y.toFixed(3)} > 0.321)`)
    ok(REAR_ART.glb.z < -0.77, 'board anchor sits behind the chrome exhaust tail (z -0.77)')
}

// ---- legibility: the plate must CARRY at mid-pack. The chase cam trails
// 4.55u behind the player (fov 64); a rival half a pack ahead sits ~12u from
// the eye. On the CI-lite frame (426px tall) the plate must project >= 10px
// and the thinnest glyph stroke (0.045u) must resolve at >= 1px.
{
    const g = buildRearArt('#e8c84a', 0)
    g.updateMatrixWorld(true)
    const w = new THREE.Box3().setFromObject(g).max.x * 2
    const px = (H, d) => H * w / (2 * d * Math.tan(32 * Math.PI / 180))
    const mid = px(426, 12)
    ok(mid >= 10, `the plate carries ${mid.toFixed(1)}px at 12u on a 426px frame (>= 10)`)
    ok(mid * (0.045 / w) >= 1, `glyph strokes resolve (${(mid * (0.045 / w)).toFixed(2)}px >= 1)`)
}

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)