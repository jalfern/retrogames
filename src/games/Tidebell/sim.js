// TIDEBELL — the rules. Pure, seeded, fixed at 60 ticks a second. No DOM, no three.js.
import { getMap, rng, SEA, EBB, FLOOD, GREAT, WALL } from './world.js'
import { FOES, CHARMS, STRIKERS, SHOP, GRANTS, NAMES, TONGUES, talk } from './data.js'

const hyp = Math.hypot
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const R2 = Math.SQRT1_2
// #11465 — after a talk closes, the same A beside the same NPC waits this long
// before it opens again: a beat, so the wall of text never re-opens from line one.
const TALK_BEAT = 60

// #13525 — Nell the postwoman walks her pier: a pure clockwork of s.tick, so
// nothing is stored, nothing is saved, and a loaded run finds her mid-stride.
// A 23-second cycle: walk east along the pontoons at her built 0.8 u/s (2.8
// units in 3.5 s), turn and shield the letter, walk back, shield again, wait
// at the landing end for whoever is coming, then look out over the strait.
// face is the render's rotation.y — nell.js faces +Z.
const NELL_X0 = 72.6, NELL_X1 = 75.4, NELL_E = Math.PI / 2, NELL_W = -Math.PI / 2
function nellAt(tick) {
    const ph = (tick / 60) % 23
    if (ph < 3.5) return { x: NELL_X0 + (ph / 3.5) * (NELL_X1 - NELL_X0), mode: 'walk', face: NELL_E }
    if (ph < 7.5) return { x: NELL_X1, mode: 'idle', face: NELL_W }
    if (ph < 11) return { x: NELL_X1 - ((ph - 7.5) / 3.5) * (NELL_X1 - NELL_X0), mode: 'walk', face: NELL_W }
    if (ph < 15) return { x: NELL_X0, mode: 'idle', face: NELL_E }
    if (ph < 19) return { x: NELL_X0, mode: 'idle', face: NELL_W }
    return { x: NELL_X0 + 0.9, mode: 'idle', face: 0.6 }
}

// ---------------------------------------------------------------- making a world
export function createSim(seed = 1) {
    const s = {
        seed: seed >>> 0, tick: 0, map: 'sea', rand: rng(seed >>> 0),
        level: FLOOD, sea: SEA[FLOOD], tideT: 999, bellCd: 0, talkCd: {},
        hero: { x: 0, y: 0, z: 0, vz: 0, fx: R2, fy: R2, hp: 6, max: 6, breath: 100, act: null, t: 0, combo: 0, comboT: 0, charge: 0, inv: 0, hurt: 0, kx: 0, ky: 0, swim: false, wade: false, moving: 0, hook: null, hold: 0 },
        safe: [0, 0], rest: null,
        items: { glims: 0, ore: 0, tonic: 1, keys: {}, bigkeys: {}, harpoon: false, cloak: false, anchor: false, striker: 0, charms: [], bottles: 0 },
        lvl: 1, xp: 0, might: 0, lung: 0, kills: 0,
        flags: {}, opened: {}, foes: [], shots: [], drops: [], fx: [],
        dlg: null, menu: null, toast: null, toastT: 0, banner: null, bannerT: 0, deadT: 0, winT: 0, boss: null, freeze: 0, shake: 0, prev: {},
    }
    enter(s, 'sea')
    const g = getMap('sea')
    place(s, g.spawn[0] + 0.5, g.spawn[1] + 0.5)
    s.rest = { map: 'sea', x: s.hero.x, y: s.hero.y, level: FLOOD }
    return s
}
function place(s, x, y) { const h = s.hero; h.x = x; h.y = y; h.z = getMap(s.map).ground(x, y, s.sea); h.vz = 0; h.act = null; h.t = 0; h.kx = h.ky = 0; h.hook = null; s.safe = [x, y] }
export function enter(s, id) {
    s.map = id
    const g = getMap(id)
    s.foes = []; s.shots = []; s.drops = []; s.boss = null
    for (const e of g.ents) {
        if (e.type === 'foe') s.foes.push(spawn(e.kind, e.x + 0.5, e.y + 0.5, e.id, g, s))
        if (e.type === 'boss' && !s.opened[e.id]) { const b = spawn(e.kind, e.x + 0.5, e.y + 0.5, e.id, g, s); b.sleep = true; s.foes.push(b) }
    }
    s.fx.push({ k: 'enter', map: id })
}
function spawn(kind, x, y, id, g, s) {
    const d = FOES[kind]
    return { id, kind, x, y, hx: x, hy: y, z: g.ground(x, y, s.sea), fx: 0, fy: 1, hp: d.hp, max: d.hp, st: 'idle', t: Math.floor(s.rand() * 60), stun: 0, hurt: 0, kx: 0, ky: 0, dead: 0, a: s.rand() * 6.28, phase: 0, up: 0, n: 0 }
}

// ---------------------------------------------------------------- the ground, as things stand
export const hidden = (f) => f.st === 'under'
export const entAt = (g, x, y) => { if (!g._by) { g._by = {}; for (const e of g.ents) if (e.type !== 'foe' && e.type !== 'boss') g._by[e.x + ',' + e.y] = e } return g._by[x + ',' + y] }
// is the tile shut by a thing (not by its height)?
export function shut(s, e, level = s.level) {
    if (!e) return false
    switch (e.type) {
        case 'door': case 'shutter': case 'crack': return !s.opened[e.id]
        case 'gate': return level !== e.when
        case 'chest': case 'npc': case 'post': case 'sign': case 'rest': case 'chime': case 'lamp': return true
        default: return false
    }
}
function blocked(s, g, tx, ty, z, swimmer) {
    if (!g.in(tx, ty)) return true
    const k = g.i(tx, ty)
    if (g.solid[k] || g.H[k] >= WALL) return true
    const e = entAt(g, tx, ty)
    if (e && shut(s, e)) return true
    const top = g.top(tx, ty, s.sea)
    if (s.sea - top > 1.02) return swimmer ? s.sea > z + 1.4 : true
    return top > z + 1.15
}
function canStand(s, g, x, y, z, r, swimmer) {
    for (const [i, j] of [[-r, -r], [r, -r], [-r, r], [r, r]]) if (blocked(s, g, Math.floor(x + i), Math.floor(y + j), z, swimmer)) return false
    return true
}
function slide(s, g, o, dx, dy, r, swimmer) {
    let moved = false
    // you step from the tile you are on, not from the exact spot on its slope
    const here = g.top(Math.floor(o.x), Math.floor(o.y), s.sea), oz = Math.abs(here - o.z) < 1.6 ? Math.max(here, o.z) : o.z
    const stuck = !canStand(s, g, o.x, o.y, oz, r, swimmer)
    if (dx && (stuck ? !blocked(s, g, Math.floor(o.x + dx), Math.floor(o.y), oz, swimmer) : canStand(s, g, o.x + dx, o.y, oz, r, swimmer))) { o.x += dx; moved = true }
    if (dy && (stuck ? !blocked(s, g, Math.floor(o.x), Math.floor(o.y + dy), oz, swimmer) : canStand(s, g, o.x, o.y + dy, oz, r, swimmer))) { o.y += dy; moved = true }
    return moved
}
export const strikeDmg = (s) => 2 + s.might + STRIKERS[s.items.striker].dmg
export const breathMax = (s) => 100 + s.lung * 25
export const xpNext = (s) => Math.round(34 * Math.pow(1.38, s.lvl - 1))
const has = (s, c) => s.items.charms.includes(c)
const say = (s, t) => { s.toast = t; s.toastT = 200 }

// ---------------------------------------------------------------- one tick
// inp is in screen space: x right, y down. a strike/act, b bell, c roll, d tool, e tonic.
export function step(s, inp = {}) {
    s.tick++
    const p = s.prev, I = { x: inp.x || 0, y: inp.y || 0, a: !!inp.a, b: !!inp.b, c: !!inp.c, d: !!inp.d, e: !!inp.e }
    I.aP = I.a && !p.a; I.aR = !I.a && p.a; I.bP = I.b && !p.b; I.bR = !I.b && p.b; I.cP = I.c && !p.c; I.dP = I.d && !p.d; I.eP = I.e && !p.e
    const dir = (v) => (v > 0.5 ? 1 : v < -0.5 ? -1 : 0)
    I.nx = dir(I.x) !== dir(p.x || 0) ? dir(I.x) : 0; I.ny = dir(I.y) !== dir(p.y || 0) ? dir(I.y) : 0
    s.prev = { a: I.a, b: I.b, c: I.c, d: I.d, e: I.e, x: I.x, y: I.y }
    if (s.toastT > 0 && --s.toastT === 0) s.toast = null
    if (s.bannerT > 0 && --s.bannerT === 0) s.banner = null
    if (s.shake > 0) s.shake *= 0.88
    if (s.bellCd > 0) s.bellCd--
    for (const k in s.talkCd) if (--s.talkCd[k] <= 0) delete s.talkCd[k]
    // the sea is always on its way somewhere
    const to = SEA[s.level], d = to - s.sea
    if (d) { const v = Math.abs(d) > 5 || s.level === GREAT ? 0.055 : 0.03; s.sea = Math.abs(d) <= v ? to : s.sea + Math.sign(d) * v }
    s.tideT++
    // #13525 — Nell keeps her beat with the sea, not the hero: the clockwork
    // runs through talks and hit-stop so she never jumps when they end. Her ent
    // carries the live pose for render and reach; x is world minus the half-tile
    // that reach()'s +0.5 adds back.
    const ng = getMap(s.map), nell = ng._nell || (ng._nell = ng.ents.find((e) => e.id === 'nell'))
    if (nell) { const p = nellAt(s.tick); nell.x = p.x - 0.5; nell.y = 56; nell.mode = p.mode; nell.face = p.face }
    if (s.freeze > 0) { s.freeze--; return s }
    if (s.dlg) { stepDlg(s, I); return s }
    if (s.menu) { stepMenu(s, I); return s }
    if (s.deadT > 0) { if (--s.deadT === 0) revive(s); return s }
    const g = getMap(s.map)
    stepHero(s, g, I)
    if (s.map !== g.id) return s
    stepFoes(s, g)
    stepShots(s, g)
    stepDrops(s)
    return s
}

