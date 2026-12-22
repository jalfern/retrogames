// TIDEBELL — the guide. A planner that knows only the rules in sim.js: it searches over
// (tile, tide) pairs, with ringing the bell and throwing the harpoon as moves like any other.
// It proves the game can be finished, plays the title screen, and lends a hand when asked.
import { getMap, SEA, WALL, EBB, FLOOD, GREAT } from './world.js'
import { entAt, shut, clear } from './sim.js'
import { objective, FOES, STRIKERS } from './data.js'

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]]

export function stand(s, g, x, y, lv) {
    if (!g.in(x, y)) return null
    const k = g.i(x, y)
    if (g.solid[k] || g.H[k] >= WALL) return null
    const e = entAt(g, x, y)
    if (e && shut(s, e, lv)) return null
    const sea = SEA[lv], top = g.top(x, y, sea)
    if (sea - top > 1.02) return s.items.cloak ? sea - 0.55 : null
    return top
}
// breadth-first over (tile, tide). goal(x, y, level, z) -> true. Returns a list of moves.
export function plan(s, goal, opt = {}) {
    const g = getMap(s.map), n = g.w * g.h, L = 3
    const from = new Int32Array(n * L).fill(-2), how = new Uint8Array(n * L)
    const hx = Math.floor(s.hero.x), hy = Math.floor(s.hero.y)
    const id = (x, y, l) => l * n + y * g.w + x
    const q = [id(hx, hy, s.level)]
    from[q[0]] = -1
    const great = s.map === 'sea' && s.flags.keepDone && s.flags.kelpDone && s.flags.forgeDone
    const posts = s.items.harpoon ? g.ents.filter((e) => e.type === 'post') : []
    for (let i = 0; i < q.length; i++) {
        const c = q[i], l = Math.floor(c / n), k = c - l * n, x = k % g.w, y = (k - x) / g.w
        const z = stand(s, g, x, y, l) ?? g.top(x, y, SEA[l])
        if (goal(x, y, l, z)) { const out = []; for (let a = c; a >= 0; a = from[a]) { const al = Math.floor(a / n), ak = a - al * n; out.push({ x: ak % g.w, y: Math.floor(ak / g.w), l: al, how: how[a] }) } return out.reverse() }
        const add = (nx, ny, nl, h) => { const t = id(nx, ny, nl); if (from[t] === -2) { from[t] = c; how[t] = h; q.push(t) } }
        for (const [dx, dy] of N4) { const t = stand(s, g, x + dx, y + dy, l); if (t !== null && t <= z + 1.05 && !(opt.avoid && opt.avoid(x + dx, y + dy))) add(x + dx, y + dy, l, 0) }
        if (s.flags.bell) {
            const e = entAt(g, x, y)
            if (!e || e.type !== 'warp') {
                const nl = l === EBB ? FLOOD : EBB
                if (l !== GREAT && stand(s, g, x, y, nl) !== null) add(x, y, nl, 1)
                if (l === GREAT && stand(s, g, x, y, EBB) !== null) add(x, y, EBB, 1)
                if (great && l !== GREAT && stand(s, g, x, y, GREAT) !== null) add(x, y, GREAT, 2)
            }
        }
        for (const p of posts) { const d = Math.hypot(p.x - x, p.y - y); if (d > 1.5 && d < 8.6 && [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]].every(([i, j]) => clear(g, x + i, y + j, p.x + 0.5, p.y + 0.5, z + 1.9)) && stand(s, g, p.land[0], p.land[1], l) !== null) add(p.land[0], p.land[1], l, 3) }
    }
    return null
}
const besides = (g, e) => (x, y, l, z) => Math.abs(x - e.x) + Math.abs(y - e.y) === 1 && Math.abs(g.top(e.x, e.y, SEA[l]) - z) <= 1.2
const onto = (e) => (x, y) => x === e.x && y === e.y

