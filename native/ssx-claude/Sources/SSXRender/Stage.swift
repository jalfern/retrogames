// SSX index.jsx, the part that is not React: the scene (lights, shadowed sun,
// chase camera), course visuals per heat, doSim (input -> step -> events),
// the event voice (sfx: sound calls, spray, debris, pops), the per-frame
// scene sync (camera, sky, riders, trail, spray, grooves, streaks, decor),
// syncHud, and the attract / select / play / over flow. The host (the app or
// the render CLI) owns the window, the controllers, the HUD views and the
// synth; it feeds `held`, calls `frame(ft)`, then `draw()`.
// Ported from src/games/SSX/index.jsx — keep the numbers and order in step.
// Online rooms (net.js) are not ported.

import Foundation
import MiniThree
import RetroKit
#if canImport(SSXCore)
import SSXCore
#endif

public enum SSXWave { case square, sawtooth, triangle, sine }

/// audioController, as index.jsx calls it. The app's Synth implements it; the
/// render CLI runs silent (nil).
public protocol SSXAudio: AnyObject {
    func playTone(_ f: Double, _ d: Double, _ wave: SSXWave, _ vol: Double, _ delay: Double)
    func playSweep(_ f0: Double, _ f1: Double, _ d: Double, _ wave: SSXWave, _ vol: Double)
    func playNoise(_ d: Double, _ vol: Double)
    func playFilteredNoise(_ d: Double, _ vol: Double, _ freq: Double, _ delay: Double)
    func duckMusic(_ to: Double, _ hold: Double)
    func playFanfare()
    func playDeath()
    func startMusic(_ track: String)
    func stopMusic()
    func setMusicLevel(_ level: Double)
    func setMusicStep(_ sec: Double)
    func hasWindBed() -> Bool
    func startLoopWind(_ maxGain: Double)
    func setLoopWind(_ gain: Double, _ cutoff: Double)
    func stopLoopWind()
    func hasNoiseBed() -> Bool
    func startLoopNoise(_ maxGain: Double)
    func setLoopNoise(_ gain: Double, _ cutoff: Double)
    func stopLoopNoise()
}

/// What the player holds this frame, already folded from keys / pad / touch
/// the way index.jsx's doSim folds them (see the app's Controls for the map).
public struct SSXHeld: Equatable {
    public var steer = 0.0
    public var jump = false, boost = false, grab = false, invert = false
    public var flip = 0
    public var tuck = false, scrub = false
    /// a stick push or a canvas drag: takes the rider back from WATCH
    public var engaged = false
    public init() {}
    var input: Input { Input(steer: steer, jump: jump, boost: boost, grab: grab, invert: invert, flip: flip, tuck: tuck, scrub: scrub) }
    public var driving: Bool { steer != 0 || jump || boost || grab || invert || flip != 0 || tuck || scrub || engaged }
}

/// The menu keys onDown reads (everything else is a driving key)
public enum SSXKey { case left, right, confirm, escape, digit2, digit3, pause, watch, other }

/// What the HUD shows, refreshed by syncHud (~15 Hz, as the web throttles it)
public struct SSXHud: Equatable {
    public var score = "0", mult = "x1", multOn = false
    public var meter = 0.0, meterFull = 0.0
    public var speed = "0", rank = "P1/6", heat = "", clock = "0:00.00"
    public var pop = "", popOn = false, aPopOn = false
    public var flash = 0.0
    public var air = "A I R", airOn = false, airNamed = false
    public var count = "", countOn = false
    public var coach = "", coachOn = false
}

public struct SSXStandingRow { public let name: String; public let pts: Int; public let you: Bool; public let color: Int }
public struct SSXResult {
    public let mode: String, end: String, why: String
    public let tricks: Int, crashes: Int, place: Int
    public let score: Double
    public let earned: [String]
    public let standings: [SSXStandingRow]?
    public let heats: [Int]?
}
public struct SSXHeatEnd { public let heat: Int, place: Int; public let rows: [SSXStandingRow] }
public struct SSXWarm { public let tricks: Int, crashes: Int; public let score: Double }

// ---- progress.js: the unlock ladder ------------------------------------------
public let SSX_STARTERS: [Int] = ROSTER.enumerated().filter { $0.element.earn == nil }.map { $0.offset }
public func ssxQualifies(mode: String, end: String?, place: Int) -> [Int] {
    var out: [Int] = []
    if mode == "race" && end == "win" { out.append(1) }
    if mode == "showoff" && end == "win" { out.append(3) }
    if mode == "race" && place >= 1 && place <= 3 { out.append(5) }
    return out
}

public final class SSXStage {
    public let renderer: WebGLRenderer
    public let scene = Scene()
    public let camera = PerspectiveCamera(START_VISTA.fov, 1, 0.1, 900)
    public let lite: Bool
    /// Math.random — the parity gate pins it
    public var random: () -> Double = { Double.random(in: 0..<1) }
    public weak var audio: SSXAudio?
    /// public/models/scenery/<id>.glb and public/models/characters/<file>.glb
    let shelf: Shelf?
    let heroURL: (String) -> URL?

    // ---- the cabinet's state (index.jsx's refs and effect locals) ----
    public private(set) var g = Game(mode: "race")
    public private(set) var screen = "attract"
    public private(set) var paused = false
    public private(set) var watching = false
    public private(set) var hud = SSXHud()
    public private(set) var result: SSXResult? = nil
    public private(set) var heatEnd: SSXHeatEnd? = nil
    public private(set) var warm: SSXWarm? = nil
    public private(set) var selIdx = 0
    public private(set) var unlocked: [Int]
    /// bumps whenever an overlay (screen, result, heat-end, warm card, select) changes
    public private(set) var uiVersion = 0
    public var held = SSXHeld()
    /// persist the unlock ladder (the app writes UserDefaults)
    public var saveUnlocks: ([Int]) -> Void = { _ in }
    /// ?seed=N: pins the tour (nil = seed 0, the web's offline default)
    public var pinSeed: Int? = nil
    /// native quality beyond the web (never used by the parity gate)
    public var shadowMapSize = 1024.0

    var riderSel = 0
    public private(set) var pendingMode = "race"
    var warmupDone = false, warmShown = false
    var heatEndSig = ""
    var nowMs = 0.0, overAt = 0.0, lastHud = -1000.0

    let sun = DirectionalLight(0xffffff, 1.6)
    let hemi = HemisphereLight(0xffffff, 0x9aa2b4, 0.95)
    var world: Group? = nil
    var terrain: Mesh? = nil
    var skyObj: SkyObj? = nil
    var clouds: Clouds? = nil
    var cloudPunched = false
    var sparkles: [Mesh] = []
    var chunked: [Chunked] = []
    var decor = Decor()
    public private(set) var riders: [RiderRig] = []
    let spray: SprayField
    var sprayVel: [Float], sprayLife: [Float]

    struct Debris { let mesh: Mesh; var life: Double; var vx, vy, vz, wx, wz: Double }
    var debris: [Debris] = []

    // carved tracks: two dark grooves laid along the player's last ~5 s line
    static let GROOVE_MAX = 420
    struct Groove { let mesh: Mesh; let geo: BufferGeometry; let pos: BufferAttribute; let col: BufferAttribute }
    var grooves: [Groove] = []

