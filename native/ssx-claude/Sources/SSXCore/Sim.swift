// SSX — Sim.swift : a line-for-line port of src/games/SSX/sim.js, the whole
// mountain as one pure function of (state, input). No UIKit, no random but
// the seeded LCG. The web game is the spec: this file is right when it
// reproduces public/traces/ssx-* tick for tick (./check.sh).
//
// Port notes (each one is a way to break a trace):
// - Operand order is sim.js's, expression by expression. Counters and timers
//   that JS only ever holds as integers are Int; everything that moves is
//   Double. `score` is a Double: rails trickle 1.5 / 3.0 a tick.
// - Math.max/min are jmax/jmin (JS's ±0 rule), Math.round is jsRound, toFixed
//   is jsToFixed, `${number}` is jsNum.
// - `pipeAir` is a key JS adds at the first lip launch: nil until then, and it
//   survives loadHeat's Object.assign (newRider has no such key).
// - `grind` holds the rail itself (JS keeps the reference; rails never change).
// - `heatPlaces` can be written past its end in JS (a hole); it is [Int?] here.
// - `events` is the shell's channel: drain it every tick (`removeAll`), as
//   index.jsx does with `g.events.splice(0)`.

import Foundation
import RetroKit

public let FIXED_DT = 1000.0 / 60

@inline(__always) private func rollLcg(_ g: Game) -> Double { lcgNext(&g.rs) }

public enum CFG {
    public static let G = 22.0                    // arcade gravity, m/s^2
    public static let top = 30.0, boostTop = 38.0 // m/s ceilings (face plate ~ km/h x3.6)
    public static let STEER = 1.15                // piste fractions / s at reference speed
    public static let PRESS = 10.0                // #791 analog steer: pressure units / s (full carve ~0.1 s)
    public static let CENT = 0.30                 // centrifugal push in a curve
    public static let spinRate = 300.0            // deg / s
    public static let flipRate = 520.0            // deg / s while held — an arcade-fast flip
    public static let boostDrain = 26.0           // meter / s spent
    public static let boostAcc = 9.0
    public static let boostRev = 0.8              // #791 boost engine: rev/s the bed climbs toward redline
    public static let boostGain = 0.02            // meter per trick point — the whole economy
    public static let attractFuel = 22.0          // #791 attract demo only: meter/s fed into a HOT input (inp.fuel)
    public static let tuckAcc = 3.2               // m/s^2 the aero tuck (stick/↑) adds on the hill
    public static let scrubDrag = 0.12            // fraction/s of speed a scrub (stick/↓) checks
    public static let revertPts = 200.0           // #791 revert: style bonus (score, not meter)
    public static let revertTake = 0.25           // edge pressure at takeoff for the carve to "own" a direction
    public static let revertSpin = 120.0          // degrees of opposite rotation that commits the revert
    public static let rockBounce = 7.0            // m/s kicked back off a rock top landed from above (#731)
    public static let rockPts = 200.0             // style points for the boulder boop
    public static let bobbleK = 0.85              // #791 line-bobble: skill-scaled odds a CPU *recovers* from a clip
    public static let bobbleDrag = 0.82           // fraction of speed kept past a clip
    public static let bobbleKick = 0.55           // lateral knock off the clip, piste fractions
    public static let bobbleMeter = 12.0          // meter scrubbed off by the obstacle
    public static let bobbleT = 34                // frames of off-balance wobble after a clip
    public static let invertRate = 420.0          // #791 slice 12: deg/s the board rolls about its long axis
    public static let invertPts = 400             // per full invert rotation
    public static let invertCheck = true          // half-done inverts crash you, same law as flips
    public static let comboCap = 4
    public static let manualPts = 150.0           // #3901 manuals: base pay — held seconds × the chain mult
    public static let manualCap = 1.2             // seconds of hold that count for full pay (no flat-down farm)
    public static let overDouble = true
    public static let flipCheck = true            // half-done flips crash you
    public static let wallCrash = true
    public static let showoffTime = 90.0
    public static let showoffTarget = 8000.0
    public static var slack = false               // the harness flips this to 0.75x trick economy
}

public let PLACE_PTS = [10, 7, 5, 3, 2, 1]
public let CARVE_FADE = 300

// #894 (the #873 answer — Jon picked analogue): the touch pad's physical
// stick tilts map onto the original's dual-stick verbs. `ty` is the stick's
// vertical vector in screen space (-1 = pushed forward/up, +1 = pulled back).
// Forward tilt tucks and commits a FRONT flip (the sim's negative ledger,
// flip === 2); back tilt scrubs and keeps the back flip. A neutral tilt
// commits nothing — the FLIP button alone still throws the default back flip.
public enum STICK_TILT { public static let flip = 0.5, body = 0.4 }
public func flipDirFromTilt(_ ty: Double) -> Int {
    if ty <= -STICK_TILT.flip { return 2 }
    if ty >= STICK_TILT.flip { return 1 }
    return 0
}
public func bodyFromTilt(_ ty: Double) -> (tuck: Bool, scrub: Bool) {
    (ty <= -STICK_TILT.body, ty >= STICK_TILT.body)
}
private let GRABS: [(name: String, back: Int, spot: String)] = [
    ("INDY", 1, "toe"),
    ("MUTE", 0, "toe"),
    ("METHOD", 1, "heel"),
    ("SALISBURY", 0, "heel"),
    ("NOSEGRAB", 0, "nose"),
    ("TAILGRAB", 1, "tail"),
]
// #791 slice 6: the grab's NAME comes from the inputs that reach it —
// steer sign picks the hand, held flip commits the weight fore/aft, held
// scrub presses the heel edge. Front hand leads for regular (even seat),
// goofy (odd seat) mirrors it. The flip commit follows the reach: front hand
// goes nose, back hand goes tail; the findIndex fallback is a safety net for
// table gaps, resolving to the hand's between-feet edge grab.
public func grabKindFor(_ steer: Double, _ flipHeld: Bool, _ scrubHeld: Bool, _ stanceFrontLeft: Bool) -> Int {
    let reachLeft = steer < -0.05
    let back = reachLeft == stanceFrontLeft ? 0 : 1
    let spot = flipHeld ? (back != 0 ? "tail" : "nose") : scrubHeld ? "heel" : "toe"
    var k = GRABS.firstIndex { g in g.back == back && g.spot == spot } ?? -1
    if k < 0 { k = back != 0 ? 0 : 1 }
    return k
}
public let GRAB_NAMES = GRABS.map { $0.name }
public let GRAB_POSES = ["grabIndy", "grabFlat", "grabMethod", "grabSalis", "grabNose", "grabTail"]
private let SPINS = ["", "180", "360", "540", "720", "900", "1080"]
private let NAMES = ["JEFF", "MAC", "RIFF", "SIG", "TYRONE", "KAELI"]

