// VIPER PIT renderer (#1096) — MODERN bar, dark and gritty: articulated limb
// rigs (shoulder/elbow/hip/knee joints, taller heavier proportions than the
// box men next door), procedural asphalt/foundry/subway floors, chain-link and
// neon, silhouetted crowds with phone-glow, hanging lamps with light cones,
// drifting embers, and impact sparks. Everything here is presentation — the
// numbers come from the engine and nothing feeds back into it.

import * as THREE from 'three'
import { WALL } from '../../engine/fighting.js'

const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 10)
const CAPS = new THREE.CapsuleGeometry(0.5, 1, 4, 10)
const SPH = new THREE.SphereGeometry(0.5, 12, 10)
const PLANE = new THREE.PlaneGeometry(1, 1)
const BOX = new THREE.BoxGeometry(1, 1, 1)

const mulberry = (a) => () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const std = (color, o = {}) => new THREE.MeshStandardMaterial({
    color, roughness: o.rough ?? 0.72, metalness: o.metal ?? 0.08,
    emissive: o.emissive ?? 0x000000, emissiveIntensity: o.ei ?? 1,
    transparent: !!o.transparent, opacity: o.opacity ?? 1,
})
const limb = (geo, r, h, mtl, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mtl)
    m.scale.set(r * 2, h, r * 2)
    m.position.set(x, y, z)
    return m
}
// Ball joint at a limb pivot: capsules rotate around their pivot, so a bent
// elbow/knee opens a wedge between the two limb caps. A sphere sized to the
// fatter limb closes the wedge at any angle, so the rig reads as one connected
// body instead of floating sausages (art & fidelity pass, #5800).
const ball = (r, mtl) => {
    const m = new THREE.Mesh(SPH, mtl)
    m.scale.setScalar(r * 2)
    return m
}

// -- procedural textures -------------------------------------------------------------
// #9250: soft radial blob for contact shadows (see fighter rig below)
function blobTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128
    const g = c.getContext('2d')
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62)
    grd.addColorStop(0, 'rgba(255,255,255,0.9)')
    grd.addColorStop(0.55, 'rgba(255,255,255,0.5)')
    grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128)
    return new THREE.CanvasTexture(c)
}

function asphaltTex(base, line, seed) {
    const c = document.createElement('canvas'); c.width = c.height = 256
    const g = c.getContext('2d')
    const r = mulberry(seed)
    g.fillStyle = base; g.fillRect(0, 0, 256, 256)
    // #7032 art pass: read the floor at phone size — bigger, denser grain and a
    // second low-alpha mottle layer, so the plane stops reading as a flat fill.
    for (let i = 0; i < 40; i++) {
        const v = r() > 0.5 ? '255,255,255' : '0,0,0'
        g.fillStyle = `rgba(${v},${(r() * 0.05).toFixed(3)})`
        g.beginPath()
        g.ellipse(r() * 256, r() * 256, 10 + r() * 26, 6 + r() * 16, r() * Math.PI, 0, Math.PI * 2)
        g.fill()
    }
    for (let i = 0; i < 3200; i++) {
        const v = r()
        g.fillStyle = `rgba(${v > 0.5 ? '255,255,255' : '0,0,0'},${(r() * 0.13).toFixed(3)})`
        g.fillRect(r() * 256, r() * 256, 1.5 + r() * 2.5, 1.5 + r() * 2.5)
    }
    for (let i = 0; i < 9; i++) {
        g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 1 + r() * 2
        g.beginPath()
        let x = r() * 256, y = r() * 256
        g.moveTo(x, y)
        for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 80; y += (r() - 0.5) * 80; g.lineTo(x, y) }
        g.stroke()
    }
    g.fillStyle = line
    g.fillRect(0, 122, 256, 3)
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(6, 4)
    return t
}

function signTex(text, color) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64
    const g = c.getContext('2d')
    g.clearRect(0, 0, 256, 64)
    g.font = 'bold 44px "Courier New", monospace'
    g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillStyle = color
    g.shadowColor = color; g.shadowBlur = 18
    g.fillText(text, 128, 34)
    return new THREE.CanvasTexture(c)
}

function fenceTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128
    const g = c.getContext('2d')
    g.strokeStyle = 'rgba(104,110,122,0.55)'; g.lineWidth = 2.5
    for (let i = -128; i < 256; i += 22) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke()
        g.beginPath(); g.moveTo(i, 128); g.lineTo(i + 128, 0); g.stroke()
    }
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(12, 2)
    return t
}

// -- fighter rig ---------------------------------------------------------------------
export function buildFighter(def) {
    const c = def.color, b = def.build
    const H = b.h, B = b.bulk
    // Light story (#8305): the pit's clay look came from a flat emissive floor
    // under a sky-heavy hemisphere — every surface carried the same constant
    // glow, so the key and rim had nothing to model against. Lower the floor
    // and tighten roughness so skin and cloth take a specular sheen, and let
    // the stage key/rim do the modeling (createScene / buildStage).
    // #11237 material response: the old emissive floors (ei 0.32-0.35) kept
    // every surface near its flat base colour, so the key/rim/lamp speculars
    // had nothing to model against and the bodies read as clay blocks. Drop
    // the floor and tighten roughness so the stage lights carve the form.
    const skin = std(c.skin, { rough: 0.32, emissive: 0x140c06, ei: 0.14 }), top = std(c.top, { rough: 0.48, emissive: 0x090a12, ei: 0.12 })
    const pants = std(c.pants, { rough: 0.6, emissive: 0x08070c, ei: 0.12 }), hair = std(c.hair, { emissive: 0x08070c, ei: 0.32 })
    const accent = std(c.accent, { rough: 0.35, metal: b.gear === 'chain' ? 0.7 : 0.15, emissive: c.accent, ei: 0.38 })
    const dark = std(0x14161c, { rough: 0.9 })
    // #11237 joint sockets: the seam balls shared the neighbouring limb's
    // material, so shoulder/elbow/hip/knee vanished into one flat mass. A
    // dark semi-metallic socket (tinted from the fighter's own skin) turns
    // each pivot into a visible hinge that catches the lamp specular.
    const joint = std(new THREE.Color(c.skin).multiplyScalar(0.38), { rough: 0.34, metal: 0.4 })

    const root = new THREE.Group()
    const body = new THREE.Group()
    root.add(body)

    const hips = new THREE.Group(); hips.position.y = 0.95 * H; body.add(hips)
    hips.add(limb(CAPS, 0.2 * B, 0.12 * H, pants))

    const torso = new THREE.Group(); torso.position.y = 0.12 * H; hips.add(torso)
    const chest = limb(CAPS, 0.24 * B, 0.34 * H, top); chest.position.y = 0.28 * H; torso.add(chest)
    const shoulders = limb(CAPS, 0.1 * B, 0.42 * B, top); shoulders.rotation.z = Math.PI / 2; shoulders.position.y = 0.5 * H; torso.add(shoulders)
    if (b.gear === 'jacket') {
        const lapel = new THREE.Mesh(BOX, dark); lapel.scale.set(0.36 * B, 0.42 * H, 0.05); lapel.position.set(0, 0.3 * H, 0.24 * B); torso.add(lapel)
    }
    if (b.gear === 'chain') {
        const chain = new THREE.Mesh(BOX, accent); chain.scale.set(0.5 * B, 0.04, 0.05); chain.position.set(0, 0.1 * H, 0.22 * B); torso.add(chain)
    }
    // Signature accent belt around the waist — one per fighter, so each
    // carries one readable accent color instead of a plain silhouette. Built
    // from a separate matte material (not the chain's metal accent) so the
    // strap reads as a colored band under the key light, never a white
    // specular glint. Sits at the waist where the hips (0.2*B) are narrower
    // than the strap, so it reads from any angle and in the portraits.
    // Draw-side only.
    const harnessMat = std(c.accent, { rough: 0.78, metal: 0.05, emissive: c.accent, ei: 0.3 })
    const harness = limb(CYL, 0.27 * B, 0.11 * H, harnessMat)
    harness.rotation.z = Math.PI / 2
    harness.position.set(0, 0.09 * H, 0)
    torso.add(harness)
    // Neck + head (#5800): the skull used to sit half-buried in the chest cap
    // (0.58*H vs a chest top near 0.45*H + 0.24*B), so there was no neck line
    // and the head read as a blob fused to the torso. Seat the head clear of the
    // chest top over a visible neck column, and give it a face — brow, eyes,
    // nose — so the head reads as a head at fight distance and in portraits.
    const chestTop = 0.45 * H + 0.24 * B
    const neck = limb(CYL, 0.07 * B, 0.16, skin, 0, chestTop - 0.02, 0)
    torso.add(neck)
    const head = new THREE.Group(); head.position.y = chestTop + 0.09; torso.add(head)
    const skull = new THREE.Mesh(SPH, skin); skull.scale.set(0.26 * B, 0.3, 0.26 * B); skull.position.y = 0.12; head.add(skull)
    const jaw = new THREE.Mesh(BOX, skin); jaw.scale.set(0.16 * B, 0.09, 0.16 * B); jaw.position.set(0, 0.0, 0.08); head.add(jaw)
    const faceMtl = std(0x10131a, { rough: 0.5 })
    // #12741 art pass: in the fight view the camera only ever sees the head in
    // profile — fighters face each other — and the #5800 face all lives on +z,
    // so from every fight angle the skull read as a bare sphere and the fighters
    // read as mannequins at fight distance. A brow ridge that wraps past the
    // cheek line gives the profile its brow; a deeper nose wedge gives it a
    // silhouette; an accent eye-glint at the outer corner of each eye is the
    // pit-lamp catch that reads at fight distance. Draw-side only.
    const brow = new THREE.Mesh(BOX, faceMtl); brow.scale.set(0.27 * B, 0.035, 0.15); brow.position.set(0, 0.165, 0.06); head.add(brow)
    const eyeL = new THREE.Mesh(SPH, faceMtl); eyeL.scale.setScalar(0.045 * B); eyeL.position.set(-0.055 * B, 0.135, 0.125 * B); head.add(eyeL)
    const eyeR = new THREE.Mesh(SPH, faceMtl); eyeR.scale.setScalar(0.045 * B); eyeR.position.set(0.055 * B, 0.135, 0.125 * B); head.add(eyeR)
    const glintMtl = std(c.accent, { rough: 0.2, emissive: c.accent, ei: 0.85 })
    const glintL = new THREE.Mesh(SPH, glintMtl); glintL.scale.setScalar(0.022 * B); glintL.position.set(-0.075 * B, 0.14, 0.115 * B); head.add(glintL)
    const glintR = new THREE.Mesh(SPH, glintMtl); glintR.scale.setScalar(0.022 * B); glintR.position.set(0.075 * B, 0.14, 0.115 * B); head.add(glintR)
    const nose = new THREE.Mesh(BOX, skin); nose.scale.set(0.05 * B, 0.065, 0.06); nose.position.set(0, 0.09, 0.135 * B); head.add(nose)
    if (b.hair === 'hood') {
        const hood = new THREE.Mesh(SPH, top); hood.scale.set(0.34 * B, 0.34 * B, 0.34 * B); hood.position.set(0, 0.13, -0.05); head.add(hood)
    } else if (b.hair === 'mohawk') {
        const mo = new THREE.Mesh(BOX, hair); mo.scale.set(0.05, 0.16, 0.3); mo.position.set(0, 0.3, 0); head.add(mo)
    } else if (b.hair === 'shaven') {
        const st = new THREE.Mesh(SPH, hair); st.scale.set(0.27 * B, 0.24, 0.27 * B); st.position.y = 0.16; head.add(st)
    } else if (b.hair !== 'bald') {
        const hs = new THREE.Mesh(SPH, hair); hs.scale.set(0.28 * B, 0.24, 0.28 * B); hs.position.set(0, 0.17, -0.02); head.add(hs)
    }

    const armRig = (side) => {
        const sh = new THREE.Group(); sh.position.set(0.26 * B * side, 0.48 * H, 0); torso.add(sh)
        const upper = limb(CAPS, 0.075 * B, 0.2 * H, top); upper.position.y = -0.14 * H; sh.add(upper)
        const el = new THREE.Group(); el.position.y = -0.28 * H; sh.add(el)
        sh.add(ball(0.095 * B, joint))   // shoulder seam (#5800), socket read (#11237)
        el.add(ball(0.08 * B, joint))   // elbow: no wedge when the forearm bends (#5800)
        const fore = limb(CAPS, 0.065 * B, 0.18 * H, skin); fore.position.y = -0.13 * H; el.add(fore)
        const fist = new THREE.Mesh(SPH, b.gear === 'wrap' ? accent : skin); fist.scale.setScalar(0.09 * B); fist.position.y = -0.27 * H; el.add(fist)
        return { sh, el }
    }
    const legRig = (side) => {
        const hip = new THREE.Group(); hip.position.set(0.11 * B * side, -0.02, 0); hips.add(hip)
        const thigh = limb(CAPS, 0.095 * B, 0.24 * H, pants); thigh.position.y = -0.18 * H; hip.add(thigh)
        const kn = new THREE.Group(); kn.position.y = -0.38 * H; hip.add(kn)
        hip.add(ball(0.115 * B, joint))   // hip seam (#5800), socket read (#11237)
        kn.add(ball(0.095 * B, joint))    // knee: no wedge when the leg bends (#5800)
        const shin = limb(CAPS, 0.075 * B, 0.22 * H, pants); shin.position.y = -0.16 * H; kn.add(shin)
        const boot = new THREE.Mesh(BOX, dark); boot.scale.set(0.12 * B, 0.08, 0.26); boot.position.set(0, -0.34 * H, 0.05); kn.add(boot)
        return { hip, kn }
    }
    const armR = armRig(1), armL = armRig(-1)
    const legR = legRig(1), legL = legRig(-1)

    // #9250 art pass: the fighters' contact shadows were hard-edged black quads
    // that read as floor decals. A radial-gradient blob gives them a real
    // soft contact shadow (quad is oversized so the falloff completes inside it).
    const shadow = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ color: 0x000000, map: blobTex(), transparent: true, opacity: 0.42, depthWrite: false }))
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; shadow.scale.set(1.15 * B, 1.85, 1)

    body.scale.setScalar(1.62)

    return { root, body, shadow, head, torso, hips, armR, armL, legR, legL, def }
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const ease = (t) => t * t * (3 - 2 * t)

