// ssx-render — the native half of the render-parity gate (README: "Render
// parity"). Plays the scripted moments in parity/scenes.json through SSXRender
// (art.js + index.jsx's scene on MiniThree, Metal) frame for frame the way
// scripts/webframes.mjs steps the web game itself in Chrome, renders the last
// frame offscreen, and compares it with the web's (parity/web/*.png).
//
//   ssx-render frames  [--scenes parity/scenes.json] [--out parity/native] [--size WxH] [--only name] [--lite]
//   ssx-render compare [--scenes parity/scenes.json] [--web parity/web] [--native parity/native] [--diff parity/diff]
//
// Run from native/ssx-claude (paths are relative to it).

import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers
import MiniThree
import RetroKit
import SSXCore
import SSXRender

let args = Array(CommandLine.arguments.dropFirst())
func opt(_ n: String, _ d: String) -> String { if let i = args.firstIndex(of: n), i + 1 < args.count { return args[i + 1] }; return d }
let cwd = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
func path(_ p: String) -> URL { p.hasPrefix("/") ? URL(fileURLWithPath: p) : cwd.appendingPathComponent(p) }

func loadPNG(_ url: URL) -> CGImage? {
    guard let s = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
    return CGImageSourceCreateImageAtIndex(s, 0, nil)
}
func writePNG(_ rgba: [UInt8], _ w: Int, _ h: Int, _ url: URL) {
    var data = rgba
    let ctx = CGContext(data: &data, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    let img = ctx.makeImage()!
    let d = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(d, img, nil)
    CGImageDestinationFinalize(d)
}
func rgbaOf(_ img: CGImage) -> [UInt8] {
    let w = img.width, h = img.height
    var out = [UInt8](repeating: 0, count: w * h * 4)
    let ctx = CGContext(data: &out, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: img.colorSpace ?? CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
    return out
}

struct Scenes: Decodable {
    struct Step: Decodable { let frames: Int?; let key: String?; let hold: [String]? }
    struct S: Decodable { let name: String; let seed: Int?; let script: [Step] }
    let size: [Int]; let dt: Double; let scenes: [S]
}

/// index.jsx doSim: the held keys folded into the sim input
func heldFrom(_ keys: Set<String>) -> SSXHeld {
    var h = SSXHeld()
    h.steer = (keys.contains("ArrowRight") ? 1 : 0) - (keys.contains("ArrowLeft") ? 1 : 0)
    h.jump = keys.contains("Space")
    h.boost = keys.contains("ShiftLeft") || keys.contains("ShiftRight")
    h.grab = keys.contains("KeyX")
    h.invert = keys.contains("KeyV")
    h.flip = keys.contains("KeyZ") ? 1 : keys.contains("KeyC") ? 2 : 0
    h.tuck = keys.contains("ArrowUp")
    h.scrub = keys.contains("ArrowDown")
    return h
}
func keyOf(_ code: String) -> SSXKey {
    switch code {
    case "ArrowLeft": return .left
    case "ArrowRight": return .right
    case "Space", "Enter": return .confirm
    case "Escape": return .escape
    case "Digit2": return .digit2
    case "Digit3": return .digit3
    case "KeyY": return .watch
    default: return .other
    }
}

/// One scripted moment, played the way webframes.mjs plays it: every rAF
/// callback is one stage.frame(ts - last), Math.random is 0.5.
func play(_ s: Scenes.S, _ dt: Double, _ w: Int, _ h: Int, lite: Bool) throws -> (WebGLRenderer, SSXStage) {
    let r = try WebGLRenderer()
    let shelfDir = cwd.appendingPathComponent("../../public/models/scenery")
    let heroDir = cwd.appendingPathComponent("../../public/models/characters")
    let stage = SSXStage(renderer: r, lite: lite,
                         shelfURL: { shelfDir.appendingPathComponent("\($0).glb") },
                         heroURL: { heroDir.appendingPathComponent("\($0).glb") })
    stage.random = { 0.5 }
    stage.pinSeed = s.seed
    stage.resize(w, h)
    var ts = 1000.0, last = 0.0
    for step in s.script {
        if let k = step.key { stage.keyDown(keyOf(k)) }
        if let hold = step.hold { stage.held = heldFrom(Set(hold)) }
        for _ in 0..<(step.frames ?? 0) {
            if last == 0 { last = ts }
            stage.frame(ts - last)
            last = ts
            ts += dt
        }
    }
    return (r, stage)
}

switch args.first ?? "" {
case "frames":
    let spec = try JSONDecoder().decode(Scenes.self, from: Data(contentsOf: path(opt("--scenes", "parity/scenes.json"))))
    let out = path(opt("--out", "parity/native"))
    let web = path(opt("--web", "parity/web"))
    try FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
    let only = opt("--only", "")
    for s in spec.scenes where only.isEmpty || only == s.name {
        // the web canvas takes the page's stage box: follow its frame's size when there is one
        var sz = spec.size
        if let wi = loadPNG(web.appendingPathComponent("\(s.name).png")) { sz = [wi.width, wi.height] }
        if args.contains("--size") { sz = opt("--size", "").split(separator: "x").compactMap { Int($0) } }
        let t0 = Date()
        let (r, stage) = try play(s, spec.dt, sz[0], sz[1], lite: args.contains("--lite"))
        let t1 = Date()
        let canvas = r.makeOffscreenCanvas(sz[0], sz[1])
        r.setCanvas(canvas)
        stage.draw()
        r.finish()
        let ms = Date().timeIntervalSince(t1) * 1000
        writePNG(r.readPixels(canvas), canvas.width, canvas.height, out.appendingPathComponent("\(s.name).png"))
        let g = stage.g, p = stage.g.riders[0]
        print(String(format: "frame %@ %dx%d  %@ %@ heat %d tick %d  s %.1f x %.2f v %.1f  hash %@  (%.1f s script, %.0f ms draw, %d draws)",
                     s.name, canvas.width, canvas.height, stage.screen, g.mode, g.heat, g.tick, p.s, p.x, p.v, stateHash(g),
                     t1.timeIntervalSince(t0), ms, r.drawCalls))
    }

case "compare":
    // The metric (README "Render parity" says why these numbers):
    //   mean  = mean |web - native| over every RGB channel, 0..255
    //   bad   = share of pixels whose largest channel difference > 48
    //   blur  = mean error after a 16x16 box average of both (forgives edge shifts)
    let web = path(opt("--web", "parity/web"))
    let nat = path(opt("--native", "parity/native"))
    let diffDir = path(opt("--diff", "parity/diff"))
    try FileManager.default.createDirectory(at: diffDir, withIntermediateDirectories: true)
    let spec = try JSONDecoder().decode(Scenes.self, from: Data(contentsOf: path(opt("--scenes", "parity/scenes.json"))))
    let MEAN = Double(opt("--mean", "6"))!, BAD = Double(opt("--bad", "0.05"))!, BLUR = Double(opt("--blur", "4"))!, BADPX = 48, BOX = 16
    var fails = 0
    for s in spec.scenes {
        guard let wi = loadPNG(web.appendingPathComponent("\(s.name).png")), let ni = loadPNG(nat.appendingPathComponent("\(s.name).png")) else {
            print("PARITY \(s.name) MISSING FRAME"); fails += 1; continue
        }
        guard wi.width == ni.width, wi.height == ni.height else { print("PARITY \(s.name) SIZE \(wi.width)x\(wi.height) vs \(ni.width)x\(ni.height)"); fails += 1; continue }
        let w = wi.width, h = wi.height
        let a = rgbaOf(wi), b = rgbaOf(ni)
        var sum = 0.0, bad = 0
        var heat = [UInt8](repeating: 0, count: w * h * 4)
        for i in 0..<(w * h) {
            var mx = 0
            for k in 0..<3 { let d = abs(Int(a[i * 4 + k]) - Int(b[i * 4 + k])); sum += Double(d); mx = max(mx, d) }
            if mx > BADPX { bad += 1 }
            let g = UInt8(min(255, Int(a[i * 4]) / 4 + Int(a[i * 4 + 1]) / 4 + Int(a[i * 4 + 2]) / 8))
            heat[i * 4] = UInt8(min(255, Int(g) + mx * 3)); heat[i * 4 + 1] = g; heat[i * 4 + 2] = g; heat[i * 4 + 3] = 255
        }
        let mean = sum / Double(w * h * 3)
        var bsum = 0.0, bn = 0
        for by in stride(from: 0, to: h - BOX + 1, by: BOX) {
            for bx in stride(from: 0, to: w - BOX + 1, by: BOX) {
                for k in 0..<3 {
                    var sa = 0, sb = 0
                    for dy in 0..<BOX { for dx in 0..<BOX { let o = ((by + dy) * w + bx + dx) * 4 + k; sa += Int(a[o]); sb += Int(b[o]) } }
                    bsum += Double(abs(sa - sb)) / Double(BOX * BOX); bn += 1
                }
            }
        }
        let blur = bsum / Double(max(1, bn))
        let badFrac = Double(bad) / Double(w * h)
        let ok = mean <= MEAN && badFrac <= BAD && blur <= BLUR
        if !ok { fails += 1 }
        writePNG(heat, w, h, diffDir.appendingPathComponent("\(s.name)-diff.png"))
        var sbs = [UInt8](repeating: 0, count: w * 2 * h * 4)
        for y in 0..<h { for x in 0..<w { for k in 0..<4 {
            sbs[(y * w * 2 + x) * 4 + k] = a[(y * w + x) * 4 + k]; sbs[(y * w * 2 + w + x) * 4 + k] = b[(y * w + x) * 4 + k]
        } } }
        writePNG(sbs, w * 2, h, diffDir.appendingPathComponent("\(s.name)-web-vs-native.png"))
        print(String(format: "PARITY %@ %@  mean %.2f  bad %.2f%%  blur %.2f", ok ? "MATCH" : "DIVERGE", s.name, mean, badFrac * 100, blur))
    }
    print(fails == 0 ? "PARITY ALL MATCH (\(spec.scenes.count) moments)" : "PARITY \(fails) DIVERGED")
    exit(fails == 0 ? 0 : 1)

default:
    print("usage: ssx-render frames [--scenes file] [--out dir] [--size WxH] [--only name] [--lite] | compare [--scenes file] [--web dir] [--native dir] [--diff dir]")
    exit(2)
}
