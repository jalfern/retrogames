// SSX — Course.swift : a line-for-line port of src/games/SSX/course.js. The six
// mountains: pure data + geometry helpers. The sim, the autopilot and (next)
// the renderer all read the SAME numbers. The authored table itself is
// Spines.swift (generated from course.js by scripts/genspines.mjs).
//
// Port notes: segment indices stay Int and positions Double; every
// expression keeps course.js's operand order; Math.sin/cos are RetroKit's
// V8-exact jsSin/jsCos; Math.max/min are jmax/jmin (JS's ±0 rule).

import Foundation
import RetroKit

public let DS = 4.0                       // metres per segment

@inline(__always) func smooth01(_ t: Double) -> Double { let u = jmax(0, jmin(1, t)); return u * u * (3 - 2 * u) }

// #889 route-choice constants (pinned by ssxcheck)
public let GAP_DEPTH = 9.0               // m a crevasse sinks below its rim
public let GAP_X = 1.15                // |x| under which a crevasse swallows you (the shoulder route lives beyond it)
public let EXPRESS = 1.45              // s-progress multiplier inside a chute

// MARK: - JS number semantics this game leans on (beyond RetroKit's)

/// Math.max for two finite numbers: +0 beats -0.
@inline(__always) func jmax(_ a: Double, _ b: Double) -> Double { a > b ? a : (b > a ? b : (a.sign == .minus ? b : a)) }
/// Math.min for two finite numbers: -0 beats +0.
@inline(__always) func jmin(_ a: Double, _ b: Double) -> Double { a < b ? a : (b < a ? b : (a.sign == .minus ? a : b)) }
/// Math.round as an Int.
@inline(__always) func jround(_ x: Double) -> Int { Int(jsRound(x)) }
/// `(Math.imul(s, 1664525) + 1013904223) >>> 0`, then `/ 4294967296`.
@inline(__always) func lcgNext(_ s: inout UInt32) -> Double { s = s &* 1664525 &+ 1013904223; return Double(s) / 4294967296 }
/// The state a JS number seeds an LCG with: `Math.imul` reads it through ToInt32.
@inline(__always) func lcgSeed(_ v: Double) -> UInt32 { UInt32(bitPattern: toInt32(v)) }

// MARK: - the authored shapes (Spines.swift)

struct Chunk { let n: Int; let curve, drop: Double }
struct SpanDef { let f0, f1: Double }
struct OutcropDef { let f0, f1: Double; let side: Int }
struct GapDef { let f: Double; let w: Int; let power: Double }
struct ChuteDef { let f0, f1, x, w: Double }
struct KickerDef { let f, x, power, w: Double }
struct RailDef { let f0, f1, x: Double; var high = false }
struct PipeDef { let f, power, w: Double }
struct Spine {
    let name, theme: String
    var treeD: Double? = nil
    let chunks: [Chunk]
    let gullies: [SpanDef]
    let outcrops: [OutcropDef]
    let gaps: [GapDef]
    let chutes: [ChuteDef]
    let kickers: [KickerDef]
    let rails: [RailDef]
    let pipes: [PipeDef]
    let obst: [Double]
}

public let COURSE_COUNT = SPINES.count

// #889: the RACE is still three heats (rule 6 stands), but WHICH three of the
// six mountains you ride rotates on the game seed. Even seeds ride the classic
// front face — seed 0 keeps the original ALPINE → NEON → BASIN opening — odd
// seeds ride the backcountry side. Online rooms inherit the host seed, so every
// box in a room rotates to the same triple.
public let HEATS = 3
public func tournament(_ seed: Int) -> [Int] {
    let base = (((Int(toInt32(Double(seed))) % 2) + 2) % 2) * 3
    return [0, 1, 2].map { h in (base + h) % COURSE_COUNT }
}

