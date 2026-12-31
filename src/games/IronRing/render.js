// IRON RING renderer (#1095) — MODERN bar: low-poly 3D fighters that fight on
// a 2D plane, SSIV-style: side camera that tracks the midpoint and zooms with
// the spacing, procedural stages with live crowds, neon and flags, shadow
// blobs, hit sparks. Pixel-free: renders at screen resolution, smoothing on.
// Everything here is presentation — the sim numbers come from the engine and
// nothing in this file feeds back into it.

import * as THREE from 'three'
import { WALL } from '../../engine/fighting.js'

const BOX = new THREE.BoxGeometry(1, 1, 1)
const SPHERE = new THREE.SphereGeometry(0.5, 10, 8)
const PLANE = new THREE.PlaneGeometry(1, 1)
// #9080: impact burst for `spark()` — a small hot core plus radial shard
// streaks, both additive so a hit reads as light, not a solid ball parked on
// the fighter. SHARD is anchored at its inner end (translated +0.5 in y) so
// the streaks fly outward from the impact point instead of straddling it.
const SHARD = new THREE.PlaneGeometry(0.14, 1).translate(0, 0.5, 0)
const CORE = new THREE.IcosahedronGeometry(0.5, 0)

function mat(color, opts = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.75, metalness: opts.metal ?? 0.05, emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.ei ?? 1, flatShading: true, transparent: !!opts.transparent, opacity: opts.opacity ?? 1 })
}

// #5382: one shared cloth/skin texture — weave grain plus a vertical AO ramp
// (top lit, bottom shaded) so every rig face reads as material with volume
// instead of a flat vinyl slab. Generated in code, never an asset.
// #8082: the old 64×64 weave (2–3px stripes, alpha up to .09) magnified at
// fight scale into thick flat bands that read as a render artifact, not
// fabric. Now 256×256 with a fine low-contrast crosshatch (warp + weft +
// slubs) so the grain stays cloth-scale, and a smoother, shallower AO ramp.
let FABRIC = null
function fabricTexture() {
    if (FABRIC) return FABRIC
    const S = 256
    const cv = document.createElement('canvas')
    cv.width = cv.height = S
    const g = cv.getContext('2d')
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, S, S)
    // fine crosshatch: weft (horizontal) and warp (vertical) threads, very low
    // contrast — a woven grid, not scanlines
    for (let y = 0; y < S; y += 3) { g.fillStyle = `rgba(0,0,0,${y % 6 ? 0.026 : 0.04})`; g.fillRect(0, y, S, 1) }
    for (let x = 0; x < S; x += 3) { g.fillStyle = 'rgba(0,0,0,0.026)'; g.fillRect(x, 0, 1, S) }
    let s = 7
    const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
    // slubs: short thread irregularities that break the grid's perfect rhythm
    // so it reads as hand-woven cloth rather than a monitor pattern
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(0,0,0,${0.025 + rnd() * 0.035})`; g.fillRect((rnd() * S) | 0, (rnd() * S) | 0, 1 + ((rnd() * 3) | 0), 1) }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${0.018 + rnd() * 0.028})`; g.fillRect((rnd() * S) | 0, (rnd() * S) | 0, 1, 1) }
    // AO ramp: shallower and smoother — no flat shaded slab at the bottom
    const grad = g.createLinearGradient(0, 0, 0, S)
    grad.addColorStop(0, 'rgba(255,255,255,0)')
    grad.addColorStop(0.5, 'rgba(0,0,0,0.03)')
    grad.addColorStop(0.78, 'rgba(0,0,0,0.09)')
    grad.addColorStop(1, 'rgba(0,0,0,0.19)')
    g.fillStyle = grad
    g.fillRect(0, 0, S, S)
    FABRIC = new THREE.CanvasTexture(cv)
    FABRIC.wrapS = FABRIC.wrapT = THREE.RepeatWrapping
    FABRIC.colorSpace = THREE.SRGBColorSpace
    return FABRIC
}

function box(w, h, d, mtl) {
    const mesh = new THREE.Mesh(BOX, mtl)
    mesh.scale.set(w, h, d)
    return mesh
}