// #8002 item 4: the rider roster — six original riders in three classes of
// two, each carrying three modest multipliers the sim ACTUALLY applies: top
// (the speed ceiling, riding the existing pace law), spin (spin + flip rate —
// the acrobat's air) and tuck (the aero push on the hill). Seat 0 is the
// neutral all-rounder, so a game with no pick is byte-identical play; the CPU
// seats keep their pace caps.
public let RIDER_CLASSES = ["ALLAROUND", "FREESTYLER", "DOWNHILLER"]
public struct Stats: Equatable { public let top, spin, tuck: Double }
// #8002 item 4 stage 2 — the unlock ladder: `earn` marks an EARNED seat and
// names its gate; the seats without it ride from the first boot, one per class.
public struct RosterEntry { public let name, klass: String; public let stats: Stats; public let earn: String? }
public let ROSTER = [
    RosterEntry(name: "JEFF", klass: "ALLAROUND", stats: Stats(top: 1.0, spin: 1.0, tuck: 1.0), earn: nil),
    RosterEntry(name: "MAC", klass: "ALLAROUND", stats: Stats(top: 1.02, spin: 1.02, tuck: 1.0), earn: "WIN THE MOUNTAIN"),
    RosterEntry(name: "RIFF", klass: "FREESTYLER", stats: Stats(top: 0.98, spin: 1.06, tuck: 1.0), earn: nil),
    RosterEntry(name: "SIG", klass: "FREESTYLER", stats: Stats(top: 1.0, spin: 1.05, tuck: 1.02), earn: "CLEAR THE HOUSE"),
    RosterEntry(name: "TYRONE", klass: "DOWNHILLER", stats: Stats(top: 1.04, spin: 0.97, tuck: 1.05), earn: nil),
    RosterEntry(name: "KAELI", klass: "DOWNHILLER", stats: Stats(top: 1.03, spin: 0.98, tuck: 1.04), earn: "PODIUM IN THE CIRCUIT"),
]
public let RIDER_COLORS = [0x3ec8ff, 0xff4fa3, 0xffc23e, 0x7bff5e, 0xb381ff, 0xff7a3e]

/// `${n}` for the numbers this sim prints: integral values as integers, the
/// rest (a rail-trickled score ends in .5) as the shortest round-trip decimal.
public func jsNum(_ v: Double) -> String {
    if v == v.rounded() && abs(v) < 1e15 { return String(Int64(v)) }
    return "\(v)"
}
private func pad2(_ n: Int) -> String { n < 10 ? "0\(n)" : String(n) }

// #7580: the argument is SECONDS (the HUD passes g.heatT / 60), not ticks.
public func fmtTime(_ t: Double) -> String {
    let total = jmax(0, t)
    let m = jsFloor(total / 60), s = jsFloor(total.truncatingRemainder(dividingBy: 60))
    let hh = jsFloor((total * 100 + 1e-6).truncatingRemainder(dividingBy: 100))
    return "\(m):\(pad2(s)).\(pad2(hh))"
}

/// One tick of input: sim.js's `inp`. `flip` is 0 none, 1 back, 2 front;
/// `fuel` is the attract demo's hot refill (the planner's, never a player's).
public struct Input: Equatable {
    public var steer = 0.0
    public var jump = false, boost = false, grab = false, invert = false
    public var flip = 0
    public var tuck = false, scrub = false, fuel = false
    public init() {}
    public init(steer: Double = 0, jump: Bool = false, boost: Bool = false, grab: Bool = false, invert: Bool = false, flip: Int = 0, tuck: Bool = false, scrub: Bool = false, fuel: Bool = false) {
        self.steer = steer; self.jump = jump; self.boost = boost; self.grab = grab; self.invert = invert
        self.flip = flip; self.tuck = tuck; self.scrub = scrub; self.fuel = fuel
    }
}

/// What the sim tells the shell (sound, popups, the instructor card): sim.js's
/// event objects, one struct. Only the keys an event of that `type` carries mean anything.
public struct Event {
    public var type: String
    public var who = -1
    public var what = "", name = "", text = ""
    public var pts = 0.0, impact = 0.0, power = 0.0, secs = 0.0, score = 0.0, target = 0.0
    public var mult = 0, invert = 0, n = 0, heat = 0, place = 0, t = 0, tricks = 0, crashes = 0, points = 0
    public var over = false, revert = false, bigAir = false, small = false, pipe = false, gap = false
    public var standings: [Int] = []
    public init(_ type: String, who: Int = -1) { self.type = type; self.who = who }
}

public struct Carve { public let s, x: Double; public let t: Int }

public final class Rider {
    public var id: Int, isP: Bool, name: String
    // #8002 item 4: the player's rider card — nil for the CPU seats,
    // which keep the plain pace law.
    public var stats: Stats?
    public var color: Int
    public var s: Double, x: Double, y = 0.0, vy = 0.0
    public var v = 0.0, air = false, airT = 0.0, spin = 0.0, spinDir = 0, flip = 0.0, grab = 0, grabKind = 0, stance: Int
    public var invert = 0.0, invertSign = 1
    public var crouch = false, crouchT = 0.0, boost = false, boostEdge = false, boostHum = 0.0
    public var tuck = false, scrub = false
    public var manual = false, manualT = 0.0
    public var tumble = 0, stomp = 0, stompPow = 0.0, chain = 0, chainDisp = 0, chainDispT = 0
    public var meter = 0.0, over = false, grind: Rail? = nil, grindT = 0.0
    public var finished = false, classified = false, place = 0, finishT = 0, points = 0
    public var lastTrick: String? = nil, lastTrickT = 0, score = 0.0
    public var crashes = 0, tricksLanded = 0, bigAir = 0
    public var carves: [Carve] = []
    public var bounceOb = -1
    public var miss = false
    public var bobble = 0, bobbleOb = -1
    public var jumpHeld = false, steerSm = 0.0, press = 0.0, takeSpin = 0, seedPhase: Double
    /// set at the first lip launch; nil (an absent key) before that
    public var pipeAir: Bool? = nil