// #911: the HUD ribbon names the tour the same way tournament() picks it —
// even seeds the classic front face, odd seeds the backcountry side.
public func rotationName(_ seed: Int) -> String {
    (((Int(toInt32(Double(seed))) % 2) + 2) % 2) != 0 ? "BACKCOUNTRY" : "CLASSIC SIDE"
}

// MARK: - a built course

public struct Seg { public let cx, cz, y, th, curve, drop: Double }
/// `gap` is a key only the crevasse lips carry (absent, not false, on the rest).
public struct Kicker { public let i0, i1: Int; public let x, power, w: Double; public let lip: Int; public let gap: Bool? }
public struct Rail: Equatable { public let i0, i1: Int; public let x: Double; public let high: Bool }
public struct Pipe { public let i0, i1: Int; public let x, power, w: Double }
public struct Obstacle { public let f, x: Double; public let kind: String; public let r: Double; public let i: Int }
public struct Gully { public let s0, s1: Double }
public struct Outcrop { public let s0, s1: Double; public let side: Int }
public struct Gap { public let i0, i1: Int; public let s0, s1, rim: Double }
public struct Chute { public let i0, i1: Int; public let x, w: Double }

public final class Course {
    public let name, theme: String
    public let idx: Int
    public let treeD: Double
    public let segs: [Seg]
    public let N: Int
    public let length: Double
    public let kickers: [Kicker]
    public let rails: [Rail]
    public let pipes: [Pipe]
    public let obstacles: [Obstacle]
    public let gullies: [Gully]
    public let outcrops: [Outcrop]
    public let gaps: [Gap]
    public let chutes: [Chute]
    public let rollPhase: Double
    public var finish: Int { didSet { flatCache = nil } }
    /// Trace.swift's flattened copy of this (static) course.
    var flatCache: [String: TV]? = nil

    init(name: String, theme: String, idx: Int, treeD: Double, segs: [Seg], N: Int, kickers: [Kicker], rails: [Rail], pipes: [Pipe],
         obstacles: [Obstacle], gullies: [Gully], outcrops: [Outcrop], gaps: [Gap], chutes: [Chute], rollPhase: Double) {
        self.name = name; self.theme = theme; self.idx = idx; self.treeD = treeD; self.segs = segs; self.N = N
        length = Double(N) * DS
        self.kickers = kickers; self.rails = rails; self.pipes = pipes; self.obstacles = obstacles
        self.gullies = gullies; self.outcrops = outcrops; self.gaps = gaps; self.chutes = chutes
        self.rollPhase = rollPhase
        finish = N - 4
    }
}

// deterministic side-placement for obstacles: pure function of index+seed
private struct ObstDef { let f, x: Double; let kind: String; let r: Double }
private func placeObst(_ def: Spine, _ seed: Int) -> [ObstDef] {
    var st = lcgSeed(Double(seed) * 2654435761 + 7)
    func rnd() -> Double { lcgNext(&st) }
    var out: [ObstDef] = []
    for k in 0..<def.obst.count {
        let f = def.obst[k]
        let side = k % 2 != 0 ? 1.0 : -1.0
        let jitter = 0.28 + rnd() * 0.55
        let kind = rnd() < 0.62 ? "tree" : "rock"
        out.append(ObstDef(f: f, x: side * jitter, kind: kind, r: kind == "tree" ? 0.16 : 0.20))
        // a twin on the far verge half the time for texture
        if rnd() < 0.5 {
            let x = -side * (0.9 + rnd() * 0.4)
            let twin = rnd() < 0.5 ? "tree" : "rock"
            out.append(ObstDef(f: f + 0.02, x: x, kind: twin, r: 0.18))
        }
    }
    return out
}