// Engine spec (fighting.js): +x = right, facing 1 = facing right. Rigs are built
// facing +z (jaw/lapel/toes ahead, hood behind) and the fight camera looks from
// +z, so screen-right is world +x: facing right is the yaw that carries local +z
// onto world +x — sin(yaw) = +facing. ViperPit shipped the mirrored sign since
// e39ea51; both fighters walked mooning backwards (#1298). Pinned as rigYaw so
// viperpitcheck proves the algebra, not just the spelling.
export const rigYaw = (facing) => (facing === 1 ? Math.PI / 2 : -Math.PI / 2)

export const SHIMMER_FRAMES = 18
export const SHATTER_FRAMES = 26

export function guardShimmer(k) {
    const p = 1 - clamp(k, 0, 1)
    return { a: Math.sin(Math.PI * p) * 0.85, r: 0.5 + p * 0.55, sweep: p }
}

export function guardShatter(k) {
    const p = 1 - clamp(k, 0, 1)
    return { a: Math.pow(clamp(k, 0, 1), 1.4), spread: p * 1.7, ring: 0.45 + p * 2.3, ticks: 8 }
}

// -- select-screen portraits (#1106, card poses #2172) -----------------------------
// A tiny second GL view renders each fighter HOLDED in their OWN signature card
// pose (def.card, #2172) into a card-sized canvas the 2D HUD composites onto the
// select grid.
// preserveDrawingBuffer so drawImage can read the frame after the render — the
// js-dos lesson, applied before it bites here. Presentation only.
export function createPortraitRenderer(w = 240) {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = Math.round(w * 0.78)
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true })
    renderer.setSize(canvas.width, canvas.height, false)
    renderer.setClearColor(0x000000, 0)
    const scene = new THREE.Scene()
    scene.add(new THREE.HemisphereLight(0x39415a, 0x0c0a08, 1.35))
    const key = new THREE.DirectionalLight(0xffe6c8, 2.6); key.position.set(2.4, 3.6, 4.2); scene.add(key)
    const rim = new THREE.DirectionalLight(0x59e0c8, 1.6); rim.position.set(-2.8, 1.9, -3); scene.add(rim)
    const cam = new THREE.PerspectiveCamera(30, canvas.width / canvas.height, 0.1, 20)
    cam.position.set(0, 1.6, 7.4)
    cam.lookAt(0, 1.5, 0)
    // #2172 frame half-extents (radians) for the fit math in render().
    const FOV_V = (30 * Math.PI) / 180
    const FOV_H = 2 * Math.atan(Math.tan(FOV_V / 2) * (canvas.width / canvas.height))
    return {
        canvas,
        render(def) {
            const rig = buildFighter(def)
            const c = (def && def.card) || { yaw: 0.55 }
            rig.root.rotation.y = c.yaw
            poseCard(rig, def, 0.25)
            rig.root.updateMatrixWorld(true)
            // #2172 arcade framing computed from the POSED silhouette: a 30°
            // vertical frame spans 2*tan(15°)*d world units at distance d (the
            // same ratio again horizontally), so back the lens off until the whole
            // body fits with ~10% margin. Hand-tuned per-fighter camZ could only
            // trade a cropped head for cropped feet — measured, every portrait sat
            // at top 0.00, i.e. NYX/RIV/KRAX were losing the top of their heads.
            const box = new THREE.Box3().setFromObject(rig.root)
            const size = box.getSize(new THREE.Vector3())
            const mid = box.getCenter(new THREE.Vector3())
            const fitV = size.y / 2 / Math.tan(FOV_V / 2)
            const fitH = size.x / 2 / Math.tan(FOV_H / 2)
            // Slight top-down bias keeps the feet inside while the head keeps its
            // margin, the way an arcade select framed a fighter.
            cam.position.set(0, mid.y + size.y * 0.06, Math.max(fitV, fitH) / 0.86)
            cam.lookAt(mid.x, mid.y - size.y * 0.02, 0)
            scene.add(rig.root)
            renderer.render(scene, cam)
            scene.remove(rig.root)
            // #2172 freeze THIS fighter into its own canvas: the GL canvas is
            // one reusable surface, and the old code handed the same element to
            // every roster slot — all five cards composited the last-rendered
            // fighter (identical pixels, ink/head gates never saw it).
            const out = document.createElement('canvas')
            out.width = canvas.width
            out.height = canvas.height
            out.getContext('2d').drawImage(canvas, 0, 0)
            return out
        },
        dispose() { renderer.dispose() },
    }
}