    init(_ i: Int, _ isP: Bool, _ gridBack: Int, _ stats: Stats?) {
        id = i; self.isP = isP; name = isP ? "YOU" : NAMES[i]
        self.stats = stats
        color = RIDER_COLORS[i]
        s = -Double(gridBack) * 7; x = (i % 2 != 0 ? 1.0 : -1.0) * 0.3 + (Double(i) * 0.13)
        stance = i % 2
        seedPhase = Double(i) * 1.7 + 0.4
    }

    /// Object.assign(r, newRider(...)): every key newRider has is overwritten; `pipeAir` is not one of them.
    func assign(_ n: Rider) {
        id = n.id; isP = n.isP; name = n.name; stats = n.stats; color = n.color
        s = n.s; x = n.x; y = n.y; vy = n.vy
        v = n.v; air = n.air; airT = n.airT; spin = n.spin; spinDir = n.spinDir; flip = n.flip; grab = n.grab; grabKind = n.grabKind; stance = n.stance
        invert = n.invert; invertSign = n.invertSign
        crouch = n.crouch; crouchT = n.crouchT; boost = n.boost; boostEdge = n.boostEdge; boostHum = n.boostHum
        tuck = n.tuck; scrub = n.scrub
        manual = n.manual; manualT = n.manualT
        tumble = n.tumble; stomp = n.stomp; stompPow = n.stompPow; chain = n.chain; chainDisp = n.chainDisp; chainDispT = n.chainDispT
        meter = n.meter; over = n.over; grind = n.grind; grindT = n.grindT
        finished = n.finished; classified = n.classified; place = n.place; finishT = n.finishT; points = n.points
        lastTrick = n.lastTrick; lastTrickT = n.lastTrickT; score = n.score
        crashes = n.crashes; tricksLanded = n.tricksLanded; bigAir = n.bigAir
        carves = n.carves
        bounceOb = n.bounceOb
        miss = n.miss
        bobble = n.bobble; bobbleOb = n.bobbleOb
        jumpHeld = n.jumpHeld; steerSm = n.steerSm; press = n.press; takeSpin = n.takeSpin; seedPhase = n.seedPhase
    }
}

public final class Game {
    public var mode: String, seed: Int, tick = 0
    public var heat = 0, course: Course
    public var phase = "count", count = 180, runT = 0, heatT = 0
    public var riders: [Rider]
    public var heatResults: [(heat: Int, place: Int)] = [], standings = [0, 0, 0, 0, 0, 0]
    // #7989: tournament totals — loadHeat rebuilds the riders per heat
    // (tricksLanded/crashes reset to 0), so the end summary reads these
    // accumulated books instead of the final heat's leftovers.
    public var totTricks = 0, totCrashes = 0, heatPlaces: [Int?] = []
    public var end: String? = nil, why = "", place = 0
    public var showoffLeft: Double
    public var lastHeatPlace = 0
    /// #8002 item 5: which instructor lines have fired (warmup), in firing order
    public var coached: [String] = []
    public var events: [Event] = []
    /// `_rs`: the LCG the CPU field's misses and bobbles roll on
    public var rs: UInt32

    /// makeGame(mode = 'race', seed = 0, riderId = 0)
    public init(mode: String = "race", seed: Int = 0, riderId: Int = 0) {
        // #8002 item 4: the picked rider card rides into the game — seat 0's
        // neutral all-rounder is the default, so an unpicked game is unchanged.
        let pick = riderId >= 0 && riderId < ROSTER.count ? ROSTER[riderId] : ROSTER[0]
        // #8002 item 5: the warmup rides the opening of the course you are about
        // to race, cut short at a practice line — solo, no clock against you,
        // nothing banked.
        let courseIdx = mode == "showoff" ? 2 : tournament(seed)[0]
        self.mode = mode; self.seed = seed
        course = mode == "warmup" ? buildWarmupCourse(courseIdx) : buildCourse(courseIdx)
        // #7990: freeride is the practice ride — one rider, the whole mountain,
        // nobody to beat. #8002 item 5: the warmup rides the same solo law.
        riders = mode == "freeride" || mode == "warmup"
            ? [Rider(0, true, 2, pick.stats)]
            : (0..<6).map { i in Rider(i, i == 0, mode == "showoff" ? i * 2 : (i == 0 ? 2 : i - 1), i == 0 ? pick.stats : nil) }
        showoffLeft = mode == "showoff" ? CFG.showoffTime : 0
        rs = lcgSeed(Double(seed) * 2654435761 + 101)
        riders[0].s = -14
    }
}

public func loadHeat(_ g: Game, _ heat: Int) {
    // #7989: bank the heat being left before the riders are rebuilt — its
    // tricks/crashes books are final (the player is not stepped in heatEnd),
    // and a DNF'd heat still banks its classified place for the summary.
    g.totTricks += g.riders[0].tricksLanded
    g.totCrashes += g.riders[0].crashes
    if g.lastHeatPlace != 0 { setHeatPlaceIfUnset(g, g.heat, g.lastHeatPlace) }
    g.heat = heat
    g.course = buildCourse(tournament(g.seed)[heat])
    g.phase = "count"; g.count = 180; g.heatT = 0
    for r in g.riders {
        // #8002 item 4: the rebuild keeps the player's picked card — the
        // roster stats ride every heat, not just the first.
        r.assign(Rider(r.id, r.isP, r.isP ? 2 : r.id - 1, r.stats))
        r.s = (r.isP ? -14 : -Double(r.id - 1) * 7)
        r.lastTrick = nil
    }
    var e = Event("heat"); e.heat = heat
    push(g, e)
}

/// `g.heatPlaces[i] = v`
private func setHeatPlace(_ g: Game, _ i: Int, _ v: Int) {
    while g.heatPlaces.count <= i { g.heatPlaces.append(nil) }
    g.heatPlaces[i] = v
}
/// `g.heatPlaces[i] ??= v`
private func setHeatPlaceIfUnset(_ g: Game, _ i: Int, _ v: Int) {
    if i < g.heatPlaces.count, g.heatPlaces[i] != nil { return }
    setHeatPlace(g, i, v)
}

public func push(_ g: Game, _ e: Event) { g.events.append(e) }

@inline(__always) private func economy() -> Double { CFG.slack ? 0.75 : 1 }

private func trickName(_ r: Rider, sp: Int, fl: Int, iv: Int, revert: Bool) -> String {
    let spinName = sp < SPINS.count ? SPINS[sp] : ""
    let flipName = fl > 0 ? "\(fl > 1 ? "DOUBLE " : "")\(r.flip < 0 ? "FRONT" : "BACK")FLIP " : ""
    let grabName = r.grab != 0 ? GRABS[r.grabKind].name + " " : ""
    let invName = iv > 0 ? "\(iv > 1 ? "DOUBLE " : "")\(r.invertSign < 0 ? "SOLID" : "NIKE") INVERT " : ""
    return "\(r.over ? "OVER!! " : "")\(revert ? "REVERT " : "")\(flipName)\(grabName)\(invName)\(spinName)\(spinName.isEmpty ? "AIR" : "")"
        .trimmingCharacters(in: .whitespaces)
}

