// TIDEBELL — everyone and everything, modelled by hand in code.
import * as THREE from 'three'
import { Kit, clay, mat } from './kit.js'

const { sin, cos, PI, min, max, abs } = Math
const lerp = (a, b, k) => a + (b - a) * k
const ease = (t) => t * t * (3 - 2 * t)
const seg = (t, a, b) => max(0, min(1, (t - a) / (b - a)))

// A rig is a tree of named joints; each may carry a mesh made with a Kit.
class Rig {
    constructor(o = {}) { this.root = new THREE.Group(); this.j = {}; this.m = clay({ rough: o.rough ?? 0.72, metal: o.metal, rim: o.rim ?? 0.34, peek: false, side: o.side }); this.u = this.m.userData.u }
    joint(name, parent, p = [0, 0, 0], build) {
        const g = new THREE.Group(); g.position.set(...p); (parent ? this.j[parent] : this.root).add(g); this.j[name] = g
        if (build) { const k = new Kit(); build(k); const me = new THREE.Mesh(k.geo(), this.m); me.castShadow = true; me.receiveShadow = true; g.add(me) }
        return g
    }
    glass(name, color, build, op = 0.55) { const k = new Kit(); build(k); const me = new THREE.Mesh(k.geo(), clay({ alpha: op, rim: 1.1, rough: 0.2, peek: false })); me.renderOrder = 3; this.j[name].add(me); (this.g ||= []).push(me.material); return me }
    dispose() { this.root.traverse((o) => { if (o.geometry) o.geometry.dispose() }); this.m.dispose(); for (const g of this.g || []) g.dispose() }
}

// a strip of cloth that remembers where it was
export class Ribbon {
    constructor(n, w, len, color, tip) {
        this.n = n; this.w = w; this.d = len / n
        this.p = Array.from({ length: n + 1 }, () => new THREE.Vector3()); this.q = this.p.map((v) => v.clone()); this.side = new THREE.Vector3(1, 0, 0)
        const g = this.g = new THREE.BufferGeometry(), a = new THREE.Color(color), b = new THREE.Color(tip || color), col = [], ax = [], ix = []
        for (let i = 0; i <= n; i++) { const c = a.clone().lerp(b, i > n - 2 ? 1 : 0); for (let k = 0; k < 2; k++) { col.push(c.r, c.g, c.b); ax.push(0, 0) } if (i < n) { const o = i * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) } }
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aux', new THREE.Float32BufferAttribute(ax, 2)); g.setIndex(ix)
        this.mesh = new THREE.Mesh(g, clay({ side: THREE.DoubleSide, rim: 0.3, peek: false })); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.fresh = true
    }
    step(at, side, wind, t, floor) {
        const { p, q, n, d } = this
        if (this.fresh || p[0].distanceToSquared(at) > 9) { for (let i = 0; i <= n; i++) { p[i].copy(at); p[i].y -= i * d; q[i].copy(p[i]) } this.fresh = false }
        for (let i = 1; i <= n; i++) { const v = p[i], o = q[i], x = v.x, y = v.y, z = v.z; v.x += (v.x - o.x) * 0.9 + wind.x + sin(t * 5 + i * 0.9) * 0.0016 * i; v.y += (v.y - o.y) * 0.9 - 0.0052 + sin(t * 6.3 + i) * 0.0012 * i; v.z += (v.z - o.z) * 0.9 + wind.z + cos(t * 4.2 + i * 0.8) * 0.0016 * i; o.set(x, y, z); if (v.y < floor + 0.04) v.y = floor + 0.04 }
        p[0].copy(at)
        for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) { const a = p[i], b = p[i + 1], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1, e = (l - d) / l; if (i === 0) { b.x -= dx * e; b.y -= dy * e; b.z -= dz * e } else { const h = e * 0.5; a.x += dx * h; a.y += dy * h; a.z += dz * h; b.x -= dx * h; b.y -= dy * h; b.z -= dz * h } }
        const P = this.g.attributes.position, N = this.g.attributes.normal
        for (let i = 0; i <= n; i++) { const w = this.w * (0.7 + 0.5 * i / n) * 0.5, tw = sin(t * 3 + i * 0.7) * 0.3; const sx = side.x * w, sz = side.z * w; P.setXYZ(i * 2, p[i].x - sx, p[i].y - tw * w, p[i].z - sz); P.setXYZ(i * 2 + 1, p[i].x + sx, p[i].y + tw * w, p[i].z + sz); N.setXYZ(i * 2, -side.z * 0.5, 0.8, side.x * 0.5); N.setXYZ(i * 2 + 1, -side.z * 0.5, 0.8, side.x * 0.5) }
        P.needsUpdate = N.needsUpdate = true
    }
}

const eyes = (k, y, z, gap, s, c = '#241a22') => { for (const x of [-gap, gap]) { k.ball(c, [x, y, z], [s * 0.72, s, s * 0.45]); k.ball('#ffffff', [x + s * 0.2, y + s * 0.35, z + s * 0.38], s * 0.24, { em: 0.5 }) } }