// #2172 select-card pose: each fighter HOLDS their own signature stance on
// their card (NYX bladed, CINDER palms up, VESS on his toes, RIV high fists,
// KRAX arms wide for the grab) — same q→rig mapping poseFighter uses, fed
// straight from def.card so the five cards read as five characters at a
// glance instead of one idle tinted five times. Breath keeps them alive.
// Presentation only — the engine and hashes never see it.
export function poseCard(rig, def, tSec) {
    const c = (def && def.card) || {
        hipY: -0.04, lean: 0.06, headX: 0.05,
        arms: [{ sh: -1.35, el: -2.2, z: 0.45 }, { sh: -1.25, el: -2.35, z: -0.42 }],
        legs: [{ hip: 0.08, kn: -0.15 }, { hip: -0.1, kn: -0.12 }],
    }
    const breathe = Math.sin(tSec * ((def && def.stance && def.stance.bobHz) || 2.2)) * 0.012
    const r = rig
    r.body.rotation.x = 0
    r.body.position.y = c.hipY + breathe
    r.torso.rotation.x = c.lean
    r.head.rotation.x = c.headX
    r.armR.sh.rotation.x = c.arms[0].sh; r.armR.sh.rotation.z = c.arms[0].z; r.armR.el.rotation.x = c.arms[0].el
    r.armL.sh.rotation.x = c.arms[1].sh; r.armL.sh.rotation.z = c.arms[1].z; r.armL.el.rotation.x = c.arms[1].el
    r.legR.hip.rotation.x = c.legs[0].hip; r.legR.kn.rotation.x = c.legs[0].kn
    r.legL.hip.rotation.x = c.legs[1].hip; r.legL.kn.rotation.x = c.legs[1].kn
}

function attackProgress(f) {
    const mv = f.def && f.def.moves ? f.def.moves[f.move] : null
    if (!mv) return { p: 0, ph: 'idle' }
    if (f.phase === 'startup') return { p: (f.sf / Math.max(1, mv.startup)) * 0.35, ph: 'wind' }
    if (f.phase === 'active') return { p: 1, ph: 'hit' }
    return { p: 1 - clamp(f.sf / Math.max(1, mv.recovery), 0, 1), ph: 'back' }
}

// -- posing ------------------------------------------------------------------------
export function poseFighter(rig, f, tSec) {
    const q = {
        hipY: 0, lean: 0, headX: 0, drop: 0,
        arms: [{ sh: 0, el: -0.6, z: 0.18 }, { sh: 0, el: -0.6, z: -0.18 }],
        legs: [{ hip: 0, kn: 0 }, { hip: 0, kn: 0 }],
    }
    const stance = (f.def && f.def.stance) || null
    const breathe = Math.sin(tSec * (stance ? stance.bobHz : 2.2)) * (stance ? stance.bobAmp : 0.015)
    const st = f.st
    const mv = f.def.moves[f.move]
    const walkSpeed = Math.abs(f.vx || 0)
    const swing = walkSpeed > 0.01 ? Math.sin(tSec * 11) : 0

    if (st === 'idle' || st === 'crouch') {
        const low = st === 'crouch'
        if (stance) {
            q.hipY = breathe + stance.dip - (low ? 0.28 : 0)
            q.lean = stance.lean + (low ? 0.13 : 0)
            q.headX = stance.head + (low ? 0.1 : 0)
            q.arms = stance.arms.map((a) => low ? { sh: a.sh - 0.35, el: a.el - 0.3, z: a.z } : { ...a })
            q.legs = stance.legs.map((g, i) => low
                ? { hip: g.hip + 0.55, kn: g.kn - 0.9 }
                : { hip: g.hip + (i === 0 ? swing * 0.5 + 0.05 : -swing * 0.5 - 0.05), kn: g.kn })
        } else {
            q.hipY = breathe - (low ? 0.34 : 0)
            q.lean = low ? 0.18 : 0.05
            q.arms = [{ sh: -0.5, el: -1.7, z: 0.5 }, { sh: -0.35, el: -1.9, z: -0.45 }]
            q.legs = [{ hip: low ? 0.7 : swing * 0.5 + 0.05, kn: low ? -1.3 : -0.12 }, { hip: low ? 0.7 : -swing * 0.5 - 0.05, kn: low ? -1.3 : -0.1 }]
        }
    } else if (st === 'blockstun') {
        const low = f.crouchBlock
        q.hipY = -(low ? 0.32 : 0.04)
        q.lean = -0.12
        q.arms = [{ sh: -1.2, el: -2.4, z: 0.7 }, { sh: -1.1, el: -2.5, z: -0.7 }]
        q.legs = [{ hip: low ? 0.65 : 0.12, kn: low ? -1.25 : -0.2 }, { hip: low ? 0.6 : 0.05, kn: low ? -1.2 : -0.15 }]
    } else if (st === 'jump' || st === 'hitair') {
        q.hipY = 0
        q.arms = [{ sh: -0.8, el: -1.2, z: 0.5 }, { sh: -0.8, el: -1.2, z: -0.5 }]
        q.legs = [{ hip: 0.55, kn: -1.1 }, { hip: 0.3, kn: -0.7 }]
    } else if (st === 'attack' && mv) {
        const { p, ph } = attackProgress(f)
        const wind = ph === 'wind' ? p : ph === 'hit' ? 1 : p
        const key = f.move || ''
        const kick = /k($|_)/.test(key.replace('qcbf', 'hk')) || key === 'lk' || key === 'hk' || key === 'clk' || key === 'chk' || key === 'al'
        const throwish = mv.type === 'throw'
        const upper = key === 'dp' || key.startsWith('dp') || key === 'qcbf'
        const counter = key === 'qcb' || key === 'qcb_S' || key === 'qcbx'
        const proj = !!mv.projectile
        q.lean = ph === 'hit' ? 0.22 : 0.08 * wind
        if (throwish) {
            q.arms = [{ sh: -1.4 * wind, el: -0.2, z: 0.35 }, { sh: -1.4 * wind, el: -0.2, z: -0.35 }]
            q.hipY = -0.08
        } else if (upper) {
            q.arms = [{ sh: -2.6 * wind, el: -0.15, z: 0.2 }, { sh: 0.4, el: -1.6, z: -0.4 }]
            q.hipY = -0.12 + 0.1 * wind
            q.legs = [{ hip: 0.25, kn: -0.4 }, { hip: -0.15, kn: -0.15 }]
        } else if (counter) {
            q.lean = -0.14 * wind
            q.arms = [{ sh: -1.9 * wind, el: -0.3, z: 0.3 }, { sh: 0.5, el: -1.5, z: -0.35 }]
            q.hipY = -0.1 + 0.06 * wind
            q.legs = [{ hip: 0.15, kn: -0.3 }, { hip: -0.1, kn: -0.15 }]
        } else if (kick) {
            const lowK = key === 'clk' || key === 'chk'
            q.legs = [{ hip: -1.35 * wind + (lowK ? 0.5 : 0), kn: lowK ? -0.1 : -0.25 }, { hip: 0.12, kn: -0.25 }]
            q.arms = [{ sh: 0.5, el: -1.4, z: 0.4 }, { sh: -0.6, el: -1.6, z: -0.4 }]
            q.lean = -0.16 * wind
            q.hipY = lowK ? -0.3 : -0.05
        } else if (proj) {
            q.arms = [{ sh: -1.5 * wind, el: -0.1, z: 0.25 }, { sh: -0.9, el: -1.8, z: -0.4 }]
            q.hipY = -0.06
        } else {
            q.arms = [{ sh: -1.5 * wind, el: ph === 'hit' ? -0.05 : -1.6, z: 0.15 }, { sh: 0.35, el: -1.9, z: -0.4 }]
            q.hipY = -0.05
        }
    } else if (st === 'hitstun') {
        // directional reaction: front hits snap the head back and peel away;
        // a hit from behind pitches the body forward with arms flung toward the
        // blow; lows buckle the knees; overheads snap the head up-and-back.
        const hint = rig.hitHint
        const back = (f.vx || 0) * f.facing > 0.001
        if (hint && hint.low) {
            q.lean = -0.18; q.headX = -0.2; q.hipY = -0.32
            q.arms = [{ sh: -0.7, el: -1.25, z: 0.45 }, { sh: -0.6, el: -1.35, z: -0.45 }]
            q.legs = [{ hip: 0.75, kn: -1.4 }, { hip: 0.6, kn: -1.2 }]
        } else if (hint && hint.high) {
            q.lean = -0.35; q.headX = -0.75; q.hipY = -0.02
            q.arms = [{ sh: -2.2, el: -0.5, z: 0.65 }, { sh: -2.0, el: -0.55, z: -0.6 }]
            q.legs = [{ hip: -0.2, kn: -0.25 }, { hip: 0.25, kn: -0.35 }]
        } else if (back) {
            q.lean = 0.28; q.headX = 0.5; q.hipY = -0.06
            q.arms = [{ sh: -1.8, el: -0.8, z: 0.7 }, { sh: -1.6, el: -0.9, z: -0.65 }]
            q.legs = [{ hip: 0.4, kn: -0.55 }, { hip: -0.3, kn: -0.3 }]
        } else {
            q.lean = -0.3; q.headX = -0.4
            q.arms = [{ sh: 0.7, el: -1.1, z: 0.6 }, { sh: 0.6, el: -1.2, z: -0.6 }]
            q.hipY = -0.05
            q.legs = [{ hip: -0.25, kn: -0.2 }, { hip: 0.2, kn: -0.3 }]
        }
    } else if (st === 'crush') {
        // guard shattered — staggered back, guard thrown up but broken, open
        q.lean = -0.42; q.headX = -0.6
        q.hipY = -0.08
        q.arms = [{ sh: -2.0, el: -2.3, z: 0.5 }, { sh: -1.7, el: -2.1, z: -0.55 }]
        q.legs = [{ hip: -0.3, kn: -0.45 }, { hip: 0.25, kn: -0.35 }]
    } else if (st === 'down') {
        q.drop = 1
        q.arms = [{ sh: 0.9, el: -0.3, z: 0.9 }, { sh: 0.8, el: -0.3, z: -0.9 }]
        q.legs = [{ hip: 0.3, kn: -0.4 }, { hip: -0.2, kn: -0.2 }]
    } else if (st === 'getup') {
        q.hipY = -0.4
        q.lean = 0.3
        q.legs = [{ hip: 0.8, kn: -1.4 }, { hip: 0.4, kn: -0.8 }]
    } else if (st === 'win') {
        // #2148 taunt-on-win: each fighter holds their own gesture through
        // the KO freeze — beckon, flex, point, raise, or a spit-shrug —
        // instead of one shared arms-up bob.
        q.hipY = Math.abs(Math.sin(tSec * 4)) * 0.06
        const pose = (f.def && f.def.tauntPose) || 'raise'
        if (pose === 'beckon') {
            q.lean = 0.1
            q.arms = [{ sh: -0.8 - 0.3 * Math.sin(tSec * 6), el: -1.35, z: 0.35 }, { sh: -0.25, el: -1.6, z: -0.4 }]
        } else if (pose === 'flex') {
            q.lean = -0.06
            q.arms = [{ sh: -2.6 - 0.35 * Math.sin(tSec * 5), el: -1.8, z: 0.55 }, { sh: -2.6 + 0.35 * Math.sin(tSec * 5), el: -1.8, z: -0.55 }]
        } else if (pose === 'point') {
            q.lean = 0.08
            q.head = -0.05
            q.arms = [{ sh: -1.5, el: -0.05, z: 0.28 }, { sh: -0.3, el: -1.9, z: -0.4 }]
        } else if (pose === 'spit') {
            q.lean = 0.12 + 0.05 * Math.sin(tSec * 7)
            q.head = 0.2
            q.arms = [{ sh: -0.5, el: -1.5, z: 0.5 }, { sh: -0.2, el: -1.7, z: -0.45 }]
        } else {
            q.arms = [{ sh: -2.9, el: -0.1, z: 0.3 }, { sh: -0.2, el: -1.4, z: -0.4 }]
        }
    } else if (st === 'lose') {
        q.drop = 1
    }

    if (walkSpeed > 0.01 && (st === 'idle')) {
        // walk-in drives the shoulders toward the opponent; walking out is a
        // tighter, shorter shuffle that keeps the guard up. #1106 gait: each
        // fighter walks on their own tempo and stride (KRAX lumbers, VESS
        // bounces on his toes), the hips bob once per step, the swinging foot
        // lifts at the toe, and the arms counter-swing around the fighter's
        // OWN guard geometry instead of dropping into a generic tuck.
        const forward = (f.vx || 0) * f.facing > 0
        const g = (f.def && f.def.gait) || { tempo: 11, stride: 0.6, bob: 0.02, armSwing: 0.24, toe: 0.12 }
        const rate = g.tempo * (forward ? 1 : 0.82)
        const sw = Math.sin(tSec * rate)
        const amp = g.stride * (forward ? 1 : 0.7)
        q.lean += forward ? 0.12 : -0.1
        q.hipY += g.bob * (1 - Math.abs(sw)) * (forward ? 1 : 0.7)
        q.legs = [
            { hip: sw * amp - Math.max(0, sw) * g.toe, kn: -0.2 - Math.max(0, -sw) * 0.34 + Math.max(0, sw) * 0.12 },
            { hip: -sw * amp - Math.max(0, -sw) * g.toe, kn: -0.2 - Math.max(0, sw) * 0.34 + Math.max(0, -sw) * 0.12 },
        ]
        const baseArms = stance ? stance.arms : [{ sh: -0.42, el: -1.5, z: 0.3 }, { sh: -0.42, el: -1.5, z: -0.3 }]
        const armSwing = g.armSwing * (forward ? 1 : 0.6)
        q.arms = baseArms.map((a, i) => ({ sh: a.sh + (i === 0 ? -1 : 1) * sw * armSwing, el: a.el, z: a.z }))
    }

    // #2158 — the taunt pose BLENDs in: the rig reaches the win gesture from
    // wherever the KO caught it (guard high, arm extended) over ~10 frames
    // instead of snapping straight to the pose table on the first 'win' frame.
    // Presentation only — the engine and hashes never see it.
    if (st === 'win') {
        const ud = rig.userData || (rig.userData = {})
        if (ud.lastSt !== 'win') {
            ud.preWin = {
                lean: rig.torso.rotation.x, head: rig.head.rotation.x,
                arms: [
                    { sh: rig.armR.sh.rotation.x, z: rig.armR.sh.rotation.z, el: rig.armR.el.rotation.x },
                    { sh: rig.armL.sh.rotation.x, z: rig.armL.sh.rotation.z, el: rig.armL.el.rotation.x },
                ],
            }
            ud.winK = 0
            ud.lastSt = 'win'
        }
        ud.winK = Math.min(1, ud.winK + 0.1)
        const e = 1 - Math.pow(1 - ud.winK, 3)
        const pw = ud.preWin
        q.lean = pw.lean + (q.lean - pw.lean) * e
        q.headX = pw.head + (q.headX - pw.head) * e
        q.arms = q.arms.map((a, i) => ({
            sh: pw.arms[i].sh + (a.sh - pw.arms[i].sh) * e,
            z: pw.arms[i].z + (a.z - pw.arms[i].z) * e,
            el: pw.arms[i].el + (a.el - pw.arms[i].el) * e,
        }))
    } else if (rig.userData) {
        rig.userData.lastSt = st
    }

    const r = rig
    r.body.rotation.x = ease(q.drop) * Math.PI / 2
    r.body.position.y = q.hipY - ease(q.drop) * 0.42
    r.torso.rotation.x = q.lean
    r.head.rotation.x = q.headX
    r.armR.sh.rotation.x = q.arms[0].sh; r.armR.sh.rotation.z = q.arms[0].z; r.armR.el.rotation.x = q.arms[0].el
    r.armL.sh.rotation.x = q.arms[1].sh; r.armL.sh.rotation.z = q.arms[1].z; r.armL.el.rotation.x = q.arms[1].el
    r.legR.hip.rotation.x = q.legs[0].hip; r.legR.kn.rotation.x = q.legs[0].kn
    r.legL.hip.rotation.x = q.legs[1].hip; r.legL.kn.rotation.x = q.legs[1].kn
}