private func evalTrick(_ g: Game, _ r: Rider, _ impact: Double = 0) -> (crash: Bool, pts: Double) {
    let sp = min(6, jsFloor(abs(r.spin) / 175))
    let fl = jround(abs(r.flip) / 360)
    let flOk = !CFG.flipCheck || abs(abs(r.flip) - Double(fl) * 360) <= 55 || abs(r.flip) < 140
    if fl > 0 && !flOk { return (true, 0) }
    // #791 slice 12: the invert ledger — full rolls bank, half-done ones eat it.
    let iv = jround(abs(r.invert) / 360)
    let ivOk = !CFG.invertCheck || abs(abs(r.invert) - Double(iv) * 360) <= 55 || abs(r.invert) < 140
    if iv > 0 && !ivOk { return (true, 0) }
    let spinPts = sp * sp * 50
    let flipPts = fl * 350
    let grabPts = r.grab != 0 ? 150 : 0
    let invertPts = iv * CFG.invertPts
    let airPts = r.airT > 1.1 ? 300 + jround(r.airT * 60) : jround(r.airT * 80)
    let pipeB = r.pipeAir == true ? 250 : 0
    // #791 revert: the board came off the lip carved one way and lands spun
    // the other way. Style bonus on the score — the meter keeps counting the
    // pre-revert base, so the boost economy stays exactly the trick economy.
    let revert = r.takeSpin != 0 && r.spin * Double(r.takeSpin) < 0 && abs(r.spin) >= CFG.revertSpin
    var base = spinPts + flipPts + grabPts + invertPts + airPts + pipeB
    if base < 60 { return (false, 0) }
    let mult = min(CFG.comboCap, r.chain + 1)
    if r.over && CFG.overDouble { base *= 2 }
    let pts = Double(base * mult)
    let revertBonus = revert ? jsRound(CFG.revertPts * Double(mult) * (r.over && CFG.overDouble ? 2 : 1)) : 0
    let name = trickName(r, sp: sp, fl: fl, iv: iv, revert: revert)
    r.chain = min(CFG.comboCap - 1, r.chain + 1)
    r.chainDisp = mult; r.chainDispT = 150
    r.score += pts + revertBonus; r.tricksLanded += 1
    if r.airT > 1.2 { r.bigAir += 1 }
    r.meter = jmin(100, r.meter + pts * CFG.boostGain * economy())
    r.lastTrick = name
    r.lastTrickT = 150
    var e = Event("land", who: r.id)
    e.pts = pts + revertBonus; e.name = name; e.mult = mult; e.over = r.over; e.revert = revert; e.bigAir = r.airT > 1.2; e.impact = impact; e.invert = iv
    push(g, e)
    return (false, pts + revertBonus)
}

// #1497: live trick naming. Pure function of the rider ledger: no new state,
// nothing rides stateHash. It mirrors evalTrick's naming block exactly, and
// counts a rotation only once it is locked — past the bank threshold for
// spins, inside the ±55° window flipCheck/invertCheck forgive for flips and
// inverts — so the label only ever says what landing will actually pay.
private func revolvedLocked(_ deg: Double) -> Int {
    let a = abs(deg)
    let q = jround(a / 360)
    if q > 0 && abs(a - Double(q) * 360) <= 55 { return q }
    return jsFloor(a / 360)
}

public func trickPreview(_ r: Rider) -> String {
    if !r.air { return "" }
    let sp = min(6, jsFloor(abs(r.spin) / 175))
    let fl = revolvedLocked(r.flip)
    let iv = revolvedLocked(r.invert)
    let revert = r.takeSpin != 0 && r.spin * Double(r.takeSpin) < 0 && abs(r.spin) >= CFG.revertSpin
    return trickName(r, sp: sp, fl: fl, iv: iv, revert: revert)
}

private func crash(_ g: Game, _ r: Rider, _ what: String) {
    if r.tumble > 0 { return }
    r.tumble = 70
    r.crashes += 1
    r.chain = 0
    r.v *= 0.22
    r.meter *= 0.5
    r.over = false
    r.spin = 0; r.flip = 0; r.grab = 0; r.air = false; r.grind = nil; r.invert = 0
    r.press = 0; r.takeSpin = 0
    r.stomp = 0; r.stompPow = 0
    r.bobble = 0
    r.manual = false; r.manualT = 0   // #3901: a bail eats the manual — the chain goes anyway
    var e = Event("crash", who: r.id); e.what = what
    push(g, e)
}

// #3901 manuals — the original's ground-combo glue. Land a PAID trick with the
// edge held and the board rides nose-up until you let go. Release clean — or
// ollie off the next roller, or butter onto a rail — and it pays:
// base × held ratio × chain mult, meter fed at the trick-economy rate. The hold
// caps at CFG.manualCap counted seconds. A crash pays nothing (crash() above).
private func endManual(_ g: Game, _ r: Rider, _ pay: Bool) {
    if !r.manual { return }
    r.manual = false
    let secs = r.manualT
    r.manualT = 0
    let pts = pay && secs > 0
        ? jsRound(CFG.manualPts * jmin(1, secs / CFG.manualCap) * Double(min(CFG.comboCap, r.chain + 1)))
        : 0
    if pts > 0 {
        r.score += pts
        r.meter = jmin(100, r.meter + pts * CFG.boostGain * economy())
        r.lastTrick = "MANUAL \(jsToFixed(secs, 1))s"
        r.lastTrickT = 150
    }
    var e = Event("manual", who: r.id); e.pts = pts; e.secs = secs
    push(g, e)
}

/// the three takeoffs share this block: the ledger zeroed, OVER armed, the carve signed, the CPU miss rolled
@inline(__always) private func takeoff(_ g: Game, _ r: Rider) {
    r.air = true; r.airT = 0; r.spin = 0; r.flip = 0; r.grab = 0; r.stomp = 0; r.invert = 0
    r.over = r.meter >= 100
    r.takeSpin = abs(r.press) >= CFG.revertTake ? Int(jsSign(r.press)) : 0
    r.miss = !r.isP && cpuMiss(g, r)
}