    // #7846: the air trick trail
    static let TRAIL_MAX = 64, TRAIL_LIFE = 110
    static let TRAIL_TINT = [0x8fdcff, 0x6fd4ff, 0xffd76a, 0xffae32, 0xffc95e]
    struct TrailPt { var x, y, z: Double; var t: Int; var c: Int }
    var trailGeo = BufferGeometry(), trailPos: BufferAttribute, trailCol: BufferAttribute
    var trailPts: [TrailPt] = []
    var trailHead: TrailPt? = nil
    var trailFade = 0.0
    var prevSpin = 0.0, prevFlip = 0.0, prevInvert = 0.0

    // speed streaks: additive points streaming past the camera over ~90 km/h
    struct Streak { var px = 0.0, py = 0.0, z = -40.0, sp = 0.0 }
    var streakData: [Streak] = []
    var streakPts: Points? = nil
    var streakPos: BufferAttribute? = nil

    var acc = 0.0
    var shake = 0.0, camPos = Vector3()
    var camFresh = true
    var musicTrack: String? = nil, musicStepT = 0
    var swishT = 0, boostT = 0, crowdT = 0
    var pop = "", popT = 0
    var coachText = "", coachAt = 0.0
    var pipeAirSeen = false
    var gapFlash = 0.0, wasChute = false
    public var poseOverride: String? = nil
    var shownHeat = 0

    public init(renderer: WebGLRenderer, lite: Bool = false, unlocked: [Int]? = nil,
                shelfURL: ((String) -> URL?)? = nil, heroURL: @escaping (String) -> URL? = { _ in nil }) {
        self.renderer = renderer
        self.lite = lite
        self.shelf = shelfURL.map { Shelf(url: $0) }
        self.heroURL = heroURL
        var own = unlocked ?? SSX_STARTERS
        for s in SSX_STARTERS where !own.contains(s) { own.append(s) }
        self.unlocked = own.filter { $0 >= 0 && $0 < ROSTER.count }.sorted()
        spray = SprayField(lite: lite)
        sprayVel = [Float](repeating: 0, count: spray.n * 3)
        sprayLife = [Float](repeating: 0, count: spray.n)
        trailPos = BufferAttribute([Float](repeating: 0, count: SSXStage.TRAIL_MAX * 2 * 3), 3)
        trailCol = BufferAttribute([Float](repeating: 0, count: SSXStage.TRAIL_MAX * 2 * 4), 4)

        renderer.outputColorSpace = .srgb
        renderer.shadowMap.enabled = true
        renderer.canvasSamples = lite ? 1 : 4 // antialias: !LITE

        scene.add(camera)
        // #986: the sun is a real shadow caster; the ortho box rides with the pack
        sun.position.set(-80, 160, 60)
        sun.castShadow = true
        sun.shadow.mapSize = Vector2(lite ? 512 : 1024, lite ? 512 : 1024)
        sun.shadow.bias = -0.0007
        let sunBox = sun.shadow.camera
        sunBox.left = -26; sunBox.right = 26; sunBox.top = 26; sunBox.bottom = -26
        sunBox.near = 60; sunBox.far = 320
        scene.add(sun, hemi)
        scene.add(sun.target)
        scene.add(spray.pts)

        for _ in 0..<2 {
            let geo = BufferGeometry()
            let pos = BufferAttribute([Float](repeating: 0, count: SSXStage.GROOVE_MAX * 18 * 3), 3)
            let col = BufferAttribute([Float](repeating: 0, count: SSXStage.GROOVE_MAX * 18 * 4), 4)
            geo.setAttribute("position", pos); geo.setAttribute("color", col)
            geo.setDrawRange(0, 0)
            let m = MeshBasicMaterial(transparent: true, depthWrite: false)
            m.vertexColors = true
            m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2
            let mesh = Mesh(geo, m)
            mesh.frustumCulled = false
            scene.add(mesh)
            grooves.append(Groove(mesh: mesh, geo: geo, pos: pos, col: col))
        }
        do {
            trailGeo.setAttribute("position", trailPos); trailGeo.setAttribute("color", trailCol)
            var idx: [UInt32] = []
            for i in 0..<(SSXStage.TRAIL_MAX - 1) {
                let a = UInt32(i * 2)
                idx += [a, a + 1, a + 2, a + 1, a + 3, a + 2]
            }
            trailGeo.setIndex(idx)
            trailGeo.setDrawRange(0, 0)
            let m = MeshBasicMaterial(transparent: true, depthWrite: false)
            m.vertexColors = true; m.side = .double; m.fog = false
            let mesh = Mesh(trailGeo, m)
            mesh.frustumCulled = false
            scene.add(mesh)
        }
        if !lite { makeStreaks() }
        setCourseVisuals()
        shownHeat = g.heat
    }

    /// camera.aspect + the renderer's buffer follow the view (index.jsx resize)
    public func resize(_ w: Int, _ h: Int) {
        guard w > 0, h > 0 else { return }
        renderer.setSize(w, h)
        camera.aspect = Double(w) / Double(h)
        camera.updateProjectionMatrix()
    }

    func spawnStreak(_ d: inout Streak, _ far: Bool) {
        let z = -(6 + random() * 36)
        let halfH = -z * tan((66 * Double.pi) / 360)
        let halfW = halfH * (camera.aspect != 0 ? camera.aspect : 1.6)
        let band = random()
        if band < 0.42 { d.px = (0.55 + 0.45 * random()) * halfW * (random() < 0.5 ? -1 : 1); d.py = (random() - 0.5) * halfH * 0.7 }
        else if band < 0.62 { d.py = (0.6 + 0.4 * random()) * halfH * (random() < 0.5 ? -1 : 1); d.px = (random() - 0.5) * halfW * 0.7 }
        else { d.px = (0.4 + 0.6 * random()) * halfW * (random() < 0.5 ? -1 : 1); d.py = (random() - 0.5) * halfH }
        d.z = far ? z : -(34 + random() * 12)
    }
    func makeStreaks() {
        let n = 56
        var pos = [Float](repeating: 0, count: n * 3)
        for i in 0..<n {
            var d = Streak(sp: 8 + random() * 14)
            spawnStreak(&d, true)
            streakData.append(d)
            pos[i * 3] = Float(d.px); pos[i * 3 + 1] = Float(d.py); pos[i * 3 + 2] = Float(d.z)
        }
        let geo = BufferGeometry()
        let attr = BufferAttribute(pos, 3)
        geo.setAttribute("position", attr)
        let m = PointsMaterial()
        m.size = 0.5; m.map = makeSpriteTexture(190, 235, 255); m.transparent = true; m.depthWrite = false
        m.blending = .additive; m.opacity = 0
        let pts = Points(geo, m)
        pts.frustumCulled = false
        camera.add(pts)
        streakPts = pts; streakPos = attr
    }

