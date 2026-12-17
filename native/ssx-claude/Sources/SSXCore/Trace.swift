// The SSX flatten + recording fold for retrogames-trace/v1; the codec itself
// (TV, q, writeTrace, GoldenTrace, the recording reader) is RetroKit's.
//
// flatten() mirrors flattenState() over the whole game object, the way the
// ssx adapter (scripts/lib/ssxtrace.mjs) hands it over: dotted paths, numbers
// as Math.round(v * 1000), empty arrays as [], `events` excluded, `_rs`
// skipped (a `_` key), the empty `flash` object contributing nothing.
// A key JS has not added yet is simply absent; decoders read absent as null:
// `riders.N.pipeAir`, `coached.<line>`, `course.kickers.N.gap`.
// The course is state too (it changes with the heat), so every segment and
// feature of it is in the trace; its flattened copy is cached per Course.

import Foundation
import RetroKit

private func flattenCourse(_ c: Course) -> [String: TV] {
    if let f = c.flatCache { return f }
    var o: [String: TV] = [:]
    o["course.name"] = .str(c.name); o["course.theme"] = .str(c.theme); o["course.idx"] = q(c.idx)
    o["course.treeD"] = q(c.treeD); o["course.N"] = q(c.N); o["course.length"] = q(c.length)
    o["course.rollPhase"] = q(c.rollPhase); o["course.finish"] = q(c.finish)
    for (i, s) in c.segs.enumerated() {
        let k = "course.segs.\(i)."
        o[k + "cx"] = q(s.cx); o[k + "cz"] = q(s.cz); o[k + "y"] = q(s.y); o[k + "th"] = q(s.th); o[k + "curve"] = q(s.curve); o[k + "drop"] = q(s.drop)
    }
    if c.kickers.isEmpty { o["course.kickers"] = .emptyArray }
    for (i, x) in c.kickers.enumerated() {
        let k = "course.kickers.\(i)."
        o[k + "i0"] = q(x.i0); o[k + "i1"] = q(x.i1); o[k + "x"] = q(x.x); o[k + "power"] = q(x.power); o[k + "w"] = q(x.w); o[k + "lip"] = q(x.lip)
        if let gap = x.gap { o[k + "gap"] = .bool(gap) }
    }
    if c.rails.isEmpty { o["course.rails"] = .emptyArray }
    for (i, x) in c.rails.enumerated() {
        let k = "course.rails.\(i)."
        o[k + "i0"] = q(x.i0); o[k + "i1"] = q(x.i1); o[k + "x"] = q(x.x); o[k + "high"] = .bool(x.high)
    }
    if c.pipes.isEmpty { o["course.pipes"] = .emptyArray }
    for (i, x) in c.pipes.enumerated() {
        let k = "course.pipes.\(i)."
        o[k + "i0"] = q(x.i0); o[k + "i1"] = q(x.i1); o[k + "x"] = q(x.x); o[k + "power"] = q(x.power); o[k + "w"] = q(x.w)
    }
    if c.obstacles.isEmpty { o["course.obstacles"] = .emptyArray }
    for (i, x) in c.obstacles.enumerated() {
        let k = "course.obstacles.\(i)."
        o[k + "f"] = q(x.f); o[k + "x"] = q(x.x); o[k + "kind"] = .str(x.kind); o[k + "r"] = q(x.r); o[k + "i"] = q(x.i)
    }
    if c.gullies.isEmpty { o["course.gullies"] = .emptyArray }
    for (i, x) in c.gullies.enumerated() { o["course.gullies.\(i).s0"] = q(x.s0); o["course.gullies.\(i).s1"] = q(x.s1) }
    if c.outcrops.isEmpty { o["course.outcrops"] = .emptyArray }
    for (i, x) in c.outcrops.enumerated() {
        let k = "course.outcrops.\(i)."
        o[k + "s0"] = q(x.s0); o[k + "s1"] = q(x.s1); o[k + "side"] = q(x.side)
    }
    if c.gaps.isEmpty { o["course.gaps"] = .emptyArray }
    for (i, x) in c.gaps.enumerated() {
        let k = "course.gaps.\(i)."
        o[k + "i0"] = q(x.i0); o[k + "i1"] = q(x.i1); o[k + "s0"] = q(x.s0); o[k + "s1"] = q(x.s1); o[k + "rim"] = q(x.rim)
    }
    if c.chutes.isEmpty { o["course.chutes"] = .emptyArray }
    for (i, x) in c.chutes.enumerated() {
        let k = "course.chutes.\(i)."
        o[k + "i0"] = q(x.i0); o[k + "i1"] = q(x.i1); o[k + "x"] = q(x.x); o[k + "w"] = q(x.w)
    }
    c.flatCache = o
    return o
}