// ---------------------------------------------------------------- WREN
export function makeHero() {
    const R = new Rig({ rim: 0.75 })
    const SK = '#f0b98d', COAT = '#2f6f7a', LIN = '#f3e3c4', HAIR = '#4a2b25', BOOT = '#6b3f2a', GOLD = '#e8b04a'
    R.joint('hips', null, [0, 0.36, 0], (k) => { k.lathe(COAT, [0, -0.13, 0], [[0.235, 0], [0.24, 0.03], [0.17, 0.2], [0.13, 0.24]], { top: '#3f8b90' }); k.torus('#8a5632', [0, 0.06, 0], 0.158, 0.026, { r: [PI / 2, 0, 0] }); k.box(GOLD, [0, 0.06, 0.165], [0.07, 0.06, 0.03]) })
    R.joint('chest', 'hips', [0, 0.12, 0], (k) => { k.lathe(COAT, [0, -0.04, 0], [[0.145, 0], [0.175, 0.09], [0.165, 0.2], [0.09, 0.27], [0.03, 0.29]], { top: '#3f8b90' }); k.box(LIN, [0, 0.1, 0.13], [0.11, 0.24, 0.09]); k.tube('#8a5632', [[-0.14, 0.22, 0.05], [-0.02, 0.12, 0.185], [0.15, -0.02, 0.09]], 0.017) })
    R.joint('head', 'chest', [0, 0.27, 0], (k) => {
        k.ball(SK, [0, 0.2, 0], [0.235, 0.225, 0.22], { d: 20 })
        k.ball(SK, [-0.225, 0.18, 0], [0.04, 0.055, 0.035]); k.ball(SK, [0.225, 0.18, 0], [0.04, 0.055, 0.035])
        k.ball('#e89a76', [-0.125, 0.135, 0.175], [0.042, 0.026, 0.02]); k.ball('#e89a76', [0.125, 0.135, 0.175], [0.042, 0.026, 0.02]); k.ball('#e0a077', [0, 0.165, 0.222], [0.022, 0.018, 0.02])
        k.box('#a85a4a', [0, 0.095, 0.2], [0.06, 0.012, 0.012])
        // hair: a cap and a dozen unruly locks, one of them gone white
        k.ball(HAIR, [0, 0.245, -0.035], [0.252, 0.225, 0.235], { d: 18 })
        for (const [x, y, z, rx, rz, l, c] of [[-0.15, 0.36, 0.13, 1.9, 0.5, 0.2], [-0.05, 0.4, 0.16, 2.0, 0.15, 0.2], [0.07, 0.4, 0.155, 1.95, -0.25, 0.2, '#f4ead8'], [0.16, 0.35, 0.12, 1.9, -0.6, 0.19], [-0.24, 0.22, 0.03, 2.8, 0.4, 0.22], [0.24, 0.22, 0.03, 2.8, -0.4, 0.22], [0, 0.46, -0.05, -0.5, 0.1, 0.22], [0.12, 0.42, -0.12, -0.9, -0.5, 0.2], [-0.13, 0.42, -0.1, -0.8, 0.6, 0.2], [-0.12, 0.12, -0.2, -2.6, 0.2, 0.2], [0.12, 0.12, -0.2, -2.6, -0.2, 0.2], [0, 0.1, -0.23, -2.7, 0, 0.22]]) k.cone(c || HAIR, [x, y, z], 0.075, l, { r: [rx, 0, rz], d: 7, top: c ? '#ffffff' : '#6a3d30' })
    })
    R.joint('lids', 'head', [0, 0.195, 0.2], (k) => eyes(k, 0, 0, 0.082, 0.046))
    for (const [n, x] of [['L', 0.17], ['R', -0.17]]) {
        R.joint('arm' + n, 'chest', [x, 0.2, 0], (k) => { k.ball('#3f8b90', [0, 0, 0], 0.068); k.cyl(COAT, [0, -0.08, 0], 0.052, 0.062, 0.16) })
        R.joint('fore' + n, 'arm' + n, [0, -0.16, 0], (k) => { k.cyl(LIN, [0, -0.05, 0], 0.048, 0.054, 0.11); k.ball(SK, [0, -0.135, 0], 0.057) })
        R.joint('leg' + n, 'hips', [x * 0.5, -0.07, 0], (k) => k.cyl('#54402f', [0, -0.08, 0], 0.06, 0.075, 0.17))
        R.joint('shin' + n, 'leg' + n, [0, -0.16, 0], (k) => { k.cyl(BOOT, [0, -0.05, 0], 0.062, 0.066, 0.12); k.ball(BOOT, [0, -0.105, 0.035], [0.068, 0.045, 0.105]); k.torus('#9a6238', [0, 0.01, 0], 0.062, 0.014, { r: [PI / 2, 0, 0] }) })
    }
    R.joint('hand', 'foreR', [0, -0.14, 0.02])
    const heads = [
        (k) => { k.cyl('#7a4e31', [0, 0.22, 0], 0.022, 0.026, 0.86, { d: 8 }); k.box('#a9774a', [0, 0.62, 0], [0.17, 0.19, 0.34], { b: 0.2 }); k.torus(GOLD, [0, 0.62, 0.11], 0.1, 0.014, { s: [1, 1.1, 1] }); k.torus(GOLD, [0, 0.62, -0.11], 0.1, 0.014, { s: [1, 1.1, 1] }) },
        (k) => { k.cyl('#5f3a27', [0, 0.22, 0], 0.022, 0.026, 0.86, { d: 8 }); k.box('#d79a3c', [0, 0.62, 0], [0.19, 0.2, 0.4], { b: 0.16, top: '#ffd47a' }); k.cyl('#b87a2c', [0, 0.62, 0.21], 0.11, 0.09, 0.05, { r: [PI / 2, 0, 0] }); k.cyl('#b87a2c', [0, 0.62, -0.21], 0.09, 0.11, 0.05, { r: [PI / 2, 0, 0] }) },
        (k) => { k.cyl('#3a2c3c', [0, 0.22, 0], 0.022, 0.028, 0.88, { d: 8 }); k.ico('#58e0e6', [0, 0.64, 0], [0.13, 0.15, 0.27], { flat: true, d: 0, em: 0.5, top: '#d8ffff' }); k.torus(GOLD, [0, 0.64, 0], 0.13, 0.02) },
    ]
    heads.forEach((b, i) => { R.joint('st' + i, 'hand', [0, 0, 0], b); R.j['st' + i].rotation.x = PI / 2 })
    R.joint('bell', 'foreL', [0, -0.15, 0.03], (k) => { k.cyl('#7a4e31', [0, 0.02, 0], 0.018, 0.018, 0.09); k.lathe('#f0bd55', [0, -0.17, 0], [[0.095, 0], [0.085, 0.02], [0.062, 0.07], [0.05, 0.12], [0.02, 0.145], [0, 0.146]], { em: 0.12, top: '#ffe09a' }); k.ball('#8a5a20', [0, -0.17, 0], 0.022) })
    R.joint('cape', 'chest', [0, 0.2, -0.1], (k) => { k.add(new THREE.SphereGeometry(0.33, 16, 10, PI, PI, 0.35, 1.5), '#5a6673', mat([0, -0.24, 0.06], [0.1, 0, 0], [0.95, 1.5, 0.75]), { top: '#8b98a5' }); k.ball('#f3ead8', [-0.12, 0.03, 0.09], [0.06, 0.045, 0.05]); k.ball('#f3ead8', [0.12, 0.03, 0.09], [0.06, 0.045, 0.05]) })
    R.joint('hook', 'hips', [-0.17, 0.02, -0.04], (k) => { k.torus('#c8a26a', [0, 0, 0], 0.075, 0.022, { r: [0, PI / 2, 0] }); k.cone('#c9d3da', [0, 0.02, 0.1], 0.03, 0.12, { r: [PI / 2, 0, 0] }) })
    R.joint('anchor', 'chest', [0, 0.05, -0.2], (k) => { k.cyl('#59636f', [0, 0, 0], 0.03, 0.03, 0.5); k.torus('#59636f', [0, 0.27, 0], 0.06, 0.02); k.torus('#6d7884', [0, -0.1, 0], 0.19, 0.035, { arc: PI, r: [0, 0, PI] }); k.box('#59636f', [0, 0.15, 0], [0.26, 0.045, 0.045]) }); R.j.anchor.rotation.z = 0.6
    R.joint('cat', 'head', [0.02, 0.44, -0.12], (k) => { k.ball('#e88a3a', [0, 0.05, 0], [0.12, 0.09, 0.14]); k.ball('#f09a48', [0, 0.13, 0.11], 0.085); k.cone('#e88a3a', [-0.05, 0.215, 0.11], 0.032, 0.07); k.cone('#e88a3a', [0.05, 0.215, 0.11], 0.032, 0.07); eyes(k, 0.135, 0.185, 0.034, 0.018); k.tube('#e88a3a', [[0, 0.05, -0.12], [0.08, 0.1, -0.2], [0.05, 0.22, -0.22]], 0.026) })
    R.scarf = new Ribbon(11, 0.22, 0.95, '#e8573f', '#ffd9a0')
    R.joint('knot', 'chest', [0, 0.25, 0], (k) => { k.torus('#e8573f', [0, 0, 0], 0.115, 0.05, { r: [PI / 2 + 0.12, 0, 0], d: 9 }); k.ball('#d94c36', [0.05, -0.01, -0.13], 0.05) })
    const J = R.j, st = { yaw: 0, sq: 1, t: 0, lean: 0 }
    const wp = new THREE.Vector3(), side = new THREE.Vector3(), wind = new THREE.Vector3()
    R.update = (s, dt, time) => {
        const h = s.hero, it = s.items, f = s.flags
        const ty = Math.atan2(h.fx, h.fy); let d = ty - st.yaw; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI
        st.yaw += d * min(1, dt * 18); st.lean = lerp(st.lean, max(-0.3, min(0.3, d * 0.5)), min(1, dt * 10))
        const mv = h.moving, w = (st.t += dt * (h.swim ? 6 : 13.5) * (0.25 + mv)), S = sin(w) * mv, T = h.t
        R.root.rotation.set(0, st.yaw, 0)
        for (const n of ['st0', 'st1', 'st2']) J[n].visible = n === 'st' + it.striker
        J.bell.visible = !!f.bell; J.cape.visible = it.cloak; J.hook.visible = it.harpoon && h.act !== 'throw'; J.anchor.visible = it.anchor && h.act !== 'slam'; J.cat.visible = !!f.cat && !f.catDone
        const idle = sin(time * 2.2) * 0.02
        // pose: every joint gets a target each frame, then we settle towards it
        const P = { hy: 0.36 + abs(cos(w)) * 0.035 * mv + idle * 0.3, hx: mv * 0.14, hr: 0, cx: idle, cy: S * 0.12, hdx: -mv * 0.08, lL: S * 0.85, lR: -S * 0.85, sL: max(0, -sin(w - 0.9)) * 0.9 * mv, sR: max(0, sin(w - 0.9)) * 0.9 * mv, aL: -S * 0.75, aLz: 0.16, aR: S * 0.2 - 0.3, aRz: -0.22, eL: -0.35 - mv * 0.3, eR: -1.5 + S * 0.1, hand: -0.5, spin: 0 }
        let k = min(1, dt * 16)
        if (h.swim) { P.hx = 0.9; P.hy = 0.42 + sin(time * 3) * 0.03; P.lL = 0.3 + sin(time * 9) * 0.35; P.lR = 0.3 - sin(time * 9) * 0.35; P.aL = -2.2 + sin(w) * 0.9; P.aR = -2.2 - sin(w) * 0.9; P.hdx = -0.75; P.hand = -1.2 }
        if (h.act === 'swing') {
            const c = h.combo, q = c === 3 ? ease(seg(T, 5, 14)) : ease(seg(T, 2, 9)); k = 1
            if (c === 1) { P.cy = lerp(-0.9, 1.0, q); P.aR = -1.45; P.aRz = lerp(-1.5, 1.1, q); P.eR = -0.15; P.hand = 0.1 } else if (c === 2) { P.cy = lerp(1.0, -0.9, q); P.aR = -1.45; P.aRz = lerp(1.1, -1.4, q); P.eR = -0.15; P.hand = 0.1 } else { P.aR = lerp(-3.4, -0.55, q); P.aL = lerp(-3.2, -0.7, q); P.hx = lerp(-0.35, 0.65, q); P.hy = 0.36 + sin(seg(T, 0, 14) * PI) * 0.3; P.eR = -0.2; P.hand = 0.15; P.aLz = -0.35 }
            P.lL = 0.5; P.lR = -0.45; P.sR = 0.4
        } else if (h.act === 'spin') { k = 1; P.spin = ease(seg(T, 0, 22)) * PI * 4; P.aR = -1.5; P.aRz = -1.3; P.eR = 0; P.hand = 0; P.aL = -1.3; P.aLz = 1.2 } else if (h.act === 'roll') { k = 1; R.root.rotation.set(0, st.yaw, 0); P.hy = 0.3; P.roll = seg(T, 0, 18) * PI * 2; P.lL = P.lR = -1.6; P.sL = P.sR = 1.9; P.aL = P.aR = -1.3; P.hx = 0.6; P.hdx = 0.5 } else if (h.act === 'slam') { const q = ease(seg(T, 9, 17)); k = 1; P.aR = P.aL = lerp(-3.1, -0.4, q); P.aRz = 0.25; P.aLz = -0.25; P.hx = lerp(-0.45, 0.7, q); P.hy = 0.36 + sin(seg(T, 0, 17) * PI) * 0.45 - q * 0.08; P.lL = 0.5; P.lR = -0.4 } else if (h.act === 'throw') { const q = ease(seg(T, 0, 6)); P.aR = -1.5; P.aRz = lerp(-0.9, 0.1, q); P.eR = 0; P.cy = lerp(-0.5, 0.4, q); P.hand = 0.2 } else if (h.act === 'zip') { P.aR = -2.8; P.aL = -2.6; P.lL = 0.7; P.lR = 0.4; P.hx = 0.5 } else if (h.act === 'ring' || h.act === 'long') { const q = h.act === 'long' ? 1 : seg(T, 0, 7); P.aL = lerp(0, -2.75, ease(q)) + sin(time * 26) * 0.2 * q; P.aLz = 0.2; P.eL = -0.2; P.hdx = -0.3; P.hx = -0.1 } else if (h.hold > 10) { P.aL = -1.6 - min(1.2, h.hold * 0.02) + sin(time * 40) * 0.03; P.eL = -0.4 } else if (h.charge > 14) { const q = min(1, (h.charge - 14) / 26); P.cy = -0.9 * q; P.aR = -1.2; P.aRz = -1.2 * q; P.hand = 0; P.hy -= 0.05 * q; P.lL = 0.35; P.lR = -0.35 }
        if (h.hurt > 0) { P.hx = -0.45; P.aL = P.aR = -1.1; P.aLz = 0.9; P.aRz = -0.9 }
        if (s.deadT > 0) { P.hx = 1.45; P.hy = 0.14; P.hdx = 0.3; P.lL = P.lR = 0; P.aL = P.aR = -2.6 }
        if (s.dlg && s.dlg.item) { P.aL = P.aR = -2.9; P.aLz = -0.25; P.aRz = 0.25; P.hdx = -0.35; P.hand = -1.5 }
        const L = (o, a, v) => { o[a] += (v - o[a]) * k }
        J.hips.position.y += (P.hy - J.hips.position.y) * k; L(J.hips.rotation, 'x', P.hx); J.hips.rotation.y = P.spin; J.hips.rotation.z = -st.lean * mv
        if (P.roll) { J.hips.rotation.x = P.roll; J.hips.position.y = 0.36 }
        L(J.chest.rotation, 'x', P.cx); L(J.chest.rotation, 'y', P.cy); L(J.head.rotation, 'x', P.hdx - P.hx * 0.5); L(J.head.rotation, 'y', -P.cy * 0.7)
        L(J.legL.rotation, 'x', P.lL); L(J.legR.rotation, 'x', P.lR); L(J.shinL.rotation, 'x', P.sL); L(J.shinR.rotation, 'x', P.sR)
        L(J.armL.rotation, 'x', P.aL); L(J.armL.rotation, 'z', P.aLz); L(J.armR.rotation, 'x', P.aR); L(J.armR.rotation, 'z', P.aRz); L(J.foreL.rotation, 'x', P.eL); L(J.foreR.rotation, 'x', P.eR); L(J.hand.rotation, 'x', P.hand)
        J.bell.rotation.z = sin(time * 24) * (h.act === 'ring' ? 0.8 : 0) + S * 0.2
        const bl = time % 3.7; J.lids.scale.y = bl < 0.12 || s.deadT ? 0.1 : 1
        R.u.uFlash.value = h.hurt > 12 ? 0.8 : 0; R.root.visible = !(h.inv > 0 && h.hurt === 0 && h.act !== 'roll' && !s.deadT && Math.floor(s.tick / 4) % 2)
        R.root.updateMatrixWorld(true)
        J.knot.getWorldPosition(wp); side.set(cos(st.yaw), 0, -sin(st.yaw)); wp.x -= sin(st.yaw) * 0.12; wp.z -= cos(st.yaw) * 0.12
        wind.set(0.0011 - sin(st.yaw) * mv * 0.0045, 0, 0.0004 - cos(st.yaw) * mv * 0.0045)
        for (let i = 0, n = max(1, min(4, Math.round(dt * 60))); i < n; i++) R.scarf.step(wp, side, wind, time, R.root.position.y)
    }
    // the tip of the striker, for the swing trail
    const a = new THREE.Vector3(), b = new THREE.Vector3()
    R.tip = () => { J.hand.localToWorld(a.set(0, 0, 0.28)); J.hand.localToWorld(b.set(0, 0, 0.86)); return [a, b] }
    return R
}