function stepHero(s, g, I) {
    const h = s.hero
    if (h.inv > 0) h.inv--
    if (h.hurt > 0) h.hurt--
    if (h.comboT > 0 && --h.comboT === 0) h.combo = 0
    // screen to world: the camera looks along (-1,-1)
    let wx = (I.x + I.y) * R2, wy = (I.y - I.x) * R2
    const m = hyp(wx, wy)
    if (m > 1) { wx /= m; wy /= m }
    const mag = Math.min(1, m)
    const top = g.top(Math.floor(h.x), Math.floor(h.y), s.sea)
    const depth = s.sea - top
    h.swim = depth > 1.02 && s.items.cloak
    h.wade = depth > 0.1 && !h.swim
    if (depth > 1.02 && !s.items.cloak && h.act !== 'zip') { swept(s); return }
    if (!h.swim && depth < 0.6 && (g.at(Math.floor(h.x), Math.floor(h.y)) >= 4) && h.act !== 'zip' && h.act !== 'roll') s.safe = [h.x, h.y]
    h.breath = Math.min(breathMax(s), h.breath + (h.act ? 0.25 : 0.7))
    h.moving = 0

    // knockback always resolves
    if (Math.abs(h.kx) + Math.abs(h.ky) > 0.004) { slide(s, g, h, h.kx, h.ky, 0.26, s.items.cloak); h.kx *= 0.82; h.ky *= 0.82 }

    if (h.act === 'zip') {
        const [tx, ty] = h.hook, dx = tx - h.x, dy = ty - h.y, d = hyp(dx, dy)
        h.t++
        const tz = g.ground(tx, ty, s.sea)
        if (d < 0.35 || h.t > 90) { h.x = tx; h.y = ty; h.z = tz; h.act = null; h.hook = null; h.inv = Math.max(h.inv, 12); s.fx.push({ k: 'land', x: h.x, y: h.y }) } else { h.x += dx / d * 0.3; h.y += dy / d * 0.3; h.z += (tz + 0.8 - h.z) * 0.15 }
        return
    }
    const face = () => { if (m > 0.2) { h.fx = wx / (hyp(wx, wy) || 1); h.fy = wy / (hyp(wx, wy) || 1) } }
    const walk = (k) => {
        if (mag < 0.12) return
        face()
        const sp = 0.074 * k * (h.swim ? 0.72 : h.wade ? 0.8 : 1)
        if (slide(s, g, h, wx * sp, wy * sp, 0.26, s.items.cloak)) h.moving = mag * k
    }
    // what is in front of us?
    const near = h.act ? null : reach(s, g)
    s.near = near

    if (h.act === 'swing') {
        h.t++
        const c = h.combo, hit = c === 3 ? 13 : 6, end = c === 3 ? 28 : 17
        if (h.t < 5) face()
        if (h.t < hit) slide(s, g, h, h.fx * (c === 3 ? 0.05 : 0.035), h.fy * (c === 3 ? 0.05 : 0.035), 0.26, s.items.cloak)
        if (h.t === hit) blow(s, g, c === 3 ? 1.75 : 1.55, c === 3 ? 0.1 : 0.05, strikeDmg(s) * (c === 3 ? (has(s, 'coral') ? 2.4 : 1.6) : 1), c === 3 ? 0.2 : 0.1)
        if (h.t > hit + 3 && I.aP) h.queue = true
        if (h.t > hit + 4 && I.cP) { h.act = null; roll(s, wx, wy, m) } else if (h.t >= end - (c === 3 ? 0 : 3) && h.queue && c < 3) swing(s)
        else if (h.t >= end) { h.act = null; h.comboT = 22; if (c === 3) h.combo = 0 }
        gravity(s, g); return
    }
    if (h.act === 'spin') {
        h.t++; walk(0.5)
        if (h.t === 6 || h.t === 14) blow(s, g, 2.1, -2, strikeDmg(s) * 1.5, 0.22)
        if (h.t > 24) h.act = null
        gravity(s, g); return
    }
    if (h.act === 'roll') {
        h.t++
        const v = h.t < 14 ? 0.15 : 0.07
        slide(s, g, h, h.rx * v, h.ry * v, 0.26, s.items.cloak); h.moving = 1
        if (h.t >= 20) h.act = null
        gravity(s, g); return
    }
    if (h.act === 'slam') {
        h.t++
        if (h.t === 17) {
            s.shake = 0.5; s.fx.push({ k: 'slam', x: h.x + h.fx * 0.9, y: h.y + h.fy * 0.9 })
            const cx = h.x + h.fx * 0.9, cy = h.y + h.fy * 0.9
            for (const f of s.foes) if (!f.dead && hyp(f.x - cx, f.y - cy) < 2.5 + FOES[f.kind].r && Math.abs(f.z + f.up - h.z) < 2.6) { f.guard = 0; hurtFoe(s, f, strikeDmg(s) * 2, f.x - cx, f.y - cy, 0.2, 'anchor'); if (!FOES[f.kind].boss) f.stun = Math.max(f.stun, 70); else f.anchored = 40 }
            for (const e of g.ents) if (e.type === 'crack' && !s.opened[e.id] && hyp(e.x + 0.5 - cx, e.y + 0.5 - cy) < 2.3) { s.opened[e.id] = 1; s.fx.push({ k: 'break', x: e.x + 0.5, y: e.y + 0.5 }) }
        }
        if (h.t > 34) h.act = null
        gravity(s, g); return
    }
    if (h.act === 'throw') { h.t++; if (h.t > 16) h.act = null; gravity(s, g); return }
    if (h.act === 'ring') {
        h.t++
        if (h.t === 8) ring(s, g, s.level === GREAT ? EBB : s.level === EBB ? FLOOD : EBB)
        if (h.t > 22) h.act = null
        gravity(s, g); return
    }
    if (h.act === 'long') { h.t++; if (h.t === 30) ring(s, g, GREAT); if (h.t > 70) h.act = null; gravity(s, g); return }

    // free: walk, and start things
    const charging = I.a && h.charge > 0
    walk(charging && h.charge > 14 ? 0.5 : h.hold > 10 ? 0.4 : 1)
    if (I.aP) { if (near && act(s, g, near)) { h.charge = 0; gravity(s, g); return } swing(s); h.charge = 1; gravity(s, g); return }
    if (I.a) { h.charge = Math.min(60, h.charge + 1); if (h.charge === 40) s.fx.push({ k: 'charged', x: h.x, y: h.y }) } else {
        if (h.charge >= 40 && h.breath >= 30) { h.act = 'spin'; h.t = 0; h.breath -= 30; s.fx.push({ k: 'spin', x: h.x, y: h.y }) }
        h.charge = 0
    }
    if (I.cP) roll(s, wx, wy, m)
    else if (I.dP) tool(s, g)
    else if (I.eP) tonic(s)
    else if (s.flags.bell) {
        const deepBell = s.map === 'sea' && TONGUES.every((t) => s.flags[t.flag])
        if (I.b && s.bellCd === 0) { h.hold++; if (deepBell && h.hold === 50 && s.level !== GREAT) { h.act = 'long'; h.t = 0; h.hold = 0; s.fx.push({ k: 'long', x: h.x, y: h.y }) } }
        if (h.hold > 0 && (I.bR || !deepBell) && !h.act) { h.act = 'ring'; h.t = 0; h.hold = 0 }
        if (!I.b) h.hold = 0
    }
    gravity(s, g)
    // doors to elsewhere
    const e = entAt(g, Math.floor(h.x), Math.floor(h.y))
    if (e && e.type === 'warp' && (!e.after || s.opened[e.after]) && (e.to !== 'belfry' || s.level === GREAT)) { if (!s.onWarp) warp(s, e) } else s.onWarp = false
    // things you simply pick up
    if (e && !s.opened[e.id]) {
        if (e.type === 'bottle') { s.opened[e.id] = 1; s.items.bottles++; s.fx.push({ k: 'pick', x: h.x, y: h.y }); say(s, 'A letter in a bottle. ' + s.items.bottles + ' of 5.') }
        if (e.type === 'cat') { s.opened[e.id] = 1; s.flags.cat = 1; s.fx.push({ k: 'meow', x: h.x, y: h.y }); say(s, 'Biscuit climbs into your hood. She does not say thank you.') }
    }
    // a boss wakes when you step into its room
    for (const f of s.foes) if (f.sleep && hyp(f.x - h.x, f.y - h.y) < 6.2 && Math.abs(f.y - h.y) < 4.4) { f.sleep = false; f.st = 'wake'; f.t = 0; s.boss = f.id; s.banner = [FOES[f.kind].name, FOES[f.kind].title]; s.bannerT = 170; s.fx.push({ k: 'boss', kind: f.kind }) }
}
function gravity(s, g) {
    const h = s.hero, gr = h.swim ? s.sea - 0.55 : g.ground(h.x, h.y, s.sea)
    if (h.z > gr + 0.7) { h.vz -= 0.022; h.z += h.vz; h.air = true; if (h.z <= gr) { h.z = gr; h.vz = 0 } } else { if (h.air) { h.air = false; s.fx.push({ k: 'land', x: h.x, y: h.y }) } h.vz = 0; h.z += (gr - h.z) * 0.35 }
}
function swing(s) {
    const h = s.hero
    h.combo = h.combo >= 3 ? 1 : h.combo + 1; h.act = 'swing'; h.t = 0; h.queue = false; h.comboT = 0
    // lean towards the nearest foe in front, so swings feel like they mean it
    let best = null, bd = 2.6
    for (const f of s.foes) { if (f.dead) continue; const dx = f.x - h.x, dy = f.y - h.y, d = hyp(dx, dy); if (d < bd && (dx * h.fx + dy * h.fy) / (d || 1) > 0.2) { bd = d; best = f } }
    if (best) { const d = hyp(best.x - h.x, best.y - h.y) || 1; h.fx = (best.x - h.x) / d; h.fy = (best.y - h.y) / d }
    s.fx.push({ k: 'swing', n: h.combo, x: h.x, y: h.y })
}
function roll(s, wx, wy, m) {
    const h = s.hero, cost = has(s, 'feather') ? 12 : 24
    if (h.breath < cost) { s.fx.push({ k: 'puff', x: h.x, y: h.y }); return }
    h.breath -= cost
    if (m > 0.2) { const q = hyp(wx, wy); h.rx = wx / q; h.ry = wy / q } else { h.rx = h.fx; h.ry = h.fy }
    h.fx = h.rx; h.fy = h.ry; h.act = 'roll'; h.t = 0; h.inv = Math.max(h.inv, 16); h.charge = 0
    s.fx.push({ k: 'roll', x: h.x, y: h.y })
}
function tonic(s) {
    if (!s.items.tonic || s.hero.hp >= s.hero.max) return
    s.items.tonic--; s.hero.hp = Math.min(s.hero.max, s.hero.hp + 6); s.fx.push({ k: 'heal', x: s.hero.x, y: s.hero.y })
}
// TOOL picks the right thing: a post in front means harpoon, otherwise the anchor
export function aimPost(s, g) {
    const h = s.hero
    let best = null, bs = 0.55
    for (const e of g.ents) if (e.type === 'post') {
        const dx = e.x + 0.5 - h.x, dy = e.y + 0.5 - h.y, d = hyp(dx, dy)
        if (d < 1.2 || d > 9.5) continue
        const c = (dx * h.fx + dy * h.fy) / d
        if (c > bs && clear(g, h.x, h.y, e.x + 0.5, e.y + 0.5, h.z + 2.2)) { bs = c; best = e }
    }
    return best
}
export function clear(g, x0, y0, x1, y1, z) {
    const n = Math.ceil(hyp(x1 - x0, y1 - y0) * 3)
    for (let i = 1; i < n; i++) { const x = Math.floor(x0 + (x1 - x0) * i / n), y = Math.floor(y0 + (y1 - y0) * i / n); if (g.at(x, y) > z || (g.solid[g.i(x, y)] && g.at(x, y) + 2 > z)) return false }
    return true
}
function tool(s, g) {
    const h = s.hero
    const post = s.items.harpoon && aimPost(s, g)
    if (s.items.harpoon && (post || !s.items.anchor)) {
        h.act = 'throw'; h.t = 0
        if (post) { const d = hyp(post.x + 0.5 - h.x, post.y + 0.5 - h.y); h.fx = (post.x + 0.5 - h.x) / d; h.fy = (post.y + 0.5 - h.y) / d }
        s.shots.push({ k: 'hook', mine: true, x: h.x, y: h.y, z: h.z + 0.9, vx: h.fx * 0.42, vy: h.fy * 0.42, t: 0, life: 23, post: post ? post.id : null })
        s.fx.push({ k: 'throw', x: h.x, y: h.y })
    } else if (s.items.anchor) { if (h.breath < 28) { s.fx.push({ k: 'puff', x: h.x, y: h.y }); return } h.breath -= 28; h.act = 'slam'; h.t = 0; s.fx.push({ k: 'heave', x: h.x, y: h.y }) }
}

