import SwiftUI
import WriteNowFeatures
import WriteNowNetworking

@main
struct WriteNowApp: App {
    private let configuration: Result<AppConfiguration, AppConfiguration.Problem>

    init() {
        let info = Bundle.main.infoDictionary ?? [:]
        configuration = Result { try AppConfiguration.from(info: info) }
            .mapError { $0 as? AppConfiguration.Problem ?? .missing(AppConfiguration.apiBaseURLKey) }
    }

    var body: some Scene {
        WindowGroup {
            switch configuration {
            case let .success(config):
                HealthView(model: HealthViewModel(checker: APIClient(baseURL: config.apiBaseURL)))
            case .failure:
                ConfigErrorView()
            }
        }
    }
}