// ---- fighter rig --------------------------------------------------------------------
export function buildFighter(def) {
    const c = def.color, b = def.build
    // #5382: materials differentiate — skin takes a soft sheen, gi/pants read
    // as matte cloth, gear (belt/fists/feet) as worn leather-metal.
    const skin = mat(c.skin, { rough: 0.55 }), top = mat(c.top, { rough: 0.92 }), pants = mat(c.pants, { rough: 0.92 }), hair = mat(c.hair, { rough: 0.65 }), accent = mat(c.accent, { rough: 0.3, metal: 0.25 })
    for (const m of [skin, top, pants, hair]) m.map = fabricTexture()
    const root = new THREE.Group()
    const body = new THREE.Group()
    root.add(body)
    const H = b.h, B = b.bulk

    const hips = new THREE.Group(); hips.position.y = 0.92 * H; body.add(hips)
    const pelvis = box(0.46 * B, 0.26 * H, 0.3 * B, pants); pelvis.position.y = 0.02; hips.add(pelvis)
    const torso = new THREE.Group(); torso.position.y = 0.14 * H; hips.add(torso)
    const chest = box(0.5 * B, 0.6 * H, 0.32 * B, top); chest.position.y = 0.3 * H; torso.add(chest)
    const belt = box(0.52 * B, 0.09 * H, 0.34 * B, accent); belt.position.y = 0.02; torso.add(belt)
    const neck = box(0.14, 0.1, 0.14, skin); neck.position.y = 0.62 * H; torso.add(neck)
    const head = new THREE.Group(); head.position.y = 0.66 * H; torso.add(head)
    const skull = box(0.3, 0.3, 0.3, skin); skull.position.y = 0.16; head.add(skull)
    const nose = box(0.06, 0.05, 0.06, skin); nose.position.set(0, 0.15, 0.16); head.add(nose)
    // #6342: the face — the medium-shot camera makes the head the read, and a
    // bare skin box reads as a greybox doll. Brow ridge (glare-angled, hair
    // colour), eyes (sclera + pupil dot), mouth line (shaded skin). Boxes on
    // the +Z front like the nose; generated in code, per-fighter via palette.
    const browMtl = hair, mouthMtl = mat(new THREE.Color(c.skin).multiplyScalar(0.5).getHex(), { rough: 0.6 })
    const scleraMtl = mat(0xf4efe6, { rough: 0.35 }), pupilMtl = mat(0x18120c, { rough: 0.3 })
    const browR = at(0.075, 0.21, 0.155, 0.09, 0.022, 0.02, browMtl); browR.rotation.z = 0.18; head.add(browR)
    const browL = at(-0.075, 0.21, 0.155, 0.09, 0.022, 0.02, browMtl); browL.rotation.z = -0.18; head.add(browL)
    head.add(at(0.07, 0.175, 0.152, 0.055, 0.05, 0.02, scleraMtl))
    head.add(at(-0.07, 0.175, 0.152, 0.055, 0.05, 0.02, scleraMtl))
    head.add(at(0.07, 0.173, 0.166, 0.022, 0.028, 0.02, pupilMtl))
    head.add(at(-0.07, 0.173, 0.166, 0.022, 0.028, 0.02, pupilMtl))
    head.add(at(0, 0.075, 0.152, 0.07, 0.02, 0.02, mouthMtl))
    const hairGroup = new THREE.Group(); head.add(hairGroup)
    if (b.hair === 'headband') {
        hairGroup.add(at(0, 0.26, 0, 0.34, 0.07, 0.34, accent))
        hairGroup.add(at(-0.12, 0.22, -0.16, 0.05, 0.05, 0.3, accent))
    } else if (b.hair === 'mohawk') {
        hairGroup.add(at(0, 0.36, 0, 0.06, 0.16, 0.34, hair))
    } else if (b.hair === 'ponytail') {
        hairGroup.add(at(0, 0.31, -0.02, 0.32, 0.12, 0.34, hair))
        const tail = at(0, 0.16, -0.26, 0.09, 0.34, 0.09, hair); tail.rotation.x = 0.5; hairGroup.add(tail)
    } else if (b.hair === 'bun') {
        hairGroup.add(at(0, 0.31, -0.02, 0.31, 0.11, 0.33, hair))
        hairGroup.add(at(0, 0.36, -0.18, 0.14, 0.14, 0.14, hair))
    } else if (b.hair === 'braid') {
        hairGroup.add(at(0, 0.31, -0.02, 0.31, 0.11, 0.33, hair))
        hairGroup.add(at(0, 0.02, -0.2, 0.08, 0.42, 0.08, hair))
    } else if (b.hair === 'cap') {
        hairGroup.add(at(0, 0.32, 0, 0.34, 0.12, 0.34, hair))
        hairGroup.add(at(0, 0.28, 0.2, 0.3, 0.05, 0.16, hair))
    } else {
        hairGroup.add(at(0, 0.29, -0.03, 0.31, 0.07, 0.3, hair))
    }

    function at(x, y, z, w, h, d, mtl) { const m = box(w, h, d, mtl); m.position.set(x, y, z); return m }

    const armRig = (side) => {
        const sh = new THREE.Group(); sh.position.set(0.3 * B * side, 0.52 * H, 0); torso.add(sh)
        const upper = box(0.15 * B, 0.34 * H, 0.15 * B, top); upper.position.y = -0.17 * H; sh.add(upper)
        const el = new THREE.Group(); el.position.y = -0.34 * H; sh.add(el)
        const fore = box(0.13 * B, 0.3 * H, 0.13 * B, skin); fore.position.y = -0.15 * H; el.add(fore)
        const fist = box(0.16 * B, 0.16 * B, 0.16 * B, accent); fist.position.y = -0.32 * H; el.add(fist)
        return { sh, el }
    }
    const legRig = (side) => {
        const hip = new THREE.Group(); hip.position.set(0.15 * B * side, -0.04 * H, 0); hips.add(hip)
        const thigh = box(0.19 * B, 0.42 * H, 0.2 * B, pants); thigh.position.y = -0.21 * H; hip.add(thigh)
        const kn = new THREE.Group(); kn.position.y = -0.42 * H; hip.add(kn)
        const shin = box(0.16 * B, 0.4 * H, 0.17 * B, pants); shin.position.y = -0.2 * H; kn.add(shin)
        const foot = box(0.18 * B, 0.1, 0.34, accent); foot.position.set(0, -0.42 * H, 0.08); kn.add(foot)
        return { hip, kn }
    }
    const armR = armRig(1), armL = armRig(-1)
    const legR = legRig(1), legL = legRig(-1)

    const shadow = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }))
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; shadow.scale.set(0.9 * B, 1.4, 1)

    const scale = 1.75
    body.scale.setScalar(scale)
    root.scale.setScalar(1)

    return { root, body, shadow, head, torso, hips, armR, armL, legR, legL, hairGroup, def, scale }
}

const lerp = (a, b, t) => a + (b - a) * t

function attackProgress(f) {
    const mv = f.def && f.def.moves ? f.def.moves[f.move] : null
    if (!mv) return { p: 0, ph: 'idle' }
    if (f.phase === 'startup') return { p: (f.sf / Math.max(1, mv.startup)) * 0.4, ph: 'wind' }
    if (f.phase === 'active') return { p: 1, ph: 'hit' }
    return { p: 1 - Math.min(1, f.sf / Math.max(1, mv.recovery)), ph: 'back' }
}