// the errand list: what to do next, on this map, right now
export function errand(s, bot) {
    const g = getMap(s.map), it = s.items, o = objective(s)
    if (o.ring) return { ring: 1, name: 'ring' }
    const by = (id) => g.ents.find((e) => e.id === id)
    const tryAll = (list) => { for (const c of list) { if (bot.skip[c.name] > s.tick) continue; const p = plan(s, c.goal); if (p) return { ...c, path: p } } return null }
    if (s.map === 'sea') {
        const L = []
        const hop = (e) => ({ name: e.id, ent: e, goal: besides(g, e) })
        if (!s.flags.bell) return tryAll([hop(by('marrow'))])
        if (!bot.rush) {
            const next = STRIKERS[it.striker + 1]
            if (next && it.ore >= next.ore && it.glims >= next.glim) L.push({ ...hop(by('odd')), buy: 'forge' })
            if (it.glims >= 120 && !s.flags['sold-heart']) L.push({ ...hop(by('tansy')), buy: 'heart' })
            else if (it.tonic < 3 && it.glims >= 20 + (next ? 0 : 0) && it.glims > (next ? next.glim : 40)) L.push({ ...hop(by('tansy')), buy: 'tonic' })
            for (const e of g.ents) if (e.type === 'chest' && !s.opened[e.id]) L.push(hop(e))
            for (const e of g.ents) if ((e.type === 'bottle' || e.type === 'cat') && !s.opened[e.id]) L.push({ name: e.id, goal: onto(e) })
            if (it.bottles >= 5 && !s.flags.bottlesDone) L.push(hop(by('quill')))
            if (s.flags.cat && !s.flags.catDone) L.push(hop(by('bricket')))
            for (const e of g.ents) if (e.type === 'lamp' && !s.flags[e.id]) L.push({ ...hop(e), hit: 1 })
            if (s.flags.l1 && s.flags.l2 && s.flags.l3 && !s.flags.lampsDone) L.push(hop(by('hob')))
        }
        const far = tryAll(L)
        if (far && (far.path.length < 46 || far.buy)) return far
        const w = by(o.ent)
        return o.done ? null : tryAll([{ name: w.id, goal: o.great ? (x, y, l) => l === GREAT && x === w.x && y === w.y : onto(w) }]) || far
    }
    // in the deep places: anything useful that can be reached, and the way on
    const done = s.flags[s.map + 'Done'] || s.flags.won
    if (done) { const w = by('out'), v = by('out2'); return tryAll([{ name: 'out', goal: (x, y) => (x === w.x && y === w.y) || (v && x === v.x && y === v.y) }]) }
    const L = []
    for (const e of g.ents) {
        if (e.type === 'chest' && !s.opened[e.id]) L.push({ name: e.id, ent: e, goal: besides(g, e), clear: e.clear })
        if (e.type === 'door' && !s.opened[e.id] && (e.lock === 'key' ? it.keys : it.bigkeys)[s.map] > 0) L.push({ name: e.id, ent: e, goal: besides(g, e) })
        if (e.type === 'crack' && !s.opened[e.id] && it.anchor) L.push({ name: e.id, ent: e, goal: besides(g, e), slam: 1 })
        if (e.type === 'chime' && !s.opened[e.opens]) L.push({ name: e.id, chime: e, goal: (x, y, l) => Math.hypot(x - e.x, y - e.y) < 4 && l !== e.when && stand(s, g, x, y, e.when) !== null })
    }
    const boss = g.ents.find((e) => e.type === 'boss')
    if (boss && !s.opened[boss.id]) L.push({ name: 'boss', goal: (x, y) => Math.hypot(x - boss.x, y - boss.y) < 5.4 && Math.abs(y - boss.y) < 4 })
    const c = tryAll(L)
    if (c) return c
    return null
}

export const newBot = (o = {}) => ({ skip: {}, job: null, path: null, i: 0, stuck: 0, lx: 0, ly: 0, t: 0, hold: 0, rush: !!o.rush, log: [], side: 1 })

const toScreen = (wx, wy) => ({ x: (wx - wy) * Math.SQRT1_2, y: (wx + wy) * Math.SQRT1_2 })

