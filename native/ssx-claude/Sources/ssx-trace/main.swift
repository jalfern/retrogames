// ssx-trace — replay retrogames-rec/v1 SSX recordings through the Swift sim
// and check them against the web game's golden traces.
//
//   ssx-trace check [traces-dir]            every ssx-*.json pair (default ../../public/traces)
//   ssx-trace trace <rec.json> <out.trace.json>
//   ssx-trace race <rec.json> <trace.json>  one pair anywhere (check.sh's long races)
//   ssx-trace autopilot <mode> <seed> <rider> <ticks> [cold|hot] [fuzzSeed]
//                                           the Swift planner rides; one "tick hash" line per tick
//   ssx-trace course                        every course's geometry + scenery plan, as bit patterns
//   ssx-trace parts <rec.json> <tick>       the string stateHash folds, after that tick

import Foundation
import SSXCore
import RetroKit

func load(_ p: String) throws -> Data { try Data(contentsOf: URL(fileURLWithPath: p)) }
func hex(_ v: Double) -> String { String(v.bitPattern, radix: 16) }

func report(_ name: String, _ r: ReplayResult) -> Bool {
    if let d = r.divergence {
        print("DIVERGE \(name): first at tick \(d.tick) of \(r.ticks), field \"\(d.field)\": golden=\(d.golden) port=\(d.port)" + (r.hashMismatch.map { " (recorded hash first differs at \($0))" } ?? ""))
    } else if let mm = r.hashMismatch {
        print("DIVERGE \(name): fields match but recorded hash differs at tick \(mm)")
    } else {
        print("MATCH   \(name): \(r.ticks)/\(r.ticks) ticks, all \(r.fields) fields every tick, all recorded hashes equal")
    }
    return r.ok
}