export function poseFighter(rig, f, tSec) {
    const t = rig
    const q = {
        hipY: 0, lean: 0, headX: 0, rz: 0,
        arms: [{ sh: 0.15, el: -0.7, sz: 0.12 }, { sh: 0.15, el: -0.7, sz: -0.12 }],
        legs: [{ hip: 0, kn: 0 }, { hip: 0, kn: 0 }],
    }
    const breathe = Math.sin(tSec * 2.6) * 0.02
    const st = f.st
    const mv = f.def.moves[f.move]
    if (st === 'idle') {
        q.hipY = breathe
        q.arms = [{ sh: -1.15, el: -1.5, sz: 0.25 }, { sh: -1.0, el: -1.7, sz: -0.2 }]
        q.legs = [{ hip: 0.05, kn: -0.1 }, { hip: -0.05, kn: -0.08 }]
    } else if (st === 'crouch') {
        q.hipY = -0.32
        q.lean = 0.25
        q.arms = [{ sh: -1.2, el: -1.6, sz: 0.2 }, { sh: -1.05, el: -1.8, sz: -0.2 }]
        q.legs = [{ hip: 0.9, kn: -1.7 }, { hip: -0.7, kn: -1.5 }]
    } else if (st === 'jump' || (st === 'attack' && f.y > 0 && mv && mv.overhead)) {
        q.hipY = 0
        q.arms = [{ sh: -1.6, el: -1.1, sz: 0.3 }, { sh: -1.5, el: -1.2, sz: -0.3 }]
        q.legs = [{ hip: 0.8, kn: -1.5 }, { hip: 0.4, kn: -0.9 }]
    } else if (st === 'attack' && mv) {
        const { p, ph } = attackProgress(f)
        const key = f.move
        if (key === 'qcf' || key === 'qcfx' || key === 'qcf_S') {
            q.lean = 0.2
            q.arms = [{ sh: -1.55 * p - 0.4, el: -0.15, sz: 0.1 }, { sh: -1.5 * p - 0.4, el: -0.2, sz: -0.1 }]
        } else if (key === 'dp' || key === 'dpx' || key === 'dp_S') {
            q.lean = -0.15
            q.arms = [{ sh: -2.6 * p, el: -0.2, sz: 0.1 }, { sh: -0.6, el: -1.4, sz: -0.2 }]
            q.legs = [{ hip: 0.2, kn: -0.3 }, { hip: -0.3, kn: -0.5 }]
        } else if (key === 'rdp' || key === 'rdpx' || key === 'rdp_S') {
            q.lean = 0.1
            q.arms = [{ sh: -2.5 * p, el: -0.2, sz: 0.15 }, { sh: -0.7, el: -1.5, sz: -0.15 }]
        } else if (key === 'charge' || key === 'chargex' || key === 'charge_S') {
            q.lean = 0.3
            q.rz = 0.18
            q.arms = [{ sh: -1.4, el: -0.3, sz: 0.5 }, { sh: -0.8, el: -1.4, sz: -0.3 }]
        } else if (mv.type === 'throw') {
            q.arms = ph === 'wind'
                ? [{ sh: -2.4, el: -0.4, sz: 0.3 }, { sh: -2.3, el: -0.4, sz: -0.3 }]
                : [{ sh: -1.35, el: -0.1, sz: 0.18 }, { sh: -1.3, el: -0.1, sz: -0.18 }]
        } else if (mv.overhead) {
            q.hipY = -0.1
            q.legs = [{ hip: 1.4, kn: -0.4 }, { hip: 0.6, kn: -1.2 }]
            q.arms = [{ sh: -1.2, el: -0.8, sz: 0.2 }, { sh: -1.4, el: -0.9, sz: -0.2 }]
        } else if (mv.type === 'punch') {
            const strong = mv.dmg >= 9
            const back = ph === 'wind'
            q.lean = back ? -0.12 : 0.18
            q.arms = back
                ? [{ sh: 0.6, el: -1.9, sz: 0.3 }, { sh: -1.1, el: -1.6, sz: -0.2 }]
                : [{ sh: -1.5 * p - (strong ? 0 : 0.1), el: strong ? -0.05 : -0.5, sz: 0.06 }, { sh: -0.8, el: -1.9, sz: -0.25 }]
        } else {
            const high = mv.box[1] > 0.9
            const low = !!mv.low
            q.hipY = low ? -0.28 : 0
            q.lean = low ? 0.3 : -0.08
            q.legs = low
                ? [{ hip: 1.3 * p, kn: -0.15 }, { hip: 0.85, kn: -1.7 }]
                : high
                    ? [{ hip: -1.5 * p, kn: -0.1 }, { hip: 0.25, kn: -0.6 }]
                    : [{ hip: 1.25 * p, kn: -0.25 }, { hip: 0.2, kn: -0.5 }]
            q.arms = [{ sh: -0.9, el: -1.4, sz: 0.3 }, { sh: -1.2, el: -1.2, sz: -0.3 }]
        }
    } else if (st === 'blockstun') {
        q.lean = 0.12
        if (f.crouchBlock) { q.hipY = -0.3; q.legs = [{ hip: 0.9, kn: -1.7 }, { hip: -0.7, kn: -1.5 }] }
        q.arms = [{ sh: -1.9, el: -1.9, sz: 0.15 }, { sh: -1.75, el: -2.0, sz: -0.15 }]
    } else if (st === 'hitstun' || st === 'hitair') {
        q.lean = -0.35
        q.headX = -0.4
        q.arms = [{ sh: 0.5, el: -0.4, sz: 0.7 }, { sh: 0.3, el: -0.5, sz: -0.7 }]
        q.legs = [{ hip: -0.3, kn: -0.4 }, { hip: 0.3, kn: -0.6 }]
    } else if (st === 'down') {
        q.rz = Math.PI / 2 * (f.side === 0 ? 1 : -1)
        q.hipY = -0.5
        q.arms = [{ sh: 0.4, el: -0.2, sz: 0.9 }, { sh: 0.2, el: -0.3, sz: -0.9 }]
    } else if (st === 'getup') {
        q.rz = Math.PI / 2 * (f.side === 0 ? 1 : -1) * Math.max(0, 1 - f.sf / 22)
        q.hipY = -0.3 * Math.max(0, 1 - f.sf / 22)
        q.lean = 0.4
        q.arms = [{ sh: -0.6, el: -1.2, sz: 0.3 }, { sh: -0.4, el: -1.3, sz: -0.3 }]
    } else if (st === 'win') {
        q.hipY = Math.abs(Math.sin(tSec * 5)) * 0.08
        q.arms = [{ sh: -2.9, el: -0.1, sz: 0.2 }, { sh: -0.8, el: -1.6, sz: -0.25 }]
    } else if (st === 'walk') {
        q.arms = [{ sh: -0.7, el: -1.2, sz: 0.2 }, { sh: -0.9, el: -1.2, sz: -0.2 }]
        q.legs = [{ hip: Math.sin(tSec * 9) * 0.5, kn: -Math.max(0, -Math.sin(tSec * 9)) * 0.7 }, { hip: -Math.sin(tSec * 9) * 0.5, kn: -Math.max(0, Math.sin(tSec * 9)) * 0.7 }]
    }
    if ((st === 'idle' || st === 'crouch') && Math.abs(f.vx) > 0.02) {
        q.arms = [{ sh: -0.7 + Math.sin(tSec * 9) * 0.3, el: -1.2, sz: 0.2 }, { sh: -0.9 - Math.sin(tSec * 9) * 0.3, el: -1.2, sz: -0.2 }]
        q.legs = [{ hip: Math.sin(tSec * 9) * 0.55, kn: -Math.max(0, -Math.sin(tSec * 9)) * 0.8 }, { hip: -Math.sin(tSec * 9) * 0.55, kn: -Math.max(0, Math.sin(tSec * 9)) * 0.8 }]
    }

    const k = st === 'attack' && f.phase !== 'back' ? 0.55 : 0.3
    const cur = rig.cur || (rig.cur = { hipY: 0, lean: 0, headX: 0, rz: 0, a: [{ sh: 0.15, el: -0.7, sz: 0 }, { sh: 0.15, el: -0.7, sz: 0 }], l: [{ hip: 0, kn: 0 }, { hip: 0, kn: 0 }] })
    cur.hipY = lerp(cur.hipY, q.hipY, k); cur.lean = lerp(cur.lean, q.lean, k)
    cur.headX = lerp(cur.headX, q.headX, k); cur.rz = lerp(cur.rz, q.rz, st === 'down' ? 0.5 : k)
    for (let i = 0; i < 2; i++) {
        cur.a[i].sh = lerp(cur.a[i].sh, q.arms[i].sh, k); cur.a[i].el = lerp(cur.a[i].el, q.arms[i].el, k); cur.a[i].sz = lerp(cur.a[i].sz, q.arms[i].sz, k)
        cur.l[i].hip = lerp(cur.l[i].hip, q.legs[i].hip, k); cur.l[i].kn = lerp(cur.l[i].kn, q.legs[i].kn, k)
    }
    t.hips.position.y = (0.92 * defH(rig)) + cur.hipY
    t.torso.rotation.x = cur.lean
    t.head.rotation.x = cur.headX
    t.body.rotation.z = cur.rz
    t.armR.sh.rotation.set(cur.a[0].sh, 0, cur.a[0].sz)
    t.armL.sh.rotation.set(cur.a[1].sh, 0, cur.a[1].sz)
    t.armR.el.rotation.x = cur.a[0].el
    t.armL.el.rotation.x = cur.a[1].el
    t.legR.hip.rotation.x = cur.l[0].hip
    t.legL.hip.rotation.x = cur.l[1].hip
    t.legR.kn.rotation.x = cur.l[0].kn
    t.legL.kn.rotation.x = cur.l[1].kn
}

