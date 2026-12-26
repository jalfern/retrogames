// EMBERWOOD on Apple Vision Pro: the game's window (HUD, menus, the flat
// view) plus an immersive space where the same sim is drawn as a tabletop
// diorama in the room, in stereo (SpatialDiorama.swift).
#if os(visionOS)
import SwiftUI
import CompositorServices

@main
struct EmberwoodVisionApp: App {
    @State private var style: ImmersionStyle = .mixed
    var body: some SwiftUI.Scene {
        WindowGroup { GameWindow() }
        ImmersiveSpace(id: "diorama") {
            CompositorLayer(configuration: DioramaLayerConfig()) { layer in
                DispatchQueue.main.async { SpatialDiorama.start(layer) }
            }
        }
        .immersionStyle(selection: $style, in: .mixed)
    }
}

private struct GameWindow: View {
    @Environment(\.openImmersiveSpace) private var openImmersiveSpace
    @Environment(\.scenePhase) private var phase
    var body: some View {
        GameHost().ignoresSafeArea().task { _ = await openImmersiveSpace(id: "diorama") }
            // The system closes the space when the app leaves the foreground
            // (crown press, another app); bring the model back on return.
            .onChange(of: phase) { _, now in
                if now == .active, SpatialDiorama.shared == nil {
                    Task { _ = await openImmersiveSpace(id: "diorama") }
                }
            }
            .ornament(attachmentAnchor: .scene(.bottom)) {
                Button("Bring the model here") { SpatialDiorama.shared?.recentre() }
                    .padding(8)
                    .glassBackgroundEffect()
            }
    }
}

private struct GameHost: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> GameViewController { GameViewController() }
    func updateUIViewController(_ vc: GameViewController, context: Context) {}
}

private struct DioramaLayerConfig: CompositorLayerConfiguration {
    func makeConfiguration(capabilities: LayerRenderer.Capabilities, configuration: inout LayerRenderer.Configuration) {
        configuration.isFoveationEnabled = false
        configuration.colorFormat = .bgra8Unorm_srgb
        configuration.depthFormat = .depth32Float
        let layouts = capabilities.supportedLayouts(options: [])
        configuration.layout = layouts.contains(.dedicated) ? .dedicated : .layered
    }
}
#endif