public func flatten(_ g: Game) -> [String: TV] {
    var o = flattenCourse(g.course)
    o["mode"] = .str(g.mode); o["seed"] = q(g.seed); o["tick"] = q(g.tick); o["heat"] = q(g.heat)
    o["phase"] = .str(g.phase); o["count"] = q(g.count); o["runT"] = q(g.runT); o["heatT"] = q(g.heatT)
    for (i, r) in g.riders.enumerated() {
        let k = "riders.\(i)."
        o[k + "id"] = q(r.id); o[k + "isP"] = .bool(r.isP); o[k + "name"] = .str(r.name)
        if let st = r.stats { o[k + "stats.top"] = q(st.top); o[k + "stats.spin"] = q(st.spin); o[k + "stats.tuck"] = q(st.tuck) }
        else { o[k + "stats"] = .null }
        o[k + "color"] = q(r.color)
        o[k + "s"] = q(r.s); o[k + "x"] = q(r.x); o[k + "y"] = q(r.y); o[k + "vy"] = q(r.vy)
        o[k + "v"] = q(r.v); o[k + "air"] = .bool(r.air); o[k + "airT"] = q(r.airT); o[k + "spin"] = q(r.spin); o[k + "spinDir"] = q(r.spinDir)
        o[k + "flip"] = q(r.flip); o[k + "grab"] = q(r.grab); o[k + "grabKind"] = q(r.grabKind); o[k + "stance"] = q(r.stance)
        o[k + "invert"] = q(r.invert); o[k + "invertSign"] = q(r.invertSign)
        o[k + "crouch"] = .bool(r.crouch); o[k + "crouchT"] = q(r.crouchT); o[k + "boost"] = .bool(r.boost); o[k + "boostEdge"] = .bool(r.boostEdge); o[k + "boostHum"] = q(r.boostHum)
        o[k + "tuck"] = .bool(r.tuck); o[k + "scrub"] = .bool(r.scrub)
        o[k + "manual"] = .bool(r.manual); o[k + "manualT"] = q(r.manualT)
        o[k + "tumble"] = q(r.tumble); o[k + "stomp"] = q(r.stomp); o[k + "stompPow"] = q(r.stompPow)
        o[k + "chain"] = q(r.chain); o[k + "chainDisp"] = q(r.chainDisp); o[k + "chainDispT"] = q(r.chainDispT)
        o[k + "meter"] = q(r.meter); o[k + "over"] = .bool(r.over)
        if let gr = r.grind { o[k + "grind.i0"] = q(gr.i0); o[k + "grind.i1"] = q(gr.i1); o[k + "grind.x"] = q(gr.x); o[k + "grind.high"] = .bool(gr.high) }
        else { o[k + "grind"] = .null }
        o[k + "grindT"] = q(r.grindT)
        o[k + "finished"] = .bool(r.finished); o[k + "classified"] = .bool(r.classified); o[k + "place"] = q(r.place); o[k + "finishT"] = q(r.finishT); o[k + "points"] = q(r.points)
        o[k + "lastTrick"] = s(r.lastTrick); o[k + "lastTrickT"] = q(r.lastTrickT); o[k + "score"] = q(r.score)
        o[k + "crashes"] = q(r.crashes); o[k + "tricksLanded"] = q(r.tricksLanded); o[k + "bigAir"] = q(r.bigAir)
        if r.carves.isEmpty { o[k + "carves"] = .emptyArray }
        for (j, cv) in r.carves.enumerated() {
            let ck = "\(k)carves.\(j)."
            o[ck + "s"] = q(cv.s); o[ck + "x"] = q(cv.x); o[ck + "t"] = q(cv.t)
        }
        o[k + "bounceOb"] = q(r.bounceOb)
        o[k + "miss"] = .bool(r.miss)
        o[k + "bobble"] = q(r.bobble); o[k + "bobbleOb"] = q(r.bobbleOb)
        o[k + "jumpHeld"] = .bool(r.jumpHeld); o[k + "steerSm"] = q(r.steerSm); o[k + "press"] = q(r.press); o[k + "takeSpin"] = q(r.takeSpin); o[k + "seedPhase"] = q(r.seedPhase)
        if let pa = r.pipeAir { o[k + "pipeAir"] = .bool(pa) }
    }
    if g.heatResults.isEmpty { o["heatResults"] = .emptyArray }
    for (i, h) in g.heatResults.enumerated() { o["heatResults.\(i).heat"] = q(h.heat); o["heatResults.\(i).place"] = q(h.place) }
    for (i, v) in g.standings.enumerated() { o["standings.\(i)"] = q(v) }
    o["totTricks"] = q(g.totTricks); o["totCrashes"] = q(g.totCrashes)
    if g.heatPlaces.isEmpty { o["heatPlaces"] = .emptyArray }
    for (i, v) in g.heatPlaces.enumerated() { if let v { o["heatPlaces.\(i)"] = q(v) } } // forEach skips a hole
    o["end"] = s(g.end); o["why"] = .str(g.why); o["place"] = q(g.place)
    o["showoffLeft"] = q(g.showoffLeft)
    o["lastHeatPlace"] = q(g.lastHeatPlace)
    for key in g.coached { o["coached.\(key)"] = .bool(true) }
    return o
}

