import SwiftUI

@main
struct FlipScoreApp: App {
    var body: some Scene {
        WindowGroup {
            WebShell()
                .ignoresSafeArea(.all)
                .preferredColorScheme(nil)
        }
    }
}