    // #844 wipeout debris: the board flies off the rider on every crash
    func spawnDebris(_ r: Rider) {
        if debris.count >= 8 { let d0 = debris.removeFirst(); scene.remove(d0.mesh) }
        let rp = slopePos(g.course, r.s, r.x)
        let mesh = makeBoard(RIDER_COLORS[r.id], r.id, r.id)
        mesh.traverse { if $0 is Mesh { $0.castShadow = true } }
        mesh.position.set(rp.x, rp.y + 0.45, rp.z)
        mesh.rotation = Euler(random() * 3, random() * 3, random() * 3)
        scene.add(mesh)
        debris.append(Debris(mesh: mesh, life: 1.15,
                             vx: (random() - 0.5) * 5.5, vy: 3.5 + random() * 3.2, vz: (random() - 0.5) * 5.5,
                             wx: 7 + random() * 9, wz: 5 + random() * 7))
    }
    func clearDebris() { for d in debris { scene.remove(d.mesh) }; debris.removeAll() }

    func setCourseVisuals() {
        clearDebris()
        if let w = world { scene.remove(w) }
        let course = g.course
        let T = themeOf(course)
        scene.background = Color(T.sky)
        scene.fogExp2 = FogExp2(Color(T.fog), T.fogD)
        sun.color.setHex(T.sun)
        hemi.color.setHex(T.hemiSky)
        sun.shadow.mapSize = Vector2(lite ? 512 : shadowMapSize, lite ? 512 : shadowMapSize)
        let world = Group()
        let grid = TerrainGrid(course)
        let terrainMesh = buildTerrain(grid)
        // #986: the snow receives; props and rails cast and receive
        terrainMesh.receiveShadow = true
        world.add(terrainMesh)
        sparkles = lite ? [] : [0, 1].map { buildSparkles(grid, terrainMesh.geometry, $0) }
        for sp in sparkles { world.add(sp) }
        let rails = buildRails(course)
        world.add(rails.group)
        // attachShelf runs with the build (the web swaps the primitives out when the GLBs land)
        let plan = sceneryPlan(course)
        decor = Decor()
        let shelfProps = Chunked()
        var loaded = Set<String>()
        if let sh = shelf { loaded = attachShelf(course, plan: plan, shelf: sh, into: shelfProps, decor: decor) }
        let scenery = buildScenery(course, plan: plan, loaded: loaded)
        world.add(scenery.group)
        chunked = [rails, scenery, shelfProps]
        if !lite {
            let jags = buildRimJags(course, rimJagPlan(course) { surfaceInfo(course, $0, $1) })
            world.add(jags.group)
            chunked.append(jags)
        }
        let sky = buildSky(course)
        skyObj = sky
        world.add(sky.group)
        // #1621: the summit cloud sea — the board starts above it and breaks through in the drop
        let cl = buildClouds(course)
        clouds = cl
        world.add(cl.group)
        cloudPunched = false
        world.add(shelfProps.group)
        world.traverse { o in
            guard let m = o as? Mesh, m !== terrainMesh else { return }
            if m.material.side != .back || !loaded.isEmpty { m.castShadow = true; m.receiveShadow = true }
        }
        scene.add(world)
        self.world = world
        terrain = terrainMesh
        camFresh = true
        for m in riders { scene.remove(m.root) }
        riders = g.riders.map { r in
            let rig = makeHeroRider(RIDER_COLORS[r.id], r.id < RIDER_MODELS.count ? RIDER_MODELS[r.id] : "rogue", r.id, heroURL: heroURL)
            rig.root.traverse { if $0 is Mesh { $0.castShadow = true } }
            scene.add(rig.root)
            return rig
        }
    }

    func putSpray(_ x: Double, _ y: Double, _ z: Double, _ vx: Double, _ vy: Double, _ vz: Double) {
        let i = spray.head
        spray.head = (spray.head + 1) % spray.n
        spray.attr.array[i * 3] = Float(x); spray.attr.array[i * 3 + 1] = Float(y); spray.attr.array[i * 3 + 2] = Float(z)
        sprayVel[i * 3] = Float(vx); sprayVel[i * 3 + 1] = Float(vy); sprayVel[i * 3 + 2] = Float(vz)
        sprayLife[i] = 1
    }

    // #7825: the stands answer back
    func crowdRoar(_ who: Int, _ dur: Double, _ vol: Double, _ delay: Double = 0) {
        guard decor.attached, decor.standS.isFinite else { return }
        let rr = who >= 0 && who < g.riders.count ? g.riders[who] : g.riders[0]
        let hype = crowdHype(rr.s, decor.standS)
        if hype <= 0.05 { return }
        let v = vol * (0.3 + hype * 0.7)
        audio?.playFilteredNoise(dur, v, 340 + hype * 300, delay)
        audio?.playFilteredNoise(dur * 0.65, v * 0.45, 1050 + hype * 650, delay + 0.05)
    }