// ---------------------------------------------------------------- the bell
function ring(s, g, to) {
    const h = s.hero
    s.level = to; s.tideT = 0
    s.bellCd = to === GREAT ? 200 : has(s, 'pearl') ? 45 : 90
    s.flags.rung = 1
    s.fx.push({ k: 'bell', x: h.x, y: h.y, z: h.z, to })
    for (const f of s.foes) {
        const d = hyp(f.x - h.x, f.y - h.y)
        if (!f.dead && d < 4.5 && !FOES[f.kind].boss) { f.stun = Math.max(f.stun, 50); f.st = 'idle'; f.t = 0 }
        if (f.kind === 'hush' && d < 7) f.rung = 1
    }
    for (const e of g.ents) if (e.type === 'chime' && hyp(e.x + 0.5 - h.x, e.y + 0.5 - h.y) < 5) {
        if (to === e.when) { if (!s.opened[e.opens]) { s.opened[e.opens] = 1; s.opened[e.id] = 1; s.fx.push({ k: 'chime', x: e.x + 0.5, y: e.y + 0.5 }); say(s, 'The chime answers. Something slides open.') } } else { s.fx.push({ k: 'chimeNo', x: e.x + 0.5, y: e.y + 0.5 }); say(s, 'The chime hums, then stops. It wants the sea ' + (e.when === FLOOD ? 'in.' : 'out.')) }
    }
}
function swept(s) {
    const h = s.hero
    s.fx.push({ k: 'splash', x: h.x, y: h.y, big: 1 })
    if (h.hp > 1) h.hp--
    h.inv = 70; h.x = s.safe[0]; h.y = s.safe[1]; h.act = null; h.kx = h.ky = 0; h.hook = null
    const g = getMap(s.map)
    if (s.sea - g.top(Math.floor(h.x), Math.floor(h.y), s.sea) > 1.02) { const r = s.rest; if (r.map === s.map) { h.x = r.x; h.y = r.y } }
    h.z = g.ground(h.x, h.y, s.sea) + 2
    say(s, 'The sea takes you back to dry ground.')
}