// -- finisher cinematic: per-beat victim pose --------------------------------------
// During the FINISH freeze the loser is scripted through the signature beats
// (grab/stitch/strike/flip/slam/blast/charge/surge/flare). k is 0..1 progress in
// the beat; the pose eases in from the body and is what sells each beat.
export function poseFinisherBeat(rig, kind, k) {
    const e = ease(k)
    const S = {
        grab:   { hipY: -0.16 * e, lean: 0.3 * e, headX: 0.3 * e, drop: 0, arms: [{ sh: -0.9, el: -1.6, z: 0.5 }, { sh: -0.7, el: -1.7, z: -0.45 }], legs: [{ hip: 0.4, kn: -0.6 }, { hip: 0.2, kn: -0.4 }] },
        stitch: { hipY: -0.05, lean: -0.3 * e, headX: -0.55 * e, drop: 0, arms: [{ sh: 0.85, el: -1.0, z: 0.7 }, { sh: 0.75, el: -1.0, z: -0.7 }], legs: [{ hip: -0.25, kn: -0.3 }, { hip: 0.22, kn: -0.35 }] },
        strike: { hipY: -0.05, lean: -0.42 * e, headX: -0.7 * e, drop: 0, arms: [{ sh: 0.95, el: -0.9, z: 0.75 }, { sh: 0.85, el: -0.9, z: -0.75 }], legs: [{ hip: -0.32, kn: -0.32 }, { hip: 0.25, kn: -0.35 }] },
        flip:   { hipY: 0.95 * Math.sin(Math.PI * e), lean: -0.4, headX: -0.3, drop: 0, arms: [{ sh: -1.4, el: -0.4, z: 0.8 }, { sh: -1.2, el: -0.5, z: -0.8 }], legs: [{ hip: 0.9, kn: -1.2 }, { hip: 0.6, kn: -0.9 }] },
        slam:   { hipY: -0.08 * e, lean: 0.2 * e, headX: 0.2 * e, drop: e, arms: [{ sh: 0.9, el: -0.3, z: 0.9 }, { sh: 0.8, el: -0.3, z: -0.9 }], legs: [{ hip: 0.3, kn: -0.4 }, { hip: -0.2, kn: -0.2 }] },
        blast:  { hipY: -0.14 * e, lean: -0.5 * e, headX: -0.5 * e, drop: 0.55 * e, arms: [{ sh: 1.0, el: -0.2, z: 1.0 }, { sh: 0.9, el: -0.2, z: -1.0 }], legs: [{ hip: -0.3, kn: -0.5 }, { hip: 0.3, kn: -0.3 }] },
        charge: { hipY: -0.28 * e, lean: -0.2 * e, headX: -0.15 * e, drop: 0, arms: [{ sh: -0.6, el: -1.8, z: 0.6 }, { sh: -0.5, el: -1.9, z: -0.5 }], legs: [{ hip: 0.6, kn: -1.1 }, { hip: 0.5, kn: -0.9 }] },
        surge:  { hipY: -0.05, lean: -0.4 * e, headX: -0.4 * e, drop: 0.25 * e, arms: [{ sh: 1.1, el: -0.3, z: 0.9 }, { sh: 1.0, el: -0.3, z: -0.9 }], legs: [{ hip: -0.35, kn: -0.35 }, { hip: 0.3, kn: -0.3 }] },
        flare:  { hipY: -0.1 * e, lean: -0.3 * e, headX: -0.3 * e, drop: 0.3 * e, arms: [{ sh: 0.8, el: -0.5, z: 0.8 }, { sh: 0.7, el: -0.5, z: -0.8 }], legs: [{ hip: -0.25, kn: -0.4 }, { hip: 0.25, kn: -0.3 }] },
    }
    const q = S[kind] || S.stitch
    const r = rig
    r.body.rotation.x = ease(q.drop) * Math.PI / 2
    r.body.position.y = q.hipY - ease(q.drop) * 0.42
    r.torso.rotation.x = q.lean
    r.head.rotation.x = q.headX
    r.armR.sh.rotation.x = q.arms[0].sh; r.armR.sh.rotation.z = q.arms[0].z; r.armR.el.rotation.x = q.arms[0].el
    r.armL.sh.rotation.x = q.arms[1].sh; r.armL.sh.rotation.z = q.arms[1].z; r.armL.el.rotation.x = q.arms[1].el
    r.legR.hip.rotation.x = q.legs[0].hip; r.legR.kn.rotation.x = q.legs[0].kn
    r.legL.hip.rotation.x = q.legs[1].hip; r.legL.kn.rotation.x = q.legs[1].kn
}

