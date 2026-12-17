// The cabinet: owns the renderer, the stage (SSXStage = index.jsx's scene and
// flow), the synth and the controls, and runs one frame per display refresh:
// poll the controls, stage.frame(dt) (the sim steps at its fixed 60 Hz inside),
// draw into the view's drawable, publish what the HUD shows.

import SwiftUI
import MetalKit
import ImageIO
import MiniThree
import RetroKit
import RetroKitApp

/// what the SwiftUI overlays read besides the HUD strip
struct UIState {
    var screen = "attract", paused = false, watching = false
    var pendingMode = "race", selIdx = 0
    var unlocked: [Int] = []
    var result: SSXResult? = nil
    var heatEnd: SSXHeatEnd? = nil
    var warm: SSXWarm? = nil
    var version = -1
}

final class GameModel: NSObject, ObservableObject, MTKViewDelegate {
    @Published var hud = SSXHud()
    @Published var ui = UIState()
    @Published var checkLines: [String] = []
    @Published var failure: String? = nil

    let renderer: WebGLRenderer?
    private(set) var stage: SSXStage?
    let synth = Synth()
    let pad = PadInput()
    private var last = 0.0
    private var active = true
    // -perf YES: a line every 2 s
    private let perf = UserDefaults.standard.bool(forKey: "perf")
    private var perfT = 0.0, perfN = 0, perfCpu = 0.0, perfWorst = 0.0
    private var gpuMs = 0.0
    /// -shot <path> [-shotat N]: after N frames (default 240) write the window's
    /// picture — the 3D frame with the SwiftUI HUD over it — as a PNG. For
    /// checking a build where the desktop cannot be screen-captured.
    private var frames = 0
    private let shotPath = UserDefaults.standard.string(forKey: "shot")
    private let shotAt = max(1, UserDefaults.standard.object(forKey: "shotat") != nil ? UserDefaults.standard.integer(forKey: "shotat") : 240)

    static let UNLOCK_KEY = "ssx.unlocked"

    override init() {
        renderer = try? WebGLRenderer()
        super.init()
        guard let r = renderer else { failure = "NO METAL DEVICE"; return }
        let d = UserDefaults.standard
        let models = Bundle.main.resourceURL?.appendingPathComponent("models")
        let own = (d.array(forKey: GameModel.UNLOCK_KEY) as? [Int])
        let s = SSXStage(renderer: r, lite: false, unlocked: own,
                         shelfURL: { models?.appendingPathComponent("scenery/\($0).glb") },
                         heroURL: { models?.appendingPathComponent("characters/\($0).glb") })
        s.audio = synth
        s.saveUnlocks = { d.set($0, forKey: GameModel.UNLOCK_KEY) }
        if d.object(forKey: "seed") != nil { s.pinSeed = d.integer(forKey: "seed") }
        stage = s
        // dev: -start race|showoff|freeride|warmup [-rider N] [-heat N] skips the menus; -watch YES rides the proven line
        if let m = d.string(forKey: "start"), ["race", "showoff", "freeride", "warmup"].contains(m) {
            s.debugStart(mode: m, seed: d.integer(forKey: "seed"), rider: d.integer(forKey: "rider"), heat: d.integer(forKey: "heat"))
            if d.bool(forKey: "watch") { s.keyDown(.watch) }
        }
        SelfCheck.startIfAsked(tag: "SSX", check: GameModel.selfCheck) { [weak self] in self?.checkLines = $0 }
        publish(force: true)
    }

    /// `-selfcheck YES`: the bundled golden traces, replayed on this device —
    /// every field of every tick, plus the recorded hashes (SSXCore.check, the
    /// same streaming compare check.sh runs; SelfCheck.goldens would hold every
    /// tick's flattened mountain in memory first).
    static func selfCheck() -> [String] {
        guard let dir = Bundle.main.resourceURL?.appendingPathComponent("traces"),
              let names = try? FileManager.default.contentsOfDirectory(atPath: dir.path) else { return ["NO BUNDLED TRACES"] }
        var out: [String] = []
        for n in names.filter({ $0.hasSuffix(".json") && !$0.hasSuffix(".trace.json") }).sorted() {
            do {
                let r = try check(recording: Data(contentsOf: dir.appendingPathComponent(n)),
                                  golden: Data(contentsOf: dir.appendingPathComponent(n.replacingOccurrences(of: ".json", with: ".trace.json"))))
                if let d = r.divergence { out.append("DIVERGE \(n) TICK \(d.tick) \(d.field) GOLDEN \(d.golden) PORT \(d.port)") }
                else { out.append("MATCH \(n) \(r.ticks)/\(r.ticks) TICKS, \(r.fields) FIELDS" + (r.hashMismatch.map { " HASH DIFF \($0)" } ?? "")) }
            } catch { out.append("ERROR \(n) \(error)") }
        }
        return out.isEmpty ? ["NO BUNDLED TRACES"] : out
    }

    func setActive(_ on: Bool) {
        active = on
        synth.suspended = !on
        if !on, let s = stage, s.screen == "play", !s.paused { s.togglePause() }
        last = 0
    }

    // ---- what the views call ----
    func key(_ k: SSXKey) { stage?.keyDown(k); publish(force: false) }
    func tap() { stage?.tap(); publish(force: false) }
    func tapCard(_ i: Int) { stage?.tapCard(i); publish(force: false) }
    func quit() { stage?.quitToAttract(); publish(force: false) }
    /// tvOS Menu / the back gesture: true = handled here
    func back() {
        guard let s = stage else { return }
        if s.paused { s.quitToAttract() }
        else if s.screen == "play" { s.togglePause() }
        else if s.screen == "select" { s.keyDown(.escape) }
        else if s.screen == "over" { s.keyDown(.other) }
        publish(force: false)
    }