// ---------------------------------------------------------------- touching things
function reach(s, g) {
    const h = s.hero
    let best = null, bs = 1.75
    for (const e of g.ents) {
        if (!['npc', 'chest', 'sign', 'rest', 'door'].includes(e.type)) continue
        if ((e.type === 'chest' || e.type === 'door') && s.opened[e.id]) continue
        const dx = e.x + 0.5 - h.x, dy = e.y + 0.5 - h.y, d = hyp(dx, dy)
        if (d > 1.75 || Math.abs(g.top(Math.floor(e.x), Math.floor(e.y), s.sea) - h.z) > 1.3) continue
        const v = d - ((dx * h.fx + dy * h.fy) / (d || 1)) * 0.6 + 0.6
        if (v < bs) { bs = v; best = e }
    }
    return best
}
function act(s, g, e) {
    const h = s.hero, it = s.items
    // a fight comes before a chat
    for (const f of s.foes) if (!f.dead && !f.sleep && f.st !== 'under' && hyp(f.x - h.x, f.y - h.y) < 2.2 && e.type !== 'door') return false
    // #11465 — post-talk beat: the tick after a talk closes, the same A beside
    // the same person is swallowed (no re-open, no swing), so talking again is
    // a pause, not an attack and not the identical wall of text from line one.
    if ((e.type === 'npc' || e.type === 'sign') && s.talkCd[e.id]) return true
    if (e.type === 'npc') { const t = talk(e.who, s); s.dlg = { who: e.who, name: NAMES[e.who], lines: t.lines, i: 0, do: t.do, menu: t.menu, ent: e.id, t: 0 }; s.fx.push({ k: 'talk', who: e.who }); return true }
    if (e.type === 'sign') { s.dlg = { who: null, name: '', lines: [e.text], i: 0, ent: e.id, t: 0 }; s.fx.push({ k: 'talk' }); return true }
    if (e.type === 'rest') {
        s.hero.hp = s.hero.max; s.hero.breath = breathMax(s); s.rest = { map: s.map, x: h.x, y: h.y, level: s.level }
        s.saveReq = true; s.fx.push({ k: 'rest', x: e.x + 0.5, y: e.y + 0.5 }); say(s, 'You sit a while. Your place is kept.')
        const alive = s.foes.filter((f) => FOES[f.kind].boss)
        for (const q of g.ents) if (q.type === 'foe' && hyp(q.x - h.x, q.y - h.y) > 9 && !s.foes.some((f) => f.id === q.id && !f.dead)) { s.foes = s.foes.filter((f) => f.id !== q.id); s.foes.push(spawn(q.kind, q.x + 0.5, q.y + 0.5, q.id, g, s)) }
        return alive.length >= 0
    }
    if (e.type === 'door') {
        const pool = e.lock === 'bigkey' ? it.bigkeys : it.keys
        if (pool[s.map] > 0) { pool[s.map]--; s.opened[e.id] = 1; s.fx.push({ k: 'unlock', x: e.x + 0.5, y: e.y + 0.5 }) } else { s.fx.push({ k: 'locked', x: e.x + 0.5, y: e.y + 0.5 }); say(s, e.lock === 'bigkey' ? "It wants the keeper's key." : 'Locked. There will be a key in here somewhere.') }
        return true
    }
    if (e.type === 'chest') {
        if (e.clear) { const [x0, y0, x1, y1] = e.clear; if (s.foes.some((f) => !f.dead && f.x > x0 && f.x < x1 && f.y > y0 && f.y < y1)) { say(s, 'It will not open while something is watching.'); s.fx.push({ k: 'locked', x: e.x + 0.5, y: e.y + 0.5 }); return true } }
        s.opened[e.id] = 1; s.fx.push({ k: 'chest', x: e.x + 0.5, y: e.y + 0.5, gives: e.gives }); grant(s, e.gives); return true
    }
    return false
}
export function grant(s, what) {
    const it = s.items
    let words = GRANTS[what]
    if (what.startsWith('charm:')) { const c = what.slice(6); if (!has(s, c)) it.charms.push(c); words = [CHARMS[c].name, CHARMS[c].text] } else if (what === 'glim20') it.glims += 20
    else if (what === 'heart') { s.hero.max += 2; s.hero.hp = s.hero.max } else if (what === 'ore') it.ore++
    else if (what === 'key') it.keys[s.map] = (it.keys[s.map] || 0) + 1
    else if (what === 'bigkey') it.bigkeys[s.map] = (it.bigkeys[s.map] || 0) + 1
    else if (what === 'bell') s.flags.bell = 1
    else it[what] = true
    s.dlg = { who: null, item: what, name: words[0], lines: [words[1]], i: 0, t: 0 }
    s.fx.push({ k: 'grant', what })
}
function stepDlg(s, I) {
    const d = s.dlg
    d.t++
    // told to ring the bell? then the bell works, even with the words still up
    if (I.bP && s.flags.bell && !d.do && !d.menu && !d.item && d.i === d.lines.length - 1) { s.dlg = null; s.prev.b = false; if (d.ent) s.talkCd[d.ent] = TALK_BEAT; return }
    if (d.t < 8 || !(I.aP || I.cP)) return
    const full = d.lines[d.i].length * 0.5
    if (d.t < full && I.aP) { d.t = full; return }
    s.fx.push({ k: 'next' })
    if (++d.i < d.lines.length) { d.t = 0; return }
    s.dlg = null
    if (d.ent) s.talkCd[d.ent] = TALK_BEAT
    s.prev.a = true
    if (d.do) effect(s, d.do)
    if (d.menu) openMenu(s, d.menu)
}
function effect(s, e) {
    if (e === 'bell') grant(s, 'bell')
    if (e === 'bottles') { s.flags.bottlesDone = 1; s.items.glims += 60; grant(s, 'heart') }
    if (e === 'cat') { s.flags.catDone = 1; grant(s, 'charm:whisker') }
    if (e === 'lamps') { s.flags.lampsDone = 1; s.items.glims += 40; grant(s, 'charm:tooth') }
}
function openMenu(s, kind) {
    const it = s.items, o = []
    if (kind === 'shop') for (const w of SHOP) { const gone = w.once && s.flags['sold-' + w.id]; if (!gone) o.push({ ...w, act: 'buy' }) }
    if (kind === 'smith' && it.striker < 2) { const n = STRIKERS[it.striker + 1]; o.push({ id: 'forge', label: n.name, text: 'Takes ' + n.ore + ' ore. You have ' + it.ore + '.', cost: n.glim, ore: n.ore, act: 'forge' }) }
    if (kind === 'level') o.push({ id: 'might', label: 'Arm', text: 'Hit harder.' }, { id: 'heart', label: 'Heart', text: 'One more heart.' }, { id: 'lung', label: 'Breath', text: 'Roll and spin for longer.' })
    if (kind !== 'level') o.push({ id: 'leave', label: 'Leave', text: '' })
    s.menu = { kind, title: kind === 'shop' ? "Tansy's stall" : kind === 'smith' ? "Odd's forge" : 'You feel stronger', o, sel: 0, t: 0 }
}
function stepMenu(s, I) {
    const m = s.menu, it = s.items
    m.t++
    if (m.t < 10) return
    const mv = I.ny || I.nx
    if (mv) { m.sel = (m.sel + mv + m.o.length) % m.o.length; s.fx.push({ k: 'next' }) }
    if (I.cP && m.kind !== 'level') { s.menu = null; return }
    if (!I.aP) return
    const o = m.o[m.sel]
    if (m.kind === 'level') {
        if (o.id === 'might') s.might++
        if (o.id === 'heart') { s.hero.max += 2 }
        if (o.id === 'lung') s.lung++
        s.hero.hp = s.hero.max; s.menu = null; s.fx.push({ k: 'level', x: s.hero.x, y: s.hero.y }); return
    }
    if (o.id === 'leave') { s.menu = null; return }
    if (it.glims < o.cost || (o.ore && it.ore < o.ore)) { s.fx.push({ k: 'locked' }); m.no = 30; m.note = it.glims < o.cost ? 'Not enough glims.' : 'Not enough ore.'; return }
    it.glims -= o.cost
    s.fx.push({ k: 'buy' })
    if (o.act === 'forge') { it.ore -= o.ore; it.striker++; s.menu = null; say(s, STRIKERS[it.striker].name + '. It has a better voice, too.'); return }
    if (o.id === 'tonic') it.tonic++
    if (o.once) s.flags['sold-' + o.id] = 1
    if (o.id === 'coral') { s.menu = null; grant(s, 'charm:coral') } else if (o.id === 'heart') { s.menu = null; grant(s, 'heart') } else m.note = 'Tonics: ' + it.tonic
}
function warp(s, e) {
    const from = s.map
    s.onWarp = true
    const deep = e.to === 'belfry' || from === 'belfry'
    if (from === 'sea') s.seaLevel = s.level
    s.level = from === 'sea' ? EBB : (deep ? GREAT : s.seaLevel ?? EBB)
    s.sea = SEA[s.level]
    enter(s, e.to)
    const g = getMap(e.to)
    let x, y
    if (e.at === 'in') { [x, y] = g.spawn } else { const w = g.ents.find((q) => q.id === e.at); x = w.x; y = w.y + 1 }
    place(s, x + 0.5, y + 0.5)
    s.hero.fx = 0; s.hero.fy = from === 'sea' ? -1 : 1
    s.onWarp = false
    s.rest = { map: s.map, x: s.hero.x, y: s.hero.y, level: s.level }
    s.saveReq = true
    if (g.name) { s.banner = [g.name, '']; s.bannerT = 140 }
}
function revive(s) {
    const r = s.rest
    s.level = r.level; s.sea = SEA[r.level]
    enter(s, r.map); place(s, r.x, r.y)
    s.hero.hp = s.hero.max; s.hero.inv = 90; s.items.glims = Math.floor(s.items.glims * 0.9)
    s.fx.push({ k: 'revive', x: r.x, y: r.y })
}