// -- stage -------------------------------------------------------------------------
export function buildStage(scene, stage) {
    const grp = new THREE.Group()
    const r = mulberry(stage.id.length * 7919 + stage.name.length)
    let moltenFx = null, rainFx = null, sweepFx = null

    // #10277 art pass: the key lit the plane to a value above the fighters'
    // cloth, so the empty foreground out-read the fight. Halve the floor's
    // albedo response (hue-preserving multiplier) — grain and cracks stay,
    // the bodies stop losing the value hierarchy.
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 26), new THREE.MeshStandardMaterial({ map: asphaltTex(stage.ground, stage.groundLine, 1234), color: 0x808080, roughness: 0.92 }))
    floor.rotation.x = -Math.PI / 2; grp.add(floor)

    const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 18), std(0x14141c, { rough: 0.95 }))
    wall.position.set(0, 8, -9); grp.add(wall)

    const fence = new THREE.Mesh(new THREE.PlaneGeometry(46, 5), new THREE.MeshStandardMaterial({ map: fenceTex(), transparent: true, color: 0x7c828e, metalness: 0.25, roughness: 0.8, side: THREE.DoubleSide }))
    fence.position.set(0, 4.5, -6.2); grp.add(fence)
    for (const px of [-14, -7, 0, 7, 14]) {
        const post = limb(CYL, 0.07, 7, std(0x2a2d34, { metal: 0.7 }), px, 3.5, -6.2)
        grp.add(post)
    }

    for (const s of stage.neonSigns) {
        if (!s.label) continue
        const tex = signTex(s.label, `#${s.c.toString(16).padStart(6, '0')}`)
        const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false }))
        m.position.set(s.x, s.y, -8.7); grp.add(m)
        const glow = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: s.c, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
        glow.scale.set(s.w * 1.5, s.h * 2.2, 0.01); glow.position.set(s.x, s.y, -8.8); grp.add(glow)
    }

    if (stage.props === 'dumpster') {
        const ds = new THREE.Group()
        const body = new THREE.Mesh(BOX, std(0x2f4a38, { rough: 0.8, metal: 0.2 })); body.scale.set(3, 1.6, 1.4); ds.add(body)
        const lid = new THREE.Mesh(BOX, std(0x27402f, { rough: 0.8, metal: 0.2 })); lid.scale.set(3.1, 0.15, 1.5); lid.position.y = 0.88; ds.add(lid)
        ds.position.set(-9.5, 0.8, -4.5); grp.add(ds)
        const bag = new THREE.Mesh(CAPS, std(0x1c1e22)); bag.scale.set(0.35, 0.4, 0.35); bag.position.set(-7.6, 0.35, -4.2); grp.add(bag)
        const RN = 90
        const rGeo = new THREE.BufferGeometry()
        const rpos = new Float32Array(RN * 6)
        const rvel = []
        for (let i = 0; i < RN; i++) {
            const x = (r() - 0.5) * 30, y = r() * 10, z = -6 + r() * 7
            rpos[i * 6] = x; rpos[i * 6 + 1] = y; rpos[i * 6 + 2] = z
            rpos[i * 6 + 3] = x - 0.08; rpos[i * 6 + 4] = y - 0.35; rpos[i * 6 + 5] = z
            rvel.push(6 + r() * 5)
        }
        rGeo.setAttribute('position', new THREE.BufferAttribute(rpos, 3))
        const rain = new THREE.LineSegments(rGeo, new THREE.LineBasicMaterial({ color: 0x8fa8c8, transparent: true, opacity: 0.3 }))
        grp.add(rain)
        rainFx = { geo: rGeo, vel: rvel, n: RN, fallen: 0, last: -1 }
    } else if (stage.props === 'girders') {
        const gm = std(0x4a3226, { metal: 0.6, rough: 0.5 })
        for (const px of [-11, 11]) grp.add(limb(CYL, 0.28, 12, gm, px, 6, -7))
        const beam = limb(CYL, 0.22, 24, gm, 0, 11, -7); beam.rotation.z = Math.PI / 2; grp.add(beam)
        const moltenMat = new THREE.MeshBasicMaterial({ color: 0xff7a20, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })
        const molten = new THREE.Mesh(PLANE, moltenMat)
        molten.rotation.x = -Math.PI / 2; molten.position.set(0, 0.03, -5); molten.scale.set(6, 2, 1); grp.add(molten)
        const moltenLight = new THREE.PointLight(0xff6a20, 0, 9, 1.6)
        moltenLight.position.set(0, 1.1, -4)
        grp.add(moltenLight)
        moltenFx = { mat: moltenMat, light: moltenLight }
    } else if (stage.props === 'containers') {
        // #11853 — the docks: a row of containers rusting behind the fence,
        // two stacked at the ends, crane legs framing the slip. Kept clear of
        // the crowd line (z ≈ -7.4..-8) and the lamp row (z = 1.5).
        const cm = [std(0x6a3226, { metal: 0.35, rough: 0.7 }), std(0x2a4a56, { metal: 0.35, rough: 0.7 }), std(0x565632, { metal: 0.35, rough: 0.7 })]
        const spots = [
            [-10.5, 1.25, -6.9, 0], [-4.5, 1.25, -6.9, 1], [4.5, 1.25, -6.9, 2], [10.5, 1.25, -6.9, 1],
            [-10.5, 3.65, -6.9, 2], [10.5, 3.65, -6.9, 0],
        ]
        for (const [cx, cy, cz, ci] of spots) {
            const box = new THREE.Mesh(BOX, cm[ci])
            box.scale.set(5.8, 2.4, 0.9); box.position.set(cx, cy, cz)
            grp.add(box)
        }
        const crane = std(0x3a3f46, { metal: 0.6, rough: 0.5 })
        grp.add(limb(CYL, 0.16, 13.5, crane, -14.5, 6.75, -7.6))
        grp.add(limb(CYL, 0.16, 13.5, crane, 14.5, 6.75, -7.6))
    } else if (stage.props === 'cage') {
        // #11853 — THE PIT, the boss's cage: chain-link side walls closing the
        // pit in and corner posts at the fight-zone edges. The bare-bulb ring
        // overhead hangs from the lamps data, so the cage gets its light free.
        const cageMat = new THREE.MeshStandardMaterial({ map: fenceTex(), transparent: true, color: 0x9aa0ac, metalness: 0.35, roughness: 0.7, side: THREE.DoubleSide })
        const postMat = std(0x2a2d34, { metal: 0.7 })
        for (const sx of [-1, 1]) {
            const side = new THREE.Mesh(new THREE.PlaneGeometry(9, 6.5), cageMat)
            side.rotation.y = sx * Math.PI / 2
            side.position.set(sx * 12.5, 3.25, -0.5)
            grp.add(side)
            for (const pz of [-4.5, 3.5]) grp.add(limb(CYL, 0.1, 7, postMat, sx * 12.5, 3.5, pz))
        }
    } else {
        const wm = std(0x2c3038, { rough: 0.5 })
        for (let i = 0; i < 5; i++) {
            const t = new THREE.Mesh(BOX, wm); t.scale.set(8, 2.2, 0.2); t.position.set(-16 + i * 8, 2.6, -8.5); grp.add(t)
        }
        const train = new THREE.Mesh(BOX, std(0x3a3f4a, { metal: 0.6, rough: 0.35 })); train.scale.set(40, 3, 2); train.position.set(0, 1.9, -7.6); grp.add(train)
        const wins = []
        for (let i = 0; i < 6; i++) {
            const win = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.8 }))
            win.position.set(-15 + i * 6, 2.3, -6.55); win.scale.set(2.4, 1.1, 1); grp.add(win)
            wins.push(win)
        }
        const sweepLight = new THREE.PointLight(0xdce8ff, 0, 18, 1.2)
        sweepLight.position.set(-15, 2.2, -4.5)
        sweepLight.visible = false
        grp.add(sweepLight)
        sweepFx = { light: sweepLight, wins, phase: r() * 30, period: 24 + r() * 12, dur: 4.5, force: -1, prog: -1 }
    }

    const crowd = []
    for (let i = 0; i < 26; i++) {
        const m = new THREE.Mesh(CAPS, std(stage.crowd, { rough: 1 }))
        const px = -13 + i + r() * 0.8
        m.scale.set(0.5, 0.7 + r() * 0.25, 0.4)
        m.position.set(px, 1.1 + (r() > 0.5 ? 0.2 : 0), -7.4 - r() * 0.6)
        crowd.push({ mesh: m, phase: r() * 6.28, speed: 1.4 + r() * 1.6, lit: r() < 0.25 })
        grp.add(m)
        if (r() < 0.3) {
            const ph = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: stage.crowdLit, transparent: true, opacity: 0.95, fog: false }))
            ph.scale.set(0.08, 0.12, 0.02)
            ph.position.set(px + 0.28, 1.5, m.position.z + 0.25)
            crowd[crowd.length - 1].phone = ph
        }
    }

    const lamps = []
    for (const lx of stage.lamps) {
        const pts = new THREE.PointLight(stage.lampColor, 26, 16, 1.8)
        pts.position.set(lx, 5.4, 1.5)
        grp.add(pts)
        const cord = limb(CYL, 0.03, 2.4, std(0x101014), lx, 6.4, 1.5); grp.add(cord)
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.5, 12, 1, true), std(0x1a1c22, { metal: 0.5 }))
        shade.position.set(lx, 4.95, 1.5); grp.add(shade)
        const cone = new THREE.Mesh(new THREE.ConeGeometry(1.6, 4.4, 16, 1, true), new THREE.MeshBasicMaterial({ color: stage.lampColor, transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))
        cone.position.set(lx, 2.55, 1.5); grp.add(cone)
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshBasicMaterial({ color: stage.lampColor, fog: false }))
        bulb.position.set(lx, 4.62, 1.5); grp.add(bulb)
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ color: stage.lampColor, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }))
        halo.scale.set(0.75, 0.75, 1)
        halo.position.set(lx, 4.62, 1.5); grp.add(halo)
        lamps.push({ pts, cone, phase: r() * 6.28, bulb, halo })
    }

    // midground layer (#1106): furniture at a depth between the fighters and
    // the fence — variety beyond the flat backdrop. Each prop is a pivot group
    // at its base so the sync can rock it, and it reacts to the fight: a fighter
    // rushing past, or a forced kick, sends it swaying. Presentation only —
    // nothing here feeds the engine, so netplay hashes are untouched.
    const midItems = (stage.midground || []).map((md) => {
        const g = new THREE.Group()
        g.position.set(md.x, 0, md.z ?? -3.6)
        if (md.t === 'crate') {
            const b = new THREE.Mesh(BOX, std(0x6a5334, { rough: 0.9 })); b.scale.set(1.1, 1.1, 1.1); b.position.y = 0.55; g.add(b)
            const l = new THREE.Mesh(BOX, std(0x57432a, { rough: 0.9 })); l.scale.set(1.14, 0.12, 1.14); l.position.y = 1.12; g.add(l)
        } else if (md.t === 'barrel') {
            const b = limb(CYL, 0.42, 1.15, std(0x3d4c55, { metal: 0.35, rough: 0.55 })); b.position.y = 0.58; g.add(b)
            const band = limb(CYL, 0.43, 0.1, std(0x2b363d, { metal: 0.5 })); band.position.y = 0.95; g.add(band)
        } else if (md.t === 'drum') {
            const b = limb(CYL, 0.5, 0.85, std(0x6a4326, { metal: 0.3, rough: 0.6 })); b.position.y = 0.43; g.add(b)
        } else if (md.t === 'tank') {
            const b = limb(CYL, 0.72, 2.4, std(0x4c3a26, { metal: 0.5, rough: 0.6 })); b.position.y = 1.2; g.add(b)
            const cap = new THREE.Mesh(SPH, std(0x5c4830, { metal: 0.5 })); cap.scale.set(0.72, 0.42, 0.72); cap.position.y = 2.35; g.add(cap)
        } else if (md.t === 'bench') {
            const seat = new THREE.Mesh(BOX, std(0x4c4236, { rough: 0.9 })); seat.scale.set(2.2, 0.12, 0.62); seat.position.y = 0.52; g.add(seat)
            for (const lx of [-0.9, 0.9]) { const leg = new THREE.Mesh(BOX, std(0x3a322a)); leg.scale.set(0.12, 0.52, 0.55); leg.position.set(lx, 0.26, 0); g.add(leg) }
        } else if (md.t === 'booth') {
            const b = new THREE.Mesh(BOX, std(0x35414e, { rough: 0.7 })); b.scale.set(1.6, 2.6, 1.2); b.position.y = 1.3; g.add(b)
            const roof = new THREE.Mesh(BOX, std(0x2a343e)); roof.scale.set(1.85, 0.16, 1.45); roof.position.y = 2.72; g.add(roof)
            const win = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ color: stage.crowdLit, transparent: true, opacity: 0.5 })); win.scale.set(1.05, 0.7, 1); win.position.set(0, 1.7, 0.62); g.add(win)
        } else {
            const cord = limb(CYL, 0.02, 1.4, std(0x101014)); cord.position.y = 1.7; g.add(cord)
            const board = new THREE.Mesh(BOX, std(0x2a2620, { rough: 0.8 })); board.scale.set(1.5, 0.72, 0.08); board.position.y = 0.9; g.add(board)
            const glow = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ color: stage.lampColor, transparent: true, opacity: 0.25 })); glow.scale.set(1.2, 0.5, 1); glow.position.set(0, 0.9, 0.06); g.add(glow)
        }
        const ampl = md.t === 'sign' ? 1.4 : (md.t === 'crate' || md.t === 'barrel') ? 0.8 : 0.5
        const it = { g, x: md.x, phase: r() * 6.28, ampl, base: 0.01 + r() * 0.012 }
        grp.add(g)
        return it
    })
    const midFx = midItems.length ? { items: midItems, n: midItems.length, maxSway: 0, force: 0 } : null

    const N = stage.props === 'girders' ? 90 : 50
    const pGeo = new THREE.BufferGeometry()
    const pos = new Float32Array(N * 3)
    const vel = []
    for (let i = 0; i < N; i++) {
        pos[i * 3] = (r() - 0.5) * 26
        pos[i * 3 + 1] = r() * 8
        pos[i * 3 + 2] = -6 + r() * 5
        vel.push(0.004 + r() * 0.012)
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const pMat = new THREE.PointsMaterial({ color: stage.props === 'girders' ? 0xff8a30 : 0x9aa0b0, size: 0.06, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
    const particles = new THREE.Points(pGeo, pMat)
    grp.add(particles)

    // #9250 art pass: every lit layer of the pit lives behind the fighters —
    // lamps, melt pool, drifting embers, props — so the camera-side floor band
    // read as dead space and the frame had no foreground plane. A sparse field
    // of slow motes drifting through the near light gives the pit its third
    // depth layer. Draw-side only.
    const FN = stage.props === 'girders' ? 30 : 22
    const fGeo = new THREE.BufferGeometry()
    const fPos = new Float32Array(FN * 3)
    const fVel = []
    const fPhase = []
    for (let i = 0; i < FN; i++) {
        fPos[i * 3] = (r() - 0.5) * 18
        fPos[i * 3 + 1] = 0.25 + r() * 3.2
        fPos[i * 3 + 2] = 1.5 + r() * 4.5
        fVel.push(0.002 + r() * 0.005)
        fPhase.push(r() * 6.28)
    }
    fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3))
    const fMat = new THREE.PointsMaterial({ color: stage.props === 'girders' ? 0xffa050 : 0xaab0c0, size: 0.05, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false })
    const fgPoints = new THREE.Points(fGeo, fMat)
    grp.add(fgPoints)
    const fgFx = { points: fgPoints, vel: fVel, phase: fPhase, n: FN }

    // Per-stage key/rim/fog: the stage data always carried these but the pit
    // scene never read them — every pit lit the fighters as silhouettes. These
    // lights ride the stage group, so a stage rebuild retires them whole.
    const key = new THREE.DirectionalLight(stage.key, stage.keyI * 2.7)
    key.position.set(4.5, 7.5, 6.5)
    grp.add(key)
    const rim = new THREE.DirectionalLight(stage.rim, 1.7)
    rim.position.set(-5, 4.5, -6.5)
    grp.add(rim)
    scene.fog = new THREE.FogExp2(stage.fog, stage.fogD)

    scene.add(grp)
    return { grp, crowd, lamps, particles, vel, stage, molten: moltenFx, rain: rainFx, sweep: sweepFx, mid: midFx, fg: fgFx }
}