private func riderStep(_ g: Game, _ r: Rider, _ inp: Input) {
    let c = g.course
    let dt = 1.0 / 60
    if r.tumble > 0 {
        r.tumble -= 1
        r.v = jmax(6, r.v - 12 * dt)
        r.s += r.v * dt
        r.x *= 0.96
        r.y = terrainY(c, r.s, r.x)
        if r.tumble == 0 { r.v = jmin(r.v, 12); push(g, Event("up", who: r.id)) }
        return
    }
    if r.stomp > 0 { r.stomp -= 1 }
    if r.bobble > 0 { r.bobble -= 1 }
    // #8002 item 4: the player's picked card carries its top multiplier
    // through the same pace law the CPU seats use; an unpicked seat rides 1.
    let st = r.stats
    let pace = r.isP ? (st != nil ? st!.top : 1) : PACE[r.id - 1]
    // #791 analog steer: the board loads onto an edge over ~0.1 s of held
    // pressure instead of snapping to full lock — a tap nips, a hold carves.
    let want = jmax(-1, jmin(1, inp.steer))
    r.press += jmax(-CFG.PRESS * dt, jmin(CFG.PRESS * dt, want - r.press))
    let steer = r.press

    // ---- rails: grind zone snaps you on and pays trickle ----
    var rail: Rail? = nil
    if !r.air {
        for rl in c.rails {
            let s0 = Double(rl.i0) * DS, s1 = Double(rl.i1) * DS
            if r.s > s0 - 2 && r.s < s1 + 2 && abs(r.x - rl.x) < 0.32 { rail = rl; break }
        }
    }
    if let rail {
        endManual(g, r, true)   // #3901: butter a manual onto a rail — the hold pays, the rail takes over
        if r.grind == nil { r.grind = rail; r.grindT = 0; r.spin = 0; r.flip = 0; r.invert = 0; push(g, Event("grindstart", who: r.id)) }
        r.grindT += dt
        r.tuck = false; r.scrub = false
        r.x += (rail.x - r.x) * 0.4
        r.v = jmax(r.v, 12)
        r.y = terrainY(c, r.s, rail.x) + 0.18
        r.s += r.v * dt
        let rate = rail.high ? 180.0 : 90.0   // #889 high line: double trickle up in the powder band
        let gp = jsRound(rate * dt * 10) / 10
        r.score += gp
        r.meter = jmin(100, r.meter + gp * CFG.boostGain * economy())
        if r.s > Double(rail.i1) * DS + 1 {
            let tot = jsRound(60 + r.grindT * rate)
            var e = Event("grind", who: r.id); e.pts = tot
            push(g, e)
            r.grind = nil
        }
        return
    }
    r.grind = nil

    if r.air {
        // ---- AIR: the trick ledger runs here, the landing collects ----
        r.airT += dt
        r.tuck = false; r.scrub = false
        r.vy -= CFG.G * dt
        r.y += r.vy * dt
        r.s += r.v * dt
        r.spin += steer * CFG.spinRate * (st != nil ? st!.spin : 1) * dt
        // #791 doubles: past a second of hang the rotation ledger opens to a
        // second flip — airtime is the limiter (520°/s needs ~1.4 s to bank a
        // DOUBLE), and flipCheck still eats any unfinished attempt.
        let flipCap = (r.over || r.airT > 1.05) ? 720.0 : 360.0
        if inp.flip != 0 && abs(r.flip) < flipCap + 20 { r.flip += CFG.flipRate * (st != nil ? st!.spin : 1) * dt * (inp.flip == 2 ? -1 : 1) }
        if inp.grab && r.grab == 0 { r.grab = 1; r.grabKind = grabKindFor(steer, inp.flip != 0, inp.scrub, r.stance == 0) }
        // #791 slice 12: the invert — a grabbed board pushed over about its long
        // axis. Hands on the board (a held grab) are what turn it, and the roll
        // only advances while held, exactly like the flip ledger; steer sign at the
        // first frame picks the direction (NIKE vs SOLID). Half-done rolls crash.
        if inp.invert && r.grab != 0 && abs(r.invert) < 740 {
            if r.invert == 0 { r.invertSign = steer < -0.05 ? -1 : 1 }
            r.invert += CFG.invertRate * dt * Double(r.invertSign)
        }
        let groundY = terrainY(c, r.s, r.x)
        // #889 crevasse: below the rim over the hole is a gap crash — you get
        // washed out onto the far side with the standard bail penalty.
        if abs(r.x) < GAP_X {
            if let gp = gapAt(c, r.s), r.y < gp.rim - 0.2 {
                crash(g, r, "gap")
                r.s = gp.s1 + DS * 1.5
                r.x = jmax(-1.2, jmin(1.2, r.x * 0.5))
                r.y = terrainY(c, r.s, r.x); r.vy = 0
                return
            }
        }
        if r.vy < 0 {
            // rock tops are bounce pads (#731): descending onto one kicks you
            // back off with style points — a second contact is a crash, and a
            // rock met at ground level still bails (the loop below).
            for ob in c.obstacles {
                if ob.kind != "rock" { continue }
                let os = Double(ob.i) * DS
                if abs(os - r.s) < DS * 0.9 && abs(ob.x - r.x) < ob.r {
                    let top = groundY + 1.1
                    if r.y <= top {
                        if r.bounceOb == ob.i { crash(g, r, "rock"); return }
                        r.bounceOb = ob.i
                        r.y = top
                        r.vy = CFG.rockBounce
                        r.score += CFG.rockPts
                        r.meter = jmin(100, r.meter + CFG.rockPts * CFG.boostGain * economy())
                        r.lastTrick = "ROCK BOUNCE"
                        r.lastTrickT = 150
                        var e = Event("rockbounce", who: r.id); e.pts = CFG.rockPts; e.name = "ROCK BOUNCE"
                        push(g, e)
                        return
                    }
                }
            }
        }
        if r.y <= groundY && r.vy < 0 {
            r.y = groundY
            r.air = false
            // #791: landing impact — descent speed at touchdown drives a
            // compression/stomp pose and sizes the spray burst in the renderer.
            // Purely cosmetic state: physics is untouched, but it rides the
            // hash so replays stomp identically.
            let impact = jmax(0, -r.vy)
            r.stompPow = jmin(1, impact / 11)
            if r.stompPow > 0.04 { r.stomp = jround(8 + r.stompPow * 10) }
            // #791: the seat flagged at takeoff washes out on landing —
            // chain and meter go, the field drives past it.
            if r.miss { r.miss = false; crash(g, r, "miss"); return }
            let res = evalTrick(g, r, impact)
            r.pipeAir = false
            if res.crash { crash(g, r, "bail"); return }
            r.spin = 0; r.flip = 0; r.grab = 0; r.airT = 0; r.over = false; r.takeSpin = 0; r.invert = 0
            // #3901: a paid landing with the edge still held rolls into a manual —
            // the original's way of keeping the combo alive between kickers.
            if res.pts > 0 && inp.scrub { r.manual = true; r.manualT = 0; push(g, Event("manualstart", who: r.id)) }
            // landing absorption: slope landings keep speed, flat landings shed a little
            let seg = segAt(c, r.s).seg
            r.v *= seg.drop > 0.08 ? 0.97 : 0.9
        }
        return
    }

    // ---- GROUND ----
    let seg = segAt(c, r.s).seg
    r.y = terrainY(c, r.s, r.x)
    let gain = seg.drop * CFG.G * 1.55
    r.v += gain * dt
    r.v -= (abs(steer) * 0.028 + r.v * 0.0018) * r.v * dt
    if abs(r.x) > 1 {
        if r.v > 14 { r.v -= (r.v - 14) * 0.9 * dt }       // powder drag
    }
    // tuck / scrub (stick or ↑/↓, #547): the aero tuck parting the wind pays,
    // an edge-check scrub bites speed. Steering stays live through both.
    r.tuck = inp.tuck
    r.scrub = inp.scrub
    if r.tuck && !r.scrub { r.v += CFG.tuckAcc * (st != nil ? st!.tuck : 1) * dt }
    if r.scrub { r.v -= CFG.scrubDrag * r.v * dt }
    // #3901 manual hold: the edge stays down, the hold accrues; releasing hands
    // the manual off clean and it pays.
    if r.manual {
        if inp.scrub { r.manualT += dt }
        else { endManual(g, r, true) }
    }
    // boost spend
    let wantBoost = inp.boost && r.meter > 0
    if wantBoost {
        r.meter = jmax(0, r.meter - CFG.boostDrain * dt)
        r.v += CFG.boostAcc * dt
        if !r.boostEdge { r.boostEdge = true; r.boostHum = 0; push(g, Event("boost", who: r.id)) }
        r.boostHum = jmin(1, r.boostHum + CFG.boostRev * dt)
    } else { r.boostEdge = false; r.boostHum = 0 }
    // #791 attract fuel: only an inp.fuel (hot attract) input carries it, and
    // only the witness rides hot in attract — the race and the field never do.
    if inp.fuel && r.isP && r.meter < 100 { r.meter = jmin(100, r.meter + CFG.attractFuel * dt) }
    r.boost = wantBoost
    let top = wantBoost ? CFG.boostTop * pace : CFG.top * pace
    r.v = jmax(0, jmin(top, r.v))

    // crouch / ollie: hold to compress, release to snap off the snow
    if inp.jump { r.crouch = true; r.crouchT = jmin(0.6, r.crouchT + dt) }
    else if r.crouch {
        endManual(g, r, true)   // #3901: ollie out of a manual — the butter pays on the way off the snow
        r.crouch = false
        let boostV = 3 + r.crouchT * 4
        r.vy = boostV
        takeoff(g, r)
        var e = Event("jump", who: r.id); e.small = true
        push(g, e)
    }
    r.crouchT = r.crouch ? r.crouchT : 0

    // lateral: steer + the curve's centrifugal push
    r.steerSm += (steer - r.steerSm) * jmin(1, 6 * dt)
    let sf = r.v / 30
    let pow = abs(r.x) > 1 ? 0.5 : 1.0
    r.x += steer * CFG.STEER * sf * pow * dt
    r.x -= seg.curve * r.v * CFG.CENT * dt
    if CFG.wallCrash && abs(r.x) >= WALL_X {
        r.x = jsSign(r.x) * (WALL_X - 0.12)
        crash(g, r, "wall")
        return
    }
    let sPrev = r.s
    r.s += r.v * dt
    // #889 express chute: a carved trough carries you past the feature line —
    // the shortcut trades the trick economy for raw mountain speed.
    let ex = expressAt(c, r.s, r.x)
    if ex > 1 { r.s += r.v * dt * (ex - 1) }
    // #889 crevasse: ground that gave way swallows a grounded board.
    if abs(r.x) < GAP_X {
        if let gp = gapAt(c, r.s) {
            crash(g, r, "gap")
            r.s = gp.s1 + DS * 1.5
            r.x = jmax(-1.2, jmin(1.2, r.x * 0.5))
            r.y = terrainY(c, r.s, r.x)
            return
        }
    }

    // #889 crevasse lip: the crest throws you, deterministically — the wedge
    // auto-launch below is a height lottery and would leave arc-short riders
    // in the hole. Cross the crest at speed and you fly; crawl onto it and
    // the ground-crash above eats you. That's the risky gap.
    if !r.air && r.v > 12 {
        for gp in c.gaps {
            let crestS = gp.s0 - DS
            if sPrev < crestS && r.s >= crestS && abs(r.x) < GAP_X {
                endManual(g, r, true)   // #3901: the crest throws you out of the manual — paid
                r.vy = 4.5 + r.v * 0.16 + r.crouchT * 2.5
                takeoff(g, r)
                var e = Event("jump", who: r.id); e.power = r.vy; e.gap = true
                push(g, e)
                return
            }
        }
    }

    // obstacles: only bite when you are on their level.
    // #791 line-bobble: the CPU field misses *lines*, not just landings. When a
    // rival clips a rock/tree it should have dodged, a skilled seat glances off
    // and recovers — speed and line lost, but the board keeps rolling — while a
    // bad roll still goes over the bars. The player is never exempt: the same
    // contact at ground level is a straight bailing (the original's rule).
    for ob in c.obstacles {
        let os = Double(ob.i) * DS
        if abs(os - r.s) < DS * 0.9 && abs(ob.x - r.x) < ob.r {
            let obH = ob.kind == "tree" ? 2.4 : 1.1
            if r.y < terrainY(c, r.s, r.x) + obH {
                if !r.isP && r.bobbleOb != ob.i && rollLcg(g) < CFG.bobbleK * SKILL[r.id - 1] {
                    r.bobbleOb = ob.i
                    r.v *= CFG.bobbleDrag
                    r.x += (ob.x > r.x ? -1 : 1) * CFG.bobbleKick
                    r.meter = jmax(0, r.meter - CFG.bobbleMeter)
                    r.bobble = CFG.bobbleT
                    var e = Event("bobble", who: r.id); e.what = ob.kind
                    push(g, e)
                    continue
                }
                crash(g, r, ob.kind); return
            }
        }
    }

    // auto-launch: the terrain stepping up hard ahead of the board, or the
    // lip running out from under it (the crest of a kicker / pipe wall)
    let dAhead = r.v * 2 * dt + 0.6
    let ahead = terrainY(c, r.s + dAhead, r.x)
    let liftHere = featureLift(c, r.s, r.x)
    let gapLipAhead = c.gaps.contains { gp in r.s >= gp.s0 - 26 && r.s <= gp.s0 }
    if !gapLipAhead && (ahead - r.y > 0.55 || (liftHere > 0.8 && r.y - ahead > 0.3)) && r.v > 12 {
        let lip = segAt(c, r.s)
        endManual(g, r, true)   // #3901: a lip launches you out of the manual — paid
        r.vy = jmax(4.5, liftHere * 1.9) + r.v * 0.11 + r.crouchT * 2.5
        takeoff(g, r)
        r.pipeAir = c.pipes.contains { p in lip.i >= p.i0 - 1 && lip.i <= p.i1 + 1 }
        var e = Event("jump", who: r.id); e.power = r.vy; e.pipe = r.pipeAir!
        push(g, e)
    }

    // carve tracks: hard steering bites grooves into the slope; they fade in ~5 s
    if r.isP && r.v > 8 && abs(steer) > 0.45 {
        r.carves.append(Carve(s: r.s, x: r.x, t: g.tick))
        if r.carves.count > 420 { r.carves.removeFirst(r.carves.count - 420) }
    }
    while !r.carves.isEmpty && g.tick - r.carves[0].t > CARVE_FADE { r.carves.removeFirst() }
}