public func buildCourse(_ idx: Int) -> Course {
    let def = SPINES[((idx % COURSE_COUNT) + COURSE_COUNT) % COURSE_COUNT]
    let seed = 1000 + idx * 77
    var segs: [Seg] = []
    var th = 0.0, cx = 0.0, cz = 0.0, y = 90.0
    // integrate heading/position first from curve; height follows drop
    var raw: [(curve: Double, drop: Double)] = []
    for ch in def.chunks {
        for _ in 0..<ch.n {
            raw.append((ch.curve, ch.drop))
        }
    }
    let N = raw.count
    let Nd = Double(N)
    for i in 0..<N {
        th += raw[i].curve * DS
        segs.append(Seg(cx: cx, cz: cz, y: y, th: th, curve: raw[i].curve, drop: raw[i].drop))
        cx += jsSin(th) * DS
        cz += jsCos(th) * DS
        y -= raw[i].drop * DS
    }
    var kickers: [Kicker] = def.kickers.map { k in
        let i = jround(k.f * Nd)
        return Kicker(i0: i, i1: i + jround(6 + k.power), x: k.x, power: k.power, w: k.w, lip: i + jround(6 + k.power), gap: nil)
    }
    let rails = def.rails.map { r in Rail(i0: jround(r.f0 * Nd), i1: jround(r.f1 * Nd), x: r.x, high: r.high) }
    let pipes: [Pipe] = def.pipes.map { p in
        let i = jround(p.f * Nd)
        return Pipe(i0: i, i1: i + 14, x: 0, power: p.power, w: p.w)
    }
    // #889 crevasses: each span gets a launch lip bolted to the snow right
    // before it — the crest launch in Sim.swift throws anyone fast enough over
    // the span; the span behind it sinks GAP_DEPTH below the rim (featureLift
    // carries the sink so the natural-surface readers never mistake it for terrain).
    var gaps: [Gap] = []
    for gp in def.gaps {
        let i0 = jround(gp.f * Nd)
        let li = i0 - 1
        let lip0 = li - jround(6 + gp.power)
        kickers.append(Kicker(i0: lip0, i1: li, x: 0, power: gp.power, w: 0.30, lip: li, gap: true))
        gaps.append(Gap(i0: i0, i1: i0 + gp.w, s0: Double(i0) * DS, s1: Double(i0 + gp.w) * DS, rim: segs[i0].y))
    }
    func overGap(_ s: Double) -> Bool { gaps.contains { gp in s > gp.s0 - 2 && s < gp.s1 + 2 } }
    let obstacles = placeObst(def, seed)
        // #889: nothing stands in a crevasse — the sim must not bite on props
        // the renderer skips (painted == ridden).
        .filter { o in !overGap(o.f * Nd * DS) || abs(o.x) >= GAP_X + 0.25 }
        .map { o in Obstacle(f: o.f, x: o.x, kind: o.kind, r: o.r, i: jround(o.f * Nd)) }
    let gullies = def.gullies.map { gl in Gully(s0: gl.f0 * Nd * DS, s1: gl.f1 * Nd * DS) }
    let outcrops = def.outcrops.map { o in Outcrop(s0: o.f0 * Nd * DS, s1: o.f1 * Nd * DS, side: o.side) }
    let chutes = def.chutes.map { ch in
        Chute(i0: jround(ch.f0 * Nd), i1: jround(ch.f1 * Nd), x: ch.x, w: ch.w)
    }
    return Course(
        name: def.name, theme: def.theme, idx: ((idx % COURSE_COUNT) + COURSE_COUNT) % COURSE_COUNT,
        treeD: def.treeD ?? 0.24,
        segs: segs, N: N, kickers: kickers, rails: rails, pipes: pipes, obstacles: obstacles, gullies: gullies, outcrops: outcrops, gaps: gaps, chutes: chutes,
        rollPhase: Double(idx) * 1.7)
}

// #8002 item 5: the warmup slope — the opening of the course you are about
// to race, cut short at a practice line. Real terrain, real features, no
// clock against you: the instructor's descent before heat 1.
public func buildWarmupCourse(_ idx: Int) -> Course {
    let c = buildCourse(idx)
    c.finish = jround(Double(c.N) * 0.4)
    return c
}