// ---------------------------------------------------------------- hitting and being hit
function blow(s, g, range, minDot, dmg, push) {
    const h = s.hero
    let any = false
    for (const f of s.foes) {
        if (f.dead || f.sleep || f.st === 'under') continue
        const dx = f.x - h.x, dy = f.y - h.y, d = hyp(dx, dy), r = FOES[f.kind].r
        if (d > range + r || Math.abs(f.z + f.up - h.z) > 2.4) continue
        if (d > r + 0.35 && (dx * h.fx + dy * h.fy) / d < minDot) continue
        if (hurtFoe(s, f, dmg, dx, dy, push, 'strike')) any = true
    }
    for (const e of g.ents) if (e.type === 'lamp' && !s.flags[e.id]) { if (hyp(e.x + 0.5 - h.x, e.y + 0.5 - h.y) < 1.9) { s.flags[e.id] = 1; s.fx.push({ k: 'lamp', x: e.x + 0.5, y: e.y + 0.5 }); say(s, 'The lamp catches.') } }
    for (const q of s.shots) if (!q.mine && hyp(q.x - h.x, q.y - h.y) < range + 0.3) { q.mine = true; q.vx *= -1.6; q.vy *= -1.6; q.t = 0; q.k2 = 1; s.fx.push({ k: 'parry', x: q.x, y: q.y }) }
    if (any) { s.freeze = push > 0.15 ? 5 : 3; s.shake = Math.max(s.shake, push > 0.15 ? 0.28 : 0.14) }
}
export function hurtFoe(s, f, dmg, dx, dy, push, how) {
    const d = hyp(dx, dy) || 1, D = FOES[f.kind]
    let k = 1
    if (f.kind === 'crab' && !f.stun && how === 'strike' && (f.fx * -dx + f.fy * -dy) / d > 0.35) k = 0.34
    if (f.kind === 'knight' && !f.stun && (f.guard ?? 1) && f.st !== 'swing' && how === 'strike' && (f.fx * -dx + f.fy * -dy) / d > 0.2) k = 0.12
    if (f.kind === 'jelly' && f.st === 'spark' && how === 'strike') { hurtHero(s, 1, f.x, f.y); k = 0 }
    if (f.kind === 'anemone' && f.st === 'shut') k = 0
    if (f.kind === 'jaw' && f.st === 'flop') k = 2.2
    if (D.boss) k = f.open ? 1.25 : 0.12
    if (f.kind === 'hush' && f.echo) k = 0
    if (k < 0.5) { s.fx.push({ k: 'clank', x: f.x, y: f.y, z: f.z }); if (!k) return false }
    f.hp -= dmg * k; f.hurt = 9; if (how) f.angry = 1
    if (!D.boss) { f.kx += dx / d * push; f.ky += dy / d * push; if (f.st === 'wind') { f.st = 'idle'; f.t = 0 } }
    s.fx.push({ k: 'hit', x: f.x, y: f.y, z: f.z + f.up, heavy: push > 0.15, n: Math.round(dmg * k), kind: f.kind })
    if (f.hp <= 0) killFoe(s, f)
    return true
}
function killFoe(s, f) {
    const D = FOES[f.kind]
    f.dead = 1; f.t = 0
    s.kills++
    s.fx.push({ k: 'die', x: f.x, y: f.y, z: f.z, kind: f.kind, boss: !!D.boss })
    if (has(s, 'tooth') && s.kills % 6 === 0) s.hero.hp = Math.min(s.hero.max, s.hero.hp + 1)
    if (D.boss) {
        s.opened[f.id] = 1; s.boss = null; s.shake = 1; s.shots = []
        for (const q of s.foes) if (q.echo) { q.dead = 1; q.t = 0 }
        for (let i = 0; i < 24; i++) drop(s, f.x, f.y, 'glim')
        if (f.kind === 'hush') { s.flags.won = 1; s.winT = 1; s.saveReq = true; s.level = EBB } else {
            const t = TONGUES.find((q) => q.boss === f.kind); s.flags[t.flag] = 1; s.hero.hp = s.hero.max; s.saveReq = true
            const left = TONGUES.filter((q) => !s.flags[q.flag]).length
            s.after = { t: 130, dlg: { who: null, item: 'tongue', name: t.name[0].toUpperCase() + t.name.slice(1), lines: [left ? 'It is still warm. ' + (left === 2 ? 'Two more.' : 'One more.') : 'That is all three. Marrow said: hold the bell, do not tap it.'], i: 0, t: 0 } }
        }
    } else {
        const n = 1 + Math.floor(s.rand() * 3) + (f.kind === 'knight' ? 5 : 0)
        for (let i = 0; i < n; i++) drop(s, f.x, f.y, 'glim')
        if (s.rand() < (s.hero.hp <= 2 ? 0.5 : 0.18)) drop(s, f.x, f.y, 'heart')
    }
    s.xp += D.xp
}
const drop = (s, x, y, k) => { const a = s.rand() * 6.28, v = 0.03 + s.rand() * 0.05; s.drops.push({ k, x, y, z: 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 0.09 + s.rand() * 0.05, t: 0 }) }
function stepDrops(s) {
    const h = s.hero
    for (const d of s.drops) {
        d.t++; d.x += d.vx; d.y += d.vy; d.vx *= 0.92; d.vy *= 0.92; d.vz -= 0.008; d.z += d.vz; if (d.z < 0) { d.z = 0; d.vz *= -0.4 }
        const dx = h.x - d.x, dy = h.y - d.y, q = hyp(dx, dy)
        if (d.t > 25 && q < 2.6) { d.x += dx / q * 0.12; d.y += dy / q * 0.12 }
        if (d.t > 25 && q < 0.5) { d.gone = 1; if (d.k === 'glim') { s.items.glims++; s.fx.push({ k: 'glim' }) } else { h.hp = Math.min(h.max, h.hp + 2); s.fx.push({ k: 'heal', x: h.x, y: h.y }) } }
    }
    s.drops = s.drops.filter((d) => !d.gone && d.t < 900)
    if (s.after && --s.after.t <= 0) { s.dlg = s.after.dlg; s.after = null; s.fx.push({ k: 'grant', what: 'tongue' }) } else if (!s.after && !s.menu && !s.dlg && s.xp >= xpNext(s) && s.lvl < 12) { s.xp -= xpNext(s); s.lvl++; openMenu(s, 'level'); s.fx.push({ k: 'levelup', x: h.x, y: h.y }) }
}
export function hurtHero(s, dmg, fx, fy) {
    const h = s.hero
    if (h.inv > 0 || h.act === 'zip' || s.deadT || s.flags.won) return false
    if (has(s, 'whisker') && h.wade && dmg > 1) dmg--
    h.hp -= dmg; h.inv = 62; h.hurt = 16; h.charge = 0; h.hold = 0
    if (h.act !== 'slam') h.act = null
    const dx = h.x - fx, dy = h.y - fy, d = hyp(dx, dy) || 1
    h.kx = dx / d * 0.16; h.ky = dy / d * 0.16
    s.shake = 0.4; s.freeze = 4; s.fx.push({ k: 'hurt', x: h.x, y: h.y })
    if (h.hp <= 0) { h.hp = 0; s.deadT = 150; s.fx.push({ k: 'down', x: h.x, y: h.y }) }
    return true
}

