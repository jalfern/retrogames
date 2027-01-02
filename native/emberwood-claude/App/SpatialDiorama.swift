// The spatial diorama (visionOS): the room as a tabletop model in the user's
// space. A second EmberwoodRenderer follows the same sim as the window's and
// is drawn once per eye into the headset's drawable (CompositorServices), with
// each eye's pose and frustum handed to MiniThree as an EyeCamera. No post:
// the scene goes straight to the drawable, clear = passthrough.
//
// Threads: the scene graph belongs to the main thread. The game's frame
// (Diorama.frame) calls update(), which syncs the scene to the sim. A render
// thread paces the headset's frames (wait for the compositor's input time,
// read the head pose late) and hops to the main thread only to encode the two
// eyes, so the sim and the scene are never read while they change.
//
// visionOS specifics learned the hard way:
// - the compositor aborts the app on a near plane under 0.1 m, and on
//   view.tangents in a mixed space (use computeProjection);
// - on a real headset nothing shows unless the drawable's depth texture is
//   written (the simulator does not care): the eyes render reversed depth
//   (near = 1) straight into it;
// - the simulator's head sits at y = 0 and a headset's origin is the floor,
//   so the model is placed relative to the head's pose, never at a fixed height.
#if os(visionOS)
import CompositorServices
import ARKit
import Metal
import simd
import SwiftUI
import MiniThree
import RetroKit

final class SpatialDiorama {
    static var shared: SpatialDiorama?
    static func start(_ layer: LayerRenderer) {
        guard let s = SpatialDiorama(layer) else { return }
        shared = s
        s.startRenderThread()
    }
    /// a new sim: build its room on the next update
    static func rebuild() { shared?.built = false }

    let stage: EmberwoodRenderer
    private let layer: LayerRenderer
    private let renderer: WebGLRenderer
    private var built = false
    private var synced = false
    private let session = ARKitSession()
    private let world = WorldTrackingProvider()
    private let eye = EyeCamera()

    // where the model sits: its centre, the way it faces (unit, level), its tilt and size
    private var centre = SIMD3<Double>(0, 0, 0)
    private var facing = SIMD3<Double>(0, 0, -1)
    private let tilt: Double
    /// metres per scene unit (-dioWidth: the 256-unit room's width in metres)
    private let scale: Double
    private var sceneFromWorld: simd_double4x4?
    private var wantsPlacing = true
    private var drags: [SpatialEventCollection.Event.ID: SIMD3<Double>] = [:]
    private let near = 0.1, far = 20.0   // metres

    private init?(_ layer: LayerRenderer) {
        guard let r = try? WebGLRenderer(device: layer.device) else { return nil }
        self.layer = layer
        renderer = r
        var q = Quality.web
        q.canvasSamples = 4
        stage = EmberwoodRenderer(renderer: r, lite: false, width: 480, height: 288, quality: q,
                                  art: Diorama.art, shelfURL: { Bundle.main.url(forResource: $0, withExtension: "glb", subdirectory: "models") })
        stage.loadTex()
        stage.attachShelf()
        r.outputColorSpace = .linear   // the drawable is sRGB-encoded by the GPU
        r.clearAlpha = 0
        r.reversedDepth = true
        let d = UserDefaults.standard
        scale = (d.object(forKey: "dioWidth") == nil ? 0.7 : d.double(forKey: "dioWidth")) / 256
        tilt = (d.object(forKey: "dioTilt") == nil ? 30 : d.double(forKey: "dioTilt")) * .pi / 180
        Task { try? await session.run([world]) }
        // pinch on the model and drag: it follows the hand
        layer.onSpatialEvent = { [weak self] events in
            var moves: [(SpatialEventCollection.Event.ID, Bool, SIMD3<Double>?, SIMD3<Double>?, SIMD3<Double>?)] = []
            for e in events {
                let hand = e.inputDevicePose.map { SIMD3<Double>($0.pose3D.position.x, $0.pose3D.position.y, $0.pose3D.position.z) }
                let ro = e.selectionRay.map { SIMD3<Double>($0.origin.x, $0.origin.y, $0.origin.z) }
                let rd = e.selectionRay.map { SIMD3<Double>($0.direction.x, $0.direction.y, $0.direction.z) }
                moves.append((e.id, e.phase == .active, hand, ro, rd))
            }
            DispatchQueue.main.async { self?.drag(moves) }
        }
    }

