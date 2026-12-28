import AVFoundation
import SwiftUI

@main
struct KapidaApp: App {
    init() {
        // Oyun sesi, arkada çalan müziği kesmesin.
        try? AVAudioSession.sharedInstance().setCategory(.ambient, options: [.mixWithOthers])
    }

    var body: some Scene {
        WindowGroup {
            GameView()
                .ignoresSafeArea()
                .statusBarHidden()
                .persistentSystemOverlays(.hidden)
                .defersSystemGestures(on: .all)
                .background(Color(red: 0.898, green: 0.541, blue: 0.353))
                .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
        }
    }
}