    func sfx(_ evs: [Event]) {
        func rider(_ who: Int) -> Rider { who >= 0 && who < g.riders.count ? g.riders[who] : g.riders[0] }
        for e in evs {
            let mine = e.who == 0 || e.who == -1
            if e.type == "count" { audio?.playTone(660, 0.1, .square, 0.1, 0) }
            if e.type == "go" { audio?.playSweep(440, 880, 0.4, .square, 0.12) }
            // #8002 item 5: the instructor's card — a soft two-note call
            if e.type == "coach" {
                coachText = e.text; coachAt = nowMs
                audio?.playTone(784, 0.07, .sine, 0.05, 0)
                audio?.playTone(1046, 0.09, .sine, 0.045, 0.09)
            }
            if e.type == "jump" && mine {
                if e.small { audio?.playSweep(300, 700, 0.18, .triangle, 0.05) }
                else {
                    audio?.playSweep(140, 420 + min(260, e.power * 24), 0.24, .triangle, 0.07 + min(0.05, e.power * 0.004))
                    audio?.playSweep(950, 300, 0.4, .sine, 0.045)
                }
                // #7846: an OVER launch ignites — a gold sweep and a powder ring off the lip
                let jr = rider(e.who)
                if jr.over {
                    audio?.playSweep(220, 990, 0.32, .sawtooth, 0.07)
                    audio?.playTone(1320, 0.12, .square, 0.045, 0.06)
                    let rp = slopePos(g.course, jr.s, jr.x)
                    for k in 0..<16 {
                        let a = (Double(k) / 16) * .pi * 2
                        putSpray(rp.x + cos(a) * 0.9, rp.y + 0.25, rp.z + sin(a) * 0.9, cos(a) * 3.4, 1.1 + random() * 1.2, sin(a) * 3.4)
                    }
                }
                // #7846: a pipe lip gets its own cue and the view remembers it
                if e.pipe {
                    audio?.playSweep(150, 560, 0.3, .triangle, 0.075)
                    audio?.playTone(1560, 0.09, .square, 0.038, 0.12)
                    pipeAirSeen = true
                    shake = max(shake, 0.22)
                }
            }
            if e.type == "land" && mine {
                let rr = rider(e.who)
                let snd = landingSound(slopeAt(g.course, rr.s, rr.x), rr.v)
                audio?.playNoise(snd.dur, snd.vol)
                if let sw = snd.swish { audio?.playSweep(sw.0, sw.1, 0.06, .triangle, 0.045) }
                let f = 520 + min(900, e.pts * 0.4)
                // #7846 round-5: the trick callout gains a rhythm with the chain
                let fig: [Double] = e.mult >= 4 ? [1, 1.25, 1.5, 2] : e.mult == 3 ? [1, 1.25, 1.5] : e.mult == 2 ? [1, 1.25] : [1]
                for (k, r) in fig.enumerated() { audio?.playTone(f * r, 0.08, .square, 0.075 - Double(k) * 0.008, Double(k) * 0.07) }
                if e.bigAir {
                    shake = max(shake, 0.35); audio?.playTone(58, 0.22, .sine, 0.14, 0); audio?.duckMusic(0.4, 0.4)
                    crowdRoar(e.who, 0.8, 0.035 + min(0.045, e.pts * 0.00003))
                } else if e.impact > 0.25 { audio?.playTone(74, 0.16, .sine, min(0.12, 0.04 + e.impact * 0.1), 0) }
                // #791: the landing throws a powder burst sized by impact
                if e.impact > 0.25 {
                    let rp = slopePos(g.course, rr.s, rr.x)
                    let nb = 4 + Int(jsRound(e.impact * 10))
                    for _ in 0..<nb {
                        let fan = (random() - 0.5) * (0.8 + e.impact * 1.4)
                        putSpray(rp.x + cos(rp.th) * fan, rp.y + 0.12, rp.z - sin(rp.th) * fan,
                                 cos(rp.th) * fan * 2 + (random() - 0.5) * 2,
                                 1.8 + e.impact * 3.5 + random() * 1.6,
                                 sin(rp.th) * fan * 2 + (random() - 0.5) * 2)
                    }
                }
                if e.over { audio?.playSweep(600, 1400, 0.3, .sawtooth, 0.09); crowdRoar(e.who, 1.1, 0.07) }
                if e.revert { audio?.playSweep(500, 1050, 0.14, .square, 0.055) }
            }
            if e.type == "crash" && mine {
                audio?.playNoise(0.3, 0.14)
                audio?.playFilteredNoise(0.55, 0.16, 260, 0)
                audio?.duckMusic(0.2, 0.7)
                crowdRoar(e.who, 0.45, 0.024)
                shake = 0.7
                if e.what == "gap" {
                    // #911: the crevasse callout — a low rumble and a white flash
                    audio?.playSweep(72, 26, 0.6, .sine, 0.2)
                    gapFlash = 1
                }
            }
            // #844: a wipeout is a scene — a wide snow blast and the board torn off
            if e.type == "crash" {
                let rr = rider(e.who)
                let rp = slopePos(g.course, rr.s, rr.x)
                let nb = 14 + Int(jsRound(min(10, rr.v)))
                for _ in 0..<nb {
                    let fan = (random() - 0.5) * 2.6
                    let up = 2.2 + random() * 3.6
                    putSpray(rp.x + cos(rp.th) * fan, rp.y + 0.18, rp.z - sin(rp.th) * fan,
                             cos(rp.th) * fan * 2.6 + (random() - 0.5) * 3, up,
                             -sin(rp.th) * fan * 2.6 + (random() - 0.5) * 2.5)
                }
                spawnDebris(rr)
            }
            if e.type == "crash" && !mine { crowdRoar(e.who, 0.5, 0.024) }
            // #791 line-bobble: a rival clipping a line throws a rock-dust burst
            if e.type == "bobble" {
                let rr = rider(e.who)
                let rp = slopePos(g.course, rr.s, rr.x)
                for _ in 0..<6 {
                    let fan = (random() - 0.5) * 1.6
                    putSpray(rp.x + cos(rp.th) * fan, rp.y + 0.14, rp.z - sin(rp.th) * fan,
                             cos(rp.th) * fan * 2.4 + (random() - 0.5) * 2, 1.6 + random() * 1.8,
                             sin(rp.th) * fan * 2.4 + (random() - 0.5) * 2)
                }
                audio?.playFilteredNoise(0.22, 0.07, 220, 0)
            }
            if e.type == "up" && mine { audio?.playTone(330, 0.08, .square, 0.05, 0) }
            if e.type == "boost" && mine { audio?.playSweep(80, 190, 0.22, .sawtooth, 0.09) }
            if e.type == "grind" && mine { audio?.playTone(1100, 0.08, .square, 0.05, 0) }
            if e.type == "grindstart" && mine { audio?.playSweep(900, 1500, 0.15, .square, 0.05) }
            if e.type == "rockbounce" && mine {
                audio?.playSweep(180, 520, 0.16, .square, 0.1)
                pop = "\(e.name.isEmpty ? "ROCK BOUNCE" : e.name) +\(jsNum(e.pts))"; popT = 110
            }
            // #3901 manuals
            if e.type == "manualstart" && mine { audio?.playTone(196, 0.07, .triangle, 0.07, 0) }
            if e.type == "manual" && mine {
                audio?.playSweep(300, 150, 0.14, .triangle, 0.07)
                if e.pts > 0 { pop = "MANUAL \(jsToFixed(e.secs, 1))s +\(jsNum(e.pts))"; popT = 110 }
            }
            if e.type == "finish" && mine {
                if e.place == 1 { audio?.playFanfare(); crowdRoar(0, 1.5, 0.1); crowdRoar(0, 1.8, 0.08, 0.45) }
                else {
                    // #7846 round-5: the finish-line stinger
                    audio?.duckMusic(0.25, 1.0)
                    audio?.playTone(392, 0.14, .square, 0.07, 0)
                    audio?.playTone(494, 0.14, .square, 0.07, 0.1)
                    audio?.playTone(587, 0.24, .square, 0.08, 0.2)
                    crowdRoar(0, 1.2, 0.07)
                }
            }
            if e.type == "win" { audio?.playFanfare(); crowdRoar(0, 2.2, 0.1) }
            if e.type == "lose" || e.type == "time" { audio?.playDeath() }
            if e.type == "land" && mine && pipeAirSeen && e.pts > 0 {
                // #7846: the pipe air lands — two coping pings and the pop names the air
                pipeAirSeen = false
                audio?.playTone(1240, 0.09, .square, 0.05, 0)
                audio?.playTone(1660, 0.12, .square, 0.04, 0.07)
                crowdRoar(e.who, 0.5, 0.028)
                pop = "PIPE AIR · \(e.name) +\(jsNum(e.pts))"
                popT = 130
            }
            else if e.type == "land" && mine && e.pts > 800 { pop = "\(e.name) +\(jsNum(e.pts))"; popT = 140 }
            else if e.type == "land" && mine && e.pts > 0 { pop = "\(e.name) +\(jsNum(e.pts))"; popT = 110 }
            if e.type == "crash" && mine { pipeAirSeen = false; pop = e.what == "gap" ? "CREVASS!" : "BAIL!"; popT = e.what == "gap" ? 110 : 90 }
            if e.type == "heat" { pipeAirSeen = false; audio?.playTone(520, 0.12, .square, 0.08, 0) }
        }
    }

    func rows() -> [SSXStandingRow] {
        g.riders.map { SSXStandingRow(name: $0.name, pts: g.standings[$0.id], you: $0.isP, color: $0.color) }.sorted { $0.pts > $1.pts }
    }