// ---------------------------------------------------------------- THE PEOPLE OF BELLHAVEN
const WHO = {
    marrow: { skin: '#d9a07c', coat: '#7a4f7f', trim: '#e6c07a', hair: '#efe9e0', bun: 1, h: 0.86, stoop: 0.28, cane: 1, shawl: '#c98a9a' },
    tansy: { skin: '#a8683f', coat: '#d98f2f', trim: '#fff0d0', hair: '#2c1c1a', wrap: '#e6564a', h: 1.02, apron: '#f7ecd8' },
    odd: { skin: '#c78a62', coat: '#5a4a46', trim: '#b8702e', hair: '#a8452a', beard: 1, h: 1.1, wide: 1.25, apron: '#6e4630', goggles: 1 },
    quill: { skin: '#f0c4a0', coat: '#3f5f8f', trim: '#ffd27a', hair: '#d8b070', cap: '#2f4a78', h: 1.04, bag: 1 },
    bricket: { skin: '#e0a47c', coat: '#5fa36a', trim: '#f7ecd8', hair: '#7a3f22', tufts: 1, h: 0.72 },
    hob: { skin: '#c58c6a', coat: '#c9a23a', trim: '#8a6a22', hair: '#d8d4cc', beard: 1, sou: '#e0b93f', h: 0.95, stoop: 0.14, pipe: 1 },
    fenn: { skin: '#8a5636', coat: '#3f7f86', trim: '#f0e2c0', hair: '#1c1616', band: '#e6564a', h: 1.08, oar: 1 },
    ione: { skin: '#b9c3c6', coat: '#4a5a6e', trim: '#b8e0dc', hair: '#dfe8ea', long: 1, h: 1.06 },
}
export function makePerson(who) {
    const w = WHO[who], R = new Rig(), W = w.wide || 1, kid = w.h < 0.8
    R.joint('body', null, [0, 0, 0], (k) => {
        k.lathe(w.coat, [0, 0.05, 0], [[0.26 * W, 0], [0.265 * W, 0.04], [0.2 * W, 0.3], [0.19 * W, 0.48], [0.1, 0.62], [0.04, 0.65]], { d: 18 }); k.torus(w.trim, [0, 0.08, 0], 0.262 * W, 0.02, { r: [PI / 2, 0, 0] }); k.torus(w.trim, [0, 0.36, 0], 0.198 * W, 0.022, { r: [PI / 2, 0, 0] })
        k.ball('#4f3526', [-0.09, 0.04, 0.05], [0.08, 0.05, 0.12]); k.ball('#4f3526', [0.09, 0.04, 0.05], [0.08, 0.05, 0.12])
        if (w.apron) k.box(w.apron, [0, 0.25, 0.17 * W], [0.26, 0.4, 0.09], { b: 0.2 })
        if (w.shawl) k.lathe(w.shawl, [0, 0.38, 0], [[0.27, 0], [0.24, 0.07], [0.13, 0.25]], { d: 14 })
        if (w.bag) { k.box('#9a6238', [0.2, 0.24, 0.02], [0.12, 0.2, 0.24]); k.tube('#7a4a2a', [[0.2, 0.35, 0], [0, 0.6, 0.12], [-0.15, 0.55, 0]], 0.018); k.box('#fff6e0', [0.2, 0.37, 0.02], [0.03, 0.1, 0.16], { r: [0, 0, 0.2] }) }
    })
    R.joint('head', 'body', [0, 0.66, 0.02], (k) => {
        const s = kid ? 1.15 : 1; k.push(mat([0, 0, 0], [0, 0, 0], s))
        k.ball(w.skin, [0, 0.18, 0], [0.205, 0.205, 0.195], { d: 18 }); k.ball(w.skin, [0, 0.15, 0.2], [0.03, 0.03, 0.035]); eyes(k, 0.19, 0.175, 0.072, 0.034)
        if (!w.wrap && !w.sou) k.ball(w.hair, [0, 0.235, -0.035], [0.22, 0.19, 0.205])
        if (w.bun) { k.ball(w.hair, [0, 0.42, -0.1], 0.1); k.tube(w.hair, [[-0.19, 0.2, 0.05], [-0.2, 0.1, 0.02], [-0.16, 0.03, 0]], 0.03) }
        if (w.wrap) { k.ball(w.wrap, [0, 0.25, -0.03], [0.225, 0.2, 0.215]); k.ball(w.wrap, [0, 0.45, -0.04], [0.12, 0.1, 0.12]); k.torus('#ffd27a', [0, 0.29, 0], 0.215, 0.018, { r: [PI / 2 - 0.2, 0, 0] }) }
        if (w.beard) for (let i = 0; i < 7; i++) k.cone(w.hair, [(i - 3) * 0.05, 0.03, 0.13 - abs(i - 3) * 0.022], 0.055, 0.2 + (3 - abs(i - 3)) * 0.035, { r: [PI + 0.15, 0, 0], d: 6 })
        if (w.goggles) { k.torus('#c98a3a', [-0.075, 0.3, 0.17], 0.05, 0.018); k.torus('#c98a3a', [0.075, 0.3, 0.17], 0.05, 0.018) }
        if (w.cap) { k.cyl(w.cap, [0, 0.36, -0.01], 0.215, 0.2, 0.11); k.box(w.cap, [0, 0.32, 0.2], [0.24, 0.025, 0.16]); k.ball('#ffd27a', [0, 0.37, 0.2], 0.03, { em: 0.2 }) }
        if (w.sou) { k.lathe(w.sou, [0, 0.27, -0.02], [[0.33, 0], [0.3, 0.02], [0.2, 0.05], [0.18, 0.14], [0.08, 0.2], [0, 0.21]]) }
        if (w.tufts) for (let i = 0; i < 9; i++) k.cone(w.hair, [cos(i * 0.7) * 0.13, 0.36 + (i % 3) * 0.03, sin(i * 0.7) * 0.13 - 0.03], 0.06, 0.15, { r: [sin(i * 0.7), 0, -cos(i * 0.7)], d: 6 })
        if (w.band) { k.torus(w.band, [0, 0.27, -0.01], 0.215, 0.025, { r: [PI / 2 - 0.12, 0, 0] }); for (let i = 0; i < 5; i++) k.ball(w.hair, [cos(i * 1.25) * 0.1, 0.42, sin(i * 1.25) * 0.1], 0.08) }
        if (w.long) { k.lathe(w.hair, [0, -0.3, -0.07], [[0.16, 0], [0.22, 0.2], [0.21, 0.5]], { s: [1, 1, 0.6] }); k.ball('#b8e0dc', [0, 0.33, 0.17], 0.025, { em: 0.7 }) }
        if (w.pipe) { k.tube('#5a3a26', [[0.05, 0.1, 0.18], [0.1, 0.07, 0.28], [0.12, 0.12, 0.32]], 0.013); k.cyl('#5a3a26', [0.12, 0.14, 0.32], 0.025, 0.03, 0.05) }
        k.pop()
    })
    for (const [n, x] of [['L', 0.2], ['R', -0.2]]) R.joint('arm' + n, 'body', [x * W, 0.54, 0], (k) => { k.cyl(w.coat, [0, -0.11, 0], 0.06, 0.07, 0.24); k.ball(w.skin, [0, -0.26, 0], 0.055) })
    if (w.cane) R.joint('cane', 'armR', [0, -0.26, 0.05], (k) => { k.cyl('#6b4630', [0, -0.05, 0], 0.018, 0.022, 0.6); k.torus('#6b4630', [0.05, 0.25, 0], 0.05, 0.02, { arc: PI }) })
    if (w.oar) R.joint('oar', 'armR', [0, -0.26, 0.04], (k) => { k.cyl('#b98a5a', [0, 0.35, 0], 0.022, 0.022, 1.5); k.box('#e6564a', [0, 1.15, 0], [0.18, 0.4, 0.03]) })
    R.root.scale.setScalar(w.h)
    const o = who.length * 1.7; let yaw = PI / 4
    R.update = (s, e, dt, t, talking) => {
        const dx = s.hero.x - e.x - 0.5, dz = s.hero.y - e.y - 0.5, d = Math.hypot(dx, dz), ty = d < 4 ? Math.atan2(dx, dz) : PI / 4 + sin(t * 0.3 + o) * 0.5
        let q = ty - yaw; while (q > PI) q -= 2 * PI; while (q < -PI) q += 2 * PI; yaw += q * min(1, dt * 5)
        R.root.rotation.y = yaw; const b = sin(t * 1.8 + o)
        R.j.body.rotation.x = (w.stoop || 0) + b * 0.012; R.j.body.scale.y = 1 + b * 0.012; R.j.head.rotation.x = -(w.stoop || 0) * 0.8 + (talking ? sin(t * 9) * 0.07 : 0); R.j.head.rotation.z = sin(t * 0.7 + o) * 0.05
        R.j.armL.rotation.x = talking ? -0.7 + sin(t * 5) * 0.35 : -0.12 + b * 0.04; R.j.armL.rotation.z = 0.14; R.j.armR.rotation.x = w.cane || w.oar ? -0.45 : -0.12 - b * 0.04; R.j.armR.rotation.z = -0.14
        if (w.oar) R.j.oar.rotation.x = 0.45; if (w.cane) R.j.cane.rotation.x = 0.2
        if (kid && d > 4) R.root.position.y += abs(sin(t * 5)) * 0.1
    }
    return R
}

