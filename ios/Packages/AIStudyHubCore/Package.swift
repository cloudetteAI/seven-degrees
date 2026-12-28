// swift-tools-version: 5.9
import PackageDescription

var coreDependencies: [Target.Dependency] = []
var packageDependencies: [Package.Dependency] = []

// Firebase is linked only on Apple hosts so Linux `swift test` stays plist-free.
#if canImport(Darwin)
packageDependencies.append(
    .package(url: "https://github.com/firebase/firebase-ios-sdk.git", from: "11.6.0")
)
coreDependencies.append(.product(name: "FirebaseAuth", package: "firebase-ios-sdk"))
coreDependencies.append(.product(name: "FirebaseFirestore", package: "firebase-ios-sdk"))
#endif

let package = Package(
    name: "AIStudyHubCore",
    platforms: [
        .iOS(.v17),
        .macOS(.v14)
    ],
    products: [
        .library(name: "AIStudyHubCore", targets: ["AIStudyHubCore"])
    ],
    dependencies: packageDependencies,
    targets: [
        .target(
            name: "AIStudyHubCore",
            dependencies: coreDependencies
        ),
        .testTarget(
            name: "AIStudyHubCoreTests",
            dependencies: ["AIStudyHubCore"]
        )
    ]
)