    func doSim() {
        let p = g.riders[0]
        let inp: Input
        if screen == "attract" { inp = decide(g, p, hot: true) }
        else if watching && held.driving {
            // #1624 takeover: a stick push, a key or a drag — the rider is yours
            watching = false; uiVersion += 1
            watchBlip(false)
            inp = decide(g, p)
        }
        else if watching { inp = decide(g, p) } // #1624 the cold witness line, live
        else { inp = held.input }
        step(g, inp)
        let evs = g.events
        g.events.removeAll()
        sfx(evs)
        if g.heat != shownHeat { shownHeat = g.heat; setCourseVisuals(); wasChute = false }
        // #8002 item 5: the WARMUP COMPLETE card rides the warmEnd beat
        if screen == "play" && g.mode == "warmup" && g.phase == "warmEnd" && !warmShown {
            warmShown = true
            warm = SSXWarm(tricks: g.riders[0].tricksLanded, crashes: g.riders[0].crashes, score: g.riders[0].score)
            uiVersion += 1
        }
        // #7588: the heat-end interlude — the field rides out while the standings breathe
        if screen == "play" {
            if g.phase == "heatEnd" && g.end == nil {
                let sig = g.standings.map(String.init).joined(separator: ",")
                if sig != heatEndSig {
                    heatEndSig = sig
                    heatEnd = SSXHeatEnd(heat: g.heat, place: g.lastHeatPlace, rows: rows())
                    uiVersion += 1
                }
            } else if heatEndSig != "" {
                heatEndSig = ""
                heatEnd = nil; uiVersion += 1
            }
        }
        // #8002 item 5: the warmup chains the session's first race off the practice line
        if g.end == "warm" && g.mode == "warmup" && screen == "play" {
            warmupDone = true
            startPlay("race")
        }
        if let end = g.end, screen == "play" {
            let p = g.riders[0]
            let solo = g.mode == "showoff" || g.mode == "freeride"
            let heatsRow: [Int]? = solo ? nil : g.heatPlaces.compactMap { $0 }.filter { $0 != 0 }
            // #8002 item 4 stage 2 — the earned-rider law reads the run's book
            let fresh = ssxQualifies(mode: g.mode, end: end, place: g.place).filter { !unlocked.contains($0) }
            if !fresh.isEmpty {
                unlocked = (unlocked + fresh).sorted()
                saveUnlocks(unlocked)
                audio?.playSweep(392, 784, 0.3, .square, 0.06)
            }
            result = SSXResult(mode: g.mode, end: end, why: g.why, tricks: g.totTricks, crashes: g.totCrashes,
                               place: (heatsRow?.isEmpty == false) ? heatsRow!.min()! : p.place,
                               score: p.score, earned: fresh.map { ROSTER[$0].name },
                               standings: solo ? nil : rows(), heats: heatsRow)
            overAt = nowMs
            setMode("over")
        }
        if g.end != nil && screen == "attract" { g = Game(mode: "race") }
    }

    func setMode(_ m: String) { screen = m; uiVersion += 1 }
    func watchBlip(_ on: Bool) {
        if on { audio?.playTone(660, 0.07, .square, 0.06, 0); audio?.playTone(990, 0.1, .square, 0.06, 0.07) }
        else { audio?.playTone(880, 0.07, .square, 0.06, 0); audio?.playTone(440, 0.12, .square, 0.06, 0.07) }
    }

    func placeRider(_ rig: RiderRig, _ r: Rider) {
        let p = slopePos(g.course, r.s, r.x)
        rig.root.position.set(p.x, r.air ? r.y : terrainY(g.course, r.s, r.x), p.z)
        rig.yaw.rotation.y = p.th - .pi / 2 + (r.spin * .pi) / 180
        poseRider(rig, r, g.tick, poseOverride)
    }

    /// One display frame: `ft` ms since the last one (the web's rAF delta).
    /// Runs the sim at its fixed 60 Hz, then syncs the scene to it.
    public func frame(_ ftIn: Double) {
        let ft = min(ftIn, 250)
        nowMs += ftIn
        if !paused {
            acc += ft
            var guardN = 0
            while acc >= 1000.0 / 60 && guardN < 12 { doSim(); acc -= 1000.0 / 60; guardN += 1 }
            if guardN >= 12 { acc = 0 }
        }
        sync(ft)
    }