function defH(rig) { return rig.def.build.h }

// ---- stage ------------------------------------------------------------------------
// #11414: the ground used to be one graph-paper tile for every stage — a
// regular 32px line grid plus sparse 2px dark blobs that magnified at fight
// scale into dirt holes on cardboard (same artifact class as #8082's
// magnified weave). Now each stage draws its own floor material in code —
// dojo planks, docklands concrete, skybridge steel deck — with fine
// low-contrast grain and seams in the stage's groundLine colour.
// Deterministic hash noise, render-only: the sim never reads this texture.
function groundTexture(stage) {
    const S = 512
    const cv = document.createElement('canvas'); cv.width = S; cv.height = S
    const g = cv.getContext('2d')
    const h = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
    g.fillStyle = stage.ground; g.fillRect(0, 0, S, S)
    const seam = stage.groundLine || '#000000'
    const style = stage.style || 'concrete'
    if (style === 'wood') {
        const P = 8, ph = S / P
        for (let p = 0; p < P; p++) {
            const t = h(p * 7 + 1) - 0.5
            g.fillStyle = t > 0 ? `rgba(255,236,200,${t * 0.16})` : `rgba(0,0,0,${-t * 0.18})`
            g.fillRect(0, p * ph, S, ph)
            g.lineWidth = 1
            for (let k = 0; k < 14; k++) {
                const y = p * ph + 4 + h(p * 97 + k * 13) * (ph - 8)
                g.strokeStyle = `rgba(0,0,0,${0.05 + h(k * 31 + p * 5) * 0.06})`
                g.beginPath(); g.moveTo(0, y)
                for (let x = 64; x <= S; x += 64) g.lineTo(x, y + (h(p * 131 + k * 17 + x) - 0.5) * 3)
                g.stroke()
            }
            g.fillStyle = seam; g.globalAlpha = 0.8
            g.fillRect(Math.floor(h(p * 53 + 9) * (S - 4)), p * ph, 2, ph)
            g.fillRect(0, p * ph, S, 2)
            g.globalAlpha = 1
        }
    } else if (style === 'steel') {
        for (let py = 0; py < 2; py++) for (let px = 0; px < 2; px++) {
            const t = h(px * 11 + py * 3 + 2) - 0.5
            g.fillStyle = t > 0 ? `rgba(255,255,255,${t * 0.1})` : `rgba(0,0,0,${-t * 0.12})`
            g.fillRect(px * S / 2, py * S / 2, S / 2, S / 2)
        }
        g.fillStyle = 'rgba(255,255,255,0.05)'
        for (let y = 8; y < S; y += 14) for (let x = ((y / 14) % 2) * 8; x < S; x += 16) g.fillRect(x, y, 7, 2)
        g.strokeStyle = seam; g.lineWidth = 3
        g.strokeRect(1.5, 1.5, S - 3, S - 3)
        g.beginPath(); g.moveTo(S / 2, 0); g.lineTo(S / 2, S); g.moveTo(0, S / 2); g.lineTo(S, S / 2); g.stroke()
        g.fillStyle = 'rgba(255,255,255,0.14)'
        for (let i = 0; i < 8; i++) {
            const x = i * S / 8 + S / 16
            for (const y of [8, S / 2 - 6, S / 2 + 6, S - 8]) { g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill() }
        }
    } else {
        // #12758: magnification-proof concrete — at fight scale the old 2px
        // seams and 1–3px specks vanished and the floor read as a dead tan
        // void. The wear now lives at stage scale: 3×3 slab tonal shifts,
        // wide worn expansion joints with chipped shoulders, big oil stains
        // and drag-scuff arcs. Deterministic hash noise, render-only like
        // #11414; the sim never reads this texture.
        const N = 3, cell = S / N
        for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
            const t = h(px * 19 + py * 7 + 5) - 0.5
            g.fillStyle = t > 0 ? `rgba(255,244,214,${t * 0.13})` : `rgba(0,0,0,${-t * 0.15})`
            g.fillRect(px * cell, py * cell, cell, cell)
        }
        // joints at the thirds; the 0-edge wraps with the neighbouring tile,
        // so only 0 / ⅓ / ⅔ are drawn (never both edges — that would double).
        for (const j of [S / 3, 2 * S / 3]) {
            g.strokeStyle = 'rgba(0,0,0,0.09)'; g.lineWidth = 8
            g.beginPath(); g.moveTo(j, 0); g.lineTo(j, S); g.stroke()
            g.beginPath(); g.moveTo(0, j); g.lineTo(S, j); g.stroke()
            g.strokeStyle = seam; g.globalAlpha = 0.8; g.lineWidth = 3.5
            g.beginPath(); g.moveTo(j, 0); g.lineTo(j, S); g.stroke()
            g.beginPath(); g.moveTo(0, j); g.lineTo(S, j); g.stroke()
            g.globalAlpha = 1
            g.strokeStyle = 'rgba(255,255,255,0.09)'; g.lineWidth = 1.5
            g.beginPath(); g.moveTo(j + 2.5, 0); g.lineTo(j + 2.5, S); g.stroke()
            g.beginPath(); g.moveTo(0, j + 2.5); g.lineTo(S, j + 2.5); g.stroke()
        }
        // chipped aggregate along the joint lines
        for (let i = 0; i < 72; i++) {
            const vert = h(i * 41) > 0.5
            const along = h(i * 47) * S
            const off = (h(i * 53) - 0.5) * 16
            const x = vert ? Math.floor(h(i * 59) * 3) * (S / 3) + off : along
            const y = vert ? along : Math.floor(h(i * 59) * 3) * (S / 3) + off
            const s = 1.5 + h(i * 61) * 3
            g.fillStyle = h(i * 67) > 0.5 ? 'rgba(255,255,255,0.11)' : 'rgba(0,0,0,0.13)'
            g.fillRect(x, y, s, s * 0.75)
        }
        // big oil stains — stage scale, not texture scale
        for (let i = 0; i < 4; i++) {
            g.fillStyle = `rgba(10,8,6,${0.09 + h(i * 17) * 0.08})`
            g.beginPath()
            g.ellipse(h(i * 23) * S, h(i * 29) * S, 34 + h(i * 31) * 44, 20 + h(i * 37) * 28, h(i) * 3, 0, 7)
            g.fill()
        }
        // drag-scuff arcs (crescents, like feet dragged across the slab)
        for (let i = 0; i < 6; i++) {
            const cx = h(i * 71 + 2) * S, cy = h(i * 73 + 3) * S
            const r = 24 + h(i * 79) * 46
            const a0 = h(i * 83) * 6.28
            g.strokeStyle = `rgba(0,0,0,${0.05 + h(i * 89) * 0.06})`
            g.lineWidth = 2.5 + h(i * 97) * 4
            g.beginPath(); g.arc(cx, cy, r, a0, a0 + 0.8 + h(i * 101) * 0.9); g.stroke()
        }
        // fine grain kept for close range, thinned so the big marks carry
        for (let i = 0; i < 380; i++) {
            const s = 1 + h(i * 7 + 3) * 2
            g.fillStyle = h(i) > 0.5 ? `rgba(255,255,255,${0.02 + h(i * 11) * 0.03})` : `rgba(0,0,0,${0.03 + h(i * 13) * 0.04})`
            g.fillRect(h(i * 3 + 1) * S, h(i * 5 + 2) * S, s, s)
        }
    }
    const tex = new THREE.CanvasTexture(cv)
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(style === 'steel' ? 5 : 4, style === 'steel' ? 3 : 2.4)
    tex.anisotropy = 8
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
}

