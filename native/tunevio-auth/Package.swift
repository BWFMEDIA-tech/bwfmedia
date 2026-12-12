// swift-tools-version: 5.9
import PackageDescription
let package = Package(
    name: "TunevioNativeAuth",
    platforms: [.iOS(.v15)],
    products: [.library(name: "TunevioNativeAuth", targets: ["TunevioAuthPlugin"])],
    dependencies: [.package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", from: "8.0.0")],
    targets: [.target(name: "TunevioAuthPlugin", dependencies: [.product(name: "Capacitor", package: "capacitor-swift-pm")], path: "ios/Sources/TunevioAuthPlugin")]
)