private func finishCheck(_ g: Game, _ r: Rider) {
    // #7764: a classified rider is locked — the DNF book at the window close
    // is the official one, even if one crosses the line during the pause.
    if r.finished || r.classified { return }
    let finishS = Double(g.course.finish) * DS
    if g.mode == "freeride" {
        // #7990: the line ends the practice ride with the trick sheet — score,
        // tricks, bails — and banks no standings points (there is no field to
        // place), never opens the ride-out window and never classifies.
        if r.s >= finishS {
            r.finished = true
            r.finishT = g.heatT
            g.totTricks = r.tricksLanded
            g.totCrashes = r.crashes
            g.end = "done"
            g.why = "FREERIDE DONE — \(jsNum(r.score)) pts · \(r.tricksLanded) tricks · \(r.crashes) bails"
            var e = Event("finish", who: r.id); e.place = 1; e.t = r.finishT
            push(g, e)
        }
        return
    }
    if g.mode == "warmup" {
        // #8002 item 5: the practice line ends the warmup with the sheet —
        // tricks, bails, score — and banks nothing: no place, no standings,
        // no heat book. The warmEnd beat coasts the rider to a halt under
        // the WARMUP COMPLETE card; the end chains the session's first race.
        if r.s >= finishS {
            r.finished = true
            r.finishT = g.heatT
            g.phase = "warmEnd"; g.heatT = 0
            var e = Event("warmDone"); e.tricks = r.tricksLanded; e.crashes = r.crashes; e.score = r.score
            push(g, e)
        }
        return
    }
    if g.mode == "showoff" {
        if r.s >= finishS { r.s = 60; push(g, Event("loop", who: r.id)) }
        return
    }
    if r.s >= finishS {
        r.finished = true
        r.finishT = g.heatT
        r.place = 1 + g.riders.filter { q in q.id != r.id && q.finished }.count
        g.standings[r.id] += PLACE_PTS[min(5, r.place - 1)]
        r.points = g.standings[r.id]
        var e = Event("finish", who: r.id); e.place = r.place; e.t = r.finishT
        push(g, e)
        if r.isP {
            g.lastHeatPlace = r.place
            // #7588: the player's place in THIS heat, banked the moment the line
            // is crossed — the final table's "each heat" row reads it back.
            setHeatPlace(g, g.heat, r.place)
            g.phase = "heatEnd"; g.heatT = 0
        }
    }
}