function poolTexture() {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128
    const g = cv.getContext('2d')
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62)
    grad.addColorStop(0, 'rgba(255,238,196,0.5)')
    grad.addColorStop(0.4, 'rgba(255,238,196,0.18)')
    grad.addColorStop(1, 'rgba(255,238,196,0)')
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128)
    const tex = new THREE.CanvasTexture(cv)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
}

// #5388 gap 2: the crowd is people, not tiles. Every spectator is a shaded
// body — torso, head, arms — standing on its own tier of dark concrete stands,
// and each row hazes toward the stage wall with its own emissive falloff so the
// bank reads with depth instead of floating. Pure THREE, no canvas: the check
// imports this in plain Node (ironringcheck part A).
const SKINS = [0xe2b489, 0xc08a5e, 0x96603c, 0x6f4527, 0xf1cba4, 0xa9744a]
const ROW_EI = [0.05, 0.03, 0.02]
export function buildCrowd(parent, stage) {
    const crowd = []
    const stands = []
    const cols = stage.crowdColors
    const wall = new THREE.Color(stage.wall)
    for (let row = 0; row < 3; row++) {
        const foot = 1.15 + row * 0.75      // tier top = the spectator's feet
        const z = -10.5 + row * 0.5         // the bank rises away from the ring:
                                            // low row nearest, high row farthest,
                                            // so no riser hides the row behind it
        const depth = 0.3 + row * 0.17      // rows recede into the wall haze
        const ei = ROW_EI[row]
        const step = box(26.6, foot, 0.5, mat(new THREE.Color(0x232329).lerp(wall, 0.18 + row * 0.06), { rough: 0.95 }))
        step.position.set(0, foot / 2, z)
        parent.add(step); stands.push(step)
        // #8100: the band reads as depth, not confetti — fewer heads per row,
        // broken spacing with empty seats, size jitter, and every spectator
        // hazed further into the wall so the fighters keep the brightest edge
        // in frame. Still people (torso/head/arms, bobbing), not tiles.
        for (let i = 0; i < 16; i++) {
            const h1 = ((i * 73 + row * 31) % 23) / 23
            const h2 = ((i * 41 + row * 17) % 19) / 19
            if (h1 < 0.16) continue                       // empty seat: break the comb
            const shirt = new THREE.Color(cols[(i * 7 + row * 3) % cols.length]).multiplyScalar(0.72).lerp(wall, depth)
            const skin = new THREE.Color(SKINS[(i * 5 + row * 2) % SKINS.length]).lerp(wall, depth * 0.8)
            const g = new THREE.Group()
            g.position.set(-11.4 + i * 1.52 + (h2 - 0.5) * 0.7 + (row % 2) * 0.5, foot, z)
            g.scale.setScalar(0.9 + h2 * 0.2)
            const torso = box(0.42, 0.62, 0.28, mat(shirt, { rough: 0.85, emissive: shirt, ei }))
            torso.position.y = 0.31
            const head = new THREE.Mesh(SPHERE, mat(skin, { rough: 0.6 }))
            head.scale.setScalar(0.34); head.position.y = 0.78
            g.add(torso); g.add(head)
            for (const side of [-1, 1]) {
                if (side === 1 && (i + row) % 4 === 0) {
                    // one arm up, waving: a pivot the sync swings
                    const piv = new THREE.Group()
                    piv.position.set(0.26, 0.6, 0)
                    const arm = box(0.09, 0.5, 0.09, mat(skin, { rough: 0.6 }))
                    arm.position.y = 0.25
                    piv.add(arm); piv.rotation.z = -0.5
                    g.add(piv); g.userData.arm = piv
                } else {
                    const arm = box(0.09, 0.46, 0.09, mat(skin, { rough: 0.6 }))
                    arm.position.set(side * 0.26, 0.4, 0)
                    g.add(arm)
                }
            }
            g.userData.ph = i * 1.7 + row
            g.userData.baseY = foot
            parent.add(g); crowd.push(g)
        }
    }
    return { crowd, stands }
}