// ---------------------------------------------------------------- the locals
function stepFoes(s, g) {
    const h = s.hero
    for (const f of s.foes) {
        const D = FOES[f.kind]
        if (f.dead) { f.dead++; continue }
        const dx = h.x - f.x, dy = h.y - f.y, d = hyp(dx, dy) || 0.001
        if (d > 15 || f.sleep) continue
        if (f.hurt > 0) f.hurt--
        const tx = Math.floor(f.x), ty = Math.floor(f.y), top = g.top(tx, ty, s.sea), depth = s.sea - top
        f.wet = depth > 0.1; f.deep = depth > 1.02
        const swims = f.kind === 'jaw' || f.kind === 'gull' || f.kind === 'jelly' || D.boss || f.kind === 'anemone'
        // the tide does your fighting for you, if you let it
        if (f.st === 'under') { if (f.deep) continue; f.st = 'idle'; f.t = 0; s.fx.push({ k: 'emerge', x: f.x, y: f.y }) }
        if (f.deep && !swims) { f.x = f.hx; f.y = f.hy; if (s.tideT > 5 && s.tick > 5) hurtFoe(s, f, 3, 0, 1, 0, null); s.fx.push({ k: 'splash', x: f.x, y: f.y }); if (f.dead) continue; f.stun = 80; if (s.sea - g.top(Math.floor(f.x), Math.floor(f.y), s.sea) > 1.02) { f.st = 'under'; f.stun = 0; continue } }
        const gr = g.ground(f.x, f.y, s.sea)
        f.z += ((f.deep ? s.sea - 0.5 : gr) - f.z) * 0.2
        if (Math.abs(f.kx) + Math.abs(f.ky) > 0.004) { slideF(s, g, f, f.kx, f.ky); f.kx *= 0.8; f.ky *= 0.8 }
        if (f.stun > 0) { f.stun--; if (f.kind === 'gull') f.up += (0.2 - f.up) * 0.1; continue }
        f.t++
        const ux = dx / d, uy = dy / d, lvl = Math.abs(f.z - h.z) < 1.6
        const see = d < 7.5 && (lvl || f.kind === 'gull' || f.kind === 'jelly' || f.kind === 'anemone') && !s.deadT
        if (D.boss) { BOSS[f.kind](s, g, f, { h, dx, dy, d, ux, uy, D }); continue }
        const turn = (k) => { f.fx += (ux - f.fx) * k; f.fy += (uy - f.fy) * k; const q = hyp(f.fx, f.fy) || 1; f.fx /= q; f.fy /= q }
        const touch = (r = 0) => { if (d < D.r + 0.3 + r && Math.abs(f.z + f.up - h.z) < 1.3) return hurtHero(s, D.dmg, f.x, f.y); return false }
        const wander = (sp) => { if (f.t % 110 === 0) f.a = s.rand() * 6.28; const back = hyp(f.x - f.hx, f.y - f.hy) > 2.5; if (back) f.a = Math.atan2(f.hy - f.y, f.hx - f.x); f.fx = Math.cos(f.a); f.fy = Math.sin(f.a); if (f.t % 110 < 60) slideF(s, g, f, f.fx * sp, f.fy * sp) }
        switch (f.kind) {
            case 'crab':
                if (f.st === 'idle') { if (!see) { wander(0.012); break } turn(0.07); const side = Math.sin(f.t * 0.04) > 0 ? 1 : -1; if (d > 1.5) slideF(s, g, f, (ux * 0.55 - uy * side * 0.8) * D.sp, (uy * 0.55 + ux * side * 0.8) * D.sp); if (d < 1.9 && f.t > 50) { f.st = 'wind'; f.t = 0 } } else if (f.st === 'wind') { turn(0.04); if (f.t > 26) { f.st = 'swing'; f.t = 0 } } else { if (f.t < 10) { slideF(s, g, f, f.fx * 0.11, f.fy * 0.11); touch(0.25) } if (f.t > 34) { f.st = 'idle'; f.t = 0 } }
                break
            case 'drownling':
                if (f.st === 'idle') { if (!see) { wander(0.01); break } turn(0.06); if (d > 1.2) slideF(s, g, f, ux * D.sp, uy * D.sp); if (d < 2.3 && f.t > 45) { f.st = 'wind'; f.t = 0; s.fx.push({ k: 'groan', x: f.x, y: f.y }) } } else if (f.st === 'wind') { turn(0.05); if (f.t > 32) { f.st = 'swing'; f.t = 0 } } else { if (f.t < 13) { slideF(s, g, f, f.fx * 0.12, f.fy * 0.12); touch(0.3) } if (f.t > 48) { f.st = 'idle'; f.t = 0 } }
                break
            case 'jaw':
                if (!f.wet) { if (f.st !== 'flop') { f.st = 'flop'; f.t = 0 } if (f.t % 24 === 0) { f.a = s.rand() * 6.28; f.fx = Math.cos(f.a); f.fy = Math.sin(f.a); s.fx.push({ k: 'flop', x: f.x, y: f.y }) } if (f.t % 24 < 8) slideF(s, g, f, f.fx * 0.02, f.fy * 0.02); break }
                if (f.st === 'flop') { f.st = 'idle'; f.t = 0 }
                if (f.st === 'idle') { if (!(d < 6.5)) { wander(0.02); break } turn(0.08); if (d > 2.2) slideF(s, g, f, ux * D.sp, uy * D.sp, true); if (d < 3.6 && f.t > 60) { f.st = 'wind'; f.t = 0 } } else if (f.st === 'wind') { turn(0.08); if (f.t > 28) { f.st = 'leap'; f.t = 0; f.lx = f.fx; f.ly = f.fy; s.fx.push({ k: 'splash', x: f.x, y: f.y }) } } else { const q = f.t / 34; f.up = Math.sin(q * Math.PI) * 2.6; f.x += f.lx * 0.105; f.y += f.ly * 0.105; touch(0.1); if (g.at(Math.floor(f.x), Math.floor(f.y)) >= s.sea + 2) { f.x -= f.lx * 0.105; f.y -= f.ly * 0.105 } if (q >= 1) { f.up = 0; f.st = 'idle'; f.t = 0; s.fx.push({ k: 'splash', x: f.x, y: f.y }) } }
                break
            case 'gull':
                if (f.st === 'idle') { f.up += (3.4 - f.up) * 0.05; f.a += 0.025; const ox = (see ? h.x : f.hx) + Math.cos(f.a) * 3.2, oy = (see ? h.y : f.hy) + Math.sin(f.a) * 3.2; const vx = (ox - f.x) * 0.03, vy = (oy - f.y) * 0.03; f.x += clamp(vx, -0.06, 0.06); f.y += clamp(vy, -0.06, 0.06); f.fx = -Math.sin(f.a); f.fy = Math.cos(f.a); if (see && f.t > 130) { f.st = 'wind'; f.t = 0; s.fx.push({ k: 'screech', x: f.x, y: f.y }) } } else if (f.st === 'wind') { turn(0.15); f.up += (3.9 - f.up) * 0.08; if (f.t > 32) { f.st = 'dive'; f.t = 0; f.lx = ux; f.ly = uy; f.len = clamp(d + 1.6, 3, 7) } } else if (f.st === 'dive') { const q = f.t / 34; f.x += f.lx * f.len / 34; f.y += f.ly * f.len / 34; f.up = 3.9 * Math.pow(Math.abs(q * 2 - 1), 1.6) * (q < 0.5 ? 1 : 0.35) + 0.25; touch(0.15); if (q >= 1) { f.st = 'peck'; f.t = 0 } } else { f.up += (0.1 - f.up) * 0.2; if (f.t > 56) { f.st = 'idle'; f.t = 0 } }
                break
            case 'jelly':
                f.up += (1.1 + Math.sin(f.t * 0.05 + f.a) * 0.3 - f.up) * 0.1
                if (f.st !== 'spark') { if (see) slideF(s, g, f, ux * D.sp, uy * D.sp, true); else wander(0.008); if (f.t > 130) { f.st = 'spark'; f.t = 0; s.fx.push({ k: 'spark', x: f.x, y: f.y }) } } else { if (f.t > 26 && d < 1.55 && Math.abs(f.z - h.z) < 2) hurtHero(s, 1, f.x, f.y); if (f.t > 80) { f.st = 'idle'; f.t = 0 } }
                break
            case 'anemone': {
                const open = s.level === FLOOD || s.sea > f.z + 0.2
                if (!open) { f.st = 'shut'; f.t = 0; break }
                if (f.st === 'shut') { f.st = 'idle'; f.t = 0 }
                turn(0.1)
                if (d < 7.5 && f.t === 60) f.st = 'wind'
                if (f.t >= 90) { if (d < 8) { for (const a of [-0.28, 0, 0.28]) { const c = Math.cos(a), q = Math.sin(a); s.shots.push({ k: 'spine', x: f.x, y: f.y, z: Math.max(f.z, s.sea) + 0.7, vx: (ux * c - uy * q) * 0.075, vy: (ux * q + uy * c) * 0.075, t: 0, life: 110 }) } s.fx.push({ k: 'spit', x: f.x, y: f.y }) } f.st = 'idle'; f.t = 0 }
                break
            }
            case 'knight':
                f.guard = 1
                if (f.st === 'idle') { if (!see) { wander(0.008); break } turn(0.05); if (d > 1.7) slideF(s, g, f, ux * D.sp, uy * D.sp); if (d < 2.3 && f.t > 60) { f.st = 'wind'; f.t = 0; f.n++; s.fx.push({ k: 'growl', x: f.x, y: f.y }) } } else if (f.st === 'wind') { turn(0.03); if (f.t > 36) { f.st = 'swing'; f.t = 0 } } else { if (f.t < 9) slideF(s, g, f, f.fx * 0.13, f.fy * 0.13); if (f.t < 12 && d < 2 && (f.fx * ux + f.fy * uy) > 0.2 && Math.abs(f.z - h.z) < 1.4) hurtHero(s, D.dmg, f.x, f.y); if (f.t > 62) { f.st = 'idle'; f.t = 0 } }
                break
        }
        // elbow room
        for (const o of s.foes) if (o !== f && !o.dead) { const ax = f.x - o.x, ay = f.y - o.y, q = hyp(ax, ay); if (q > 0.01 && q < 0.8) slideF(s, g, f, ax / q * 0.012, ay / q * 0.012, true) }
    }
    s.foes = s.foes.filter((f) => f.dead < 90)
}
function slideF(s, g, f, dx, dy, water) {
    const fly = f.kind === 'gull' || f.kind === 'jelly'
    const ok = (x, y) => {
        const tx = Math.floor(x), ty = Math.floor(y)
        if (!g.in(tx, ty) || g.H[g.i(tx, ty)] >= WALL) return false
        const e = entAt(g, tx, ty)
        if (e && shut(s, e)) return false
        const top = g.top(tx, ty, s.sea)
        if (fly) return top < f.z + 3 || top <= s.sea + 3
        if (g.solid[g.i(tx, ty)]) return false
        if (f.kind === 'jaw') return top < s.sea + 0.4 || f.st === 'flop'
        if (FOES[f.kind].boss) return true
        if (s.sea - top > 1.02 && !water) return false
        return top <= f.z + 1.15 && top >= f.z - 1.6
    }
    if (ok(f.x + dx, f.y)) f.x += dx
    if (ok(f.x, f.y + dy)) f.y += dy
}