// #7764: when the ride-out window closes, the field is classified the way a
// race classifies DNFs — by distance covered. Unfinished riders take the
// places after the finishers, in `s`-descending order, and bank PLACE_PTS.
// Finishers keep their line books; classified riders are locked (see finishCheck).
private func classifyField(_ g: Game) {
    let finishers = g.riders.filter { r in r.finished }.count
    // `b.s - a.s || a.id - b.id`: ids are unique, so the order is total
    let dnf = g.riders.filter { r in !r.finished }.sorted { a, b in a.s != b.s ? a.s > b.s : a.id < b.id }
    for (i, r) in dnf.enumerated() {
        r.classified = true
        r.place = finishers + 1 + i
        g.standings[r.id] += PLACE_PTS[min(5, r.place - 1)]
        r.points = g.standings[r.id]
        var e = Event("classified", who: r.id); e.place = r.place
        push(g, e)
    }
    let p = g.riders[0]
    if !p.finished { g.lastHeatPlace = p.place }
}

// #8002 item 5: the instructor — each line fires ONCE, on the state it
// teaches: the sim owns the clock (`g.coached` is the fired book), the shell
// only renders the card.
private let WARMUP_COACH: [(key: String, when: (Game, Rider) -> Bool, text: String)] = [
    ("carve", { g, _ in g.runT >= 90 }, "← → CARVE — THE EDGE IS YOUR STEERING WHEEL · ↑ TUCK FOR SPEED"),
    ("air", { _, r in r.air && r.airT > 0.3 }, "IN THE AIR: ← → SPINS · Z FRONT FLIP · C BACK FLIP · X GRAB — LAND THEM FLAT"),
    ("land", { _, r in r.tricksLanded >= 1 }, "TRICKS PAY WHEN YOU LAND THEM CLEAN — CHAINS CLIMB TO x4"),
    ("boost", { _, r in r.meter >= 100 }, "METER FULL — SHIFT BOOSTS IT INTO THE HILL · TAKEOFF FULL = OVER, DOUBLE POINTS"),
    ("manual", { _, r in r.manual }, "MANUAL — LAND A TRICK HOLDING ↓ AND RELEASE CLEAN TO PAY IT"),
    ("line", { g, r in r.s > Double(g.course.finish) * DS - 60 * DS }, "PRACTICE LINE AHEAD — RIDE IT OUT AND HEAT ONE BEGINS"),
]
private func coachWarmup(_ g: Game, _ r: Rider) {
    if g.phase != "run" { return }
    for c in WARMUP_COACH {
        if !g.coached.contains(c.key) && c.when(g, r) {
            g.coached.append(c.key)
            var e = Event("coach"); e.text = c.text
            push(g, e)
        }
    }
}