export function drive(s, b) {
    b.t++
    const h = s.hero, g = getMap(s.map), tap = b.t % 6 < 2
    if (s.dlg) return { a: tap }
    if (s.menu) {
        const m = s.menu
        let want = m.o.length - 1
        if (m.kind === 'level') want = [0, 1, 0, 1, 2][s.lvl % 5]
        else { const k = m.o.findIndex((o) => (b.job && b.job.buy ? o.id === b.job.buy : false) && s.items.glims >= o.cost && (!o.ore || s.items.ore >= o.ore)); if (k >= 0 && !(o1(m.o[k]) && s.items.tonic >= 3)) want = k }
        if (m.sel !== want) return { y: b.t % 8 < 3 ? 1 : 0 }
        return { a: tap }
    }
    if (s.deadT) { b.job = null; b.path = null; return {} }
    if (b.map !== s.map) { b.map = s.map; b.job = null; b.path = null; b.skip = {} }

    // drink before it is needed
    if (h.hp <= 2 && s.items.tonic > 0) return { e: tap }

    // fight anything that matters and is near
    const f = threat(s, g, b)
    if (f) { b.path = null; b.idle = 0; return fight(s, g, b, f) }

    if (h.act === 'zip' || h.act === 'ring' || h.act === 'long' || h.act === 'throw' || h.act === 'slam' || h.act === 'swing') return {}
    if (!b.path) {
        if (b.ringT > 0) { b.ringT--; return { b: true } }
        if (b.wait > s.tick) return {}
        const j = errand(s, b)
        if (!j) b.wait = s.tick + 30
        if (!j) { b.idle = (b.idle || 0) + 1; b.job = null; if (b.idle > 200) { b.skip = {}; b.idle = 0 } if (b.idle % 8 === 7 && s.map === 'sea' && s.flags.bell && !s.flags.won) b.ringT = 3 /* nowhere to go on foot: let the sea carry us off */; return {} }
        b.job = j; b.path = j.path || []; b.i = 0; b.stuck = 0; b.at = 0
        b.log.push([s.tick, s.map, j.name])
        if (b.log.length > 400) b.log.shift()
    }
    if (b.job.ring) { b.path = null; return { b: tap && s.bellCd === 0 } }
    const P = b.path, cx = h.x, cy = h.y
    // walk the path
    while (b.i < P.length && P[b.i].l === s.level && Math.abs(P[b.i].x + 0.5 - cx) < 0.2 && Math.abs(P[b.i].y + 0.5 - cy) < 0.2) { b.i++; b.at = 0 }
    if (b.i < P.length) {
        const n = P[b.i], dx = n.x + 0.5 - cx, dy = n.y + 0.5 - cy
        if (++b.at > 420) { b.path = null; b.skip[b.job.name] = s.tick + 600; return {} }
        const here = b.i ? P[b.i - 1] : null
        const settled = Math.abs(s.sea - SEA[s.level]) < 0.05
        if (n.how === 1 && n.l !== s.level) return settled && s.bellCd === 0 ? { b: tap } : {}
        if (n.how === 2 && s.level !== GREAT) return { b: s.bellCd === 0 && settled }
        if (n.how === 3 && here) {
            const p = g.ents.find((e) => e.type === 'post' && e.land[0] === n.x && e.land[1] === n.y)
            const ax = p.x + 0.5 - cx, ay = p.y + 0.5 - cy, d = Math.hypot(ax, ay)
            if ((h.fx * ax + h.fy * ay) / d > 0.96) { if (b.at > 150) { b.path = null; b.skip[b.job.name] = s.tick + 300 } return { d: tap } }
            return toScreen(ax / d * 0.3, ay / d * 0.3)
        }
        if (n.l !== s.level) { b.path = null; return {} }
        if (!settled) return {}
        const d = Math.hypot(dx, dy)
        if (d > 2.6) { b.path = null; return {} }
        const v = toScreen(dx / d, dy / d), k = d < 0.3 ? 0.5 : 1
        return { x: v.x * k, y: v.y * k }
    }
    // arrived: do the thing
    b.at++
    const j = b.job
    if (b.at > 260) { b.path = null; b.skip[j.name] = s.tick + 900; return {} }
    if (j.chime) { if (s.opened[j.chime.opens]) { b.path = null; return {} } return { b: tap && s.bellCd === 0 } }
    if (j.ent) {
        const e = j.ent
        if ((s.opened[e.id] || s.flags[e.id]) && e.type !== 'npc') { b.path = null; return {} }
        if (e.type === 'npc' && b.at > 60) { b.path = null; return {} }
        const ax = e.x + 0.5 - cx, ay = e.y + 0.5 - cy, d = Math.hypot(ax, ay)
        if ((h.fx * ax + h.fy * ay) / d < 0.9) return toScreen(ax / d * 0.4, ay / d * 0.4)
        if (j.slam) return { d: tap && h.breath > 30 }
        if (j.clear && s.foes.some((q) => !q.dead && q.x > j.clear[0] && q.x < j.clear[2] && q.y > j.clear[1] && q.y < j.clear[3])) { b.hunt = 400; b.path = null; return {} }
        return { a: tap }
    }
    b.path = null; b.wait = s.tick + 20
    return {}
}
const o1 = (o) => o.id === 'tonic'

