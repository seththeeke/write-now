import SwiftUI

/// Shown when the build carries no valid API URL, which only a broken build configuration causes.
struct ConfigErrorView: View {
    var body: some View {
        VStack(spacing: 12) {
            Text("WriteNow could not start")
                .font(.title.bold())
                .accessibilityAddTraits(.isHeader)
            Text("This build has no valid API address. Reinstall the app or contact support@writenow.social.")
                .multilineTextAlignment(.center)
        }
        .padding(24)
    }
}
