// swift-tools-version:5.9
// SSXCore = the pure sim + courses + planner + trace fold (shared by the app, when it comes, and the CLI).
// ssx-trace = replays retrogames-rec/v1 recordings on the Mac and checks them
// against the web game's golden traces (the parity gate).
// RetroKit (../RetroKit) = the JS math, trace codec and recording reader every port shares.
import PackageDescription

let package = Package(
    name: "SSXNative",
    platforms: [.macOS(.v14), .iOS(.v17), .tvOS(.v17)],
    products: [.library(name: "SSXCore", targets: ["SSXCore"])],
    dependencies: [.package(path: "../RetroKit")],
    targets: [
        .target(name: "SSXCore", dependencies: [.product(name: "RetroKit", package: "RetroKit")]),
        .executableTarget(name: "ssx-trace", dependencies: ["SSXCore", .product(name: "RetroKit", package: "RetroKit")]),
    ]
)
