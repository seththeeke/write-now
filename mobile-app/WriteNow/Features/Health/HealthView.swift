import SwiftUI
import WriteNowFeatures
import WriteNowModels

/// The stage's health check screen (docs/specs/01-baseline-infra.md section 2.2).
struct HealthView: View {
    @State var model: HealthViewModel

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("WriteNow health")
                .font(.largeTitle.bold())
                .accessibilityAddTraits(.isHeader)
            content
            Button("Check again") {
                Task { await model.load() }
            }
            .buttonStyle(.borderedProminent)
            .frame(minHeight: 44)
        }
        .padding(24)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .task { await model.load() }
    }

    @ViewBuilder private var content: some View {
        switch model.state {
        case .idle, .loading:
            ProgressView("Checking the API...")
        case let .loaded(health):
            Grid(alignment: .leading, horizontalSpacing: 16, verticalSpacing: 8) {
                GridRow {
                    Text("Status").bold()
                    Text(health.status.rawValue).accessibilityIdentifier("health-status")
                }
                GridRow {
                    Text("Stage").bold()
                    Text(health.stage.rawValue).accessibilityIdentifier("health-stage")
                }
            }
            .font(.title3)
        case let .failed(message):
            Text("The API is not answering: \(message)")
                .foregroundStyle(.red)
                .accessibilityIdentifier("health-error")
        }
    }
}