    /// The scene half of index.jsx's frame(): everything after the sim steps.
    func sync(_ ft: Double) {
        let p = g.riders[0]
        let course = g.course
        let pp = slopePos(course, p.s, p.x)
        let fwdX = sin(pp.th), fwdZ = cos(pp.th)
        let tick = Double(g.tick)
        // #780: the countdown is a SUMMIT VISTA; at GO the chase goal takes over
        let counting = g.phase == "count"
        var goal: Vector3
        if counting {
            let pan = sin(tick * 0.008) * START_VISTA.drift
            goal = Vector3(pp.x - sin(pp.th + pan) * START_VISTA.back, pp.y + START_VISTA.up, pp.z - cos(pp.th + pan) * START_VISTA.back)
        } else {
            let back = 9.5, up = 4.1 + p.v * 0.028
            goal = Vector3(pp.x - fwdX * back, (p.air ? p.y : pp.y) + up, pp.z - fwdZ * back)
        }
        if shake > 0 && !counting {
            goal.x += sin(tick * 3.7) * shake
            goal.y += cos(tick * 4.9) * shake
        }
        shake = max(0, shake - 0.03)
        camPos.lerp(goal, camFresh ? 1 : counting ? 0.06 : 0.18)
        camFresh = false
        camera.position = camPos
        if counting { camera.lookAt(pp.x + fwdX * START_VISTA.look, pp.y - START_VISTA.drop, pp.z + fwdZ * START_VISTA.look) }
        else { camera.lookAt(pp.x + fwdX * 16, (p.air ? p.y : pp.y) + 1.2, pp.z + fwdZ * 16) }
        if let sky = skyObj {
            sky.group.position.set(camPos.x, camPos.y - 60, camPos.z)
            let sd = SUN[sky.theme] ?? SUN["day"]!
            let az = pp.th + sd.az, rad = cos(sd.el) * 680
            sky.sun.position.set(sin(az) * rad, sin(sd.el) * 680, cos(az) * rad)
            sky.sun.lookAt(camPos.x, camPos.y, camPos.z)
        }
        for (i, sp) in sparkles.enumerated() {
            let P = SPARKLE_PULSE[i]
            sp.material.opacity = P.base + P.amp * sin(tick * P.rate + P.phase) + P.slow * sin(tick * P.slowRate + P.phase * 1.7)
        }
        let fov = counting ? START_VISTA.fov : 66 + min(16, max(0, (p.v - 12) * 0.55)) + (p.boost ? 8 : 0)
        if abs(camera.fov - fov) > 0.05 { camera.fov += (fov - camera.fov) * 0.12; camera.updateProjectionMatrix() }

        for (i, r) in g.riders.enumerated() where i < riders.count { riders[i].root.visible = true; placeRider(riders[i], r) }
        // #986: the shadow box rides with the leader each frame
        sun.target.position.set(pp.x, pp.y, pp.z)
        sun.position.set(pp.x - 80, pp.y + 160, pp.z + 60)
        // MiniThree draws every visible object: hide the prop chunks behind the pack and past the far plane
        for c in chunked { c.show(p.s - 160, p.s + 1100) }

        syncTrail(p, pp)

        // snow spray: carving, landings, boost — powder density scales with speed
        let steer = p.press
        if !paused {
            // #1621: the board punches through the cloud sea in the drop — once per heat
            if let cl = clouds, !cloudPunched, !counting {
                let by = p.air ? p.y : pp.y
                if by < cl.layerY {
                    cloudPunched = true
                    for _ in 0..<26 {
                        let a = random() * .pi * 2
                        putSpray(pp.x + cos(a) * 3, pp.y + 1 + random() * 2, pp.z + sin(a) * 3, cos(a) * 2, 1.5 + random() * 2, sin(a) * 2)
                    }
                    audio?.playNoise(0.5, 0.12)
                    audio?.playSweep(180, 60, 0.5, .sine, 0.07)
                }
            }
            if !p.air && p.v > 8 && (abs(steer) > 0.2 || screen == "attract") {
                let n = 1 + min(4, Int(((p.v - 8) / 5).rounded(.down)))
                for _ in 0..<n {
                    let fan = (random() - 0.5) * (0.4 + p.v * 0.06)
                    putSpray(pp.x - fwdX * 0.8 + cos(pp.th) * fan, pp.y + 0.15, pp.z - fwdZ * 0.8 - sin(pp.th) * fan,
                             -fwdX * (1.5 + random() * 2) - cos(pp.th) * steer * 2,
                             1.5 + random() * 1.5 + p.v * 0.05,
                             -fwdZ * (1.5 + random() * 2) + sin(pp.th) * steer * 2)
                }
            }
            if p.boost {
                for _ in 0..<3 {
                    let fan = (random() - 0.5) * 0.8
                    putSpray(pp.x - fwdX * 1.2 + cos(pp.th) * fan, pp.y + 0.2, pp.z - fwdZ * 1.2 - sin(pp.th) * fan,
                             -fwdX * (4 + random() * 2.5), 0.6, -fwdZ * (4 + random() * 2.5))
                }
            }
            // #685: the CPU field cuts snow too
            for ri in 1..<g.riders.count {
                let r = g.riders[ri]
                let n = cpuSprayCount(r)
                if n == 0 { continue }
                let rp = slopePos(course, r.s, r.x)
                let rX = sin(rp.th), rZ = cos(rp.th)
                for _ in 0..<n {
                    let fan = (random() - 0.5) * (0.3 + r.v * 0.05)
                    putSpray(rp.x - rX * 0.8 + cos(rp.th) * fan, rp.y + 0.15, rp.z - rZ * 0.8 - sin(rp.th) * fan,
                             -rX * (1.5 + random() * 2) - cos(rp.th) * r.steerSm * 1.6,
                             1.4 + random() * 1.4 + r.v * 0.04,
                             -rZ * (1.5 + random() * 2) + sin(rp.th) * r.steerSm * 1.6)
                }
            }
            let dt = ft / 1000
            let fdt = Float(dt)
            for i in 0..<spray.n {
                if sprayLife[i] <= 0 { continue }
                sprayLife[i] -= fdt * 1.6
                spray.attr.array[i * 3] += sprayVel[i * 3] * fdt
                spray.attr.array[i * 3 + 1] += sprayVel[i * 3 + 1] * fdt
                spray.attr.array[i * 3 + 2] += sprayVel[i * 3 + 2] * fdt
                sprayVel[i * 3 + 1] -= 6 * fdt
                if sprayLife[i] <= 0 { spray.attr.array[i * 3 + 1] = -9999 }
            }
            spray.attr.needsUpdate()
            // #844: debris boards tumble away from the wipeout site
            var i = debris.count - 1
            while i >= 0 {
                debris[i].life -= dt
                debris[i].vy -= 9.8 * dt
                let d = debris[i]
                d.mesh.position.x += d.vx * dt
                d.mesh.position.y += d.vy * dt
                d.mesh.position.z += d.vz * dt
                var e = d.mesh.rotation
                e.x += d.wx * dt; e.z += d.wz * dt
                d.mesh.rotation = e
                if d.life <= 0 { scene.remove(d.mesh); debris.remove(at: i) }
                i -= 1
            }
        }

        // #7846 round-5: the wind and carve loop beds ride speed and edge
        let wantBeds = screen == "play" && !paused && g.phase == "run"
        if let au = audio {
            if wantBeds {
                if !au.hasWindBed() { au.startLoopWind(0.05) }
                if !au.hasNoiseBed() { au.startLoopNoise(0.05) }
                if p.v > 1 {
                    let vN = min(1, max(0, (p.v - 6) / 22))
                    if p.air { au.setLoopWind(0.012 + vN * 0.038, 700 + vN * 900) }
                    else { au.setLoopWind(vN * 0.032, 380 + vN * 520) }
                    let edge = abs(steer)
                    let carveG = p.air ? 0 : min(0.045, p.v > 4 ? (0.008 + vN * 0.03) * (0.35 + edge * 0.65) : 0)
                    au.setLoopNoise(carveG, 500 + edge * 900 + vN * 700)
                }
                if !p.air {
                    if p.v > 8 && abs(steer) > 0.45 {
                        swishT = (swishT + 1) % 5
                        if swishT == 0 {
                            let cv = carveVoice(slopeAt(course, p.s, p.x), p.v, abs(steer))
                            au.playFilteredNoise(cv.dur, cv.vol, cv.cutoff, 0)
                        }
                    }
                    if p.boost {
                        boostT = (boostT + 1) % 8
                        if boostT == 0 {
                            let hum = p.boostHum
                            au.playSweep(150 + hum * 300, 260 + hum * 520, 0.16, .sawtooth, 0.026 + hum * 0.012)
                        }
                    }
                }
            } else { au.stopLoopWind(); au.stopLoopNoise() }
            // #7825 crowd murmur: the grandstands are audible as the line comes into view
            if wantBeds && decor.attached && decor.standS.isFinite {
                let hype = crowdHype(p.s, decor.standS)
                if hype > 0.06 {
                    crowdT = (crowdT + 1) % 10
                    if crowdT == 0 {
                        au.playFilteredNoise(0.34, 0.012 + hype * 0.034, 250 + hype * 240, 0)
                        if hype > 0.5 { au.playFilteredNoise(0.22, 0.005 + hype * 0.016, 950 + hype * 500, 0.05) }
                    }
                }
            }
        }

        syncGrooves(p)

        // speed streaks past the screen edges
        if let pts = streakPts, let attr = streakPos {
            let kmh = p.v * 3.6
            let inCh = !p.air && expressAt(course, p.s, p.x) > 1
            let k = speedStreakK(kmh, p.boost, inCh)
            let target = p.air || screen != "play" ? 0 : min(0.8, k * 0.85)
            pts.material.opacity += (target - pts.material.opacity) * 0.22
            if target > 0.02 {
                let dtS = ft / 1000
                for i in 0..<streakData.count {
                    streakData[i].z += (p.v * 1.6 + streakData[i].sp) * dtS
                    if streakData[i].z > -4 {
                        spawnStreak(&streakData[i], false)
                        attr.array[i * 3] = Float(streakData[i].px); attr.array[i * 3 + 1] = Float(streakData[i].py)
                    }
                    attr.array[i * 3 + 2] = Float(streakData[i].z)
                }
                attr.needsUpdate()
            }
        }

        // #780/#791 score: one big-beat bed per mountain theme; the grid lifts with your speed
        let wantBed = !paused && g.end == nil && g.phase == "run" && (screen == "play" || screen == "attract")
        if let au = audio {
            if wantBed {
                if let track = MUSIC_TRACKS[course.theme] {
                    if musicTrack != track { au.startMusic(track); musicTrack = track }
                    au.setMusicLevel(screen == "attract" ? 0.45 : 1)
                    musicStepT = (musicStepT + 1) % 24
                    if musicStepT == 0 { au.setMusicStep(MUSIC_STEP[track]! * max(0.86, 1 - 0.14 * max(0, p.v - 12) / 26)) }
                }
            } else if musicTrack != nil { au.stopMusic(); musicTrack = nil }
        }

        if popT > 0 { popT -= 1 }
        if gapFlash > 0 { gapFlash = max(0, gapFlash - ft / 450) }
        // #911: the express boost kicks the moment you drop into the trough
        let inChute = !p.air && expressAt(course, p.s, p.x) > 1
        if inChute && !wasChute {
            audio?.playTone(980, 0.07, .square, 0.06, 0)
            if popT <= 0 { pop = "EXPRESS"; popT = 70 }
        }
        wasChute = inChute
        // #791 slice 11: flags ride the wind, the finish grandstands hop
        if decor.attached { decor.animate(tick, crowdHype(p.s, decor.standS)) }
        syncHud()
    }