function threat(s, g, b) {
    const h = s.hero
    let best = null, bd = b.hunt > 0 ? 12 : 3.6
    if (b.hunt > 0) b.hunt--
    for (const f of s.foes) {
        if (f.dead || f.sleep || f.st === 'under') continue
        const D = FOES[f.kind], d = Math.hypot(f.x - h.x, f.y - h.y)
        if (D.boss) { if (!f.echo) return f; continue }
        if (f.kind === 'anemone' && f.st === 'shut') continue
        if (Math.abs(f.z - h.z) > 1.4 && f.kind !== 'gull') continue
        if (f.kind === 'jaw' && f.wet) continue
        if (f.kind === 'anemone' && d > 2.2) continue
        if (d < bd) { const path = d < 1.8 ? 1 : clear(g, h.x, h.y, f.x, f.y, h.z + 1.3); if (path && (f.bored || 0) < 500) { bd = d; best = f } }
    }
    if (best) best.bored = (best.bored || 0) + 1
    return best
}
function fight(s, g, b, f) {
    const h = s.hero, D = FOES[f.kind], dx = f.x - h.x, dy = f.y - h.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, tap = b.t % 6 < 2
    const mv = (x, y, k = 1) => { const q = Math.hypot(x, y) || 1; return toScreen(x / q * k, y / q * k) }
    // is it safe to put a foot there?
    const ok = (x, y) => { const t = stand(s, g, Math.floor(h.x + x * 0.8), Math.floor(h.y + y * 0.8), s.level); return t !== null && t <= h.z + 1.1 && t >= h.z - 2.5 }
    const steer = (x, y) => { if (ok(x, y)) return mv(x, y); for (const a of [0.7, -0.7, 1.4, -1.4]) { const c = Math.cos(a), q = Math.sin(a), nx = x * c - y * q, ny = x * q + y * c; if (ok(nx, ny)) return mv(nx, ny) } return mv(-x, -y) }
    if (h.act && h.act !== 'swing') return {}
    // dodge what is about to land
    const shot = s.shots.find((q) => !q.mine && (q.k === 'strike' ? Math.hypot(q.x - h.x, q.y - h.y) < 1.4 && q.t > 14 : Math.hypot(q.x - h.x, q.y - h.y) < 1.5 && (h.x - q.x) * q.vx + (h.y - q.y) * q.vy > 0))
    if (shot && h.inv < 4) { if (shot.k === 'strike') return { ...steer(h.x - shot.x || 1, h.y - shot.y), c: h.breath > 30 && tap }; const v = steer(-shot.vy, shot.vx); return { ...v, c: h.breath > 40 && tap } }
    if (D.boss) return duel(s, g, b, f, { d, ux, uy, tap, steer, mv })
    const danger = (f.st === 'wind' && f.t > 14 && d < 2.6) || (f.st === 'spark' && d < 2) || (f.st === 'dive' && d < 1.8)
    if (danger) return { ...steer(-ux + uy * b.side * 0.8, -uy - ux * b.side * 0.8), c: h.breath > 30 && tap }
    if (f.kind === 'gull' && f.up > 1.6) return d > 2.5 ? steer(ux, uy) : {}
    if (f.kind === 'knight' && !f.stun && f.st !== 'swing') {
        if (s.items.anchor && d < 2 && h.breath > 30) return { ...mv(ux, uy, 0.3), d: tap }
        if (s.bellCd === 0 && d < 3 && stand(s, g, Math.floor(h.x), Math.floor(h.y), s.level === EBB ? FLOOD : EBB) !== null) return { b: tap }
        if (d < 2.1) return steer(-ux * 0.4 + uy * b.side, -uy * 0.4 - ux * b.side)
    }
    if (f.kind === 'crab' && !f.stun && d < 1.6) { if (f.t % 90 < 40) return { ...steer(uy * b.side + ux * 0.2, -ux * b.side + uy * 0.2) } }
    if (d > 1.35 + D.r) return steer(ux, uy)
    return { ...mv(ux, uy, 0.3), a: tap }
}
function duel(s, g, b, f, { d, ux, uy, tap, steer, mv }) {
    const h = s.hero, reach = 1.3 + FOES[f.kind].r
    const flip = s.level === EBB ? FLOOD : EBB
    const canRing = s.bellCd === 0 && Math.abs(s.sea - SEA[s.level]) < 0.05
    const dry = stand(s, g, Math.floor(h.x), Math.floor(h.y), flip) !== null
    const rim = () => { const p = plan(s, (x, y, l) => l === s.level && g.at(x, y) === 4 && !g.raftAt(x, y)); if (p && p.length > 1) { const n = p[1]; return mv(n.x + 0.5 - h.x, n.y + 0.5 - h.y) } return null }
    const chase = () => { const tx = Math.floor(f.x), ty = Math.floor(f.y), p = plan(s, (x, y, l) => l === s.level && Math.hypot(x - tx, y - ty) < reach - 0.5); if (p && p.length > 1 && p[1].l === s.level && p[1].how === 0) { const n = p[1]; return mv(n.x + 0.5 - h.x, n.y + 0.5 - h.y) } return steer(ux, uy) }
    // knocked out through the door? walk back in
    if (d > 7.5 && Math.abs(f.hy - h.y) > 5) { const p = plan(s, (x, y) => Math.hypot(x - f.hx, y - f.hy) < 5.2 && Math.abs(y - f.hy) < 4); if (p && p.length > 1) { const n = p[1]; if (n.l !== s.level) return { b: tap && canRing }; return mv(n.x + 0.5 - h.x, n.y + 0.5 - h.y) } }
    if (f.open && f.up < 1.8) {
        if (d > reach) return chase()
        if (s.items.anchor && h.breath > 60 && f.t < 20) return { ...mv(ux, uy, 0.3), d: tap }
        return { ...mv(ux, uy, 0.3), a: tap }
    }
    const away = () => ({ ...steer(-ux + uy * b.side * 0.9, -uy - ux * b.side * 0.9), c: h.breath > 40 && tap })
    if (f.kind === 'pinch') {
        if (s.level === EBB && !(f.immune > 60)) { if (g.at(Math.floor(h.x), Math.floor(h.y)) < 4) return rim() || {}; if (canRing && dry) return { b: tap } }
        if (s.level === FLOOD && canRing && s.sea > 3.4) return { b: tap }
        if (['raise', 'crash'].includes(f.st) && d < 3.4) return away()
    }
    if (f.kind === 'choir') {
        if (s.level === FLOOD && canRing) return { b: tap }
        if (s.level === EBB && f.st === 'hymn') return rim() || {}
        if ((f.st === 'aim' && f.t > 24 || f.st === 'lunge') && d < 5) return { ...steer(uy * b.side, -ux * b.side), c: h.breath > 26 && tap }
    }
    if (f.kind === 'galvane') {
        if (s.level === EBB) { if (g.at(Math.floor(h.x), Math.floor(h.y)) < 4) return rim() || {}; if (canRing && dry) return { b: tap } }
        // stand in the shallows' edge so the dive lands wet, then get out of the way
        if (f.st === 'mark' && f.t > 34) return { ...steer(uy * b.side - ux, -ux * b.side - uy), c: tap && h.breath > 26 }
        if (f.st === 'dive') return away()
        if (f.st === 'storm') return steer(uy * b.side, -ux * b.side)
    }
    if (f.kind === 'hush') {
        if (s.level === EBB && g.at(Math.floor(h.x), Math.floor(h.y)) < 4 && !s.items.cloak) return rim() || {}
        if (!(f.immune > 0) && canRing && d < 6.8) return { b: tap }
        if (!(f.immune > 0) && d > 6.4) return steer(ux, uy)
        if (f.st === 'reach' && d < 5) return away()
        const e = s.foes.find((q) => q.echo && !q.dead && q.st === 'reach' && Math.hypot(q.x - h.x, q.y - h.y) < 3.5)
        if (e) return { ...steer(h.x - e.x, h.y - e.y), c: tap && h.breath > 30 }
    }
    if (d < 3.4) return steer(-ux + uy * b.side * 0.6, -uy - ux * b.side * 0.6)
    if (d > 6) return steer(ux, uy)
    return steer(uy * b.side, -ux * b.side)
}