    // MARK: placement (main thread)

    /// put the model back in front of the user on the next frame
    func recentre() { wantsPlacing = true }

    /// In front of the head and below eye level, facing the user:
    /// -dioDist / -dioDrop (metres), -dioTilt (degrees toward the user), -dioWidth (metres).
    private func place(head: simd_float4x4) {
        let d = UserDefaults.standard
        func arg(_ k: String, _ v: Double) -> Double { d.object(forKey: k) == nil ? v : d.double(forKey: k) }
        let hp = SIMD3<Double>(Double(head.columns.3.x), Double(head.columns.3.y), Double(head.columns.3.z))
        var f = SIMD3<Double>(-Double(head.columns.2.x), 0, -Double(head.columns.2.z))
        f = simd_length(f) > 1e-3 ? simd_normalize(f) : SIMD3(0, 0, -1)
        facing = f
        centre = hp + f * arg("dioDist", 1.0) - SIMD3(0, arg("dioDrop", 0.35), 0)
        wantsPlacing = false
        updateTransform()
    }

    private func updateTransform() {
        let f = facing, p = centre
        let yaw = simd_double4x4(columns: (SIMD4(-f.z, 0, f.x, 0), SIMD4(0, 1, 0, 0), SIMD4(-f.x, 0, -f.z, 0), SIMD4(p.x, p.y, p.z, 1)))
        // scene (x mirrored, y toward the viewer, z up) → model (x right, y up, z toward the viewer)
        let basis = simd_double4x4(columns: (SIMD4(-1, 0, 0, 0), SIMD4(0, 0, 1, 0), SIMD4(0, 1, 0, 0), SIMD4(0, 0, 0, 1)))
        let rx = simd_double4x4(columns: (SIMD4(1, 0, 0, 0), SIMD4(0, cos(tilt), sin(tilt), 0), SIMD4(0, -sin(tilt), cos(tilt), 0), SIMD4(0, 0, 0, 1)))
        var mid = matrix_identity_double4x4
        mid.columns.3 = SIMD4(-128, -88, 0, 1)
        sceneFromWorld = (yaw * rx * basis * simd_double4x4(diagonal: SIMD4(scale, scale, scale, 1)) * mid).inverse
    }

    /// A pinch takes hold when the hand is at the model or the gaze ray meets
    /// its floor; while it holds, the model moves as the hand does.
    private func drag(_ moves: [(SpatialEventCollection.Event.ID, Bool, SIMD3<Double>?, SIMD3<Double>?, SIMD3<Double>?)]) {
        guard let sfw = sceneFromWorld else { return }
        for (id, active, hand, ro, rd) in moves {
            guard active, let hand else { drags[id] = nil; continue }
            if let last = drags[id] {
                centre += hand - last
                drags[id] = hand
                updateTransform()
                continue
            }
            var holds = simd_distance(hand, centre) < 0.45
            if !holds, let ro, let rd {
                // the gaze ray against the room's floor (scene z = 0), with a margin for the trees round the edge
                let o = sfw * SIMD4(ro.x, ro.y, ro.z, 1), dir = sfw * SIMD4(rd.x, rd.y, rd.z, 0)
                if abs(dir.z) > 1e-9 {
                    let t = -o.z / dir.z
                    let x = o.x + dir.x * t, y = o.y + dir.y * t
                    holds = t > 0 && x > -40 && x < 296 && y > -40 && y < 216
                }
            }
            if holds { drags[id] = hand }
        }
    }

    // MARK: the scene (main thread)

    /// the game's frame: follow the sim
    func update(_ sim: Sim, _ clock: Double) {
        if !built { stage.buildScreen(sim.screen, sim.flags, sim.cut); built = true }
        stage.sync(sim, clock)
        synced = true
    }

    // MARK: the headset's frames (render thread)

    private func startRenderThread() {
        let t = Thread { [self] in
            while true {
                switch layer.state {
                case .invalidated:
                    DispatchQueue.main.async { if SpatialDiorama.shared === self { SpatialDiorama.shared = nil } }
                    return
                case .paused: layer.waitUntilRunning()
                default: autoreleasepool { renderFrame() }
                }
            }
        }
        t.name = "emberwood.spatial"
        t.qualityOfService = .userInteractive
        t.start()
    }