    func syncTrail(_ p: Rider, _ pp: (x: Double, z: Double, y: Double, th: Double)) {
        // #7846: airborne AND actively turning, flipping or grabbing writes one ribbon point per sim tick
        let dSpin = abs(p.spin - prevSpin), dFlip = abs(p.flip - prevFlip), dInv = abs(p.invert - prevInvert)
        prevSpin = p.spin; prevFlip = p.flip; prevInvert = p.invert
        let tricking = p.air && (dSpin > 0.4 || dFlip > 0.4 || dInv > 0.4 || p.grab > 0)
        if tricking {
            let hx = pp.x, hy = (p.air ? p.y : pp.y) - 0.22, hz = pp.z
            let lt = trailHead.flatMap { g.tick - $0.t <= 3 ? $0 : nil }
            let elapsed = lt.map { max(1, g.tick - $0.t) } ?? 1
            let c = p.over ? 4 : min(3, p.chain)
            if elapsed >= 1 {
                for j in 1...elapsed {
                    let f = Double(j) / Double(elapsed)
                    if let l = lt { trailPts.append(TrailPt(x: l.x + (hx - l.x) * f, y: l.y + (hy - l.y) * f, z: l.z + (hz - l.z) * f, t: l.t + j, c: c)) }
                    else { trailPts.append(TrailPt(x: hx, y: hy, z: hz, t: g.tick, c: c)) }
                }
            }
            trailHead = TrailPt(x: hx, y: hy, z: hz, t: g.tick, c: c)
            trailFade = 1
            if trailPts.count > SSXStage.TRAIL_MAX { trailPts.removeFirst() }
        } else {
            trailHead = nil
            if trailFade > 0 { trailFade = max(0, trailFade - 0.045) }
        }
        while let f = trailPts.first, g.tick - f.t > SSXStage.TRAIL_LIFE { trailPts.removeFirst() }
        // the web can hold TRAIL_MAX + elapsed - 1 points for a frame; the buffers hold TRAIL_MAX
        let n = min(trailPts.count, SSXStage.TRAIL_MAX)
        if n >= 2 && trailFade > 0.02 {
            let e = camera.matrixWorld.elements
            let rx = e[0], ry = e[1], rz = e[2]
            let fx = -e[8], fy = -e[9], fz = -e[10]
            let cx = e[12], cy = e[13], cz = e[14]
            var i0 = 0
            while i0 < n - 1 && (trailPts[i0].x - cx) * fx + (trailPts[i0].y - cy) * fy + (trailPts[i0].z - cz) * fz < 2.5 { i0 += 1 }
            let span = n - 1 - i0
            for i in i0..<n {
                let pt = trailPts[i]
                let k = span != 0 ? Double(i - i0) / Double(span) : 1 // 0 tail → 1 head
                let w = 0.14 + 0.5 * k
                let vz = (pt.x - cx) * fx + (pt.y - cy) * fy + (pt.z - cz) * fz
                let vis = min(1, max(0, (vz - 2.5) / 8))
                let al = (0.35 + 0.65 * k) * (1 - Double(g.tick - pt.t) / Double(SSXStage.TRAIL_LIFE)) * trailFade * (0.3 + 0.7 * vis * vis)
                let tint = SSXStage.TRAIL_TINT[min(pt.c, 4)]
                let cr = Float((tint >> 16) & 255) / 255, cg = Float((tint >> 8) & 255) / 255, cb = Float(tint & 255) / 255
                for v in 0..<2 {
                    let o = (i * 2 + v) * 3, oc = (i * 2 + v) * 4
                    let s = v != 0 ? w : -w
                    trailPos.array[o] = Float(pt.x + rx * s); trailPos.array[o + 1] = Float(pt.y + ry * s); trailPos.array[o + 2] = Float(pt.z + rz * s)
                    trailCol.array[oc] = cr; trailCol.array[oc + 1] = cg; trailCol.array[oc + 2] = cb; trailCol.array[oc + 3] = Float(al)
                }
            }
            trailGeo.setDrawRange(0, span * 6)
            trailPos.needsUpdate(); trailCol.needsUpdate()
        } else { trailGeo.setDrawRange(0, 0) }
    }

    func syncGrooves(_ p: Rider) {
        // carved grooves under the board, fading with age
        let cv = p.carves
        let course = g.course
        let maxV = SSXStage.GROOVE_MAX * 18
        for (side, gr) in grooves.enumerated() {
            let off = (side == 0 ? -1.0 : 1.0) * 0.094
            var v = 0
            if cv.count > 1 {
                for i in 0..<(cv.count - 1) {
                    let a = cv[i], b = cv[i + 1]
                    let aa = 1 - Double(g.tick - a.t) / Double(CARVE_FADE)
                    let ab = 1 - Double(g.tick - b.t) / Double(CARVE_FADE)
                    if aa <= 0 || ab <= 0 { continue }
                    let al = aa * aa * GROOVE.alpha, be = ab * ab * GROOVE.alpha
                    let lipAl = aa * aa * GROOVE.lipAlpha, lipBe = ab * ab * GROOVE.lipAlpha
                    let strips: [(dOff: Double, c: [Float], a0: Double, a1: Double)] = [
                        (-0.035, GROOVE.lipColor, lipAl, lipBe), (0, GROOVE.color, al, be), (0.035, GROOVE.lipColor, lipAl, lipBe),
                    ]
                    for st in strips {
                        if v + 6 > maxV { break }
                        let half = st.dOff == 0 ? 0.02 : 0.018
                        let a1 = slopePos(course, a.s, a.x + off + st.dOff - half)
                        let a2 = slopePos(course, a.s, a.x + off + st.dOff + half)
                        let b1 = slopePos(course, b.s, b.x + off + st.dOff - half)
                        let b2 = slopePos(course, b.s, b.x + off + st.dOff + half)
                        let quad = [a1, a2, b2, a1, b2, b1]
                        let alph = [st.a0, st.a0, st.a1, st.a0, st.a1, st.a1]
                        for k in 0..<6 {
                            let q = quad[k], o = (v + k) * 3, co = (v + k) * 4
                            gr.pos.array[o] = Float(q.x); gr.pos.array[o + 1] = Float(q.y + 0.02); gr.pos.array[o + 2] = Float(q.z)
                            gr.col.array[co] = st.c[0]; gr.col.array[co + 1] = st.c[1]; gr.col.array[co + 2] = st.c[2]; gr.col.array[co + 3] = Float(alph[k])
                        }
                        v += 6
                    }
                    if v >= maxV { break }
                }
            }
            gr.geo.setDrawRange(0, v)
            if v > 0 { gr.pos.needsUpdate(); gr.col.needsUpdate() }
        }
    }