export function buildStage(scene, stage) {
    const grp = new THREE.Group()
    scene.add(grp)
    // stage-tinted fog, so the wall edge reads instead of a black void
    const fogC = new THREE.Color(stage.wall).lerp(new THREE.Color(0x060610), 0.5)
    scene.fog = new THREE.Fog(fogC, 15, 46)

    const steel = stage.style === 'steel'
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(46, 26), new THREE.MeshStandardMaterial({ map: groundTexture(stage), roughness: steel ? 0.5 : 0.85, metalness: steel ? 0.45 : 0.05 }))
    floor.rotation.x = -Math.PI / 2; floor.position.z = -4
    grp.add(floor)

    const ring = new THREE.Mesh(new THREE.RingGeometry(8.6, 9.1, 48), mat(new THREE.Color(stage.accent).multiplyScalar(0.5), { emissive: stage.accent, ei: 0.35, rough: 0.6 }))
    // #5739 art pass: the ring is the deck's own paint under the floodlights,
    // not a neon sticker. #5382 held its hue out of the ACES rolloff so the
    // boundary stayed hot; at ei 1.15 un-tonemapped it instead read as a flat
    // glow ribbon slicing the frame. Pigment at half value inside the scene's
    // tone curve, ei 0.35 of the accent hue: the band takes the deck's
    // highlight range and stays readable as the boundary without out-shouting
    // the fighters.
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.018
    grp.add(ring)

    const wall = new THREE.Mesh(new THREE.PlaneGeometry(46, 14), mat(stage.wall, { rough: 0.92 }))
    wall.position.set(0, 7, -13)
    grp.add(wall)

    const { crowd } = buildCrowd(grp, stage)
    const banners = []
    for (let i = 0; i < 5; i++) {
        const bnr = box(2.6, 1.6, 0.06, mat(stage.banner, { rough: 0.6, emissive: stage.banner, ei: 0.3 }))
        bnr.position.set(-10 + i * 5, 6.4, -12.6)
        grp.add(bnr); banners.push(bnr)
        const pole = box(0.12, 3.4, 0.12, mat(0x2a2a30))
        pole.position.set(-10 + i * 5, 5.2, -12.6)
        grp.add(pole)
    }
    const neon = []
    stage.neon.forEach((n, i) => {
        const m = box(n.w || 2.2, n.h || 0.7, 0.16, mat(n.c, { emissive: n.c, ei: 2.2, rough: 0.3 }))
        m.position.set(n.x, n.y, -12.2)
        grp.add(m); neon.push({ mesh: m, ph: i * 2.1 })
        // additive halo behind the strip so neon reads as light, not a sticker
        const haloN = new THREE.Mesh(new THREE.PlaneGeometry((n.w || 2.2) + 1.6, (n.h || 0.7) + 1.2), new THREE.MeshBasicMaterial({ color: n.c, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }))
        haloN.position.set(n.x, n.y, -12.65)
        grp.add(haloN); neon.push({ mesh: haloN, ph: i * 2.1, glow: true })
    })
    const lamps = [-7, 7].map((x) => {
        const pole = box(0.18, 5.4, 0.18, mat(0x1d1d22)); pole.position.set(x, 2.7, -8)
        const bulb = new THREE.Mesh(SPHERE, mat(0xfff2c0, { emissive: 0xffdf80, ei: 2.6 }))
        bulb.scale.setScalar(0.5); bulb.position.set(x, 5.5, -8)
        grp.add(pole); grp.add(bulb)
        const light = new THREE.PointLight(0xffe9b8, 46, 34, 1.6); light.position.set(x, 5.4, -6.5)
        grp.add(light)
        return bulb
    })
    // soft warm pools on the wall under the floodlamps (in-frame band)
    for (const x of [-7, 7]) {
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(11, 7), new THREE.MeshBasicMaterial({ map: poolTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
        pool.position.set(x, 3.2, -12.8)
        grp.add(pool)
    }

    const midAnim = buildMidground(grp, stage)
    return { grp, crowd, banners, neon, lamps, midAnim }
}

// #1761 item 3: per-stage midground. Each port of call carries its own
// silhouettes — docklands (crane + containers), dojo (torii + lanterns + moon),
// skybridge (skyline + girders + deck edge) — so a stage reads as a place, not a
// re-tinted template. Data lives in stages.js; this builds the meshes and
// collects the animated props (blinking beacons, pulsing lanterns) that sync()
// breathes each frame.
export function buildMidground(grp, stage) {
    const anim = []
    const at = (x, y, z, w, h, d, mtl) => { const m = box(w, h, d, mtl); m.position.set(x, y, z); grp.add(m); return m }
    for (const p of (stage.midground || [])) {
        if (p.t === 'box') {
            at(p.x, p.y ?? 0, p.z ?? -12.4, p.w, p.h, p.d, p.e ? mat(p.c, { emissive: p.c, ei: p.e, rough: 0.5 }) : mat(p.c, { rough: p.rough ?? 0.85 }))
        } else if (p.t === 'disc') {
            const m = new THREE.Mesh(new THREE.CircleGeometry(p.r, 28), new THREE.MeshStandardMaterial({ color: p.c, emissive: p.c, emissiveIntensity: p.e ?? 0.3, side: THREE.DoubleSide, roughness: 0.9 }))
            m.position.set(p.x, p.y, p.z ?? -12.9); grp.add(m)
        } else if (p.t === 'lantern') {
            const z = p.z ?? -12.2, r = p.r ?? 0.5
            const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat(p.c, { emissive: p.c, ei: p.e ?? 1.6, rough: 0.4 }))
            m.position.set(p.x, p.y, z); grp.add(m)
            at(p.x, p.y + r, z, r * 0.5, 0.12, r * 0.5, mat(0x2a2a30))
            anim.push({ mesh: m, base: p.e ?? 1.6, ph: p.x, rate: 1.4, kind: 'pulse' })
        } else if (p.t === 'torii') {
            const s = p.s ?? 1, c = mat(p.c ?? 0x7a2a2a, { rough: 0.7 }), z = p.z ?? -12.4, x = p.x ?? 0
            at(x - 1.8 * s, 2.1 * s, z, 0.4 * s, 4.2 * s, 0.4 * s, c)
            at(x + 1.8 * s, 2.1 * s, z, 0.4 * s, 4.2 * s, 0.4 * s, c)
            at(x, 4.2 * s, z, 5.4 * s, 0.5 * s, 0.5 * s, c)
            at(x, 3.5 * s, z, 4.4 * s, 0.3 * s, 0.4 * s, c)
        } else if (p.t === 'crane') {
            const s = p.s ?? 1, c = mat(p.c ?? 0x2b3040), z = p.z ?? -11.6, x = p.x ?? -9.5
            at(x, 3.25 * s, z, 0.5 * s, 6.5 * s, 0.5 * s, c)
            at(x + 1.6 * s, 6.4 * s, z, 5.5 * s, 0.4 * s, 0.4 * s, c)
            at(x + 3.8 * s, 5.5 * s, z, 0.08, 1.6 * s, 0.08, mat(0x888888))
            at(x + 3.8 * s, 4.6 * s, z, 0.4 * s, 0.4 * s, 0.4 * s, mat(0x888888))
            const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18 * s, 8, 6), mat(p.beacon ?? 0xff3c6a, { emissive: p.beacon ?? 0xff3c6a, ei: 1.6 }))
            beacon.position.set(x, 6.6 * s, z); grp.add(beacon)
            anim.push({ mesh: beacon, base: 1.6, ph: p.x, rate: 2.2, kind: 'blink' })
        } else if (p.t === 'skyline') {
            const z = p.z ?? -13.6, base = p.base ?? 0, n = p.n ?? 9, seed = p.seed ?? 1, c = p.c ?? 0x1a2438
            const win = p.window ?? 0xffd27a, beaconC = p.beacon ?? 0xff4a5a
            for (let i = 0; i < n; i++) {
                const hh = 1.6 + ((i * seed * 137 + 41) % 90) / 14
                const ww = 1.5 + ((i * seed * 61 + 17) % 30) / 12
                const bx = -11 + i * (22 / Math.max(1, n - 1))
                at(bx, base + hh / 2, z, ww, hh, 0.6, mat(c, { rough: 0.95 }))
                const rows = Math.min(4, Math.floor(hh / 1.6))
                for (let r = 0; r < rows; r++) at(bx, base + 0.8 + r * 1.4, z + 0.34, ww * 0.5, 0.16, 0.06, mat(win, { emissive: win, ei: 1.15, rough: 0.3 }))
                if (hh > 6) {
                    const bc = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mat(beaconC, { emissive: beaconC, ei: 1.8 }))
                    bc.position.set(bx, base + hh + 0.2, z); grp.add(bc)
                    anim.push({ mesh: bc, base: 1.8, ph: bx, rate: 2.4, kind: 'blink' })
                }
            }
        } else if (p.t === 'girder') {
            const x = p.x ?? 0, y = p.y ?? 3, z = p.z ?? -12.7, w = p.w ?? 6, h = p.h ?? 1, c = mat(p.c ?? 0x3a4a6a)
            at(x, y + h / 2, z, w, 0.18, 0.18, c)
            at(x, y - h / 2, z, w, 0.18, 0.18, c)
            const ties = Math.max(2, Math.round(w / 0.8))
            for (let i = 0; i <= ties; i++) at(x - w / 2 + (w / ties) * i, y, z, 0.12, h, 0.12, c)
        }
    }
    return anim
}