@inline(__always) public func segAt(_ c: Course, _ s: Double) -> (i: Int, seg: Seg) {
    var i = jsFloor(s / DS)
    if i < 0 { i = 0 }
    if i > c.N - 1 { i = c.N - 1 }
    return (i, c.segs[i])
}

// #889 crevasse at s: the span (or nil). Riders under GAP_X lateral between
// s0 and s1 are over the hole.
public func gapAt(_ c: Course, _ s: Double) -> Gap? {
    for gp in c.gaps where s > gp.s0 && s < gp.s1 { return gp }
    return nil
}

// #889 express chute factor at (s, x): 1 outside, EXPRESS inside a trough.
public func expressAt(_ c: Course, _ s: Double, _ x: Double) -> Double {
    for ch in c.chutes {
        if s > Double(ch.i0) * DS && s < Double(ch.i1) * DS && abs(x - ch.x) < ch.w { return EXPRESS }
    }
    return 1
}

// #911 express chute envelope at (s, x): 0 outside, 1 at the lane centre —
// the exact profile featureLift's trough term rides, so the painted lane and
// the ridden trough stay one surface.
public func chuteAt(_ c: Course, _ s: Double, _ x: Double) -> Double {
    for ch in c.chutes {
        let i = s / DS
        if i >= Double(ch.i0) && i <= Double(ch.i1) {
            let t = (i - Double(ch.i0)) / Double(ch.i1 - ch.i0)
            let dx = abs(x - ch.x)
            let edge = dx < ch.w * 0.6 ? 1 : 1 - (dx - ch.w * 0.6) / (ch.w * 0.4)
            let e = jsSin(Double.pi * t) * jmax(0, edge)
            if e > 0 { return e }
        }
    }
    return 0
}

// feature lift at (s, x): kicker wedges ramp toward their lip, halfpipe walls
// arc up across the piste. Grounded riders ride this exact surface.
// #889: the same channel carries NEGATIVE lift — crevasse sinks and the carved
// express troughs — so the painted surface and the ridden surface stay one.
public func featureLift(_ c: Course, _ s: Double, _ x: Double) -> Double {
    var lift = 0.0
    let i = s / DS
    for k in c.kickers {
        if i >= Double(k.i0) && i <= Double(k.i1) {
            let dx = abs(x - k.x)
            if dx < k.w {
                let t = (i - Double(k.i0)) / Double(k.i1 - k.i0)
                let edge = dx < k.w * 0.6 ? 1 : 1 - (dx - k.w * 0.6) / (k.w * 0.4)
                lift = jmax(lift, k.power * t * t * jmax(0, edge))
            }
        }
    }
    for p in c.pipes {
        if i >= Double(p.i0) && i <= Double(p.i1) {
            let t = (i - Double(p.i0)) / Double(p.i1 - p.i0)
            let ax = abs(x)
            let wall = jmax(0, jmin(1, (ax - 0.35) / 0.65))
            let fade = 1 - smooth01((ax - 1.4) / 1.2)
            lift = jmax(lift, p.power * jsSin(Double.pi * t) * (0.35 + 0.65 * wall * wall) * fade)
        }
    }
    for gp in c.gaps {
        if i >= Double(gp.i0) && i <= Double(gp.i1) {
            let ax = abs(x)
            let fall = 1 - smooth01((ax - 1.0) / 0.4)   // full hole to 1.0, funnel to 1.4 — the shoulder route lives beyond
            lift = jmin(lift, -GAP_DEPTH * fall)
        }
    }
    for ch in c.chutes {
        if i >= Double(ch.i0) && i <= Double(ch.i1) {
            let t = (i - Double(ch.i0)) / Double(ch.i1 - ch.i0)
            let dx = abs(x - ch.x)
            let edge = dx < ch.w * 0.6 ? 1 : 1 - (dx - ch.w * 0.6) / (ch.w * 0.4)
            lift = jmin(lift, -1.5 * jsSin(Double.pi * t) * jmax(0, edge))
        }
    }
    return lift
}