// ---------------------------------------------------------------- THE LOCALS
const legs = (R, n, r, y, c, len = 0.3) => { for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, a = (Math.floor(i / 2) - (n / 2 - 1) / 2) * 0.55; R.joint('l' + i, 'body', [s * r * cos(a), y, r * sin(a)], (k) => { k.tube(c, [[0, 0, 0], [s * len * 0.6, len * 0.45, 0], [s * len * 1.1, -y - 0.02, 0]], len * 0.13, { n: 8 }) }); R.j['l' + i].rotation.y = -s * a * 0.8 } }
const walkLegs = (R, n, t, a) => { for (let i = 0; i < n; i++) { const q = t + (i % 2 ? PI : 0) + Math.floor(i / 2) * 2; R.j['l' + i].rotation.z = sin(q) * 0.28 * a; R.j['l' + i].rotation.x = cos(q) * 0.25 * a } }
const FOE = {
    crab() {
        const R = new Rig({ rough: 0.5 })
        R.joint('body', null, [0, 0.26, 0], (k) => { k.add(new THREE.SphereGeometry(1, 18, 10, 0, PI * 2, 0, PI * 0.62), '#d9573a', mat([0, -0.02, 0], [0, 0, 0], [0.42, 0.3, 0.33]), { top: '#ff9a5c', j: 0.04 }); k.ball('#f7d9ae', [0, -0.03, 0], [0.38, 0.1, 0.3]); for (const [x, z, s] of [[-0.18, -0.05, 0.07], [0.13, -0.13, 0.085], [0.05, 0.08, 0.055], [-0.05, -0.2, 0.05]]) { k.cone('#efe4cc', [x, 0.24, z], s, 0.1, { d: 7 }); k.cyl('#5a4038', [x, 0.292, z], s * 0.3, s * 0.3, 0.01) } for (const x of [-0.09, 0.09]) { k.cyl('#d9573a', [x, 0.2, 0.27], 0.02, 0.02, 0.16); k.ball('#fff4e0', [x, 0.3, 0.28], 0.055); k.ball('#1c1420', [x, 0.31, 0.32], 0.032) } })
        legs(R, 6, 0.33, -0.05, '#b8432c', 0.26)
        for (const [n, s] of [['L', 1], ['R', -1]]) R.joint('claw' + n, 'body', [s * 0.32, 0.02, 0.2], (k) => { const b = n === 'L' ? 1.25 : 0.9; k.tube('#b8432c', [[0, 0, 0], [s * 0.12, 0.04, 0.08], [s * 0.1, 0.05, 0.2]], 0.045); k.ball('#ee6a45', [s * 0.08, 0.06, 0.3], [0.12 * b, 0.1 * b, 0.16 * b]); k.cone('#fff0d8', [s * 0.03, 0.07, 0.46 * b + 0.03], 0.05 * b, 0.18, { r: [PI / 2, 0, s * 0.2] }); k.cone('#fff0d8', [s * 0.14, 0.05, 0.45 * b + 0.03], 0.04 * b, 0.15, { r: [PI / 2, 0, -s * 0.2] }) })
        R.pose = (f, dt, t) => { const go = f.st === 'idle' ? 1 : 0.2; walkLegs(R, 6, t * 14, go); const w = f.st === 'wind' ? seg(f.t, 0, 20) : f.st === 'swing' ? 1 - seg(f.t, 0, 6) : 0; R.j.clawL.rotation.x = -w * 1.3 + sin(t * 3) * 0.08; R.j.clawR.rotation.x = -w * 1.3 - sin(t * 3) * 0.08; R.j.body.position.y = 0.26 + abs(sin(t * 14)) * 0.02 * go + w * 0.08; R.j.body.rotation.x = f.stun ? 0.2 : -w * 0.25; R.j.body.rotation.z = f.stun ? sin(t * 20) * 0.12 : 0 }
        return R
    },
    drownling() {
        const R = new Rig()
        R.joint('body', null, [0, 0.42, 0], (k) => { k.lathe('#3f5a66', [0, -0.18, 0], [[0.2, 0], [0.25, 0.1], [0.23, 0.32], [0.12, 0.45], [0.02, 0.47]], { top: '#5f8a8a' }); k.box('#2b3b46', [0, 0.06, 0.2], [0.05, 0.36, 0.06]); for (let i = 0; i < 3; i++) k.ball('#e0b04a', [0, -0.05 + i * 0.12, 0.24], 0.026); for (let i = 0; i < 7; i++) k.tube('#4f7a3f', [[cos(i) * 0.16, 0.24, sin(i) * 0.16], [cos(i) * 0.27, 0.06, sin(i) * 0.27], [cos(i * 1.1) * 0.27, -0.16, sin(i) * 0.26]], 0.022, { n: 6, d: 5, sw: 0.3 }) })
        R.joint('head', 'body', [0, 0.28, 0.05], (k) => { k.ball('#8fb5a5', [0, 0.14, 0], [0.19, 0.18, 0.18]); for (const x of [-0.075, 0.075]) k.ball('#f7ff9a', [x, 0.16, 0.155], [0.045, 0.05, 0.03], { em: 1 }); k.box('#24343c', [0, 0.05, 0.165], [0.16, 0.045, 0.04]); k.lathe('#33434f', [0, 0.24, -0.02], [[0.27, 0], [0.24, 0.03], [0.17, 0.04], [0.16, 0.13], [0, 0.17]]); k.torus('#c8963a', [0, 0.28, -0.02], 0.165, 0.018, { r: [PI / 2, 0, 0] }) })
        for (const [n, s] of [['L', 1], ['R', -1]]) { R.joint('arm' + n, 'body', [s * 0.23, 0.16, 0], (k) => { k.cyl('#4a6a74', [0, -0.13, 0], 0.055, 0.075, 0.28); k.ball('#8fb5a5', [0, -0.31, 0], [0.075, 0.09, 0.06]) }); R.joint('leg' + n, 'body', [s * 0.1, -0.16, 0], (k) => { k.cyl('#2b3b46', [0, -0.12, 0], 0.06, 0.08, 0.24); k.ball('#1f2a32', [0, -0.24, 0.04], [0.08, 0.05, 0.12]) }) }
        R.pose = (f, dt, t) => { const q = sin(t * 4 + f.a), w = f.st === 'wind' ? seg(f.t, 0, 26) : f.st === 'swing' ? 1 - seg(f.t, 8, 20) : 0; R.j.legL.rotation.x = q * 0.45; R.j.legR.rotation.x = -q * 0.45; R.j.body.rotation.z = q * 0.08; R.j.body.rotation.x = 0.16 + (f.st === 'swing' && f.t < 14 ? 0.5 : -w * 0.3); R.j.armL.rotation.x = lerp(-0.9 + q * 0.15, -2.7, f.st === 'wind' ? w : 0); R.j.armR.rotation.x = lerp(-0.7 - q * 0.15, -2.7, f.st === 'wind' ? w : 0); if (f.st === 'swing') R.j.armL.rotation.x = R.j.armR.rotation.x = lerp(-2.7, -1, seg(f.t, 0, 8)); R.j.head.rotation.z = f.stun ? sin(t * 18) * 0.25 : sin(t * 2 + f.a) * 0.12 }
        return R
    },
    jaw() {
        const R = new Rig({ rough: 0.35 })
        R.joint('body', null, [0, 0.3, 0], (k) => { k.ball('#24506a', [0, 0, 0], [0.31, 0.3, 0.42], { top: '#2f7a8a', d: 18 }); k.ball('#e6c9a0', [0, -0.12, 0.05], [0.24, 0.19, 0.34]); for (const x of [-0.2, 0.2]) { k.ball('#fff7d8', [x, 0.12, 0.27], 0.075, { em: 0.3 }); k.ball('#141020', [x * 1.08, 0.13, 0.33], 0.036) } for (let i = 0; i < 5; i++) k.cone('#2f8a96', [0, 0.3 - abs(i - 1.5) * 0.03, 0.12 - i * 0.12], 0.05, 0.16, { r: [-0.5, 0, 0], s: [0.4, 1, 1] }); for (const s of [-1, 1]) k.ball('#2f8a96', [s * 0.36, -0.03, -0.02], [0.13, 0.03, 0.11], { r: [0.4, 0, s * 0.5] }) })
        R.joint('mouth', 'body', [0, -0.1, 0.22], (k) => { k.ball('#1b3c50', [0, -0.03, 0.08], [0.25, 0.08, 0.2]); for (let i = 0; i < 7; i++) k.cone('#fffbe8', [(i - 3) * 0.065, 0.05, 0.22 - abs(i - 3) * 0.028], 0.02, 0.1, { d: 5 }) })
        R.joint('tail', 'body', [0, 0, -0.38], (k) => { k.cone('#24506a', [0, 0, -0.08], 0.13, 0.26, { r: [-PI / 2, 0, 0] }); k.ball('#2f8a96', [0, 0.02, -0.27], [0.025, 0.2, 0.13]) })
        R.joint('lure', 'body', [0, 0.27, 0.22], (k) => { k.tube('#24506a', [[0, 0, 0], [0, 0.22, 0.08], [0, 0.24, 0.27]], 0.014); k.ball('#ffe88a', [0, 0.22, 0.3], 0.062, { em: 1.6 }) })
        R.pose = (f, dt, t) => { const o = f.st === 'wind' ? seg(f.t, 0, 24) : f.st === 'leap' ? 1 : f.st === 'flop' ? 0.4 + sin(t * 9) * 0.3 : 0.12; R.j.mouth.rotation.x = o * 0.85; R.j.tail.rotation.y = sin(t * (f.st === 'flop' ? 22 : 9)) * 0.6; R.j.body.rotation.z = f.st === 'flop' ? PI / 2 * 0.85 : 0; R.j.body.rotation.x = f.st === 'leap' ? -0.7 + f.t / 34 * 1.5 : 0; R.j.body.position.y = f.st === 'flop' ? 0.24 + abs(sin(f.t / 24 * PI)) * 0.16 : f.st === 'leap' ? 0.3 : 0.12; R.j.lure.rotation.x = sin(t * 3) * 0.12 }
        return R
    },
    gull() {
        const R = new Rig()
        R.joint('body', null, [0, 0.3, 0], (k) => { k.ball('#53607a', [0, 0, 0], [0.18, 0.17, 0.34], { top: '#7d8ca6' }); k.ball('#e9edf2', [0, -0.05, 0.06], [0.14, 0.12, 0.25]); k.ball('#e9edf2', [0, 0.12, 0.31], [0.13, 0.13, 0.13]); k.cone('#ffb03a', [0, 0.1, 0.49], 0.05, 0.22, { r: [PI / 2, 0, 0] }); eyes(k, 0.15, 0.4, 0.072, 0.03, '#c2321f'); k.box('#33405a', [0, 0.02, -0.38], [0.22, 0.03, 0.24]); for (let i = 0; i < 4; i++) k.cone('#33405a', [0, 0.25 - i * 0.03, 0.27 - i * 0.07], 0.03, 0.15, { r: [-0.9, 0, 0] }) })
        for (const [n, s] of [['L', 1], ['R', -1]]) { R.joint('w' + n, 'body', [s * 0.13, 0.06, 0.04], (k) => { k.ball('#6a7994', [s * 0.24, 0, 0], [0.27, 0.035, 0.17]); for (let i = 0; i < 3; i++) k.ball('#53607a', [s * (0.18 + i * 0.12), -0.01, -0.15], [0.07, 0.018, 0.13]) }); R.joint('t' + n, 'w' + n, [s * 0.46, 0, 0], (k) => { k.ball('#53607a', [s * 0.2, 0, -0.02], [0.24, 0.028, 0.11]); for (let i = 0; i < 4; i++) k.ball('#33405a', [s * (0.08 + i * 0.1), -0.01, -0.12 + i * 0.02], [0.06, 0.014, 0.12]) }) }
        R.pose = (f, dt, t) => { const dive = f.st === 'dive', sit = f.st === 'peck' || f.stun; const a = dive ? -0.5 : sit ? -0.9 : sin(t * 9) * 0.5 + 0.1; for (const [n, s] of [['L', 1], ['R', -1]]) { R.j['w' + n].rotation.z = s * a; R.j['w' + n].rotation.y = dive ? s * 0.8 : sit ? s * 1 : 0; R.j['t' + n].rotation.z = s * (dive ? -0.2 : sit ? -0.5 : sin(t * 9 - 1) * 0.5) } R.j.body.rotation.x = dive ? (f.t < 17 ? 0.9 : -0.4) : f.st === 'wind' ? -0.6 : sit ? 0.3 + sin(t * 8) * 0.25 : 0 }
        return R
    },
    jelly() {
        const R = new Rig(); R.joint('body', null, [0, 0.35, 0], (k) => { k.ball('#ffd6f2', [0, 0.02, 0], [0.13, 0.12, 0.13], { em: 1.1 }); for (let i = 0; i < 4; i++) k.ball('#ff9ad8', [cos(i * PI / 2) * 0.13, 0.06, sin(i * PI / 2) * 0.13], [0.07, 0.05, 0.07], { em: 0.7 }) })
        R.glass('body', '#fff', (k) => k.lathe('#9fe6f2', [0, -0.12, 0], [[0.36, 0], [0.38, 0.05], [0.36, 0.18], [0.25, 0.33], [0.1, 0.41], [0, 0.42]], { em: 0.16, top: '#f3c2f0' }), 0.5)
        for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; R.joint('t' + i, 'body', [cos(a) * 0.24, -0.1, sin(a) * 0.24], (k) => k.tube(i % 2 ? '#ffc0ea' : '#a8f0f5', [[0, 0, 0], [0.03, -0.18, 0.02], [-0.03, -0.36, 0], [0.02, -0.52, 0.02]], 0.017, { em: 0.35, n: 10, d: 5 })) }
        R.pose = (f, dt, t) => { const z = f.st === 'spark'; for (let i = 0; i < 8; i++) { R.j['t' + i].rotation.x = sin(t * (z ? 20 : 2.4) + i) * 0.25; R.j['t' + i].rotation.z = cos(t * (z ? 22 : 2) + i * 1.4) * 0.25 } const p = sin(t * 3 + f.a); R.j.body.scale.set(1 + p * 0.06, 1 - p * 0.08, 1 + p * 0.06); for (const g of R.g) g.userData.u.uFlash.value = z && f.t < 26 ? (sin(t * 40) > 0 ? 0.25 : 0) : z ? 0.35 + sin(t * 50) * 0.2 : 0 }
        return R
    },
    knight() {
        const R = new Rig({ rough: 0.4 })
        const A = '#7f8fa3', B = '#e9dcc0'
        R.joint('body', null, [0, 0.55, 0], (k) => { k.lathe(A, [0, -0.2, 0], [[0.2, 0], [0.27, 0.12], [0.33, 0.34], [0.2, 0.48], [0.05, 0.5]], { top: '#aebccc' }); k.torus('#c8963a', [0, -0.05, 0], 0.255, 0.03, { r: [PI / 2, 0, 0] }); for (let i = 0; i < 5; i++) k.box('#5a4a66', [cos(i * 1.25 + 0.3) * 0.2, -0.27, sin(i * 1.25 + 0.3) * 0.2], [0.17, 0.26, 0.05], { r: [0, -i * 1.25 + 1.27, 0] }) })
        R.joint('head', 'body', [0, 0.32, 0.02], (k) => { for (let i = 0; i < 7; i++) { const s = 0.21 - i * 0.026; k.torus(i % 2 ? B : '#c9a27a', [0.0, 0.1 + i * 0.075, -0.02 - i * i * 0.006], s, 0.052 - i * 0.004, { r: [PI / 2 - 0.12, 0, 0] }) } k.ball('#1a1622', [0, 0.1, 0.04], [0.18, 0.13, 0.16]); for (const x of [-0.07, 0.07]) k.ball('#8af7ff', [x, 0.12, 0.19], [0.04, 0.022, 0.02], { em: 1.6 }) })
        for (const [n, s] of [['L', 1], ['R', -1]]) { R.joint('arm' + n, 'body', [s * 0.34, 0.2, 0], (k) => { k.ball(B, [0, 0.03, 0], [0.15, 0.13, 0.15], { j: 0.06 }); k.cyl(A, [0, -0.16, 0], 0.07, 0.08, 0.28); k.ball('#59636f', [0, -0.32, 0.02], 0.085) }); R.joint('leg' + n, 'body', [s * 0.13, -0.24, 0], (k) => { k.cyl(A, [0, -0.13, 0], 0.09, 0.1, 0.26); k.ball('#59636f', [0, -0.27, 0.05], [0.11, 0.06, 0.15]) }) }
        R.joint('shield', 'armL', [0.05, -0.24, 0.16], (k) => { for (let i = -3; i <= 3; i++) k.ball(i % 2 ? '#e6856a' : '#ffd9b8', [i * 0.075, 0.1 - abs(i) * 0.035, 0], [0.06, 0.3 - abs(i) * 0.03, 0.05], { r: [0, 0, -i * 0.13] }); k.ball('#c8963a', [0, -0.2, 0.02], [0.09, 0.07, 0.07]) })
        R.joint('pole', 'armR', [0, -0.32, 0.06], (k) => { k.cyl('#4a3a4a', [0, 0.1, 0], 0.026, 0.026, 1.5); k.ball('#d8e6ea', [0, 0.82, 0.1], [0.03, 0.2, 0.2]); k.cone('#d8e6ea', [0, 1.02, 0], 0.05, 0.3) })
        R.root.scale.setScalar(1.12)
        R.pose = (f, dt, t) => { const q = sin(t * 5 + f.a) * (f.st === 'idle' ? 0.35 : 0), w = f.st === 'wind' ? ease(seg(f.t, 0, 30)) : f.st === 'swing' ? 1 - ease(seg(f.t, 0, 8)) : 0, tired = f.st === 'swing' && f.t > 14 ? seg(f.t, 14, 26) * (1 - seg(f.t, 52, 62)) : 0; R.j.legL.rotation.x = q; R.j.legR.rotation.x = -q; R.j.armL.rotation.x = lerp(-0.95, -0.1, max(tired, f.stun ? 1 : 0)); R.j.armL.rotation.z = -0.15; R.j.armR.rotation.x = f.st === 'swing' ? lerp(-2.6, -0.5, ease(seg(f.t, 0, 9))) : lerp(-0.35, -2.6, w); R.j.pole.rotation.x = 0.3 + (f.st === 'swing' ? 1 : w * 0.3); R.j.body.rotation.x = f.st === 'swing' && f.t < 14 ? 0.35 : tired * 0.35 - w * 0.15; R.j.body.rotation.z = f.stun ? sin(t * 16) * 0.1 : 0; R.j.body.position.y = 0.55 + abs(q) * 0.05 }
        return R
    },
    anemone() {
        const R = new Rig(); R.joint('body', null, [0, 0, 0], (k) => { k.lathe('#a8426a', [0, 0, 0], [[0.3, 0], [0.22, 0.08], [0.2, 0.3], [0.27, 0.45], [0.2, 0.5], [0, 0.46]], { top: '#f08aa0', j: 0.05 }) })
        for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; R.joint('t' + i, 'body', [cos(a) * 0.2, 0.44, sin(a) * 0.2], (k) => { k.tube(i % 2 ? '#ffb0a0' : '#ff7f9a', [[0, 0, 0], [0, 0.16, 0], [0, 0.34, 0]], 0.036, { n: 6 }); k.ball('#fff0b0', [0, 0.36, 0], 0.048, { em: 0.9 }) }); R.j['t' + i].rotation.order = 'YXZ'; R.j['t' + i].rotation.y = PI / 2 - a }
        R.pose = (f, dt, t) => { const o = f.st === 'shut' ? 0 : f.st === 'wind' ? 0.35 : 1; R.o = lerp(R.o ?? o, o, min(1, dt * 7)); for (let i = 0; i < 12; i++) { R.j['t' + i].rotation.x = lerp(-0.75, 0.75, R.o) + sin(t * 2.5 + i) * 0.12; R.j['t' + i].scale.y = lerp(0.35, 1, R.o) } R.j.body.scale.set(1, lerp(0.7, 1, R.o), 1) }
        return R
    },
    // ------------------------------------------------------------ the four
    pinch() {
        const R = new Rig({ rough: 0.55 }), ST = '#cfa07c', DK = '#8f5f50'
        R.joint('body', null, [0, 0.75, 0], (k) => { k.ball('#c9482e', [0, 0, 0.25], [1.0, 0.45, 0.8], { d: 20, top: '#f58a52', j: 0.03 }); k.ball('#f7d9ae', [0, -0.18, 0.4], [0.85, 0.25, 0.7]); for (const x of [-0.24, 0.24]) { k.cyl('#c9482e', [x, 0.42, 0.85], 0.06, 0.05, 0.5); k.ball('#fff4e0', [x, 0.72, 0.87], 0.15); k.ball('#1c1420', [x * 1.02, 0.75, 0.98], 0.085) } for (let i = 0; i < 5; i++) k.cone('#fff0d8', [(i - 2) * 0.12, -0.12, 1.02 - abs(i - 2) * 0.05], 0.045, 0.2, { r: [PI, 0, 0] }) })
        R.joint('shell', 'body', [0, 0.25, -0.35], (k) => {
            k.box(ST, [0, 0.45, 0], [1.3, 1.1, 1.3], { b: 0.06, top: '#e6bd98' }); k.box(DK, [0, 1.02, 0], [1.45, 0.14, 1.45]); for (const [x, z] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) k.box(ST, [x, 1.4, z], [0.2, 0.75, 0.2]); k.box(DK, [0, 1.82, 0], [1.45, 0.14, 1.45]); k.add(new THREE.ConeGeometry(1.05, 0.95, 4), '#4f8f8f', mat([0, 2.32, 0], [0, PI / 4, 0]), { flat: true, top: '#8fc9b8' }); k.ball('#e8b04a', [0, 2.85, 0], 0.1, { em: 0.3 })
            k.lathe('#e0a43c', [0, 1.12, 0], [[0.36, 0], [0.33, 0.06], [0.24, 0.2], [0.2, 0.4], [0.08, 0.5], [0, 0.5]], { em: 0.1, top: '#ffd88a' }); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = (i * 0.37) % 1.3, r = 0.66; const q = abs(cos(a)) > abs(sin(a)) ? 1 / abs(cos(a)) : 1 / abs(sin(a)); k.cone('#efe4cc', [cos(a) * r * q, y * 0.75, sin(a) * r * q], 0.09 + (i % 3) * 0.03, 0.14, { d: 7, r: [sin(a) * 1.4, 0, -cos(a) * 1.4] }) } k.box('#4a3440', [0, 0.45, 0.66], [0.3, 0.5, 0.04]); for (let i = 0; i < 6; i++) k.tube('#4f7a3f', [[-0.6 + i * 0.24, 1.0, 0.72], [-0.6 + i * 0.25, 0.7, 0.8], [-0.62 + i * 0.25, 0.3 + (i % 3) * 0.12, 0.76]], 0.035, { n: 6, d: 5 })
        }); R.j.shell.rotation.x = -0.16
        legs(R, 8, 0.85, -0.1, '#a83a26', 0.62)
        for (const [n, s] of [['L', 1], ['R', -1]]) R.joint('claw' + n, 'body', [s * 0.8, 0.05, 0.6], (k) => { const b = n === 'L' ? 1.35 : 0.95; k.tube('#a83a26', [[0, 0, 0], [s * 0.35, 0.12, 0.15], [s * 0.25, 0.1, 0.5]], 0.14); k.ball('#ee6a45', [s * 0.18, 0.12, 0.8], [0.33 * b, 0.27 * b, 0.42 * b], { j: 0.04, d: 18 }); k.cone('#fff0d8', [s * 0.04, 0.16, 1.18 * b], 0.14 * b, 0.52, { r: [PI / 2, 0, s * 0.18] }); k.cone('#fff0d8', [s * 0.32, 0.1, 1.15 * b], 0.12 * b, 0.42, { r: [PI / 2, 0, -s * 0.2] }) })
        R.pose = (f, dt, t) => { const st = f.st; walkLegs(R, 8, t * 9, st === 'walk' ? 1 : st === 'dazed' ? 1.6 : 0.15); const w = st === 'raise' ? ease(seg(f.t, 0, 28)) : st === 'crash' ? 1 - ease(seg(f.t, 0, 8)) : 0; R.j.clawL.rotation.x = -w * 1.7 + (st === 'stuck' ? 0.35 + sin(t * 26) * 0.05 : sin(t * 2) * 0.06); R.j.clawR.rotation.x = -w * 0.8 + sin(t * 2.4) * 0.08; const fl = st === 'float' ? 1 : 0, dz = st === 'dazed' ? 1 : 0; R.fl = lerp(R.fl || 0, fl, dt * 4); R.dz = lerp(R.dz || 0, dz, dt * 9); R.j.body.position.y = 0.75 - R.fl * 0.55 + w * 0.15 - R.dz * 0.15 + abs(sin(t * 9)) * 0.03; R.j.body.rotation.z = R.dz * 2.6 * 0.45 + sin(t * 2) * 0.09 * R.fl; R.j.body.rotation.x = -w * 0.25 + (st === 'stuck' ? 0.18 : 0) + sin(t * 1.6) * 0.07 * R.fl }
        return R
    },
    choir() {
        const R = new Rig({ rough: 0.35, rim: 0.6 }); R.joint('body', null, [0, 0.45, 0])
        const N = 9; R.trail = Array.from({ length: N * 7 + 1 }, () => new THREE.Vector4())
        for (let i = 0; i < N; i++) { const r = 0.62 * (1 - i / N * 0.75); R.joint('s' + i, null, [0, 0, 0], (k) => { k.ball(i % 2 ? '#2b5a63' : '#24485c', [0, 0, 0], [r, r * 0.9, r * 1.1], { d: 16 }); k.ball('#d8c49a', [0, -r * 0.35, 0], [r * 0.7, r * 0.62, r * 0.95]); k.cone('#66d6c4', [0, r * 1.05, -0.05], 0.09, r * 0.9, { r: [-0.6, 0, 0], s: [0.35, 1, 1.4], em: 0.25 }); for (const s of [-1, 1]) k.ball('#9affe4', [s * r * 0.86, 0.05, 0], [0.04, 0.09, 0.09], { em: 1.2 }) }) }
        ;[[0, 0.1, 0.35, 0], [0.62, 0.0, 0.05, 0.5], [-0.62, 0.0, 0.05, -0.5]].forEach(([x, y, z, ry], i) => { R.joint('n' + i, 'body', [x, y, z], (k) => { k.tube('#2b5a63', [[-x * 0.8, -0.1, -0.5], [0, 0.05, -0.2], [0, 0.3, 0.05]], 0.24); k.ball('#2f6a74', [0, 0.4, 0.15], [0.33, 0.28, 0.42], { d: 16, top: '#3f9a98' }); for (const s of [-1, 1]) k.ball('#fff3a0', [s * 0.22, 0.5, 0.36], [0.07, 0.06, 0.06], { em: 1.4 }); for (let q = 0; q < 5; q++) k.cone('#e6564a', [0, 0.68 - q * 0.05, 0.2 - q * 0.13], 0.06, 0.26, { r: [-0.7, 0, 0], s: [0.4, 1, 1] }) }); R.j['n' + i].rotation.y = ry; R.joint('m' + i, 'n' + i, [0, 0.3, 0.25], (k) => { k.ball('#d8c49a', [0, -0.05, 0.12], [0.26, 0.09, 0.32]); for (let q = 0; q < 7; q++) k.cone('#fffbe8', [(q - 3) * 0.07, 0.03, 0.34 - abs(q - 3) * 0.04], 0.022, 0.13, { d: 5 }) }) })
        R.pose = (f, dt, t) => { const st = f.st, b = st === 'beached' || st === 'hymn'; for (let i = 0; i < 3; i++) { const sing = st === 'sing' || st === 'hymn' ? 0.55 + sin(t * 10 + i * 2) * 0.25 : st === 'lunge' || st === 'aim' ? 0.7 : b ? 0.3 + sin(t * 5 + i) * 0.25 : 0.12; R.j['m' + i].rotation.x = sing; R.j['n' + i].rotation.x = sin(t * 2.2 + i * 2) * 0.14 + (b && st !== 'hymn' ? 0.5 : st === 'hymn' ? -0.5 : 0); R.j['n' + i].rotation.z = sin(t * 1.7 + i) * 0.1 } R.j.body.position.y = b ? 0.35 : 0.3 + sin(t * 3) * 0.05 }
        R.after = (f, x, y, z, yaw, t) => { // the body follows the head's own path
            const T = R.trail; if (T[0].w === 0) for (const p of T) p.set(x, y, z, 1); const h = T[0]; if (Math.hypot(h.x - x, h.y - y, h.z - z) > 0.07) { for (let i = T.length - 1; i > 0; i--) T[i].copy(T[i - 1]); T[0].set(x, y, z, 1) }
            for (let i = 0; i < N; i++) { const p = T[min(T.length - 1, (i + 1) * 6)], q = T[min(T.length - 1, (i + 1) * 6 - 3)], g = R.j['s' + i]; g.position.set(p.x - x, p.y - y + 0.35 + sin(t * 3 - i * 0.7) * 0.08, p.z - z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw); g.rotation.y = Math.atan2(q.x - p.x, q.z - p.z) - yaw } }
        return R
    },
    galvane() {
        const R = new Rig({ rough: 0.3, metal: 0.35, rim: 0.5 }), B = '#c98a3a', D = '#3a4458', GL = '#7ff4ff'
        R.joint('body', null, [0, 1.15, 0], (k) => { k.ball(D, [0, 0, 0], [0.42, 0.4, 0.75], { top: '#5d6b86', d: 18 }); for (let i = 0; i < 4; i++) k.torus(B, [0, 0, -0.42 + i * 0.27], 0.4 - abs(i - 1.4) * 0.05, 0.035); k.ball(GL, [0, 0.1, 0.1], [0.25, 0.36, 0.3], { em: 1.4 }); for (let i = 0; i < 5; i++) k.box(B, [(i - 2) * 0.12, -0.05, -0.95 + abs(i - 2) * 0.06], [0.1, 0.03, 0.6], { r: [0.1, (i - 2) * -0.16, 0] }) })
        R.joint('neck', 'body', [0, 0.2, 0.6], (k) => { k.tube(D, [[0, -0.1, -0.1], [0, 0.3, 0.2], [0, 0.65, 0.02], [0, 0.9, 0.12]], 0.1); for (let i = 0; i < 5; i++) k.torus(B, [0, 0.12 + i * 0.17, [0.12, 0.17, 0.1, 0.03, 0.06][i]], 0.115, 0.025, { r: [PI / 2, 0, 0] }) })
        R.joint('head', 'neck', [0, 0.98, 0.15], (k) => { k.ball(D, [0, 0, 0], [0.18, 0.17, 0.25], { top: '#5d6b86' }); k.cone(B, [0, -0.03, 0.62], 0.09, 0.95, { r: [PI / 2, 0, 0], top: '#fff0c0' }); for (const s of [-1, 1]) k.ball(GL, [s * 0.14, 0.05, 0.11], 0.055, { em: 1.8 }); for (let i = 0; i < 4; i++) k.cone(GL, [0, 0.14, -0.15 - i * 0.05], 0.035, 0.42 - i * 0.05, { r: [-1.0 - i * 0.18, 0, 0], em: 0.8 }) })
        for (const [n, s] of [['L', 1], ['R', -1]]) { R.joint('w' + n, 'body', [s * 0.35, 0.18, 0.1], (k) => { k.tube(B, [[0, 0, 0], [s * 0.5, 0.1, 0.06], [s * 0.95, 0, 0]], 0.055); for (let i = 0; i < 5; i++) k.box(i % 2 ? '#5d6b86' : D, [s * (0.12 + i * 0.19), -0.02, -0.32], [0.17, 0.03, 0.72 - i * 0.03], { r: [0, s * 0.05 * i, 0] }) }); R.joint('t' + n, 'w' + n, [s * 0.95, 0, 0], (k) => { k.tube(B, [[0, 0, 0], [s * 0.45, 0.03, -0.1], [s * 0.85, 0, -0.35]], 0.04); for (let i = 0; i < 5; i++) k.box(i % 2 ? GL : D, [s * (0.1 + i * 0.17), -0.02, -0.34 - i * 0.05], [0.13, 0.025, 0.66 - i * 0.06], { r: [0, s * 0.1 * i, 0], em: i % 2 ? 0.7 : 0 }) }); R.joint('g' + n, 'body', [s * 0.16, -0.3, -0.05], (k) => { k.cyl(B, [0, -0.38, 0], 0.035, 0.045, 0.8); for (let i = -1; i <= 1; i++) k.cone(B, [i * 0.09, -0.8, 0.1], 0.03, 0.28, { r: [PI / 2, 0, -i * 0.5] }) }) }
        R.pose = (f, dt, t) => { const st = f.st, dn = st === 'stuck' || st === 'short', dv = st === 'dive'; const a = dn ? -0.25 : dv ? 0.9 : sin(t * 5) * 0.55 + 0.15; for (const [n, s] of [['L', 1], ['R', -1]]) { R.j['w' + n].rotation.z = s * a + (st === 'short' ? sin(t * 40) * 0.1 : 0); R.j['t' + n].rotation.z = s * (dn ? -0.4 : dv ? 0.3 : sin(t * 5 - 0.9) * 0.6); R.j['g' + n].rotation.x = dn ? 0 : 0.9 } R.j.neck.rotation.x = lerp(R.j.neck.rotation.x, dn ? 1.5 : dv ? 1.1 : st === 'mark' ? -0.35 : 0.1, min(1, dt * 10)); R.j.head.rotation.x = dn ? 0.75 : dv ? 0.4 : 0; R.j.body.rotation.x = dv ? 0.4 : st === 'mark' ? -0.3 : 0; R.j.body.rotation.z = dn ? sin(t * 21) * 0.05 : 0; R.u.uFlash.value = max(R.u.uFlash.value, st === 'short' ? (sin(t * 47) > 0.4 ? 0.35 : 0) : 0) }
        return R
    },
    hush() {
        const R = new Rig({ rim: 1.0 }), K = '#16121f'
        R.joint('body', null, [0, 0.4, 0], (k) => { k.lathe(K, [0, -0.35, 0], [[0.95, 0], [0.8, 0.15], [0.55, 0.65], [0.6, 1.1], [0.42, 1.5], [0.15, 1.7], [0, 1.72]], { d: 26, top: '#2f2740', j: 0.03 }); for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; k.tube('#241c33', [[cos(a) * 0.7, 0.1, sin(a) * 0.7], [cos(a) * 0.95, -0.15, sin(a) * 0.95], [cos(a + 0.2) * 1.15, -0.32, sin(a + 0.2) * 1.15]], 0.06, { n: 7, d: 5 }) } })
        R.joint('head', 'body', [0, 1.35, 0.18], (k) => { k.lathe('#e6dcc8', [0, -0.42, 0.12], [[0.36, 0], [0.33, 0.06], [0.24, 0.3], [0.21, 0.55], [0.08, 0.7], [0, 0.71]], { s: [1, 1, 0.8], top: '#fffaf0' }); k.torus('#b9a88a', [0, -0.38, 0.12], 0.345, 0.03, { r: [PI / 2, 0, 0], s: [1, 0.8, 1] }); for (const s of [-1, 1]) k.ball('#0a0810', [s * 0.12, -0.06, 0.32], [0.07, 0.11, 0.05]); k.tube('#5a4a3a', [[0.04, 0.24, 0.24], [-0.02, 0.1, 0.33], [0.03, -0.06, 0.35], [-0.02, -0.3, 0.42]], 0.012); k.torus('#3a3050', [0, -0.02, -0.02], 0.5, 0.12, { s: [1, 1.15, 1] }) })
        for (let i = 0; i < 6; i++) R.joint('h' + i, null, [0, 1, 0], (k) => { k.ball('#cfc4dd', [0, 0, 0], [0.14, 0.16, 0.06], { em: 0.1 }); for (let q = 0; q < 4; q++) k.tube('#cfc4dd', [[(q - 1.5) * 0.065, 0.1, 0], [(q - 1.5) * 0.08, 0.24, 0.03], [(q - 1.5) * 0.085, 0.34, 0.09]], 0.026, { n: 6, d: 6, em: 0.1 }); k.tube('#cfc4dd', [[0.1, 0, 0], [0.2, 0.06, 0.05]], 0.028, { n: 4, em: 0.1 }) })
        R.pose = (f, dt, t) => { const st = f.st, heard = st === 'heard' || st === 'reel'; R.hd = lerp(R.hd || 0, heard ? 1 : 0, dt * 6); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + t * 0.6, r = lerp(st === 'reach' && f.t > 30 ? 0.9 : 1.35, 0.42, R.hd), g = R.j['h' + i]; g.position.set(cos(a) * r, lerp(1 + sin(t * 1.7 + i) * 0.25, 1.7, R.hd), sin(a) * r * (1 - R.hd) + (st === 'reach' && f.t > 36 && f.t < 60 ? 1.1 : 0) + R.hd * (0.15 + sin(a) * 0.3)); g.rotation.set(-0.5 + R.hd * 0.4, -a + PI / 2, sin(t * 2 + i) * 0.3) } R.j.head.rotation.z = heard ? sin(t * 19) * 0.2 : sin(t * 0.9) * 0.1; R.j.head.rotation.x = heard ? 0.35 : -0.05; R.j.body.scale.set(1, 1 + sin(t * 1.9) * 0.03 - R.hd * 0.15, 1); R.u.uFade.value = f.echo ? (f.show > 0 ? 0.72 : 0.12) : st === 'wake' ? 1 - seg(f.t, 0, 80) : 0 }
        return R
    },
}
export function makeFoe(kind) {
    const R = FOE[kind]()
    let yaw = 0
    R.update = (s, f, dt, t) => {
        const ty = Math.atan2(f.fx, f.fy); let d = ty - yaw; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; yaw += d * min(1, dt * 12)
        R.root.rotation.y = yaw; R.u.uFlash.value = f.hurt > 5 ? 0.85 : 0
        if (!f.dead) R.pose(f, f.stun ? dt * 0.3 : dt, t + (f.a || 0))
        if (R.after) R.after(f, R.root.position.x, R.root.position.y, R.root.position.z, yaw, t)
        if (f.dead) { const q = seg(f.dead, 0, R.trail || f.kind === 'pinch' ? 80 : 26); R.u.uFade.value = q; R.root.scale.y = (R.s0 ||= R.root.scale.y) * (1 - q * 0.6); if (R.g) for (const g of R.g) g.userData.u.uFade.value = q }
    }
    return R
}