    private func renderFrame() {
        guard let frame = layer.queryNextFrame() else { return }
        frame.startUpdate()
        frame.endUpdate()
        if let timing = frame.predictTiming() { LayerRenderer.Clock().wait(until: timing.optimalInputTime) }
        frame.startSubmission()
        defer { frame.endSubmission() }
        guard let drawable = frame.queryDrawable() else { return }
        let dt = LayerRenderer.Clock.Instant.epoch.duration(to: drawable.frameTiming.presentationTime)
        let anchor = world.queryDeviceAnchor(atTimestamp: Double(dt.components.seconds) + Double(dt.components.attoseconds) * 1e-18)
        drawable.deviceAnchor = anchor
        drawable.depthRange = SIMD2(Float(far), Float(near))
        DispatchQueue.main.sync { encode(drawable, head: (anchor?.isTracked ?? false) ? anchor!.originFromAnchorTransform : nil) }
    }

    /// both eyes into the drawable (main thread: it reads the scene graph)
    private func encode(_ drawable: LayerRenderer.Drawable, head: simd_float4x4?) {
        if let head, wantsPlacing { place(head: head) }
        if let head, let sceneFromWorld, synced {
            for (i, view) in drawable.views.enumerated() {
                guard let color = SpatialDiorama.slice(drawable.colorTextures, i), let depth = SpatialDiorama.slice(drawable.depthTextures, i) else { continue }
                // the eye in scene units: a rigid pose (the scale goes into the distances, not the axes)
                var m = sceneFromWorld * simd_double4x4(head * view.transform)
                m.columns.0 *= scale; m.columns.1 *= scale; m.columns.2 *= scale
                let c = m.columns
                // the frustum's half-angle tangents, read back out of the compositor's projection
                let P = drawable.computeProjection(convention: .rightUpBack, viewIndex: i)
                let p00 = Double(P.columns.0.x), p11 = Double(P.columns.1.y), p20 = Double(P.columns.2.x), p21 = Double(P.columns.2.y)
                eye.set(world: Matrix4(elements: [c.0.x, c.0.y, c.0.z, 0, c.1.x, c.1.y, c.1.z, 0, c.2.x, c.2.y, c.2.z, 0, c.3.x, c.3.y, c.3.z, 1]),
                        tanLeft: (1 - p20) / p00, tanRight: (1 + p20) / p00, tanUp: (1 + p21) / p11, tanDown: (1 - p21) / p11,
                        near: near / scale, far: far / scale, reverseZ: true)
                renderer.setCanvas(color, depth: depth)
                stage.drawEye(eye, advance: i == 0)
            }
        }
        else {
            // not tracking yet, or no sim yet: an empty, see-through frame
            for (i, _) in drawable.views.enumerated() {
                guard let color = SpatialDiorama.slice(drawable.colorTextures, i), let depth = SpatialDiorama.slice(drawable.depthTextures, i) else { continue }
                let rp = MTLRenderPassDescriptor()
                rp.colorAttachments[0].texture = color; rp.colorAttachments[0].loadAction = .clear; rp.colorAttachments[0].storeAction = .store
                rp.colorAttachments[0].clearColor = MTLClearColor(red: 0, green: 0, blue: 0, alpha: 0)
                rp.depthAttachment.texture = depth; rp.depthAttachment.loadAction = .clear; rp.depthAttachment.clearDepth = 0; rp.depthAttachment.storeAction = .store
                renderer.currentCommandBuffer.makeRenderCommandEncoder(descriptor: rp)?.endEncoding()
            }
        }
        drawable.encodePresent(commandBuffer: renderer.currentCommandBuffer)
        renderer.present(nil)
    }

    /// eye i's texture: its own (dedicated layout) or its slice of the array (layered)
    private static func slice(_ textures: [MTLTexture], _ i: Int) -> MTLTexture? {
        guard let base = textures.isEmpty ? nil : textures[min(i, textures.count - 1)] else { return nil }
        if base.textureType == .type2DArray {
            return base.makeTextureView(pixelFormat: base.pixelFormat, textureType: .type2D, levels: 0..<1, slices: i..<(i + 1))
        }
        return base
    }
}

private extension simd_double4x4 {
    init(_ f: simd_float4x4) {
        self.init(columns: (SIMD4<Double>(f.columns.0), SIMD4<Double>(f.columns.1), SIMD4<Double>(f.columns.2), SIMD4<Double>(f.columns.3)))
    }
}
#endif