// ---- mountain shaping (#638) -------------------------------------------------

// How open the face is at s: 1 = open mountain side, 0 = gully walls. The
// walls ease in and out over ~22 m so the mountain breathes.
public func openness(_ c: Course, _ s: Double) -> Double {
    var o = 1.0
    for gl in c.gullies {
        if s > gl.s0 - 70 && s < gl.s1 + 70 {
            let e = jmin(s - (gl.s0 - 70), (gl.s1 + 70) - s) / 70
            o = jmin(o, 1 - smooth01(e))
        }
    }
    return o
}

// #844 exposed rock faces: how strongly an authored outcrop is showing at s,
// eased in/out over ~24 m so the rock band breathes like the gullies do.
// Returns the weight plus the side it climbs on (0 when off-span).
public func outcropAt(_ c: Course, _ s: Double) -> (side: Int, w: Double) {
    var side = 0, w = 0.0
    for oc in c.outcrops {
        if s > oc.s0 - 24 && s < oc.s1 + 24 {
            let e = jmin(s - (oc.s0 - 24), (oc.s1 + 24) - s) / 24
            let ww = smooth01(e)
            if ww > w { w = ww; side = oc.side }
        }
    }
    return (side, w)
}

// Rollers and moguls down the face (never the centerline heights — segs stay
// monotone downhill). Summed gradient stays under ~0.25 m/m so crests read as
// shaped snow, not launch walls.
public func undulate(_ c: Course, _ s: Double) -> Double {
    let p = c.rollPhase
    return 0.36 * jsSin(s * 0.349 + p) + 0.11 * jsSin(s * 1.047 + p * 2.3 + 1.7)
}

// Banked turns: the outside of a curve lifts, the inside drops (centreline at
// x=0 untouched). Bigger curve = steeper bank; it keeps climbing the shoulder.
public func bankTurn(_ c: Course, _ s: Double, _ x: Double) -> Double {
    let seg = segAt(c, s).seg
    return -seg.curve * x * 26
}

// Side of the piste: a snow shoulder that climbs to a distant ridge closing
// the valley; inside a gully an extra rock wall rises ON TOP of the ridge
// (never below it — an overhang would read as a black blade in the sky).
// Near the summit the shoulders taper low so the run falls away below you.
func bank(_ x: Double, _ open: Double, _ s: Double) -> Double {
    let a = abs(x)
    if a <= 1 { return 0 }
    let q = a - 1
    let taper = 0.28 + 0.72 * smooth01((s - 30) / 140)
    // the shoulder climbs to a ridge by q~9 and then the outer mesh SINKS
    // below the ridge line: far columns can never poke over the near crest in
    // silhouette (that overhang read as a black blade in the sky)
    let rise = 8 * smooth01(jmin(q, 9) / 8) + jmax(0, jmin(q, 9) - 8) * 3.2
    let sink = jmax(0, q - 9)
    let shoulder = rise * taper - sink * sink * 0.55
    // canyon wall: broken jagged rim (two frequencies + per-side offset),
    // higher near the piste, faded out beyond the ridge
    let side = x > 0 ? 1.0 : -1.0
    let jag = 0.62 + 0.38 * abs(jsSin(s * 0.021 + 1.4 + side) * jsSin(s * 0.0083 + 5.1)
        * (0.85 + 0.3 * jsSin(s * 0.061 * side + q * 2.1)))
    let wc = jmin(q, 10)
    let wall = jmin(24, wc * wc * 2.2) * jag * (1 - smooth01((q - 5) / 10))
    return shoulder + wall * (1 - open)
}

public func terrainY(_ c: Course, _ s: Double, _ x: Double) -> Double {
    let (i, seg) = segAt(c, s)
    let f = (s - Double(i) * DS) / DS
    let nxt = c.segs[min(c.N - 1, i + 1)]
    let y = seg.y + (nxt.y - seg.y) * f
    return y + bank(x, openness(c, s), s) + featureLift(c, s, x) + undulate(c, s) + bankTurn(c, s, x)
}