// ---------------------------------------------------------------- THINGS
const STONE = '#d6a988', STONE2 = '#b98268', SLATE = '#5f7f8a', WOOD = '#8a5f42'
// the triangle of wall under a roof
const GABLE = new THREE.BufferGeometry(); GABLE.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, -1, 0, 1, 0], 3)); GABLE.setAttribute('normal', new THREE.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0], 3)); GABLE.setIndex([0, 1, 2])
const roof = (k, w, d, y, h, c, c2) => { // courses of tiles, each a little proud of the last
    const n = 6; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const t = i / n, L = Math.hypot(d / 2 + 0.12, h), a = Math.atan2(h, d / 2 + 0.12); k.box(i % 2 ? c : c2, [0, y + h * (t + 0.5 / n), s * (d / 2 + 0.12) * (1 - t - 0.5 / n)], [w + 0.28, 0.09, L / n + 0.07], { r: [s * a + s * 0.09, 0, 0], v: 0.12, b: 0.2 }) }
    k.cyl(c2, [0, y + h + 0.02, 0], 0.08, 0.08, w + 0.3, { r: [0, 0, PI / 2], d: 8 })
    for (const s of [-1, 1]) k.add(GABLE, STONE, mat([s * (w / 2 - 0.02), y - 0.02, 0], [0, s > 0 ? 0 : PI, 0], [1, h, d / 2]), { top: '#f2d0ac' })
}
const windowAt = (k, x, y, z, ry = 0, s = 1) => { k.push(mat([x, y, z], [0, ry, 0], s)); k.box('#fff0d8', [0, 0, 0], [0.36, 0.46, 0.06]); k.box('#ffc868', [0, 0, 0.022], [0.26, 0.36, 0.05], { em: 0.75 }); k.box('#7a4f38', [0, 0, 0.05], [0.03, 0.36, 0.03]); k.box('#7a4f38', [0, 0.02, 0.05], [0.26, 0.03, 0.03]); k.box('#7a4f38', [0, -0.27, 0.06], [0.42, 0.08, 0.14]); for (let i = 0; i < 4; i++) k.ball(['#e6564a', '#ffd27a', '#f28fb0', '#e6564a'][i], [-0.15 + i * 0.1, -0.19, 0.08], 0.05); k.pop() }
const doorAt = (k, x, z, ry = 0, c = '#3f8b90') => { k.push(mat([x, 0, z], [0, ry, 0])); k.box('#fff0d8', [0, 0.45, 0], [0.56, 0.98, 0.08]); k.box(c, [0, 0.43, 0.03], [0.42, 0.84, 0.07], { top: '#62b0ae' }); k.ball('#ffd27a', [0.14, 0.42, 0.08], 0.03, { em: 0.2 }); k.box(STONE2, [0, 0.03, 0.17], [0.7, 0.08, 0.3]); k.pop() }
export const PROP = {
    cottage(k) { k.box(STONE, [0, 0.55, 0], [1.75, 1.1, 1.6], { b: 0.05, top: '#ecc7a4' }); roof(k, 1.75, 1.6, 1.08, 0.95, '#4f8f8f', '#3f7a7c'); doorAt(k, 0.3, 0.82, 0, '#e6564a'); windowAt(k, -0.45, 0.62, 0.8); windowAt(k, 0.88, 0.62, 0.1, PI / 2); k.box(STONE2, [-0.55, 1.75, -0.3], [0.32, 0.9, 0.32]) },
    house(k, w = 3, d = 2) { const a = w > d; k.push(mat([0, 0, 0], [0, a ? 0 : PI / 2, 0])); const W = a ? w : d, D = a ? d : w; k.box(STONE, [0, 0.7, 0], [W - 0.2, 1.4, D - 0.3], { b: 0.04, top: '#f2d0ac' }); for (let i = 0; i < 5; i++) k.box('#8a5a42', [-W / 2 + 0.15 + i * (W - 0.3) / 4, 0.75, D / 2 - 0.14], [0.09, 1.35, 0.07]); k.box('#8a5a42', [0, 0.98, D / 2 - 0.13], [W - 0.2, 0.09, 0.07]); roof(k, W - 0.2, D - 0.3, 1.38, 1.1, '#e0704a', '#c8573a'); doorAt(k, W * 0.18, D / 2 - 0.12); windowAt(k, -W * 0.24, 0.62, D / 2 - 0.1); windowAt(k, W / 2 - 0.08, 0.75, 0, PI / 2); k.box(STONE2, [W * 0.28, 2.3, -D * 0.2], [0.34, 1, 0.34]); k.pop() },
    house2(k) { k.box('#ecd3ae', [0, 0.95, 0], [1.7, 1.9, 1.7], { b: 0.04 }); roof(k, 1.75, 1.7, 1.88, 1.15, '#d98f4a', '#c0743a'); doorAt(k, -0.35, 0.87, 0, '#5a6fa0'); windowAt(k, 0.4, 0.62, 0.86); windowAt(k, 0, 1.5, 0.86, 0, 0.9); windowAt(k, 0.87, 1.35, 0.1, PI / 2) },
    chapel(k) { k.box(STONE, [0, 0.9, 0], [2.8, 1.8, 1.8], { b: 0.03, top: '#f2d0ac' }); roof(k, 2.8, 1.8, 1.78, 1.2, '#5f8f9f', '#4a7888'); doorAt(k, 0, 0.92, 0, '#7a4f38'); windowAt(k, -0.85, 1.0, 0.92, 0, 1.25); windowAt(k, 0.85, 1.0, 0.92, 0, 1.25); k.box(STONE, [-0.8, 2.6, -0.1], [1, 2.4, 1], { b: 0.04, top: '#f2d0ac' }); k.box(STONE2, [-0.8, 3.82, -0.1], [1.2, 0.14, 1.2]); for (const [x, z] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) k.box(STONE, [-0.8 + x, 4.3, -0.1 + z], [0.16, 0.9, 0.16]); k.lathe('#c98f3a', [-0.8, 3.95, -0.1], [[0.34, 0], [0.3, 0.07], [0.22, 0.25], [0.17, 0.5], [0.06, 0.6], [0, 0.6]], { top: '#ffd88a' }); k.tube('#2a1a18', [[-0.62, 3.98, 0.2], [-0.68, 4.15, 0.13], [-0.62, 4.3, 0.1], [-0.68, 4.45, 0.06]], 0.013); k.box(STONE2, [-0.8, 4.78, -0.1], [1.2, 0.12, 1.2]); k.add(new THREE.ConeGeometry(0.9, 1.2, 4), '#4a7888', mat([-0.8, 5.4, -0.1], [0, PI / 4, 0]), { flat: true, top: '#7fb0b8' }); k.ball('#ffd27a', [-0.8, 6.05, -0.1], 0.09, { em: 0.5 }) },
    stall(k) { k.box(WOOD, [0, 0.36, 0], [2.7, 0.7, 0.7], { b: 0.08 }); k.box('#b98a5a', [0, 0.73, 0], [2.85, 0.08, 0.85]); for (const x of [-1.3, 1.3]) k.cyl('#6b4630', [x, 0.95, -0.3], 0.05, 0.05, 1.9); for (let i = 0; i < 8; i++) k.box(i % 2 ? '#fff4e0' : '#e6564a', [-1.23 + i * 0.35, 1.72, 0.1], [0.36, 0.05, 1.15], { r: [0.32, 0, 0], sw: 0.02 }); for (let i = 0; i < 9; i++) k.ball(['#5fd0c0', '#ffb03a', '#f28fb0'][i % 3], [-1.1 + i * 0.27, 0.86, 0.05 + (i % 2) * 0.16], [0.09, 0.12, 0.09], { em: 0.15 }) },
    smithy(k) { k.box('#6e5a5a', [-0.8, 0.5, 0], [1.1, 1, 0.8]); k.box('#ff8a3a', [-0.8, 0.45, 0.38], [0.6, 0.4, 0.1], { em: 1.6 }); k.box('#5a4a4c', [-0.8, 1.5, -0.1], [0.5, 1.3, 0.5]); k.cyl('#7a4e31', [0.7, 0.25, 0.05], 0.26, 0.22, 0.5); k.box('#59636f', [0.7, 0.6, 0.05], [0.7, 0.2, 0.28]); k.cone('#59636f', [1.12, 0.6, 0.05], 0.12, 0.35, { r: [0, 0, -PI / 2] }); k.box('#9a6238', [0.1, 0.9, -0.3], [0.1, 1.8, 0.1]); k.box('#b8702e', [0.4, 1.75, 0], [2.0, 0.07, 1.1], { r: [0.15, 0, 0] }) },
    well(k) { k.cyl(STONE2, [0, 0.25, 0], 0.46, 0.44, 0.5, { d: 14 }); k.cyl('#1c3c48', [0, 0.49, 0], 0.34, 0.34, 0.03); for (const s of [-1, 1]) k.cyl(WOOD, [s * 0.4, 0.8, 0], 0.045, 0.045, 1.2); k.push(mat([0, 0, 0], [0, 0, 0], 0.62)); roof(k, 1.2, 1.1, 2.15, 0.55, '#e0704a', '#c8573a'); k.pop(); k.cyl('#c8a26a', [0, 0.95, 0], 0.012, 0.012, 0.6); k.cyl(WOOD, [0, 0.62, 0], 0.09, 0.11, 0.16) },
    keepgate(k) { arch(k, 4, STONE2, '#8f5f50', '#efe4cc'); for (let i = 0; i < 20; i++) k.cone('#efe4cc', [sin(i * 7.7) * 1.9, 0.2 + (i * 0.37) % 1.9, 0.52], 0.1 + (i % 3) * 0.04, 0.16, { r: [PI / 2, 0, 0], d: 7 }) },
    kelpgate(k) { arch(k, 5, '#8fa58f', '#5f7a6a', '#d8e6c8'); for (let i = 0; i < 14; i++) k.tube('#3f7a4f', [[-2 + i * 0.3, 2.3, 0.45], [-2 + i * 0.31, 1.7, 0.56], [-2.03 + i * 0.3, 1.2 + (i % 4) * 0.2, 0.52]], 0.04, { n: 6, d: 5 }) },
    forgegate(k) { arch(k, 5, '#59647a', '#3a4458', '#c98a3a'); for (const s of [-1, 1]) k.ico('#7ff4ff', [s * 2, 2.8, 0], [0.18, 0.5, 0.18], { flat: true, d: 0, em: 1.1 }) },
    belfry(k) { k.box('#8fa0a8', [0, 1.6, 0], [1.6, 3.4, 0.9], { b: 0.05, r: [0, 0, 0.06], j: 0 }); k.box('#6d7f88', [-0.2, 3.5, 0], [1.3, 0.5, 0.9], { r: [0, 0, 0.3] }); for (let i = 0; i < 10; i++) k.cone('#efe4cc', [sin(i * 5.1) * 0.7, 0.4 + i * 0.27, 0.46], 0.12, 0.15, { r: [PI / 2, 0, 0], d: 7 }) },
    belfryR(k) { k.box('#8fa0a8', [0, 1.1, 0], [1.6, 2.3, 0.9], { b: 0.05, r: [0, 0, -0.1] }); k.lathe('#4f8f86', [-0.2, 2.2, 0.25], [[0.6, 0], [0.55, 0.1], [0.4, 0.4], [0.32, 0.8], [0.1, 0.95], [0, 0.95]], { r: [0.3, 0, -0.5], top: '#d9a84a' }) },
    // growing things
    tree(k) { k.cyl('#7a5238', [0, 0.45, 0], 0.14, 0.08, 1.0, { d: 8, j: 0.05 }); k.tube('#7a5238', [[0, 0.6, 0], [0.2, 0.9, 0.05], [0.38, 1.15, 0.05]], 0.05); k.tube('#7a5238', [[0, 0.5, 0], [-0.2, 0.85, 0.05], [-0.36, 1.1, 0.12]], 0.045); const B = [[0, 1.5, 0, 0.55], [0.42, 1.25, 0.1, 0.4], [-0.4, 1.28, 0.18, 0.42], [0.05, 1.22, -0.4, 0.4], [0.1, 1.28, 0.42, 0.38], [-0.1, 1.88, -0.05, 0.36], [0.3, 1.62, 0.22, 0.32], [-0.3, 1.62, -0.2, 0.33]]; for (const [x, y, z, s] of B) { k.ico('#5f8f3f', [x, y, z], [s, s * 0.84, s], { d: 3, j: 0.07, top: '#b5cc58', sw: 0.45 }); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.2 + (i % 5) * 0.17, r = Math.sqrt(1 - (q - 0.3) ** 2) * s; k.ico(i % 3 ? '#8fb84a' : '#a9c452', [x + cos(a) * r * 0.92, y + (q - 0.15) * s * 0.85, z + sin(a) * r * 0.92], [0.12, 0.085, 0.12], { d: 1, sw: 0.5, top: '#d6df78', j: 0.02 }) } } },
    pine(k) { k.cyl('#5f4032', [0, 0.3, 0], 0.11, 0.08, 0.7, { d: 7 }); for (let i = 0; i < 5; i++) k.add(new THREE.ConeGeometry(0.62 - i * 0.105, 0.72, 9, 2), i % 2 ? '#3f6a4f' : '#37604a', mat([sin(i * 3) * 0.03, 0.72 + i * 0.38, 0], [0, i, 0]), { j: 0.09, top: '#8aa85a', sw: 0.35, flat: true }) },
    willow(k) { k.cyl('#5a4a38', [0, 0.55, 0], 0.16, 0.09, 1.2, { d: 7 }); k.ico('#7f9a4a', [0, 1.5, 0], [0.55, 0.36, 0.55], { d: 3, j: 0.06, sw: 0.3, top: '#c2cf6a' }); for (let i = 0; i < 44; i++) { const a = i * 2.4, r = 0.25 + (i % 5) * 0.09, L = 0.35 + (i * 7 % 5) * 0.12; const g = new THREE.PlaneGeometry(0.13, 1, 1, 5), P = g.attributes.position; for (let q = 0; q < P.count; q++) { const t = 0.5 - P.getY(q); P.setX(q, P.getX(q) * (1 - t * 0.7)); P.setZ(q, sin(t * 1.9) * 0.3) } g.computeVertexNormals(); for (const f of [0, PI]) k.add(g, i % 2 ? '#6f8f45' : '#8aa552', mat([cos(a) * r, 1.62 - r * 0.3 - (1.15 - L) / 2, sin(a) * r], [0, -a + PI / 2, 0], [f ? -1 : 1, 1.15 - L * 0.4, 1]), { sw: 0.55, top: '#b5c865' }) } },
    rock(k) { k.ico('#b98a74', [0, 0.18, 0], [0.42, 0.36, 0.38], { d: 1, j: 0.16, flat: true, top: '#e6c0a0' }); k.ico('#a87a68', [0.3, 0.08, 0.18], [0.2, 0.17, 0.2], { d: 1, j: 0.14, flat: true, top: '#d9b090' }) },
    spire(k) { for (const [x, z, h, r] of [[0, 0, 1.5, 0.3], [0.3, 0.12, 0.9, 0.2], [-0.24, 0.2, 0.7, 0.18]]) k.add(new THREE.ConeGeometry(r, h, 5, 2), '#59647a', mat([x, h / 2, z], [x * 0.3, x * 9, -x * 0.4]), { flat: true, j: 0.05, top: '#9fb0c8' }) },
    crystal(k) { for (const [x, z, h, a] of [[0, 0, 0.55, 0.05], [0.14, 0.06, 0.36, -0.45], [-0.13, 0.04, 0.32, 0.5], [0, -0.13, 0.28, 0.2]]) k.add(new THREE.ConeGeometry(0.075, h, 5), '#4fdbe6', mat([x, h / 2, z], [a * 0.4, 0, a]), { flat: true, em: 0.75, top: '#e6ffff' }) },
    fern(k) { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; k.tube('#6f8a45', [[0, 0, 0], [cos(a) * 0.17, 0.26, sin(a) * 0.17], [cos(a) * 0.36, 0.17, sin(a) * 0.36]], 0.03, { n: 5, d: 4, sw: 0.7, top: '#a8b55a' }) } },
    flower(k) { for (let i = 0; i < 5; i++) { const x = sin(i * 2.4) * 0.22, z = cos(i * 3.1) * 0.22, h = 0.2 + (i % 3) * 0.05; k.cyl('#7a9a45', [x, h / 2, z], 0.01, 0.01, h, { d: 4, sw: 0.6 }); for (let q = 0; q < 5; q++) k.ball(['#fff4e0', '#f28fb0', '#ffd27a'][i % 3], [x + cos(q * 1.257) * 0.04, h, z + sin(q * 1.257) * 0.04], [0.032, 0.014, 0.032], { d: 6, sw: 0.6 }); k.ball('#ffb03a', [x, h + 0.01, z], 0.02, { d: 6, sw: 0.6 }) } },
    reed(k) { for (let i = 0; i < 8; i++) { const x = sin(i * 2.4) * 0.22, z = cos(i * 3.1) * 0.22, h = 0.55 + (i % 4) * 0.12; k.cone('#8a9a52', [x, h / 2, z], 0.02, h, { d: 4, sw: 0.6 }); if (i % 3 === 0) k.ball('#8a5632', [x, h * 0.95, z], [0.035, 0.1, 0.035], { d: 7, sw: 0.6 }) } },
    pot(k) { k.lathe('#c8693f', [0, 0, 0], [[0.13, 0], [0.22, 0.12], [0.22, 0.24], [0.15, 0.33], [0.18, 0.37]], { top: '#ee9a68' }); for (let i = 0; i < 6; i++) k.ball(['#7fa04a', '#f28fb0'][i % 2], [cos(i) * 0.1, 0.42 + (i % 2) * 0.05, sin(i) * 0.1], 0.08, { sw: 0.2 }) },
    shell(k) { for (let i = -2; i <= 2; i++) k.ball(i % 2 ? '#ffc2a0' : '#fff0dc', [i * 0.035, 0.04, 0], [0.03, 0.025, 0.1 - abs(i) * 0.012], { r: [0, i * 0.24, 0], d: 7 }) },
    starfish(k) { for (let i = 0; i < 5; i++) k.cone('#ff8a4a', [sin(i * 1.257) * 0.08, 0.03, cos(i * 1.257) * 0.08], 0.05, 0.18, { r: [PI / 2, 0, -i * 1.257], d: 6, s: [1, 1, 0.5] }) },
    coral(k) { const c = ['#f0705a', '#ff9ab0', '#f7b04a'][k.i.length % 3]; for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 0.12 + (i % 3) * 0.08; k.tube(c, [[0, 0, 0], [cos(a) * r, 0.2, sin(a) * r], [cos(a) * r * 1.6, 0.42 + (i % 2) * 0.16, sin(a) * r * 1.6]], 0.045, { n: 6, d: 6, top: '#fff0dc' }) } },
    kelp(k) { for (let i = 0; i < 6; i++) { const x = sin(i * 2.4) * 0.22, z = cos(i * 3.1) * 0.22, H = 0.9 + (i % 3) * 0.35, g = new THREE.PlaneGeometry(0.2, H, 2, 12), P = g.attributes.position; for (let q = 0; q < P.count; q++) { const t = P.getY(q) / H + 0.5, e = P.getX(q); P.setXYZ(q, e * (1 - t * t * 0.85) * (1 + sin(t * 26) * 0.25) + sin(t * 5 + i) * 0.13 * t, P.getY(q) + H / 2, cos(t * 4 + i * 2) * 0.16 * t + abs(e) * 0.4) } g.computeVertexNormals(); for (const f of [1, -1]) k.add(g, i % 2 ? '#3f7a45' : '#5a7a3a', mat([x, 0, z], [0, i, 0], [f, 1, 1]), { sw: 1.0, top: '#b5b850' }) } },
    barnacle(k) { for (let i = 0; i < 6; i++) { const r = 0.07 + (i % 3) * 0.03; k.cone('#efe4cc', [sin(i * 2.4) * 0.17, 0.05, cos(i * 3.1) * 0.17], r, 0.14, { d: 8 }); k.cyl('#5a4038', [sin(i * 2.4) * 0.17, 0.115, cos(i * 3.1) * 0.17], r * 0.28, r * 0.28, 0.02, { d: 6 }) } },
    bones(k) { for (let i = 0; i < 7; i++) for (const s of [-1, 1]) k.tube('#efe6d0', [[0, 0.1, i * 0.42 - 1.3], [s * 0.75 * (1 - abs(i - 3) * 0.1), 0.65, i * 0.42 - 1.3], [s * 0.6, 1.35 - abs(i - 3) * 0.13, i * 0.42 - 1.4]], 0.05, { n: 8, d: 6 }); k.ball('#efe6d0', [0, 0.35, 2.0], [0.5, 0.35, 0.8]) },
    wreck(k) { k.push(mat([0, 0.3, 0], [0.1, 0, 0.32], 1.2)); for (let i = 0; i < 9; i++) { const z = i * 0.6 - 2.4, r = 1.15 * Math.sqrt(max(0.1, 1 - (z / 3) ** 2)); k.torus('#6b4a3a', [0, 0.9, z], r, 0.06, { arc: PI, r: [0, 0, PI], n: 14 }) } for (let j = 0; j < 7; j++) { const a = PI + 0.35 + j * 0.4; k.tube(j % 2 ? '#8a6248' : '#74513d', Array.from({ length: 7 }, (_, i) => { const z = i * 0.85 - 2.55, r = 1.18 * Math.sqrt(max(0.05, 1 - (z / 3) ** 2)); return [cos(a) * r, 0.9 + sin(a) * r, z] }), 0.13, { n: 16, d: 5 }) } k.cyl('#6b4a3a', [0, 2.0, 0.3], 0.1, 0.07, 3, { r: [0.15, 0, 0.1] }); k.box('#d8c8a8', [0.35, 2.5, 0.4], [1.2, 0.9, 0.03], { r: [0, 0.1, 0.4], sw: 0.1 }); k.pop() },
    boat(k) { for (let j = 0; j < 6; j++) { const a = PI + 0.25 + j * 0.53; k.tube(j % 2 ? '#e6564a' : '#fff0d8', Array.from({ length: 7 }, (_, i) => { const z = i * 0.3 - 0.9, r = 0.42 * Math.sqrt(max(0.04, 1 - (z / 1.02) ** 2)); return [cos(a) * r, 0.36 + sin(a) * r * 0.8, z] }), 0.085, { n: 12, d: 5 }) } k.box(WOOD, [0, 0.3, 0.1], [0.72, 0.05, 0.18]) },
    sconce(k) { k.box('#c98a3a', [0, 1.35, 0.05], [0.12, 0.3, 0.1]); k.lathe('#c98a3a', [0, 1.42, 0.2], [[0.04, 0], [0.14, 0.08], [0.16, 0.14]]); k.ball('#ffd88a', [0, 1.6, 0.2], [0.1, 0.15, 0.1], { em: 2.2 }) },
}
function arch(k, w, c, c2, c3) { for (const s of [-1, 1]) { k.box(c, [s * (w / 2 - 0.55), 1.2, 0], [0.95, 2.5, 0.95], { b: 0.05 }); k.box(c2, [s * (w / 2 - 0.55), 2.5, 0], [1.1, 0.16, 1.1]) } for (let i = 0; i < 9; i++) { const a = PI * i / 8, r = w / 2 - 0.75; k.box(i === 4 ? c3 : i % 2 ? c : c2, [cos(a) * r, 1.45 + sin(a) * r * 0.85, 0], [0.42, 0.48, 0.92], { r: [0, 0, a] }) } k.box('#0b0a12', [0, 0.95, -0.25], [w - 2, 2.1, 0.2]) }

