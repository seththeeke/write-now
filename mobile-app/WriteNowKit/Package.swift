// swift-tools-version: 6.2
// WriteNowKit: every piece of non-UI logic for the WriteNow app, tested on macOS with `swift test`.
import PackageDescription

let package = Package(
    name: "WriteNowKit",
    platforms: [.iOS(.v26), .macOS(.v15)],
    products: [
        .library(name: "WriteNowModels", targets: ["WriteNowModels"]),
        .library(name: "WriteNowNetworking", targets: ["WriteNowNetworking"]),
        .library(name: "WriteNowFeatures", targets: ["WriteNowFeatures"])
    ],
    targets: [
        .target(name: "WriteNowModels"),
        .testTarget(
            name: "WriteNowModelsTests",
            dependencies: ["WriteNowModels"],
            resources: [.copy("Fixtures")]
        ),
        .target(name: "WriteNowNetworking", dependencies: ["WriteNowModels"]),
        .testTarget(name: "WriteNowNetworkingTests", dependencies: ["WriteNowNetworking", "WriteNowModels"]),
        .target(name: "WriteNowFeatures", dependencies: ["WriteNowModels", "WriteNowNetworking"]),
        .testTarget(
            name: "WriteNowFeaturesTests",
            dependencies: ["WriteNowFeatures", "WriteNowModels", "WriteNowNetworking"]
        )
    ],
    swiftLanguageModes: [.v6]
)