// world position of a point on the slope — the renderer lives by this
// Lateral sign (#547): +x is the rider's RIGHT — the side that appears on the
// right of the chase-cam screen. The camera looks along d = (sin th, cos th),
// so screen-right = d × up = (-cos th, sin th); the old (+cos, -sin) basis
// mirrored the mountain and every steer input steered backwards.
public func slopePos(_ c: Course, _ s: Double, _ x: Double) -> (x: Double, z: Double, y: Double, th: Double) {
    let (i, seg) = segAt(c, s)
    let f = (s - Double(i) * DS) / DS
    let nxt = c.segs[min(c.N - 1, i + 1)]
    let cx = seg.cx + (nxt.cx - seg.cx) * f
    let cz = seg.cz + (nxt.cz - seg.cz) * f
    let th = seg.th + (nxt.th - seg.th) * f
    return (cx - jsCos(th) * x * 9, cz + jsSin(th) * x * 9, terrainY(c, s, x), th)
}

public let WALL_X = 1.75

// ---- scenery plan (#638) -----------------------------------------------------
// Deterministic prop layout in shelf ids (#637). Pure data so the harness can
// pin it; the renderer turns entries into real models (primitive fallback included).
func shash(_ n: Double) -> Double { let v = jsSin(n * 78.233) * 43758.5453; return v - v.rounded(.down) }

public let SHELF_PROPS = ["tree_pine", "tree_pine_snow", "tree_pine_tall", "tree_oak", "rock", "rock_snow", "rock_angular", "boulder", "boulder_snow", "fence", "flag", "marshal_post", "billboard", "grandstand"]

// #975: the day glade — the big, old conifers that line ALPINE GLADE and
// BACKCOUNTRY BOWL. Pure + deterministic, and PART OF THE PLAN: the renderer
// derives its placeholder primitives from these entries and attachShelf swaps
// the same ones for shelf GLBs, so the glade survives the swap.
// Nothing with legs stands in a crevasse — same law as the scatter (#889).
public func gladeDefs(_ c: Course) -> [(s: Double, x: Double)] {
    var out: [(s: Double, x: Double)] = []
    if c.theme != "day" { return out }
    for i in 0..<18 {
        let s = 24 + (Double(i) * 97).truncatingRemainder(dividingBy: Double(c.N) * DS - 48)
        let side = i % 2 != 0 ? 1.0 : -1.0
        let x = side * (2.6 + shash(Double(i) * 1.7 + 3.3) * 1.6)
        if gapAt(c, s) != nil && abs(x) < GAP_X { continue }
        out.append((s, x))
    }
    return out
}

public struct Prop { public let id: String; public let s, x, scale, rot: Double; public let orient: String; public let tint: Double? }

