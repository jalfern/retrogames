// A 2D canvas for art.js's CanvasTextures: the handful of <canvas> calls the
// web game paints its procedural textures with (fillRect, stroked paths,
// linear / radial gradients, arcs, text, source-atop, a blur), on CoreGraphics.
// Coordinates are the canvas's (origin top-left, y down); colours are sRGB
// bytes, as a canvas stores them. `texture()` hands MiniThree the straight-alpha
// pixels a CanvasTexture would upload.

import Foundation
import CoreGraphics
import CoreText
import MiniThree

final class Canvas2D {
    let w: Int, h: Int
    let ctx: CGContext
    static let space = CGColorSpace(name: CGColorSpace.sRGB)!

    init(_ w: Int, _ h: Int) {
        self.w = w; self.h = h
        ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: Canvas2D.space,
                        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
        ctx.translateBy(x: 0, y: CGFloat(h)); ctx.scaleBy(x: 1, y: -1)
    }

    static func rgba(_ r: Double, _ g: Double, _ b: Double, _ a: Double = 1) -> CGColor {
        CGColor(colorSpace: space, components: [CGFloat(r / 255), CGFloat(g / 255), CGFloat(b / 255), CGFloat(a)])!
    }
    static func hex(_ v: Int, _ a: Double = 1) -> CGColor { rgba(Double((v >> 16) & 255), Double((v >> 8) & 255), Double(v & 255), a) }

    func fillRect(_ x: Double, _ y: Double, _ w: Double, _ h: Double, _ c: CGColor) {
        ctx.setFillColor(c); ctx.fill(CGRect(x: x, y: y, width: w, height: h))
    }
    func stroke(_ pts: [(Double, Double)], _ c: CGColor, width: Double, close: Bool = false, round: Bool = false) {
        guard let f = pts.first else { return }
        ctx.setStrokeColor(c); ctx.setLineWidth(CGFloat(width))
        ctx.setLineJoin(round ? .round : .miter)
        ctx.beginPath(); ctx.move(to: CGPoint(x: f.0, y: f.1))
        for p in pts.dropFirst() { ctx.addLine(to: CGPoint(x: p.0, y: p.1)) }
        if close { ctx.closePath() }
        ctx.strokePath()
    }
    func fill(_ pts: [(Double, Double)], _ c: CGColor) {
        guard let f = pts.first else { return }
        ctx.setFillColor(c)
        ctx.beginPath(); ctx.move(to: CGPoint(x: f.0, y: f.1))
        for p in pts.dropFirst() { ctx.addLine(to: CGPoint(x: p.0, y: p.1)) }
        ctx.closePath(); ctx.fillPath()
    }
    func circle(_ x: Double, _ y: Double, _ r: Double, fill: CGColor? = nil, stroke: CGColor? = nil, width: Double = 1) {
        let rect = CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)
        if let f = fill { ctx.setFillColor(f); ctx.fillEllipse(in: rect) }
        if let s = stroke { ctx.setStrokeColor(s); ctx.setLineWidth(CGFloat(width)); ctx.strokeEllipse(in: rect) }
    }
    private func gradient(_ stops: [(Double, CGColor)]) -> CGGradient {
        CGGradient(colorsSpace: Canvas2D.space, colors: stops.map { $0.1 } as CFArray, locations: stops.map { CGFloat($0.0) })!
    }
    /// fillStyle = createRadialGradient(cx, cy, r0, cx, cy, r1); fillRect(clip)
    func radial(_ cx: Double, _ cy: Double, _ r0: Double, _ r1: Double, _ stops: [(Double, CGColor)], clip: CGRect) {
        ctx.saveGState(); ctx.clip(to: clip)
        let c = CGPoint(x: cx, y: cy)
        ctx.drawRadialGradient(gradient(stops), startCenter: c, startRadius: CGFloat(r0), endCenter: c, endRadius: CGFloat(r1),
                               options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
        ctx.restoreGState()
    }
    /// fillStyle = createLinearGradient(0, y0, 0, y1); fillRect(clip)
    func linearY(_ y0: Double, _ y1: Double, _ stops: [(Double, CGColor)], clip: CGRect, blend: CGBlendMode = .normal) {
        ctx.saveGState(); ctx.clip(to: clip); ctx.setBlendMode(blend)
        ctx.drawLinearGradient(gradient(stops), start: CGPoint(x: 0, y: y0), end: CGPoint(x: 0, y: y1),
                               options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
        ctx.restoreGState()
    }
    /// fillText with textAlign center, textBaseline middle
    func textCentered(_ s: String, _ x: Double, _ y: Double, size: Double, _ c: CGColor) {
        let font = CTFontCreateWithName("Menlo-Bold" as CFString, CGFloat(size), nil)
        let attrs = [kCTFontAttributeName: font, kCTForegroundColorAttributeName: c] as CFDictionary
        let line = CTLineCreateWithAttributedString(CFAttributedStringCreate(nil, s as CFString, attrs)!)
        var asc: CGFloat = 0, desc: CGFloat = 0, lead: CGFloat = 0
        let width = CTLineGetTypographicBounds(line, &asc, &desc, &lead)
        ctx.saveGState()
        ctx.textMatrix = CGAffineTransform(scaleX: 1, y: -1)
        ctx.textPosition = CGPoint(x: x - width / 2, y: y + Double(asc - desc) / 2)
        CTLineDraw(line, ctx)
        ctx.restoreGState()
    }

    /// ctx.filter = 'blur(Npx)' applied to what is drawn so far: three box
    /// passes approximate the gaussian (premultiplied pixels)
    func blur(radius r: Int) {
        guard r > 0, let d = ctx.data else { return }
        let p = d.assumingMemoryBound(to: UInt8.self)
        var src = [Double](repeating: 0, count: w * h * 4), tmp = src
        for i in 0..<(w * h * 4) { src[i] = Double(p[i]) }
        let win = Double(2 * r + 1)
        for _ in 0..<3 {
            for y in 0..<h { for x in 0..<w { for k in 0..<4 {
                var s = 0.0
                for dx in -r...r { let xx = x + dx; if xx >= 0 && xx < w { s += src[(y * w + xx) * 4 + k] } }
                tmp[(y * w + x) * 4 + k] = s / win
            } } }
            for y in 0..<h { for x in 0..<w { for k in 0..<4 {
                var s = 0.0
                for dy in -r...r { let yy = y + dy; if yy >= 0 && yy < h { s += tmp[(yy * w + x) * 4 + k] } }
                src[(y * w + x) * 4 + k] = s / win
            } } }
        }
        for i in 0..<(w * h * 4) { p[i] = UInt8(max(0, min(255, src[i].rounded()))) }
    }

    /// putImageData: straight RGBA rows, top first
    static func texture(rgba: [UInt8], _ w: Int, _ h: Int) -> Texture { Texture(rgba: rgba, width: w, height: h) }

    /// new THREE.CanvasTexture(canvas): straight-alpha RGBA, row 0 = top
    func texture() -> Texture {
        let p = ctx.data!.assumingMemoryBound(to: UInt8.self)
        var out = [UInt8](repeating: 0, count: w * h * 4)
        for i in stride(from: 0, to: out.count, by: 4) {
            let a = Int(p[i + 3])
            if a == 0 { continue }
            for k in 0..<3 { out[i + k] = UInt8(min(255, (Int(p[i + k]) * 255 + a / 2) / a)) }
            out[i + 3] = UInt8(a)
        }
        return Texture(rgba: out, width: w, height: h)
    }
}