// ---------------------------------------------------------------- the four
// A boss is only really hurt while it is 'open'. Each one is opened by the sea.
const home = (f, r) => { const x = f.x - f.hx, y = f.y - f.hy, d = hyp(x, y); if (d > r) { f.x = f.hx + x / d * r; f.y = f.hy + y / d * r } }
const near = (s, f, r, dmg) => { const h = s.hero; if (hyp(h.x - f.x, h.y - f.y) < r && Math.abs(h.z - f.z - Math.min(f.up, 1)) < 2.6) return hurtHero(s, dmg, f.x, f.y); return false }
const aim = (f, ux, uy, k) => { f.fx += (ux - f.fx) * k; f.fy += (uy - f.fy) * k; const q = hyp(f.fx, f.fy) || 1; f.fx /= q; f.fy /= q }
const go = (f, st) => { f.st = st; f.t = 0 }
const BOSS = {
    // OLD PINCH: afloat it is a cork in a shell. Drop the sea out from under it.
    pinch(s, g, f, { d, ux, uy, h }) {
        const mad = f.hp < f.max * 0.5
        f.open = f.st === 'stuck' || f.st === 'dazed'
        if (f.immune > 0) f.immune--
        if (f.st === 'wake') { if (f.t > 90) go(f, 'walk'); return }
        const wet = s.sea > 2.9
        if (wet && !['float', 'dazed'].includes(f.st)) { go(f, 'float'); f.up = 0 }
        switch (f.st) {
            case 'walk': aim(f, ux, uy, 0.05); { const side = Math.sin(f.t * 0.025) > 0 ? 1 : -1; if (d > 1.9) { f.x += (ux * 0.7 - uy * side * 0.6) * (mad ? 0.042 : 0.032); f.y += (uy * 0.7 + ux * side * 0.6) * (mad ? 0.042 : 0.032) } } if (d < 3 && f.t > 55) { go(f, 'raise'); s.fx.push({ k: 'growl', x: f.x, y: f.y, big: 1 }) } else if (f.t > 170) { go(f, 'spit') } break
            case 'raise': aim(f, ux, uy, 0.05); if (f.t > (mad ? 30 : 40)) { go(f, 'crash'); f.lx = clamp(d - 1.1, 0, 2.6) / 8 } break
            case 'crash': if (f.t <= 8) { f.x += f.fx * f.lx; f.y += f.fy * f.lx } if (f.t === 8) { s.shake = 0.5; s.fx.push({ k: 'slam', x: f.x + f.fx * 1.2, y: f.y + f.fy * 1.2 }); if (hyp(h.x - f.x - f.fx * 1.3, h.y - f.y - f.fy * 1.3) < 1.45) hurtHero(s, 2, f.x, f.y) } if (f.t > 12) go(f, 'stuck'); break
            case 'stuck': if (f.t > (mad ? 62 : 84)) go(f, 'walk'); break
            case 'spit': aim(f, ux, uy, 0.08); if (f.t % 16 === 10 && f.t < 60) bubble(s, f, ux, uy, (s.rand() - 0.5) * 0.5); if (f.t > 74) go(f, 'walk'); break
            case 'float': f.a += 0.02; f.x += Math.cos(f.a) * 0.03; f.y += Math.sin(f.a * 0.8) * 0.03; f.fx = Math.cos(f.a * 2); f.fy = Math.sin(f.a * 2); if (f.t % (mad ? 48 : 66) === 40) for (const a of [-0.35, 0, 0.35]) bubble(s, f, ux, uy, a); if (d < 1.8) near(s, f, 1.7, 1); if (s.sea < 2.1) { if (f.immune > 0) go(f, 'walk'); else { go(f, 'dazed'); f.immune = 900; s.shake = 0.8; s.fx.push({ k: 'slam', x: f.x, y: f.y, big: 1 }) } } break
            case 'dazed': if (f.t > 230) go(f, 'walk'); break
        }
        home(f, 5)
    },
    // THE CHOIR: owns the water. Take the water away.
    choir(s, g, f, { ux, uy, h }) {
        const mad = f.hp < f.max * 0.5
        const wet = s.sea > 2.4
        f.open = f.st === 'beached' || f.st === 'gasp'
        if (f.st === 'wake') { if (s.level === EBB && f.t > 60) { s.level = FLOOD; s.tideT = 0; s.fx.push({ k: 'hymn', x: f.x, y: f.y }) } if (f.t > 90 && wet) go(f, 'circle'); return }
        if (!wet && !['beached', 'hymn'].includes(f.st)) { go(f, 'beached'); f.up = 0; s.shake = 0.6; s.fx.push({ k: 'slam', x: f.x, y: f.y, big: 1 }) }
        switch (f.st) {
            case 'circle': f.a += (mad ? 0.03 : 0.022); { const tx = f.hx + Math.cos(f.a) * 5.2, ty = f.hy + Math.sin(f.a) * 2.3; const vx = tx - f.x, vy = ty - f.y, q = hyp(vx, vy) || 1; f.x += vx / q * Math.min(q, 0.13); f.y += vy / q * Math.min(q, 0.13); aim(f, vx / q, vy / q, 0.2) } if (f.t > (mad ? 90 : 130)) go(f, f.n++ % 2 ? 'sing' : 'aim'); break
            case 'aim': aim(f, ux, uy, 0.12); if (f.t > 40) { go(f, 'lunge'); f.lx = ux; f.ly = uy; s.fx.push({ k: 'splash', x: f.x, y: f.y, big: 1 }) } break
            case 'lunge': f.x += f.lx * 0.19; f.y += f.ly * 0.19; f.up = Math.sin(Math.min(1, f.t / 40) * Math.PI) * 1.9; near(s, f, 1.35, 2); if (f.t > 40) { f.up = 0; go(f, 'gasp'); s.fx.push({ k: 'splash', x: f.x, y: f.y, big: 1 }) } break
            case 'gasp': if (f.t > 46) go(f, 'circle'); break
            case 'sing': aim(f, ux, uy, 0.1); if (f.t % 20 === 12) { const n = mad ? 5 : 3; for (let i = 0; i < n; i++) note(s, f, ux, uy, (i - (n - 1) / 2) * 0.32 + (f.t % 40 ? 0.12 : -0.12)) } if (f.t > 72) go(f, 'circle'); break
            case 'beached': if (f.t % 40 === 20) { near(s, f, 1.75, 1); s.fx.push({ k: 'flop', x: f.x, y: f.y }) } if (f.t > (mad ? 250 : 310)) go(f, 'hymn'); break
            case 'hymn': f.open = true; if (f.t === 1) s.fx.push({ k: 'hymn', x: f.x, y: f.y }); if (f.t > 60 && s.level === EBB) { s.level = FLOOD; s.tideT = 0; s.bellCd = Math.max(s.bellCd, 170) } if (wet) go(f, 'circle'); break
        }
        homeBox(f, 6.6, 3.8); void h
    },
    // GALVANE: lightning, and nowhere to put it. Make it land in water.
    galvane(s, g, f, { ux, uy, d, h }) {
        const mad = f.hp < f.max * 0.5
        f.open = f.st === 'stuck' || f.st === 'short'
        if (f.anchored > 0) { f.anchored--; if (f.up < 1.6 && f.st !== 'short') { go(f, 'stuck') } }
        const over = s.sea - g.top(Math.floor(f.x), Math.floor(f.y), s.sea) > 0.5
        switch (f.st) {
            case 'wake': f.up += (3 - f.up) * 0.05; if (f.t > 90) go(f, 'hover'); break
            case 'hover': f.up += (3 - f.up) * 0.06; f.a += 0.018; { const tx = f.hx + Math.cos(f.a) * 4.6, ty = f.hy + Math.sin(f.a) * 2.6; f.x += (tx - f.x) * 0.04; f.y += (ty - f.y) * 0.04 } aim(f, ux, uy, 0.08); if (f.t > (mad ? 70 : 105)) go(f, f.n++ % 3 === 1 ? 'storm' : 'mark'); break
            case 'mark': aim(f, ux, uy, 0.14); f.up += (4.2 - f.up) * 0.1; if (f.t < 34) { f.tx = h.x; f.ty = h.y } if (f.t > 50) { go(f, 'dive'); f.sx = f.x; f.sy = f.y; s.fx.push({ k: 'screech', x: f.x, y: f.y, big: 1 }) } break
            case 'dive': { const q = Math.min(1, f.t / 16); f.x = f.sx + (f.tx - f.sx) * q; f.y = f.sy + (f.ty - f.sy) * q; f.up = 4.2 * (1 - q); if (q >= 1) { near(s, f, 1.35, 2); s.shake = 0.6; if (over) { go(f, 'short'); s.fx.push({ k: 'short', x: f.x, y: f.y }) } else { go(f, 'stuck'); s.fx.push({ k: 'slam', x: f.x, y: f.y }) } } break }
            case 'stuck': f.up = 0; if (f.t > (mad ? 58 : 78)) go(f, 'hover'); break
            case 'short': f.up = 0; if (f.t > 200) { go(f, 'hover'); for (let i = 0; i < 10; i++) bolt(s, f.x, f.y, i / 10 * 6.28) } break
            case 'storm': f.up += (3.6 - f.up) * 0.1; if (f.t % (mad ? 15 : 22) === 6 && f.t < 100) s.shots.push({ k: 'strike', x: h.x + (s.rand() - 0.5) * 2.4, y: h.y + (s.rand() - 0.5) * 2.4, z: h.z, vx: 0, vy: 0, t: 0, life: 62 }); if (f.t > 130) go(f, 'hover'); break
        }
        homeBox(f, 7, 4.4); void d
    },
    // THE HUSH: it cannot stand being heard. Later there are three of it, and two of them
    // answer the bell. The one that stays quiet is the one that is there.
    hush(s, g, f, { ux, uy, d, h }) {
        const third = f.hp < f.max * 0.36, second = f.hp < f.max * 0.7
        f.open = f.st === 'heard' || f.st === 'reel'
        if (f.echo) { f.open = false }
        f.up += (0.7 + Math.sin(f.t * 0.04 + f.a) * 0.25 - f.up) * 0.05
        if (f.st === 'wake') { if (f.t > 110) go(f, 'drift'); return }
        if (second && !f.echo && f.st === 'drift') { f.sw = (f.sw || 0) + 1; if (f.sw > 420) { f.sw = 0; s.level = s.level === EBB ? FLOOD : EBB; s.tideT = 0; s.fx.push({ k: 'hymn', x: f.x, y: f.y }); s.bellCd = Math.max(s.bellCd, 60) } }
        if (third && !f.echo && !f.split) { f.split = 1; for (const a of [2.1, 4.2]) { const e = { ...f, id: f.id + a, echo: true, a: f.a + a, x: f.hx + Math.cos(a) * 4, y: f.hy + Math.sin(a) * 2, hp: 999, max: 999, st: 'drift', t: 20, split: 1 }; s.foes.push(e) } s.fx.push({ k: 'split', x: f.x, y: f.y }) }
        if (f.rung) {
            f.rung = 0
            if (f.echo) { f.show = 150; s.fx.push({ k: 'echo', x: f.x, y: f.y }) } else if (f.st !== 'reel' && !(f.immune > 0)) { go(f, 'heard'); f.immune = 330; s.fx.push({ k: 'shriek', x: f.x, y: f.y }) }
        }
        if (f.show > 0) f.show--
        if (f.immune > 0) f.immune--
        switch (f.st) {
            case 'drift': aim(f, ux, uy, 0.06); { f.a += 0.012; const tx = f.hx + Math.cos(f.a) * 4.4, ty = f.hy + Math.sin(f.a * 1.4) * 2.4; f.x += clamp((tx - f.x) * 0.02, -0.045, 0.045); f.y += clamp((ty - f.y) * 0.02, -0.045, 0.045) } if (f.t > (f.echo ? 190 : second ? 95 : 120)) { f.n++; go(f, f.n % 3 === 0 && !f.echo ? 'ringout' : d < 4.5 ? 'reach' : 'cast') } break
            case 'reach': aim(f, ux, uy, 0.08); if (f.t === 38) { f.tx = f.fx; f.ty = f.fy; s.fx.push({ k: 'growl', x: f.x, y: f.y, big: 1 }) } if (f.t > 38 && f.t < 54) { f.x += f.tx * 0.2; f.y += f.ty * 0.2; near(s, f, 1.4, f.echo ? 1 : 2) } if (f.t > 90) go(f, 'drift'); break
            case 'cast': aim(f, ux, uy, 0.1); if (f.t % 18 === 12 && f.t < 60) for (const a of second ? [-0.3, 0, 0.3] : [0]) note(s, f, ux, uy, a + (s.rand() - 0.5) * 0.2); if (f.t > 78) go(f, 'drift'); break
            case 'ringout': if (f.t === 50) for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; note(s, f, Math.cos(a), Math.sin(a), 0) } if (f.t > 84) go(f, 'drift'); break
            case 'heard': if (f.t > (second ? 170 : 210)) go(f, 'reel'); break
            case 'reel': if (f.t > 40) go(f, 'drift'); break
        }
        homeBox(f, 7.4, 4.4); void h; void g
    },
}
const homeBox = (f, w, d) => { f.x = clamp(f.x, f.hx - w, f.hx + w); f.y = clamp(f.y, f.hy - d, f.hy + d) }
const shotFrom = (k, sp) => (s, f, ux, uy, a) => { const c = Math.cos(a), q = Math.sin(a); s.shots.push({ k, x: f.x + ux * 0.9, y: f.y + uy * 0.9, z: s.hero.z + 0.6, vx: (ux * c - uy * q) * sp, vy: (ux * q + uy * c) * sp, t: 0, life: 150 }); s.fx.push({ k: 'spit', x: f.x, y: f.y }) }
const bubble = shotFrom('bubble', 0.06), note = shotFrom('note', 0.078)
const bolt = (s, x, y, a) => s.shots.push({ k: 'bolt', x, y, z: s.hero.z + 0.6, vx: Math.cos(a) * 0.1, vy: Math.sin(a) * 0.1, t: 0, life: 70 })