    func syncHud() {
        if nowMs - lastHud < 66 { return }
        lastHud = nowMs
        let p = g.riders[0]
        var h = SSXHud()
        h.score = jsNum(p.score)
        h.mult = "x\(min(CFG.comboCap, p.chain + 1))"; h.multOn = p.chain > 0
        h.meter = p.meter
        h.meterFull = p.meter >= 100 ? (Int(nowMs / 160) % 2 != 0 ? 1 : 0.3) : 0
        h.speed = jsNum(jsRound(p.v * 3.6))
        h.rank = rankLabel(g)
        h.heat = g.mode == "showoff" ? "TARGET \(jsNum(CFG.showoffTarget))"
            : g.mode == "freeride" ? "FREERIDE · \(rotationName(g.seed)) · \(g.course.name)"
            : g.mode == "warmup" ? "WARMUP · \(rotationName(g.seed)) · \(g.course.name)"
            : "HEAT \(g.heat + 1)/3 · \(rotationName(g.seed)) · \(g.course.name)"
        h.clock = g.mode == "showoff" ? jsNum(max(0, g.showoffLeft.rounded(.up))) : fmtTime(Double(g.heatT) / 60)
        h.pop = pop; h.popOn = popT > 0
        h.flash = gapFlash * 0.45
        h.aPopOn = popT > 0 && pop.hasPrefix("OVER!!")
        // #1497: the air line spells the trick WHILE it is being built
        let showAir = p.air && p.airT > 0.25
        let pv = showAir ? trickPreview(p) : ""
        h.airNamed = !pv.isEmpty && pv != "AIR"
        h.air = h.airNamed ? pv : "A I R"
        h.airOn = showAir
        if g.phase == "count" && g.end == nil {
            let n = Int((Double(g.count) / 60).rounded(.up))
            h.count = n > 0 ? String(n) : "GO!"
            h.countOn = true
        } else if g.phase == "run" && g.heatT < 45 {
            h.count = "GO!"
            h.countOn = g.heatT < 28
        }
        h.coachOn = !coachText.isEmpty && nowMs - coachAt < 4200
        h.coach = coachText
        hud = h
    }

    // ---- the flow: attract -> select -> play -> over ---------------------------

    func startPlay(_ modeIn: String) {
        var mode = modeIn
        // #8002 item 5: the first RACE of a session opens on the warmup slope
        if mode == "race" && !warmupDone { mode = "warmup" }
        g = Game(mode: mode, seed: pinSeed ?? 0, riderId: riderSel)
        shownHeat = g.heat
        setCourseVisuals()
        held = SSXHeld()
        poseOverride = nil
        result = nil
        warm = nil; warmShown = false
        coachText = ""; coachAt = 0
        watching = false
        heatEndSig = ""
        heatEnd = nil
        setMode("play")
        audio?.playSweep(220, 660, 0.3, .square, 0.07)
    }

    /// the locked-card refusal — a low double blip
    func refuse() { audio?.playTone(130, 0.09, .square, 0.06, 0); audio?.playTone(98, 0.12, .square, 0.06, 0.1) }

    /// the select screen's confirm (Space/Enter or a card tap)
    public func confirmSelect() {
        if !unlocked.contains(selIdx) { refuse(); return }
        riderSel = selIdx
        startPlay(pendingMode)
    }
    /// a card tap on the select screen: browse to it, then ride
    public func tapCard(_ i: Int) {
        guard screen == "select", i >= 0, i < ROSTER.count else { return }
        if selIdx != i { selIdx = i; uiVersion += 1; return }
        confirmSelect()
    }
    public func togglePause() { paused.toggle(); uiVersion += 1 }
    public func resume() { if paused { paused = false; uiVersion += 1 } }
    /// the pause screen's quit (native shells need a way back to the title)
    public func quitToAttract() {
        paused = false
        g = Game(mode: "race"); shownHeat = g.heat
        setCourseVisuals()
        result = nil; heatEnd = nil; warm = nil; watching = false
        setMode("attract")
    }

    /// index.jsx onDown: one key (or button) going down
    public func keyDown(_ key: SSXKey) {
        if key == .pause { if screen == "play" || paused { togglePause() }; return }
        if screen == "attract" {
            // #8002 item 4: every start rides through the character select first
            pendingMode = key == .digit2 ? "showoff" : key == .digit3 ? "freeride" : "race"
            selIdx = riderSel
            setMode("select")
            return
        }
        if screen == "select" {
            if key == .escape { setMode("attract"); return }
            if key == .left { selIdx = (selIdx + ROSTER.count - 1) % ROSTER.count; uiVersion += 1; return }
            if key == .right { selIdx = (selIdx + 1) % ROSTER.count; uiVersion += 1; return }
            if key == .confirm { confirmSelect(); return }
            return
        }
        if screen == "over" {
            if nowMs - overAt < 900 { return }
            setMode("attract")
            return
        }
        if paused { return }
        // #1624 WATCH: Y hands the hill to the prover; any driving key takes it back
        if key == .watch {
            watching.toggle(); uiVersion += 1
            watchBlip(watching)
        }
    }

    /// index.jsx onPointer: a tap anywhere (the select cards have their own tap)
    public func tap() {
        if screen == "attract" {
            pendingMode = "race"
            selIdx = riderSel
            setMode("select")
            return
        }
        if screen == "over" && nowMs - overAt > 900 { setMode("attract") }
    }

    // ---- drawing -------------------------------------------------------------

    /// renderer.render(scene, camera) into the canvas the host set
    public func draw() { renderer.setRenderTarget(nil); renderer.render(scene, camera) }

    /// Draw the same scene from a camera the host supplies (a spatial view's
    /// eye): the chase camera's own state is untouched.
    public func drawEye(_ eye: Camera) { renderer.setRenderTarget(nil); renderer.render(scene, eye) }

    // ---- harness hooks (the render CLI and the parity gate) ---------------------

    /// start a mode directly, skipping the select screen and the session's warmup
    public func debugStart(mode: String, seed: Int = 0, rider: Int = 0, heat: Int = 0) {
        warmupDone = true
        riderSel = rider; pinSeed = seed
        startPlay(mode)
        if heat > 0 { loadHeat(g, heat); shownHeat = g.heat; setCourseVisuals() }
    }
    public var decorCounts: (flags: Int, crowd: Int, chunks: Int) { (decor.flags.count, decor.crowd.count, chunked.reduce(0) { $0 + $1.ranges.count }) }
}
