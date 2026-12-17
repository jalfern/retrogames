// Controls, mapped as the web maps them (scripts/lib/ssxtrace.mjs is the one
// place a pad becomes a sim input; index.jsx's doSim is the keyboard):
//
//   keyboard   ← → steer · ↑ tuck · ↓ scrub · Space jump (hold to crouch) ·
//              Shift boost · X grab · Z back flip · C front flip · V invert ·
//              Y watch · / or P pause · 2 showoff / 3 freeride from the title ·
//              Esc back (select) or quit to the title (paused)
//   gamepad    left stick x = the analog edge, y (or D-pad) = tuck / scrub ·
//              A jump · B or X grab · R1 / R2 boost · right stick y = the flip
//              stick (back ≥ 0.5 back flip, forward front flip), Y = back flip,
//              L1 = front flip · right stick x or L2 = invert · L3 watch ·
//              Menu / Options pause
//   Siri Remote  touch surface x steers, y tucks / scrubs · click jump ·
//              Play/Pause grab
//   touch      drag anywhere = the analog stick (64 pt = full edge, as the
//              web's canvas drag); the buttons are in HudView
//
// The physical pad is read with GameController directly (RetroKitApp's
// Controls is digital-only; SSX's steer is analog).

import Foundation
import GameController
#if os(macOS)
import AppKit
#endif

final class PadInput {
    /// buttons the touch HUD holds down
    var touch = SSXHeld()
    var touchSteer: Double? = nil

    private var prev = Set<SSXKey>()
    private var menuEdge = false
    private var hooked = Set<ObjectIdentifier>()

    init() {
        let nc = NotificationCenter.default
        nc.addObserver(forName: .GCControllerDidConnect, object: nil, queue: .main) { [weak self] _ in self?.rescan() }
        #if os(tvOS)
        GCController.startWirelessControllerDiscovery {}
        #endif
        rescan()
    }

    private func rescan() {
        for c in GCController.controllers() where !hooked.contains(ObjectIdentifier(c)) {
            hooked.insert(ObjectIdentifier(c))
            if let m = c.microGamepad { m.reportsAbsoluteDpadValues = true; m.allowsRotation = true }
            c.extendedGamepad?.buttonMenu.pressedChangedHandler = { [weak self] _, _, down in if down { self?.menuEdge = true } }
        }
    }

    /// once per frame: what is held, and which menu keys went down
    func poll() -> (held: SSXHeld, downs: [SSXKey]) {
        var h = SSXHeld()
        var now = Set<SSXKey>()
        var stick: Double? = nil

        let all = GCController.controllers()
        if let g = all.compactMap({ $0.extendedGamepad }).first {
            let lx = Double(g.leftThumbstick.xAxis.value), ly = Double(g.leftThumbstick.yAxis.value)
            let rx = Double(g.rightThumbstick.xAxis.value), ry = Double(g.rightThumbstick.yAxis.value)
            if abs(lx) > 0.12 { stick = max(-1, min(1, lx)) }
            else if g.dpad.left.isPressed { stick = -1 } else if g.dpad.right.isPressed { stick = 1 }
            h.tuck = g.dpad.up.isPressed || ly > 0.5
            h.scrub = g.dpad.down.isPressed || ly < -0.5
            h.jump = g.buttonA.isPressed
            h.grab = g.buttonB.isPressed || g.buttonX.isPressed
            h.boost = g.rightShoulder.isPressed || g.rightTrigger.value > 0.3
            // the flip stick: pulled back = back flip, pushed forward = the front flip
            h.flip = ry <= -0.5 || g.buttonY.isPressed ? 1 : ry >= 0.5 || g.leftShoulder.isPressed ? 2 : 0
            h.invert = abs(rx) >= 0.5 || g.leftTrigger.value > 0.3
            if lx < -0.5 || g.dpad.left.isPressed { now.insert(.left) }
            if lx > 0.5 || g.dpad.right.isPressed { now.insert(.right) }
            if g.buttonA.isPressed { now.insert(.confirm) }
            if g.buttonB.isPressed { now.insert(.escape) }
            if g.buttonX.isPressed || g.buttonY.isPressed || g.rightShoulder.isPressed { now.insert(.other) }
            if g.leftThumbstickButton?.isPressed == true { now.insert(.watch) }
            if g.buttonOptions?.isPressed == true { now.insert(.pause) }
        } else if let m = all.compactMap({ $0.microGamepad }).first {
            let dx = Double(m.dpad.xAxis.value), dy = Double(m.dpad.yAxis.value)
            if abs(dx) > 0.2 { stick = max(-1, min(1, dx * 1.3)) }
            h.tuck = dy > 0.6; h.scrub = dy < -0.6
            h.jump = m.buttonA.isPressed
            h.grab = m.buttonX.isPressed
            if dx < -0.6 { now.insert(.left) }
            if dx > 0.6 { now.insert(.right) }
            if m.buttonA.isPressed { now.insert(.confirm) }
            if m.buttonX.isPressed { now.insert(.other) }
        }

        var keySteer = 0.0
        #if os(macOS)
        let front = NSApplication.shared.isActive // never read keys typed into another app
        #else
        let front = true
        #endif
        if front, let kb = GCKeyboard.coalesced?.keyboardInput {
            func k(_ c: GCKeyCode) -> Bool { kb.button(forKeyCode: c)?.isPressed ?? false }
            keySteer = (k(.rightArrow) ? 1 : 0) - (k(.leftArrow) ? 1 : 0)
            h.jump = h.jump || k(.spacebar)
            h.boost = h.boost || k(.leftShift) || k(.rightShift)
            h.grab = h.grab || k(.keyX)
            h.invert = h.invert || k(.keyV)
            if k(.keyZ) { h.flip = 1 } else if k(.keyC) { h.flip = 2 }
            h.tuck = h.tuck || k(.upArrow)
            h.scrub = h.scrub || k(.downArrow)
            if k(.leftArrow) { now.insert(.left) }
            if k(.rightArrow) { now.insert(.right) }
            if k(.spacebar) || k(.returnOrEnter) || k(.keypadEnter) { now.insert(.confirm) }
            if k(.escape) { now.insert(.escape) }
            if k(.two) { now.insert(.digit2) }
            if k(.three) { now.insert(.digit3) }
            if k(.slash) || k(.keyP) { now.insert(.pause) }
            if k(.keyY) { now.insert(.watch) }
            if k(.one) || k(.keyX) || k(.keyZ) || k(.keyC) || k(.keyV) || k(.upArrow) || k(.downArrow) || k(.leftShift) || k(.rightShift) { now.insert(.other) }
        }

        // index.jsx: a drag outranks the stick, the stick outranks the keys
        h.steer = touchSteer ?? stick ?? keySteer
        h.engaged = touchSteer != nil || stick != nil
        h.jump = h.jump || touch.jump; h.boost = h.boost || touch.boost; h.grab = h.grab || touch.grab
        h.invert = h.invert || touch.invert; h.tuck = h.tuck || touch.tuck; h.scrub = h.scrub || touch.scrub
        if h.flip == 0 { h.flip = touch.flip }

        var downs = now.subtracting(prev)
        prev = now
        if menuEdge { menuEdge = false; downs.insert(.pause) }
        // one press is one key: pause, back, a browse or a confirm outrank the generic "any key"
        let order: [SSXKey] = [.pause, .escape, .left, .right, .confirm, .digit2, .digit3, .watch, .other]
        return (h, Array(order.filter { downs.contains($0) }.prefix(1)))
    }
}