public func sceneryPlan(_ c: Course) -> [Prop] {
    var out: [Prop] = []
    var n = 0
    func push(_ id: String, _ s: Double, _ x: Double, _ scale: Double, _ orient: String, _ tint: Double? = nil) {
        out.append(Prop(id: id, s: s, x: x, scale: scale, rot: shash(Double(n)) * Double.pi * 2, orient: orient, tint: tint))
        n += 1
    }
    func treeAt(_ k: Double) -> String {
        let tr = shash(k)
        return tr < 0.34 ? "tree_pine" : tr < 0.56 ? "tree_pine_snow" : tr < 0.78 ? "tree_pine_tall" : "tree_oak"
    }
    // #889: nothing with legs stands in a crevasse — the hole stays empty air
    func overGap(_ s: Double, _ x: Double) -> Bool { gapAt(c, s) != nil && abs(x) < GAP_X }
    // crash obstacles first — the things that bite must stand where you see them
    for ob in c.obstacles {
        let s = Double(ob.i) * DS
        if overGap(s, ob.x) { continue }
        let oi = Double(ob.i)
        if ob.kind == "tree" { push(treeAt(oi * 3.1), s, ob.x, 1.05 + shash(oi * 1.9) * 0.4, "rand", 0.88 + shash(oi * 7.3) * 0.28) }
        else { push(shash(oi * 5.7) < 0.5 ? "boulder" : "rock", s, ob.x, 1.25, "rand") }
    }
    // slalom flags gating the line
    for i in stride(from: 14, to: c.N - 6, by: 7) {
        let fx = ((i / 7) % 2 != 0 ? 1.0 : -1.0) * 1.12
        if overGap(Double(i) * DS, fx) { continue }
        push("flag", Double(i) * DS, fx, 1, "rand")
    }
    // marker fence along the piste edge wherever the face is open
    for i in stride(from: 8, to: c.N - 4, by: 4) {
        let s = Double(i) * DS
        if openness(c, s) > 0.75 {
            push("fence", s, -(WALL_X + 0.3), 1.3, "along")
            push("fence", s, WALL_X + 0.3, 1.3, "along")
        }
    }
    // #844: rock faces — a run of angular outcrops and snow-topped slabs down
    // the authored side, shoulder-high relief to match the rock-band shading
    for oc in c.outcrops {
        var k = 0.0
        var s = oc.s0
        while s <= oc.s1 {
            let r = shash(oc.s0 * 0.31 + k * 3.13)
            let id = r < 0.5 ? "rock_angular" : r < 0.78 ? "rock_snow" : "boulder_snow"
            push(id, s, Double(oc.side) * (2.6 + shash(k * 1.7 + oc.s1 * 0.13) * 1.8),
                 1.4 + shash(k * 5.9 + oc.s0 * 0.07) * 1.2, "rand")
            k += 1
            s += DS * 2.5
        }
    }
    // scatter the face: pines and oaks on the shoulders, rocks on the snow
    for i in 5..<(c.N - 3) {
        let s = Double(i) * DS
        let di = Double(i)
        let r1 = shash(di * 1.37 + 11.3)
        if r1 < c.treeD {
            let side = r1 < c.treeD * 0.5 ? 1.0 : -1.0
            let x = side * (2.5 + shash(di * 2.9) * 3.6)
            if !overGap(s, x) { push(treeAt(di * 4.3), s, x, 1.35 + shash(di * 6.1) * 0.9, "rand", 0.85 + shash(di * 5.3) * 0.3) }
        }
        if shash(di * 3.71 + 5) < 0.08 {
            let x = (i % 2 != 0 ? 1.0 : -1.0) * (1.95 + shash(di * 7.7) * 1.1)
            if !overGap(s, x) { push(shash(di * 9.1) < 0.5 ? "rock" : "boulder", s, x, 1.3, "rand") }
        }
    }
    // #975: fold the day glade into the plan — big older trees, taller than the
    // scatter, so the same entries feed both the primitives and the shelf.
    for gl in gladeDefs(c) {
        push(treeAt(gl.s * 0.017 + 40.7), gl.s, gl.x,
             1.7 + shash(gl.s * 0.09) * 0.7, "rand", 0.9 + shash(gl.s * 0.21) * 0.24)
    }
    // the summit gate and the finish banner
    push("flag", 2 * DS, -0.55, 1, "rand")
    push("flag", 2 * DS, 0.55, 1, "rand")
    push("marshal_post", 3 * DS, WALL_X + 0.7, 1, "across")
    push("billboard", Double(c.N - 8) * DS, -(WALL_X + 1.4), 1.4, "across")
    // #665: a bank of seats at the line — two grandstands straddling the
    // finish, parked back until the face is open so no gully pierces them
    var gs = Double(c.N - 5) * DS
    while gs > 40 && (openness(c, gs) < 0.7 || gapAt(c, gs) != nil) { gs -= DS }
    push("grandstand", gs, -(WALL_X + 2.6), 1.7, "across")
    push("grandstand", gs, WALL_X + 2.6, 1.7, "across")
    return out
}