export const THING = {
    post(k) { k.cyl('#59636f', [0, 0.55, 0], 0.12, 0.09, 1.1, { d: 10 }); k.cyl('#3a4450', [0, 0.05, 0], 0.24, 0.2, 0.12, { d: 12 }); k.torus('#ffc868', [0, 1.05, 0.02], 0.2, 0.05, { em: 0.55 }); k.ball('#59636f', [0, 1.05, 0], 0.11) },
    rest(k) { k.cyl(STONE2, [0, 0.08, 0], 0.42, 0.38, 0.16, { d: 8 }); for (const s of [-1, 1]) k.cyl('#7a4e31', [s * 0.26, 0.7, 0], 0.045, 0.045, 1.2); k.box('#7a4e31', [0, 1.3, 0], [0.75, 0.1, 0.12]); k.push(mat([0, 0, 0], [0, 0, 0], 0.55)); roof(k, 1.5, 0.8, 2.42, 0.45, '#4f8f8f', '#3f7a7c'); k.pop(); k.lathe('#f0bd55', [0, 0.82, 0], [[0.18, 0], [0.16, 0.04], [0.11, 0.17], [0.08, 0.32], [0.02, 0.38], [0, 0.38]], { em: 0.35, top: '#ffe9b0' }); k.ball('#8a5a20', [0, 0.8, 0], 0.045); k.box('#a9774a', [0, 0.3, 0.1], [0.62, 0.08, 0.32]) },
    sign(k) { k.cyl(WOOD, [0, 0.35, 0], 0.045, 0.05, 0.7); k.box('#c89a6a', [0, 0.75, 0.03], [0.68, 0.42, 0.08], { r: [-0.1, 0, 0.03] }); for (let i = 0; i < 3; i++) k.box('#6b4630', [0, 0.85 - i * 0.1, 0.08], [0.44 - i * 0.08, 0.025, 0.02]) },
    chime(k) { k.cyl('#6d7f88', [0, 0.1, 0], 0.42, 0.36, 0.2, { d: 8 }); for (const s of [-1, 1]) k.tube('#8fa58f', [[s * 0.32, 0.15, 0], [s * 0.36, 0.9, 0], [s * 0.18, 1.45, 0], [0, 1.6, 0]], 0.06); for (let i = 0; i < 5; i++) { const L = 0.75 - i * 0.1; k.cyl('#9af0dc', [-0.22 + i * 0.11, 1.35 - L / 2, 0], 0.032, 0.032, L, { em: 0.45 }) } },
    lampOff(k) { k.cyl('#4a5664', [0, 0.8, 0], 0.08, 0.055, 1.6); k.cyl('#3a4450', [0, 0.06, 0], 0.22, 0.17, 0.12); k.box('#3a4450', [0, 1.78, 0], [0.34, 0.42, 0.34]); k.box('#7a8a94', [0, 1.78, 0], [0.26, 0.32, 0.38]); k.add(new THREE.ConeGeometry(0.3, 0.24, 4), '#3a4450', mat([0, 2.1, 0], [0, PI / 4, 0]), { flat: true }) },
    lampOn(k) { k.box('#ffc868', [0, 1.78, 0], [0.28, 0.34, 0.4], { em: 2.4 }) },
    // staved like the dock it sits on (#11555 gap 5): three bevelled planks a
    // tone apart, a lip plank on top, bands deepened to struck gold
    chest(k) { for (let i = 0; i < 3; i++) k.box(i % 2 ? '#9a6238' : '#8a5630', [0, 0.065 + i * 0.13, 0], [0.72, 0.13, 0.5], { b: 0.045, v: 0.08 }); k.box('#a8683f', [0, 0.4, 0], [0.74, 0.055, 0.52], { b: 0.035, top: '#c08050' }); for (const x of [-0.26, 0.26]) k.box('#e8b04a', [x, 0.21, 0], [0.08, 0.44, 0.53], { b: 0.1, em: 0.1 }) },
    lid(k) { for (let i = 0; i < 3; i++) k.add(new THREE.CylinderGeometry(0.26, 0.26, 0.74, 6, 1, false, i * (PI / 3), PI / 3 + 0.03), i % 2 ? '#a8683f' : '#b97a4a', mat([0, 0, 0.25], [0, 0, PI / 2], [0.8, 1, 1]), { v: 0.07 }); for (const x of [-0.26, 0.26]) k.add(new THREE.CylinderGeometry(0.28, 0.28, 0.09, 14, 1, false, 0, PI), '#e8b04a', mat([x, 0, 0.25], [0, 0, PI / 2], [0.82, 1, 1]), { em: 0.1 }); k.box('#ffe09a', [0, -0.02, 0.51], [0.14, 0.17, 0.06], { em: 0.25 }) },
    door(k) { for (let i = 0; i < 4; i++) k.box(i % 2 ? '#8a5f42' : '#7a5238', [-0.37 + i * 0.25, 0.95, 0], [0.25, 1.9, 0.2], { b: 0.08 }); for (const y of [0.4, 1.4]) k.box('#59636f', [0, y, 0], [1.02, 0.13, 0.26]); k.cyl('#ffc868', [0, 0.92, 0.14], 0.13, 0.13, 0.06, { r: [PI / 2, 0, 0], em: 0.2 }); k.box('#241a22', [0, 0.9, 0.18], [0.045, 0.11, 0.02]) },
    bigdoor(k) { for (const s of [-1, 1]) k.box('#4a5f6a', [s * 0.25, 1.15, 0], [0.5, 2.3, 0.26], { b: 0.05, top: '#7a98a0' }); k.lathe('#ffc868', [0, 0.85, 0.16], [[0.24, 0], [0.21, 0.05], [0.15, 0.2], [0.11, 0.36], [0, 0.42]], { em: 0.3, s: [1, 1, 0.5] }); for (const y of [0.25, 1.75]) k.box('#c98a3a', [0, y, 0], [1.03, 0.12, 0.32]) },
    gate(k) { for (let i = 0; i < 5; i++) { k.cyl('#4f8f86', [-0.4 + i * 0.2, 0.95, 0], 0.045, 0.045, 1.9, { d: 8, top: '#a8d6c0' }); k.cone('#4f8f86', [-0.4 + i * 0.2, -0.03, 0], 0.045, 0.14, { r: [PI, 0, 0], d: 8 }) } for (const y of [0.45, 1.0, 1.55]) k.box('#3f7a72', [0, y, 0], [1, 0.09, 0.1]) },
    float(k) { k.ball('#ff8a3a', [0, 0, 0], [0.17, 0.15, 0.17], { em: 0.25 }); k.torus('#fff4e0', [0, 0, 0], 0.17, 0.035, { r: [PI / 2, 0, 0] }) },
    crack(k) { k.ico('#8a94a8', [0, 0.55, 0], [0.62, 0.72, 0.6], { d: 1, j: 0.13, flat: true, top: '#c8d4e0' }); for (const [a, b, c] of [[[0.1, 1.1, 0.42], [0.2, 0.7, 0.58], [0.02, 0.4, 0.6]], [[0.2, 0.7, 0.58], [0.45, 0.5, 0.42], [0.5, 0.2, 0.36]], [[-0.4, 0.9, 0.3], [-0.3, 0.6, 0.5], [0.02, 0.4, 0.6]]]) k.tube('#7ff4ff', [a, b, c], 0.022, { em: 1.1, n: 6, d: 4 }) },
    bottle(k) { k.lathe('#7fd6c0', [0, 0.1, 0], [[0.09, -0.16], [0.1, -0.1], [0.1, 0.06], [0.035, 0.14], [0.035, 0.22]], { r: [0, 0, 1.2], em: 0.15 }); k.cyl('#c8a26a', [-0.2, 0.18, 0], 0.03, 0.03, 0.07, { r: [0, 0, 1.2] }); k.cyl('#fff4d8', [0.02, 0.1, 0], 0.045, 0.045, 0.17, { r: [0, 0, 1.2], em: 0.3 }) },
    cat(k) { k.ball('#e88a3a', [0, 0.13, -0.03], [0.12, 0.13, 0.15]); k.ball('#f09a48', [0, 0.29, 0.07], 0.1); k.cone('#e88a3a', [-0.06, 0.39, 0.06], 0.04, 0.09); k.cone('#e88a3a', [0.06, 0.39, 0.06], 0.04, 0.09); eyes(k, 0.3, 0.155, 0.042, 0.022, '#2a4a2a'); k.ball('#fff4e0', [0, 0.14, 0.09], [0.06, 0.08, 0.05]); k.tube('#e88a3a', [[0, 0.07, -0.15], [0.14, 0.1, -0.2], [0.2, 0.28, -0.14]], 0.032) },
    raft(k) { for (let i = 0; i < 4; i++) k.cyl(i % 2 ? '#a9774a' : '#b98a5a', [-0.36 + i * 0.24, -0.09, 0], 0.115, 0.115, 0.98, { r: [PI / 2, 0, 0], d: 9 }); for (const z of [-0.3, 0.3]) k.box('#7a4e31', [0, 0.02, z], [0.96, 0.06, 0.1]); for (const [x, z] of [[-0.42, -0.42], [0.42, 0.42]]) k.ball('#ff8a3a', [x, 0.02, z], 0.09, { em: 0.12 }) },
}