// upgrade stage silhouettes with model-shelf props when the GLBs load (#637).
export async function attachShelfProps(stageCtx) {
    try {
        const { loadModel } = await import('../../utils/modelShelf.js')
        // #8100: the grandstand GLB carried a pale shelf plank plus ball-topped
        // support posts that landed inside the crowd band — the band read as
        // clutter and the posts as stray props. The primitive tiers in
        // buildCrowd already carry the stands; the shelf only dresses ring-side.
        const jobs = [
            ['fence', -8.5, -9.5, 1],
            ['crate', 7.5, -9, 1.2],
        ]
        await Promise.all(jobs.map(async ([id, x, z, s]) => {
            try {
                const g = await loadModel(id)
                g.scale.setScalar(s); g.position.set(x, 0, z)
                stageCtx.grp.add(g)
            } catch { /* primitive silhouettes carry the stage */ }
        }))
        return true
    } catch { return false }
}

// ---- scene ------------------------------------------------------------------------
export function createScene(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
    renderer.setClearColor(0x0a0a12)
    // #5382: ACES keeps the summed light rig inside the highlight range so lit
    // faces grade instead of clipping to flat albedo slabs.
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    const scene = new THREE.Scene()
    scene.fog = new THREE.Fog(0x0a0a12, 16, 44)
    const cam = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 120)
    // #5382 rebalance: less ambient wash, warmer key, stronger cool rim so a
    // fighter's silhouette separates from the backdrop.
    scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x2a2018, 0.6))
    const key = new THREE.DirectionalLight(0xfff2e0, 2.1)
    key.position.set(6, 12, 8)
    scene.add(key)
    const rim = new THREE.DirectionalLight(0x8fb0ff, 2.2)
    rim.position.set(-8, 6, -6)
    scene.add(rim)
    const fill = new THREE.DirectionalLight(0xcfd8ff, 0.45)
    fill.position.set(2, 4, 14)
    scene.add(fill)

    const projMeshes = []
    const sparks = []
    return {
        renderer, scene, cam, key, projMeshes, sparks,
        resize(w, h) {
            renderer.setSize(w, h, false)
            cam.aspect = w / h
            cam.updateProjectionMatrix()
        },
        sync(m, rigs, stageFx, tSec, shake) {
            const [a, b] = m.fighters
            const [ra, rb] = rigs
            const place = (rig, f) => {
                rig.root.position.x = f.x
                rig.root.position.y = f.y
                rig.root.rotation.y = f.facing === 1 ? Math.PI / 2 : -Math.PI / 2
                poseFighter(rig, f, tSec)
                rig.shadow.position.set(f.x, 0.02, 0)
                const s = Math.max(0.4, 1 - f.y * 0.45)
                rig.shadow.scale.set(0.9 * rig.def.build.bulk * s, 1.4 * s, 1)
                rig.shadow.material.opacity = 0.32 * s
            }
            place(ra, a); place(rb, b)
            // keep fighters z-separated visually? No: same plane (2D plane law).
            const mx = (a.x + b.x) / 2
            const dist = Math.abs(a.x - b.x)
            // #6874 medium-shot camera: the old wide fit left the fighters at a
            // third of the frame height over 40% dead floor. Zoom tighter and
            // let lookAt ride up only as much as the highest head needs for
            // margin (topY), so a jump stays in frame without being paid for in
            // dead floor while both fighters are grounded.
            // #9088 gap 2: the 2.55 "head ceiling" predated the rig's true
            // height — head-top sits (1.72·H + skull/hair)·1.75 ≈ 4.0 above the
            // root for the tallest build (BRAKK h 1.12), ~3.9 for HYDE's
            // mohawk — so at close spacing lookAt rode ~1.5 units low and both
            // heads clipped into the HUD band. HEAD_TOP is the worst standing
            // head-top plus band clearance; the cz floor keeps the frame tall
            // enough for head + 12% HUD band + feet while grounded (jump apex
            // 1.1 still rides fully in frame, lookAt follows y as in #6874).
            const topY = Math.max(a.y, b.y) + 4.21
            const cz = Math.max(6.6, Math.min(10.5, 4.4 + dist * 0.7)) * (16 / 9) / Math.max(1.2, cam.aspect)
            const halfH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cz
            const lookY = Math.max(1.0, topY - halfH * 0.78)
            cam.position.set(mx + (shake ? (Math.random() - 0.5) * shake : 0), lookY + 0.3 + (shake ? (Math.random() - 0.5) * shake : 0), cz)
            cam.lookAt(mx, lookY, 0)
            // crowd life — absolute bob (frame-rate independent, no += drift)
            // plus the raised arms swinging on their pivots
            for (const c of stageFx.crowd) {
                c.position.y = c.userData.baseY + Math.sin(tSec * 3 + c.userData.ph) * 0.035
                const arm = c.userData.arm
                if (arm) arm.rotation.z = -0.5 + Math.sin(tSec * 5.5 + c.userData.ph * 1.3) * 0.45
            }
            for (let i = 0; i < stageFx.banners.length; i++) stageFx.banners[i].rotation.z = Math.sin(tSec * 1.8 + i) * 0.06
            for (const n of stageFx.neon) {
                if (n.glow) n.mesh.material.opacity = 0.14 + (Math.sin(tSec * 6 + n.ph) * 0.5 + 0.5) * 0.14
                else n.mesh.material.emissiveIntensity = 2.0 + Math.sin(tSec * 6 + n.ph) * 0.7
            }
            for (const a of (stageFx.midAnim || [])) {
                if (a.kind === 'blink') a.mesh.material.emissiveIntensity = a.base * (Math.sin(tSec * a.rate + a.ph) > 0 ? 1 : 0.15)
                else if (a.kind === 'pulse') a.mesh.material.emissiveIntensity = a.base * (0.75 + 0.25 * Math.sin(tSec * a.rate + a.ph))
            }
            // projectiles
            while (projMeshes.length < m.projectiles.length) {
                const mesh = new THREE.Mesh(SPHERE, mat(0xffffff, { emissive: 0xffffff, ei: 2 }))
                scene.add(mesh); projMeshes.push(mesh)
            }
            const PROJ_COLOR = { ember: 0xff8030, sting: 0x40e0ff, hex: 0x9f6aff, seed: 0x7ee08a, ward: 0xffc24d }
            for (let i = 0; i < projMeshes.length; i++) {
                const mesh = projMeshes[i]
                const p = m.projectiles[i]
                if (!p) { mesh.visible = false; continue }
                mesh.visible = true
                mesh.position.set(p.x, p.y, 0)
                mesh.scale.set(p.super ? 1.1 : 0.72, 0.66, 0.66)
                mesh.rotation.x += 0.3
                const col = PROJ_COLOR[p.kind] || 0xffffff
                mesh.material.color.setHex(col); mesh.material.emissive.setHex(col)
            }
            // sparks — #9080: burst lifecycle (core flare, shard kick, fade)
            for (let i = sparks.length - 1; i >= 0; i--) {
                const s = sparks[i]
                s.t--
                const k = 1 - s.t / s.max
                const flare = Math.min(1, k * 3)
                s.core.scale.setScalar((0.4 + 0.85 * flare) * (1 - k))
                s.core.material.opacity = 1 - k
                s.shardMat.opacity = 0.95 * (1 - k)
                const e = 1 - (1 - k) * (1 - k)   // fast kick-out, ease to rest
                for (const shard of s.burst.children) {
                    if (shard === s.core) continue
                    const u = shard.userData
                    const d = u.sp * e * 0.32
                    shard.position.set(Math.cos(u.a) * d, Math.sin(u.a) * d, 0)
                    shard.scale.y = u.len * (0.55 + 0.75 * k)
                }
                if (s.t <= 0) {
                    scene.remove(s.burst)
                    s.core.material.dispose()
                    s.shardMat.dispose()
                    sparks.splice(i, 1)
                }
            }
            renderer.render(scene, cam)
        },
        spark(x, y, color) {
            // #9080: was one unshaded sphere ballooning to 1.8 world units —
            // torso-sized on a ~2.2-unit fighter — so every hit read as a gray
            // blob glued to the body. Now an 8-frame additive burst: a white
            // flash core that flares and dies, plus radial shard streaks in the
            // hit colour kicking outward. Presentation only; same
            // `spark(x, y, color)` API, nothing here feeds back into the sim.
            const burst = new THREE.Group()
            // z clears the fighters' torso depth (~0.3): at z=0.1 the flash core
            // sat inside the hit body and got depth-rejected, so only shards that
            // had already flown out were ever visible (#9080 after-shot).
            burst.position.set(x, y, 0.5)
            // Call sites pass plain white for ordinary hits (#9080 critique): white
            // shards on the sunlit deck read as grey slabs and an additive white
            // core vanishes into it. Desaturate-check the input and swap in the
            // signature gold so every impact flashes hot, whatever it was passed.
            const c = new THREE.Color(color)
            const vivid = Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) >= 0.08
            const hitCol = vivid ? color : 0xffb62a
            const core = new THREE.Mesh(CORE, new THREE.MeshBasicMaterial({ color: new THREE.Color(hitCol).lerp(new THREE.Color(0xffffff), 0.5), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }))
            core.scale.setScalar(0.55)
            burst.add(core)
            // shards use normal blending, not additive: additive pale-yellow
            // washed out to cream on the sunlit deck. Saturated shards stay
            // crisp on both the bright floor and the dark crowd band; the
            // additive core carries the flash.
            const shardMat = new THREE.MeshBasicMaterial({ color: hitCol, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide })
            const n = 6 + Math.floor(Math.random() * 3)
            for (let i = 0; i < n; i++) {
                const shard = new THREE.Mesh(SHARD, shardMat)
                const a = (i / n) * Math.PI * 2 + Math.random() * 0.5
                shard.rotation.z = a
                shard.userData = { a, len: 0.5 + Math.random() * 0.35, sp: 2.2 + Math.random() * 1.6 }
                burst.add(shard)
            }
            scene.add(burst)
            sparks.push({ burst, core, shardMat, t: 8, max: 8 })
        },
    }
}

export { WALL }
