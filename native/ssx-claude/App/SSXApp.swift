// SSX for Mac, iPhone, iPad, Apple TV and Vision Pro — one SwiftUI app.
// The game is Sources/SSXCore (sim.js) drawn by Sources/SSXRender (art.js +
// index.jsx's scene on MiniThree); this folder is the shell around it: the
// Metal view and frame clock (GameModel), the controls (PadInput), the HUD
// and menus (HudView) and the synth (Synth). On Vision Pro it is a flat
// window for now; SSXStage.drawEye(_:) is the seam a spatial view will use.

import SwiftUI

@main
struct SSXApp: App {
    #if os(macOS)
    @NSApplicationDelegateAdaptor(MacDelegate.self) var delegate
    #endif
    @StateObject private var model = GameModel()
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(model)
                .onChange(of: phase) { _, p in model.setActive(p == .active) }
        }
        #if os(macOS) || os(visionOS)
        .defaultSize(width: 1280, height: 720)
        #endif
    }
}

#if os(macOS)
final class MacDelegate: NSObject, NSApplicationDelegate {
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationDidFinishLaunching(_ notification: Notification) {
        // the game reads the keyboard through GameController; swallow the key
        // events here so AppKit does not beep at every unhandled press
        NSEvent.addLocalMonitorForEvents(matching: [.keyDown, .keyUp]) { e in
            e.modifierFlags.contains(.command) ? e : nil
        }
    }
}
#endif