function stepShots(s, g) {
    const h = s.hero
    for (const q of s.shots) {
        q.t++; q.x += q.vx; q.y += q.vy
        if (q.k === 'strike') { if (q.t === 46) { s.fx.push({ k: 'bolt', x: q.x, y: q.y }); const r = h.wade || h.swim ? 1.9 : 1.05; if (hyp(q.x - h.x, q.y - h.y) < r) hurtHero(s, 2, q.x, q.y) } if (q.t > q.life) q.gone = 1; continue }
        if (q.k === 'hook') {
            const post = q.post && g.ents.find((e) => e.id === q.post)
            if (post && hyp(post.x + 0.5 - q.x, post.y + 0.5 - q.y) < 0.5) { h.act = 'zip'; h.t = 0; h.hook = [post.land[0] + 0.5, post.land[1] + 0.5]; q.gone = 1; s.fx.push({ k: 'latch', x: q.x, y: q.y }); continue }
            for (const f of s.foes) if (!f.dead && !f.sleep && hyp(f.x - q.x, f.y - q.y) < FOES[f.kind].r + 0.3) { q.gone = 1; hurtFoe(s, f, 2, -q.vx, -q.vy, FOES[f.kind].boss ? 0 : 0.42, 'hook'); if (!FOES[f.kind].boss) { f.stun = 60; f.up = Math.min(f.up, 0.6) } break }
        } else if (q.mine) {
            for (const f of s.foes) if (!f.dead && !f.sleep && hyp(f.x - q.x, f.y - q.y) < FOES[f.kind].r + 0.3) { q.gone = 1; hurtFoe(s, f, 3, q.vx, q.vy, 0.1, 'shot'); break }
        } else if (hyp(h.x - q.x, h.y - q.y) < 0.42 && Math.abs(q.z - 0.6 - h.z) < 1.5) { if (hurtHero(s, 1, q.x - q.vx * 9, q.y - q.vy * 9)) q.gone = 1 }
        const tx = Math.floor(q.x), ty = Math.floor(q.y)
        if (!g.in(tx, ty) || g.at(tx, ty) > q.z + 1.2 || q.t > q.life) { q.gone = 1; s.fx.push({ k: 'poof', x: q.x, y: q.y, z: q.z, s: q.k }) }
    }
    s.shots = s.shots.filter((q) => !q.gone)
}

// ---------------------------------------------------------------- keeping your place
export function saveState(s) {
    return { v: 1, seed: s.seed, rest: s.rest, seaLevel: s.seaLevel, items: s.items, lvl: s.lvl, xp: s.xp, might: s.might, lung: s.lung, kills: s.kills, flags: s.flags, opened: s.opened, max: s.hero.max, tick: s.tick }
}
export function loadState(d) {
    if (!d || d.v !== 1 || !d.rest) return null
    const c = JSON.parse(JSON.stringify(d)), s = createSim(c.seed)
    Object.assign(s, { rest: c.rest, seaLevel: c.seaLevel, items: { ...s.items, ...c.items }, lvl: c.lvl, xp: c.xp, might: c.might, lung: c.lung, kills: c.kills, flags: c.flags, opened: c.opened, tick: c.tick })
    s.level = c.rest.level; s.sea = SEA[s.level]
    enter(s, c.rest.map); place(s, c.rest.x, c.rest.y)
    s.hero.max = c.max; s.hero.hp = c.max; s.fx = [{ k: 'enter', map: s.map }]
    return s
}
// one number for the whole world, so two runs can be compared at a glance.
// #11458 — the nightly bot reads this digest as the world's liveness: a hash
// invariant over the last 30 steps at the tick cap is a softlock, a moving one
// is merely unfinished (endurance). The old fold covered world entities only,
// so a state where the world stands still BY DESIGN — a talk, a death, a menu,
// a swing — froze the digest while the sim's own clock ran underneath it
// (seed 20261256: a three-line talk spanned tick 9000 with the sea at rest,
// and a live run was filed as a softlock). Every clock that runs while a step
// runs is folded now — hero act/charge/hold/inv/hurt/combo, foe clocks and
// stun, shot and drop timers, the dlg/menu/death/hit-stop/toast/banner/bell
// countdowns, the item counts — so a live world moves the digest every tick,
// and only a world where truly nothing runs holds it. The tick itself (and
// tideT, its heartbeat) stay out: they are the clock the gate measures
// against, not world state — a corpse ages in f.dead, and that clock is meant
// to be still, so it stays out too.
function worldHash(s) {
    let a = 2166136261
    const mix = (v) => { a = Math.imul(a ^ Math.round(v * 1000), 16777619) }
    const h = s.hero, it = s.items
    for (const v of [h.x, h.y, h.z, h.hp, h.breath, s.sea, it.glims, s.xp, s.shots.length]) mix(v)
    mix(s.level); mix(h.act ? h.t : -1); mix(h.charge); mix(h.hold); mix(h.inv); mix(h.hurt); mix(h.combo); mix(h.comboT)
    mix(it.ore); mix(it.tonic); mix(it.bottles); mix(it.charms.length); mix(it.striker)
    let ks = 0; for (const k in it.keys) ks += it.keys[k]
    let bk = 0; for (const k in it.bigkeys) bk += it.bigkeys[k]
    mix(ks); mix(bk); mix(it.harpoon ? 1 : 0); mix(it.cloak ? 1 : 0); mix(it.anchor ? 1 : 0)
    for (const f of s.foes) { mix(f.x); mix(f.y); mix(f.z); mix(f.up); mix(f.hp); mix(f.t); mix(f.stun) }
    for (const q of s.shots) { mix(q.t); mix(q.x); mix(q.y) }
    for (const d of s.drops) { mix(d.t); mix(d.x); mix(d.y); mix(d.z) }
    if (s.dlg) { mix(s.dlg.i); mix(s.dlg.t) } else mix(-1)
    if (s.menu) { mix(s.menu.sel); mix(s.menu.t) } else mix(-2)
    if (s.after) mix(s.after.t); else mix(-3)
    mix(s.deadT); mix(s.freeze); mix(s.toastT); mix(s.bannerT); mix(s.bellCd)
    for (const k in s.talkCd) mix(s.talkCd[k])
    return a >>> 0
}
export function simState(s) {
    const h = s.hero
    return { score: s.kills, done: !!s.flags.won, hash: worldHash(s), tick: s.tick, map: s.map, x: +h.x.toFixed(3), y: +h.y.toFixed(3), z: +h.z.toFixed(2), hp: h.hp, max: h.max, level: s.level, sea: +s.sea.toFixed(2), lvl: s.lvl, xp: s.xp, glims: s.items.glims, kills: s.kills, flags: Object.keys(s.flags).length, opened: Object.keys(s.opened).length, act: h.act, foes: s.foes.length, dead: s.deadT > 0, won: !!s.flags.won, dlg: !!s.dlg, menu: !!s.menu }
}