let args = Array(CommandLine.arguments.dropFirst())
switch args.first {
case "trace":
    guard args.count >= 3 else { print("usage: ssx-trace trace <rec.json> <out.trace.json>"); exit(2) }
    let rec = try Recording(data: load(args[1]))
    var states: [[String: TV]] = []
    states.reserveCapacity(rec.ticks)
    let mm = replay(rec) { _, f in states.append(f); return true }
    try writeTrace(states: states, game: rec.game, seed: rec.seed, players: rec.players, ticks: rec.ticks, excludes: ["events"], recName: URL(fileURLWithPath: args[1]).lastPathComponent)
        .write(toFile: args[2], atomically: true, encoding: .utf8)
    print("wrote \(args[2]) (\(rec.ticks) ticks)\(mm.map { "; recorded hash first differs at tick \($0)" } ?? "; every recorded hash matches")")
case "race":
    guard args.count >= 3 else { print("usage: ssx-trace race <rec.json> <trace.json>"); exit(2) }
    exit(report("race", try check(recording: load(args[1]), golden: load(args[2]))) ? 0 : 1)
case "autopilot":
    // The planner rides seat 1 (cold = the race witness, hot = the attract line,
    // fuel included); with a fuzz seed, scripted inputs override it in bursts.
    // scripts/autopilot.mjs is the same loop on the web sim: the two streams must be byte-equal.
    guard args.count >= 5 else { print("usage: ssx-trace autopilot <mode> <seed> <rider> <ticks> [cold|hot] [fuzzSeed]"); exit(2) }
    let g = Game(mode: args[1], seed: Int(args[2]) ?? 0, riderId: Int(args[3]) ?? 0)
    let n = Int(args[4]) ?? 20000
    let hot = args.count > 5 && args[5] == "hot"
    var fz = args.count > 6 ? UInt32(args[6]) ?? 0 : 0
    let fuzz = fz != 0
    func rand() -> UInt32 { fz = fz &* 1103515245 &+ 12345; return fz >> 16 }
    var padT = 0, ov = Input()
    var out = ""
    for _ in 0..<n where g.end == nil {
        var inp = decide(g, g.riders[0], hot: hot)
        if fuzz {
            if padT <= 0 && rand() % 128 == 0 {
                padT = 8 + Int(rand() % 90)
                let b = rand()
                ov = Input(steer: Double(Int(b & 7) - 3) / 3, jump: b & 8 != 0, boost: b & 16 != 0, grab: b & 32 != 0, invert: b & 64 != 0,
                           flip: Int((b >> 7) % 3), tuck: b & 512 != 0, scrub: b & 1024 != 0)
            }
            if padT > 0 { padT -= 1; inp = ov }
        }
        step(g, inp); g.events.removeAll()
        out += "\(g.tick) \(stateHash(g))\n"
    }
    out += "end \(g.end ?? "null") \(g.why)\n"
    FileHandle.standardOutput.write(out.data(using: .utf8)!)
case "course":
    // scripts/coursedump.mjs prints the same lines from course.js (+ a few of sim.js's pure helpers)
    var out = ""
    let xs = [-11, -4, -2.5, -1.3, -0.6, 0, 0.31, 0.85, 1.2, 1.74, 4, 11]
    for idx in 0..<COURSE_COUNT {
        let c = buildCourse(idx)
        out += "course \(idx) \(c.name) \(c.theme) N \(c.N) finish \(c.finish) warm \(buildWarmupCourse(idx).finish) treeD \(hex(c.treeD))\n"
        var k = 0
        while true {
            let s = -20 + Double(k) * 3.7
            if s > c.length + 20 { break }
            let oc = outcropAt(c, s)
            out += "s \(hex(s)) \(hex(openness(c, s))) \(oc.side) \(hex(oc.w)) \(hex(undulate(c, s))) \(gapAt(c, s).map { hex($0.s0) } ?? "null")\n"
            for x in xs {
                let p = slopePos(c, s, x)
                out += "\(hex(terrainY(c, s, x))) \(hex(featureLift(c, s, x))) \(hex(chuteAt(c, s, x))) \(hex(expressAt(c, s, x))) \(hex(bankTurn(c, s, x))) \(hex(p.x)) \(hex(p.z)) \(hex(p.y)) \(hex(p.th))\n"
            }
            k += 1
        }
        for gl in gladeDefs(c) { out += "glade \(hex(gl.s)) \(hex(gl.x))\n" }
        for p in sceneryPlan(c) { out += "prop \(p.id) \(hex(p.s)) \(hex(p.x)) \(hex(p.scale)) \(hex(p.rot)) \(p.orient) \(p.tint.map(hex) ?? "null")\n" }
    }
    for seed in [-3, -2, -1, 0, 1, 2, 7, 2147483647, 2147483648, 4294967295, 4294967297] {
        out += "tour \(seed) \(tournament(seed).map(String.init).joined(separator: ",")) \(rotationName(seed)) rs \(Game(mode: "freeride", seed: seed).rs)\n"
    }
    for steer in [-1, -0.05, -0.051, 0, 1] { for f in [false, true] { for sc in [false, true] { for st in [false, true] {
        out += "grab \(grabKindFor(steer, f, sc, st)) \(GRAB_NAMES[grabKindFor(steer, f, sc, st)])\n"
    } } } }
    for t in [-1, 0, 0.004, 9.999, 59.99, 60, 61.5, 83.456, 599.995, 3599.99] { out += "time \(fmtTime(t))\n" }
    for ty in [-1, -0.5, -0.45, -0.4, 0, 0.4, 0.49, 0.5, 1] { let b = bodyFromTilt(ty); out += "tilt \(flipDirFromTilt(ty)) \(b.tuck) \(b.scrub)\n" }
    FileHandle.standardOutput.write(out.data(using: .utf8)!)
case "parts":
    guard args.count >= 3 else { print("usage: ssx-trace parts <rec.json> <tick>"); exit(2) }
    let rec = try Recording(data: load(args[1]))
    let g = rec.newGame()
    for t in 0..<(Int(args[2]) ?? 1) { step(g, rec.input(t)); g.events.removeAll() }
    print(hashInput(g))
case "check", nil:
    let dir = args.count >= 2 ? args[1] : "../../public/traces"
    let names = try FileManager.default.contentsOfDirectory(atPath: dir)
        .filter { $0.hasPrefix("ssx-") && $0.hasSuffix(".json") && !$0.hasSuffix(".trace.json") }.sorted()
    if names.isEmpty { print("no ssx recordings in \(dir)"); exit(2) }
    var ok = true
    for n in names {
        let r = try check(recording: load("\(dir)/\(n)"), golden: load("\(dir)/\(n.replacingOccurrences(of: ".json", with: ".trace.json"))"))
        if !report(n, r) { ok = false }
    }
    exit(ok ? 0 : 1)
default:
    print("usage: ssx-trace check [dir] | trace <rec> <out> | race <rec> <trace> | autopilot <mode> <seed> <rider> <ticks> [cold|hot] [fuzzSeed] | course | parts <rec> <tick>"); exit(2)
}