// -- scene -------------------------------------------------------------------------
export function createScene(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    const scene = new THREE.Scene()
    scene.fog = new THREE.FogExp2(0x0a0c12, 0.05)
    const cam = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 120)
    cam.position.set(0, 2.4, 13)

    // Light story (#8305): the hemisphere was carrying the frame at 1.55 — a
    // flat sky-ground wash that reads as clay on every surface. Drop it, keep
    // the camera fill lower, and push the rim so the fighters' edges carry the
    // separation the pit's darkness used to eat. Draw-side only.
    scene.add(new THREE.HemisphereLight(0x4a5468, 0x1a1408, 1.15))
    // Camera-side soft fill — lifts the camera-side faces (the backs we see)
    // out of the dark so the fighters read as objects, not silhouettes.
    const fill = new THREE.DirectionalLight(0xd6ecff, 0.9)
    fill.position.set(0, 2.6, 9)
    scene.add(fill)
    // Rim edge from behind — separates the fighters' backs off the dark pit.
    // Draw-side only.
    const rim = new THREE.DirectionalLight(0x9fd8e8, 1.7)
    rim.position.set(-2.8, 2.1, -4)
    scene.add(rim)

    const sparks = []
    const sparkGeo = new THREE.SphereGeometry(0.12, 6, 5)
    const shieldGeo = new THREE.TorusGeometry(0.55, 0.05, 6, 22, Math.PI * 1.25)
    const ringGeo = new THREE.TorusGeometry(0.5, 0.035, 6, 24)
    const shardGeo = new THREE.BoxGeometry(0.18, 0.05, 0.02)
    const shieldFx = []
    const shatterFx = []
    // #2334 destructible props + pickups: these views FOLLOW the engine's prop
    // list (the sim owns positions, hp and loot — this only draws them), tip a
    // prop over when it breaks, float the loot orbs, and fly shards on a break.
    const propFx = []
    let breaksTotal = 0
    const propViews = new Map()
    const orbViews = new Map()
    let propSig = null
    const OCT = new THREE.OctahedronGeometry(0.22, 0)
    const makePropView = (p) => {
        const g = new THREE.Group()
        g.position.set(p.x, 0, -1.0)
        let crack = null
        if (p.kind === 'barrel') {
            const b = limb(CYL, 0.42, 1.05, std(0x59402f, { metal: 0.35, rough: 0.55 })); b.position.y = 0.53; g.add(b)
            const band = limb(CYL, 0.44, 0.09, std(0x38271c, { metal: 0.5 })); band.position.y = 0.86; g.add(band)
            const lid = limb(CYL, 0.4, 0.05, std(0x6d5138)); lid.position.y = 1.06; g.add(lid)
        } else {
            const b = new THREE.Mesh(BOX, std(0x6a4f2c, { rough: 0.85 })); b.scale.set(0.95, 0.9, 0.9); b.position.y = 0.45; g.add(b)
            const pl1 = new THREE.Mesh(BOX, std(0x4e3920, { rough: 0.9 })); pl1.scale.set(1.0, 0.11, 0.94); pl1.position.y = 0.62; pl1.rotation.z = 0.5; g.add(pl1)
            const pl2 = new THREE.Mesh(BOX, std(0x4e3920, { rough: 0.9 })); pl2.scale.set(1.0, 0.11, 0.94); pl2.position.y = 0.62; pl2.rotation.z = -0.5; g.add(pl2)
            crack = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: 0x1a1108, transparent: true, opacity: 0.85 }))
            crack.scale.set(0.82, 0.05, 0.94); crack.position.set(0.04, 0.52, 0.02); crack.rotation.z = 0.7
            crack.visible = false
            g.add(crack)
        }
        scene.add(g)
        return { g, crack, broke: -1, dir: 1 }
    }

    return {
        renderer, scene, cam,
        resize(w, h) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() },
        spark(x, y, color) {
            for (let i = 0; i < 6; i++) {
                const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
                const a = Math.random() * Math.PI * 2
                m.position.set(x, y, 0.3)
                // #13245 scout gap: at full 0.12 radius on a 14-frame linear
                // fade these spheres hung in the pit as grey bokeh balls (the
                // pale hit colours mid-fade read as lens smudge). Stretch each
                // one into a streak along its own velocity and burn it out in
                // 10 frames — a flash of impact, not a floating ball.
                m.scale.set(0.62, 0.16, 0.16)
                m.rotation.z = a
                scene.add(m)
                sparks.push({ mesh: m, t: 10, vx: Math.cos(a) * 0.06, vy: Math.sin(a) * 0.05 + 0.03 })
            }
        },
        shield(x, dir, color) {
            const m = new THREE.Mesh(shieldGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }))
            m.position.set(x + (dir >= 0 ? 0.5 : -0.5), 1.35, 0.45)
            m.rotation.z = dir >= 0 ? -Math.PI * 0.625 : Math.PI * 0.375
            scene.add(m)
            shieldFx.push({ mesh: m, t: SHIMMER_FRAMES })
        },
        shatter(x, y) {
            const mk = (geo) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x39d8c8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }))
            const ring = mk(ringGeo)
            ring.position.set(x, y, 0.45)
            scene.add(ring)
            const shards = []
            for (let i = 0; i < guardShatter(1).ticks; i++) {
                const a = (i / guardShatter(1).ticks) * Math.PI * 2
                const s = mk(shardGeo)
                s.rotation.z = a
                s.position.set(x, y, 0.45)
                scene.add(s)
                shards.push({ mesh: s, ux: Math.cos(a), uy: Math.sin(a) * 0.8 })
            }
            shatterFx.push({ ring, shards, t: SHATTER_FRAMES, x, y })
        },
        fxCount() { return { shields: shieldFx.length, bursts: shatterFx.length, propBreaks: propFx.length, breaksTotal, propsLive: propViews.size, orbsLive: orbViews.size } },
        // #2334: the sim says a prop broke — splinter it. Shards fly away from
        // the hitter (dir), the standing view tips over that way too.
        propBreak(x, kind, dir = 1) {
            breaksTotal++
            for (const v of propViews.values()) {
                if (v.broke < 0 && Math.abs(v.g.position.x - x) < 0.35) { v.dir = dir; v.broke = Math.max(v.broke, 0) }
            }
            const col = kind === 'barrel' ? 0x59402f : 0x6a4f2c
            for (let i = 0; i < 7; i++) {
                const m = new THREE.Mesh(BOX, new THREE.MeshStandardMaterial({ color: col, rough: 0.8, metalness: 0.2, transparent: true }))
                m.scale.set(0.2 + Math.random() * 0.16, 0.09 + Math.random() * 0.11, 0.15)
                m.position.set(x, 0.4 + Math.random() * 0.6, -0.7)
                scene.add(m)
                propFx.push({ mesh: m, vx: dir * (0.04 + Math.random() * 0.09), vy: 0.03 + Math.random() * 0.07, vr: (Math.random() - 0.5) * 0.3, t: 26 })
            }
            for (let i = 0; i < 4; i++) {
                const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: kind === 'barrel' ? 0xffb050 : 0xd8c090, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
                const a = Math.random() * Math.PI * 2
                m.position.set(x, 0.6, -0.5)
                scene.add(m)
                propFx.push({ mesh: m, vx: Math.cos(a) * 0.05, vy: 0.03 + Math.abs(Math.sin(a)) * 0.05, vr: 0, t: 16 })
            }
        },
        // an orb banked: teal ring pulse at the collector
        collectOrb(x, y = 0.85) {
            const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x68ffe0, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }))
            ring.position.set(x, y, -0.4)
            scene.add(ring)
            propFx.push({ mesh: ring, ring: true, t: 16 })
        },
        sync(m, rigs, stageFx, tSec, shake, cine) {
            const [fa, fb] = m.fighters
            const mid = (fa.x + fb.x) / 2
            const dist = Math.abs(fa.x - fb.x)
            // #10277 art pass: the fight owned the smallest, darkest part of the
            // frame — a 10.5+ z pull put the fighters at a third of the height
            // over a lit asphalt band that out-valued them. Push in and drop the
            // eye so the bodies carry the frame; the floor keeps its grain.
            const baseZ = clamp(8.3 + dist * 0.6, 8.3, 12.5)
            // portrait aspects keep the old far pull: the push-in may not clip a
            // fighter out of a narrow frame (fitZ caps at the old 15.5 max).
            const fitZ = Math.min(15.5, (dist + 2.2) / (0.5359 * cam.aspect))
            cam.position.x = mid
            cam.position.z = Math.max(5.5, Math.max(baseZ, fitZ) - (cine ? cine.zoom : 0))
            cam.position.y = 2.1 + (shake || 0) * 0.04 - (cine ? 0.5 * Math.sin(Math.PI * (cine.k || 0)) : 0)
            cam.lookAt(mid, 1.3, 0)
            if (shake) {
                cam.position.x += (Math.random() - 0.5) * shake * 0.06
                cam.position.y += (Math.random() - 0.5) * shake * 0.04
            }
            for (let i = 0; i < 2; i++) {
                const f = m.fighters[i], rig = rigs[i]
                if (rig.hitHint && f.st !== 'hitstun' && f.st !== 'hitair') rig.hitHint = null
                rig.root.position.x = f.x
                rig.root.rotation.y = rigYaw(f.facing)
                if (cine && cine.side === i) poseFinisherBeat(rig, cine.kind, cine.k)
                else poseFighter(rig, f, tSec)
                rig.shadow.position.x = f.x
                const air = clamp(1 - f.y * 0.25, 0.4, 1)
                rig.shadow.scale.set(1.15 * f.def.build.bulk * air, 1.85 * air, 1)
                rig.shadow.material.opacity = 0.42 * air
            }
            // #2334 — props follow the sim: rebuild views on layout change
            // (round respawn), tip broken ones over, float the loot orbs.
            if (m.props) {
                const sig = m.props.map((p) => p.id + ':' + p.x.toFixed(2)).join('|')
                if (sig !== propSig) {
                    propSig = sig
                    for (const v of propViews.values()) scene.remove(v.g)
                    propViews.clear()
                    for (const p of m.props) propViews.set(p.id, makePropView(p))
                }
                for (const p of m.props) {
                    const v = propViews.get(p.id)
                    if (!v) continue
                    if (p.broken) {
                        if (v.broke < 0) { v.broke = 0; v.dir = p.x >= 0 ? 1 : -1 }
                        const k = Math.min(1, ++v.broke / 14)
                        v.g.rotation.z = v.dir * 1.15 * k * k
                        v.g.position.y = -0.25 * k
                        v.g.scale.setScalar(1 - 0.45 * k)
                        if (k >= 1) v.g.visible = false
                    } else if (v.crack) v.crack.visible = p.hp <= 1
                }
                const liveIds = new Set(m.orbs.map((o) => o.id))
                for (const [id, v] of orbViews) {
                    if (!liveIds.has(id)) { scene.remove(v.mesh); scene.remove(v.halo); orbViews.delete(id) }
                }
                for (const o of m.orbs) {
                    let v = orbViews.get(o.id)
                    if (!v) {
                        const mesh = new THREE.Mesh(OCT, new THREE.MeshBasicMaterial({ color: 0x68ffe0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
                        const halo = new THREE.Mesh(SPH, new THREE.MeshBasicMaterial({ color: 0x2fd8c0, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }))
                        halo.scale.setScalar(1.7)
                        scene.add(mesh); scene.add(halo)
                        v = { mesh, halo }; orbViews.set(o.id, v)
                    }
                    v.mesh.position.set(o.x, o.y + Math.sin(tSec * 3.1 + o.x) * 0.08, -0.6)
                    v.halo.position.copy(v.mesh.position)
                    v.mesh.rotation.y = tSec * 2.2
                    v.mesh.rotation.x = tSec * 1.4
                    const fade = o.ttl < 60 ? o.ttl / 60 : 1
                    v.mesh.material.opacity = (0.75 + 0.25 * Math.sin(tSec * 8)) * fade
                    v.halo.material.opacity = 0.25 * fade
                }
            }
            if (stageFx) {
                // #2158 — PERFECT crowd beat: a PERFECT verdict flares the pit
                // for ~0.5 s (stageFx.flareUntil set by the cabinet) — phones
                // blaze to full and every silhouette bobs harder, decaying out.
                const flareT = stageFx.flareUntil ? Math.max(0, Math.min(1, (stageFx.flareUntil - performance.now()) / 500)) : 0
                stageFx.flare = flareT
                for (const c of stageFx.crowd) {
                    c.mesh.position.y += Math.sin(tSec * c.speed + c.phase) * 0.0025 + flareT * 0.004 * Math.sin(tSec * 21 + c.phase)
                    if (c.phone) c.phone.material.opacity = Math.max(0.5 + 0.5 * Math.abs(Math.sin(tSec * (c.speed * 0.5) + c.phase)), flareT)
                }
                for (const l of stageFx.lamps) {
                    const fl = 0.85 + 0.15 * Math.sin(tSec * 9 + l.phase) * (Math.sin(tSec * 0.7) > 0.9 ? 1 : 0.25)
                    l.pts.intensity = 26 * fl
                    l.cone.material.opacity = 0.05 * fl
                }
                const pos = stageFx.particles.geometry.attributes.position
                for (let i = 0; i < stageFx.vel.length; i++) {
                    pos.array[i * 3 + 1] += stageFx.vel[i]
                    if (pos.array[i * 3 + 1] > 9) { pos.array[i * 3 + 1] = 0.2; pos.array[i * 3] = (Math.random() - 0.5) * 26 }
                }
                pos.needsUpdate = true
                if (stageFx.fg) {
                    // foreground motes: slow rise with a lazy lateral sway so the
                    // near band breathes instead of sitting flat (#9250)
                    const fp = stageFx.fg.points.geometry.attributes.position
                    for (let i = 0; i < stageFx.fg.n; i++) {
                        fp.array[i * 3 + 1] += stageFx.fg.vel[i]
                        fp.array[i * 3] += Math.sin(tSec * 0.6 + stageFx.fg.phase[i]) * 0.0015
                        if (fp.array[i * 3 + 1] > 4.2) { fp.array[i * 3 + 1] = 0.25; fp.array[i * 3] = (Math.random() - 0.5) * 18 }
                    }
                    fp.needsUpdate = true
                }
                if (stageFx.molten) {
                    // the melt breathes: a slow pulse under a fast shimmer, and
                    // the pool's light falls on the floor and the fighters
                    const pulse = 0.5 + 0.5 * Math.sin(tSec * 1.4)
                    const flick = Math.sin(tSec * 13.7) * Math.sin(tSec * 5.1)
                    const e = 0.3 + 0.45 * pulse + 0.25 * flick
                    stageFx.molten.mat.opacity = 0.3 + 0.4 * e
                    stageFx.molten.light.intensity = 6 + 22 * e
                }
                if (stageFx.rain) {
                    const rn = stageFx.rain
                    const d = Math.max(0, Math.min(0.1, tSec - (rn.last >= 0 ? rn.last : tSec)))
                    rn.last = tSec
                    const rp = rn.geo.attributes.position
                    for (let i = 0; i < rn.n; i++) {
                        const dy = rn.vel[i] * d
                        rp.array[i * 6] -= dy * 0.22
                        rp.array[i * 6 + 1] -= dy
                        rp.array[i * 6 + 3] -= dy * 0.22
                        rp.array[i * 6 + 4] -= dy
                        if (rp.array[i * 6 + 4] < 0.1) {
                            const nx = (Math.random() - 0.5) * 30
                            const ny = 9 + Math.random() * 1.5
                            rp.array[i * 6] = nx; rp.array[i * 6 + 1] = ny
                            rp.array[i * 6 + 3] = nx - 0.08; rp.array[i * 6 + 4] = ny - 0.35
                        }
                        rn.fallen += dy
                    }
                    rp.needsUpdate = true
                }
                if (stageFx.sweep) {
                    // a train passes the platform every so often: its headlight
                    // sweeps across the pit and the car windows flash bright
                    const s = stageFx.sweep
                    let t = -1
                    if (s.force >= 0) { t = tSec - s.force; if (t >= s.dur) s.force = -1 }
                    if (t < 0) { const cy = (tSec + s.phase) % s.period; if (cy < s.dur) t = cy }
                    if (t >= 0) {
                        const k = t / s.dur
                        s.light.visible = true
                        s.light.position.x = -15 + k * 30
                        s.light.intensity = 34 * Math.sin(Math.PI * k)
                        for (const w of s.wins) w.material.opacity = 0.75 + 0.25 * Math.sin(Math.PI * k)
                        s.prog = k
                    } else {
                        s.light.visible = false
                        s.prog = -1
                    }
                }
                if (stageFx.mid) {
                    // the midground lives: a wall-clock breeze, plus a kick when a
                    // fighter rushes past or a forced kick lands. Presentation only.
                    const md = stageFx.mid
                    md.maxSway = 0
                    if (md.force > 0) md.force *= 0.85
                    for (const it of md.items) {
                        let kick = 0
                        for (const f of m.fighters) {
                            const prox = clamp(1 - Math.abs(f.x - it.x) / 4.5, 0, 1)
                            kick = Math.max(kick, prox * Math.min(1, Math.abs(f.vx || 0) / 1.6))
                        }
                        kick = Math.max(kick, Math.min(1, md.force || 0))
                        const sway = Math.sin(tSec * 1.6 + it.phase) * it.base + kick * 0.12 * it.ampl
                        it.g.rotation.z = sway
                        md.maxSway = Math.max(md.maxSway, Math.abs(sway))
                    }
                }
            }
            for (let i = sparks.length - 1; i >= 0; i--) {
                const s = sparks[i]
                s.t--
                s.mesh.position.x += s.vx; s.mesh.position.y += s.vy; s.vy -= 0.004
                s.mesh.material.opacity = s.t / 10
                if (s.t <= 0) { scene.remove(s.mesh); sparks.splice(i, 1) }
            }
            for (let i = propFx.length - 1; i >= 0; i--) {
                const s = propFx[i]
                s.t--
                if (s.ring) {
                    const k = 1 - s.t / 16
                    s.mesh.scale.setScalar(1 + k * 1.8)
                    s.mesh.material.opacity = 0.8 * (s.t / 16)
                } else {
                    if (s.vy !== undefined) { s.vy -= 0.004; s.mesh.position.x += s.vx; s.mesh.position.y += s.vy }
                    if (s.vr) s.mesh.rotation.z += s.vr
                    s.mesh.material.opacity = clamp(s.t / 26, 0, 1)
                }
                if (s.t <= 0) { scene.remove(s.mesh); propFx.splice(i, 1) }
            }
            for (let i = shieldFx.length - 1; i >= 0; i--) {
                const s = shieldFx[i]
                const g = guardShimmer(s.t / SHIMMER_FRAMES)
                s.mesh.material.opacity = g.a
                s.mesh.scale.set(g.r / 0.55, g.r / 0.55, 1)
                s.t--
                if (s.t <= 0) { scene.remove(s.mesh); shieldFx.splice(i, 1) }
            }
            for (let i = shatterFx.length - 1; i >= 0; i--) {
                const s = shatterFx[i]
                const g = guardShatter(s.t / SHATTER_FRAMES)
                s.ring.material.opacity = g.a * 0.9
                s.ring.scale.set(g.ring / 0.5, g.ring / 0.5, 1)
                for (const sh of s.shards) {
                    sh.mesh.material.opacity = g.a
                    sh.mesh.position.set(s.x + sh.ux * g.spread, s.y + sh.uy * g.spread, 0.45)
                }
                s.t--
                if (s.t <= 0) {
                    scene.remove(s.ring)
                    for (const sh of s.shards) scene.remove(sh.mesh)
                    shatterFx.splice(i, 1)
                }
            }
        },
        render() { renderer.render(scene, cam) },
    }
}