    private func publish(force: Bool) {
        guard let s = stage else { return }
        if s.hud != hud { hud = s.hud }
        if force || s.uiVersion != ui.version {
            ui = UIState(screen: s.screen, paused: s.paused, watching: s.watching, pendingMode: s.pendingMode, selIdx: s.selIdx,
                         unlocked: s.unlocked, result: s.result, heatEnd: s.heatEnd, warm: s.warm, version: s.uiVersion)
        }
    }

    // ---- the frame ----
    func mtkView(_ view: MTKView, drawableSizeWillChange size: CGSize) {}

    func draw(in view: MTKView) {
        guard let r = renderer, let s = stage else { return }
        let sz = view.drawableSize
        guard sz.width > 0, sz.height > 0, let drawable = view.currentDrawable else { return }
        let t0 = CACurrentMediaTime()
        let dt = last == 0 ? 1.0 / 60 : min(0.25, t0 - last)
        last = t0

        let (held, downs) = pad.poll()
        s.held = held
        for k in downs {
            // paused: Esc / B quits to the title (the web has no pause menu to quit from)
            if s.paused && k == .escape { s.quitToAttract() }
            else if s.screen == "play" && !s.paused && k == .escape { s.togglePause() }
            else { s.keyDown(k) }
        }
        s.resize(Int(sz.width), Int(sz.height))
        if active { s.frame(dt * 1000) }
        synth.pump()
        r.setCanvas(drawable.texture)
        s.draw()
        if perf {
            r.currentCommandBuffer.addCompletedHandler { [weak self] c in
                let ms = (c.gpuEndTime - c.gpuStartTime) * 1000
                DispatchQueue.main.async { self?.gpuMs = ms }
            }
        }
        r.present(drawable)
        publish(force: false)
        frames += 1
        if let path = shotPath, frames == shotAt {
            let (w, h, pts) = (Int(sz.width), Int(sz.height), view.bounds.size)
            MainActor.assumeIsolated { shoot(r, s, w, h, pts, path) } // MTKView draws on the main thread
        }

        if perf {
            let cpu = CACurrentMediaTime() - t0
            perfN += 1; perfCpu += cpu; perfWorst = max(perfWorst, dt)
            if t0 - perfT > 2 {
                if perfT > 0 {
                    print(String(format: "SSX PERF %.1f fps, worst frame %.1f ms, cpu %.2f ms/frame, gpu %.2f ms, %d draws at %dx%d, screen %@ %@ tick %d",
                                 Double(perfN) / (t0 - perfT), perfWorst * 1000, perfCpu / Double(max(1, perfN)) * 1000, gpuMs,
                                 r.drawCalls, Int(sz.width), Int(sz.height), s.screen, s.g.mode, s.g.tick))
                    fflush(stdout)
                }
                perfT = t0; perfN = 0; perfCpu = 0; perfWorst = 0
            }
        }
    }
}

extension GameModel {
    /// the same frame again into an offscreen canvas, the HUD rendered by SwiftUI over it
    @MainActor private func shoot(_ r: WebGLRenderer, _ s: SSXStage, _ w: Int, _ h: Int, _ pts: CGSize, _ path: String) {
        let canvas = r.makeOffscreenCanvas(w, h)
        r.setCanvas(canvas)
        s.draw()
        r.finish()
        var px = r.readPixels(canvas)
        let cs = CGColorSpace(name: CGColorSpace.sRGB)!
        guard let ctx = CGContext(data: &px, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: cs, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return }
        let hudView = RootView(capture: true).environmentObject(self).frame(width: pts.width, height: pts.height)
        let ir = ImageRenderer(content: hudView)
        ir.scale = CGFloat(w) / max(1, pts.width)
        if let over = ir.cgImage { ctx.draw(over, in: CGRect(x: 0, y: 0, width: w, height: h)) }
        guard let img = ctx.makeImage(),
              let dst = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, "public.png" as CFString, 1, nil) else { return }
        CGImageDestinationAddImage(dst, img, nil)
        let ok = CGImageDestinationFinalize(dst)
        print("SSX SHOT \(ok ? "written" : "FAILED") \(path) \(w)x\(h) screen \(s.screen) \(s.g.mode) tick \(s.g.tick)"); fflush(stdout)
    }
}

// ---- the Metal view ----
#if os(macOS)
typealias PlatformViewRepresentable = NSViewRepresentable
#else
typealias PlatformViewRepresentable = UIViewRepresentable
#endif

struct MetalView: PlatformViewRepresentable {
    let model: GameModel

    func make() -> MTKView {
        let v = MTKView(frame: .zero, device: model.renderer?.device)
        v.colorPixelFormat = .bgra8Unorm
        v.depthStencilPixelFormat = .invalid
        v.framebufferOnly = true
        v.preferredFramesPerSecond = 60
        v.autoResizeDrawable = true
        v.delegate = model
        return v
    }
    #if os(macOS)
    func makeNSView(context: Context) -> MTKView { make() }
    func updateNSView(_ v: MTKView, context: Context) {}
    #else
    func makeUIView(context: Context) -> MTKView { make() }
    func updateUIView(_ v: MTKView, context: Context) {}
    #endif
}