// MARK: - the one-pad fold (scripts/lib/ssxtrace.mjs ssxInput, after onePad.js normalizePad)

/// x (else right − left) steers; up/down tuck/scrub; a jump; b grab; boost;
/// the flip stick on ay (flipDirFromTilt); |ax| ≥ 0.5 inverts.
public func inputFromPad(_ p: RecPad) -> Input {
    func clamp(_ v: Double) -> Double { abs(v) > 1 ? (v > 0 ? 1 : -1) : v }
    let x = clamp(p.x), y = clamp(p.y), ax = clamp(p.ax), ay = clamp(p.ay)
    // the shared quantizer: an analog x / y also lights the digital directions (DIR_DEAD 0.35)
    let up = p.up || y < -0.35, down = p.down || y > 0.35
    let left = p.left || x < -0.35, right = p.right || x > 0.35
    return Input(steer: x != 0 ? x : Double((right ? 1 : 0) - (left ? 1 : 0)),
                 jump: p.a, boost: p.boost, grab: p.b,
                 invert: abs(ax) >= STICK_TILT.flip,
                 flip: flipDirFromTilt(ay),
                 tuck: up, scrub: down)
}

/// ssxPad: a sim input as the pad that folds back to it (fuel has no pad lane).
public func padFromInput(_ i: Input) -> RecPad {
    var p = RecPad()
    p.x = jmax(-1, jmin(1, i.steer))
    p.a = i.jump; p.b = i.grab; p.boost = i.boost
    p.ax = i.invert ? 1 : 0
    p.ay = i.flip == 0 ? 0 : (i.flip == 2 ? -1 : 1)
    p.up = i.tuck; p.down = i.scrub
    return p
}

// MARK: - recordings

/// A retrogames-rec/v1 SSX recording: seat 1's pads, plus the mode and the
/// picked rider from `rules` (absent = a race on rider 0, makeGame's defaults).
public struct Recording {
    public let game: String, seed: Int, players: Int, ticks: Int
    public let mode: String, rider: Int
    public let pads: [RecPad]
    public let hashes: [(t: Int, h: String)]

    private struct RulesJSON: Decodable { struct R: Decodable { var mode: String?; var rider: Int? }; var rules: R? }

    public init(data: Data) throws {
        let r = try RecordingFile(data: data)
        game = r.game; seed = r.seed; players = r.players; ticks = r.ticks
        let rules = try JSONDecoder().decode(RulesJSON.self, from: data).rules
        mode = rules?.mode ?? "race"; rider = rules?.rider ?? 0
        pads = r.slots.first?.pads ?? []
        hashes = r.hashes
    }

    public func newGame() -> Game { Game(mode: mode, seed: seed, riderId: rider) }
    public func input(_ t: Int) -> Input { inputFromPad(t < pads.count ? pads[t] : RecPad()) }
}

/// Replay pad-only, exactly the goldentrace ssx adapter, handing the flattened
/// state (with its `hash`) of every tick to `each` as it is made; `each`
/// returns false to stop. Returns the first tick whose recorded hash differs.
@discardableResult
public func replay(_ rec: Recording, each: (_ tick: Int, _ state: [String: TV]) -> Bool) -> Int? {
    let g = rec.newGame()
    let want = Dictionary(rec.hashes.map { ($0.t, $0.h) }, uniquingKeysWith: { a, _ in a })
    var mismatch: Int? = nil
    for t in 0..<rec.ticks {
        step(g, rec.input(t))
        g.events.removeAll()
        var f = flatten(g)
        let h = stateHash(g)
        f["hash"] = .str(h)
        if mismatch == nil, let w = want[t + 1], w != h { mismatch = t + 1 }
        if !each(t + 1, f) { break }
    }
    return mismatch
}

public struct ReplayResult {
    public let ticks: Int, fields: Int
    public let divergence: Divergence?
    /// the first tick whose recorded hash differs (nil = all equal)
    public let hashMismatch: Int?
    public var ok: Bool { divergence == nil && hashMismatch == nil }
}

/// Replay a recording against its golden trace: every field, every tick, plus the recorded hashes.
public func check(recording: Data, golden: Data) throws -> ReplayResult {
    let rec = try Recording(data: recording)
    let gold = try GoldenTrace(data: golden)
    guard gold.ticks == rec.ticks else { throw TraceError.bad("tick count: golden \(gold.ticks), recording \(rec.ticks)") }
    var d: Divergence? = nil
    let mm = replay(rec) { _, f in d = gold.check(f); return d == nil }
    return ReplayResult(ticks: rec.ticks, fields: gold.fields, divergence: d, hashMismatch: mm)
}