public func step(_ g: Game, _ inp: Input = Input()) {
    if g.end != nil { return }
    g.tick += 1

    if g.phase == "count" {
        g.count -= 1
        if g.count % 60 == 0 && g.count > 0 { var e = Event("count"); e.n = (g.count + 59) / 60; push(g, e) }
        if g.count <= 0 { g.phase = "run"; push(g, Event("go")) }
        return
    }
    if g.phase == "warmEnd" {
        // #8002 item 5: the rider coasts to a halt under the WARMUP COMPLETE
        // card (no input, no books) for a beat of 150 ticks, then the end
        // fires and the shell chains the session's first race.
        g.heatT += 1
        riderStep(g, g.riders[0], Input())
        if g.heatT >= 150 {
            let p = g.riders[0]
            g.end = "warm"
            g.why = "WARMUP COMPLETE — \(p.tricksLanded) tricks · \(p.crashes) bails · \(jsNum(p.score)) pts"
            var e = Event("warm"); e.tricks = p.tricksLanded; e.crashes = p.crashes; e.score = p.score
            push(g, e)
        }
        return
    }
    if g.phase == "heatEnd" {
        // the rest of the field rides out while the standings breathe
        g.heatT += 1
        for r in g.riders { if !r.isP { riderStep(g, r, decide(g, r)); finishCheck(g, r) } }
        // #7764: the line closes at 240 — whoever is still short of it is
        // classified by progress there, and the standings breathe with the
        // real numbers for a beat (90 ticks) before the next heat loads.
        if g.heatT == 241 { classifyField(g) }
        if g.heatT > 331 {
            if g.heat >= HEATS - 1 { endHeatEnd(g) }
            else { loadHeat(g, g.heat + 1) }
        }
        return
    }

    g.runT += 1
    if g.mode != "showoff" { g.heatT += 1 }
    let p = g.riders[0]
    riderStep(g, p, inp)
    finishCheck(g, p)
    if g.mode == "warmup" { coachWarmup(g, p) } // #8002 item 5: the instructor speaks
    for r in g.riders {
        if r.isP { continue }
        riderStep(g, r, decide(g, r))
        finishCheck(g, r)
    }

    if g.mode == "showoff" {
        g.showoffLeft -= 1.0 / 60
        if g.showoffLeft <= 0 {
            // #7989: showoff is one 90 s session — its books are the totals.
            g.totTricks = p.tricksLanded
            g.totCrashes = p.crashes
            g.end = p.score >= CFG.showoffTarget ? "win" : "time"
            g.why = g.end == "win" ? "SHOWOFF CLEARED — \(jsNum(p.score)) pts beats the house \(jsNum(CFG.showoffTarget))" : "THE CLOCK KEEPS IT — \(jsNum(p.score))/\(jsNum(CFG.showoffTarget)) pts"
            var e = Event(g.end!); e.score = p.score; e.target = CFG.showoffTarget
            push(g, e)
        }
    }

    // face-plate rank among the field
    p.place = 1 + g.riders.filter { q in q.id != 0 && q.s > p.s }.count
}

// #8002: the face-plate rank law lives in the sim. `place` is booked at the
// line and the live place rides the run ticks; through the countdown the sim
// has no place yet, and the chip must keep the design's P1. Showoff never
// shows a place at all, and neither do freeride (#7990) or the warmup.
// Display only: nothing here writes `place`.
public func rankLabel(_ g: Game) -> String {
    if g.mode == "showoff" { return "SHOWOFF" }
    if g.mode == "freeride" { return "FREERIDE" }
    if g.mode == "warmup" { return "WARMUP" } // #8002 item 5: no field to place
    return "P\(g.riders[0].place != 0 ? g.riders[0].place : 1)/6"
}

private func endHeatEnd(_ g: Game) {
    // #7989: the final heat's books are never loaded out — bank them here so
    // the summary reads the tournament, and the DNF place like loadHeat does.
    let p = g.riders[0]
    g.totTricks += p.tricksLanded
    g.totCrashes += p.crashes
    if g.lastHeatPlace != 0 { setHeatPlaceIfUnset(g, g.heat, g.lastHeatPlace) }
    g.heatResults.append((g.heat, g.lastHeatPlace))
    let best = g.standings.dropFirst().max()!
    g.place = 1 + g.standings.dropFirst().filter { v in v > g.standings[0] }.count
    g.end = g.standings[0] >= best && g.standings[0] > 0 ? "win" : "lose"
    g.why = g.end == "win" ? "MOUNTAIN CHAMPION — \(p.points) standings points" : "THE FIELD TOOK IT — \(p.points)/\(best) points"
    var e = Event(g.end!); e.points = p.points; e.standings = g.standings
    push(g, e)
}

// player score convenience
public func playerScore(_ g: Game) -> Double { g.riders[0].score }

/// the string stateHash folds (kept apart so a hash mismatch can be read)
public func hashInput(_ g: Game) -> String {
    var str = "\(g.tick)|\(g.heat)|\(g.phase)|\(g.mode)|\(g.end ?? "null")|\(jsToFixed(g.showoffLeft, 2))|\(g.count)"
    for r in g.riders {
        str += "|\(r.id):\(jsToFixed(r.s, 2)),\(jsToFixed(r.x, 3)),\(jsToFixed(r.y, 2)),\(jsToFixed(r.v, 2)),\(jsToFixed(r.vy, 2)),\(jsToFixed(r.spin, 1)),\(jsToFixed(r.flip, 1)),\(jsToFixed(r.meter, 1)),\(r.chain),\(jsNum(r.score)),\(r.tumble),\(r.finished ? 1 : 0),\(r.air ? 1 : 0),\(r.tuck ? 1 : 0)\(r.scrub ? 1 : 0),p\(jsToFixed(r.press, 3)),ts\(r.takeSpin),st\(r.stomp):\(jsToFixed(r.stompPow, 2)),bb\(r.bobble),iv\(jsToFixed(r.invert, 1)),mn\(r.manual ? 1 : 0):\(jsToFixed(r.manualT, 2))"
    }
    return str
}

public func stateHash(_ g: Game) -> String {
    var h: UInt32 = 0x811c9dc5
    for u in hashInput(g).utf16 { h ^= UInt32(u); h = h &* 0x01000193 }
    return String(h, radix: 16)
}
